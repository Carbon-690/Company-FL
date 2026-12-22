import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { paymentService } from '../supabase/functions/foreverlink-api/payments.ts';

const actor='11111111-1111-4111-8111-111111111111';
const orderId='22222222-2222-4222-8222-222222222222';
const paymentId='33333333-3333-4333-8333-333333333333';
const claim='44444444-4444-4444-8444-444444444444';
const providerOrder='order_ABC123',providerPayment='pay_ABC123';
const env={FL_PAYMENTS_ENABLED:'true',RAZORPAY_MODE:'test',RAZORPAY_KEY_ID:'rzp_test_fixture',RAZORPAY_KEY_SECRET:'private-key-secret',RAZORPAY_WEBHOOK_SECRET:'private-webhook-secret',RAZORPAY_ACCOUNT_ID:'acc_fixture'};
const binding={_mode:'test',_key_id:'rzp_test_fixture',_account_id:'acc_fixture'};
const ledger={id:paymentId,order_id:orderId,purpose:'purchase',status:'created',amount_minor:24900,currency:'INR',provider_order_id:providerOrder,provider_mode:'test',setup_state:'ready'};
const orderEntity={entity:'order',id:providerOrder,amount:24900,currency:'INR',receipt:`fl_${paymentId}`,status:'created',amount_paid:0,amount_due:24900,partial_payment:false,attempts:0,created_at:1,notes:{payment_id:paymentId,order_id:orderId}};
const paymentEntity={entity:'payment',id:providerPayment,order_id:providerOrder,amount:24900,currency:'INR',status:'captured',captured:true,amount_refunded:0,refund_status:null,international:false,method:'upi',email:'must-not-leak@example.invalid',contact:'+919999999999',notes:{untrusted:'must-not-leak'},created_at:1};
const callback=(overrides:Record<string,unknown>={})=>({order_id:orderId,razorpay_order_id:providerOrder,razorpay_payment_id:providerPayment,razorpay_signature:createHmac('sha256',env.RAZORPAY_KEY_SECRET).update(`${providerOrder}|${providerPayment}`).digest('hex'),...overrides});
type Options={env?:Record<string,string|undefined>;payment?:Record<string,any>|null;claim?:boolean;provider?:(url:string,init:RequestInit|undefined)=>Promise<Response>|Response;rpc?:(action:string,who:string|null,payload:Record<string,unknown>)=>Promise<any>|any};
function setup(options:Options={}) {
  const calls:{action:string;actor:string|null;payload:Record<string,unknown>}[]=[];
  const requests:{url:string;init?:RequestInit}[]=[];
  let current:Record<string,any>|null=options.payment===null?null:{...ledger,...options.payment};
  const service=paymentService({env:options.env??env,rpc:async(action,who,payload)=>{
    calls.push({action,actor:who,payload});
    const custom=await options.rpc?.(action,who,payload);if(custom!==undefined)return custom;
    if(action==='payment.begin')return {payment:current,...(options.claim?{claim_token:claim}:{})};
    if(action==='payment.read'||action==='payment.lookup')return {payment:current};
    if(action==='payment.attach'){current={...current!,provider_order_id:payload.provider_order_id,setup_state:'ready'};return {payment:current};}
    if(action==='payment.setup_failed'){current={...current!,setup_state:payload.ambiguous?'unknown':'failed'};return {payment:current};}
    if(action==='payment.event'){current={...current!,status:payload.status,provider_payment_id:payload.provider_payment_id};return {payment:current};}
    throw new Error(`Unexpected RPC ${action}`);
  },fetcher:async(input,init)=>{
    const url=String(input);requests.push({url,init});
    if(options.provider)return options.provider(url,init);
    if(url.endsWith(`/payments/${providerPayment}`))return Response.json(paymentEntity);
    if(url.endsWith(`/orders/${providerOrder}/payments`))return Response.json({entity:'collection',count:1,items:[paymentEntity]});
    if(url.endsWith('/orders')||url.endsWith(`/orders/${providerOrder}`))return Response.json(orderEntity);
    throw new Error(`Unexpected provider URL ${url}`);
  }});
  return {service,calls,requests};
}
function isError(status:number,code?:string){return (error:unknown)=>Boolean(error&&typeof error==='object'&&'status'in error&&error.status===status&&(!code||'code'in error&&error.code===code));}
async function webhook(event:Record<string,unknown>,options:{raw?:string;secret?:string;id?:string|null;signature?:string}={}){
  const raw=options.raw??JSON.stringify(event);
  return new Request('https://api.example/webhooks/razorpay',{method:'POST',headers:{'content-type':'application/json','x-razorpay-signature':options.signature??createHmac('sha256',options.secret??env.RAZORPAY_WEBHOOK_SECRET).update(raw).digest('hex'),...(options.id!==null?{'x-razorpay-event-id':options.id??'evt_fixture'}:{})},body:raw});
}
const capturedEvent={entity:'event',account_id:'acc_fixture',event:'payment.captured',payload:{payment:{entity:paymentEntity}},created_at:1};

