import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdtemp, readFile, rm, stat, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {sendNotification} from '../supabase/functions/foreverlink-api/notifications.ts';
import {createHandler} from '../supabase/functions/foreverlink-api/handler.ts';
import {createLocalTransport} from './transport.mjs';
const giftUrl = `https://local-gift.example/v2/#gift=${'a'.repeat(64)}`;
const env = {
  RESEND_API_KEY:'local-only', FL_EMAIL_FROM:'Forever Link <gifts@example.invalid>',
  RESEND_WEBHOOK_SECRET:`whsec_${Buffer.from('local-resend-signing-key').toString('base64')}`,
  WHATSAPP_ACCESS_TOKEN:'local-only', WHATSAPP_GRAPH_VERSION:'v23.0', WHATSAPP_PHONE_NUMBER_ID:'123456',
  WHATSAPP_APP_SECRET:'local-meta-signing-key',
};
const prepared = (channel='email', key='local-email-one') => ({idempotency_key:key, delivery:{
  channel, destination:channel==='email'?'recipient@example.invalid':'+919876543210',
  purpose:'notification.gift_ready', gift_url:giftUrl, order_reference:'100001',
  recipient_name:'River', sender_name:'Alex', gift_title:'For you',
  message_template:{version:'gift-link-v1',whatsapp_name:'gift_link_notice',whatsapp_language:'en_GB'},
}});

async function fixture(t) {
  assert.equal(typeof createLocalTransport, 'function', 'createLocalTransport must exist');
  const stateDir = await mkdtemp(join(tmpdir(),'fl-local-transport-'));
  const inbox = [], receipts = [];
  let onSend, nextStatus = 200;
  const server = createServer(async (req,res) => {
    try {
      const chunks = []; for await (const chunk of req) chunks.push(chunk);
      const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : null;
      res.setHeader('content-type','application/json');
      if(req.url==='/api/v1/send') {
        if(onSend) await onSend(body);
        if(nextStatus!==200) {res.writeHead(nextStatus);nextStatus=200;res.end('{}');return;}
        const message = {...body, ID:`mailpit-${inbox.length+1}`};inbox.push(message);
        res.end(JSON.stringify({ID:message.ID}));return;
      }
      if(req.url?.startsWith('/api/v1/message/')) {
        res.end(JSON.stringify(inbox.find(item=>item.ID===req.url.split('/').at(-1))));return;
      }
      if(req.url==='/rest/v1/rpc/fl_delivery') {
        receipts.push(body);res.end(JSON.stringify({recorded:true}));return;
      }
      if(req.url==='/rest/v1/redirect') {res.writeHead(302,{location:'https://example.com/never'});res.end();return;}
      res.writeHead(404);res.end('{}');
    } catch(error) {res.writeHead(500);res.end(JSON.stringify({error:error.message}));}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const options = {stateDir,supabaseUrl:base,mailpitUrl:base};
  t.after(async()=>{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));await rm(stateDir,{recursive:true,force:true});});
  return {stateDir,inbox,receipts,base,options,transport:await createLocalTransport(options),
    onSend(fn){onSend=fn;},rejectNext(status){nextStatus=status;}};
}

test('production gift composition reaches the local inbox with its real HTML, text and recipient',async t=>{
  const x=await fixture(t);
  x.onSend(async()=>{
    const disk=JSON.parse(await readFile(join(x.stateDir,'outbox.json'),'utf8'));
    assert.equal(disk.messages[0].status,'sending','durable fence exists before the inbox request');
  });
  const accepted=await sendNotification(env,x.transport.fetch,prepared(),async()=>{});
  assert.equal(accepted.provider_reference,'mailpit-1');
  const message=await(await x.transport.fetch(`${x.base}/api/v1/message/mailpit-1`)).json();
  assert.deepEqual(message.From,{Name:'Forever Link',Email:'gifts@example.invalid'});
  assert.deepEqual(message.To,[{Email:'recipient@example.invalid'}]);
  assert.ok(message.Text.includes(giftUrl));assert.ok(message.HTML.includes(`href="http://127.0.0.1:5175/view-gift#link=${encodeURIComponent(giftUrl)}"`));
  const [outbox]=await x.transport.messages();
  assert.equal(outbox.provider_reference,'mailpit-1');assert.equal(outbox.gift_url,giftUrl);
  for(const [original,local] of [[outbox.html,message.HTML],[outbox.text,message.Text]]) {
    assert.equal(original.replaceAll('https://foreverlink.online/view-gift#','http://127.0.0.1:5175/view-gift#'),local);
  }
  assert.equal((await stat(join(x.stateDir,'outbox.json'))).mode&0o777,0o600);
  assert.equal((await stat(x.stateDir)).mode&0o777,0o700);
});

