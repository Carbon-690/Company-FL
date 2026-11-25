import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHandler } from '../supabase/functions/foreverlink-api/handler.ts';

const actor = '11111111-1111-4111-8111-111111111111';
const env = { SUPABASE_URL: 'https://db.example', SUPABASE_SERVICE_ROLE_KEY: 'private-test-key', SUPABASE_ANON_KEY: 'public-test-key', FL_ALLOWED_ORIGINS: 'https://shop.example' };
function setup(options: { invalidUser?: boolean; rpc?: (body: any) => any; storage?: (url:string,init?:RequestInit)=>Response; extra?: Record<string,string> } = {}) {
  const calls: {url:string;body:any}[]=[];
  const fetcher=async(input:string|URL|Request,init?:RequestInit)=>{
    const url=String(input),body=init?.body?JSON.parse(String(init.body)):null; calls.push({url,body});
    if(url.endsWith('/auth/v1/user')) return Response.json(options.invalidUser?{error:'bad token'}:{id:actor,email:'buyer@example.invalid',email_confirmed_at:'2026-11-09',is_anonymous:false},{status:options.invalidUser?401:200});
    if(url.includes('/rest/v1/rpc/')) return Response.json(options.rpc?.(body)??{products:[],order:{id:'order-1'}});
    if(url.includes('/storage/v1/')) return options.storage?.(url,init)??Response.json({url:'/object/upload/sign/foreverlink-private/orders/test/a.jpg?token=signed-token'});
    throw new Error('Unexpected external request');
  };
  const handler=createHandler({env:{...env,...options.extra},fetch:fetcher});
  const request=(action:string,payload:any={},headers:Record<string,string>={authorization:'Bearer user-token'})=>handler(new Request('https://edge.example/functions/v1/foreverlink-api',{method:'POST',headers:{'content-type':'application/json',origin:'https://shop.example',...headers},body:JSON.stringify({action,payload})}));
  return {handler,request,calls};
}

