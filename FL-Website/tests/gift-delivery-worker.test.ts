import { readFile } from 'node:fs/promises';
import { eveningArtworkUrl, eveningArtwork } from '../supabase/functions/foreverlink-api/gift-qr/evening-artwork.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHandler } from '../supabase/functions/foreverlink-api/handler.ts';

const id='11111111-1111-4111-8111-111111111111';
const config={SUPABASE_URL:'https://db.example',SUPABASE_SERVICE_ROLE_KEY:'fixture-service',FL_WORKER_SECRET:'fixture-worker',FL_EMAIL_DELIVERY_ENABLED:'true',RESEND_WEBHOOK_SECRET:'fixture-signing-key',RESEND_API_KEY:'fixture-mail',FL_EMAIL_FROM:'Forever Link <gifts@example.invalid>'};
function boundary(options:{replayFails?:boolean;claimIgnoresChannels?:boolean;manual?:boolean;legacyPreparation?:boolean;qrTemplate?:string;manualVersion?:'manual-whatsapp-v2'|'manual-whatsapp-v3';taskForbidden?:boolean;env?:Record<string,string|undefined>}={}) {
  const calls:{action:string;payload:any}[]=[],sent:any[]=[];
  const handler=createHandler({env:{...config,...options.env},fetch:async(input,init)=>{
    const url=String(input),body=init?.body?JSON.parse(String(init.body)):null;
    if(url===eveningArtworkUrl) {
      assert.equal(init?.credentials,'omit');assert.equal(init?.redirect,'error');
      assert.equal(init?.headers,undefined);assert.equal(init?.body,undefined);
      return new Response(await readFile(new URL('../../Digital-Artifacts/Dynamic-Hydrated-Artifacts/Our evening/delivery/qr-e06c7c44098e8600.bin',import.meta.url)));
    }
    if(url.endsWith('/auth/v1/user'))return Response.json({id,email:'buyer@example.invalid',email_confirmed_at:'now'});
    if(url.includes('/rpc/')){
      calls.push({action:body.p_action,payload:body.p_payload});
      if(body.p_action==='jobs.claim')return Response.json({jobs:(options.claimIgnoresChannels||body.p_payload._notification_channels?.includes(options.manual?'whatsapp':'email'))?[{id,kind:'notification.gift_ready',payload:{channel:options.manual?'whatsapp':'email'},lease_token:id}]:[]});
      if(body.p_action==='jobs.prepare'&&options.manualVersion==='manual-whatsapp-v3')return Response.json({
        idempotency_key:'fl-job-fixture',delivery:{job_id:id,channel:'email',destination:'mail-admin@foreverlink.online',
          purpose:'notification.gift_ready',order_reference:'100001',gift_title:'Our evening',day_number:3,order_day:'2026-12-19',
          ready_at:'2026-12-19T10:42:00+05:30',message_template:{version:'manual-whatsapp-v3'}},
      });
      if(body.p_action==='jobs.prepare')return Response.json({idempotency_key:'fl-job-fixture',delivery:{channel:options.legacyPreparation?'whatsapp':'email',destination:options.manual?'mail-admin@foreverlink.online':'recipient@example.invalid',...(options.manual?{whatsapp_destination:'+919876543210'}:{}),purpose:'notification.gift_ready',order_reference:'100001',gift_url:`https://gift.example/v2/#gift=${'a'.repeat(64)}`,message_template:{version:options.manual&&!options.legacyPreparation?(options.manualVersion??'manual-whatsapp-v1'):'gift-link-v1',...(options.legacyPreparation?{whatsapp_name:'gift_notice',whatsapp_language:'en'}:{}),...(options.qrTemplate?{qr_template:options.qrTemplate}:{}),...(options.manualVersion?{purchaser_first_name:'Kabir'}:{})},...(options.manualVersion?{job_id:id,gift_title:'Melody Secret',delivery_revision:2}:{}),...(options.qrTemplate==='evening'?{gift_title:'Renamed evening gift'}:{})}});
      if(body.p_action==='admin.delivery.whatsapp_task') {
        if(options.taskForbidden)return Response.json({code:'P0001',message:'Administrator access is required.'},{status:400});
        assert.equal(body.p_actor,id);
        return Response.json({status:'ready',order_reference:'100001',gift_title:'Melody *Secret*',purchaser_first_name:'José\n_*',
          whatsapp_destination:'+919876543210',delivery_revision:2,has_qr_card:true,
          ...(options.qrTemplate==='evening'?{can_download_qr:true}:{}),
          ...(body.p_payload.intent==='qr'?{qr_template:options.qrTemplate,gift_url:`https://gift.example/v2/#gift=${'a'.repeat(64)}`}:{}),
          ...(body.p_payload.intent==='open'?{gift_url:`https://gift.example/v2/#gift=${'a'.repeat(64)}`}:{})});
      }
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
  assert.deepEqual(x.sent[0].to,['mail-admin@foreverlink.online']);assert.match(x.sent[0].html,/https:\/\/wa.me\/919876543210\?text=/);
  assert.equal(x.sent[0].attachments,undefined);
  assert.equal(x.calls.find(c=>c.action==='jobs.prepare')?.payload._message_template.version,'manual-whatsapp-v1');
  assert.deepEqual(x.calls.find(c=>c.action==='notification.replay')?.payload,{channel:'email',provider_reference:'mail-1'});
});

test('legacy v2 WhatsApp email opens Admin and includes the bound QR while legacy retries keep their draft',async()=>{
  const env={FL_WHATSAPP_MANUAL_DELIVERY_ENABLED:'true',FL_WHATSAPP_TEMPLATE_V2_ENABLED:'true',FL_PUBLIC_SITE_URL:'https://shop.example'};
  const modern=boundary({manual:true,manualVersion:'manual-whatsapp-v2',qrTemplate:'vinyl',env});
  await modern.worker();
  assert.deepEqual(modern.calls.find(c=>c.action==='jobs.prepare')?.payload._message_template,{version:'manual-whatsapp-v2'});
  assert.equal(modern.sent.length,1);
  const [mail]=modern.sent;
  assert.match(mail.html,new RegExp(`https://shop\\.example/admin\\?deliveryJob=${id}#operations`));
  assert.match(mail.text,/Kabir/);
  assert.match(mail.text,/#gift=a{64}/);
  assert.doesNotMatch(`${mail.html} ${mail.text}`,/https:\/\/wa\.me\//);
  assert.equal(mail.attachments.length,1);

  const legacy=boundary({manual:true,env});
  await legacy.worker();
  const before=boundary({manual:true,env:{...env,FL_WHATSAPP_TEMPLATE_V2_ENABLED:'false'}});
  await before.worker();
  assert.equal(legacy.sent.length,1);
  assert.deepEqual(legacy.sent,before.sent);
});

test('admin task review withholds the capability and opening returns an encoded purchaser draft',async()=>{
  const x=boundary();
  assert.equal((await x.request('admin.delivery.whatsapp_task',{job_id:id,intent:'send'})).status,400);
  const response=await x.request('admin.delivery.whatsapp_task',{job_id:id,intent:'review'});
  assert.equal(response.status,200);
  assert.equal(response.headers.get('cache-control'),'no-store');
  const review=(await response.json()).data;
  assert.equal(review.purchaser_first_name,'José');
  assert.equal(review.delivery_revision,2);
  assert.match(review.qr_caption,/Your personalized QR card\./);
  assert.doesNotMatch(JSON.stringify(review),/#gift=|wa\.me/);

  const opened=await x.request('admin.delivery.whatsapp_task',{job_id:id,intent:'open'});
  assert.equal(opened.status,200);
  const result=(await opened.json()).data;
  assert.equal(result.gift_url,undefined);
  const chat=new URL(result.draft_url);
  assert.equal(chat.origin,'https://wa.me');
  assert.equal(chat.pathname,'/919876543210');
  assert.equal(chat.hash,'');
  assert.equal(chat.searchParams.get('text'),[
    '*Your gift is ready.*','','Hi José,','','Your personalized digital gift, *Melody Secret*, is ready for its special moment.','',
    '*Gift link*',`https://gift.example/v2/#gift=${'a'.repeat(64)}`,'','Your personalized QR card follows in this chat.','',
    'Share your gift with someone special, whenever and however you choose.','','_We made the gift. You make the moment._','',
    'With care,','*Forever Link.*',
  ].join('\n'));
  assert.deepEqual(x.calls.map(call=>call.action),['admin.delivery.whatsapp_task','admin.delivery.whatsapp_task']);
  assert.equal(x.sent.length,0);

  const rejected=await boundary({taskForbidden:true}).request('admin.delivery.whatsapp_task',{job_id:id,intent:'open'});
  assert.equal(rejected.status,403);
  assert.doesNotMatch(await rejected.text(),/#gift=|wa\.me/);
});

test('a bound QR card reaches only the prepared Resend destination alongside the exact link',async()=>{
  const link=`https://gift.example/v2/#gift=${'a'.repeat(64)}`;
  for(const qrTemplate of ['cosmic','vinyl','valentine','evening']) {
    const manual=qrTemplate==='vinyl';
    const x=boundary({manual,qrTemplate,env:{FL_WHATSAPP_MANUAL_DELIVERY_ENABLED:'true'}});
    assert.equal((await x.worker()).status,200);
    assert.equal(x.calls.find(c=>c.action==='jobs.prepare')?.payload._gift_qr_v1,true);
    assert.equal(x.calls.find(c=>c.action==='jobs.dispatch')!==undefined,true);
    assert.equal(x.sent.length,1);
    const [email]=x.sent;
    assert.deepEqual(email.to,[manual?'mail-admin@foreverlink.online':'recipient@example.invalid']);
    assert.ok(email.text.includes(link));
    const target=manual?link:`https://foreverlink.online/view-gift#link=${encodeURIComponent(link)}&amp;qr=${qrTemplate}`;
    assert.ok(email.html.includes(`href="${target}"`));
    if(qrTemplate==='evening') {
      assert.ok(email.html.includes('Renamed evening gift'));
      assert.ok(email.html.includes('/assets/store/email-covers/our-evening.jpg'));
    }
    assert.match(email.html,/QR card attached/);
    assert.match(email.text,manual?/send the attached QR card PNG/:/QR card attached/);
    assert.equal(email.attachments.length,1);
    assert.match(email.attachments[0].filename,/\.png$/);
    assert.equal(Buffer.from(email.attachments[0].content,'base64').subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    if(manual) {
      const draft=new URL(email.text.split('\n').find((line:string)=>line.startsWith('https://wa.me/'))!);
      const message=draft.searchParams.get('text')!;
      assert.ok(message.endsWith(link));
      assert.match(message,/share the link whenever you’re ready/);
      assert.match(message,/receive a QR card in this chat to share or print/);
    } else {
      assert.match(email.html,/View your gift, copy its link or download your QR code\./);
      assert.match(email.text,/send or print the attached QR card/);
    }
  }
});

test('an unknown bound QR template fails before dispatch',async()=>{
  const x=boundary({qrTemplate:'unsupported'});
  assert.equal((await x.worker()).status,200);
  assert.equal(x.sent.length,0);
  assert.equal(x.calls.some(c=>c.action==='jobs.dispatch'),false);
  assert.match(x.calls.find(c=>c.action==='jobs.finish')?.payload.error,/QR template is unavailable/);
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
  assert.equal(x.sent[0].attachments,undefined);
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

test('the Our evening operator can request a PNG separately from the protected draft',async()=>{
  const x=boundary({qrTemplate:'evening'});
  const review=(await (await x.request('admin.delivery.whatsapp_task',{job_id:id,intent:'review'})).json()).data;
  assert.equal(review.can_download_qr,true);
  assert.doesNotMatch(JSON.stringify(review),/#gift=|wa\.me|iVBOR/);
  const response=await x.request('admin.delivery.whatsapp_task',{job_id:id,intent:'qr'});
  assert.equal(response.headers.get('cache-control'),'no-store');
  const {data}=await response.json();
  assert.deepEqual(Object.keys(data).sort(),['content','filename']);
  assert.equal(data.filename,'our-evening-qr.png');
  assert.equal(Buffer.from(data.content,'base64').readUInt32BE(16),1254);
  assert.equal((await boundary({qrTemplate:'unknown'}).request('admin.delivery.whatsapp_task',{job_id:id,intent:'qr'})).status,409);
  const denied=await boundary({taskForbidden:true}).request('admin.delivery.whatsapp_task',{job_id:id,intent:'qr'});
  assert.equal(denied.status,403);
  assert.doesNotMatch(await denied.text(),/#gift=|iVBOR/);
});

test('Our evening rejects missing or modified QR artwork before composition', async()=>{
  await assert.rejects(eveningArtwork(async()=>new Response(null,{status:503})), /unavailable/);
  await assert.rejects(eveningArtwork(async()=>new Response(new Uint8Array(1591555))), /Invalid QR artwork/);
});

test('Admin edits only the introduction and the server appends the authorized link once',async()=>{
  const x=boundary();
  for(const message of [' ', 'https://other.example', '#gift=changed', 'x'.repeat(601)]) {
    assert.equal((await x.request('admin.delivery.whatsapp_task',{job_id:id,intent:'open',message})).status,400);
  }
  const message='Hi José,\nA surprise for you & yours.';
  const opened=await x.request('admin.delivery.whatsapp_task',{job_id:id,intent:'open',message});
  const text=new URL((await opened.json()).data.draft_url).searchParams.get('text')!;
  assert.ok(text.startsWith(message));
  assert.equal(text.split('#gift=').length,2);
  assert.ok(text.includes('https://gift.example/v2/#gift='+'a'.repeat(64)));
  assert.equal(x.calls.at(-1)?.payload.message,undefined);
  assert.equal((await x.request('admin.delivery.link_sent',{})).status,400);
  assert.equal((await x.request('admin.delivery.whatsapp_queue',{summary:'yes'})).status,400);
  for(const qrTemplate of ['cosmic','vinyl','valentine']) {
    const qr=await boundary({qrTemplate}).request('admin.delivery.whatsapp_task',{job_id:id,intent:'qr'});
    assert.equal(qr.status,200);
    assert.match((await qr.json()).data.content,/^iVBOR/);
  }
});

test('worker accepts an alert-only queue binding without receiving the private link or buyer number',async()=>{
  const x=boundary({manual:true,manualVersion:'manual-whatsapp-v3',env:{
    FL_WHATSAPP_MANUAL_DELIVERY_ENABLED:'true',FL_PUBLIC_SITE_URL:'https://shop.example',
  }});
  assert.equal((await x.worker()).status,200);
  assert.equal(x.sent.length,1);
  const [mail]=x.sent;
  assert.deepEqual(mail.to,['mail-admin@foreverlink.online']);
  assert.match(mail.subject,/^3rd order of the day/);
  assert.ok(mail.text.includes('deliveryJob='+id+'#whatsapp'));
  assert.doesNotMatch(JSON.stringify(mail),/#gift=|wa\.me|attachments/);
  assert.ok(x.calls.some(c=>c.action==='jobs.finish'&&c.payload.success===true));
  assert.ok(!x.calls.some(c=>c.action==='admin.delivery.mark_sent'));
});
