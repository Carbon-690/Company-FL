import { fail, type Payload } from './validation.ts';
import { coverMaxEdge, coverThumbnailEdge, readWebpHeader } from '../_shared/webp.ts';
export type Fetcher=typeof fetch;
type Upload={id:string;bucket:string;path:string;content_type:string;size_bytes:number;status?:string;width?:number};
export function storageService(base:string,service:string,fetcher:Fetcher) {
  const endpoint=`${base}/storage/v1`;
  const headers={apikey:service,authorization:`Bearer ${service}`,'content-type':'application/json'};
  const path=(upload:Upload)=>{
    const valid=upload.bucket==='foreverlink-catalog'
      ?/^products\/[A-Za-z0-9_-]{1,80}\/[a-f0-9-]{36}(?:\.(?:jpg|png|webp)|-thumb\.webp)$/.test(upload.path)
      :upload.bucket==='foreverlink-private'&&/^orders\/[a-f0-9-]{36}\/[a-f0-9-]{36}(\.[a-z0-9]+)?$/.test(upload.path);
    if(!valid)fail(502,'INVALID_UPLOAD','The upload destination is not available.');
    return `${encodeURIComponent(upload.bucket)}/${upload.path.split('/').map(encodeURIComponent).join('/')}`;
  };
  async function json(url:string,method:string,body:Payload) {
    const response=await fetcher(`${endpoint}${url}`,{method,headers,body:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
    if(!response.ok)fail(502,'STORAGE_UNAVAILABLE','Private file storage is temporarily unavailable.');return response.json();
  }
  async function signUpload(upload:Upload) {
    const result=await json(`/object/upload/sign/${path(upload)}`,'POST',{});
    const signed=new URL(endpoint+result.url);
    if(signed.origin!==new URL(base).origin||!signed.pathname.startsWith('/storage/v1/object/upload/sign/'))fail(502,'STORAGE_UNAVAILABLE','A private upload could not be authorized.');
    if(upload.bucket==='foreverlink-catalog'&&signed.pathname!==`/storage/v1/object/upload/sign/${path(upload)}`)fail(502,'STORAGE_UNAVAILABLE','The catalogue upload could not be authorized.');
    return {upload:{...upload,signed_url:signed.href,token:signed.searchParams.get('token')}};
  }
  async function signRead(upload:Upload) {
    const result=await json(`/object/sign/${path(upload)}`,'POST',{expiresIn:60});
    const signed=new URL(endpoint+(result.signedURL??result.signedUrl));
    if(signed.origin!==new URL(base).origin||!signed.pathname.startsWith('/storage/v1/object/sign/'))fail(502,'STORAGE_UNAVAILABLE','The file could not be opened.');
    return {signed_url:signed.href,expires_in:60};
  }
  async function verify(upload:Upload,catalog=false) {
    if(catalog&&(upload.bucket!=='foreverlink-catalog'||!['image/jpeg','image/png','image/webp'].includes(upload.content_type)||upload.size_bytes<1||upload.size_bytes>5*1024*1024))fail(502,'INVALID_UPLOAD','The catalogue upload destination is not available.');
    const response=await fetcher(`${endpoint}/object/authenticated/${path(upload)}`,{headers:{...headers,range:'bytes=0-31'},signal:AbortSignal.timeout(20000)});
    if(!response.ok||!response.body)fail(409,'UPLOAD_INCOMPLETE','Upload the file before completing it.');
    if(catalog) {
      const total=response.status===206?response.headers.get('content-range')?.match(/\/(\d+)$/)?.[1]:response.headers.get('content-length');
      const mime=response.headers.get('content-type')?.split(';')[0].trim();
      if((total!==null&&total!==undefined&&Number(total)!==upload.size_bytes)||(mime&&mime!==upload.content_type)) {
        await response.body!.cancel();fail(400,'UNSUPPORTED_FILE','The uploaded image size or type does not match the selected file.');
      }
    }
    const reader=response.body!.getReader();let buffer=new Uint8Array(0);
    try {while(buffer.length<32) {const {done,value}=await reader.read();if(done)break;const next=new Uint8Array(Math.min(32,buffer.length+value.length));next.set(buffer);next.set(value.subarray(0,next.length-buffer.length),buffer.length);buffer=next;}}
    finally {await reader.cancel();}
    const ascii=(start:number,end:number)=>String.fromCharCode(...buffer.subarray(start,end));
    const mime=upload.content_type;
    const webp=mime==='image/webp'?readWebpHeader(buffer,upload.size_bytes):null;
    const maxEdge=upload.path.endsWith('-thumb.webp')?coverThumbnailEdge:coverMaxEdge;
    const valid=mime==='image/jpeg'?buffer[0]===255&&buffer[1]===216&&buffer[2]===255:
      mime==='image/png'?buffer.slice(0,8).every((v,i)=>v===[137,80,78,71,13,10,26,10][i])&&buffer.length>=8:
      mime==='image/webp'?Boolean(webp&&(upload.width==null||(upload.width===webp.width&&Math.max(webp.width,webp.height)<=maxEdge))):
      mime==='audio/mpeg'?ascii(0,3)==='ID3'||buffer[0]===255&&(buffer[1]&224)===224:
      ['video/mp4','audio/mp4'].includes(mime)?ascii(4,8)==='ftyp':mime==='application/pdf'?ascii(0,5)==='%PDF-':false;
    if(!valid)fail(400,'UNSUPPORTED_FILE','The file contents do not match the selected file type.');
  }
  async function remove(paths:{bucket:string;path:string}[]) {
    const byBucket=new Map<string,string[]>();
    for(const item of paths) {
      if(item.bucket==='foreverlink-artifacts') {
        if(!/^orders\/[a-f0-9-]{36}\/artifact\/[A-Za-z0-9_./-]+$/.test(item.path)||item.path.includes('..'))fail(502,'INVALID_UPLOAD','The private artifact destination is unavailable.');
      } else path({...item,id:'',content_type:'',size_bytes:0});
      const list=byBucket.get(item.bucket)??[];list.push(item.path);byBucket.set(item.bucket,list);
    }
    for(const [bucket,prefixes] of byBucket)await json(`/object/${encodeURIComponent(bucket)}`,'DELETE',{prefixes});
  }
  return {signUpload,signRead,verify,verifyCatalog:(upload:Upload)=>verify(upload,true),remove};
}
