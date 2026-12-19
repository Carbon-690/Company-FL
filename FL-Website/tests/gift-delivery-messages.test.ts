import test from 'node:test';
import assert from 'node:assert/strict';
import {manualWhatsAppTaskResponse,notificationChannels,notificationTemplate,sendNotification,NotificationError} from '../supabase/functions/foreverlink-api/notifications.ts';
const giftURL='https://gifts.example/v2/#gift=0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
const config={
  FL_PUBLIC_SITE_URL:'https://shop.example',RESEND_API_KEY:'fixture-email-key',FL_EMAIL_FROM:'Forever Link <gifts@example.invalid>',
  WHATSAPP_ACCESS_TOKEN:'fixture-whatsapp-key',WHATSAPP_GRAPH_VERSION:'v23.0',WHATSAPP_PHONE_NUMBER_ID:'123456',
  WHATSAPP_TEMPLATE_NAME:'account_notice',WHATSAPP_TEMPLATE_LANGUAGE:'en_US',
  WHATSAPP_GIFT_TEMPLATE_NAME:'gift_link_notice',WHATSAPP_GIFT_TEMPLATE_LANGUAGE:'en_GB',
};
const gift=(channel='email')=>({idempotency_key:'fl-job-gift-fixture',delivery:{
  channel,destination:channel==='email'?'buyer@example.invalid':'+919876543210',purpose:'notification.gift_ready',
  order_reference:'100001',gift_url:giftURL,message_template:{version:'gift-link-v1',whatsapp_name:'gift_link_notice',whatsapp_language:'en_GB'},
}});
const manualGift=()=>({...gift(),delivery:{...gift().delivery,destination:'mail-admin@foreverlink.online',whatsapp_destination:'+919876543210',
  recipient_name:'Alex',sender_name:'Sam',gift_title:'Hold Me Close',delivery_revision:3,
  message_template:{version:'manual-whatsapp-v1'},
}});

test('manual WhatsApp request gives the operator a purchaser handoff draft with the exact gift link',async()=>{
  let fenced=false;
  await sendNotification(config,async(input,init)=>{
    assert.equal(fenced,true);assert.equal(input,'https://api.resend.com/emails');
    const sent=JSON.parse(String(init?.body));assert.deepEqual(sent.to,['mail-admin@foreverlink.online']);
    assert.match(sent.subject,/WhatsApp/);assert.match(sent.html,/Open WhatsApp draft/);
    assert.match(sent.html,/class="email-brand"/);assert.match(sent.html,/Awaiting purchaser handoff/);
    assert.match(sent.html,/Purchaser’s WhatsApp number/);assert.match(sent.html,/Gift recipient/);
    assert.match(sent.html,/<th[^>]*scope="row"[^>]*>Contact revision<\/th>/);
    assert.match(sent.html,/Admin → Operations/);assert.match(sent.html,/Check the current order and contact revision/);
    const href=sent.html.match(/href="(https:\/\/wa\.me\/[^\"]+)"/)?.[1];assert.ok(href);
    const chat=new URL(href.replaceAll('&amp;','&'));assert.equal(chat.pathname,'/919876543210');assert.equal(chat.hash,'');
    assert.equal(chat.searchParams.get('text'),[
      'Hi! Your Forever Link gift for Alex is ready to share.',
      'Gift: Hold Me Close', 'Gift sender: Sam', '',
      'Open it now or share the link whenever you’re ready.', '', giftURL,
    ].join('\n'));
    for(const detail of ['Alex','Sam','Hold Me Close','100001','+919876543210',giftURL])assert.ok(sent.text.includes(detail),detail);
    assert.match(sent.text,/manually/i);assert.match(sent.text,/revision: 3/i);
    assert.doesNotMatch(`${sent.html} ${sent.text}`,/Recipient opt-in needed/);
    return Response.json({id:'operator-email-accepted'});
  },manualGift(),async()=>{fenced=true;});
});

test('manual requests reject an alternate inbox, invalid phone or missing phone before sending',async()=>{
  let calls=0;
  for(const patch of [{destination:'attacker@example.invalid'},{destination:'rudr137p@gmail.com'},{whatsapp_destination:'javascript:alert(1)'},{whatsapp_destination:undefined},{channel:'whatsapp'}]) {
    await assert.rejects(()=>sendNotification(config,async()=>{calls++;return Response.json({id:'unexpected'});},
      {...manualGift(),delivery:{...manualGift().delivery,...patch}},async()=>{calls++;}));
  }
  assert.equal(calls,0);
});

