import { expect, test, type Page } from '@playwright/test';
import { setupBackendBoundary } from './helpers/backend-fixtures';
import { sendNotification } from '../supabase/functions/foreverlink-api/notifications';
import type { DeliveryResend } from '../app/lib/backend';

const host='https://wbmymigalgpaictdhxhq.supabase.co';
const id='11111111-1111-4111-8111-111111111111',jobId='22222222-2222-4222-8222-222222222222';
test('manual request email renders the purchaser chat button without overflow',async({page},info)=>{
  let html='';
  await sendNotification({RESEND_API_KEY:'fixture',FL_EMAIL_FROM:'Forever Link <gifts@example.invalid>'},async(_input,init)=>{html=JSON.parse(String(init?.body)).html;return Response.json({id:'fixture-mail'});},
    {idempotency_key:'fixture-manual',delivery:{channel:'email',destination:'mail-admin@foreverlink.online',whatsapp_destination:'+919876543210',order_reference:'100001',purpose:'notification.gift_ready',gift_url:`https://gift.example/v2/#gift=${'a'.repeat(64)}`,message_template:{version:'manual-whatsapp-v1'},recipient_name:'Alex',sender_name:'Sam',gift_title:'Hold Me Close',delivery_revision:1}},async()=>{});
  await page.setContent(html);
  const button=page.getByRole('link',{name:'Open WhatsApp draft',exact:true});
  await expect(button).toBeVisible();await expect(button).toHaveAttribute('href',/^https:\/\/wa.me\/919876543210\?text=/);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
  await page.screenshot({path:`/tmp/fl-manual-email-${info.project.name}.png`,fullPage:true});
});
async function setup(page:Page,admin=false,emailReady?:boolean,manual=false,resend?:DeliveryResend) {
  await setupBackendBoundary(page,{signedIn:true});
  const errors:string[]=[],calls:{action:string;payload:any}[]=[];page.on('pageerror',e=>errors.push(e.message));
  let freeEnabled=false;
  let manuallySent=false;
  let statuses=[{channel:'email',status:'delivered',destination_masked:'r***@example.invalid',job_id:jobId,accepted_at:'2026-11-11T00:00:00Z',delivered_at:'2026-11-11T00:00:01Z'}, {channel:'whatsapp',status:'awaiting_consent',destination_masked:'+91******3210',job_id:jobId,accepted_at:null,delivered_at:null}];
  if(manual)statuses=statuses.map(s=>s.channel==='whatsapp'?{...s,status:'awaiting_manual_delivery'}:s);
  const order=()=>({id,reference:'100001',product_id:'xxx3',product_title:'Hold Me Close',kind:'paid',status:'DELIVERED',fulfilment_status:'delivered',amount_minor:6900,currency:'INR',created_at:'2026-11-11T00:00:00Z',paid_at:'2026-11-11T00:00:00Z',ready_at:'2026-11-11T00:00:00Z',released_at:'2026-11-11T00:00:00Z',delivered_at:'2026-11-11T00:00:01Z',expires_at:'2099-11-11T00:00:00Z',hosting_active:true,artifact_available:true,role:'purchaser_owner',can_manage:true,payment_mode:'live',source:'standard',template_key:'hold-me-close',template_version:2,personalization_locked_at:'2026-11-11T00:00:00Z',delivery:{email:'recipient@example.invalid',whatsapp:'+919876543210'},delivery_status:statuses,...(resend?{delivery_resend:resend}:{})});
  await page.route(`${host}/functions/v1/foreverlink-api`,async route=>{
    if(route.request().method()==='OPTIONS')return route.fallback();
    const cmd=route.request().postDataJSON();calls.push(cmd);
    const json=(data:unknown)=>route.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({data})});
    if(cmd.action==='admin.status')return json({is_admin:admin});
    if(cmd.action==='orders.list')return json({orders:[order()],payments:[],tickets:[]});
    if(cmd.action==='catalog.list')return json({products:[{id:'xxx3',slug:'hold-me-close',title:'Hold Me Close',published:true,kind:'paid',template_key:'hold-me-close',template_version:2,price_minor:6900,currency:'INR'}],capabilities:{payments_enabled:false,artifacts_enabled:true,...(emailReady===undefined?{}:{delivery_channels:{email:emailReady,whatsapp:manual}})}});
    if(cmd.action==='reviews.eligibility')return json({orders:[],reviews:[]});
    if(cmd.action==='delivery.resend'){statuses=statuses.map(s=>s.channel===cmd.payload.channel?{...s,status:'queued',accepted_at:null,delivered_at:null}:s);return json({queued:true});}
    if(cmd.action==='delivery.update') {
      if(!resend)return json({queued:true});
      if(resend.remaining===0)return json({queued:false,reason:'daily_limit',order:order()});
      const serverNow=new Date(resend.server_now).getTime(),cooldown=new Date(serverNow+600_000).toISOString();
      resend={...resend,used:resend.used+1,remaining:resend.remaining-1,cooldown_until:cooldown,available_at:resend.remaining===1?resend.reset_at:cooldown};
      return json({queued:true,order:order()});
    }
    if(cmd.action==='admin.overview')return json({products:[],orders:[order()],tickets:[],support_requests:[],payments:[],jobs:[],settings:{}});
    if(cmd.action==='admin.operations')return json({jobs:[{id:jobId,order_id:id,channel:'whatsapp',kind:'notification.gift_ready',status:manual?'succeeded':'failed',attempts:1,last_error:manual?null:'Recipient opt-in is required.',...(manual?{delivery_mode:'manual_whatsapp',order_reference:'100001',can_mark_sent:!manuallySent,manual_sent_at:manuallySent?'2026-11-13T00:00:00Z':null}:{})}],delivery_attempts:[{id:jobId,job_id:jobId,order_id:id,channel:manual?'email':'whatsapp',purpose:'notification.gift_ready',status:manual?'delivered':'uncertain',created_at:'2026-11-11T00:00:00Z',accepted_at:manual?'2026-11-11T00:00:01Z':null,...(manual?{delivery_mode:'manual_whatsapp',delivered_at:'2026-11-11T00:00:02Z'}:{})}],counters:{failed:manual?0:1},settings:{registered_free_enabled:freeEnabled}});
    if(cmd.action==='admin.delivery.mark_sent'){manuallySent=true;return json({marked_sent:true});}
    if(cmd.action==='admin.settings.update'){freeEnabled=cmd.payload.registered_free_enabled??freeEnabled;return json({settings:{registered_free_enabled:freeEnabled}});}
    if(cmd.action==='admin.delivery.consent'||cmd.action==='admin.delivery.reconcile')return json({recorded:true});
    return route.fallback();
  });
  return {calls,errors,setResend:(value:DeliveryResend)=>{resend=value;},markManualSent:()=>{statuses=statuses.map(s=>s.channel==='whatsapp'?{...s,status:'manually_sent'}:s);}};
}