test('accepted email retries survive restart and reject a changed recipient or content',async t=>{
  const x=await fixture(t);
  await sendNotification(env,x.transport.fetch,prepared(),async()=>{});
  const restarted=await createLocalTransport(x.options);
  await sendNotification(env,restarted.fetch,prepared(),async()=>{});
  assert.equal(x.inbox.length,1);
  for(const alteration of [{destination:'someone-else@example.invalid'},{gift_title:'Changed title'}]) {
    const p=prepared();Object.assign(p.delivery,alteration);
    await assert.rejects(()=>sendNotification(env,restarted.fetch,p,async()=>{}),error=>!error.uncertain);
  }
  assert.equal(x.inbox.length,1);assert.equal((await restarted.messages()).length,1);
});

test('local inbox and simulated WhatsApp capture short gift links without changing the token',async t=>{
  const x=await fixture(t);
  const url='https://local-gift.example/v2/#gift=A7bC2d';
  for(const channel of ['email','whatsapp']) {
    const notification=prepared(channel);
    notification.delivery.gift_url=url;
    await sendNotification(env,x.transport.fetch,notification,async()=>{});
  }
  assert.deepEqual((await x.transport.messages()).map(message=>message.gift_url),[url,url]);
  assert.ok(x.inbox[0].HTML.includes(`href="http://127.0.0.1:5175/view-gift#link=${encodeURIComponent(url)}"`));
});

test('failNext refuses once before acceptance then safely retries the same email binding',async t=>{
  const x=await fixture(t);await x.transport.failNext('email');
  await assert.rejects(()=>sendNotification(env,x.transport.fetch,prepared(),async()=>{}),error=>!error.uncertain);
  assert.equal(x.inbox.length,0);
  const restarted=await createLocalTransport(x.options);
  await sendNotification(env,restarted.fetch,prepared(),async()=>{});
  assert.equal(x.inbox.length,1);assert.equal((await restarted.messages()).length,1);
});

test('ambiguous inbox acceptance and persisted sending records cannot be automatically resubmitted',async t=>{
  const x=await fixture(t);x.rejectNext(503);
  await assert.rejects(()=>sendNotification(env,x.transport.fetch,prepared(),async()=>{}),error=>error.uncertain);
  const restarted=await createLocalTransport(x.options);
  await assert.rejects(()=>sendNotification(env,restarted.fetch,prepared(),async()=>{}),error=>error.uncertain);
  assert.equal(x.inbox.length,0);
  const file=join(x.stateDir,'outbox.json'),disk=JSON.parse(await readFile(file,'utf8'));
  disk.messages[0].status='sending';await writeFile(file,JSON.stringify(disk),{mode:0o600});
  const afterCrash=await createLocalTransport(x.options);
  await assert.rejects(()=>sendNotification(env,afterCrash.fetch,prepared(),async()=>{}),error=>error.uncertain);
  assert.equal(x.inbox.length,0);
});

test('WhatsApp stays explicitly simulated and equal explicit resends remain distinct messages',async t=>{
  const x=await fixture(t);
  for(let i=0;i<2;i++) await sendNotification(env,x.transport.fetch,prepared('whatsapp'),async()=>{});
  const messages=await x.transport.messages();
  assert.equal(x.inbox.length,0);assert.equal(messages.length,2);
  assert.notEqual(messages[0].provider_reference,messages[1].provider_reference);
  for(const message of messages) {
    assert.equal(message.simulated,true);assert.match(message.label,/SIMULATED/);
    assert.equal(message.destination,'919876543210');assert.ok(message.text.includes(giftUrl));
  }
  await x.transport.failNext('whatsapp');
  const response=await x.transport.fetch('https://graph.facebook.com/v23.0/123456/messages',{
    method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(messages[0].body),
  });
  assert.equal(response.status,429);
});

