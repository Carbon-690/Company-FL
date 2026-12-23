import { isStoryGift, storyComplete, storyKeys, storyWriting } from './story-gifts.ts';
import { fail, object, validateGiftPin, type Payload } from './validation.ts';
import { isGiftToken, isShortGiftToken } from './gift-token.ts';

type Rpc=(action:string,actor:string|null,payload?:Payload)=>Promise<any>;
type GiftDeps={rpc:Rpc;storageBase:string;serviceKey:string;fetcher:typeof fetch};
const encoder=new TextEncoder();
const hex=(b:ArrayBuffer)=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');
export const giftHash=async(s:string)=>hex(await crypto.subtle.digest('SHA-256',encoder.encode(s)));
export const giftSecret=()=>hex(crypto.getRandomValues(new Uint8Array(32)).buffer);
const capability=(s:unknown)=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s)?s:fail(400,'INVALID_REQUEST','A complete gift capability is required.');
const uuid=(s:unknown)=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(s)?s:fail(400,'INVALID_REQUEST','A valid media identifier is required.');
function authorized(result:any) {
  if(!result||result.denied) {
    if(result?.reason==='rate_limited')fail(429,'TOO_MANY_ATTEMPTS','Too many attempts. Please wait before trying again.');
    fail(404,'GIFT_UNAVAILABLE','This gift is unavailable or access has expired.');
  }
  return result;
}
async function body(request:Request,keys:string[]) {
  const reader=request.body?.getReader();if(!reader)fail(400,'INVALID_REQUEST','A JSON body is required.');
  const chunks:Uint8Array[]=[];let length=0;
  while(true){const {value,done}=await reader!.read();if(done)break;length+=value.length;if(length>8192){await reader!.cancel();fail(413,'REQUEST_TOO_LARGE','Gift request is too large.');}chunks.push(value);}
  const bytes=new Uint8Array(length);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  let parsed:Payload;try{parsed=object(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));}catch{fail(400,'INVALID_REQUEST','A valid JSON body is required.');}
  if(Object.keys(parsed!).some(k=>!keys.includes(k)))fail(400,'INVALID_REQUEST','Unexpected gift request fields.');
  return parsed!;
}
async function verifyPin(pin:string,encoded:string) {
  const match=/^pbkdf2-sha256\$600000\$([a-f0-9]{32})\$([a-f0-9]{64})$/.exec(encoded);
  if(!match)fail(503,'GIFT_UNAVAILABLE','This gift cannot be opened right now.');
  const salt=Uint8Array.from(match![1].match(/../g)!,v=>parseInt(v,16));
  const key=await crypto.subtle.importKey('raw',encoder.encode(pin),'PBKDF2',false,['deriveBits']);
  const actual=hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},key,256));
  let difference=0;for(let i=0;i<actual.length;i++)difference|=actual.charCodeAt(i)^match![2].charCodeAt(i);
  if(difference!==0)fail(401,'PIN_INVALID','That PIN does not match. Please try again.');
}
export const productTemplateKeys = ['hold-me-close','promises-i-made','warm-of-kiss','melody-secret','valentine-edition','night-sky-love','our-evening','miles-apart',...storyKeys] as const;
export const supportedGiftTemplate = (key:unknown,version:unknown) => version===2&&productTemplateKeys.includes(key as typeof productTemplateKeys[number]);
const calendarDate=(value:unknown)=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(`${value}T00:00:00Z`))&&new Date(`${value}T00:00:00Z`).toISOString().slice(0,10)===value;
function projection(result:any,session:string,api:URL) {
  authorized(result);
  if(result.preview===true)fail(404,'GIFT_UNAVAILABLE','This gift is unavailable or access has expired.');
  if(!supportedGiftTemplate(result.template_key,result.template_version)||!Number.isFinite(Date.parse(result.expires_at))||Date.parse(result.expires_at)<=Date.now())fail(404,'GIFT_UNAVAILABLE','This gift version is unavailable.');
  const p=object(result.payload),key=result.template_key;
  const bad=()=>fail(502,'GIFT_UNAVAILABLE','Gift content is temporarily unavailable.');
  const text=(name:string,max:number,required=true)=>{const value=p[name];if(value===undefined&&!required)return undefined;if(typeof value!=='string'||[...value].length>max||(required&&!value.trim()))return bad();return value;};
  const media=(item:any)=>item?{id:uuid(item.id),url:`${api.origin}${api.pathname}/media/${uuid(item.id)}?session=${session}`}:null;
  const photos=()=>{if(!Array.isArray(p.photos)||(key!=='hold-me-close'&&p.photos.length!==5)||new Set(p.photos.map((x:any)=>x?.id)).size!==p.photos.length)return bad();return p.photos.map(media);};
  let payload:Record<string,unknown>;
  if(key==='warm-of-kiss')payload={photos:photos()};
  else if (isStoryGift(key)) {
    const { pin_hash: _pin, owner_email: _owner, ...content } = p;
    // Some earlier Birthday Picnic gifts have no age.
    if (!storyComplete(key, content, true)) return bad();
    const writing = storyWriting(key, content);
    if (writing.questions) {
      // The SQL contract allows whitespace for optional text. Keep the same
      // empty-state behaviour as the editor for older or imported drafts.
      writing.questions = writing.questions.map(q => q.reaction && !q.reaction.trim() ? { ...q, reaction: '' } : q);
      if (writing.closing_note && !writing.closing_note.trim()) writing.closing_note = '';
    }
    const ids = new Set<string>();
    const file = (item: any, types: string[]) => {
      const entry = result.uploads?.find((f: any) => f.id === item?.id);
      if (!entry || ids.has(entry.id) || !types.includes(entry.content_type)) return bad();
      ids.add(entry.id);
      return media(entry);
    };
    payload = {
      recipient: p.recipient, sender: p.sender, ...writing,
      ...(p.message !== undefined && { message: p.message }),
      ...(Array.isArray(p.photos) && {
        photos: p.photos.map(f => file(f, ['image/jpeg', 'image/png', 'image/webp'])), captions: p.captions,
      }),
      ...(Array.isArray(p.music) && p.music.length && {
        [key === 'birthday-picnic' ? 'voice' : 'music']: p.music.map(f => file(f, ['audio/mpeg'])),
      }),
    };
  }
  else if(key==='miles-apart') {
    const list=(name:string,n:number,limit:number)=>{
      const a=p[name];
      if(!Array.isArray(a)||a.length!==n||a.some(s=>typeof s!=='string'||!s.trim()||[...s].length>limit))return bad();
      return a;
    };
    const count=(name:string)=>{
      const s=text(name,5);
      if(!s||!/^(0|[1-9][0-9]{0,4})$/.test(s))return bad();
      return s;
    };
    if(!Array.isArray(p.promises)||p.promises.length<1||p.promises.length>5||
       !Array.isArray(p.album)||p.album.length<3||p.album.length>5||
       p.album.some(s=>!['upload','date','car','goodbye','last'].includes(s))||
       !Array.isArray(p.photos)||p.photos.length!==p.album.filter(s=>s==='upload').length||
       (p.music!==undefined&&(!Array.isArray(p.music)||p.music.length>1)))return bad();
    const ids=new Set<string>();
    const file=(id:unknown,types:string[])=>{
      const entry=result.uploads?.find((f:any)=>f.id===id);
      if(!entry||ids.has(entry.id)||!types.includes(entry.content_type))return bad();
      ids.add(entry.id);
      return media(entry)!;
    };
    const images=['image/jpeg','image/png','image/webp'];
    const attachment=p.attachment===undefined?null:file(p.attachment,[...images,'application/pdf']);
    payload={recipient:text('recipient',32),sender:text('sender',32),heading:text('heading',32),
      days_until:count('days_until'),days_together:count('days_together'),album:p.album,
      photos:p.photos.map(f=>file(f?.id,images)),captions:list('captions',p.album.length,32),notes:list('notes',p.album.length,140),
      ...(attachment?{attachment:{...attachment,pdf:result.uploads.find((f:any)=>f.id===attachment.id).content_type==='application/pdf'}}:{}),
      ...(Array.isArray(p.music)&&p.music.length?{music:p.music.map(f=>file(f?.id,['audio/mpeg']))}:{}),
      final_message:text('final_message',240),promises:list('promises',p.promises.length,100),message:text('message',3000)};
  }
  else if(key==='our-evening') {
    const list=(name:string,count:number,limit:number)=>{
      const values=p[name];
      if(!Array.isArray(values)||values.length!==count||values.some(value=>typeof value!=='string'||!value.trim()||[...value].length>limit))return bad();
      return values;
    };
    const times=list('times',5,5);
    if(times.some((time:string)=>!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(time))||
       !Array.isArray(p.photos)||p.photos.length!==3||p.photos.some((photo:any)=>!photo?.id)||
       new Set(p.photos.map((photo:any)=>photo.id)).size!==3)return bad();
    const photoIds = p.photos.map((photo:any)=>photo.id);
    if(p.music!==undefined && (!Array.isArray(p.music)||p.music.length>1||
       p.music.some((song:any)=>!song?.id||photoIds.includes(song.id))))return bad();
    payload={recipient:text('recipient',32),sender:text('sender',32),messages:list('messages',5,100),times,
      ...(p.music?.length ? {music:p.music.map(media)} : {}),
      photos:p.photos.map(media),captions:list('captions',3,32),notes:list('notes',3,240),
      message:text('message',3000),promises:list('promises',3,140),final_message:text('final_message',160)};
  }
  else if(key==='night-sky-love') {
    if(!Array.isArray(p.photos)||p.photos.length<1||p.photos.length>8||p.photos.some((photo:unknown)=>!photo)||
       new Set(p.photos.map((photo:any)=>photo.id)).size!==p.photos.length)return bad();
    const dates=p.dates===undefined?[]:p.dates;
    if(!Array.isArray(dates)||dates.length>12||dates.some(date=>!calendarDate(date)||date.startsWith('0000')))return bad();
    payload={recipient:text('recipient',120),story:text('story',4000),photos:p.photos.map(media),dates};
  }
  else if(key==='promises-i-made') {
    if(!Array.isArray(p.promises)||p.promises.length!==5||p.promises.some((v:unknown)=>typeof v!=='string'||!v.trim()||[...v].length>1000))return bad();
    payload={recipient:text('recipient',120),promises:p.promises,photos:photos()};
  } else if(key==='melody-secret') {
    const instagram=text('instagram',30,false);
    if(instagram&&!/^[A-Za-z0-9._]+$/.test(instagram))return bad();
    if(!Array.isArray(p.music)||p.music.length>2||new Set(p.music.map((x:any)=>x?.id)).size!==p.music.length)return bad();
    payload={recipient:text('recipient',120),message:text('message',10000),...(instagram?{instagram}:{}),music:p.music.map(media)};
  } else {
    payload={recipient:text('recipient',120),sender:text('sender',120),message:text('message',10000),photos:photos()};
    const final=text('final_message',1000,false);if(final!==undefined)payload.final_message=final;
    if(key==='hold-me-close')payload.music=media(p.music);
    else {
      for(const name of ['first_meeting','first_date','proposal_date']){if(!calendarDate(p[name]))return bad();payload[name]=p[name];}
      payload.promise=text('promise',1000);payload.bucket_list=text('bucket_list',2000);
      for(const name of ['first_meeting_note','first_date_note','proposal_note']) {
        const note=text(name,240,false)?.trim();
        if(note)payload[name]=note;
      }
      if(p.bucket_list_extra!==undefined) {
        if(!Array.isArray(p.bucket_list_extra)||p.bucket_list_extra.length>2||
           p.bucket_list_extra.some(item=>typeof item!=='string'||!item.trim()||[...item].length>2000))return bad();
        payload.bucket_list_extra=p.bucket_list_extra;
      }
    }
  }
  // Published v2 renderers expect this field when opening a recipient link.
  return {session,expires_at:result.expires_at,preview:false,template_key:key,template_version:result.template_version,payload};
}
/** Recipient capabilities are separate from Supabase account JWTs. */
export function giftService({rpc,storageBase,serviceKey,fetcher}:GiftDeps) {
  return async(request:Request,path:string,headers:Record<string,string>)=>{
    const url=new URL(request.url);
    const api=new URL(`${storageBase}/functions/v1/foreverlink-api/gift`);
    if(path.endsWith('/gift/open')||path.endsWith('/gift/session')) {
      if(request.method!=='POST')fail(405,'METHOD_NOT_ALLOWED','Use POST for this gift request.');
      let session:string,result:any,requestedTemplate:string|undefined;
      if(path.endsWith('/open')) {
        const p=await body(request,['token','pin','template_key','template_version']);
        const token=isGiftToken(p.token)?p.token:fail(400,'INVALID_REQUEST','A complete gift capability is required.');
        if(!supportedGiftTemplate(p.template_key,p.template_version))fail(400,'INVALID_REQUEST','This gift template version is unsupported.');
        if(p.pin!==undefined)validateGiftPin(p.pin);
        requestedTemplate=String(p.template_key);
        const shortToken=isShortGiftToken(token);
        const share=shortToken?{_short_token:token}:{_share_hash:await giftHash(token)};
        const common={...share,_template_key:p.template_key,_template_version:p.template_version};
        // Short lookups without a Cloudflare client address spend a shared fallback budget.
        const forwardedClient=shortToken?null:request.headers.get('x-forwarded-for')?.split(',')[0];
        const client=request.headers.get('cf-connecting-ip')||forwardedClient||'unavailable';
        const inspected=authorized(await rpc('recipient.inspect',null,{...common,_client_hash:await giftHash(client)}));
        if(inspected.pin_hash&&p.pin===undefined)return Response.json({data:{pin_required:true}},{headers});
        if(inspected.pin_hash)await verifyPin(p.pin as string,inspected.pin_hash);
        session=giftSecret();result=await rpc('recipient.open',null,{...common,_epoch:inspected.epoch,_pin_hash:inspected.pin_hash??null,_session_hash:await giftHash(session)});
      } else {
        const p=await body(request,['session']);session=capability(p.session);result=await rpc('recipient.session',null,{_session_hash:await giftHash(session)});
      }
      if(requestedTemplate&&result.template_key!==requestedTemplate)fail(404,'GIFT_UNAVAILABLE','This gift version is unavailable.');
      return Response.json({data:projection(result,session,api)},{headers});
    }
    const match=/\/gift\/media\/([^/]+)$/.exec(path);
    if(!match)fail(404,'NOT_FOUND','Gift API route not found.');
    if(!['GET','HEAD'].includes(request.method))fail(405,'METHOD_NOT_ALLOWED','Use GET for gift media.');
    const id=uuid(match![1]),session=capability(url.searchParams.get('session'));
    if([...url.searchParams.keys()].some(k=>k!=='session')||url.searchParams.getAll('session').length!==1)fail(400,'INVALID_REQUEST','Invalid media capability.');
    const range=request.headers.get('range');if(range&&(!/^bytes=(?:\d{1,12}-\d{0,12}|-\d{1,12})$/.test(range)))fail(416,'INVALID_RANGE','Only a single byte range is supported.');
    const result=authorized(await rpc('recipient.media',null,{_session_hash:await giftHash(session),upload_id:id}));
    const upload=result.upload;
    if(upload?.id!==id||upload.bucket!=='foreverlink-private'||!new RegExp(`^orders/[a-f0-9-]{36}/${id}$`).test(upload.path)||!['image/jpeg','image/png','image/webp','audio/mpeg','audio/mp4','application/pdf'].includes(upload.content_type))fail(502,'GIFT_UNAVAILABLE','This media cannot be opened.');
    const storageHeaders:Record<string,string>={apikey:serviceKey,authorization:`Bearer ${serviceKey}`};if(range)storageHeaders.range=range;
    const upstream=await fetcher(`${storageBase}/storage/v1/object/authenticated/${upload.bucket}/${upload.path}`,{method:request.method,headers:storageHeaders,redirect:'error',signal:AbortSignal.timeout(30000)});
    if(upstream.status===416)return new Response(null,{status:416,headers:{...headers,'cache-control':'private, no-store',...(upstream.headers.get('content-range')?{'content-range':upstream.headers.get('content-range')!}:{})}});
    if(!upstream.ok||![200,206].includes(upstream.status))fail(404,'GIFT_UNAVAILABLE','This media is unavailable.');
    const outgoing:Record<string,string>={...headers,'content-type':upload.content_type,'cache-control':'private, no-store','accept-ranges':'bytes','referrer-policy':'no-referrer','content-disposition':upload.content_type==='application/pdf'?'attachment; filename="gift.pdf"':'inline','access-control-expose-headers':'Content-Range, Content-Length, Accept-Ranges'};
    for(const key of ['content-length','content-range']){const value=upstream.headers.get(key);if(value)outgoing[key]=value;}
    return new Response(upstream.body,{status:upstream.status,headers:outgoing});
  };
}