const resendAllowance=(server_now='2026-11-15T18:20:00Z',used=0):DeliveryResend=>({limit:3,used,remaining:3-used,timezone:'Asia/Kolkata',reset_at:'2026-11-15T18:30:00Z',cooldown_until:null,available_at:used===3?'2026-11-15T18:30:00Z':server_now,server_now});

test('resend response and reload keep the shared allowance and cooldown authoritative',async({page},info)=>{
  await page.clock.install({time:new Date('2026-11-15T18:10:00Z')});
  const x=await setup(page,false,true,false,resendAllowance('2026-11-15T18:10:00Z'));
  await page.goto('/account#orders');await page.getByRole('button',{name:/^View order/}).click();await page.getByRole('button',{name:'View status',exact:true}).click();
  const delivery=page.getByRole('dialog',{name:'Delivery status',exact:true}),button=delivery.getByRole('button',{name:'Resend delivery',exact:true});
  await button.click();
  await expect(delivery).toContainText('2 of 3 resend requests remaining today');await expect(button).toBeDisabled();
  await expect(delivery).toContainText('Asia/Kolkata');await expect(delivery.getByText(/Available again/)).toBeVisible();
  await page.reload();await expect(page.getByRole('region',{name:'Selected order'})).toContainText('100001');await page.getByRole('button',{name:'View status',exact:true}).click();
  await expect(delivery).toContainText('2 of 3 resend requests remaining today');await expect(button).toBeDisabled();
  await button.scrollIntoViewIfNeeded();expect(await delivery.evaluate(element=>element.scrollWidth<=element.clientWidth)).toBe(true);
  await page.screenshot({path:`/tmp/fl-resend-cooldown-${info.project.name}.png`});
  x.setResend({...resendAllowance('2026-11-15T18:20:00Z',1),cooldown_until:'2026-11-15T18:20:00Z',available_at:'2026-11-15T18:20:00Z'});
  await page.clock.fastForward(600_000);await expect(button).toBeEnabled();
  await expect(delivery).toContainText('2 of 3 resend requests remaining today');
  expect(x.calls.filter(c=>c.action==='delivery.update')).toHaveLength(1);expect(x.errors).toEqual([]);
});

