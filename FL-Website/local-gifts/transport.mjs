import { storyArtwork } from '../supabase/functions/foreverlink-api/gift-qr/story-artwork.ts';
import {createHash, createHmac, randomUUID} from 'node:crypto';
import {chmod, lstat, mkdir, open, readFile, rename, rm} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {giftTokenFromHash} from '../supabase/functions/foreverlink-api/gift-token.ts';

import {eveningArtworkUrl,milesArtworkUrl} from '../supabase/functions/foreverlink-api/gift-qr/evening-artwork.ts';

const queues = new Map();
const reply = (status,error) => Response.json({error},{status});
const fingerprint = value => createHash('sha256').update(canonical(value)).digest('hex');
const canonical = value => Array.isArray(value) ? `[${value.map(canonical).join(',')}]`
  : value && typeof value==='object' ? `{${Object.keys(value).sort().map(k=>`${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`
  : JSON.stringify(value);

function localBase(value,name) {
  let url;try{url=new URL(value);}catch{throw new Error(`${name} must be an HTTP loopback URL.`);}
  if(url.protocol!=='http:'||!['127.0.0.1','[::1]'].includes(url.hostname)||url.username||url.password||url.search||url.hash||url.pathname!=='/') {
    throw new Error(`${name} must be an HTTP loopback origin without a path or credentials.`);
  }
  return url.origin;
}

function address(value) {
  if(typeof value!=='string'||/[\r\n]/.test(value)) throw new Error('Invalid local email address.');
  const named=value.match(/^\s*(.*?)\s*<([^<>\s]+@[^<>\s]+)>\s*$/);
  const email=named?named[2]:value;
  if(!/^[^<>\s@]+@[^<>\s@]+$/.test(email))throw new Error('Invalid local email address.');
  return {...(named?.[1]?{Name:named[1].replace(/^"|"$/g,'')} : {}),Email:email};
}

/** Local-only injected fetch. Resend is captured by Mailpit; WhatsApp and all
 * delivery receipts are simulations. Provider credentials never reach a socket.
 * One runtime should own a state directory. Same-process callers serialize all
 * updates; crash recovery fails closed at the persisted send fence. */
export async function createLocalTransport({stateDir,supabaseUrl,mailpitUrl,fetcher=globalThis.fetch}) {
  const supabase=localBase(supabaseUrl,'supabaseUrl'),mailpit=localBase(mailpitUrl,'mailpitUrl');
  if(typeof stateDir!=='string'||!stateDir)throw new Error('A private local state directory is required.');
  const dir=resolve(stateDir),file=join(dir,'outbox.json');
  await mkdir(dir,{recursive:true,mode:0o700});
  if((await lstat(dir)).isSymbolicLink())throw new Error('The local state directory cannot be a symlink.');
  await chmod(dir,0o700);

  async function read() {
    try {
      const info=await lstat(file);
      if(!info.isFile()||info.isSymbolicLink())throw new Error('The local outbox must be a regular private file.');
      await chmod(file,0o600);
      const state=JSON.parse(await readFile(file,'utf8'));
      if(state.version!==1||!Array.isArray(state.messages)||!state.fail_next)throw new Error('The local outbox is invalid; refusing to reset it.');
      return state;
    } catch(error) {if(error.code==='ENOENT')return {version:1,messages:[],fail_next:{email:false,whatsapp:false}};throw error;}
  }
  async function save(state) {
    const temporary=join(dir,`.outbox-${randomUUID()}.tmp`);
    try {
      const handle=await open(temporary,'wx',0o600);
      try{await handle.writeFile(`${JSON.stringify(state,null,2)}\n`);await handle.sync();}finally{await handle.close();}
      await rename(temporary,file);
      const directory=await open(dir,'r');try{await directory.sync();}finally{await directory.close();}
    } finally {await rm(temporary,{force:true});}
  }
  function serialized(operation) {
    const work=(queues.get(file)??Promise.resolve()).then(async()=>operation(await read()));
    const tail=work.catch(()=>{});queues.set(file,tail);
    void tail.then(()=>{if(queues.get(file)===tail)queues.delete(file);});
    return work;
  }
  await serialized(async state=>{await save(state);});

  const accepted = message => Response.json(message.channel==='email'
    ? {id:message.provider_reference}
    : {messaging_product:'whatsapp',messages:[{id:message.provider_reference}]});

  async function provider(request,channel,url) {
    if(request.method!=='POST')return reply(405,'Local provider adapters require POST.');
    let body;
    try {
      const raw=await request.text();
      if(Buffer.byteLength(raw)>(channel==='email'?5:1)*1048576)return reply(413,'Local message is too large.');
      body=JSON.parse(raw);
      if(!body||typeof body!=='object'||Array.isArray(body))throw new Error();
      if(channel==='email') {
        if(!Array.isArray(body.to)||body.to.length!==1||typeof body.subject!=='string'||
          (typeof body.text!=='string'&&typeof body.html!=='string')||
          Object.keys(body).some(k=>!['from','to','subject','text','html','attachments'].includes(k)))throw new Error();
        if(body.attachments!==undefined) {
          const [card]=body.attachments;
          if(!Array.isArray(body.attachments)||body.attachments.length!==1||!card||
            Object.keys(card).some(k=>!['filename','content'].includes(k))||
            typeof card.filename!=='string'||!/^[a-z0-9-]+\.png$/.test(card.filename)||
            typeof card.content!=='string'||!card.content.startsWith('iVBORw0KGgo')||
            Buffer.from(card.content,'base64').toString('base64')!==card.content)throw new Error();
        } else if(Buffer.byteLength(raw)>1048576)return reply(413,'Local message is too large.');
        address(body.from);body.to.forEach(address);
      } else if(body.messaging_product!=='whatsapp'||body.type!=='template'||!/^\d+$/.test(body.to)||
        !body.template?.name||!Array.isArray(body.template.components))throw new Error();
    } catch {return reply(400,'Unsupported local notification payload.');}
    const key=request.headers.get('idempotency-key');
    if(channel==='email'&&(!key||key.length>300))return reply(400,'An email idempotency key is required.');
    return serialized(async state=>{
      const binding=fingerprint({url:url.href,body});
      let message=key?state.messages.find(m=>m.channel===channel&&m.idempotency_key===key):null;
      if(message) {
        if(message.binding!==binding)return reply(409,'This idempotency key is already bound to another message.');
        if(message.status==='accepted')return accepted(message);
        if(['sending','uncertain'].includes(message.status))return reply(503,'Local acceptance is uncertain; reconcile the inbox before retrying.');
      } else {
        const text=channel==='email'?(body.text??''):body.template.components
          .flatMap(c=>c.parameters??[]).filter(p=>p.type==='text').map(p=>p.text).join('\n');
        // Mailpit holds the attachment. Keep the full fingerprint for retries,
        // without copying megabytes of private image data into every state read.
        const stored=body.attachments?{...body,attachments:body.attachments.map(({filename})=>({filename}))}:body;
        message={id:randomUUID(),channel,idempotency_key:key,binding,body:stored,
          provider_reference:null,destination:channel==='email'?body.to[0]:body.to,
          to:channel==='email'?body.to:[body.to],text,html:channel==='email'?(body.html??null):null,
          gift_url:text.match(/https:\/\/[^\s<>"']+#gift=[^\s<>"']+/g)
            ?.find(link=>giftTokenFromHash(link.slice(link.indexOf('#gift='))))??null,
          created_at:new Date().toISOString(),accepted_at:null,status:'refused',
          simulated:channel==='whatsapp',label:channel==='email'?'Captured in local Mailpit':'SIMULATED WhatsApp — no message sent',
          phone_number_id:channel==='whatsapp'?url.pathname.split('/')[2]:null,receipt:null,receipt_at:null};
        state.messages.push(message);
      }
      if(state.fail_next[channel]) {
        state.fail_next[channel]=false;message.status='refused';await save(state);
        return new Response(JSON.stringify({error:'Simulated local refusal before acceptance.'}),{
          status:429,headers:{'content-type':'application/json','retry-after':'1'},
        });
      }
      message.status='sending';await save(state);
      if(channel==='email') {
        let response;
        try {
          // A new request deliberately drops the Resend Authorization header.
          response=await fetcher(`${mailpit}/api/v1/send`,{method:'POST',redirect:'error',
            signal:request.signal,headers:{'content-type':'application/json'},body:JSON.stringify({
              From:address(body.from),To:body.to.map(address),Subject:body.subject,Text:(body.text??'').replaceAll('https://foreverlink.online/view-gift#', 'http://127.0.0.1:5175/view-gift#'),
              // Mailpit can display unpublished covers without contacting the public site.
              // Keep the source notification, gift capability and send fingerprint unchanged.
              HTML:(body.html??'').replaceAll('https://foreverlink.online/view-gift#', 'http://127.0.0.1:5175/view-gift#')
                .replaceAll('src="https://foreverlink.online/assets/store/email-covers/',
                'src="http://127.0.0.1:5175/assets/store/email-covers/'),
              Attachments:body.attachments?.map(card=>({Filename:card.filename,Content:card.content,ContentType:'image/png'})),
              Headers:{'X-Forever-Link-Local-Id':message.id},Tags:['Forever Link local'],
            })});
        } catch {message.status='uncertain';await save(state);return reply(503,'Local inbox acceptance is uncertain; reconciliation is required.');}
        if(!response.ok) {
          const certain=response.status>=400&&response.status<500&&response.status!==408;
          message.status=certain?'refused':'uncertain';await save(state);
          return reply(certain?response.status:503,'Local inbox refused or could not confirm acceptance.');
        }
        const result=await response.json().catch(()=>null);
        if(typeof result?.ID!=='string'||!result.ID) {
          message.status='uncertain';await save(state);return reply(503,'Local inbox returned no acceptance ID; reconciliation is required.');
        }
        message.provider_reference=result.ID;
      } else message.provider_reference=`wamid.local.${message.id}`;
      message.status='accepted';message.accepted_at=new Date().toISOString();await save(state);
      return accepted(message);
    });
  }

  async function localFetch(input,init) {
    const request=new Request(input,init),url=new URL(request.url);
    if(url.username||url.password||url.hash)throw new Error('Local transport egress denied.');
    const story = Object.values(storyArtwork).find(art => art.url === url.href);
    if (request.method === 'GET' && story) {
      const blank = new URL('../../Digital-Artifacts/Dynamic-Hydrated-Artifacts/' + story.folder + url.pathname, import.meta.url);
      return new Response(await readFile(blank));
    }
    if(request.method==='GET'&&url.href===milesArtworkUrl) {
      const blank=new URL('../../Digital-Artifacts/Dynamic-Hydrated-Artifacts/Miles Apart/delivery/qr-663b6626aaf24df6.bin',import.meta.url);
      return new Response(await readFile(blank));
    }
    if(request.method==='GET'&&url.href===eveningArtworkUrl) {
      const blank=new URL('../../Digital-Artifacts/Dynamic-Hydrated-Artifacts/Our evening/delivery/qr-e06c7c44098e8600.bin',import.meta.url);
      return new Response(await readFile(blank));
    }
    if(url.href==='https://api.resend.com/emails')return provider(request,'email',url);
    if(url.origin==='https://graph.facebook.com'&&/^\/v\d+\.\d+\/\d+\/messages$/.test(url.pathname)&&!url.search) {
      return provider(request,'whatsapp',url);
    }
    const supabasePath=/^\/(auth|rest|storage|functions)\/v1(?:\/|$)/.test(url.pathname);
    const mailpitRead=request.method==='GET'&&(/^\/api\/v1\/(messages|search)$/.test(url.pathname)||
      /^\/api\/v1\/message\/[A-Za-z0-9_-]+(?:\/headers|\/raw)?$/.test(url.pathname));
    if((url.origin===supabase&&supabasePath)||(url.origin===mailpit&&mailpitRead)) {
      return fetcher(request,{redirect:'error'});
    }
    throw new Error('Local transport egress denied: only configured local Supabase and inbox reads are allowed.');
  }

  async function deliver(id,handler,env) {
    if(typeof handler!=='function')throw new Error('A local notification handler is required.');
    return serialized(async state=>{
      const message=state.messages.find(m=>m.id===id);
      if(!message||message.status!=='accepted')throw new Error('Only an accepted local message can receive a simulated receipt.');
      const result=deduplicated=>({simulated:true,deduplicated,id:message.id,channel:message.channel,
        provider_reference:message.provider_reference,receipt_at:message.receipt_at,receipt:structuredClone(message.receipt)});
      if(message.receipt?.status==='delivered')return result(true);
      const email=message.channel==='email';
      if(email&&!/^whsec_[A-Za-z0-9+/]+=*$/.test(env.RESEND_WEBHOOK_SECRET??''))throw new Error('A local Resend webhook secret is required.');
      if(!email&&(!env.WHATSAPP_APP_SECRET||env.WHATSAPP_PHONE_NUMBER_ID!==message.phone_number_id))throw new Error('The local WhatsApp receipt configuration does not match this message.');
      const receipt=message.receipt??={id:`local-receipt-${randomUUID()}`,simulated:true,status:'pending',attempts:0,
        occurred_at:new Date(Math.floor(Date.now()/1000)*1000).toISOString()};
      receipt.status='pending';receipt.attempts++;delete receipt.last_error;await save(state);
      const timestamp=String(Math.floor(Date.now()/1000)),headers={'content-type':'application/json','x-forever-link-local-simulation':'true'};
      let raw,path;
      if(email) {
        raw=JSON.stringify({type:'email.delivered',created_at:receipt.occurred_at,data:{email_id:message.provider_reference}});
        const signature=createHmac('sha256',Buffer.from(env.RESEND_WEBHOOK_SECRET.slice(6),'base64'))
          .update(`${receipt.id}.${timestamp}.${raw}`).digest('base64');
        Object.assign(headers,{'svix-id':receipt.id,'svix-timestamp':timestamp,'svix-signature':`v1,${signature}`});path='resend';
      } else {
        raw=JSON.stringify({object:'whatsapp_business_account',entry:[{changes:[{value:{
          metadata:{phone_number_id:message.phone_number_id},statuses:[{id:message.provider_reference,status:'delivered',
            timestamp:String(Math.floor(Date.parse(receipt.occurred_at)/1000)),recipient_id:message.destination}],
        }}]}]});
        headers['x-hub-signature-256']=`sha256=${createHmac('sha256',env.WHATSAPP_APP_SECRET).update(raw).digest('hex')}`;path='whatsapp';
      }
      try {
        const response=await handler(new Request(`${supabase}/functions/v1/foreverlink-api/webhooks/${path}`,{method:'POST',headers,body:raw}));
        receipt.last_status=response.status;
        const payload=await response.json().catch(()=>null);
        if(!response.ok||payload?.data?.received!==1)throw new Error('The local handler did not confirm the simulated receipt.');
        receipt.status='delivered';message.receipt_at=new Date().toISOString();await save(state);
        return result(false);
      } catch {
        receipt.status='failed';receipt.last_error='Simulated receipt was not confirmed; retry is safe with the same event identity.';
        await save(state);throw new Error(receipt.last_error);
      }
    });
  }
  return {fetch:localFetch,deliver,messages:()=>serialized(state=>structuredClone(state.messages)),
    failNext:channel=>serialized(async state=>{
      if(!['email','whatsapp'].includes(channel))throw new Error('Unknown local notification channel.');
      state.fail_next[channel]=true;await save(state);return {channel,armed:true};
    })};
}
