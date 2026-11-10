import {fail,object,text,type Payload} from './validation.ts';
type Env=Record<string,string|undefined>;
type Receipt=(payload:Payload)=>Promise<unknown>;
const encoder=new TextEncoder();
const equal=(a:Uint8Array,b:Uint8Array)=>{let diff=a.length^b.length;for(let i=0;i<Math.max(a.length,b.length);i++)diff|=(a[i]??0)^(b[i]??0);return diff===0;};
async function hmac(key:Uint8Array,body:string){const k=await crypto.subtle.importKey('raw',key as BufferSource,{name:'HMAC',hash:'SHA-256'},false,['sign']);return new Uint8Array(await crypto.subtle.sign('HMAC',k,encoder.encode(body)));}
const decode=(value:string)=>Uint8Array.from(atob(value),c=>c.charCodeAt(0));
const hex=(value:Uint8Array)=>Array.from(value,n=>n.toString(16).padStart(2,'0')).join('');
function timestamp(value:unknown){const t=typeof value==='string'?Date.parse(value):NaN;if(!Number.isFinite(t)||t>Date.now()+300000)fail(400,'INVALID_RECEIPT','The receipt timestamp is invalid.');return new Date(t).toISOString();}
export async function boundedBody(request:Request,max=65536){
 if(!request.body)return '';
 const reader=request.body.getReader(),chunks:Uint8Array[]=[];let size=0;
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();fail(413,'REQUEST_TOO_LARGE','The webhook body is too large.');}chunks.push(value);}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
 try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{return fail(400,'INVALID_REQUEST','Invalid UTF-8 request.');}
}
/** Only cryptographically verified provider receipts can reach fl_delivery. */
export async function notificationWebhook(request:Request,env:Env,record:Receipt):Promise<{challenge?:string;received?:number;ignored?:boolean}>{
 const url=new URL(request.url),whatsapp=url.pathname.endsWith('/webhooks/whatsapp');
 if(whatsapp&&request.method==='GET'){
   if(!env.WHATSAPP_WEBHOOK_VERIFY_TOKEN)fail(503,'NOT_CONFIGURED','The WhatsApp webhook is not configured.');
   if(url.searchParams.get('hub.mode')!=='subscribe'||!equal(encoder.encode(url.searchParams.get('hub.verify_token')??''),encoder.encode(env.WHATSAPP_WEBHOOK_VERIFY_TOKEN!)))fail(401,'INVALID_WEBHOOK_SIGNATURE','Webhook verification failed.');
   return {challenge:text(url.searchParams.get('hub.challenge'),'Webhook challenge',500)};
 }
 if(request.method!=='POST')fail(405,'METHOD_NOT_ALLOWED','Use POST for delivery receipts.');
 const raw=await boundedBody(request,262144);let event:any;
 if(whatsapp){
   if(!env.WHATSAPP_APP_SECRET)fail(503,'NOT_CONFIGURED','The WhatsApp webhook is not configured.');
   const signature=request.headers.get('x-hub-signature-256')??'';
   const expected=await hmac(encoder.encode(env.WHATSAPP_APP_SECRET!),raw);
   if(!/^sha256=[a-f0-9]{64}$/i.test(signature)||!equal(encoder.encode(signature.slice(7).toLowerCase()),encoder.encode(hex(expected))))fail(401,'INVALID_WEBHOOK_SIGNATURE','Webhook verification failed.');
 } else {
   const secret=env.RESEND_WEBHOOK_SECRET;
   if(!secret?.startsWith('whsec_'))fail(503,'NOT_CONFIGURED','The email webhook is not configured.');
   const id=text(request.headers.get('svix-id'),'Webhook event',200),stamp=request.headers.get('svix-timestamp')??'',signature=request.headers.get('svix-signature')??'';
   if(!/^\d{10}$/.test(stamp)||Math.abs(Date.now()/1000-Number(stamp))>300)fail(401,'INVALID_WEBHOOK_SIGNATURE','Webhook signature is invalid or expired.');
   let key:Uint8Array;try{key=decode(secret!.slice(6));}catch{return fail(503,'NOT_CONFIGURED','The email webhook secret is invalid.');}
   const expected=await hmac(key,`${id}.${stamp}.${raw}`);
   const valid=signature.split(' ').some(entry=>{const [version,value]=entry.split(',');try{return version==='v1'&&equal(decode(value??''),expected);}catch{return false;}});
   if(!valid)fail(401,'INVALID_WEBHOOK_SIGNATURE','Webhook verification failed.');
 }
 try{event=object(JSON.parse(raw));}catch{return fail(400,'INVALID_RECEIPT','The receipt body is invalid.');}
 if(!whatsapp){
   const eventType=event.type==='email.delivered'?'delivered':['email.bounced','email.failed'].includes(event.type)?'failed':null;
   if(!eventType)return {ignored:true};
   await record({event_id:text(request.headers.get('svix-id'),'Webhook event',200),channel:'email',provider_reference:text(event.data?.email_id,'Provider reference',300),event_type:eventType,occurred_at:timestamp(event.created_at)});
   return {received:1};
 }
 if(event.object!=='whatsapp_business_account')return {ignored:true};
 let count=0;
 if(!Array.isArray(event.entry))fail(400,'INVALID_RECEIPT','The receipt body is invalid.');
 for(const entry of event.entry)for(const change of entry.changes??[]){
   // A shared Meta app secret must not authorize another sender's receipts.
   if(!env.WHATSAPP_PHONE_NUMBER_ID||change.value?.metadata?.phone_number_id!==env.WHATSAPP_PHONE_NUMBER_ID)continue;
   for(const status of change.value?.statuses??[]){
     const eventType=['delivered','read'].includes(status.status)?'delivered':status.status==='failed'?'failed':null;
     if(!eventType)continue;
     if(!/^\d{10}$/.test(String(status.timestamp)))fail(400,'INVALID_RECEIPT','The receipt timestamp is invalid.');
     const ref=text(status.id,'Provider reference',300),id=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(`${ref}:${status.status}:${status.timestamp}`))));
     await record({event_id:id,channel:'whatsapp',provider_reference:ref,event_type:eventType,occurred_at:timestamp(new Date(Number(status.timestamp)*1000).toISOString())});count++;
   }
 }
 return {received:count};
}
