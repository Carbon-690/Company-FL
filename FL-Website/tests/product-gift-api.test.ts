import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHandler } from '../supabase/functions/foreverlink-api/handler.ts';
import { storyComplete } from '../supabase/functions/foreverlink-api/story-gifts.ts';
const id='11111111-1111-4111-8111-111111111111', token='a'.repeat(64);
const photos=Array.from({length:5},(_,i)=>({id:`${i+1}1111111-1111-4111-8111-111111111111`}));
const examples:Record<string,any>={
 'promises-i-made':{recipient:'Alex',promises:['One','Two','Three','Four','Five'],photos},
 'warm-of-kiss':{photos},
 'melody-secret':{recipient:'Alex',message:'My confession',instagram:'alex.example',music:photos.slice(0,2)},
 'valentine-edition':{recipient:'Alex',sender:'Sam',message:'Our letter',first_meeting:'2025-01-01',first_date:'2025-02-01',proposal_date:'2025-03-01',promise:'Always',bucket_list:'See the sea',final_message:'Together',photos},
};
function setup(key:string,payload:any=examples[key],uploads:unknown[]=[{private:true}]) {
 const calls:string[]=[];
 const handler=createHandler({env:{SUPABASE_URL:'https://db.example',SUPABASE_SERVICE_ROLE_KEY:'private',FL_ALLOWED_ORIGINS:'https://shop.example',FL_WORKER_SECRET:'fixture'},fetch:async(_,init)=>{
  const b=JSON.parse(String(init?.body));calls.push(b.p_action);
  return Response.json(b.p_action==='recipient.inspect'?{pin_hash:null,epoch:1}:{template_key:key,template_version:2,expires_at:new Date(Date.now()+600000).toISOString(),payload:{...payload,pin_hash:'secret',owner_email:'private@example.invalid'},uploads});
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
 const custom = await setup('our-evening', { ...draft, music: [photos[3]] }).open();
 const song = (await custom.json()).data;
 assert.deepEqual(song.payload.music, [{ id: photos[3].id, url: song.payload.photos[0].url.replace(photos[2].id, photos[3].id) }]);
 for (const patch of [
  { music: [photos[3],photos[4]] }, { music: [null] }, { music: [photos[0]] }, { music: 'song.mp3' },
  { photos: [] }, { photos: photos.slice(0,2) }, { photos }, { photos: [photos[0],photos[1],photos[0]] },
  { photos: [null,photos[1],photos[0]] }, { captions: [' ','a','b'] }, { promises: ['a','b'] },
  { notes: ['a','b','c'.repeat(241)] }, { messages: ['a','b','c','d','e'.repeat(101)] },
  { times: ['00:00','01:00','24:00','03:00','04:00'] }, { message: 'a'.repeat(3001) }, { final_message: ' ' },
 ]) assert.equal((await setup('our-evening', { ...draft, ...patch }).open()).status, 502);
});

test('Miles Apart keeps illustration slots separate from authorised photos, the attachment and the song', async () => {
  const payload = {
    recipient: 'Alex', sender: 'Sam', heading: 'Hello', days_until: '0', days_together: '100',
    album: ['date', 'upload', 'car'], photos: [photos[1]], captions: ['One','Two','Three'], notes: ['A','B','C'],
    attachment: photos[0].id, music: [photos[2]], message: 'Dear Alex', final_message: 'See you soon',
    promises: ['A','B','C','D','E'],
  };
  const uploads = ['application/pdf', 'image/jpeg', 'audio/mpeg'].map((content_type, i) => ({ ...photos[i], content_type }));
  const open = (patch = {}) => setup('miles-apart', { ...payload, ...patch }, uploads).open();
  const response = await open();
  assert.equal(response.status, 200);
  const { data } = await response.json();
  assert.deepEqual(data.payload.album, payload.album);
  for (const promises of [['One'], ['First', 'Last'], payload.promises]) {
    assert.deepEqual((await (await open({ promises })).json()).data.payload.promises, promises);
  }
  for (const promises of [[], [' '], ['a'.repeat(101)], Array(6).fill('a'), null]) {
    assert.equal((await open({ promises })).status, 502);
  }
  assert.equal(data.payload.photos[0].id, photos[1].id);
  assert.equal(data.payload.attachment.pdf, true);
  assert.equal(data.payload.music[0].id, photos[2].id);
  assert.doesNotMatch(JSON.stringify(data), /pin_hash|owner_email|uploads/);
  assert.equal((await open({ album:['date','car','last'], photos:[], attachment:undefined, music:undefined })).status, 200);
  for (const patch of [
    { album: ['date','upload'] }, { album: Array(6).fill('upload') }, { album:['date','custom','upload'] },
    { days_until:'-1' }, { captions:['Too few'] }, { notes:['A','B','x'.repeat(141)] },
    { photos:[photos[0]] }, { attachment:photos[1].id }, { attachment:photos[4].id }, { music:[photos[1]] },
  ]) assert.equal((await open(patch)).status, 502);
});

test('story gifts resolve only bound uploads and project the chosen fields', async () => {
  const images = Array.from({ length: 8 }, (_, i) => ({
    id: 'a1111111-1111-4111-8111-11111111111' + i, content_type: 'image/jpeg',
  }));
  const song = { id, content_type: 'audio/mpeg' };
  const names = { recipient: 'Kai', sender: 'Jo' };
  const music = [{ id }];
  const book = {
    ...names, photos: images.map(({ id }) => ({ id })), music, message: 'Birthday letter',
    opening_note: 'A note', captions: ['1','2','3','4','5','6'], notes: ['a','b','c','d','e','f'],
  };
  const r = await setup('birthday-book', book, [song, ...images].reverse()).open();
  assert.equal(r.status, 200);
  const { data: { payload } } = await r.json();
  assert.deepEqual(payload.photos.map((p: { id: string }) => p.id), images.map(image => image.id));
  assert.equal(payload.music[0].id, id);
  assert.deepEqual(payload.notes, book.notes);
  assert.doesNotMatch(JSON.stringify(payload), /owner_email|pin_hash|content_type/);
  for (const patch of [{ notes: ['short'] }, { opening_note: ' ' }, { photos: images.slice(1) },
    { music: images.slice(0, 1) }, { photos: [...images.slice(0, 7), images[0]] }]) {
    assert.equal((await setup('birthday-book', { ...book, ...patch }, [...images, song]).open()).status, 502);
  }
  for (const count of [2,3,5,6]) {
    const wishes = { ...names, message: 'Happy birthday!', photos: images.slice(0, count), captions: Array(count).fill('') };
    assert.equal((await setup('make-some-wishes', wishes, images).open()).status, [3,5].includes(count) ? 200 : 502);
    assert.equal((await setup('make-some-wishes', { ...wishes, music }, [...images, song]).open()).status, 502);
  }
  const clock = await setup('missing-you-oclock', names).open();
  assert.deepEqual((await clock.json()).data.payload, names);
  assert.equal((await setup('missing-you-oclock', { ...names, music }, [song]).open()).status, 200);
  assert.equal((await setup('missing-you-oclock', { ...names, music }, images).open()).status, 502);
});

const storyPhotos = Array.from({ length: 9 }, (_, i) => ({ id: 'a2222222-2222-4222-8222-22222222222' + i }));
const storyAudio = [{ id }];
// The upload query need not return rows in the order the buyer selected them.
const boundMedia = [
  ...storyPhotos.map(file => ({ ...file, content_type: 'image/webp' })).reverse(),
  { id, content_type: 'audio/mpeg' },
];
const names = { recipient: 'Lee', sender: 'Morgan', message: 'My own letter' };
const lines = (n: number, label: string) => Array.from({ length: n }, (_, i) => label + (i + 1));
type StoryFixture = Record<string, unknown> & { photos?: { id: string }[]; music?: { id: string }[] };

async function checkStory(key: string, input: StoryFixture) {
  const response = await setup(key, input, boundMedia).open();
  assert.equal(response.status, 200, key);
  const { data } = await response.json();
  const { payload, session } = data;
  assert.equal(data.template_key, key);
  assert.doesNotMatch(JSON.stringify(payload), /pin_hash|owner_email|content_type|uploads/);
  // Strip generated URLs for an exact comparison, including all ordered nested values.
  const projected = { ...payload };
  for (const field of ['photos', 'music', 'voice']) {
    if (payload[field] === undefined) continue;
    projected[field] = payload[field].map((file: { id: string; url: string }) => {
      assert.ok(file.url === `https://db.example/functions/v1/foreverlink-api/gift/media/${file.id}?session=${session}`);
      return { id: file.id };
    });
  }
  const { music, ...writing } = input;
  const track = key === 'birthday-picnic' ? 'voice' : 'music';
  assert.deepEqual(projected, music?.length ? { ...writing, [track]: music } : writing);
  // A valid ID from another order or an upload of the wrong kind cannot fill a slot.
  for (const field of ['photos', 'music'] as const) {
    const first = input[field]?.[0];
    if (!first) continue;
    const missing = boundMedia.filter(file => file.id !== first.id);
    const wrong = { ...first, content_type: field === 'music' ? 'image/webp' : 'audio/mpeg' };
    for (const uploads of [missing, [...missing, wrong]]) {
      assert.equal((await setup(key, input, uploads).open()).status, 502, key + ' ' + field);
    }
  }
}

async function rejectStory(key: string, input: StoryFixture, patches: Record<string, unknown>[]) {
  for (const patch of [{ recipient: ' ' }, { sender: '' }, { message: '' }, { unknown: 'extra' }, ...patches]) {
    const response = await setup(key, { ...input, ...patch }, boundMedia).open();
    assert.equal(response.status, 502, key + ' ' + Object.keys(patch).join(', '));
    assert.equal((await response.json()).error.code, 'GIFT_UNAVAILABLE');
  }
}

test('Make Some Wishes preserves optional age and separate captions', async () => {
  const gift = { ...names, age: '21', photos: storyPhotos.slice(0, 3), captions: ['', 'A special day', ''] };
  await checkStory('make-some-wishes', gift);
  await rejectStory('make-some-wishes', gift, [{ age:'0' }, { age:'01' }, { age:'9999' }, { age:21 }]);
});

test('Birthday Airmail keeps each plan and memory paired and requires a scratchable age', async () => {
  const key = 'birthday-airmail';
  const card = {
    ...names, age: '1', photos: storyPhotos.slice(0, 1), captions: ['At the beach'], notes: ['Your smile'],
    plan_titles: lines(3, 'Plan '), plan_details: lines(3, 'Details '),
  };
  await checkStory(key, card);
  await checkStory(key, {
    ...card, age: '999', photos: storyPhotos.slice(0, 8), captions: lines(8, 'Memory '), notes: lines(5, 'Reason '),
    sign: 'Cheers', goodbye: 'See you soon', message: '🎂'.repeat(3000),
  });
  await rejectStory(key, card, [
    { age: '' }, { age: '0' }, { age: '1000' }, { photos: [], captions: [] },
    { photos: storyPhotos, captions: lines(9, 'Photo ') }, { photos: [card.photos[0], card.photos[0]], captions: ['A', 'B'] },
    { captions: [] }, { captions: [' '] }, { captions: ['X'.repeat(63)] }, { notes: [] }, { notes: lines(6, 'Reason ') },
    { plan_titles: ['Only one'] }, { plan_details: ['One', 'Two', ''] }, { music: storyAudio },
  ]);
});

test('Birthday Picnic supports no photos, an optional ticket and a private voice note', async () => {
  const key = 'birthday-picnic';
  const basket = { ...names, photos: [], captions: [] };
  assert.equal(storyComplete(key, basket), false);
  assert.equal(storyComplete(key, { ...basket, age: '' }), false);
  assert.equal(storyComplete(key, { ...basket, age: '23' }), true);
  await checkStory(key, basket); // Issued gifts without an age still open.
  await checkStory(key, {
    ...names, photos: storyPhotos.slice(0, 8), captions: ['', ...lines(7, 'Note ')], age: '23',
    pose_photos: ['8', 'art:2', '', '6'], sign: 'Always', ps: 'Smile!', caption: 'A picnic to remember', ticket_title: 'Sunset', ticket_note: 'At five',
    music: storyAudio,
  });
  await checkStory(key, { ...basket, age:'24', pose_photos:['art:3','','',''] });
  await rejectStory(key, basket, [
    { pose_photos:['art:4','','',''] },
    { pose_photos: ['1','0','0','0'] }, { pose_photos: ['0','0','0'] }, { pose_photos: [0,0,0,0] },
    { pose_photos: ['0','0','0','https://example.com/photo'] },
    { age: '04' }, { age: '-2' }, { ticket_note: 'Missing the title' }, { ticket_title: 'T'.repeat(36) },
    { photos: storyPhotos, captions: lines(9, 'Photo ') }, { photos: [storyPhotos[0]] },
    { photos: [storyPhotos[0]], captions: ['X'.repeat(111)] }, { voice: storyAudio }, { music: [...storyAudio, ...storyAudio] },
  ]);
});

test('A Year Together checks leap days, five memories and an optional sixth closing photo', async () => {
  const key = 'a-year-together';
  const year = {
    ...names, year: '2025', days: '0', plays: '0', intro: 'This year', day_note: 'I missed you',
    stat_values: lines(6, ''), stat_labels: lines(6, 'Count '), stat_notes: lines(6, 'Story '),
    photos: storyPhotos.slice(0, 5), titles: lines(5, 'Title '), captions: lines(5, 'Caption '),
    months: ['March', 'May', 'June', 'October', 'December'], track: 'Our song', promises: lines(4, 'Promise '),
  };
  await checkStory(key, year);
  await checkStory(key, {
    ...year, year: '2024', days: '366', plays: '999999', photos: storyPhotos.slice(0, 6), artist: 'Our band',
    closing: 'All my love', postscript: 'Another year?', music: storyAudio, message: 'Y'.repeat(2400),
  });
  await rejectStory(key, year, [
    { year: '9999' }, { days: '366' }, { year: '2024', days: '367' }, { days: '-1' }, { plays: '1000000' },
    { stat_values: lines(5, '') }, { stat_labels: lines(6, 'X'.repeat(30)) }, { stat_notes: lines(7, 'Note ') },
    { photos: storyPhotos.slice(0, 4) }, { photos: storyPhotos.slice(0, 7) }, { postscript: 'No sixth photo' },
    { titles: lines(4, 'Title ') }, { months: ['Mayday', ...year.months.slice(1)] }, { captions: lines(6, 'Caption ') },
    { track: ' ' }, { promises: lines(3, 'Promise ') }, { message: 'Y'.repeat(2401) },
  ]);
});

for (const key of ['girlfriend-board-exam', 'boyfriend-board-exam']) {
  test(key + ' keeps the answer in range, preserves order and rejects extra question fields', async () => {
    const first = { question: 'Where did we meet?', choices: ['School', 'Work'], answer: 'B', dare: 'Tell the story' };
    const paper = { ...names, questions: [first] };
    await checkStory(key, paper);
    const questions = lines(20, 'Question ').map((question, i) => ({
      question, choices: lines(6, 'Choice '), answer: 'ABCDEF'[i % 6], reaction: 'Hug ' + i, dare: 'Dare ' + i,
    }));
    await checkStory(key, { ...paper, questions, message: 'Q'.repeat(600), closing_note: 'C'.repeat(300), music: storyAudio });
    const invalidRows = [
      { question: '' }, { question: 'Q'.repeat(121) }, { answer: 'C' }, { answer: 'a' }, { answer: 'AB' },
      { choices: ['One'] }, { choices: lines(7, 'Choice ') }, { choices: ['One', ' '] },
      { choices: ['One', 'Z'.repeat(61)] }, { choices: ['One', { text: 'Two' }] },
      { dare: ' ' }, { reaction: 'R'.repeat(121) }, { preview: true }, { owner_email: 'private@example.invalid' },
    ];
    await rejectStory(key, paper, [
      { questions: [] }, { questions: [null] }, { questions: [...questions, first] },
      ...invalidRows.map(row => ({ questions: [first, { ...first, ...row }] })),
      { message: 'Q'.repeat(601) }, { closing_note: 'C'.repeat(301) }, { photos: [] }, { music: [null] },
    ]);
    const other = key === 'girlfriend-board-exam' ? 'boyfriend-board-exam' : 'girlfriend-board-exam';
    assert.equal((await setup(key, paper).open(other)).status, 404);
  });
}

test('All Our Sundays keeps chapter labels separate from ordered, optionally captioned photos', async () => {
  const key = 'all-our-sundays';
  const album = {
    ...names, photos: storyPhotos.slice(0, 1), captions: [''], dates: ['', '', '', ''],
    ending: 'One more page?', invite_title: 'A day together',
  };
  await checkStory(key, album);
  await checkStory(key, {
    ...album, photos: storyPhotos, captions: lines(9, 'Sunday '), dates: ['April', '', 'Home', 'Now'],
    invite_when: 'Tomorrow', invite_where: 'Here', invite_note: 'Bring a book!', sign: 'Love,', music: storyAudio,
  });
  await rejectStory(key, album, [
    { photos: [], captions: [] }, { dates: ['Only one'] }, { message: 'a'.repeat(131) },
    { captions: ['b'.repeat(56)] }, { invite_title: ' ' }, { chapters: [] },
  ]);
});

test('For Those Days keeps all five dates and postscripts paired and requires real calendar dates', async () => {
  const key = 'for-those-days';
  const bundle = {
    ...names, intro: 'For you', occasions: lines(5, 'Day '), letters: lines(5, 'When '),
    dates: ['', '2024-02-29', '', '2026-12-31', ''], postscripts: ['One', '', '', 'Four', ''],
  };
  await checkStory(key, bundle);
  await rejectStory(key, bundle, [
    { dates: ['', '2025-02-29', '', '', ''] }, { dates: ['2025-12-01'] }, { postscripts: [] },
    { letters: lines(4, 'Note ') }, { occasions: ['', 'B', 'C', 'D', 'E'] }, { music: storyAudio }, { photos: [] },
  ]);
});

test('The Rose I Kept binds a title and a caption to each memory and five reasons to the petals', async () => {
  const key = 'the-rose-i-kept';
  const rose = {
    ...names, photos: storyPhotos.slice(0, 4), titles: lines(4, 'Title '), captions: lines(4, 'Photo '),
    opening: 'A rose', beginning: 'That morning', reasons: lines(5, 'Reason '),
    closing: 'Meet me?', invitation: 'This weekend', inscription: 'Our place',
  };
  await checkStory(key, rose);
  await rejectStory(key, rose, [
    { photos: storyPhotos.slice(0, 5), captions: lines(5, 'C'), titles: lines(5, 'T') },
    { titles: [] }, { captions: [] }, { reasons: lines(4, 'R') }, { music: storyAudio }, { inscription: '' },
  ]);
});

for (const key of ['im-sorry-for-her', 'im-sorry-for-him']) {
  test(key + ' preserves mood and answer positions and disallows personal photos and recipient choices', async () => {
    const note = { ...names, apology: 'I am sorry.', promise: 'I will listen.' };
    await checkStory(key, note);
    await checkStory(key, {
      ...note, responses: lines(5, 'Mood '), notes: ['One', '', '', '', 'Five'], answers: lines(6, 'Answer '), music: storyAudio,
    });
    await rejectStory(key, note, [
      { apology: '' }, { promise: ' ' }, { message: 'x'.repeat(1201) }, { choices: [] }, { photos: storyPhotos },
      { notes: lines(6, 'Note ') }, { responses: lines(4, 'Mood ') }, { answers: lines(5, 'Answer ') },
    ]);
  });
}
