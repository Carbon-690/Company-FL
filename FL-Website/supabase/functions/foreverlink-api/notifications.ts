import type { Payload } from './validation.ts';
type Env=Record<string,string|undefined>;
export type MessageTemplate={version:'gift-link-v1'|'manual-whatsapp-v1'|'account-v1';whatsapp_name?:string;whatsapp_language?:string};
const manualInbox='rudr137p@gmail.com';

/** Credentials alone never opt a channel into real outbound dispatch. */
export function notificationChannels(env:Env):('email'|'whatsapp')[] {
  const channels:('email'|'whatsapp')[]=[];
  if(env.FL_EMAIL_DELIVERY_ENABLED==='true'&&env.RESEND_API_KEY&&env.FL_EMAIL_FROM&&env.RESEND_WEBHOOK_SECRET)channels.push('email');
  if(channels.includes('email')&&env.FL_WHATSAPP_MANUAL_DELIVERY_ENABLED==='true')channels.push('whatsapp');
  return channels;
}

/** A candidate only: jobs.prepare must persist/return the authoritative binding. */
export function notificationTemplate(env:Env,purpose:string,channel?:unknown):MessageTemplate {
  if(purpose!=='notification.gift_ready')return {version:'account-v1'};
  if(channel==='whatsapp')return {version:'manual-whatsapp-v1'};
  if(channel==='email')return {version:'gift-link-v1'};
  return {version:'gift-link-v1',
    ...(env.WHATSAPP_GIFT_TEMPLATE_NAME?{whatsapp_name:env.WHATSAPP_GIFT_TEMPLATE_NAME}:{}),
    ...(env.WHATSAPP_GIFT_TEMPLATE_LANGUAGE?{whatsapp_language:env.WHATSAPP_GIFT_TEMPLATE_LANGUAGE}:{})};
}

export class NotificationError extends Error {
  uncertain:boolean;
  constructor(message:string,uncertain=false){super(message);this.uncertain=uncertain;}
}

