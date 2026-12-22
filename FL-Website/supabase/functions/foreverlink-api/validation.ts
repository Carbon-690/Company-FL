import { coverMaxEdge, coverThumbnailEdge } from '../_shared/webp.ts';

export type Payload = Record<string, unknown>;
export class ApiError extends Error {
  status:number; code:string;
  constructor(status:number,code:string,message:string) { super(message); this.status=status; this.code=code; }
}
export const fail=(status:number,code:string,message:string):never=>{throw new ApiError(status,code,message);};
export function validateGiftPin(value:unknown): asserts value is string {
  if(typeof value!=='string'||!/^[0-9]{4}$/.test(value)) fail(400,'INVALID_REQUEST','PIN must contain exactly 4 digits.');
}
const couponFields = ['code','campaign','notes','product_id','product_ids','categories','discount_kind','discount_bps',
  'value_minor','minimum_minor','cap_minor','audience','customer_emails','starts_at','ends_at','redemption_limit','account_limit'];

export const fields:Record<string,string[]>={
  'gifts.prepare':['order_id'],'gifts.link':['order_id'],
  'delivery.update':['order_id','delivery','request_key'],'delivery.resend':['order_id','channel','request_key'],
  'admin.delivery.consent':['order_id','evidence'],
  'admin.delivery.mark_sent':['job_id'],
  'admin.delivery.whatsapp_queue':['summary'],
  'admin.delivery.link_sent':['job_id'],
  'admin.delivery.whatsapp_task':['job_id','intent','message'],
  'admin.delivery.reconcile':['job_id','outcome','provider_reference','accepted_at','evidence'],
  'catalog.list':[], 'orders.list':[], 'orders.get':['order_id'], 'orders.draft':['product_id','request_key','personalization','delivery'], 'orders.cancel':['order_id'],
  'checkout.create':['product_id','request_key','personalization','delivery'], 'checkout.status':['order_id'],
  'checkout.resume':['order_id'], 'checkout.claim':['order_id'], 'checkout.delivery':['order_id','delivery','request_key'],
  'personalizations.get':['order_id'],'personalizations.update':['order_id','data','schema_version','pin'],'personalizations.lock':['order_id'], 'personalizations.pin':['order_id','pin'],
  'uploads.prepare':['order_id','filename','content_type','size_bytes'],'uploads.complete':['order_id','upload_id'],'uploads.read':['order_id','upload_id'],'uploads.delete':['order_id','upload_id'],
  'transfers.create':['order_id'],'transfers.redeem':['code'],'transfers.revoke':['order_id'],
  'reviews.list':['product_id','limit','offset'],'reviews.featured':['limit'],'reviews.eligible':['product_id'],'reviews.eligibility':['product_id'],'reviews.mine':[],'reviews.create':['order_id','rating','body'],'reviews.delete':['review_id'],'reviews.helpful':['review_id'],
  'profile.update':['username','display_name','whatsapp_number'],
  'custom.create':['request_key','terms_version','accepted','brief'],'custom.cancel':['ticket_id','reason'],'custom.accept_quote':['ticket_id','quote_version'],'custom.approve':['ticket_id','approval_note'],
  'custom.notifications.update':['ticket_id','channels','delivery'],
  'support.create':['request_key','subject','message','email','order_reference'],'support.list':[],
  'admin.status':[],'admin.overview':[],
  'admin.catalog.create':['slug','title','price_minor','currency','published','template_key','tagline','head_description','sub_description','personalization_description','demo_url','feature_badges','search_keywords','categories','detail_steps','hosting_months','template_version','position','catalog_label'],
  'admin.catalog.remove':['product_id'],
  'admin.catalog.reorder':['expected_order','product_ids'],
  'admin.catalog.media.prepare':['product_id','filename','content_type','size_bytes','width','thumbnail'],
  'admin.catalog.media.complete':['product_id','upload_id'],
  'admin.catalog.media.update':['product_id','images'],
  'admin.catalog.media.delete':['product_id','upload_id'],
  'admin.catalog.media.purge':['product_id','upload_id'],
  'admin.catalog.media.pending':['product_id'],
  'admin.catalog.update':['product_id','slug','title','price_minor','currency','published','template_key','tagline','head_description','sub_description','personalization_description','image_url','image_alt','demo_url','feature_badges','search_keywords','categories','detail_steps','hosting_months','template_version','position','catalog_label'],
  'admin.custom.quote':['ticket_id','scope','revision_terms','amount_minor','currency','hosting_months'],'admin.custom.start':['ticket_id'],'admin.custom.approve':['ticket_id','approval_note'],
  'admin.custom.attach':['ticket_id','artifact_url'],'admin.custom.release':['ticket_id'],'admin.custom.cancel':['ticket_id','reason'],
  'admin.support.update':['request_id','status'],'admin.members.list':[],'admin.members.lookup':['email'],'admin.members.add':['user_id'],
  'admin.reviews.list':[],'admin.reviews.feature':['review_id','is_featured'],'admin.operations':[],'admin.jobs.retry':['job_id'],
  'admin.settings.update':['busy_period','registered_free_enabled'],
  'payments.status':['order_id'],'payments.begin':['order_id','purpose'],'payments.verify':['order_id','purpose','razorpay_order_id','razorpay_payment_id','razorpay_signature'],
  'coupons.preview':['code','product_id'], 'coupons.quote':['code','product_id','order_id'], 'coupons.start':['code','order_id','original_amount_minor','amount_minor'], 'coupons.status':['order_id'],
  'admin.coupons.list':[], 'admin.coupons.create':couponFields, 'admin.coupons.update':['coupon_id','revision',...couponFields],
  'admin.coupons.archive':['coupon_id','archived'], 'admin.coupons.set_active':['coupon_id','active'],
  'admin.coupons.delete':['coupon_id','revision'],
};
export const publicActions=new Set(['catalog.list','reviews.list','reviews.featured','checkout.status','coupons.preview']);
// These actions still require either a verified account or an order capability.
// SQL authorizes the exact order; a guest token never grants account/admin access.
export const guestActions=new Set(['checkout.create','checkout.resume','checkout.delivery','orders.cancel','personalizations.get','personalizations.update','personalizations.lock','uploads.prepare','uploads.complete','uploads.read','uploads.delete','delivery.update','delivery.resend','payments.begin','payments.status','payments.verify','gifts.prepare','gifts.link']);
export function object(value:unknown):Payload {
  if(!value||typeof value!=='object'||Array.isArray(value)) fail(400,'INVALID_REQUEST','A JSON object is required.'); return value as Payload;
}
function untrusted(value:unknown,depth=0) {
  if(depth>12) fail(400,'INVALID_REQUEST','Request nesting is too deep.');
  if(Array.isArray(value)) { for(const entry of value) untrusted(entry,depth+1); return; }
  if(value&&typeof value==='object') for(const [key,entry] of Object.entries(value)) {
    if(key.startsWith('_')||['__proto__','prototype','constructor'].includes(key)) fail(400,'INVALID_REQUEST','Reserved fields are not accepted.'); untrusted(entry,depth+1);
  }
}
export function text(value:unknown,label:string,max:number,required=true):string {
  if((value===undefined||value===null)&&!required) return '';
  if(typeof value!=='string') fail(400,'INVALID_REQUEST',`${label} must be text.`);
  const result=(value as string).trim(); if((required&&!result)||[...result].length>max) fail(400,'INVALID_REQUEST',`${label} is missing or too long.`); return result;
}
function email(value:unknown,required=false) {
  const result=text(value,'Email',254,required).toLowerCase();
  if(result&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result)) fail(400,'INVALID_REQUEST','Enter a valid email address.'); return result;
}
export const uploadMimes:Record<string,number>={'image/jpeg':10*1024*1024,'image/png':10*1024*1024,'image/webp':10*1024*1024,'audio/mpeg':20*1024*1024,'video/mp4':30*1024*1024,'application/pdf':10*1024*1024};
export function normalize(action:string,input:Payload):Payload {
  untrusted(input); if(Object.keys(input).some(key=>!fields[action].includes(key))) fail(400,'INVALID_REQUEST','Unexpected request fields.');
  const p={...input};
  if(action==='reviews.helpful'&&!p.review_id)fail(400,'INVALID_REQUEST','Choose a review.');
  for(const key of ['order_id','ticket_id','upload_id','review_id','user_id','job_id']) if(p[key]!==undefined&&!/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(String(p[key]))) fail(400,'INVALID_REQUEST','A valid record identifier is required.');
  if(['coupons.preview','coupons.quote','coupons.start','admin.coupons.create','admin.coupons.update'].includes(action)) {
    const code=text(p.code,'Coupon code',40);
    if(!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,39}$/.test(code))fail(400,'INVALID_REQUEST','Use letters, digits, hyphens or underscores for the coupon code.');
    p.code=code.toUpperCase();
  }
  if(action==='coupons.preview')p.product_id=text(p.product_id,'Product',80);
  if(action==='coupons.quote') {
    if((p.order_id===undefined)===(p.product_id===undefined)||p.order_id!==undefined&&typeof p.order_id!=='string')fail(400,'INVALID_REQUEST','Choose one product or saved order.');
    if(p.product_id!==undefined)p.product_id=text(p.product_id,'Product',80);
  }
  if(['coupons.start','coupons.status'].includes(action)&&typeof p.order_id!=='string')fail(400,'INVALID_REQUEST','Choose a saved order.');
  if(action==='coupons.start'&&(!Number.isSafeInteger(p.original_amount_minor)||!Number.isSafeInteger(p.amount_minor)
    ||Number(p.original_amount_minor)<1||Number(p.amount_minor)<0||Number(p.amount_minor)>Number(p.original_amount_minor)))fail(400,'INVALID_REQUEST','Review the current coupon amount before continuing.');
  if (['admin.coupons.create','admin.coupons.update'].includes(action)) normalizeOffer(p);
  if (['admin.coupons.update','admin.coupons.set_active','admin.coupons.archive','admin.coupons.delete'].includes(action)) {
    if (typeof p.coupon_id !== 'string' || !/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(p.coupon_id)
      || action.endsWith('.archive') && typeof p.archived !== 'boolean'
      || action.endsWith('.set_active') && typeof p.active !== 'boolean'
      || (action.endsWith('.update') || action.endsWith('.delete')) && !positiveInt(p.revision)) fail(400,'INVALID_REQUEST','Choose a valid coupon and action.');
  }
  if(p.request_key!==undefined) { p.request_key=text(p.request_key,'Request key',128); if(String(p.request_key).length<8) fail(400,'INVALID_REQUEST','A valid request key is required.'); }
  if(p.delivery!==undefined) {
    const d=object(p.delivery); if(Object.keys(d).some(k=>!['email','whatsapp'].includes(k))) fail(400,'INVALID_REQUEST','Unexpected contact fields.');
    const mail=email(d.email),phone=text(d.whatsapp,'WhatsApp number',32,false).replace(/[\s().-]/g,'');
    if(phone&&!/^\+[1-9][0-9]{7,14}$/.test(phone)) fail(400,'INVALID_REQUEST','Enter a valid international WhatsApp number.'); p.delivery={...(mail?{email:mail}:{}),...(phone?{whatsapp:phone}:{})};
  }
  if(action==='custom.notifications.update') {
    if(!Array.isArray(p.channels)||p.channels.length>2||new Set(p.channels).size!==p.channels.length||p.channels.some(c=>!['email','whatsapp'].includes(String(c)))) fail(400,'INVALID_REQUEST','Choose email, WhatsApp, or no notification.');
    const d=object(p.delivery); for(const channel of p.channels as string[]) if(!d[channel]) fail(400,'INVALID_REQUEST','Add a valid destination for every selected channel.');
  }
  if(action==='delivery.update'||action==='delivery.resend'||action==='checkout.delivery') {
    if(!p.order_id||(action!=='checkout.delivery'&&!p.request_key))fail(400,'INVALID_REQUEST','An order and request key are required.');
    if(action!=='delivery.resend'&&(!p.delivery||Object.keys(object(p.delivery)).length===0))fail(400,'INVALID_REQUEST','Choose at least one valid delivery contact.');
    if(action==='delivery.resend'&&!['email','whatsapp'].includes(String(p.channel)))fail(400,'INVALID_REQUEST','Choose email or WhatsApp.');
  }
  if(action==='admin.delivery.consent'||action==='admin.delivery.reconcile') {
    if(action==='admin.delivery.consent'&&!p.order_id)fail(400,'INVALID_REQUEST','Choose an order.');
    p.evidence=text(p.evidence,'Evidence reference',500);
    if(String(p.evidence).length<10)fail(400,'INVALID_REQUEST','Record a meaningful evidence reference.');
    if(action==='admin.delivery.reconcile') {
      if(!p.job_id||!['accepted','not_sent'].includes(String(p.outcome)))fail(400,'INVALID_REQUEST','Choose the job and a verified provider outcome.');
      if(p.outcome==='accepted') {
        p.provider_reference=text(p.provider_reference,'Provider reference',300);
        const at=text(p.accepted_at,'Acceptance time',50);
        if(!Number.isFinite(Date.parse(at))||Date.parse(at)>Date.now()+60000)fail(400,'INVALID_REQUEST','Enter a valid provider acceptance time.');
        p.accepted_at=new Date(at).toISOString();
      } else if(p.provider_reference!==undefined||p.accepted_at!==undefined)fail(400,'INVALID_REQUEST','An unsent outcome cannot include acceptance facts.');
    }
  }
  if(action==='admin.delivery.whatsapp_queue'&&p.summary!==undefined&&typeof p.summary!=='boolean')fail(400,'INVALID_REQUEST','Choose a valid queue view.');
  if(action==='admin.delivery.whatsapp_task'&&p.message!==undefined) {
    if(p.intent!=='open'||typeof p.message!=='string'||!p.message.trim()||p.message.length>600||/https?:\/\/|#gift=|[\u0000-\u0009\u000b-\u001f\u202a-\u202e\u2066-\u2069]/i.test(p.message))
      fail(400,'INVALID_REQUEST','Use up to 600 characters without links. The gift link is included automatically.');
    p.message=String(p.message).trim();
  }
  if(['admin.delivery.mark_sent','admin.delivery.link_sent'].includes(action)&&!p.job_id)fail(400,'INVALID_REQUEST','Choose a manual WhatsApp request.');
  if(action==='admin.delivery.whatsapp_task'&&(!p.job_id||(p.intent!=='review'&&p.intent!=='open'&&p.intent!=='qr')))fail(400,'INVALID_REQUEST','Choose a WhatsApp request and an action.');
  if(action==='custom.create') {
    if(p.accepted!==true) fail(400,'INVALID_REQUEST','Accept the custom request terms first.'); p.terms_version=text(p.terms_version,'Terms version',80); p.brief=text(p.brief,'Request brief',5000);
  }
  if(action==='support.create') {p.subject=text(p.subject,'Subject',140);p.message=text(p.message,'Message',3000);if(p.email!==undefined)p.email=email(p.email,true);if(p.order_reference!==undefined)p.order_reference=text(p.order_reference,'Order reference',100,false);}
  if(action==='orders.draft'||action==='checkout.create') {
    p.product_id=text(p.product_id,'Product',80);
    if(p.personalization!==undefined) {
      const d=object(p.personalization);if(Object.keys(d).some(k=>!['recipient','sender','message'].includes(k))) fail(400,'INVALID_REQUEST','Unexpected personalization fields.');
      p.personalization={recipient:text(d.recipient,'Recipient',120,false),sender:text(d.sender,'Sender',120,false),message:text(d.message,'Message',10000,false)};
    }
  }
  if(p.pin!==undefined&&p.pin!==null) validateGiftPin(p.pin);
  if(action==='personalizations.update') {object(p.data);if(!Number.isInteger(p.schema_version)||Number(p.schema_version)<1)fail(400,'INVALID_REQUEST','A valid personalization version is required.');}
  if(action==='uploads.prepare') {p.filename=text(p.filename,'File name',160);const mime=String(p.content_type);if(!Object.hasOwn(uploadMimes,mime)||!Number.isInteger(p.size_bytes)||Number(p.size_bytes)<1||Number(p.size_bytes)>uploadMimes[mime])fail(400,'INVALID_REQUEST','Choose a supported file within its size limit.');}
  if(action.startsWith('admin.catalog.media.')) {
    p.product_id=text(p.product_id,'Product',80);
    if(action.endsWith('.prepare')) {
      p.filename=text(p.filename,'File name',160);
      if(!['image/jpeg','image/png','image/webp'].includes(String(p.content_type))||!Number.isInteger(p.size_bytes)||Number(p.size_bytes)<1||Number(p.size_bytes)>5*1024*1024)fail(400,'INVALID_REQUEST','Choose a JPEG, PNG, or WebP image up to 5 MiB.');
      if(p.width!==undefined||p.thumbnail!==undefined) {
        const width=Number(p.width);
        if(p.content_type!=='image/webp'||!Number.isInteger(p.width)||width<1||width>coverMaxEdge)fail(400,'INVALID_REQUEST','Choose a WebP cover with valid dimensions.');
        if(p.thumbnail===undefined) {
          if(width>coverThumbnailEdge)fail(400,'INVALID_REQUEST','Prepare a storefront thumbnail for this cover.');
        } else {
          const thumb=object(p.thumbnail);
          if(Object.keys(thumb).some(key=>!['width','size_bytes'].includes(key))||!Number.isInteger(thumb.width)||Number(thumb.width)<1||Number(thumb.width)>coverThumbnailEdge||Number(thumb.width)>=width||!Number.isInteger(thumb.size_bytes)||Number(thumb.size_bytes)<1||Number(thumb.size_bytes)>5*1024*1024)fail(400,'INVALID_REQUEST','Choose a WebP thumbnail with a valid size.');
        }
      }
    } else if(action.endsWith('.update')) {
      if(!Array.isArray(p.images)||p.images.length>1)fail(400,'INVALID_REQUEST','A product has one cover image.');
      const seen=new Set<string>();
      p.images=(p.images as unknown[]).map(value=>{
        const item=object(value),id=String(item.id??'');
        if(Object.keys(item).some(k=>!['id','alt'].includes(k))||!/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(id)||seen.has(id.toLowerCase()))fail(400,'INVALID_REQUEST','Choose the current cover image.');
        if(typeof item.alt!=='string')fail(400,'INVALID_REQUEST','Image description must be text.');
        seen.add(id.toLowerCase());return {id,alt:text(item.alt,'Image description',300,false)};
      });
    } else if(!action.endsWith('.pending')&&!p.upload_id)fail(400,'INVALID_REQUEST','Choose a cover image.');
  }
  if(action==='custom.accept_quote'&&(!Number.isInteger(p.quote_version)||Number(p.quote_version)<1))fail(400,'INVALID_REQUEST','Refresh the current quote before accepting it.');
  if(action==='transfers.redeem') {p.code=text(p.code,'Transfer code',64).toLowerCase();if(!/^[a-f0-9]{64}$/.test(String(p.code)))fail(400,'INVALID_REQUEST','Enter a complete transfer code.');}
  if(action==='admin.members.lookup')p.email=email(p.email,true);
  if(action==='reviews.create') {if(!Number.isInteger(p.rating)||Number(p.rating)<1||Number(p.rating)>5)fail(400,'INVALID_REQUEST','Choose a rating from 1 to 5.');p.body=text(p.body,'Review',2000);}
  if(action==='admin.reviews.feature'&&typeof p.is_featured!=='boolean')fail(400,'INVALID_REQUEST','Choose whether to feature this review.');
  if(action==='admin.catalog.create') {
    p.title=text(p.title,'Gift title',160); p.slug=text(p.slug,'URL slug',100); p.template_key=text(p.template_key,'Gift template',100);
    if(!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(String(p.slug))||!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(String(p.template_key)))fail(400,'INVALID_REQUEST','Use lowercase letters, numbers and single hyphens for the URL slug and template.');
    for(const [key,max] of [['price_minor',1000000000],['hosting_months',120],['template_version',1000]] as const)if(p[key]!==undefined&&(!Number.isSafeInteger(p[key])||Number(p[key])<(key==='price_minor'?0:1)||Number(p[key])>max))fail(400,'INVALID_REQUEST','Enter a valid price, hosting period and template version.');
    if(p.currency!==undefined&&p.currency!=='INR')fail(400,'INVALID_REQUEST','Catalogue gifts use INR.');
    if(p.published!==undefined&&p.published!==false)fail(400,'INVALID_REQUEST','Create the gift as a draft before publishing it.');
  }
  if(action==='admin.catalog.remove') {
    p.product_id=text(p.product_id,'Gift',80);
    if(!/^[A-Za-z0-9_-]+$/.test(String(p.product_id)))fail(400,'INVALID_REQUEST','Choose a valid gift.');
  }
  if(action==='admin.catalog.reorder') {
    const previous=p.expected_order, next=p.product_ids;
    if(!Array.isArray(previous)||!Array.isArray(next)||previous.length<2||previous.length!==next.length
      ||previous.some(id=>typeof id!=='string'||!/^[A-Za-z0-9_-]{1,80}$/.test(id))) {
      return fail(400,'INVALID_REQUEST','Choose a valid store order.');
    }
    const remaining=new Set(previous);
    if(next.some(id=>!remaining.delete(id)))fail(400,'INVALID_REQUEST','Include each published gift exactly once.');
  }
  if(['admin.catalog.update','admin.catalog.create'].includes(action)&&p.catalog_label!==undefined&&p.catalog_label!==null&&(typeof p.catalog_label!=='string'||!['Trending','Most popular','New','Featured','Free'].includes(p.catalog_label)))fail(400,'INVALID_REQUEST','Choose a valid catalogue label or no label.');
  for(const key of ['limit','offset'])if(p[key]!==undefined&&(!Number.isInteger(p[key])||Number(p[key])<0||Number(p[key])>(key==='limit'?100:10000)))fail(400,'INVALID_REQUEST','Invalid page size.');
  return p;
}