test('authoritative daily rejection also blocks contact correction and resets at the calendar boundary',async({page})=>{
  await page.clock.install({time:new Date('2026-11-15T18:29:50Z')});
  const x=await setup(page,false,true,false,resendAllowance('2026-11-15T18:29:50Z'));
  await page.goto('/account#orders');await page.getByRole('button',{name:/^View order/}).click();await page.getByRole('button',{name:'View status',exact:true}).click();
  const delivery=page.getByRole('dialog',{name:'Delivery status',exact:true}),button=delivery.getByRole('button',{name:'Resend delivery',exact:true});
  await delivery.getByLabel('Delivery email',{exact:true}).fill('corrected@example.invalid');
  x.setResend(resendAllowance('2026-11-15T18:29:50Z',3));await button.click();
  await expect(button).toBeDisabled();await expect(delivery).toContainText('Try again tomorrow');
  await expect(delivery).not.toContainText('Delivery queued for the listed contacts.');
  const callsBefore=x.calls.filter(c=>c.action==='orders.list').length;
  x.setResend({...resendAllowance('2026-11-15T18:30:00Z'),reset_at:'2026-11-16T18:30:00Z'});
  await page.clock.fastForward(11_000);
  await expect(button).toBeEnabled();await expect(delivery).toContainText('3 of 3 resend requests remaining today');
  expect(x.calls.filter(c=>c.action==='orders.list').length).toBeGreaterThan(callsBefore);
  expect(x.calls.filter(c=>c.action==='delivery.update')).toHaveLength(1);expect(x.errors).toEqual([]);
});
test('customers see WhatsApp pending and sent statuses without internal delivery wording',async({page})=>{
  const x=await setup(page,false,true,true);await page.goto('/account#orders');await page.getByRole('button',{name:/^View order/}).click();
  await page.getByRole('button',{name:'View status',exact:true}).click();
  const delivery=page.getByRole('dialog',{name:'Delivery status',exact:true});
  const whatsapp=delivery.getByRole('listitem').filter({hasText:'WhatsApp'});
  await expect(whatsapp.getByText('Awaiting delivery',{exact:true})).toBeVisible();
  await expect(delivery).not.toContainText(/manual|operator/i);
  await expect(delivery).not.toContainText('opt-in');
  x.markManualSent();await page.reload();await expect(page.getByRole('region',{name:'Selected order'})).toContainText('100001');await page.getByRole('button',{name:'View status',exact:true}).click();
  await expect(whatsapp.getByText('Sent',{exact:true})).toBeVisible();
  await expect(delivery).not.toContainText(/manual|operator|marked sent/i);
  await expect(delivery).not.toContainText('All selected channels delivered');
  await expect(delivery).not.toContainText('Status unavailable');expect(x.errors).toEqual([]);
});

test('admin marks a manual WhatsApp request sent with one explicit action',async({page},info)=>{
  const x=await setup(page,true,true,true);await page.goto('/admin#operations');
  await expect(page.getByText('Manual WhatsApp request email',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Record WhatsApp opt-in',exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Mark as sent',exact:true}).click();
  await expect(page.getByRole('status')).toContainText('WhatsApp marked as sent manually');
  await expect(page.getByRole('button',{name:'Mark as sent',exact:true})).toHaveCount(0);
  expect(x.calls.filter(c=>c.action==='admin.delivery.mark_sent')).toHaveLength(1);
  expect(x.calls.find(c=>c.action==='admin.delivery.mark_sent')?.payload).toEqual({job_id:jobId});
  await page.screenshot({path:`/tmp/fl-manual-whatsapp-${info.project.name}.png`,fullPage:true});
  expect(x.errors).toEqual([]);
});