test('payment service fails closed for disabled, missing, and mismatched configuration',async()=>{
  const changes=[{FL_PAYMENTS_ENABLED:'false'},{RAZORPAY_MODE:'live'},{RAZORPAY_KEY_ID:'rzp_live_fixture'},...Object.keys(env).map(key=>({[key]:undefined}))];
  for(const change of changes){const x=setup({env:{...env,...change}});assert.equal(x.service.enabled,false);await assert.rejects(x.service.begin(actor,{order_id:orderId}),isError(503));await assert.rejects(x.service.verify(actor,callback()),isError(503));await assert.rejects(x.service.status(actor,{order_id:orderId}),isError(503));if(!Object.hasOwn(change,'FL_PAYMENTS_ENABLED'))await assert.rejects(x.service.webhook(await webhook(capturedEvent)),isError(503));assert.equal(x.calls.length,0);assert.equal(x.requests.length,0);}
});

const liveEnv={...env,RAZORPAY_MODE:'live',RAZORPAY_LIVE_KEY_ID:'rzp_live_fixture',RAZORPAY_LIVE_KEY_SECRET:'private-live-secret',RAZORPAY_LIVE_WEBHOOK_SECRET:'private-live-webhook',RAZORPAY_LIVE_ACCOUNT_ID:'acc_live'};
const liveBinding={_mode:'live',_key_id:'rzp_live_fixture',_account_id:'acc_live'};
test('live begin creates an exactly bound server-priced provider order without using retained test credentials',async()=>{
  const x=setup({env:liveEnv,payment:{provider_mode:'live',provider_order_id:null,setup_state:'creating'},claim:true});
  const result=await x.service.begin(actor,{order_id:orderId});
  assert.equal(result.mode,'live');assert.equal(result.key_id,'rzp_live_fixture');assert.equal(result.payment.provider_mode,'live');
  assert.equal(new Headers(x.requests[0].init?.headers).get('authorization'),`Basic ${Buffer.from('rzp_live_fixture:private-live-secret').toString('base64')}`);
  for(const c of x.calls)for(const [key,value] of Object.entries(liveBinding))assert.equal(c.payload[key],value);
});
test('live callback capture needs live signature plus exact provider evidence and returns live facts',async()=>{
  const x=setup({env:liveEnv,payment:{provider_mode:'live'}});
  await assert.rejects(x.service.verify(actor,callback()),isError(401));assert.equal(x.requests.length,0);
  const result=await x.service.verify(actor,callback({razorpay_signature:createHmac('sha256',liveEnv.RAZORPAY_LIVE_KEY_SECRET).update(`${providerOrder}|${providerPayment}`).digest('hex')}));
  assert.equal(result.mode,'live');assert.equal(result.payment.status,'captured');assert.equal(x.calls.find(c=>c.action==='payment.event')?.payload._mode,'live');
});
test('live service refuses historical test ledger facts before provider access',async()=>{
  const x=setup({env:liveEnv});await assert.rejects(x.service.status(actor,{order_id:orderId}),isError(409));assert.equal(x.requests.length,0);
});
test('live webhook rejects test signature and account and accepts exact live signed capture while checkout admission is paused',async()=>{
  const x=setup({env:{...liveEnv,FL_PAYMENTS_ENABLED:'false'},payment:{provider_mode:'live'}});
  const event={...capturedEvent,account_id:'acc_live'};
  await assert.rejects(x.service.webhook(await webhook(event)),isError(401));
  await assert.rejects(x.service.webhook(await webhook(capturedEvent,{secret:liveEnv.RAZORPAY_LIVE_WEBHOOK_SECRET})),isError(401));
  assert.equal(x.calls.length,0);
  assert.deepEqual(await x.service.webhook(await webhook(event,{secret:liveEnv.RAZORPAY_LIVE_WEBHOOK_SECRET})),{received:true});
  assert.equal(x.calls.find(c=>c.action==='payment.event')?.payload._mode,'live');
});
test('test receipt reconciliation remains possible when new checkout admission is disabled',async()=>{
  const x=setup({env:{...env,FL_PAYMENTS_ENABLED:'false'}});assert.equal(x.service.enabled,false);
  assert.deepEqual(await x.service.webhook(await webhook(capturedEvent)),{received:true});
});
test('claimed begin creates one server-priced order, binds its receipt and publishes only safe checkout fields',async()=>{
  const x=setup({payment:{provider_order_id:null,setup_state:'creating',private_secret:'must-not-leak'},claim:true});
  const result=await x.service.begin(actor,{order_id:orderId});
  assert.equal(x.service.enabled,true);assert.equal(result.key_id,'rzp_test_fixture');assert.equal(result.checkout_name,'Forever Link');assert.equal(result.mode,'test');assert.equal(result.payment?.provider_order_id,providerOrder);assert.equal(result.payment?.purpose,'purchase');
  assert.equal(x.requests.length,1);const req=x.requests[0];assert.equal(req.url,'https://api.razorpay.com/v1/orders');assert.equal(req.init?.method,'POST');assert.ok(req.init?.signal);
  assert.equal(new Headers(req.init?.headers).get('authorization'),`Basic ${Buffer.from('rzp_test_fixture:private-key-secret').toString('base64')}`);
  assert.deepEqual(JSON.parse(String(req.init?.body)),{amount:24900,currency:'INR',receipt:'fl_33333333-3333-4333-8333-333333333333',partial_payment:false,notes:{payment_id:paymentId,order_id:orderId}});
  assert.deepEqual(x.calls.find(c=>c.action==='payment.attach'),{action:'payment.attach',actor,payload:{payment_id:paymentId,claim_token:claim,provider_order_id:providerOrder,...binding}});
  assert.doesNotMatch(JSON.stringify(result),/private|claim_token|must-not-leak/);
});
test('concurrent begin, unknown setup, existing ready checkout and capture never blindly create another provider order',async()=>{
  for(const payment of [{provider_order_id:null,setup_state:'creating'},{provider_order_id:null,setup_state:'unknown'},{},{status:'captured'}]){
    const x=setup({payment});const result=await x.service.begin(actor,{order_id:orderId});assert.equal(x.requests.length,0);assert.equal(result.pending??false,['creating','unknown'].includes(String(payment.setup_state)));
    assert.deepEqual(x.calls[0].payload,{order_id:orderId,...binding});
  }
});
test('ambiguous network or malformed create response durably blocks automatic recreation',async()=>{
  for(const provider of [()=>{throw new Error('private network error');},()=>Response.json({...orderEntity,amount:100}),()=>Response.json({}),()=>Response.json({error:{description:'private provider error'}},{status:502})]){
    const x=setup({payment:{provider_order_id:null,setup_state:'creating'},claim:true,provider});const result=await x.service.begin(actor,{order_id:orderId});assert.equal(result.pending,true);assert.equal(result.payment?.setup_state,'unknown');assert.equal(x.calls.find(c=>c.action==='payment.setup_failed')?.payload.ambiguous,true);assert.equal(x.calls.some(c=>c.action==='payment.attach'),false);assert.doesNotMatch(JSON.stringify(result),/private network|private provider/);
  }
});
test('definite provider rejection permits explicit setup recovery and never exposes provider diagnostics',async()=>{
  const x=setup({payment:{provider_order_id:null,setup_state:'creating'},claim:true,provider:()=>Response.json({error:{description:'private provider rejection'}},{status:400})});
  await assert.rejects(x.service.begin(actor,{order_id:orderId}),isError(502));assert.equal(x.calls.find(c=>c.action==='payment.setup_failed')?.payload.ambiguous,false);assert.equal(x.calls.some(c=>c.action==='payment.attach'),false);
});
test('provider success followed by attach failure is uncertain and never retries order creation',async()=>{
  const x=setup({payment:{provider_order_id:null,setup_state:'creating'},claim:true,rpc:action=>{if(action==='payment.attach')throw new Error('db private');}});
  await assert.rejects(x.service.begin(actor,{order_id:orderId}),isError(503));assert.equal(x.requests.length,1);assert.equal(x.calls.find(c=>c.action==='payment.setup_failed')?.payload.ambiguous,true);
});
test('verification authenticates persisted order signature and records only API-confirmed payment facts',async()=>{
  const x=setup();const result=await x.service.verify(actor,callback());assert.equal(result.mode,'test');assert.equal(result.payment?.status,'captured');
  assert.equal(x.requests[0].url,'https://api.razorpay.com/v1/payments/pay_ABC123');
  assert.deepEqual(x.calls.find(c=>c.action==='payment.event'),{action:'payment.event',actor:null,payload:{provider_event_id:'verify:pay_ABC123:captured',provider_order_id:providerOrder,provider_payment_id:providerPayment,amount_minor:24900,currency:'INR',status:'captured',...binding}});
  assert.doesNotMatch(JSON.stringify(result),/email|contact|notes|private/);
});
test('callback order substitution, bad signature, and malformed IDs cannot reach provider or ledger events',async()=>{
  for(const change of [{razorpay_order_id:'order_OTHER'},{razorpay_signature:'0'.repeat(64)},{razorpay_payment_id:'../private'},{razorpay_signature:'f'},{order_id:'not-a-uuid'},{amount_minor:1}]){
    const x=setup();await assert.rejects(x.service.verify(actor,callback(change)),isError(change.razorpay_order_id||change.razorpay_signature==='0'.repeat(64)?401:400));assert.equal(x.requests.length,0);assert.equal(x.calls.some(c=>c.action==='payment.event'),false);
  }
});
test('valid callback with authorization pending stays authorized and never pretends capture',async()=>{
  const x=setup({provider:()=>Response.json({...paymentEntity,status:'authorized',captured:false})});const result=await x.service.verify(actor,callback());assert.equal(result.payment?.status,'authorized');assert.equal(x.calls.find(c=>c.action==='payment.event')?.payload.status,'authorized');
});
test('amount, currency, provider order, payment identity and capture contradiction block payment recording',async()=>{
  for(const change of [{amount:1},{currency:'USD'},{order_id:'order_OTHER'},{id:'pay_OTHER'},{captured:false},{status:'authorized',captured:true},{status:'refunded',captured:true}]){
    const x=setup({provider:()=>Response.json({...paymentEntity,...change})});await assert.rejects(x.service.verify(actor,callback()),isError(502));assert.equal(x.calls.some(c=>c.action==='payment.event'),false);
  }
});
test('legacy untagged or mismatched ledger records fail closed before provider access',async()=>{
  for(const change of [{provider_mode:null},{provider_mode:'live'},{amount_minor:0},{currency:'USD'},{order_id:actor},{id:'private-path'},{provider_order_id:'../path'}]){
    const x=setup({payment:change});await assert.rejects(x.service.verify(actor,callback()),isError(409));assert.equal(x.requests.length,0);assert.equal(x.calls.some(c=>c.action==='payment.event'),false);
  }
});
test('status without an existing payment returns null and cannot create a provider order',async()=>{
  const x=setup({payment:null});assert.deepEqual(await x.service.status(actor,{order_id:orderId}),{payment:null,mode:'test'});assert.equal(x.requests.length,0);
});
test('status reconciles missed callbacks and failed-then-captured attempts without creating another order',async()=>{
  const failed={...paymentEntity,id:'pay_FAILED',status:'failed',captured:false};
  const x=setup({provider:()=>Response.json({entity:'collection',count:2,items:[failed,paymentEntity]})});const result=await x.service.status(actor,{order_id:orderId});assert.equal(result.payment?.status,'captured');assert.equal(x.requests.length,1);assert.equal(x.requests[0].url,'https://api.razorpay.com/v1/orders/order_ABC123/payments');assert.equal(x.requests[0].init?.method,'GET');
  assert.deepEqual(x.calls.filter(c=>c.action==='payment.event').map(c=>c.payload.provider_event_id),['status:pay_FAILED:failed','status:pay_ABC123:captured']);
});
test('status propagates provider unavailability safely and leaves ledger untouched',async()=>{
  const x=setup({provider:()=>Response.json({error:{description:'private secret'}},{status:500})});await assert.rejects(x.service.status(actor,{order_id:orderId}),isError(502));assert.equal(x.calls.some(c=>c.action==='payment.event'),false);
});
test('webhooks validate exact raw body with separate secret before parsing or looking up orders',async()=>{
  for(const options of [{signature:'0'.repeat(64)},{secret:env.RAZORPAY_KEY_SECRET},{raw:'not json',signature:'0'.repeat(64)}]){const x=setup();await assert.rejects(x.service.webhook(await webhook(capturedEvent,options)),isError(401));assert.equal(x.calls.length,0);}
  const x=setup();const raw=JSON.stringify(capturedEvent,null,2)+'\n';assert.deepEqual(await x.service.webhook(await webhook(capturedEvent,{raw})),{received:true});assert.equal(x.calls.find(c=>c.action==='payment.event')?.payload.provider_event_id,'webhook:evt_fixture');
});
test('signed foreign account, missing event ID, oversized body and conflicting webhook facts cannot mutate payments',async()=>{
  const cases=[{event:{...capturedEvent,account_id:'acc_other'},options:{},status:401},{event:capturedEvent,options:{id:null},status:400},{event:capturedEvent,options:{raw:' '.repeat(262145)},status:413},{event:{...capturedEvent,payload:{payment:{entity:{...paymentEntity,amount:1}}}},options:{},status:502}];
  for(const c of cases){const x=setup();await assert.rejects(x.service.webhook(await webhook(c.event,c.options)),isError(c.status));assert.equal(x.calls.some(call=>call.action==='payment.event'),false);}
});
test('unknown signed order and irrelevant signed events acknowledge without attaching caller notes',async()=>{
  const x=setup({rpc:action=>action==='payment.lookup'?{ignored:true}:undefined});assert.deepEqual(await x.service.webhook(await webhook({...capturedEvent,payload:{payment:{entity:{...paymentEntity,order_id:'order_UNKNOWN',notes:{payment_id:paymentId,order_id:orderId}}}}})),{received:true,ignored:true});assert.equal(x.calls.some(c=>c.action==='payment.event'),false);
  const y=setup();assert.deepEqual(await y.service.webhook(await webhook({...capturedEvent,event:'refund.created'})),{received:true,ignored:true});assert.equal(y.calls.length,0);
});
test('order.paid lacking complete payment evidence fetches provider attempts before recording capture',async()=>{
  const x=setup();const event={...capturedEvent,event:'order.paid',payload:{order:{entity:{...orderEntity,status:'paid',amount_paid:24900,amount_due:0}}}};
  assert.deepEqual(await x.service.webhook(await webhook(event)),{received:true});assert.equal(x.requests.length,1);assert.equal(x.calls.find(c=>c.action==='payment.event')?.payload.status,'captured');assert.equal(x.calls.find(c=>c.action==='payment.event')?.payload.provider_event_id,'webhook:evt_fixture');
});
test('payment webhook type and signed entity status must agree',async()=>{
  const x=setup();await assert.rejects(x.service.webhook(await webhook({...capturedEvent,event:'payment.failed'})),isError(502));assert.equal(x.calls.some(c=>c.action==='payment.event'),false);
});
test('every provider event lookup and write is scoped to configured mode, key and account',async()=>{
  const x=setup();await x.service.verify(actor,callback());await x.service.webhook(await webhook(capturedEvent));
  for(const c of x.calls)for(const [key,value]of Object.entries(binding))assert.equal(c.payload[key],value,`${c.action} ${key}`);
});

