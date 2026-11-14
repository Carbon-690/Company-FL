import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHandler } from '../supabase/functions/foreverlink-api/handler.ts';

const id='11111111-1111-4111-8111-111111111111';
const config={SUPABASE_URL:'https://db.example',SUPABASE_SERVICE_ROLE_KEY:'fixture-service',FL_WORKER_SECRET:'fixture-worker',FL_EMAIL_DELIVERY_ENABLED:'true',RESEND_WEBHOOK_SECRET:'fixture-signing-key',RESEND_API_KEY:'fixture-mail',FL_EMAIL_FROM:'Forever Link <gifts@example.invalid>'};
function boundary(options:{replayFails?:boolean;claimIgnoresChannels?:boolean;manual?:boolean;legacyPreparation?:boolean;env?:Record<string,string|undefined>}={}) {
  const calls:{action:string;payload:any}[]=[],sent:any[]=[];
  const handler=createHandler({env:{...config,...options.env},fetch:async(input,init)=>{
    const url=String(input),body=init?.body?JSON.parse(String(init.body)):null;
    if(url.endsWith('/auth/v1/user'))return Response.json({id,email:'buyer@example.invalid',email_confirmed_at:'now'});
    if(url.includes('/rpc/')){
      calls.push({action:body.p_action,payload:body.p_payload});
      if(body.p_action==='jobs.claim')return Response.json({jobs:(options.claimIgnoresChannels||body.p_payload._notification_channels?.includes(options.manual?'whatsapp':'email'))?[{id,kind:'notification.gift_ready',payload:{channel:options.manual?'whatsapp':'email'},lease_token:id}]:[]});
      if(body.p_action==='jobs.prepare')return Response.json({idempotency_key:'fl-job-fixture',delivery:{channel:options.legacyPreparation?'whatsapp':'email',destination:options.manual?'rudr137p@gmail.com':'recipient@example.invalid',...(options.manual?{whatsapp_destination:'+919876543210'}:{}),purpose:'notification.gift_ready',order_reference:'100001',gift_url:`https://gift.example/v2/#gift=${'a'.repeat(64)}`,message_template:{version:options.manual&&!options.legacyPreparation?'manual-whatsapp-v1':'gift-link-v1',...(options.legacyPreparation?{whatsapp_name:'gift_notice',whatsapp_language:'en'}:{})}}});
      if(body.p_action==='notification.replay'&&options.replayFails)return Response.json({code:'XX000'},{status:503});
      return Response.json({ok:true});
    }
    if(url==='https://api.resend.com/emails'){sent.push(body);return Response.json({id:'mail-1'});}
    throw new Error('Unexpected request');
  }});
  const worker=()=>handler(new Request('https://edge.example/functions/v1/foreverlink-api/internal/jobs',{method:'POST',headers:{authorization:'Bearer fixture-worker'}}));
  const request=(action:string,payload:any)=>handler(new Request('https://edge.example/functions/v1/foreverlink-api',{method:'POST',headers:{authorization:'Bearer fixture-user','content-type':'application/json'},body:JSON.stringify({action,payload})}));
  return {worker,request,calls,sent};
}

test('manual WhatsApp worker submits only an operator email and replays its email receipts',async()=>{
  const x=boundary({manual:true,env:{FL_WHATSAPP_MANUAL_DELIVERY_ENABLED:'true'}});
  assert.equal((await x.worker()).status,200);assert.equal(x.sent.length,1);
  assert.deepEqual(x.sent[0].to,['rudr137p@gmail.com']);assert.match(x.sent[0].html,/https:\/\/wa.me\/919876543210\?text=/);
  assert.equal(x.calls.find(c=>c.action==='jobs.prepare')?.payload._message_template.version,'manual-whatsapp-v1');
  assert.deepEqual(x.calls.find(c=>c.action==='notification.replay')?.payload,{channel:'email',provider_reference:'mail-1'});
});

test('manual send completion requires a valid job identifier before reaching the database',async()=>{
  const x=boundary();
  assert.equal((await x.request('admin.delivery.mark_sent',{})).status,400);
  assert.equal((await x.request('admin.delivery.mark_sent',{job_id:'invalid'})).status,400);
  assert.equal((await x.request('admin.delivery.mark_sent',{job_id:id})).status,200);
  assert.equal(x.calls.at(-1)?.action,'admin.delivery.mark_sent');
});