test('Admin task rechecks the contact before opening a draft and records a separate confirmation', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const fixture = await setup(page, true, true, true);
  const intents: string[] = [];
  let stale = false;
  let sent = false;
  const draft = 'https://wa.me/919876543210?text=synthetic';
  await context.route('https://wa.me/**', route => route.fulfill({ body: 'Synthetic WhatsApp landing' }));
  await page.route(`${host}/functions/v1/foreverlink-api`, async route => {
    if (route.request().method() !== 'POST') return route.fallback();
    const command = route.request().postDataJSON();
    if (command.action === 'admin.delivery.mark_sent') sent = true;
    if (command.action !== 'admin.delivery.whatsapp_task') return route.fallback();
    expect(command.payload.job_id).toEqual(jobId);
    intents.push(command.payload.intent);
    const headers = { 'access-control-allow-origin': '*' };
    if (command.payload.intent === 'open') {
      return stale
        ? route.fulfill({ status: 409, headers, json: { error: { message: 'This WhatsApp request is no longer current.' } } })
        : route.fulfill({ headers, json: { data: { draft_url: draft } } });
    }
    return route.fulfill({ headers, json: { data: {
      order_reference: '100001', gift_title: 'Melody Secret', purchaser_first_name: 'Kabir',
      whatsapp_destination: '+919876543210', delivery_revision: 3, status: sent ? 'sent' : 'ready',
      manual_sent_at: sent ? '2026-11-24T10:00:00Z' : null, qr_caption: '*Your personalized QR card.*',
    } } });
  });
  await page.goto(`/admin?deliveryJob=${jobId}#operations`);
  const task = page.getByRole('region', { name: 'WhatsApp delivery' });
  await expect(task).toContainText('Kabir');
  await expect(task).toContainText('+919876543210');
  await expect(task).toContainText('Contact revision');
  await expect(task.getByRole('button', { name: 'Download QR card' })).toHaveCount(0);
  await expect(task.getByRole('button', { name: 'Copy QR caption' })).toHaveCount(0);
  await expect(task.getByRole('button', { name: 'Mark as sent' })).toHaveCount(0);
  expect([...new Set(intents)]).toEqual(['review']);

  stale = true;
  await task.getByRole('button', { name: 'Open WhatsApp draft' }).click();
  await expect(task.getByRole('alert')).toContainText('no longer current');
  await expect.poll(() => context.pages().length).toBe(1);
  expect(fixture.calls.some(call => call.action === 'admin.delivery.mark_sent')).toBe(false);

  stale = false;
  await task.getByRole('button', { name: 'Refresh task' }).click();
  const popup = page.waitForEvent('popup');
  await task.getByRole('button', { name: 'Open WhatsApp draft' }).click();
  const landing = await popup;
  await expect(landing).toHaveURL(draft);
  await landing.close();
  await task.getByRole('button', { name: 'Confirm link sent' }).click();
  await task.getByRole('button', { name: 'Copy QR caption' }).click();
  await expect(task.getByRole('status')).toHaveText('Caption copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('*Your personalized QR card.*');
  await expect(task.getByRole('button', { name: 'Mark as sent' })).toBeDisabled();
  await task.getByRole('checkbox').check();
  expect(fixture.calls.some(call => call.action === 'admin.delivery.mark_sent')).toBe(false);
  await task.getByRole('button', { name: 'Mark as sent', exact: true }).click();
  await expect(task).toContainText('Sent manually');
  expect(fixture.calls.filter(call => call.action === 'admin.delivery.mark_sent')).toHaveLength(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  expect(fixture.errors).toEqual([]);
});

test('link-only delivery rejects a changed number and supports manual copy when clipboard access is denied', async ({ page, context }) => {
  const fixture = await setup(page, true, true, true);
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  const text = 'Hi Dev,\n\nhttps://gift.example.invalid/#gift=AbCd1234\n\n*Forever Link.*';
  let mismatch = true, sent = false;
  await page.route(`${host}/functions/v1/foreverlink-api`, async route => {
    if (route.request().method() !== 'POST') return route.fallback();
    const { action, payload } = route.request().postDataJSON();
    if (action === 'admin.delivery.mark_sent') sent = true;
    if (action !== 'admin.delivery.whatsapp_task') return route.fallback();
    const data = payload.intent === 'open'
      ? { draft_url: `https://wa.me/${mismatch ? '919876543211' : '919876543210'}?text=${encodeURIComponent(text)}` }
      : { order_reference: '100002', gift_title: 'Hold Me Close', purchaser_first_name: 'Dev', message: 'Hi Dev,',
        whatsapp_destination: '+919876543210', delivery_revision: 1, status: sent ? 'sent' : 'ready', manual_sent_at: null };
    return route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { data } });
  });
  await page.goto(`/admin?deliveryJob=${jobId}#whatsapp`);
  const task = page.getByRole('region', { name: 'WhatsApp delivery' });
  const copy = task.getByRole('button', { name: 'Copy message' });
  await expect(task.getByRole('listitem')).toHaveCount(2);
  await copy.click();
  await expect(task.getByRole('alert')).toContainText('could not be verified');
  await expect(task.getByRole('textbox')).toHaveCount(0);
  mismatch = false;
  await task.getByRole('button', { name: 'Refresh task' }).click();
  await copy.press('Enter');
  await expect(task.getByRole('textbox', { name: 'Text to copy' })).toHaveValue(text);
  await expect(task.getByRole('alert')).toContainText('Clipboard unavailable');
  expect(context.pages()).toHaveLength(1);
  await task.getByRole('button', { name: 'Continue' }).click();
  await expect(task.getByRole('textbox')).toHaveCount(0);
  await expect(task).not.toContainText('Message copied');
  await expect(task.getByRole('button', { name: 'Mark as sent' })).toBeDisabled();
  expect(sent).toBe(false);
  await task.getByRole('checkbox').press('Space');
  await task.getByRole('button', { name: 'Mark as sent' }).press('Enter');
  await expect(task).toContainText('Sent manually');
  expect(fixture.calls.some(call => call.action === 'admin.delivery.link_sent')).toBe(false);
  expect(fixture.errors).toEqual([]);
});