test('signed standalone account payments without an Orders association are ignored without lookup',async()=>{
  const x=setup();assert.deepEqual(await x.service.webhook(await webhook({...capturedEvent,payload:{payment:{entity:{...paymentEntity,order_id:null}}}})),{received:true,ignored:true});assert.equal(x.calls.length,0);
});
test('multiple captures for a non-partial provider order require reconciliation without recording one arbitrarily',async()=>{
  const x=setup({provider:()=>Response.json({entity:'collection',count:2,items:[paymentEntity,{...paymentEntity,id:'pay_SECOND'}]})});
  await assert.rejects(x.service.status(actor,{order_id:orderId}),isError(502));assert.equal(x.calls.some(c=>c.action==='payment.event'),false);
});
test('malformed later attempt and oversized collections cannot leave partially recorded payment evidence',async()=>{
  const responses=[{entity:'collection',count:2,items:[paymentEntity,{...paymentEntity,id:'pay_BAD',amount:1}]},{entity:'collection',count:101,items:Array.from({length:101},()=>paymentEntity)},{entity:'collection',count:2,items:[paymentEntity]}];
  for(const response of responses){const x=setup({provider:()=>Response.json(response)});await assert.rejects(x.service.status(actor,{order_id:orderId}),isError(502));assert.equal(x.calls.some(c=>c.action==='payment.event'),false);}
});
test('definitely rejected setup can recover on a subsequent claimed begin without an implicit provider retry',async()=>{
  let begins=0,posts=0;const x=setup({rpc:action=>action==='payment.begin'?{payment:{...ledger,provider_order_id:null,setup_state:'creating'},claim_token:begins++===0?claim:'55555555-5555-4555-8555-555555555555'}:undefined,provider:()=>++posts===1?Response.json({error:{description:'private'}},{status:400}):Response.json(orderEntity)});
  await assert.rejects(x.service.begin(actor,{order_id:orderId}),isError(502));assert.equal(posts,1);
  const result=await x.service.begin(actor,{order_id:orderId});assert.equal(posts,2);assert.equal(result.payment.provider_order_id,providerOrder);assert.equal(x.calls.filter(c=>c.action==='payment.attach').length,1);assert.equal(x.calls.find(c=>c.action==='payment.attach')?.payload.claim_token,'55555555-5555-4555-8555-555555555555');
});
test('created provider attempt remains pending and provider read failures expose only safe errors',async()=>{
  const waiting=setup({provider:()=>Response.json({...paymentEntity,status:'created',captured:false})});const result=await waiting.service.verify(actor,callback());assert.equal(result.payment.status,'created');assert.equal(waiting.calls.some(c=>c.action==='payment.event'),false);
  const unavailable=setup({provider:()=>{throw new Error('private-key-secret database password');}});await assert.rejects(unavailable.service.verify(actor,callback()),error=>isError(502)(error)&&!String(error).includes('private-key-secret'));
});