test('verified Auth is the sole actor; browser trust fields and internal commands are refused',async()=>{
  const x=setup();
  for(const payload of [{actor:'forged'},{_guest_hash:'a'.repeat(64)},{personalization:{_pin_hash:'forged'}}]) assert.equal((await x.request('orders.draft',payload)).status,400);
  for(const action of ['payment.record','jobs.claim','jobs.finish','worker.authorize']) assert.equal((await x.request(action)).status,400);
  assert.equal((await x.request('orders.list')).status,200); assert.equal(x.calls.at(-1)?.body.p_actor,actor);
  assert.equal((await setup({invalidUser:true}).request('orders.list')).status,401);
  assert.equal((await x.request('orders.list',{}, {authorization:''})).status,401);
});
test('payment collection and callbacks stay disabled even when old provider flags exist',async()=>{
  const x=setup({extra:{FL_PAYMENTS_ENABLED:'true',RAZORPAY_KEY_ID:'old',RAZORPAY_KEY_SECRET:'old'}});
  assert.equal((await x.request('payments.begin',{order_id:actor})).status,503);
  assert.equal((await x.request('payments.verify',{order_id:actor})).status,503);
  const callback=await x.handler(new Request('https://edge.example/functions/v1/foreverlink-api/webhooks/razorpay',{method:'POST',body:'{}'}));
  assert.equal(callback.status,503); assert.equal(x.calls.filter(c=>c.body?.p_action).length,0);
});
test('public catalogue and review reads expose honest unavailable fulfillment capabilities',async()=>{
  const x=setup();
  for(const action of ['catalog.list','reviews.featured','reviews.list']) assert.equal((await x.request(action,action==='reviews.list'?{product_id:'xxx2'}:{},{authorization:''})).status,200);
  const json=await(await x.request('catalog.list',{}, {authorization:''})).json();
  assert.deepEqual(json.data.capabilities,{payments_enabled:false,coupons_enabled:false,guest_checkout_enabled:false,free_claims_enabled:false,artifacts_enabled:false,delivery_channels:{email:false,whatsapp:false}});
  assert.equal((await x.request('catalog.list',{}, {authorization:'',origin:'https://evil.example'})).status,403);
  assert.equal((await x.request('catalog.list',{}, {authorization:'',origin:'https://foreverlink.online'})).status,200);
});
test('the two local network storefronts can preflight and load the catalogue',async()=>{
  const x=setup();
  for(const origin of ['http://172.18.0.1:5173','http://172.18.0.1:5174']) {
    const preflight=await x.handler(new Request('https://edge.example/functions/v1/foreverlink-api',{
      method:'OPTIONS',headers:{origin,'access-control-request-method':'POST','access-control-request-headers':'apikey,content-type'},
    }));
    assert.equal(preflight.status,204);
    assert.equal(preflight.headers.get('access-control-allow-origin'),origin);
    const response=await x.request('catalog.list',{}, {authorization:'',origin});
    assert.equal(response.status,200);
    assert.equal(response.headers.get('access-control-allow-origin'),origin);
  }
  assert.equal((await x.request('catalog.list',{}, {authorization:'',origin:'http://172.18.0.1:9999'})).status,403);
});
test('catalogue labels accept one editorial choice, explicit clearing, and omission without guessing',async()=>{
  const x=setup();
  for(const catalog_label of ['Trending','Most popular','New','Featured','Free',null]) {
    assert.equal((await x.request('admin.catalog.update',{product_id:'xxx1',catalog_label})).status,200);
    assert.equal(x.calls.at(-1)?.body.p_payload.catalog_label,catalog_label);
  }
  assert.equal((await x.request('admin.catalog.update',{product_id:'xxx1',title:'Existing label preserved'})).status,200);
  assert.equal(Object.hasOwn(x.calls.at(-1)?.body.p_payload,'catalog_label'),false);
  for(const catalog_label of ['','free','New ',[],['Trending'],{},false,1]) {
    const count=x.calls.length;
    assert.equal((await x.request('admin.catalog.update',{product_id:'xxx1',catalog_label})).status,400);
    assert.equal(x.calls.length,count);
  }
  assert.equal((await x.request('admin.catalog.update',{product_id:'xxx1',catalog_label:'New'},{authorization:''})).status,401);
});
test('draft commands normalize private contacts, refuse client price, and hash PIN on save',async()=>{
  const x=setup(); const input={product_id:'xxx2',request_key:'request-123',personalization:{recipient:' Alex ',sender:' Me ',message:' Hello '},delivery:{email:' Buyer@Example.invalid ',whatsapp:'+91 98765 43210'}};
  assert.equal((await x.request('orders.draft',{...input,amount_minor:1})).status,400);
  assert.equal((await x.request('orders.draft',input)).status,200);
  assert.deepEqual(x.calls.at(-1)?.body.p_payload.delivery,{email:'buyer@example.invalid',whatsapp:'+919876543210'});
  const update={order_id:actor,schema_version:1,data:{recipient:'Alex',sender:'Me',message:'Hi'}};
  assert.equal((await x.request('personalizations.update',update)).status,200);
  assert.equal(x.calls.at(-1)?.body.p_payload._pin_hash,undefined);
  assert.equal((await x.request('personalizations.update',{...update,pin:'4829'})).status,200);
  const payload=x.calls.at(-1)?.body.p_payload; assert.match(payload._pin_hash,/^pbkdf2-sha256\$600000\$/); assert.equal(payload.pin,undefined);
  for(const pin of [1234,'123','123456',' 1234','123a']){
    assert.equal((await x.request('personalizations.update',{...update,pin})).status,400);
    assert.equal((await x.request('personalizations.pin',{order_id:actor,pin})).status,400);
  }
  assert.equal((await x.request('personalizations.pin',{order_id:actor,pin:'0123'})).status,200);
  assert.equal(x.calls.at(-1)?.body.p_action,'orders.pin.update');
  assert.match(x.calls.at(-1)?.body.p_payload._pin_hash,/^pbkdf2-sha256\$600000\$/);
  assert.equal((await x.request('personalizations.pin',{order_id:actor,pin:null})).status,200);
  assert.equal(x.calls.at(-1)?.body.p_payload._pin_hash,null);
});
test('transfer credentials are random once, hashed before storage, and never accept browser hashes',async()=>{
  const x=setup(); const response=await x.request('transfers.create',{order_id:actor}); assert.equal(response.status,200);
  const {data}=await response.json(); assert.match(data.code,/^[a-f0-9]{64}$/);
  const saved=x.calls.at(-1)?.body.p_payload._code_hash; assert.match(saved,/^[a-f0-9]{64}$/); assert.notEqual(saved,data.code);
  assert.equal((await x.request('transfers.redeem',{code:data.code})).status,200);
  assert.equal(x.calls.at(-1)?.body.p_payload._code_hash,saved); assert.equal(x.calls.at(-1)?.body.p_payload.code,undefined);
  assert.equal((await x.request('transfers.redeem',{_code_hash:saved})).status,400);
});
test('private uploads get non-overwriting signed destinations only after database authorization',async()=>{
  const x=setup({rpc:()=>({upload:{id:actor,bucket:'foreverlink-private',path:`orders/${actor}/${actor}.jpg`,content_type:'image/jpeg',size_bytes:512}})});
  const response=await x.request('uploads.prepare',{order_id:actor,filename:'photo.jpg',content_type:'image/jpeg',size_bytes:512});
  assert.equal(response.status,200); const json=await response.json(); assert.ok(json.data.upload.signed_url);
  assert.equal(x.calls.find(c=>c.url.includes('/object/upload/sign/'))?.body.upsert,undefined);
  for(const p of [{content_type:'image/svg+xml',size_bytes:20},{content_type:'image/jpeg',size_bytes:50000000},{content_type:'audio/mp4',size_bytes:512}]) assert.equal((await x.request('uploads.prepare',{order_id:actor,filename:'a',...p})).status,400);
});
test('workers require dedicated credentials; unsupported artifact jobs never succeed',async()=>{
  const x=setup({extra:{FL_WORKER_SECRET:'worker-test-secret'},rpc:body=>body.p_action==='jobs.claim'?{jobs:[{id:actor,kind:'artifact.fulfil',lease_token:actor}]}:body.p_action==='jobs.prepare'?{job:{id:actor,kind:'artifact.fulfil',lease_token:actor}}:{ok:true}});
  const send=(token:string)=>x.handler(new Request('https://edge.example/functions/v1/foreverlink-api/internal/jobs',{method:'POST',headers:{authorization:`Bearer ${token}`},body:'{}'}));
  assert.equal((await send('user-token')).status,401); assert.equal((await send('worker-test-secret')).status,200);
  const finish=x.calls.find(c=>c.body?.p_action==='jobs.finish')?.body.p_payload; assert.equal(finish.success,false); assert.equal(finish.lease_token,actor);
});
test('cleanup failures retain retryable state and are never recorded as completed deletion',async()=>{
  const x=setup({extra:{FL_WORKER_SECRET:'worker'},rpc:body=>body.p_action==='jobs.claim'?{jobs:[{id:actor,kind:'content.cleanup',lease_token:actor}]}:body.p_action==='jobs.prepare'?{job:{id:actor,kind:'content.cleanup'},paths:[{bucket:'foreverlink-private',path:'orders/test/a.jpg'}]}:{ok:true},storage:()=>Response.json({error:'down'},{status:503})});
  const result=await x.handler(new Request('https://edge.example/functions/v1/foreverlink-api/internal/jobs',{method:'POST',headers:{authorization:'Bearer worker'}})); assert.equal(result.status,200);
  assert.equal(x.calls.find(c=>c.body?.p_action==='jobs.finish')?.body.p_payload.success,false);
});
test('contact/shape validation and body limits reject before database writes',async()=>{
  const x=setup();
  for(const payload of [{ticket_id:actor,channels:['sms'],delivery:{}},{ticket_id:actor,channels:['email'],delivery:{}},{ticket_id:actor,channels:['whatsapp'],delivery:{whatsapp:'123'}},{ticket_id:actor,channels:['email'],delivery:{email:'a@b.invalid',_trusted:true}}]) assert.equal((await x.request('custom.notifications.update',payload)).status,400);
  const huge=await x.handler(new Request('https://edge.example/functions/v1/foreverlink-api',{method:'POST',body:JSON.stringify({action:'catalog.list',payload:{data:'a'.repeat(70000)}})})); assert.equal(huge.status,413);
  assert.equal(x.calls.filter(c=>c.body?.p_action).length,0);
});
test('database infrastructure details are never returned to callers',async()=>{
  const handler=createHandler({env,fetch:async input=>String(input).endsWith('/auth/v1/user')?Response.json({id:actor,email:'a@b.invalid',email_confirmed_at:'now'}):Response.json({code:'XX000',message:'private-test-key secret SQL'},{status:500})});
  const response=await handler(new Request('https://edge.example/functions/v1/foreverlink-api',{method:'POST',headers:{authorization:'Bearer user-token','content-type':'application/json'},body:JSON.stringify({action:'orders.list'})})); assert.equal(response.status,502); assert.doesNotMatch(await response.text(),/private-test-key|secret SQL/);
});

