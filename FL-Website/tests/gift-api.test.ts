import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHandler } from '../supabase/functions/foreverlink-api/handler.ts';

const token='a'.repeat(64),session='b'.repeat(64),uid='11111111-1111-4111-8111-111111111111';
const api='https://db.example/functions/v1/foreverlink-api';
const env={SUPABASE_URL:'https://db.example',SUPABASE_SERVICE_ROLE_KEY:'service-only',FL_ALLOWED_ORIGINS:'https://shop.example',FL_WORKER_SECRET:'fixture-worker'};
const expiry=new Date(Date.now()+600_000).toISOString();
const data={expires_at:expiry,preview:false,template_key:'hold-me-close',template_version:2,
  payload:{recipient:'<img src=x onerror=alert(1)>',sender:'Sam',message:'A private letter',photos:[{id:uid}],music:null},
  uploads:[{id:uid,bucket:'foreverlink-private',path:`orders/${uid}/${uid}`,content_type:'image/jpeg',size_bytes:30}],pin_hash:'never-public',owner_email:'never-public'};
function setup(overrides:Record<string,any>={}) {
  const calls:{action:string;payload:any}[]=[];let storageCalls=0;
  const handler=createHandler({env,fetch:async(input,init)=>{
    const url=String(input);
    if(url.endsWith('/auth/v1/user'))return Response.json({id:uid,email:'buyer@example.invalid',email_confirmed_at:'now',is_anonymous:false});
    if(url.includes('/storage/v1/')) {storageCalls++;assert.equal(new Headers(init?.headers).get('range'),'bytes=0-9');return new Response(new Uint8Array(10),{status:206,headers:{'content-type':'image/jpeg','content-range':'bytes 0-9/30','content-length':'10','etag':'private-storage-etag'}});}
    const body=JSON.parse(String(init?.body));calls.push({action:body.p_action,payload:body.p_payload});
    if(Object.hasOwn(overrides,body.p_action))return Response.json(overrides[body.p_action]);
    return Response.json(body.p_action==='recipient.inspect'?{pin_hash:null,epoch:1}:body.p_action==='recipient.media'?{upload:data.uploads[0]}:body.p_action==='origin.allowed'?{allowed:true}:data);
  }});
  const post=(path:string,body:any,origin='https://gift.example')=>handler(new Request(`${api}/gift/${path}`,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)}));
  return {handler,post,calls,storageCalls:()=>storageCalls};
}
const open={token,template_key:'hold-me-close',template_version:2};
test('recipient open needs no customer login, hashes tokens and excludes private fields',async()=>{
  const x=setup();const response=await x.post('open',open);assert.equal(response.status,200);
  assert.equal(response.headers.get('access-control-allow-origin'),'https://gift.example');assert.equal(response.headers.get('cache-control'),'no-store');
  const body=await response.json();assert.match(body.data.session,/^[a-f0-9]{64}$/);assert.equal(body.data.payload.recipient,data.payload.recipient);
  assert.match(body.data.payload.photos[0].url,/\/gift\/media\/11111111-1111-4111-8111-111111111111\?session=/);
  assert.doesNotMatch(JSON.stringify(body),/service-only|never-public|"uploads"|"bucket"|"path"|"pin_hash"/);
  const inspect=x.calls.find(c=>c.action==='recipient.inspect')!;assert.match(inspect.payload._share_hash,/^[a-f0-9]{64}$/);assert.notEqual(inspect.payload._share_hash,token);
  assert.equal(x.calls.some(c=>JSON.stringify(c.payload).includes(`"token":"${token}"`)),false);
});
test('a short gift token opens without a PIN and reaches both RPCs in its original case',async()=>{
  const shortToken='A7bC2d';
  const x=setup();
  const response=await x.post('open',{...open,token:shortToken});
  assert.equal(response.status,200);
  const payload=(await response.json()).data;
  assert.match(payload.session,/^[a-f0-9]{64}$/);
  assert.equal(payload.payload.recipient,data.payload.recipient);
  assert.doesNotMatch(JSON.stringify(payload),/A7bC2d|_short_token/);
  const calls=x.calls.filter(c=>c.action==='recipient.inspect'||c.action==='recipient.open');
  assert.deepEqual(calls.map(c=>[c.action,c.payload._short_token,c.payload._share_hash]),[
    ['recipient.inspect',shortToken,undefined],
    ['recipient.open',shortToken,undefined],
  ]);
});
test('PIN challenge returns no session/content and wrong PIN never opens a session',async()=>{
  const hash='pbkdf2-sha256$600000$'+'0'.repeat(32)+'$'+'0'.repeat(64);
  for(const giftToken of [token,'A7bC2d']) {
    const x=setup({'recipient.inspect':{pin_hash:hash,epoch:1}});
    const missing=await x.post('open',{...open,token:giftToken});
    assert.equal(missing.status,200);assert.deepEqual(await missing.json(),{data:{pin_required:true}});
    const wrong=await x.post('open',{...open,token:giftToken,pin:'1234'});
    assert.equal(wrong.status,401);assert.equal((await wrong.json()).error.code,'PIN_INVALID');
    assert.equal(x.calls.some(c=>c.action==='recipient.open'),false);
  }
});
test('valid salted PIN preserves its leading zero and forwards the concurrent epoch check to SQL',async()=>{
  const pin='0123';
  const salt=new Uint8Array(16);const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(pin),'PBKDF2',false,['deriveBits']);
  const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},key,256);
  const hex=Array.from(new Uint8Array(bits),v=>v.toString(16).padStart(2,'0')).join('');
  const hash=`pbkdf2-sha256$600000$${'0'.repeat(32)}$${hex}`;
  const x=setup({'recipient.inspect':{pin_hash:hash,epoch:7}});assert.equal((await x.post('open',{...open,pin})).status,200);
  const p=x.calls.find(c=>c.action==='recipient.open')!.payload;assert.equal(p._epoch,7);assert.equal(p._pin_hash,hash);assert.equal(p.pin,undefined);
});
test('durable limiter denial remains an error without opening recipient session',async()=>{
  for(const giftToken of [token,'2AbcD7']) {
    const x=setup({'recipient.inspect':{denied:true,reason:'rate_limited'}});
    const response=await x.post('open',{...open,token:giftToken});
    assert.equal(response.status,429);
    assert.equal(x.calls.some(c=>c.action==='recipient.open'),false);
  }
});
test('short-token lookups share a fallback bucket when the Cloudflare client address is missing',async()=>{
  const x=setup({'recipient.inspect':{denied:true,reason:'unavailable'}});
  const clientHeaders: Record<string,string>[]=[
    {'x-forwarded-for':'192.0.2.1'},
    {'x-forwarded-for':'192.0.2.2'},
    {'x-forwarded-for':'192.0.2.1','cf-connecting-ip':'198.51.100.1'},
  ];
  for(const headers of clientHeaders) {
    const request=new Request(`${api}/gift/open`,{method:'POST',
      headers:{origin:'https://gift.example','content-type':'application/json',...headers},
      body:JSON.stringify({...open,token:'A7bC2d'})});
    assert.equal((await x.handler(request)).status,404);
  }
  const buckets=x.calls.filter(c=>c.action==='recipient.inspect').map(c=>c.payload._client_hash);
  assert.equal(buckets.length,3);
  assert.equal(buckets[0],buckets[1]);
  assert.notEqual(buckets[0],buckets[2]);
});
test('invalid capability, unknown fields and malformed PINs are rejected before token lookup',async()=>{
  const x=setup();for(const p of [{...open,token:uid},{...open,token:'x'.repeat(64)},{...open,order_id:uid},{...open,template_key:'unsupported-template'}])assert.equal((await x.post('open',p,'https://shop.example')).status,400);
  for(const token of ['ABC123','Abcde1','Abcd１２','Abé12D','Abc-12','Ab1cd2x','Ab1cd2\n'])assert.equal((await x.post('open',{...open,token},'https://shop.example')).status,400);
  for(const pin of [1234,'123','12345','123456',' 1234','123a',null])assert.equal((await x.post('open',{...open,pin},'https://shop.example')).status,400);
  assert.equal(x.calls.length,0);
});
test('short gift tokens cannot authorize a session refresh or a media request',async()=>{
  const x=setup();
  const shortToken='A7bC2d';
  assert.equal((await x.post('session',{session:shortToken},'https://shop.example')).status,400);
  const media=await x.handler(new Request(`${api}/gift/media/${uid}?session=${shortToken}`,{headers:{origin:'https://shop.example'}}));
  assert.equal(media.status,400);
  assert.equal(x.calls.length,0);
  assert.equal(x.storageCalls(),0);
});
test('session refresh uses session hash and constructs only current authorized media URLs',async()=>{
  const x=setup();const response=await x.post('session',{session});assert.equal(response.status,200);const body=await response.json();assert.equal(body.data.session,session);
  assert.equal(x.calls.find(c=>c.action==='recipient.session')!.payload._session_hash===session,false);
});
test('media URLs use configured public API origin rather than the incoming Host',async()=>{
  const x=setup();const r=await x.handler(new Request('https://untrusted-host.example/functions/v1/foreverlink-api/gift/session',{method:'POST',headers:{origin:'https://shop.example','content-type':'application/json'},body:JSON.stringify({session})}));
  assert.equal(r.status,200);assert.equal(new URL((await r.json()).data.payload.photos[0].url).origin,'https://db.example');
});
test('private media reauthorizes before streaming a range with private cache headers',async()=>{
  const x=setup();const response=await x.handler(new Request(`${api}/gift/media/${uid}?session=${session}`,{headers:{origin:'https://gift.example',range:'bytes=0-9'}}));
  assert.equal(response.status,206);assert.equal(response.headers.get('content-type'),'image/jpeg');assert.equal(response.headers.get('content-range'),'bytes 0-9/30');assert.equal(response.headers.get('cache-control'),'private, no-store');assert.equal(response.headers.get('etag'),null);assert.equal((await response.arrayBuffer()).byteLength,10);assert.equal(x.storageCalls(),1);
  assert.equal(x.calls.find(c=>c.action==='recipient.media')!.payload.upload_id,uid);
});
test('denied media session cannot reach Storage and malformed ranges are refused',async()=>{
  const x=setup({'recipient.media':{denied:true,reason:'unavailable'}});
  const r=await x.handler(new Request(`${api}/gift/media/${uid}?session=${session}`,{headers:{origin:'https://shop.example'}}));assert.equal(r.status,404);assert.equal(x.storageCalls(),0);
  const y=setup();const malformed=await y.handler(new Request(`${api}/gift/media/${uid}?session=${session}`,{headers:{origin:'https://shop.example',range:'bytes=0-1,3-5'}}));assert.equal(malformed.status,416);assert.equal(y.storageCalls(),0);
});
test('unapproved artifact origins fail',async()=>{
  const x=setup({'origin.allowed':{allowed:false}});assert.equal((await x.post('open',open)).status,403);
});
test('a verified owner cannot mint a retired preview link',async()=>{
  const x=setup({'gifts.preview':{url:'https://gift.example/',expires_at:expiry,preview:true}});
  const response=await x.handler(new Request(api,{method:'POST',headers:{origin:'https://shop.example',authorization:'Bearer customer','content-type':'application/json'},body:JSON.stringify({action:'gifts.preview',payload:{order_id:uid}})}));
  assert.equal(response.status,400);
  assert.equal((await response.json()).error.code,'UNKNOWN_ACTION');
  assert.equal(x.calls.length,0);
});
test('a legacy owner-preview session response is rejected at the API boundary',async()=>{
  const x=setup({'recipient.session':{...data,preview:true}});
  const response=await x.post('session',{session});
  assert.equal(response.status,404);
  assert.deepEqual(Object.keys(await response.json()),['error']);
});
test('supported queued generation invokes the private preparation boundary before successful completion',async()=>{
  const x=setup({'jobs.claim':{jobs:[{id:uid,kind:'artifact.fulfil',lease_token:uid}]},'jobs.prepare':{order_id:uid,template_key:'hold-me-close',template_version:2},'gifts.prepare_internal':{prepared:true,released:true}});
  const r=await x.handler(new Request(`${api}/internal/jobs`,{method:'POST',headers:{authorization:'Bearer fixture-worker'}}));assert.equal(r.status,200);
  assert.equal((await r.json()).data.jobs[0].completed,true);
  assert.equal(x.calls.find(c=>c.action==='gifts.prepare_internal')?.payload.order_id,uid);
  assert.equal(x.calls.find(c=>c.action==='jobs.finish')?.payload.success,true);
});

