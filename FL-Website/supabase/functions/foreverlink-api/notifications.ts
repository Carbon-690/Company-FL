import { templates, type GiftQrTemplate } from './gift-qr/draw.ts';
import type { Payload } from './validation.ts';
import { giftTokenFromHash } from './gift-token.ts';
import { publicGiftLink } from './recipient-links.ts';
import { renderAccountEmail, renderGiftEmail, renderManualWhatsAppEmail, renderWhatsAppTaskEmail, renderWhatsAppAlert } from './email/templates.ts';
import { renderWhatsAppDraft, whatsAppIntroduction, whatsAppDisplayText, whatsAppQrCaption } from './whatsapp-message.ts';
type Env=Record<string,string|undefined>;
type ManualWhatsAppVersion='manual-whatsapp-v1'|'manual-whatsapp-v2'|'manual-whatsapp-v3';
export type MessageTemplate={version:'gift-link-v1'|ManualWhatsAppVersion|'account-v1';whatsapp_name?:string;whatsapp_language?:string};
const manualInbox='mail-admin@foreverlink.online';

export function isManualWhatsAppVersion(version:unknown):version is ManualWhatsAppVersion {
  return version==='manual-whatsapp-v1'||version==='manual-whatsapp-v2'||version==='manual-whatsapp-v3';
}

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
  if(channel==='whatsapp')return {version:env.FL_WHATSAPP_TEMPLATE_V2_ENABLED==='true'?'manual-whatsapp-v2':'manual-whatsapp-v1'};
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
  if(url.protocol!=='https:'||url.username||url.password||url.search||!giftTokenFromHash(url.hash)||url.href!==value)throw invalid();
  return publicGiftLink(value);
}
const display=(value:unknown)=>typeof value==='string'?value:'';

function whatsAppDestination(value:unknown):string {
  if(typeof value!=='string'||!/^\+[1-9][0-9]{7,14}$/.test(value))throw new NotificationError('The manual WhatsApp delivery destination is unavailable.');
  return value;
}

function whatsAppGiftTitle(value:unknown):string {
  const title=whatsAppDisplayText(value);
  if(!title)throw new NotificationError('The prepared gift title is unavailable.');
  return title;
}

function whatsAppTaskUrl(siteUrl:string|undefined,jobId:unknown,section='operations'):string {
  if(typeof jobId!=='string'||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(jobId))throw new NotificationError('The manual WhatsApp request is unavailable.');
  let site:URL;
  try {site=new URL(siteUrl??'');}
  catch {throw new NotificationError('The public Admin URL is not configured.');}
  if(site.protocol!=='https:'||site.username||site.password)throw new NotificationError('The public Admin URL must use HTTPS.');
  return new URL(`/admin?deliveryJob=${jobId}#${section}`,site).href;
}

export function manualWhatsAppTaskResponse(task:Payload,open:boolean,message?:string) {
  const title=whatsAppGiftTitle(task.gift_title);
  const purchaserFirstName=whatsAppDisplayText(task.purchaser_first_name);
  const destination=whatsAppDestination(task.whatsapp_destination);
  const hasQrCard=task.has_qr_card===true;
  if(open) {
    if(task.status!=='ready')throw new NotificationError('This WhatsApp request is no longer ready to send.');
    return {draft_url:renderWhatsAppDraft({title,purchaserFirstName,destination,hasQrCard,message,giftUrl:giftLink(task.gift_url)})};
  }
  return {
    order_reference:task.order_reference,gift_title:title,purchaser_first_name:purchaserFirstName||null,
    whatsapp_destination:destination,delivery_revision:task.delivery_revision,status:task.status,manual_sent_at:task.manual_sent_at,
    ...(task.status==='ready'?{message:whatsAppIntroduction(purchaserFirstName,title),link_sent_at:task.link_sent_at??null}:{}),
    ...(hasQrCard?{qr_caption:whatsAppQrCaption}:{}),
    ...(hasQrCard&&task.can_download_qr===true&&task.status==='ready'?{can_download_qr:true}:{}),
  };
}

const isGiftCard = (key: unknown): key is GiftQrTemplate => typeof key === 'string' && Object.hasOwn(templates, key);

async function giftQrAttachment(card:unknown,link:string,fetcher:typeof fetch) {
  if (!isGiftCard(card)) throw new NotificationError('The prepared gift QR template is unavailable.');
  try {
    const {renderGiftQr}=await import('./gift-qr/render.ts');
    return await renderGiftQr(card,link,fetcher);
  } catch {
    throw new NotificationError('The gift QR card could not be prepared.');
  }
}

