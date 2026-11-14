import { expect, test, type Page } from '@playwright/test';
import { setupBackendBoundary } from './helpers/backend-fixtures';
import { sendNotification } from '../supabase/functions/foreverlink-api/notifications';

const host='https://wbmymigalgpaictdhxhq.supabase.co';
const id='11111111-1111-4111-8111-111111111111',jobId='22222222-2222-4222-8222-222222222222';
test('manual request email renders its recipient chat button without overflow',async({page},info)=>{
  let html='';
  await sendNotification({RESEND_API_KEY:'fixture',FL_EMAIL_FROM:'Forever Link <gifts@example.invalid>'},async(_input,init)=>{html=JSON.parse(String(init?.body)).html;return Response.json({id:'fixture-mail'});},
    {idempotency_key:'fixture-manual',delivery:{channel:'email',destination:'rudr137p@gmail.com',whatsapp_destination:'+919876543210',order_reference:'100001',purpose:'notification.gift_ready',gift_url:`https://gift.example/v2/#gift=${'a'.repeat(64)}`,message_template:{version:'manual-whatsapp-v1'},recipient_name:'Alex',sender_name:'Sam',gift_title:'Hold Me Close',delivery_revision:1}},async()=>{});
  await page.setContent(html);
  const button=page.getByRole('link',{name:'Open WhatsApp to deliver',exact:true});
  await expect(button).toBeVisible();await expect(button).toHaveAttribute('href',/^https:\/\/wa.me\/919876543210\?text=/);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
  await page.screenshot({path:`/tmp/fl-manual-email-${info.project.name}.png`,fullPage:true});
});
async function setup(page:Page,admin=false,emailReady?:boolean,manual=false) {
  await setupBackendBoundary(page,{signedIn:true});
  const errors:string[]=[],calls:{action:string;payload:any}[]=[];page.on('pageerror',e=>errors.push(e.message));
  let freeEnabled=false;
  let manuallySent=false;
  let statuses=[{channel:'email',status:'delivered',destination_masked:'r***@example.invalid',job_id:jobId,accepted_at:'2026-11-11T00:00:00Z',delivered_at:'2026-11-11T00:00:01Z'}, {channel:'whatsapp',status:'awaiting_consent',destination_masked:'+91******3210',job_id:jobId,accepted_at:null,delivered_at:null}];
  if(manual)statuses=statuses.map(s=>s.channel==='whatsapp'?{...s,status:'awaiting_manual_delivery'}:s);
  const order=()=>({id,reference:'100001',product_id:'xxx3',product_title:'Hold Me Close',kind:'paid',status:'DELIVERED',fulfilment_status:'delivered',amount_minor:6900,currency:'INR',created_at:'2026-11-11T00:00:00Z',paid_at:'2026-11-11T00:00:00Z',ready_at:'2026-11-11T00:00:00Z',released_at:'2026-11-11T00:00:00Z',delivered_at:'2026-11-11T00:00:01Z',expires_at:'2099-11-11T00:00:00Z',hosting_active:true,artifact_available:true,role:'purchaser_owner',can_manage:true,payment_mode:'live',source:'standard',template_key:'hold-me-close',template_version:2,personalization_locked_at:'2026-11-11T00:00:00Z',delivery:{email:'recipient@example.invalid',whatsapp:'+919876543210'},delivery_status:statuses});
  await page.route(`${host}/functions/v1/foreverlink-api`,async route=>{
    if(route.request().method()==='OPTIONS')return route.fallback();
    const cmd=route.request().postDataJSON();calls.push(cmd);
    const json=(data:unknown)=>route.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({data})});
    if(cmd.action==='admin.status')return json({is_admin:admin});
    if(cmd.action==='orders.list')return json({orders:[order()],payments:[],tickets:[]});
    if(cmd.action==='catalog.list')return json({products:[{id:'xxx3',slug:'hold-me-close',title:'Hold Me Close',published:true,kind:'paid',template_key:'hold-me-close',template_version:2,price_minor:6900,currency:'INR'}],capabilities:{payments_enabled:false,artifacts_enabled:true,...(emailReady===undefined?{}:{delivery_channels:{email:emailReady,whatsapp:manual}})}});
    if(cmd.action==='reviews.eligibility')return json({orders:[],reviews:[]});
    if(cmd.action==='delivery.resend'){statuses=statuses.map(s=>s.channel===cmd.payload.channel?{...s,status:'queued',accepted_at:null,delivered_at:null}:s);return json({queued:true});}
    if(cmd.action==='delivery.update')return json({queued:true});
    if(cmd.action==='admin.overview')return json({products:[],orders:[order()],tickets:[],support_requests:[],payments:[],jobs:[],settings:{}});
    if(cmd.action==='admin.operations')return json({jobs:[{id:jobId,order_id:id,channel:'whatsapp',kind:'notification.gift_ready',status:manual?'succeeded':'failed',attempts:1,last_error:manual?null:'Recipient opt-in is required.',...(manual?{delivery_mode:'manual_whatsapp',order_reference:'100001',can_mark_sent:!manuallySent,manual_sent_at:manuallySent?'2026-11-13T00:00:00Z':null}:{})}],delivery_attempts:[{id:jobId,job_id:jobId,order_id:id,channel:manual?'email':'whatsapp',purpose:'notification.gift_ready',status:manual?'delivered':'uncertain',created_at:'2026-11-11T00:00:00Z',accepted_at:manual?'2026-11-11T00:00:01Z':null,...(manual?{delivery_mode:'manual_whatsapp',delivered_at:'2026-11-11T00:00:02Z'}:{})}],counters:{failed:manual?0:1},settings:{registered_free_enabled:freeEnabled}});
    if(cmd.action==='admin.delivery.mark_sent'){manuallySent=true;return json({marked_sent:true});}
    if(cmd.action==='admin.settings.update'){freeEnabled=cmd.payload.registered_free_enabled??freeEnabled;return json({settings:{registered_free_enabled:freeEnabled}});}
    if(cmd.action==='admin.delivery.consent'||cmd.action==='admin.delivery.reconcile')return json({recorded:true});
    return route.fallback();
  });
  return {calls,errors,markManualSent:()=>{statuses=statuses.map(s=>s.channel==='whatsapp'?{...s,status:'manually_sent'}:s);}};
}
test('manual WhatsApp remains pending until sent and never claims a provider delivery receipt',async({page})=>{
  const x=await setup(page,false,true,true);await page.goto('/account#orders');await page.getByRole('button',{name:/^View order/}).click();
  const delivery=page.getByRole('region',{name:'Gift delivery'});
  await expect(delivery).toContainText('Awaiting manual WhatsApp delivery');
  await expect(delivery.getByRole('button',{name:'Resend WhatsApp',exact:true})).toBeDisabled();
  await delivery.getByText('Change delivery contacts',{exact:true}).click();
  await expect(delivery).toContainText('Our team sends WhatsApp gifts manually');
  await expect(delivery).not.toContainText('opt-in');
  x.markManualSent();await page.reload();await page.getByRole('button',{name:/^View order/}).click();
  await expect(delivery).toContainText('Sent manually');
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
test('customer sees mixed channel outcomes and explicitly resends the selected channel',async({page},info)=>{
  const x=await setup(page);await page.goto('/account#orders');
  await page.getByRole('button',{name:/^View order/}).click();
  const delivery=page.getByRole('region',{name:'Gift delivery'});
  await expect(page.getByText('Gift ready; delivery pending',{exact:true})).toBeVisible();
  await expect(delivery).toContainText('Email');await expect(delivery).toContainText('Delivered');
  await expect(delivery).toContainText('Recipient opt-in needed');
  await expect(delivery).not.toContainText('All selected channels delivered');
  await delivery.getByRole('button',{name:'Resend email',exact:true}).click();
  await expect(delivery).toContainText('Email delivery queued');
  expect(x.calls.find(c=>c.action==='delivery.resend')?.payload).toMatchObject({order_id:id,channel:'email'});
  await page.screenshot({path:`/tmp/fl-gift-delivery-${info.project.name}.png`,fullPage:true});
  expect(x.errors).toEqual([]);
});
test('contact correction accepts a recipient contact and communicates an explicit new send',async({page})=>{
  const x=await setup(page);await page.goto('/account#orders');await page.getByRole('button',{name:/^View order/}).click();
  const delivery=page.getByRole('region',{name:'Gift delivery'});
  await delivery.getByText('Change delivery contacts',{exact:true}).click();
  await delivery.getByLabel('Delivery email',{exact:true}).fill('another-recipient@example.invalid');
  await delivery.getByRole('button',{name:'Update contacts and send',exact:true}).click();
  await expect(delivery).toContainText('Delivery contacts updated');
  expect(x.calls.find(c=>c.action==='delivery.update')?.payload.delivery.email).toBe('another-recipient@example.invalid');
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
  const delivery=page.getByRole('region',{name:'Gift delivery'});
  await delivery.getByText('Change delivery contacts',{exact:true}).click();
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
  await page.getByRole('button',{name:'Personalize this gift',exact:true}).click();
  await expect(page.getByRole('dialog')).toContainText('Free gifts are temporarily unavailable');
  await expect(page.getByRole('button',{name:'Start my personalization',exact:true})).toBeDisabled();
  expect(x.calls.some(c=>c.action==='orders.draft')).toBe(false);expect(x.errors).toEqual([]);
});