test('only configured loopback endpoints are reachable and redirects cannot escape',async t=>{
  const x=await fixture(t);
  for(const url of ['https://example.com','https://api.resend.com/emails?alternate=1',
    `http://127.0.0.1:${Number(new URL(x.base).port)+1}/rest/v1/rpc/fl_delivery`,
    `${x.base}/api/v1/message/mailpit-1/release`,`${x.base}/api/v1/message/mailpit-1/link-check`]) {
    await assert.rejects(()=>x.transport.fetch(url),/denied/i);
  }
  await assert.rejects(()=>x.transport.fetch(`${x.base}/rest/v1/redirect`));
  for(const config of [{...x.options,supabaseUrl:'https://remote.example'},
    {...x.options,mailpitUrl:'http://0.0.0.0:8025'}]) await assert.rejects(()=>createLocalTransport(config),/loopback/i);
  assert.equal(x.inbox.length,0);
});

test('simulated receipts are signed, normalized by production webhook handling and durably deduplicated',async t=>{
  const x=await fixture(t);
  for(const channel of ['email','whatsapp']) await sendNotification(env,x.transport.fetch,prepared(channel),async()=>{});
  const handler=createHandler({env:{...env,SUPABASE_URL:x.base,SUPABASE_SERVICE_ROLE_KEY:'local-service'},fetch:x.transport.fetch});
  for(const message of await x.transport.messages()) {
    const receipt=await x.transport.deliver(message.id,handler,env);
    assert.equal(receipt.simulated,true);assert.equal(receipt.receipt.status,'delivered');
    assert.equal(receipt.deduplicated,false);
    const restarted=await createLocalTransport(x.options);
    const duplicate=await restarted.deliver(message.id,handler,env);
    assert.equal(duplicate.deduplicated,true);assert.ok(duplicate.receipt_at);
  }
  assert.equal(x.receipts.length,2);
  assert.deepEqual(x.receipts.map(r=>[r.p_action,r.p_payload.channel,r.p_payload.event_type]),[
    ['notification.receipt','email','delivered'],['notification.receipt','whatsapp','delivered'],
  ]);
  assert.equal(x.receipts[0].p_payload.provider_reference,'mailpit-1');
  assert.match(x.receipts[1].p_payload.event_id,/^[a-f0-9]{64}$/);
});

test('receipt failures persist a retry with the same event identity',async t=>{
  const x=await fixture(t);await sendNotification(env,x.transport.fetch,prepared(),async()=>{});
  const [message]=await x.transport.messages();let firstId;
  await assert.rejects(()=>x.transport.deliver(message.id,async request=>{
    firstId=request.headers.get('svix-id');return Response.json({error:'temporarily unavailable'},{status:503});
  },env),/receipt/i);
  const restarted=await createLocalTransport(x.options);
  const handler=createHandler({env:{...env,SUPABASE_URL:x.base,SUPABASE_SERVICE_ROLE_KEY:'local-service'},fetch:restarted.fetch});
  const receipt=await restarted.deliver(message.id,handler,env);
  assert.equal(receipt.receipt.attempts,2);assert.equal(x.receipts[0].p_payload.event_id,firstId);
});

test('Our evening sends the real QR to Mailpit, retries safely and keeps image bytes out of the workbench',async t=>{
  const x=await fixture(t);
  const request=prepared();
  request.delivery.gift_title='Our evening';
  request.delivery.gift_url='https://localhost/templates/our-evening/v2/#gift=A7bC2d';
  const shared='https://localhost/templates/our-evening/#gift=A7bC2d';
  request.delivery.message_template={version:'gift-link-v1',qr_template:'evening'};
  const send=()=>sendNotification(env,x.transport.fetch,request,async()=>{});
  await x.transport.failNext('email');
  await assert.rejects(send,error=>!error.uncertain);
  assert.equal(x.inbox.length,0);
  await send();await send();
  assert.equal(x.inbox.length,1);
  const [message]=x.inbox;
  assert.ok(message.HTML.includes('http://127.0.0.1:5175/assets/store/email-covers/our-evening.jpg'));
  assert.ok((await x.transport.messages())[0].html.includes('https://foreverlink.online/assets/store/email-covers/our-evening.jpg'));
  assert.ok(message.HTML.includes(encodeURIComponent(shared)));
  assert.ok(message.Text.split('\n').includes(shared));
  assert.equal((await x.transport.messages())[0].gift_url,shared);
  assert.equal(message.Attachments.length,1);
  const [card]=message.Attachments;
  assert.equal(card.Filename,'our-evening-qr.png');
  assert.equal(card.ContentType,'image/png');
  assert.equal(Buffer.from(card.Content,'base64').readUInt32BE(16),1254);
  assert.deepEqual((await x.transport.messages())[0].body.attachments,[{filename:card.Filename}]);
});