export function manualWhatsAppQr(task:Payload,fetcher:typeof fetch) {
  if (task.status !== 'ready' || !isGiftCard(task.qr_template)) throw new NotificationError('This QR card is no longer available.');
  return giftQrAttachment(task.qr_template,giftLink(task.gift_url),fetcher);
}

/** Sends only an explicitly prepared notification. No network call occurs until
 * the durable dispatch fence has been recorded. Uncertain sends need reconciliation. */
export async function sendNotification(env:Env,fetcher:typeof fetch,prepared:any,beforeSend:()=>Promise<void>) {
  const d=prepared.delivery;
  if(!d||!['email','whatsapp'].includes(d.channel)||!d.destination||!prepared.idempotency_key)throw new NotificationError('The notification has no authorized destination.');
  const gift=d.purpose==='notification.gift_ready',payment=d.purpose==='notification.payment_confirmed';
  const binding=d.message_template;
  if(gift&&(!binding||typeof binding!=='object'||Array.isArray(binding)||(binding.version!=='gift-link-v1'&&!isManualWhatsAppVersion(binding.version))))throw new NotificationError('The prepared gift message template is unavailable.');
  const manual=gift&&isManualWhatsAppVersion(binding.version);
  if(manual&&(d.channel!=='email'||d.destination!==manualInbox))throw new NotificationError('The manual WhatsApp delivery destination is unavailable.');
  if(!gift&&binding!==undefined&&binding!==null&&binding.version!=='account-v1')throw new NotificationError('The prepared account message template is unavailable.');
  let link:string;
  const alert=manual&&binding.version==='manual-whatsapp-v3';
  if(alert)link='';
  else if(gift)link=giftLink(d.gift_url);
  else {
    let site:URL;try{site=new URL(env.FL_PUBLIC_SITE_URL??'');}catch{throw new NotificationError('The public account URL is not configured.');}
    if(site.protocol!=='https:'||site.username||site.password)throw new NotificationError('The public account URL must use HTTPS.');
    link=new URL('/account',site).href;
  }
  const reference=String(d.order_reference??'');
  let url:string,headers:Record<string,string>,body:Payload;
  if(d.channel==='email') {
    if(!env.RESEND_API_KEY||!env.FL_EMAIL_FROM)throw new NotificationError('Email delivery credentials are not configured.');
    url='https://api.resend.com/emails';headers={authorization:`Bearer ${env.RESEND_API_KEY}`,'content-type':'application/json','idempotency-key':String(prepared.idempotency_key)};
    const card=gift&&!alert?binding.qr_template:undefined;
    const whatsapp=manual&&!alert?whatsAppDestination(d.whatsapp_destination):'';
    const giftDetails={
      url:link,reference,recipient:display(d.recipient_name),sender:display(d.sender_name),
      title:display(d.gift_title),hasQrCard:card!==undefined,
    };
    let message;
    if(alert) {
      if(!Number.isFinite(Date.parse(d.ready_at))||((d.day_number!=null||d.order_day!=null)
        &&(!Number.isSafeInteger(d.day_number)||d.day_number<1||!/^\d{4}-\d{2}-\d{2}$/.test(d.order_day)||!Number.isFinite(Date.parse(d.order_day))))) {
        throw new NotificationError('The order date or daily number is unavailable.');
      }
      message=renderWhatsAppAlert({
        reference,title:whatsAppGiftTitle(d.gift_title),readyAt:d.ready_at,orderDay:d.order_day,dayNumber:d.day_number,
        taskUrl:whatsAppTaskUrl(env.FL_PUBLIC_SITE_URL,d.job_id,'whatsapp'),
      });
    } else if(manual) {
      const deliveryRevision=String(d.delivery_revision??'—');
      message=binding.version==='manual-whatsapp-v2'
        ? renderWhatsAppTaskEmail({
          url:link,reference,title:whatsAppGiftTitle(d.gift_title),hasQrCard:card!==undefined,
          purchaserFirstName:whatsAppDisplayText(binding.purchaser_first_name),whatsapp,deliveryRevision,
          taskUrl:whatsAppTaskUrl(env.FL_PUBLIC_SITE_URL,d.job_id),
        })
        : renderManualWhatsAppEmail({...giftDetails,whatsapp,deliveryRevision});
    } else {
      message=gift?renderGiftEmail({...giftDetails,qrTemplate:card}):renderAccountEmail({payment,url:link,reference});
    }
    // The Resend sender domain must have click tracking disabled; links carry
    // bearer credentials and must not pass through a tracking redirect.
    body={from:env.FL_EMAIL_FROM,to:[d.destination],...message};
    if(card!==undefined)body.attachments=[await giftQrAttachment(card,link,fetcher)];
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