test('customer sees mixed channel outcomes and resends to existing contacts',async({page},info)=>{
  const x=await setup(page);await page.goto('/account#orders');
  await page.getByRole('button',{name:/^View order/}).click();
  await page.getByRole('button',{name:'View status',exact:true}).click();
  const delivery=page.getByRole('dialog',{name:'Delivery status',exact:true});
  await expect(delivery.getByText('Delivering',{exact:true})).toBeVisible();
  await expect(delivery).toContainText('Email');await expect(delivery).toContainText('Delivered');
  const channels = delivery.getByRole('list', { name: 'Delivery channels' });
  await expect(channels).toContainText('r***@example.invalid');
  await expect(channels).toContainText('+91******3210');
  await expect(delivery).toContainText('Recipient opt-in needed');
  await expect(delivery).not.toContainText('Message delivery and opening the gift are separate events.');
  await expect(delivery).not.toContainText('To open your gift, use the link in your delivered email or WhatsApp message.');
  await expect(delivery).not.toContainText('All selected channels delivered');
  await delivery.getByRole('button',{name:'Resend delivery',exact:true}).click();
  await expect(delivery).toContainText('Delivery queued for the listed contacts.');
  expect(x.calls.find(c=>c.action==='delivery.update')?.payload).toMatchObject({order_id:id,delivery:{email:'recipient@example.invalid',whatsapp:'+919876543210'}});
  await page.screenshot({path:`/tmp/fl-gift-delivery-${info.project.name}.png`,fullPage:true});
  expect(x.errors).toEqual([]);
});
test('contact correction accepts a recipient contact and communicates an explicit new send',async({page})=>{
  const x=await setup(page);await page.goto('/account#orders');await page.getByRole('button',{name:/^View order/}).click();
  await page.getByRole('button',{name:'View status',exact:true}).click();
  const delivery=page.getByRole('dialog',{name:'Delivery status',exact:true});
  await delivery.getByLabel('Delivery email',{exact:true}).fill('another-recipient@example.invalid');
  const whatsapp=delivery.getByLabel('Delivery WhatsApp number',{exact:true});
  await expect(whatsapp).toHaveValue('9876543210');
  await whatsapp.fill('98765 40123');
  await delivery.getByRole('button',{name:'Resend delivery',exact:true}).click();
  await expect(delivery).toContainText('Delivery queued for the listed contacts.');
  expect(x.calls.find(c=>c.action==='delivery.update')?.payload.delivery).toEqual({email:'another-recipient@example.invalid',whatsapp:'+919876540123'});
  expect(x.errors).toEqual([]);
});
test('admin records verified opt-in evidence and reconciles an ambiguous provider submission',async({page})=>{
  const x=await setup(page,true);await page.goto('/admin#operations');
  await page.getByRole('button',{name:'Record WhatsApp opt-in',exact:true}).click();
  await page.getByLabel('Opt-in evidence reference',{exact:true}).fill('Recipient request recorded in support ticket 42');
  await page.getByRole('button',{name:'Save verified opt-in',exact:true}).click();
  await expect(page.getByRole('status')).toContainText('Recipient opt-in recorded');
  await page.getByRole('button',{name:'Reconcile provider outcome',exact:true}).click();
  await page.getByLabel('Verified provider outcome',{exact:true}).selectOption('not_sent');
  await page.getByLabel('Reconciliation evidence reference',{exact:true}).fill('Provider confirmed no accepted message in support case 51');
  await page.getByRole('button',{name:'Save reconciliation',exact:true}).click();
  await expect(page.getByRole('status')).toContainText('Provider outcome recorded');
  expect(x.calls.find(c=>c.action==='admin.delivery.consent')?.payload).toMatchObject({order_id:id});
  expect(x.calls.find(c=>c.action==='admin.delivery.reconcile')?.payload).toMatchObject({job_id:jobId,outcome:'not_sent'});
  expect(x.errors).toEqual([]);
});

test('email-first contact editing offers only the active channel',async({page})=>{
  const x=await setup(page,false,true);await page.goto('/account#orders');
  await page.getByRole('button',{name:/^View order/}).click();
  await page.getByRole('button',{name:'View status',exact:true}).click();
  const delivery=page.getByRole('dialog',{name:'Delivery status',exact:true});
  await expect(delivery.getByLabel('Delivery email',{exact:true})).toBeVisible();
  await expect(delivery.getByLabel('Delivery WhatsApp number',{exact:true})).toHaveCount(0);
  expect(x.errors).toEqual([]);
});
test('admin can open free claims once email is ready',async({page})=>{
  const x=await setup(page,true,true);await page.goto('/admin#operations');
  await page.getByLabel('Allow registered free gifts',{exact:true}).check();
  await page.getByRole('button',{name:'Save admission setting',exact:true}).click();
  await expect(page.getByRole('status')).toContainText('Admission setting saved');
  expect(x.calls.find(c=>c.action==='admin.settings.update')?.payload.registered_free_enabled).toBe(true);
  await expect(page.getByLabel('Allow registered free gifts',{exact:true})).toBeChecked();
  expect(x.errors).toEqual([]);
});
test('admin cannot open free claims while email setup is paused',async({page})=>{
  await setup(page,true,false);await page.goto('/admin#operations');
  await expect(page.getByLabel('Allow registered free gifts',{exact:true})).toBeDisabled();
});
test('closed free admission explains availability before draft creation',async({page})=>{
  const x=await setup(page,false,true);
  await page.route(`${host}/functions/v1/foreverlink-api`,async route=>{
    if(route.request().method()==='OPTIONS'||route.request().postDataJSON().action!=='catalog.list')return route.fallback();
    return route.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({data:{products:[{id:'xxx3',slug:'hold-me-close',title:'Hold Me Close',published:true,kind:'free',template_key:'hold-me-close',template_version:2,price_minor:0,currency:'INR'}],capabilities:{payments_enabled:false,artifacts_enabled:true,free_claims_enabled:false,delivery_channels:{email:true,whatsapp:false}}}})});
  });
  await page.goto('/gifts/hold-me-close');
  await page.getByRole('link',{name:'Personalise this gift',exact:true}).click();
  await expect(page).toHaveURL(/\/personalise\/hold-me-close$/);
  await expect(page.getByText('Free gifts are temporarily unavailable. Your draft can still be saved.',{exact:true})).toBeVisible();
  expect(x.calls.some(c=>c.action==='orders.draft')).toBe(false);expect(x.errors).toEqual([]);
});