test('manual email escapes details and preserves names and punctuation in the WhatsApp draft',async()=>{
  const prepared=manualGift();prepared.delivery.recipient_name='<Alex & Jo>';prepared.delivery.sender_name='Sam "S"';prepared.delivery.gift_title='<script>gift</script>';
  await sendNotification(config,async(_input,init)=>{
    const sent=JSON.parse(String(init?.body));assert.doesNotMatch(sent.html,/<script>|<Alex/);
    assert.match(sent.html,/&lt;Alex &amp; Jo&gt;/);
    const chat=new URL(sent.html.match(/href="(https:\/\/wa\.me\/[^\"]+)"/)[1].replaceAll('&amp;','&'));
    assert.ok(chat.searchParams.get('text')?.includes('<Alex & Jo>'));assert.ok(chat.searchParams.get('text')?.endsWith(giftURL));
    return Response.json({id:'escaped-manual'});
  },prepared,async()=>{});
});

test('manual WhatsApp handoff preserves the case and order of a short gift token',()=>{
  const url='https://gifts.example/v2/#gift=A7bC2d';
  const task={gift_title:'Hold Me Close',whatsapp_destination:'+919876543210',status:'ready',gift_url:url};
  const {draft_url}=manualWhatsAppTaskResponse(task,true);
  assert.ok(draft_url);
  assert.ok(new URL(draft_url).searchParams.get('text')?.split('\n').includes(url));
});

test('manual WhatsApp channel uses only enabled email configuration and needs no Meta credentials',()=>{
  const env={FL_EMAIL_DELIVERY_ENABLED:'true',FL_WHATSAPP_MANUAL_DELIVERY_ENABLED:'true',RESEND_API_KEY:'mail',FL_EMAIL_FROM:'gifts@example.invalid',RESEND_WEBHOOK_SECRET:'fixture'};
  assert.deepEqual(notificationChannels(env),['email','whatsapp']);
  assert.deepEqual(notificationChannels({...env,FL_EMAIL_DELIVERY_ENABLED:'false'}),[]);
  assert.deepEqual(notificationChannels({...env,FL_WHATSAPP_MANUAL_DELIVERY_ENABLED:'false'}),['email']);
  assert.deepEqual(notificationChannels({...env,RESEND_WEBHOOK_SECRET:''}),[]);
  assert.deepEqual(notificationTemplate({},'notification.gift_ready','whatsapp'),{version:'manual-whatsapp-v1'});
});