test('a created payment remains pending while an empty Razorpay order can be retried', async () => {
  for (const items of [[], [{ ...paymentEntity, status: 'created', captured: false }]]) {
    const x = setup({ provider: () => Response.json({ entity: 'collection', count: items.length, items }) });
    const result = await x.service.status(actor, { order_id: orderId });
    assert.equal(Boolean(result.pending), items.length > 0);
    assert.deepEqual(x.calls.map(call => call.action), ['payment.read']);
  }
});

test('a superseded purchase accepts signed late receipts but cannot serve as an active checkout', async () => {
  const retired = { ...ledger, purpose: 'superseded_purchase' };
  const x = setup({ payment: retired, rpc: action => action === 'payment.event' ? { payment: retired } : undefined });
  await assert.rejects(x.service.begin(actor, { order_id: orderId }), isError(409));
  await assert.rejects(x.service.status(actor, { order_id: orderId }), isError(409));
  assert.deepEqual(await x.service.webhook(await webhook(capturedEvent)), { received: true });
  assert.equal(x.calls.filter(call => call.action === 'payment.event').length, 1);
});

test('a switch during a status check never returns a retired payment as payable', async () => {
  const x = setup({ rpc: action => action === 'payment.event'
    ? { payment: { ...ledger, purpose: 'superseded_purchase' } } : undefined });
  await assert.rejects(x.service.status(actor, { order_id: orderId }), isError(409));
  assert.equal(x.calls.filter(call => call.action === 'payment.event').length, 1);
});