test('manual WhatsApp worker refuses an old Cloud API preparation before dispatch',async()=>{
  const x=boundary({manual:true,legacyPreparation:true,env:{FL_WHATSAPP_MANUAL_DELIVERY_ENABLED:'true',WHATSAPP_ACCESS_TOKEN:'fixture',WHATSAPP_GRAPH_VERSION:'v23.0',WHATSAPP_PHONE_NUMBER_ID:'123456'}});
  assert.equal((await x.worker()).status,200);assert.equal(x.sent.length,0);
  assert.equal(x.calls.some(c=>c.action==='jobs.dispatch'),false);
  assert.equal(x.calls.find(c=>c.action==='jobs.finish')?.payload.success,false);
  assert.match(x.calls.find(c=>c.action==='jobs.finish')?.payload.error,/manual WhatsApp/i);
});

test('worker binds a versioned gift message, fences send, records acceptance, and replays early receipts',async()=>{
  const x=boundary();assert.equal((await x.worker()).status,200);
  assert.equal(x.calls.find(c=>c.action==='jobs.prepare')?.payload._message_template.version,'gift-link-v1');
  assert.equal(x.sent.length,1);assert.match(x.sent[0].text,/#gift=a{64}/);
  const actions=x.calls.map(c=>c.action);
  assert.ok(actions.indexOf('jobs.dispatch')<actions.indexOf('jobs.finish'));
  assert.deepEqual(x.calls.find(c=>c.action==='notification.replay')?.payload,{channel:'email',provider_reference:'mail-1'});
  assert.ok(actions.includes('notification.sweep'));
  assert.equal(x.calls.filter(c=>c.action==='jobs.finish').length,1);
  assert.equal(x.calls.find(c=>c.action==='jobs.finish')?.payload.success,true);
});
test('receipt replay failure never demotes accepted send or triggers another submission',async()=>{
  const x=boundary({replayFails:true});const result=await(await x.worker()).json();
  assert.equal(x.sent.length,1);assert.equal(result.data.jobs[0].accepted,true);
  assert.equal(x.calls.filter(c=>c.action==='jobs.finish').length,1);
});
test('delivery browser actions validate contacts, identifiers, channels and administrator evidence',async()=>{
  const x=boundary();
  assert.equal((await x.request('delivery.update',{order_id:id,request_key:'update-123',delivery:{email:' Recipient@Example.invalid '}})).status,200);
  assert.equal(x.calls.at(-1)?.payload.delivery.email,'recipient@example.invalid');
  for(const [action,payload] of [
    ['delivery.update',{order_id:id,request_key:'update-123',delivery:{}}],
    ['delivery.resend',{order_id:id,request_key:'resend-123',channel:'sms'}],
    ['delivery.resend',{order_id:id,channel:'email'}],
    ['admin.delivery.consent',{order_id:id,evidence:''}],
    ['admin.delivery.reconcile',{job_id:id,outcome:'accepted',evidence:'provider checked'}],
    ['admin.delivery.reconcile',{job_id:id,outcome:'not_sent',evidence:'x'}],
    ['delivery.resend',{order_id:id,channel:'email',request_key:'resend-123',_trusted:true}],
  ] as const)assert.equal((await x.request(action,payload)).status,400,action);
  assert.equal((await x.request('admin.delivery.reconcile',{job_id:id,outcome:'accepted',provider_reference:'mail-1',accepted_at:new Date().toISOString(),evidence:'Provider dashboard confirmed this message.'})).status,200);
  assert.equal((await x.request('notification.replay',{channel:'email',provider_reference:'mail-1'})).status,400);
});

test('email dispatch is explicit and independent from WhatsApp; paused channels never claim sends',async()=>{
  for(const env of [{FL_EMAIL_DELIVERY_ENABLED:''},{FL_EMAIL_DELIVERY_ENABLED:'false'},{RESEND_API_KEY:''},{RESEND_WEBHOOK_SECRET:''}]) {
    const x=boundary({env});assert.equal((await x.worker()).status,200);
    assert.deepEqual(x.calls.find(c=>c.action==='jobs.claim')?.payload._notification_channels,[]);
    assert.equal(x.sent.length,0);assert.equal(x.calls.some(c=>c.action==='jobs.prepare'||c.action==='jobs.dispatch'||c.action==='jobs.finish'),false);
    assert.ok(x.calls.some(c=>c.action==='jobs.schedule'));assert.ok(x.calls.some(c=>c.action==='notification.sweep'));
  }
  const rolling=boundary({env:{FL_EMAIL_DELIVERY_ENABLED:'false'},claimIgnoresChannels:true});
  await rolling.worker();assert.equal(rolling.sent.length,0);
  assert.equal(rolling.calls.some(c=>c.action==='jobs.prepare'||c.action==='jobs.dispatch'),false);
  const active=boundary();await active.worker();
  assert.deepEqual(active.calls.find(c=>c.action==='jobs.claim')?.payload._notification_channels,['email']);
});