function positiveInt(value: unknown) {
  return Number.isInteger(value) && Number(value) > 0 && Number(value) <= 2147483647;
}

function normalizeOffer(p: Payload) {
  const invalid = (message: string) => fail(400, 'INVALID_REQUEST', message);
  const selection = (key: string, label: string) => {
    const values = p[key] === undefined ? [] : p[key];
    if (!Array.isArray(values) || values.length > 250) return invalid(`Choose up to 250 entries for ${label}.`);
    return [...new Set(values.map(value => key === 'customer_emails' ? email(value, true) : text(value, label, 80)))];
  };
  p.campaign = text(p.campaign, 'Campaign', 100, false);
  p.notes = text(p.notes, 'Notes', 500, false);
  p.product_id = p.product_id == null ? null : text(p.product_id, 'Product', 80);
  const products = p.product_ids = selection('product_ids', 'Gifts');
  const categories = p.categories = selection('categories', 'Categories');
  if ([p.product_id, products.length, categories.length].filter(Boolean).length > 1) invalid('Choose gifts or categories.');
  const audience = p.audience = p.audience === undefined ? 'everyone' : text(p.audience, 'Customer eligibility', 20);
  const customers = p.customer_emails = selection('customer_emails', 'Customers');
  if (!['first','returning','everyone','selected'].includes(audience) || (audience === 'selected') !== Boolean(customers.length))
    invalid('Check the eligible customers.');
  const kind = p.discount_kind === undefined ? 'percent' : text(p.discount_kind, 'Discount type', 10);
  if (kind === 'percent') {
    if (!positiveInt(p.discount_bps) || Number(p.discount_bps) > 10000 || p.value_minor != null
      || p.cap_minor != null && !positiveInt(p.cap_minor)) invalid('Check the percentage and maximum discount.');
  } else if (!['amount','price'].includes(kind) || !positiveInt(p.value_minor) || p.discount_bps != null || p.cap_minor != null)
    invalid('Choose a discount type and a positive amount.');
  if (p.minimum_minor !== undefined && p.minimum_minor !== 0 && !positiveInt(p.minimum_minor)
    || p.redemption_limit !== null && !positiveInt(p.redemption_limit)
    || p.account_limit != null && !positiveInt(p.account_limit)) invalid('Check the price and usage limits.');
  for (const key of ['starts_at','ends_at']) {
    if (p[key] == null) continue;
    const date = text(p[key], 'Schedule', 40);
    if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d{1,3})?)?Z$/.test(date) || !Number.isFinite(Date.parse(date)))
      invalid('Choose a valid schedule.');
    p[key] = new Date(date).toISOString();
  }
  if (p.starts_at && p.ends_at && String(p.ends_at) <= String(p.starts_at)) invalid('Choose an end time after the start.');
}
