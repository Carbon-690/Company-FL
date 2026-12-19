import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHandler } from '../supabase/functions/foreverlink-api/handler.ts';
const id='11111111-1111-4111-8111-111111111111', token='a'.repeat(64);
const photos=Array.from({length:5},(_,i)=>({id:`${i+1}1111111-1111-4111-8111-111111111111`}));
const examples:Record<string,any>={
 'promises-i-made':{recipient:'Alex',promises:['One','Two','Three','Four','Five'],photos},
 'warm-of-kiss':{photos},
 'melody-secret':{recipient:'Alex',message:'My confession',instagram:'alex.example',music:photos.slice(0,2)},
 'valentine-edition':{recipient:'Alex',sender:'Sam',message:'Our letter',first_meeting:'2025-01-01',first_date:'2025-02-01',proposal_date:'2025-03-01',promise:'Always',bucket_list:'See the sea',final_message:'Together',photos},
};
function setup(key:string,payload:any=examples[key]) {
 const calls:string[]=[];
 const handler=createHandler({env:{SUPABASE_URL:'https://db.example',SUPABASE_SERVICE_ROLE_KEY:'private',FL_ALLOWED_ORIGINS:'https://shop.example',FL_WORKER_SECRET:'fixture'},fetch:async(_,init)=>{
  const b=JSON.parse(String(init?.body));calls.push(b.p_action);
  return Response.json(b.p_action==='recipient.inspect'?{pin_hash:null,epoch:1}:{template_key:key,template_version:2,expires_at:new Date(Date.now()+600000).toISOString(),payload:{...payload,pin_hash:'secret',owner_email:'private@example.invalid'},uploads:[{private:true}]});
 }});
 return {calls,open:(requested=key)=>handler(new Request('https://db.example/functions/v1/foreverlink-api/gift/open',{method:'POST',headers:{origin:'https://shop.example','content-type':'application/json'},body:JSON.stringify({token,template_key:requested,template_version:2})}))};
}
for(const [key,input] of Object.entries(examples))test(`${key} projects its own recipient contract and authorized ordered media`,async()=>{
 const x=setup(key),r=await x.open();assert.equal(r.status,200);
 const {data}=await r.json();assert.equal(data.template_key,key);assert.equal(data.template_version,2);
 const media=key==='melody-secret'?data.payload.music:data.payload.photos;
 assert.equal(media.length,key==='melody-secret'?2:5);assert.equal(media[0].id,photos[0].id);
 assert.match(media[0].url,/https:\/\/db.example\/functions\/v1\/foreverlink-api\/gift\/media\//);
 assert.doesNotMatch(JSON.stringify(data),/pin_hash|owner_email|private@example|uploads/);
 if(key==='promises-i-made')assert.deepEqual(data.payload.promises,['One','Two','Three','Four','Five']);
 if(key==='valentine-edition')assert.equal(data.payload.first_meeting,'2025-01-01');
 if(key==='melody-secret')assert.equal(data.payload.instagram,'alex.example');
});
test('a response from another template cannot satisfy an open request',async()=>{assert.equal((await setup('warm-of-kiss').open('promises-i-made')).status,404);});
test('Valentine carries optional notes and at most two additional bucket items without changing existing gifts', async () => {
 const original = examples['valentine-edition'];
 for (const extra of [undefined, ['A second item'], ['A second item', 'A third item']]) {
  const result = await setup('valentine-edition', { ...original, first_date_note: 'Coffee at the station.', bucket_list_extra: extra }).open();
  assert.equal(result.status, 200);
  const { data: { payload } } = await result.json();
  assert.equal(payload.bucket_list, original.bucket_list);
  assert.deepEqual(payload.bucket_list_extra, extra);
  assert.equal(payload.first_date_note, 'Coffee at the station.');
  assert.equal(payload.first_meeting_note, undefined);
 }
 for (const patch of [{ bucket_list_extra: ['Two', 'Three', 'Four'] }, { bucket_list_extra: ['  '] }, { proposal_note: 'x'.repeat(241) }]) {
  assert.equal((await setup('valentine-edition', { ...original, ...patch }).open()).status, 502);
 }
});
test('malformed new product payload is rejected rather than initialized',async()=>{
 for(const [key,payload] of [['promises-i-made',{...examples['promises-i-made'],promises:['only one']}],['valentine-edition',{...examples['valentine-edition'],first_date:'2025-02-30'}],['melody-secret',{...examples['melody-secret'],instagram:'javascript:alert(1)'}]] as const)assert.equal((await setup(key,payload).open()).status,502);
});

test('NightSkyLove projects only its four fields and keeps media and dates in entry order', async () => {
 const ordered = [photos[3], photos[0], photos[2]];
 const dates = ['2025-10-04', '2024-02-29', '2025-09-18'];
 const story = 'We watched the stars.\n\nThe first light was ours.';
 const response = await setup('night-sky-love', { recipient: 'Avery', story, photos: ordered, dates }).open();
 assert.equal(response.status, 200);
 const { data: { payload } } = await response.json();
 assert.deepEqual(Object.keys(payload).sort(), ['dates', 'photos', 'recipient', 'story']);
 assert.equal(payload.recipient, 'Avery');
 assert.equal(payload.story, story);
 assert.deepEqual(payload.dates, dates);
 assert.deepEqual(payload.photos.map((item: { id: string }) => item.id), ordered.map(item => item.id));
});

test('NightSkyLove accepts no dates and rejects invalid or oversized payloads', async () => {
 const draft = { recipient: 'Avery', story: '🌌'.repeat(4000), photos: photos.slice(0, 1), dates: [] };
 assert.equal((await setup('night-sky-love', draft).open()).status, 200);
 for (const patch of [{ story: draft.story + 'x' }, { story: ' \n ' }, { dates: ['2025-02-29'] },
   { dates: Array(13).fill('2025-01-01') }, { photos: [] }, { photos: [photos[0], photos[0]] }]) {
  assert.equal((await setup('night-sky-love', { ...draft, ...patch }).open()).status, 502);
 }
});

test('Our evening projects only complete text and three distinct private photos in the chosen order', async () => {
 const ordered = [photos[2], photos[0], photos[1]];
 const draft = {
  recipient: 'Lee', sender: 'Sam', message: 'A letter', final_message: 'See you soon',
  times: ['00:00', '10:00', '12:00', '15:45', '23:59'], messages: ['a','b','c','d','e'],
  promises: ['x','y','z'], captions: ['C','A','B'], notes: ['Third','First','Second'], photos: ordered,
 };
 const result = await setup('our-evening', draft).open();
 assert.equal(result.status, 200);
 const { data } = await result.json();
 assert.deepEqual({ ...data.payload, photos: data.payload.photos.map(({ id }:{ id:string }) => ({ id })) }, draft);
 for (const file of data.payload.photos) assert.ok(file.url.endsWith(`/gift/media/${file.id}?session=${data.session}`));
 for (const patch of [
  { photos: [] }, { photos: photos.slice(0,2) }, { photos }, { photos: [photos[0],photos[1],photos[0]] },
  { photos: [null,photos[1],photos[0]] }, { captions: [' ','a','b'] }, { promises: ['a','b'] },
  { notes: ['a','b','c'.repeat(241)] }, { messages: ['a','b','c','d','e'.repeat(101)] },
  { times: ['00:00','01:00','24:00','03:00','04:00'] }, { message: 'a'.repeat(3001) }, { final_message: ' ' },
 ]) assert.equal((await setup('our-evening', { ...draft, ...patch }).open()).status, 502);
});