test('Our evening operators explicitly download the current QR without marking the task sent', async ({ page }) => {
  const fixture = await setup(page, true, true, true);
  const { renderGiftQr } = await import('../supabase/functions/foreverlink-api/gift-qr/render');
  const { readFile } = await import('node:fs/promises');
  const blank = new URL('../../Digital-Artifacts/Dynamic-Hydrated-Artifacts/Our evening/delivery/qr-e06c7c44098e8600.bin', import.meta.url);
  const card = await renderGiftQr('evening', 'https://gift.example.invalid/v2/#gift=abcdef', async () => new Response(await readFile(blank)));
  const otherCard = await renderGiftQr('evening', 'https://gift.example.invalid/v2/#gift=ghijkl', async () => new Response(await readFile(blank)));
  let downloads = 0;
  await page.route(`${host}/functions/v1/foreverlink-api`, async route => {
    if (route.request().method() !== 'POST') return route.fallback();
    const { action, payload } = route.request().postDataJSON();
    if (action !== 'admin.delivery.whatsapp_task') return route.fallback();
    const headers = { 'access-control-allow-origin': '*' };
    expect([jobId, id]).toContain(payload.job_id);
    if (payload.intent === 'qr') {
      if (payload.job_id === id) return route.fulfill({ headers, json: { data: otherCard } });
      if (++downloads > 1) return route.fulfill({ status: 409, headers, json: { error: { message: 'This request is no longer current.' } } });
      return route.fulfill({ headers, json: { data: card } });
    }
    expect(payload.intent).toBe('review');
    return route.fulfill({ headers, json: { data: {
      order_reference: payload.job_id === id ? '100002' : '100001', gift_title: 'Our evening', purchaser_first_name: 'Dev',
      whatsapp_destination: '+919876543210', delivery_revision: 1, status: 'ready', manual_sent_at: null,
      qr_caption: '*Your personalized QR card.*', can_download_qr: true, link_sent_at: '2026-11-24T10:00:00Z',
    } } });
  });
  await page.goto(`/admin?deliveryJob=${jobId}#operations`);
  const task = page.getByRole('region', { name: 'WhatsApp delivery' });
  const button = task.getByRole('button', { name: 'Download QR card' });
  await expect(button).toBeVisible();
  expect(downloads).toBe(0);
  const event = page.waitForEvent('download');
  await button.click();
  const file = await event;
  expect(file.suggestedFilename()).toBe('100001-' + card.filename);
  const chunks: Buffer[] = [];
  for await (const chunk of await file.createReadStream()) chunks.push(chunk);
  expect(Buffer.concat(chunks).equals(Buffer.from(card.content, 'base64'))).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  await task.getByRole('button', { name: 'Back to QR card' }).click();
  await button.click();
  await expect(task.getByRole('alert')).toContainText('no longer current');
  await expect(button).toHaveCount(0);
  await page.goto(`/admin?deliveryJob=${id}#whatsapp`);
  const otherDownload = page.waitForEvent('download');
  await button.click();
  const otherFile = await otherDownload;
  expect(otherFile.suggestedFilename()).toBe('100002-' + card.filename);
  const otherBytes = await readFile(await otherFile.path());
  expect(otherBytes.equals(Buffer.from(otherCard.content, 'base64'))).toBe(true);
  expect(otherBytes.equals(Buffer.concat(chunks))).toBe(false);
  expect(fixture.calls.some(call => call.action === 'admin.delivery.mark_sent')).toBe(false);
  expect(fixture.errors).toEqual([]);
});

