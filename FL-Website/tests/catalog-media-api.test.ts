import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHandler } from '../supabase/functions/foreverlink-api/handler.ts';

const actor='f6000000-0000-4000-8000-000000000001';
const upload={id:actor,bucket:'foreverlink-catalog',path:`products/xxx1/${actor}.png`,content_type:'image/png',size_bytes:32};
const product={id:'xxx1',cover_image:{id:actor,url:`https://db.example/storage/v1/object/public/${upload.bucket}/${upload.path}`,alt:''}};
function setup(options:{deny?:boolean;storageError?:boolean;bytes?:Uint8Array;size?:number;invalidPath?:boolean;cleanupError?:boolean}={}) {
  const calls:{url:string;body:any;init?:RequestInit}[]=[];
  const handler=createHandler({env:{SUPABASE_URL:'https://db.example',SUPABASE_SERVICE_ROLE_KEY:'test-service-key'},fetch:async(input,init)=>{
    const url=String(input),body=init?.body?JSON.parse(String(init.body)):null;calls.push({url,body,init});
    if(url.endsWith('/auth/v1/user'))return Response.json({id:actor,email:'admin@example.invalid',email_confirmed_at:'2026-11-11'});
    if(url.includes('/rest/v1/rpc/')) {
      if(options.deny)return Response.json({code:'P0001',message:'Administrator access is required.'},{status:400});
      const action=body.p_action;
      if(action.endsWith('.prepare')||action.endsWith('.inspect'))return Response.json({upload:{...upload,...(options.invalidPath?{bucket:'foreverlink-private',path:`orders/${actor}/${actor}.png`}:{})}});
      if(action.endsWith('.delete'))return Response.json({product,paths:[{bucket:upload.bucket,path:upload.path}]});
      if(action.endsWith('.pending'))return Response.json({deletions:[{id:actor,filename:'cover.png'}]});
      return Response.json({product});
    }
    if(url.includes('/storage/v1/')) {
      if(options.storageError)return Response.json({error:'storage down'},{status:503});
      if(url.includes('/object/upload/sign/'))return Response.json({url:`/object/upload/sign/${upload.bucket}/${upload.path}?token=fixture`});
      if(init?.method==='DELETE')return options.cleanupError?Response.json({error:'cleanup down'},{status:503}):Response.json([]);
      const bytes=options.bytes??new Uint8Array([137,80,78,71,13,10,26,10,...Array(24).fill(0)]);
      return new Response(new Uint8Array(bytes).buffer,{status:206,headers:{'content-type':'image/png','content-range':`bytes 0-31/${options.size??32}`}});
    }
    throw new Error(`Unexpected request ${url}`);
  }});
  const request=(action:string,payload:Record<string,unknown>,authenticated=true)=>handler(new Request('https://edge.example/functions/v1/foreverlink-api',{method:'POST',headers:{'content-type':'application/json',...(authenticated?{authorization:'Bearer session'}:{})},body:JSON.stringify({action,payload})}));
  return {calls,request};
}
const prepare={product_id:'xxx1',filename:'cover.png',content_type:'image/png',size_bytes:32};
test('catalogue upload signing follows current database administrator authorization',async()=>{
  const x=setup();const response=await x.request('admin.catalog.media.prepare',prepare);assert.equal(response.status,200);
  const data=(await response.json()).data;assert.match(data.upload.signed_url,/\/foreverlink-catalog\/products\/xxx1\//);
  assert.equal(x.calls[1].url,'https://db.example/rest/v1/rpc/fl_catalog_media');assert.equal(x.calls[1].body.p_actor,actor);
  assert.equal(x.calls[1].body.p_payload._public_base,'https://db.example');
  assert.equal(x.calls.at(-1)?.body.upsert,undefined);
  const denied=setup({deny:true});assert.equal((await denied.request('admin.catalog.media.prepare',prepare)).status,403);assert.equal(denied.calls.length,2);
  const signedOut=setup();assert.equal((await signedOut.request('admin.catalog.media.prepare',prepare,false)).status,401);assert.equal(signedOut.calls.length,0);
});
test('catalogue media validation rejects arbitrary destinations, image types, excess size and malformed order',async()=>{
  const x=setup();for(const payload of [{...prepare,content_type:'image/svg+xml'},{...prepare,size_bytes:5242881},{...prepare,size_bytes:0},{...prepare,path:'other'},{...prepare,_public_base:'https://evil.invalid'}])assert.equal((await x.request('admin.catalog.media.prepare',payload)).status,400);
  for(const images of [null,[{id:actor,alt:'a'.repeat(301)}],[{id:actor,alt:'ok',url:'https://evil.invalid'}],[{id:actor,alt:''},{id:actor,alt:''}],[{id:actor,alt:''},{id:'f6000000-0000-4000-8000-000000000002',alt:''}]])assert.equal((await x.request('admin.catalog.media.update',{product_id:'xxx1',images})).status,400);
  assert.equal(x.calls.length,0);
  const wrongBucket=setup({invalidPath:true});assert.equal((await wrongBucket.request('admin.catalog.media.prepare',prepare)).status,502);assert.equal(wrongBucket.calls.length,2);
});
test('catalogue completion validates image signature and actual byte size before publishing',async()=>{
  const payload={product_id:'xxx1',upload_id:actor};
  const x=setup();assert.equal((await x.request('admin.catalog.media.complete',payload)).status,200);
  assert.deepEqual(x.calls.filter(c=>c.body?.p_action).map(c=>c.body.p_action),['admin.catalog.media.inspect','admin.catalog.media.complete','admin.catalog.media.pending','admin.catalog.media.delete','admin.catalog.media.deleted']);
  for(const options of [{bytes:new Uint8Array(32)},{size:100}]) {
    const y=setup(options);assert.equal((await y.request('admin.catalog.media.complete',payload)).status,400);assert.equal(y.calls.some(c=>c.body?.p_action==='admin.catalog.media.complete'),false);
  }
});
test('cover description retains the image identity and normalizes alt text',async()=>{
  const x=setup();const response=await x.request('admin.catalog.media.update',{product_id:'xxx1',images:[{id:actor,alt:'  Product cover  '}]});assert.equal(response.status,200);
  assert.deepEqual(x.calls.at(-1)?.body.p_payload.images,[{id:actor,alt:'Product cover'}]);
  assert.deepEqual((await response.json()).data.product,product);
});
test('deletion hides the image first and only finishes after storage removal succeeds',async()=>{
  const payload={product_id:'xxx1',upload_id:actor};const x=setup();assert.equal((await x.request('admin.catalog.media.delete',payload)).status,200);
  assert.deepEqual(x.calls.filter(c=>c.body?.p_action).map(c=>c.body.p_action),['admin.catalog.media.delete','admin.catalog.media.deleted']);
  assert.deepEqual(x.calls.find(c=>c.init?.method==='DELETE')?.body,{prefixes:[upload.path]});
  const failing=setup({storageError:true});const response=await failing.request('admin.catalog.media.delete',payload);assert.equal(response.status,502);
  assert.equal(failing.calls.some(c=>c.body?.p_action==='admin.catalog.media.deleted'),false);
  assert.match((await response.json()).error.message,/retry|try again/i);
});
test('internal catalogue inspect/deleted actions cannot be invoked by browser callers',async()=>{
  const x=setup();for(const action of ['admin.catalog.media.inspect','admin.catalog.media.deleted'])assert.equal((await x.request(action,{product_id:'xxx1',upload_id:actor})).status,400);assert.equal(x.calls.length,0);
});
test('pending catalogue removals can be recovered after refresh through an administrator-only listing',async()=>{
  const x=setup();const response=await x.request('admin.catalog.media.pending',{product_id:'xxx1'});assert.equal(response.status,200);
  assert.deepEqual((await response.json()).data,{deletions:[{id:actor,filename:'cover.png'}]});
  assert.equal(x.calls.at(-1)?.url,'https://db.example/rest/v1/rpc/fl_catalog_media');
  assert.deepEqual(x.calls.at(-1)?.body.p_payload,{product_id:'xxx1'});
  const denied=setup({deny:true});assert.equal((await denied.request('admin.catalog.media.pending',{product_id:'xxx1'})).status,403);
  const signedOut=setup();assert.equal((await signedOut.request('admin.catalog.media.pending',{product_id:'xxx1'},false)).status,401);assert.equal(signedOut.calls.length,0);
  for(const payload of [{},{product_id:'xxx1',upload_id:actor}])assert.equal((await x.request('admin.catalog.media.pending',payload)).status,400);
});

test('successful cover replacement remains successful when old-file cleanup fails',async()=>{
  const x=setup({cleanupError:true});
  const response=await x.request('admin.catalog.media.complete',{product_id:'xxx1',upload_id:actor});
  assert.equal(response.status,200);
  assert.deepEqual((await response.json()).data.product,product);
  assert.equal(x.calls.some(c=>c.body?.p_action==='admin.catalog.media.deleted'),false);
});