function giftLink(value:unknown) {
  const invalid=()=>new NotificationError('The prepared gift link is unavailable or invalid.');
  if(typeof value!=='string'||/[\s\\]/.test(value)||value.includes('?'))throw invalid();
  let url:URL;try{url=new URL(value);}catch{throw invalid();}
  if(url.protocol!=='https:'||url.username||url.password||url.search||!/^#gift=[a-f0-9]{64}$/.test(url.hash)||url.href!==value)throw invalid();
  // Return the server's exact, version-bound URL; never rebuild its path/token.
  return value;
}
const escapeHTML=(value:string)=>value.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const display=(value:unknown)=>typeof value==='string'?value:'';

/** gift-link-v1: only explicit display values and the prepared capability enter
 * this template. Financial details, PINs and account links have no variables. */
function giftEmail(d:any,url:string,reference:string) {
  const recipient=display(d.recipient_name),sender=display(d.sender_name),title=display(d.gift_title);
  const greeting=recipient?`Hello ${recipient},`:'Hello,';
  const message=sender?`${sender} has sent you a Forever Link gift.`:'A Forever Link gift is ready for you.';
  const text=[greeting,'',message,...(title?[title]:[]),'','Open your gift:',url,'',`Support reference: ${reference}`].join('\n');
  const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Your Forever Link gift</title></head><body style="margin:0;background:#f7f5f0;color:#252b26;font-family:Arial,sans-serif"><main style="max-width:560px;margin:32px auto;padding:32px;background:#ffffff;border-radius:16px"><p style="font-size:13px;letter-spacing:2px">FOREVER LINK</p><h1 style="font-family:Georgia,serif;font-size:30px">Your gift is ready</h1><p>${escapeHTML(greeting)}</p><p>${escapeHTML(message)}</p>${title?`<p style="font-weight:bold">${escapeHTML(title)}</p>`:''}<p style="margin:28px 0"><a href="${escapeHTML(url)}" style="display:inline-block;padding:14px 22px;background:#334c40;color:#ffffff;border-radius:8px;text-decoration:none">Open your gift</a></p><p style="font-size:13px">Or copy this link into your browser:</p><p style="font-size:13px;overflow-wrap:anywhere">${escapeHTML(url)}</p><p style="margin-top:28px;font-size:12px;color:#667068">Support reference: ${escapeHTML(reference)}</p></main></body></html>`;
  return {subject:'Your Forever Link gift is ready',text,html};
}

/** The chat URL opens a draft; neither this email nor its receipt sends WhatsApp. */
function manualWhatsAppEmail(d:any,url:string,reference:string) {
  if(d.channel!=='email'||d.destination!==manualInbox||typeof d.whatsapp_destination!=='string'||!/^\+[1-9][0-9]{7,14}$/.test(d.whatsapp_destination))throw new NotificationError('The manual WhatsApp delivery destination is unavailable.');
  const recipient=display(d.recipient_name),sender=display(d.sender_name),title=display(d.gift_title);
  const message=[recipient?`Hi ${recipient}, ${sender?`${sender} has sent you`:'you have received'} a Forever Link gift! 🎁`:`${sender?`${sender} has sent you`:'You have received'} a Forever Link gift! 🎁`,
    ...(title?['',title]:[]),'','Open your gift:',url].join('\n');
  const chat=`https://wa.me/${d.whatsapp_destination.slice(1)}?text=${encodeURIComponent(message)}`;
  const details=[`Order reference: ${reference}`,`Gift: ${title||'Forever Link gift'}`,`Sender: ${sender||'Not provided'}`,`Recipient: ${recipient||'Not provided'}`,`WhatsApp number: ${d.whatsapp_destination}`,`Contact revision: ${d.delivery_revision??'—'}`];
  const instruction='Open the chat using Forever Link’s WhatsApp Business account, review the draft, then press Send manually. After sending, mark this request as sent in Admin → Operations. This email does not confirm WhatsApp delivery.';
  return {subject:`WhatsApp delivery needed · ${reference}`,text:[...details,'','Gift link:',url,'','Open WhatsApp to deliver:',chat,'',instruction].join('\n'),
    html:`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Manual WhatsApp delivery</title></head><body style="margin:0;background:#f7f5f0;color:#252b26;font-family:Arial,sans-serif"><main style="max-width:560px;margin:32px auto;padding:28px;background:#fff;border-radius:16px"><p>FOREVER LINK</p><h1 style="font-family:Georgia,serif">WhatsApp delivery needed</h1>${details.map(detail=>`<p style="overflow-wrap:anywhere">${escapeHTML(detail)}</p>`).join('')}<p style="margin:28px 0"><a href="${escapeHTML(chat)}" style="display:inline-block;padding:14px 20px;background:#334c40;color:#fff;border-radius:8px;text-decoration:none">Open WhatsApp to deliver</a></p><p>${escapeHTML(instruction)}</p><p>Gift link:</p><p style="overflow-wrap:anywhere"><a href="${escapeHTML(url)}">${escapeHTML(url)}</a></p><p>Check the current order and contact revision before sending an older request.</p></main></body></html>`};
}

/** Sends only an explicitly prepared notification. No network call occurs until
 * the durable dispatch fence has been recorded. Uncertain sends need reconciliation. */
export async function sendNotification(env:Env,fetcher:typeof fetch,prepared:any,beforeSend:()=>Promise<void>) {
  const d=prepared.delivery;
  if(!d||!['email','whatsapp'].includes(d.channel)||!d.destination||!prepared.idempotency_key)throw new NotificationError('The notification has no authorized destination.');
  const gift=d.purpose==='notification.gift_ready',payment=d.purpose==='notification.payment_confirmed';
  const binding=d.message_template;
  if(gift&&(!binding||typeof binding!=='object'||Array.isArray(binding)||!['gift-link-v1','manual-whatsapp-v1'].includes(binding.version)))throw new NotificationError('The prepared gift message template is unavailable.');
  const manual=gift&&binding.version==='manual-whatsapp-v1';
  if(manual&&(d.channel!=='email'||d.destination!==manualInbox))throw new NotificationError('The manual WhatsApp delivery destination is unavailable.');
  if(!gift&&binding!==undefined&&binding!==null&&binding.version!=='account-v1')throw new NotificationError('The prepared account message template is unavailable.');
  let link:string;
  if(gift)link=giftLink(d.gift_url);
  else {
    let site:URL;try{site=new URL(env.FL_PUBLIC_SITE_URL??'');}catch{throw new NotificationError('The public account URL is not configured.');}
    if(site.protocol!=='https:'||site.username||site.password)throw new NotificationError('The public account URL must use HTTPS.');
    link=new URL('/account',site).href;
  }
  const reference=String(d.order_reference??'');
  const subject=payment?'Your Forever Link payment is confirmed':'Your Forever Link gift has been released';
  const message=payment?'Your payment has been confirmed. Sign in to see the order details.':'Your gift has been released. Sign in to your account to view and manage it.';
  let url:string,headers:Record<string,string>,body:Payload;
  if(d.channel==='email') {
    if(!env.RESEND_API_KEY||!env.FL_EMAIL_FROM)throw new NotificationError('Email delivery credentials are not configured.');
    url='https://api.resend.com/emails';headers={authorization:`Bearer ${env.RESEND_API_KEY}`,'content-type':'application/json','idempotency-key':String(prepared.idempotency_key)};
    // The Resend sender domain must have click tracking disabled; links carry
    // bearer credentials and must not pass through a tracking redirect.
    body={from:env.FL_EMAIL_FROM,to:[d.destination],...(manual?manualWhatsAppEmail(d,link,reference):gift?giftEmail(d,link,reference):{subject,text:`${message}\n${link}\n\nSupport reference: ${reference}`})};
  } else {
    const version=env.WHATSAPP_GRAPH_VERSION,phone=env.WHATSAPP_PHONE_NUMBER_ID;
    // Gift retries use the durable binding, even after configured defaults change.
    const name=gift?binding.whatsapp_name:env.WHATSAPP_TEMPLATE_NAME,language=gift?binding.whatsapp_language:env.WHATSAPP_TEMPLATE_LANGUAGE;
    if(!env.WHATSAPP_ACCESS_TOKEN||!/^v[0-9]+\.[0-9]+$/.test(version??'')||!/^\d+$/.test(phone??'')||!/^\w+$/.test(name??'')||!/^\w+$/.test(language??''))throw new NotificationError('WhatsApp provider and approved template configuration are missing.');
    // The approved utility template has two body variables: support reference,
    // then the appropriate link. Contact is a destination, never identity proof.
    url=`https://graph.facebook.com/${version}/${phone}/messages`;headers={authorization:`Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,'content-type':'application/json'};
    body={messaging_product:'whatsapp',to:String(d.destination).replace(/^\+/,''),type:'template',template:{name,language:{code:language},components:[{type:'body',parameters:[{type:'text',text:reference},{type:'text',text:link}]}]}};
  }
  await beforeSend();
  let response:Response;
  try{response=await fetcher(url,{method:'POST',headers,body:JSON.stringify(body),signal:AbortSignal.timeout(20000)});}catch{throw new NotificationError('Provider acceptance is uncertain; reconcile before retrying.',true);}
  if(!response.ok) {
    const uncertain=response.status>=500||response.status===408;
    throw new NotificationError(uncertain?'Provider acceptance is uncertain; reconcile before retrying.':'The provider refused the notification.',uncertain);
  }
  const result=await response.json().catch(()=>null),id=d.channel==='email'?result?.id:result?.messages?.[0]?.id;
  if(typeof id!=='string'||!id)throw new NotificationError('No provider acceptance reference was returned; reconcile before retrying.',true);
  return {provider_reference:id,accepted_at:new Date().toISOString()};
}