test('gifts.link keeps the bound version and exact token while returning a clean recipient address', async () => {
  const hosts = {
    'our-evening': 'our-evening.foreverlink.online',
    'night-sky-love': 'constellation-love.pages.dev',
    'melody-secret': 'melody-secret.foreverlink.online',
    'valentine-edition': 'valentine-edition.foreverlink.online',
    'warm-of-kiss': 'warm-of-kiss.foreverlink.online',
    'hold-me-close': 'hold-me-close.foreverlink.online',
    'promises-i-made': 'promises-i-made.foreverlink.online',
  };
  for (const [template_key, host] of Object.entries(hosts)) {
    for (const giftToken of ['A7bC2d', token]) {
      const release = { template_key, template_version: 2, preview: false };
      const url = 'https://' + host + '/v2/#gift=' + giftToken;
      const x = setup({ 'gifts.link': { ...release, url } });
      const request = (signedIn: boolean) => x.handler(new Request(api, {
        method: 'POST', headers: signedIn ? { authorization: 'Bearer buyer' } : {},
        body: JSON.stringify({ action: 'gifts.link', payload: { order_id: uid } }),
      }));
      assert.equal((await request(false)).status, 401);
      assert.equal(x.calls.length, 0);
      const response = await request(true);
      assert.equal(response.status, 200);
      assert.deepEqual((await response.json()).data, { ...release, url: 'https://' + host + '/#gift=' + giftToken });
      assert.deepEqual(x.calls, [{ action: 'gifts.link', payload: { order_id: uid } }]);
    }
  }
});