test('WhatsApp queue supports alert failure, editable draft, QR-only resume and manual history', async ({ page, context }, info) => {
  const fixture = await setup(page, true, true, true);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const { renderWhatsAppDraft } = await import('../supabase/functions/foreverlink-api/whatsapp-message');
  const { renderGiftQr } = await import('../supabase/functions/foreverlink-api/gift-qr/render');
  const message = 'Hi Rahul, enjoy your surprise! + 50% 🎁';
  const giftUrl = 'https://gift.example.invalid/v2/#gift=abcdef';
  const draft = renderWhatsAppDraft({ purchaserFirstName: 'Rahul', title: 'Constellation Love', giftUrl, destination: '+919876543210', hasQrCard: true, message });
  const card = await renderGiftQr('cosmic', giftUrl);
  let partial = false, sent = false, unavailable = false;
  const now = '2026-12-19T10:00:00Z';
  const first = { id: jobId, order_reference: '100245', gift_title: 'Constellation Love', purchaser_first_name: 'Rahul', ready_at: '2026-12-19T09:48:00Z' };
  await context.route('https://wa.me/**', route => route.fulfill({ body: 'Simulated WhatsApp' }));
  await page.route(`${host}/functions/v1/foreverlink-api`, async route => {
    if (route.request().method() !== 'POST') return route.fallback();
    const { action, payload } = route.request().postDataJSON();
    const headers = { 'access-control-allow-origin': '*' };
    const respond = (data: unknown) => route.fulfill({ headers, json: { data } });
    if (action === 'admin.delivery.whatsapp_queue') {
      if (unavailable) return route.fulfill({ status: 503, headers, json: { error: { message: 'Queue unavailable' } } });
      const pending = [
        ...sent ? [] : [{ ...first, link_sent_at: partial ? now : null, alert_failed: true }],
        { ...first, id, gift_title: 'Melody Secret', order_reference: '100246', purchaser_first_name: 'Priya', ready_at: '2026-12-19T09:52:00Z' },
        { ...first, id: '33333333-3333-4333-8333-333333333333', gift_title: 'Our evening', order_reference: '100247', ready_at: '2026-12-19T09:58:00Z' },
      ];
      return respond({ server_now: now, paid_today: 7, sent_today: sent ? 4 : 3, pending, pending_count: pending.length, sent: sent ? [{ ...first, manual_sent_at: now }] : [] });
    }
    if (action === 'admin.delivery.link_sent') { partial = true; return respond({ link_sent: true }); }
    if (action === 'admin.delivery.mark_sent') { sent = true; return route.fallback(); }
    if (action !== 'admin.delivery.whatsapp_task') return route.fallback();
    if (payload.job_id === id) return respond({ ...first, id, gift_title: 'Melody Secret', order_reference: '100246',
      whatsapp_destination: '+919876543211', purchaser_first_name: 'Priya', message: 'Hi Priya', status: 'ready', delivery_revision: 1 });
    expect(payload.job_id).toBe(jobId);
    if (payload.intent === 'qr') {
      expect(partial).toBe(true);
      return respond(card);
    }
    if (payload.intent === 'open') {
      expect(payload.message).toBe(message);
      return respond({ draft_url: draft });
    }
    return respond({ ...first, status: sent ? 'sent' : 'ready', whatsapp_destination: '+919876543210', delivery_revision: 1,
      message: '*Your gift is ready.*\n\nHi Rahul,\n\nYour personalized digital gift, *Constellation Love*, is ready for its special moment.',
      qr_caption: '*Your personalized QR card.*\n\nShare it digitally, print it, or include it with a handwritten letter.\n\nThe surprise is yours to plan.',
      can_download_qr: true, link_sent_at: partial ? now : null, manual_sent_at: sent ? now : null });
  });
  const capture = async (label: string) => {
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.screenshot({ path: `/tmp/fl-wa-${label}-${info.project.name}.png`, fullPage: label === 'queue', scale: 'css', animations: 'disabled' });
  };
  await page.goto('/admin');
  await page.getByRole('link', { name: /WhatsApp Delivery/ }).click();
  await expect(page.getByRole('button', { name: 'Pending (3)' })).toBeVisible();
  await expect(page.getByText('12 min')).toBeVisible();
  await capture('queue');
  unavailable = true;
  await page.getByRole('button', { name: 'Refresh', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Queue unavailable');
  unavailable = false;
  await page.getByRole('button', { name: 'Refresh', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByRole('button', { name: /Needs attention/ }).click();
  await expect(page.getByText('Melody Secret')).toHaveCount(0);
  await page.getByRole('link', { name: 'Deliver order 100245' }).click();
  const task = page.getByRole('region', { name: 'WhatsApp delivery' });
  const button = (name: string) => task.getByRole('button', { name, exact: true });
  await expect(task).toContainText('Hi Rahul');
  await expect(button('Download QR card')).toHaveCount(0);
  await capture('task');
  await expect(button('Copy message')).toBeInViewport({ ratio: 0.99 });
  await expect(button('Open WhatsApp draft')).toBeInViewport({ ratio: 0.99 });
  if (info.project.use.isMobile) {
    for (const width of [320, 900, 901, 390]) {
      await page.setViewportSize({ width, height: width === 320 ? 700 : 844 });
      if (width === 320) {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.reload();
        await expect(button('Copy message')).toBeInViewport({ ratio: 0.99 });
        await page.screenshot({ path: '/tmp/fl-wa-narrow.png', scale: 'css' });
      }
      await capture('task-' + width);
    }
  }
  await button('Edit').click();
  const editor = task.getByRole('textbox', { name: 'WhatsApp message' });
  await expect(editor).toHaveValue(/Hi Rahul/);
  expect(await editor.evaluate(el => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
  await editor.fill('https://example.invalid');
  await expect(button('Open WhatsApp draft')).toBeDisabled();
  await expect(button('Copy message')).toBeDisabled();
  await editor.fill(message);
  await button('Done').click();
  await button('Copy message').click();
  await expect(task.getByRole('status')).toHaveText('Message copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(new URL(draft).searchParams.get('text'));
  expect(context.pages()).toHaveLength(1);
  expect(sent || partial).toBe(false);
  await button('Back to draft').click();
  await expect(task).toContainText(message);
  const popup = page.waitForEvent('popup');
  await button('Open WhatsApp draft').click();
  const tab = await popup;
  await expect(tab).toHaveURL(draft);
  await tab.close();
  expect(sent || partial).toBe(false);
  await capture('link');
  await button('Confirm link sent').click();
  await expect(task.getByText('Link sent · QR pending')).toBeVisible();
  await page.reload();
  await expect(button('Download QR card')).toBeVisible();
  await expect(button('Open WhatsApp draft')).toHaveCount(0);
  await expect(button('Copy message')).toHaveCount(0);
  await expect(button('Mark as sent')).toHaveCount(0);
  await capture('qr');
  await button('Preview').click();
  await expect(task.getByRole('img', { name: 'Current gift QR card' })).toBeVisible();
  await capture('preview');
  await expect(button('Download QR card')).toBeInViewport({ ratio: 0.99 });
  const download = page.waitForEvent('download');
  await button('Download QR card').click();
  expect((await download).suggestedFilename()).toBe('100245-' + card.filename);
  await expect(button('Copy QR caption')).toBeVisible();
  await capture('caption');
  await button('Copy QR caption').click();
  await expect(task.getByRole('status')).toHaveText('Caption copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('The surprise is yours to plan.');
  await expect(button('Mark as sent')).toBeDisabled();
  await task.getByRole('checkbox').check();
  await button('Back to caption').click();
  await button('Copy QR caption').click();
  await expect(button('Mark as sent')).toBeDisabled();
  await task.getByRole('checkbox').check();
  await capture('confirm');
  expect(sent).toBe(false);
  await button('Mark as sent').click();
  await expect(task.getByText('Sent manually', { exact: true })).toBeVisible();
  const next = task.getByRole('link', { name: 'Next delivery' });
  await expect(next).toBeVisible();
  await capture('sent');
  await next.click();
  await expect(task).toContainText('Hi Priya');
  await expect(task).not.toContainText('Rahul');
  await expect(button('Copy message')).toBeEnabled();
  await page.getByRole('link', { name: /All deliveries/ }).click();
  await expect(page.getByRole('button', { name: 'Pending (2)' })).toBeVisible();
  await page.getByRole('button', { name: 'Sent', exact: true }).click();
  await expect(page.getByText('Order #100245')).toBeVisible();
  expect(fixture.errors).toEqual([]);
});

test('daily WhatsApp notification opens the protected order and contains no delivery materials', async ({ page }, info) => {
  let html = '';
  await sendNotification({ RESEND_API_KEY: 'fixture', FL_EMAIL_FROM: 'gifts@example.invalid', FL_PUBLIC_SITE_URL: 'https://shop.example' },
    async (_input, init) => {
      html = JSON.parse(String(init?.body)).html;
      return Response.json({ id: 'fixture' });
    }, { idempotency_key: 'synthetic', delivery: {
      job_id: jobId, purpose: 'notification.gift_ready', channel: 'email', destination: 'mail-admin@foreverlink.online',
      order_day: '2026-12-19', day_number: 7, ready_at: '2026-12-19T05:12:00Z', order_reference: '100245',
      gift_title: 'Constellation Love', message_template: { version: 'manual-whatsapp-v3' },
    } }, async () => {});
  await page.route('https://foreverlink.online/**', route => route.abort());
  await page.setContent(html);
  await expect(page.getByRole('heading', { name: '7th order of the day' })).toBeVisible();
  await expect(page.getByRole('link')).toHaveAttribute('href', `https://shop.example/admin?deliveryJob=${jobId}#whatsapp`);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
