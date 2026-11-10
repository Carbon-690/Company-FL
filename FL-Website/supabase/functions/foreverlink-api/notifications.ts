import type { Payload } from './validation.ts';
type Env=Record<string,string|undefined>;
export class NotificationError extends Error {
  uncertain:boolean;
  constructor(message:string,uncertain=false){super(message);this.uncertain=uncertain;}
}
/** Sends only an explicitly prepared notification. No network call occurs until
 * the durable dispatch fence has been recorded. Uncertain sends need reconciliation. */
export async function sendNotification(env:Env,fetcher:typeof fetch,prepared:any,beforeSend:()=>Promise<void>) {
  const d=prepared.delivery;
  if(!d||!['email','whatsapp'].includes(d.channel)||!d.destination||!prepared.idempotency_key)throw new NotificationError('The notification has no authorized destination.');
  let site:URL;try{site=new URL(env.FL_PUBLIC_SITE_URL??'');}catch{throw new NotificationError('The public account URL is not configured.');}
  if(site.protocol!=='https:'||site.username||site.password)throw new NotificationError('The public account URL must use HTTPS.');
  const accountURL=new URL('/account',site).href,reference=String(d.order_reference??'');
  const payment=d.purpose==='notification.payment_confirmed';
  const subject=payment?'Your Forever Link payment is confirmed':'Your Forever Link gift has been released';
  const message=payment?'Your payment has been confirmed. Sign in to see the order details.':'Your gift has been released. Sign in to your account to view and manage it.';
  let url:string,headers:Record<string,string>,body:Payload;
  if(d.channel==='email') {
    if(!env.RESEND_API_KEY||!env.FL_EMAIL_FROM)throw new NotificationError('Email delivery credentials are not configured.');
    url='https://api.resend.com/emails';headers={authorization:`Bearer ${env.RESEND_API_KEY}`,'content-type':'application/json','idempotency-key':String(prepared.idempotency_key)};
    body={from:env.FL_EMAIL_FROM,to:[d.destination],subject,text:`${message}\n${accountURL}\n\nSupport reference: ${reference}`};
  } else {
    const version=env.WHATSAPP_GRAPH_VERSION,phone=env.WHATSAPP_PHONE_NUMBER_ID,name=env.WHATSAPP_TEMPLATE_NAME,language=env.WHATSAPP_TEMPLATE_LANGUAGE;
    if(!env.WHATSAPP_ACCESS_TOKEN||!/^v[0-9]+\.[0-9]+$/.test(version??'')||!/^\d+$/.test(phone??'')||!/^\w+$/.test(name??'')||!/^\w+$/.test(language??''))throw new NotificationError('WhatsApp provider and approved template configuration are missing.');
    // The approved utility template has two body variables: support reference,
    // then account URL. WhatsApp contact is a destination, never identity proof.
    url=`https://graph.facebook.com/${version}/${phone}/messages`;headers={authorization:`Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,'content-type':'application/json'};
    body={messaging_product:'whatsapp',to:String(d.destination).replace(/^\+/,''),type:'template',template:{name,language:{code:language},components:[{type:'body',parameters:[{type:'text',text:reference},{type:'text',text:accountURL}]}]}};
  }
  await beforeSend();
  let response:Response;
  try{response=await fetcher(url,{method:'POST',headers,body:JSON.stringify(body),signal:AbortSignal.timeout(20000)});}catch{throw new NotificationError('Provider acceptance is uncertain; reconcile before retrying.',true);}
  if(!response.ok)throw new NotificationError(response.status>=500?'Provider acceptance is uncertain; reconcile before retrying.':'The provider refused the notification.',response.status>=500||response.status===408);
  const result=await response.json().catch(()=>null),id=d.channel==='email'?result?.id:result?.messages?.[0]?.id;
  if(typeof id!=='string'||!id)throw new NotificationError('No provider acceptance reference was returned; reconcile before retrying.',true);
  return {provider_reference:id,accepted_at:new Date().toISOString()};
}
