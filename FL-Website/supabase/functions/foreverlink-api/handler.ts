import { ApiError, fail, fields, guestActions, normalize, object, publicActions, type Payload } from './validation.ts';
import { storageService } from './storage.ts';
import { NotificationError, isManualWhatsAppVersion, manualWhatsAppQr, manualWhatsAppTaskResponse, notificationChannels, notificationTemplate, sendNotification } from './notifications.ts';
import { notificationWebhook } from './notification-webhooks.ts';
import { paymentService } from './payments.ts';
import { couponPaymentService } from './coupon-payments.ts';
import { giftService, supportedGiftTemplate } from './gifts.ts';
import { publicGiftLink } from './recipient-links.ts';
type Env=Record<string,string|undefined>;
type Deps={env:Env;fetch?:typeof fetch};
const encoder=new TextEncoder();
const hex=(bytes:ArrayBuffer)=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
const sha256=async(value:string)=>hex(await crypto.subtle.digest('SHA-256',encoder.encode(value)));
const secret=()=>hex(crypto.getRandomValues(new Uint8Array(32)).buffer);
const same=(a:string,b:string)=>{let diff=a.length^b.length;for(let i=0;i<Math.max(a.length,b.length);i++)diff|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return diff===0;};
async function pinHash(value:unknown) {
  if(value===null)return null;
  const salt=crypto.getRandomValues(new Uint8Array(16));
  const key=await crypto.subtle.importKey('raw',encoder.encode(String(value)),'PBKDF2',false,['deriveBits']);
  const derived=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},key,256);
  return `pbkdf2-sha256$600000$${hex(salt.buffer)}$${hex(derived)}`;
}
export function createHandler({env,fetch:fetcher=fetch}:Deps) {
  const setting=(name:string)=>env[name]||fail(503,'NOT_CONFIGURED','This service is not configured yet.');
  const base=()=>setting('SUPABASE_URL').replace(/\/$/,'');
  const origins=new Set(['https://foreverlink.online','https://forever-dot-link.pages.dev','http://localhost:5173','http://127.0.0.1:5173','http://localhost:5174','http://127.0.0.1:5174','http://localhost:4173','http://127.0.0.1:4173','http://172.18.0.1:5173','http://172.18.0.1:5174',...(env.FL_ALLOWED_ORIGINS??'').split(',').map(x=>x.trim()).filter(Boolean)]);
  async function rpc(action:string,actor:string|null,payload:Payload={},name='fl_production') {
    const service=setting('SUPABASE_SERVICE_ROLE_KEY');
    const response=await fetcher(`${base()}/rest/v1/rpc/${name}`,{method:'POST',headers:{apikey:service,authorization:`Bearer ${service}`,'content-type':'application/json'},body:JSON.stringify({p_action:action,p_actor:actor,p_payload:payload}),signal:AbortSignal.timeout(25000)});
    const result=await response.json().catch(()=>null);
    if(!response.ok) {
      if(result?.code==='P0001') {
        const message=typeof result.message==='string'?result.message.slice(0,240):'The request could not be completed.';
        const status=/forbidden|not authorized|access denied|administrator|not permitted/i.test(message)?403:/already|conflict|cancel|state|locked|expired|no longer/i.test(message)?409:400;
        fail(status,'DOMAIN_ERROR',message);
      }
      fail(502,'DATABASE_UNAVAILABLE','The service could not complete this request. Please try again.');
    }
    return result;
  }
  async function actor(request:Request) {
    const authorization=request.headers.get('authorization');if(!authorization)return null;
    if(!/^Bearer \S+$/i.test(authorization))fail(401,'INVALID_SESSION','Please sign in again.');
    const response=await fetcher(`${base()}/auth/v1/user`,{headers:{apikey:env.SUPABASE_ANON_KEY||setting('SUPABASE_SERVICE_ROLE_KEY'),authorization},signal:AbortSignal.timeout(15000)});
    const user=await response.json().catch(()=>null);
    if(!response.ok||!user?.id||!user.email||!user.email_confirmed_at||user.is_anonymous)fail(401,'INVALID_SESSION','Please sign in with a verified account.');return user.id as string;
  }
  const payments=paymentService({env,rpc:(action,user,payload)=>rpc(action,user,payload,'fl_payment'),fetcher});
  const paymentReceipts=(mode:'test'|'live')=>paymentService({env:{...env,RAZORPAY_MODE:mode},rpc:(action,user,payload)=>rpc(action,user,payload,'fl_payment'),fetcher});
  const paymentsEnabled=payments.enabled&&(payments.mode!=='live'||notificationChannels(env).includes('email'));
  const receiptProviders={live:paymentReceipts('live'),test:paymentReceipts('test')};
  const couponMode=env.FL_COUPONS_TEST_MODE==='true'?'test':'live';
  let couponOrigin='';
  try {
    const site=new URL(env.FL_PUBLIC_SITE_URL||'https://foreverlink.online');
    if(site.protocol==='https:'&&!site.username&&!site.password&&origins.has(site.origin))couponOrigin=site.origin;
  } catch { /* Keep coupon admission closed with an invalid return origin. */ }
  const couponsEnabled=env.FL_COUPONS_ENABLED==='true'&&paymentsEnabled&&payments.mode===couponMode&&Boolean(couponOrigin);
  const coupons=couponPaymentService({enabled:couponsEnabled,selected:couponMode,checkoutOrigin:couponOrigin,providers:receiptProviders,rpc:(action,user,payload)=>rpc(action,user,payload,action==='coupons.preview'?'fl_coupon_preview':'fl_coupon')});
  const storage=()=>storageService(base(),setting('SUPABASE_SERVICE_ROLE_KEY'),fetcher);
  async function releasedCoverSnapshot(user:string|null,p:Payload) {
    const pending=await rpc('admin.catalog.media.pending',user,{product_id:p.product_id},'fl_catalog_media');
    const retired=pending.deletions?.find((item:{id:string;retired_at?:string})=>item.id===p.upload_id&&item.retired_at);
    if(!retired)fail(409,'COVER_NOT_RETIRED','Choose a retired cover to remove from storage.');
    const manifest=await fetcher('https://foreverlink.online/catalog-cover-ids.json',{
      headers:{'cache-control':'no-cache'},redirect:'error',signal:AbortSignal.timeout(8000),
    }).then(response=>response.ok?response.json():null).catch(()=>null);
    if(typeof manifest?.snapshot_at!=='string'||!(Date.parse(manifest.snapshot_at)>Date.parse(retired.retired_at))
      ||!Array.isArray(manifest.cover_ids)||manifest.cover_ids.some((id:unknown)=>typeof id!=='string')||manifest.cover_ids.includes(p.upload_id)) {
      fail(409,'COVER_STILL_IN_RELEASE','Release a rebuilt storefront before removing this stored cover.');
    }
    return manifest.snapshot_at as string;
  }
  async function worker(request:Request) {
    const bearer=request.headers.get('authorization')??'';
    if(!/^Bearer \S+$/.test(bearer))fail(401,'INVALID_WORKER_SECRET','Worker authentication failed.');
    if(!env.FL_WORKER_SECRET||!same(bearer,`Bearer ${env.FL_WORKER_SECRET}`)) {const authorized=await rpc('worker.authorize',null,{_worker_hash:await sha256(bearer.slice(7))},'fl_worker_authorize');if(authorized?.authorized!==true)fail(401,'INVALID_WORKER_SECRET','Worker authentication failed.');}
    await rpc('jobs.schedule',null);
    // A receipt may arrive before provider acceptance was stored. Recovery is
    // independent of dispatch: a transient replay error must never resend mail.
    try {await rpc('notification.sweep',null,{},'fl_delivery');} catch { /* Next scheduled run retries the durable inbox. */ }
    const couponSweep=coupons.sweep();
    const channels=notificationChannels(env);
    const claimed=await rpc('jobs.claim',null,{limit:5,_notification_channels:channels});const results=[];
    for(const job of claimed.jobs??[]) {
      // Also fence dispatch during a schema/API rolling deployment. The SQL
      // filter normally leaves these jobs entirely untouched.
      if(job.kind.startsWith('notification.')&&(!channels.includes(job.payload?.channel??'email')||(job.payload?.channel==='whatsapp'&&job.kind!=='notification.gift_ready'))) {results.push({id:job.id,paused:true});continue;}
      const lease={job_id:job.id,lease_token:job.lease_token};let dispatched=false;
      try {
        const prepared=await rpc('jobs.prepare',null,{...lease,
          ...(job.kind.startsWith('notification.')?{_message_template:notificationTemplate(env,job.kind,job.payload?.channel)}:{}),
          ...(job.kind==='notification.gift_ready'?{_gift_qr_v1:true}:{})});
        if(prepared.skip||prepared.cancelled){results.push({id:job.id,skipped:true});continue;}
        if(job.payload?.channel==='whatsapp'&&(prepared.delivery?.channel!=='email'||!isManualWhatsAppVersion(prepared.delivery?.message_template?.version)))throw new NotificationError('A manual WhatsApp request email must be prepared before dispatch.');
        if(['content.delete','upload.delete','content.cleanup','upload.cleanup'].includes(job.kind)) {
          await storage().remove(prepared.paths??[]);
          await rpc('jobs.finish',null,{...lease,success:true});results.push({id:job.id,completed:true});
        } else if(job.kind==='artifact.fulfil'&&supportedGiftTemplate(prepared.template_key,prepared.template_version)) {
          const gift=await rpc('gifts.prepare_internal',null,{order_id:prepared.order_id},'fl_gift');
          if(gift?.prepared!==true||gift?.released!==true)throw new Error('Gift preparation has not met its release requirements.');
          await rpc('jobs.finish',null,{...lease,success:true});results.push({id:job.id,completed:true});
        } else if(job.kind.startsWith('notification.')||job.kind==='delivery.send') {
          const accepted=await sendNotification(env,fetcher,prepared,async()=>{await rpc('jobs.dispatch',null,lease);dispatched=true;});
          await rpc('jobs.finish',null,{...lease,success:true,...accepted});
          try {await rpc('notification.replay',null,{channel:prepared.delivery.channel,provider_reference:accepted.provider_reference},'fl_delivery');} catch { /* Durable inbox is retried by notification.sweep. */ }
          results.push({id:job.id,accepted:true});
        } else throw new Error('The artifact renderer is not integrated.');
      } catch(error) {
        const message=error instanceof ApiError||error instanceof NotificationError?error.message:'The operation could not be completed.';
        await rpc('jobs.finish',null,{...lease,success:false,error:message.slice(0,240),_uncertain:error instanceof NotificationError?error.uncertain:dispatched});results.push({id:job.id,completed:false});
      }
    }
    await couponSweep;
    return {processed:results.length,jobs:results};
  }
  return async(request:Request):Promise<Response>=>{
    const origin=request.headers.get('origin');
    const headers:Record<string,string>={'content-type':'application/json','cache-control':'no-store','vary':'Origin','x-content-type-options':'nosniff'};
    if(origin&&origins.has(origin))headers['access-control-allow-origin']=origin;
    try {
      const url=new URL(request.url),path=url.pathname.replace(/\/$/,'');let result:any;
      const isGift=path.includes('/foreverlink-api/gift/');
      if(origin&&!origins.has(origin)) {
        const allowed=isGift&&await rpc('origin.allowed',null,{origin},'fl_gift');
        if(!allowed?.allowed)fail(403,'ORIGIN_NOT_ALLOWED','This browser origin is not allowed.');
        headers['access-control-allow-origin']=origin;
      }
      if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{...headers,'access-control-allow-methods':'POST, GET, HEAD, OPTIONS','access-control-allow-headers':'authorization, apikey, content-type, range, x-fl-guest-token, x-client-info','access-control-max-age':'600'}});
      if(isGift)return await giftService({rpc:(a,u,p)=>rpc(a,u,p,'fl_gift'),storageBase:base(),serviceKey:setting('SUPABASE_SERVICE_ROLE_KEY'),fetcher})(request,path,headers);
      // The original endpoint remains Test Mode forever, including after the
      // checkout default changes. Live receipts have their own signing boundary.
      if(path.endsWith('/webhooks/razorpay')||path.endsWith('/webhooks/razorpay/test'))return Response.json({data:await receiptProviders.test.webhook(request,event=>coupons.receipt('test',event))},{headers});
      if(path.endsWith('/webhooks/razorpay/live'))return Response.json({data:await receiptProviders.live.webhook(request,event=>coupons.receipt('live',event))},{headers});
      if(path.endsWith('/webhooks/resend')||path.endsWith('/webhooks/whatsapp')) {
        const receipt=await notificationWebhook(request,env,p=>rpc('notification.receipt',null,p,'fl_delivery'));
        if(receipt.challenge!==undefined)return new Response(receipt.challenge,{headers:{...headers,'content-type':'text/plain'}});
        result=receipt;
      } else if(request.method==='POST'&&path.endsWith('/internal/jobs'))result=await worker(request);
      else {
        if(!path.endsWith('/foreverlink-api')&&path!=='')fail(404,'NOT_FOUND','API route not found.');
        if(!['POST','GET'].includes(request.method))fail(405,'METHOD_NOT_ALLOWED','Use POST for this request.');
        let body='';if(request.body) {
          const reader=request.body.getReader(),chunks:Uint8Array[]=[];let size=0;
          while(true) {const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>65536){await reader.cancel();fail(413,'REQUEST_TOO_LARGE','Request body exceeds 64 KiB.');}chunks.push(value);}
          const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
          try{body=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{fail(400,'INVALID_REQUEST','Invalid UTF-8 request.');}
        }
        const raw=request.method==='GET'?{action:url.searchParams.get('action'),payload:{}}:(()=>{try{return JSON.parse(body);}catch{return fail(400,'INVALID_REQUEST','Invalid JSON request.');}})();
        const envelope=object(raw);if(Object.keys(envelope).some(k=>!['action','payload'].includes(k)))fail(400,'INVALID_REQUEST','Unexpected request fields.');
        const action=String(envelope.action??'');if(!Object.hasOwn(fields,action)||(request.method==='GET'&&action!=='catalog.list'&&action!=='reviews.featured'))fail(400,'UNKNOWN_ACTION','Unknown API action.');
        if(action.startsWith('payments.')&&!paymentsEnabled)fail(503,'PAYMENTS_UNAVAILABLE','Payments are currently unavailable. Your saved order is unchanged.');
        const p=normalize(action,object(envelope.payload??{}));const user=await actor(request);
        const guest=request.headers.get('x-fl-guest-token');
        if(guest&&!/^[a-f0-9]{64}$/i.test(guest))fail(400,'INVALID_GUEST_TOKEN','Invalid order capability.');
        if(!user&&!publicActions.has(action)&&!(guest&&guestActions.has(action)))fail(401,'SIGN_IN_REQUIRED','Please sign in to continue.');
        if(action==='admin.settings.update'&&p.registered_free_enabled===true&&!notificationChannels(env).includes('email'))fail(503,'EMAIL_NOT_READY','Configure and enable email delivery before opening free gift claims.');
        if(guest&&(guestActions.has(action)||['checkout.status','checkout.claim'].includes(action)))p._guest_hash=await sha256(guest.toLowerCase());
        if(!user&&action==='checkout.create') {
          const client=request.headers.get('cf-connecting-ip')||request.headers.get('x-forwarded-for')?.split(',')[0]||'unavailable';
          p._client_hash=await sha256(client);
        }
        if(action==='checkout.delivery'&&!p.request_key)p.request_key=secret();
        if(p.pin!==undefined){p._pin_hash=await pinHash(p.pin);delete p.pin;}
        let code:string|undefined;
        if(action==='transfers.create'){code=secret();p._code_hash=await sha256(code);}
        if(action==='transfers.redeem'){p._code_hash=await sha256(String(p.code));delete p.code;}
        if(action.startsWith('payments.')) {
          result=action==='payments.begin'?await payments.begin(user,p):action==='payments.verify'?await payments.verify(user,p):await payments.status(user,p);
        } else if(action==='coupons.preview') {
          // Use the gateway IP for this public lookup and a shared bucket if it is absent.
          const client=request.headers.get('cf-connecting-ip')?.trim().slice(0,64)||'unavailable';
          result=await coupons.preview({...p,_client_hash:await sha256(client)});
        } else if(action.startsWith('coupons.')) {
          result=action==='coupons.quote'?await coupons.quote(user,p):action==='coupons.start'?await coupons.start(user,p):await coupons.status(user,p);
        } else if(action.startsWith('admin.coupons.')) {
          result=await rpc(action,user,{...p,_mode:couponMode},'fl_coupon');
        } else if(action.startsWith('gifts.')) {
          result=await rpc(action,user,p,'fl_gift');
          if(action==='gifts.link'&&typeof result?.url==='string')result={...result,url:publicGiftLink(result.url)};
        } else if(action.startsWith('admin.catalog.media.')) {
          if(action.endsWith('.prepare')) {
            const prepared=await rpc(action,user,{...p,_public_base:base()},'fl_catalog_media');
            if(prepared.upload?.bucket!=='foreverlink-catalog'||(prepared.thumbnail&&prepared.thumbnail.bucket!=='foreverlink-catalog'))fail(502,'INVALID_UPLOAD','The catalogue upload destination is not available.');
            const files=storage();
            const [primary,thumb]=await Promise.all([files.signUpload(prepared.upload),prepared.thumbnail&&files.signUpload(prepared.thumbnail)]);
            result={...primary,...(thumb?{thumbnail:thumb.upload}:{})};
          } else if(action.endsWith('.complete')) {
            const inspected=await rpc('admin.catalog.media.inspect',user,p,'fl_catalog_media');
            const files=storage();
            await Promise.all([files.verifyCatalog(inspected.upload),inspected.thumbnail&&files.verifyCatalog(inspected.thumbnail)]);
            result=await rpc(action,user,p,'fl_catalog_media');
            // The new cover is already committed. Cleanup failures must not turn a
            // successful replacement into an upload error; the editor offers retries.
            try {
              const pending=await rpc('admin.catalog.media.pending',user,{product_id:p.product_id},'fl_catalog_media');
              for(const item of pending.deletions??[]) {
                if(item.retired_at)continue;
                const deletion={product_id:p.product_id,upload_id:item.id};
                const hidden=await rpc('admin.catalog.media.delete',user,deletion,'fl_catalog_media');
                if(hidden.retained)continue;
                await storage().remove(hidden.paths??[]);
                await rpc('admin.catalog.media.deleted',user,deletion,'fl_catalog_media');
              }
            } catch { /* Deleting records remain available for an administrator retry. */ }
          } else if(action.endsWith('.delete')||action.endsWith('.purge')) {
            // Hide first. A failed storage call leaves a retryable deleting record.
            const deletion=action.endsWith('.purge')?{...p,_released_snapshot_at:await releasedCoverSnapshot(user,p)}:p;
            const prepared=await rpc('admin.catalog.media.delete',user,deletion,'fl_catalog_media');
            if(prepared.retained)result={product:prepared.product};
            else {
              try {await storage().remove(prepared.paths??[]);}
              catch {fail(502,'STORAGE_UNAVAILABLE','The image was hidden, but its stored file could not be removed. Please retry deletion.');}
              result=await rpc('admin.catalog.media.deleted',user,p,'fl_catalog_media');
            }
          } else result=await rpc(action,user,p,'fl_catalog_media');
        } else if(action==='uploads.complete') {
          const inspected=await rpc('uploads.inspect',user,p);await storage().verify(inspected.upload);result=await rpc(action,user,p);
        } else if(action==='uploads.prepare') {const prepared=await rpc(action,user,p);result=await storage().signUpload(prepared.upload);}
        else if(action==='uploads.read') {const prepared=await rpc(action,user,p);result=await storage().signRead(prepared.upload);}
        else if(['reviews.list','reviews.featured','reviews.helpful'].includes(action))result=await rpc(action,user,p,'fl_reviews');
        else if(['admin.operations','admin.settings.update'].includes(action))result=await rpc(action,user,p,'fl_operations');
        else if(action==='admin.delivery.whatsapp_task') {
          const {message,...taskRequest}=p;
          const task=await rpc(action,user,taskRequest);
          try {result=p.intent==='qr'?await manualWhatsAppQr(task,fetcher):manualWhatsAppTaskResponse(task,p.intent==='open',typeof message==='string'?message:undefined);}
          catch(error) {
            if(error instanceof NotificationError)fail(409,'WHATSAPP_TASK_UNAVAILABLE',error.message);
            throw error;
          }
        }
        else result=await rpc(action==='checkout.create'?'orders.draft':action==='personalizations.pin'?'orders.pin.update':action,user,p);
        if(action==='admin.delivery.reconcile'&&p.outcome==='accepted'&&result?.channel&&p.provider_reference) {
          try {await rpc('notification.replay',null,{channel:result.channel,provider_reference:p.provider_reference},'fl_delivery');} catch { /* Scheduled inbox sweep retries correlation. */ }
        }
        if(code)result={...result,code};
        if(action==='catalog.list') {
          const channels=notificationChannels(env);
          result={...result,capabilities:{payments_enabled:paymentsEnabled,...(paymentsEnabled?{payments_mode:payments.mode}:{}),coupons_enabled:couponsEnabled,guest_checkout_enabled:paymentsEnabled&&result.capabilities?.guest_checkout_enabled===true,free_claims_enabled:result.capabilities?.free_claims_enabled===true&&channels.includes('email'),artifacts_enabled:result.capabilities?.artifacts_enabled===true,delivery_channels:{email:channels.includes('email'),whatsapp:channels.includes('whatsapp')}}};
        }
      }
      return Response.json({data:result},{headers});
    } catch(error) {
      const safe=error instanceof ApiError?error:new ApiError(500,'INTERNAL_ERROR','The request could not be completed. Please try again.');
      return Response.json({error:{code:safe.code,message:safe.message}},{status:safe.status,headers});
    }
  };
}