test('gift email hands the purchaser the exact gift link to share on their own time',async()=>{
  let fenced=false;
  let sent:any;
  const accepted=await sendNotification({...config,FL_PUBLIC_SITE_URL:undefined},async(input,init)=>{
    assert.equal(fenced,true);assert.equal(input,'https://api.resend.com/emails');
    assert.equal(new Headers(init?.headers).get('idempotency-key'),'fl-job-gift-fixture');
    sent=JSON.parse(String(init?.body));
    return Response.json({id:'gift-email-accepted'});
  },{...gift(),delivery:{...gift().delivery,gift_title:'Hold Me Close',recipient_name:'Alex',sender_name:'Sam'}},async()=>{fenced=true;});
  assert.deepEqual(sent.to,['buyer@example.invalid']);
  assert.equal(sent.subject,'Your digital gift is ready — Order #100001');
  assert.match(sent.html,/View your gift and copy its private link\./);
  assert.match(sent.html,/>Order #100001<\/p>\s*<h1/);
  assert.equal(sent.html.match(/<a\b[^>]*\bhref=/g)?.length,2);
  assert.match(sent.html,/>Contact support<\/a>/);
  assert.ok(sent.text.includes(giftURL));assert.ok(sent.html.includes(`href="https://foreverlink.online/view-gift#link=${encodeURIComponent(giftURL)}"`));
  assert.match(sent.html,/class="email-brand"/);assert.match(sent.html,/<table role="presentation"/);
  assert.match(sent.html,/\/assets\/store\/email-covers\/hold-me-close\.jpg/);
  assert.ok(!sent.html.replace(/<[^>]*>/g,'').includes(giftURL));
  for(const body of [sent.html,sent.text]) {
    assert.match(body,/Order #100001/);
    assert.match(body,/Recipient: Alex/);
    assert.match(body,/Sender: Sam/);
    assert.match(body,/To share your gift/);
    assert.doesNotMatch(body,/Hello Alex|ready to share|QR card|\/account/);
  }
  assert.match(sent.html,/>View your gift<\/a>/);
  assert.match(sent.html,/Copy gift link/);
  assert.doesNotMatch(sent.html,/Open your gift|&amp;qr=/);
  assert.ok(sent.text.includes('https://foreverlink.online/view-gift#link='+encodeURIComponent(giftURL)));
  assert.equal(accepted.provider_reference,'gift-email-accepted');assert.ok(Number.isFinite(Date.parse(accepted.accepted_at)));
});

test('gift email omits missing details and keeps the order subject on one line',async()=>{
  for(const [reference,suffix] of [['',''],['100001\r\nA',' — Order #100001 A']]) {
    const prepared=gift();
    prepared.delivery.order_reference=reference;
    let sent:any;
    await sendNotification(config,async(_input,init)=>{
      sent=JSON.parse(String(init?.body));
      return Response.json({id:'gift-accepted'});
    },prepared,async()=>{});
    assert.equal(sent.subject,`Your digital gift is ready${suffix}`);
    assert.doesNotMatch(sent.html+sent.text,/Recipient:|Sender:|undefined|QR card/);
    if(!reference)assert.doesNotMatch(sent.html+sent.text,/Order #/);
    assert.ok(sent.html.includes(`href="https://foreverlink.online/view-gift#link=${encodeURIComponent(giftURL)}"`));
  }
});

test('gift WhatsApp places the exact stable gift link after the support reference',async()=>{
  let fenced=false;
  await sendNotification(config,async(input,init)=>{
    assert.equal(fenced,true);assert.equal(input,'https://graph.facebook.com/v23.0/123456/messages');
    const sent=JSON.parse(String(init?.body));
    assert.equal(sent.to,'919876543210');assert.equal(sent.template.name,'gift_link_notice');
    assert.equal(sent.template.language.code,'en_GB');
    assert.deepEqual(sent.template.components,[{type:'body',parameters:[{type:'text',text:'100001'},{type:'text',text:giftURL}]}]);
    return Response.json({messages:[{id:'gift-whatsapp-accepted'}]});
  },gift('whatsapp'),async()=>{fenced=true;});
});

test('gift binding snapshots survive changes to current approved-template defaults',async()=>{
  const defaults={...config};
  const snapshot=notificationTemplate(defaults,'notification.gift_ready');
  const prepared={...gift('whatsapp'),delivery:{...gift('whatsapp').delivery,message_template:snapshot}};
  defaults.WHATSAPP_GIFT_TEMPLATE_NAME='different_future_template';defaults.WHATSAPP_GIFT_TEMPLATE_LANGUAGE='fr';
  await sendNotification(defaults,async(_input,init)=>{
    const sent=JSON.parse(String(init?.body));
    assert.equal(sent.template.name,'gift_link_notice');assert.equal(sent.template.language.code,'en_GB');
    return Response.json({messages:[{id:'snapshot-accepted'}]});
  },prepared,async()=>{});
  assert.deepEqual(notificationTemplate({},'notification.gift_ready'),{version:'gift-link-v1'});
  assert.deepEqual(notificationTemplate(config,'notification.payment_confirmed'),{version:'account-v1'});
});

test('email template candidates stay independent of missing or invalid WhatsApp configuration',()=>{
  assert.deepEqual(notificationTemplate({...config,WHATSAPP_GIFT_TEMPLATE_NAME:'invalid name'},'notification.gift_ready','email'),{version:'gift-link-v1'});
});

test('gift email escapes every optional display value and includes no PIN or financial fields',async()=>{
  const prepared={...gift(),delivery:{...gift().delivery,
    recipient_name:'<img src=x onerror="steal()">',sender_name:'Sam & "Alex"',gift_title:"<script>secret()</script>",
    order_reference:"O<&\"'",pin:'4820',amount:59900,currency:'INR',
  }};
  let sent:any;
  await sendNotification(config,async(_input,init)=>{
    sent=JSON.parse(String(init?.body));
    return Response.json({id:'escaped-accepted'});
  },prepared,async()=>{});
  assert.match(sent.html,/&lt;img src=x onerror=&quot;steal\(\)&quot;&gt;/);
  assert.match(sent.html,/Sam &amp; &quot;Alex&quot;/);assert.match(sent.html,/&lt;script&gt;secret\(\)&lt;\/script&gt;/);
  assert.match(sent.html,/O&lt;&amp;&quot;&#39;/);assert.doesNotMatch(sent.html,/<img|<script/);
  assert.ok(sent.text.includes('Sam & "Alex"'));assert.doesNotMatch(`${sent.text} ${sent.html}`,/4820|59900|INR/);
});

test('missing or unsupported gift binding never falls back to an account notification',async()=>{
  let calls=0;
  for(const binding of [undefined,null,{},'gift-link-v1',{version:'account-v1'},{version:'gift-link-v2'}]) {
    const prepared={...gift(),delivery:{...gift().delivery,message_template:binding}};
    await assert.rejects(()=>sendNotification(config,async()=>{calls++;return Response.json({id:'unwanted'});},prepared,async()=>{calls++;}),
      (error:unknown)=>error instanceof NotificationError&&!error.uncertain);
  }
  assert.equal(calls,0);
});

test('unsafe or incomplete gift URLs fail before the durable fence and provider network',async()=>{
  const token='0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  const urls=[undefined,'',`http://gifts.example/v2/#gift=${token}`,`https://user:pass@gifts.example/v2/#gift=${token}`,
    `https://gifts.example/v2/?track=1#gift=${token}`,`https://gifts.example/v2/?#gift=${token}`,
    'https://gifts.example/account',`https://gifts.example/v2/#gift=${token}&pin=1234`,
    'https://gifts.example/v2/#gift=Abc123','https://gifts.example/v2/#gift=A7bC2d&pin=1234',
    `https://gifts.example/v2/#gift=${token.slice(1)}`,`https://gifts.example/v2/#gift=${'g'.repeat(64)}`,
    ` https://gifts.example/v2/#gift=${token}`,`https://gifts.example/\n/v2/#gift=${token}`,
    `https://gifts.example/v2/\\evil#gift=${token}`,`javascript:alert(1)#gift=${token}`];
  let calls=0;
  for(const gift_url of urls) {
    await assert.rejects(()=>sendNotification(config,async()=>{calls++;return Response.json({id:'unwanted'});},
      {...gift(),delivery:{...gift().delivery,gift_url}},async()=>{calls++;}),
      (error:unknown)=>error instanceof NotificationError&&!error.uncertain&&!error.message.includes(token));
  }
  assert.equal(calls,0);
});

test('WhatsApp requires a valid bound gift template and never borrows the account template',async()=>{
  let calls=0;
  for(const message_template of [{version:'gift-link-v1'},{version:'gift-link-v1',whatsapp_name:'bad-name',whatsapp_language:'en'},
    {version:'gift-link-v1',whatsapp_name:'gift_link_notice',whatsapp_language:'en-US'}]) {
    await assert.rejects(()=>sendNotification(config,async()=>{calls++;return Response.json({messages:[{id:'unwanted'}]});},
      {...gift('whatsapp'),delivery:{...gift('whatsapp').delivery,message_template}},async()=>{calls++;}));
  }
  assert.equal(calls,0);
});

test('missing provider credentials cannot fence or send either gift channel',async()=>{
  let calls=0;
  for(const channel of ['email','whatsapp']) {
    await assert.rejects(()=>sendNotification({},async()=>{calls++;return Response.json({id:'unwanted'});},gift(channel),async()=>{calls++;}));
  }
  assert.equal(calls,0);
});

test('dispatch fence failure stops the provider call',async()=>{
  let calls=0;
  await assert.rejects(()=>sendNotification(config,async()=>{calls++;return Response.json({id:'unwanted'});},gift(),async()=>{throw new Error('lease expired');}),/lease expired/);
  assert.equal(calls,0);
});

test('network timeout, server errors and missing acceptance references stay uncertain',async()=>{
  let fenced=0;
  const providers:Array<typeof fetch>=[async()=>{throw new Error(`network failure ${giftURL}`);},
    async()=>new Response(`private provider details ${giftURL}`,{status:503}),async()=>new Response('timeout',{status:408}),
    async()=>Response.json({}),async()=>new Response('not json',{status:200})];
  for(const provider of providers) {
    await assert.rejects(()=>sendNotification(config,provider,gift(),async()=>{fenced++;}),
      (error:unknown)=>error instanceof NotificationError&&error.uncertain&&!error.message.includes(giftURL));
  }
  assert.equal(fenced,5);
});

test('known provider refusal is a generic failed send rather than an uncertain acceptance',async()=>{
  await assert.rejects(()=>sendNotification(config,async()=>new Response(`bad destination ${giftURL}`,{status:422}),gift(),async()=>{}),
    (error:unknown)=>error instanceof NotificationError&&!error.uncertain&&!error.message.includes(giftURL));
});

test('payment and legacy custom notices retain account links and their approved account template',async()=>{
  for(const purpose of ['notification.payment_confirmed','notification.custom_release']) {
    const prepared={idempotency_key:'fl-job-account-fixture',delivery:{channel:'email',destination:'buyer@example.invalid',order_reference:'100002',purpose,message_template:{version:'account-v1'}}};
    await sendNotification(config,async(_input,init)=>{
      const sent=JSON.parse(String(init?.body));assert.match(sent.text,/https:\/\/shop.example\/account/);assert.doesNotMatch(sent.text,/#gift=/);
      assert.match(sent.html,/class="email-brand"/);assert.match(sent.html,/href="https:\/\/shop\.example\/account"/);
      assert.match(sent.html,purpose==='notification.payment_confirmed'?/Payment status/:/Gift status/);
      if(purpose==='notification.custom_release')assert.match(sent.text,/share it when you’re ready/);
      assert.match(sent.html,/100002/);assert.doesNotMatch(sent.html,/#gift=/);
      return Response.json({id:'account-email-accepted'});
    },prepared,async()=>{});
    await sendNotification(config,async(_input,init)=>{
      const sent=JSON.parse(String(init?.body));assert.equal(sent.template.name,'account_notice');assert.equal(sent.template.language.code,'en_US');
      assert.deepEqual(sent.template.components[0].parameters,[{type:'text',text:'100002'},{type:'text',text:'https://shop.example/account'}]);
      return Response.json({messages:[{id:'account-whatsapp-accepted'}]});
    },{...prepared,delivery:{...prepared.delivery,channel:'whatsapp',destination:'+919876543210'}},async()=>{});
  }
});

test('numbered WhatsApp alerts keep customer and gift access data out of both email formats',async()=>{
  const job='22222222-2222-4222-8222-222222222222';
  for(const [number,ordinal] of [[1,'1st'],[2,'2nd'],[3,'3rd'],[4,'4th'],[7,'7th'],[11,'11th'],[12,'12th'],[13,'13th'],[21,'21st'],[102,'102nd'],[113,'113th']] as const) {
    const source=manualGift();
    const prepared={...source,delivery:{...source.delivery,job_id:job,day_number:number,order_day:'2026-12-19',
      ready_at:'2026-12-19T18:35:00Z',message_template:{version:'manual-whatsapp-v3',qr_template:'vinyl',purchaser_first_name:'PrivateName'}}};
    let dispatched=false;
    await sendNotification(config,async(url,init)=>{
      assert.equal(url,'https://api.resend.com/emails');
      assert.ok(dispatched);
      const alert=JSON.parse(String(init?.body));
      assert.equal(alert.subject,`${ordinal} order of the day · 19 Dec 2026 · WhatsApp delivery · #100001`);
      for(const part of [alert.html,alert.text]) {
        assert.ok(part.includes(ordinal + ' order of the day'));
        assert.match(part,/19 Dec 2026/);
        assert.match(part,/20 Dec.*12:05/i);
        assert.ok(part.includes('/admin?deliveryJob='+job+'#whatsapp'));
        assert.doesNotMatch(part,/#gift=|wa\.me|919876543210|PrivateName|Alex|Sam|Delivery checklist|QR card|paid order|free order/i);
      }
      assert.equal(alert.attachments,undefined);
      return Response.json({id:'fixture-alert'});
    },prepared,async()=>{dispatched=true;});
  }
});

test('email, WhatsApp draft and provider use the same clean address and keep other releases intact', async () => {
  const root = 'https://our-evening.foreverlink.online/';
  const fragment = '#gift=A7bC2d';
  for (const [base, expected] of [
    [root + 'v2/', root], [root, root],
    [root + 'v3/', root + 'v3/'], [root + 'other/v2/', root + 'other/v2/'],
    ['https://localhost/templates/our-evening/v2/', 'https://localhost/templates/our-evening/'],
    ['https://other.example/v2/', 'https://other.example/v2/'],
  ]) {
    const gift_url = base + fragment;
    const link = expected + fragment;
    const { draft_url } = manualWhatsAppTaskResponse({
      gift_url, gift_title: 'Our evening', whatsapp_destination: '+919876543210', status: 'ready',
    }, true);
    assert.ok(draft_url && new URL(draft_url).searchParams.get('text')?.split('\n').includes(link));
    for (const channel of ['email', 'whatsapp']) {
      const prepared = gift(channel);
      prepared.delivery.gift_url = gift_url;
      let sent: any;
      await sendNotification(config, async (_input, init) => {
        sent = JSON.parse(String(init?.body));
        return Response.json({ id: 'mail', messages: [{ id: 'chat' }] });
      }, prepared, async () => {});
      if (channel === 'email') {
        assert.ok(sent.text.split('\n').includes(link));
        assert.ok(sent.html.includes('/view-gift#link=' + encodeURIComponent(link)));
      } else {
        assert.equal(sent.template.components[0].parameters[1].text, link);
      }
      assert.equal(prepared.delivery.gift_url, gift_url);
    }
  }
});
