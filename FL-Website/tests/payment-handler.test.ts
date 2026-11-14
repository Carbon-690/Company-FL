import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { createHandler } from '../supabase/functions/foreverlink-api/handler.ts';
const id='f4930000-0000-4000-8000-000000000001';
const order='f4930000-0000-4000-8000-000000000002';
const env={SUPABASE_URL:'https://db.example',SUPABASE_SERVICE_ROLE_KEY:'service',FL_ALLOWED_ORIGINS:'https://shop.example',FL_PAYMENTS_ENABLED:'true',RAZORPAY_MODE:'test',RAZORPAY_KEY_ID:'rzp_test_fixture',RAZORPAY_KEY_SECRET:'keysecret',RAZORPAY_WEBHOOK_SECRET:'webhooksecret',RAZORPAY_ACCOUNT_ID:'acc_fixture'};
function setup(overrides:Record<string,string>={}) {
 const calls:{url:string,body:any}[]=[];
 const handler=createHandler({env:{...env,...overrides},fetch:async(input,init)=>{
  const url=String(input);
  if(url.endsWith('/auth/v1/user'))return Response.json({id,email:'owner@example.invalid',email_confirmed_at:'now',is_anonymous:false});
  const body=JSON.parse(String(init?.body));calls.push({url,body});
  return Response.json(body.p_action==='payment.begin'?{payment:{id,order_id:order,purpose:'purchase',provider_mode:'test',status:'created',setup_state:'ready',provider_order_id:'order_fixture',amount_minor:6900,currency:'INR'}}:body.p_action==='payment.read'?{payment:null}:{products:[]});
 }});
 return {calls,handler,request:(action:string,payload:any={},signed=true)=>handler(new Request('https://db.example/functions/v1/foreverlink-api',{method:'POST',headers:{origin:'https://shop.example','content-type':'application/json',...(signed?{authorization:'Bearer owner'}:{})},body:JSON.stringify({action,payload})}))};
}
test('enabled checkout routes through the service-only payment boundary',async()=>{
 const x=setup(),r=await x.request('payments.begin',{order_id:order});assert.equal(r.status,200);const body=await r.json();assert.equal(body.data.mode,'test');assert.equal(body.data.key_id,'rzp_test_fixture');assert.equal(x.calls.at(-1)?.url,'https://db.example/rest/v1/rpc/fl_payment');assert.equal(x.calls.at(-1)?.body.p_actor,id);assert.equal(x.calls.at(-1)?.body.p_payload._mode,'test');assert.doesNotMatch(JSON.stringify(body),/keysecret|webhooksecret|service/);
});
const live={RAZORPAY_MODE:'live',RAZORPAY_LIVE_KEY_ID:'rzp_live_fixture',RAZORPAY_LIVE_KEY_SECRET:'live-key',RAZORPAY_LIVE_WEBHOOK_SECRET:'live-webhook',RAZORPAY_LIVE_ACCOUNT_ID:'acc_live',FL_EMAIL_DELIVERY_ENABLED:'true',RESEND_API_KEY:'re_fixture',FL_EMAIL_FROM:'Gift <gift@example.invalid>',RESEND_WEBHOOK_SECRET:'receipt-secret'};
test('catalogue advertises actual live mode and live checkout requires configured email delivery',async()=>{
 const x=setup(live);const catalog=await(await x.request('catalog.list',{},false)).json();assert.equal(catalog.data.capabilities.payments_enabled,true);assert.equal(catalog.data.capabilities.payments_mode,'live');
 const paused=setup({...live,FL_EMAIL_DELIVERY_ENABLED:'false'});assert.equal((await paused.request('payments.begin',{order_id:order})).status,503);
});
test('legacy and explicit test webhooks stay test-bound after live checkout activation',async()=>{
 const x=setup(live);
 for(const [path,secret,account] of [['','webhooksecret','acc_fixture'],['/test','webhooksecret','acc_fixture'],['/live','live-webhook','acc_live']]){
  const raw=JSON.stringify({entity:'event',account_id:account,event:'refund.created'});
  const r=await x.handler(new Request(`https://db.example/functions/v1/foreverlink-api/webhooks/razorpay${path}`,{method:'POST',headers:{'x-razorpay-signature':createHmac('sha256',secret).update(raw).digest('hex'),'x-razorpay-event-id':'evt_fixture'},body:raw}));assert.equal(r.status,200,path);
 }
 const raw=JSON.stringify({entity:'event',account_id:'acc_live',event:'refund.created'});
 const wrong=await x.handler(new Request('https://db.example/functions/v1/foreverlink-api/webhooks/razorpay/live',{method:'POST',headers:{'x-razorpay-signature':createHmac('sha256','webhooksecret').update(raw).digest('hex'),'x-razorpay-event-id':'evt_wrong'},body:raw}));assert.equal(wrong.status,401);assert.equal(x.calls.length,0);
});
test('enabled payment actions still require a verified account',async()=>{const x=setup();assert.equal((await x.request('payments.begin',{order_id:order},false)).status,401);assert.equal(x.calls.length,0);});
test('payment status on a new order reads without creating and catalogue advertises test mode',async()=>{
 const x=setup();const r=await x.request('payments.status',{order_id:order});assert.equal(r.status,200);assert.deepEqual((await r.json()).data,{payment:null,mode:'test'});assert.equal(x.calls[0].body.p_action,'payment.read');
 const catalog=await(await x.request('catalog.list',{},false)).json();assert.equal(catalog.data.capabilities.payments_enabled,true);assert.equal(catalog.data.capabilities.payments_mode,'test');
});