test('gift notification dispatch uses gift link, records provider evidence, and preserves uncertain outcomes',async()=>{
  const {sendNotification,NotificationError}=await import('../supabase/functions/foreverlink-api/notifications.ts');
  const config={FL_PUBLIC_SITE_URL:'https://shop.example',RESEND_API_KEY:'fixture-mail-key',FL_EMAIL_FROM:'Forever Link <gifts@example.invalid>'};
  const prepared={idempotency_key:'fl-job-fixture',delivery:{channel:'email',destination:'recipient@example.invalid',order_reference:'100001',purpose:'notification.gift_ready',gift_url:`https://gift.example/v2/#gift=${'a'.repeat(64)}`,message_template:{version:'gift-link-v1'}}};
  let dispatched=false,sent:any;
  const accepted=await sendNotification(config,async(input,init)=>{assert.equal(dispatched,true);assert.equal(String(input),'https://api.resend.com/emails');sent=JSON.parse(String(init?.body));return Response.json({id:'email-accepted-1'});},prepared,async()=>{dispatched=true;});
  assert.equal(accepted.provider_reference,'email-accepted-1');assert.match(sent.text,/https:\/\/gift.example\/v2\/#gift=a{64}/);assert.match(sent.text,/100001/);
  await assert.rejects(()=>sendNotification(config,async()=>{throw new TypeError('timed out');},prepared,async()=>{}),(e:unknown)=>e instanceof NotificationError&&e.uncertain);
  let calls=0;await assert.rejects(()=>sendNotification({},async()=>{calls++;return Response.json({});},prepared,async()=>{calls++;}));assert.equal(calls,0);
});
test('worker accepts Vault credential alongside a different legacy environment credential',async()=>{
  const x=setup({extra:{FL_WORKER_SECRET:'legacy-worker'},rpc:body=>body.p_action==='worker.authorize'?{authorized:true}:body.p_action==='jobs.claim'?{jobs:[]}:{ok:true}});
  const response=await x.handler(new Request('https://edge.example/functions/v1/foreverlink-api/internal/jobs',{method:'POST',headers:{authorization:'Bearer vault-worker'}}));assert.equal(response.status,200);
  const check=x.calls.find(c=>c.body?.p_action==='worker.authorize')?.body.p_payload;assert.match(check._worker_hash,/^[a-f0-9]{64}$/);assert.notEqual(check._worker_hash,'vault-worker');
});
test('private artifact cleanup permits order-bound output and rejects traversal paths',async()=>{
  const {storageService}=await import('../supabase/functions/foreverlink-api/storage.ts');let calls=0;
  const s=storageService(env.SUPABASE_URL,env.SUPABASE_SERVICE_ROLE_KEY,async()=>{calls++;return Response.json([]);});
  await s.remove([{bucket:'foreverlink-artifacts',path:`orders/${actor}/artifact/index.html`}]);assert.equal(calls,1);
  await assert.rejects(()=>s.remove([{bucket:'foreverlink-artifacts',path:`orders/${actor}/artifact/../../other.html`}]));assert.equal(calls,1);
});
test('stale quote versions and file-type spoofing are rejected at the edge boundary',async()=>{
  const x=setup();assert.equal((await x.request('custom.accept_quote',{ticket_id:actor})).status,400);assert.equal((await x.request('custom.accept_quote',{ticket_id:actor,quote_version:2})).status,200);
  const spoof=setup({rpc:()=>({upload:{id:actor,bucket:'foreverlink-private',path:`orders/${actor}/${actor}`,content_type:'image/jpeg',size_bytes:32}}),storage:()=>new Response(new Uint8Array(32),{status:206})});
  assert.equal((await spoof.request('uploads.complete',{upload_id:actor})).status,400);assert.equal(spoof.calls.some(c=>c.body?.p_action==='uploads.complete'),false);
});

test('signed email receipts use exact raw body and reject stale or forged delivery claims',async()=>{
  const {createHmac}=await import('node:crypto');
  const key=Buffer.from('test-webhook-signing-key'),timestamp=String(Math.floor(Date.now()/1000)),eventId='email-event-1';
  const raw=JSON.stringify({type:'email.delivered',created_at:new Date().toISOString(),data:{email_id:'provider-email-1'}});
  const x=setup({extra:{RESEND_WEBHOOK_SECRET:`whsec_${key.toString('base64')}`}});
  const signature=createHmac('sha256',key).update(`${eventId}.${timestamp}.${raw}`).digest('base64');
  const send=(body:string,sig:string,stamp=timestamp)=>x.handler(new Request('https://edge.example/functions/v1/foreverlink-api/webhooks/resend',{method:'POST',headers:{'svix-id':eventId,'svix-timestamp':stamp,'svix-signature':`v1,${sig}`},body}));
  assert.equal((await send(raw,'invalid')).status,401);assert.equal((await send(raw+' ',signature)).status,401);assert.equal((await send(raw,signature,'1000000000')).status,401);
  assert.equal((await send(raw,signature)).status,200);const receipt=x.calls.find(c=>c.body?.p_action==='notification.receipt')?.body;assert.equal(receipt.p_actor,null);assert.equal(receipt.p_payload.provider_reference,'provider-email-1');assert.equal(receipt.p_payload.event_type,'delivered');
});
test('WhatsApp handshake and signed delivery statuses require configured sender identity',async()=>{
  const {createHmac}=await import('node:crypto');const timestamp=String(Math.floor(Date.now()/1000));
  const x=setup({extra:{WHATSAPP_APP_SECRET:'fixture-app-secret',WHATSAPP_WEBHOOK_VERIFY_TOKEN:'verify-fixture',WHATSAPP_PHONE_NUMBER_ID:'123456'}});
  const challenge=await x.handler(new Request('https://edge.example/functions/v1/foreverlink-api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=verify-fixture&hub.challenge=challenge1'));assert.equal(challenge.status,200);assert.equal(await challenge.text(),'challenge1');
  const raw=JSON.stringify({object:'whatsapp_business_account',entry:[{changes:[{value:{metadata:{phone_number_id:'123456'},statuses:[{id:'wamid-test-1',status:'sent',timestamp},{id:'wamid-test-1',status:'delivered',timestamp}]}}]}]});
  const signature=createHmac('sha256','fixture-app-secret').update(raw).digest('hex');
  const send=(sig:string)=>x.handler(new Request('https://edge.example/functions/v1/foreverlink-api/webhooks/whatsapp',{method:'POST',headers:{'x-hub-signature-256':`sha256=${sig}`},body:raw}));
  assert.equal((await send('0'.repeat(64))).status,401);assert.equal((await send(signature)).status,200);const receipts=x.calls.filter(c=>c.body?.p_action==='notification.receipt');assert.equal(receipts.length,1);assert.equal(receipts[0].body.p_payload.event_type,'delivered');
});

 test('draft intake refuses PIN fields; PIN setup uses the dedicated personalization save',async()=>{
  const x=setup();assert.equal((await x.request('orders.draft',{product_id:'xxx2',request_key:'pin-draft-test',pin:'1234'})).status,400);assert.equal(x.calls.filter(c=>c.body?.p_action).length,0);
 });

test('catalogue reports database free eligibility and configured delivery channels',async()=>{
  const extra={FL_EMAIL_DELIVERY_ENABLED:'true',RESEND_API_KEY:'fixture-key',FL_EMAIL_FROM:'gifts@example.invalid',RESEND_WEBHOOK_SECRET:'fixture-signing-key'};
  const x=setup({extra,rpc:()=>({products:[],capabilities:{free_claims_enabled:true,artifacts_enabled:true}})});
  const {data}=await(await x.request('catalog.list',{}, {authorization:''})).json();
  assert.equal(data.capabilities.free_claims_enabled,true);assert.equal(data.capabilities.artifacts_enabled,true);
  assert.deepEqual(data.capabilities.delivery_channels,{email:true,whatsapp:false});
  const manual=setup({extra:{...extra,FL_WHATSAPP_MANUAL_DELIVERY_ENABLED:'true'}});
  const manualData=(await(await manual.request('catalog.list',{}, {authorization:''})).json()).data;
  assert.deepEqual(manualData.capabilities.delivery_channels,{email:true,whatsapp:true});
  const paused=setup({rpc:()=>({products:[],capabilities:{free_claims_enabled:true,artifacts_enabled:true}})});
  const pausedData=(await(await paused.request('catalog.list',{}, {authorization:''})).json()).data;
  assert.equal(pausedData.capabilities.free_claims_enabled,false);
  assert.equal((await paused.request('admin.settings.update',{registered_free_enabled:true})).status,503);
  assert.equal(paused.calls.some(c=>c.body?.p_action==='admin.settings.update'),false);
});
