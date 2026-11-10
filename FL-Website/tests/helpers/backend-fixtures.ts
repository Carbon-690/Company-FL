import type { Page } from '@playwright/test';

const backend='https://wbmymigalgpaictdhxhq.supabase.co';
const uid='97b21306-6955-419e-93d5-779970e3810a';
const now='2026-11-07T10:00:00.000Z';
const user={id:uid,aud:'authenticated',role:'authenticated',email:'buyer@example.com',email_confirmed_at:now,confirmed_at:now,created_at:now,updated_at:now,phone:'',app_metadata:{provider:'email',providers:['email']},user_metadata:{},identities:[],is_anonymous:false};
export const username='fl_97b213066955419e93d5779970e3810a';
export const ticketReference='FL-C-SAVED123';
export const handoffMessage=`Username : ${username}\nOrder_ticket : ${ticketReference}`;
const ticket={id:'34764286-ccba-45e3-ac0e-99ae9ab51f98',reference:ticketReference,status:'REQUESTED',created_at:now,scope:null,revision_terms:null,amount_minor:null,currency:null,order_id:null,design_started_at:null,approval_recorded_at:null,released_at:null,cancellation_requested_at:null,refund_entitlement:null};

/** Replace external Auth/PostgREST/Edge API boundaries; exercise real frontend flows. */
export async function setupBackendBoundary(page:Page,{signedIn=false}:{signedIn?:boolean}={}) {
  const commands:{action:string;payload:Record<string,unknown>}[]=[];
  if(signedIn) await page.addInitScript(({user,backend})=>{
    const exp=Math.floor(Date.now()/1000)+3600;
    const encode=(value:object)=>btoa(JSON.stringify(value)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
    const access_token=`${encode({alg:'HS256',typ:'JWT'})}.${encode({sub:user.id,aud:'authenticated',role:'authenticated',exp,iat:exp-3600,iss:`${backend}/auth/v1`})}.external-provider-fixture`;
    localStorage.setItem('sb-wbmymigalgpaictdhxhq-auth-token',JSON.stringify({access_token,token_type:'bearer',expires_in:3600,expires_at:exp,refresh_token:'fixture-refresh',user}));
  },{user,backend});
  await page.route(`${backend}/**`,async route=>{
    const req=route.request(),url=new URL(req.url());
    const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,PATCH,OPTIONS'};
    const json=(body:unknown,status=200)=>route.fulfill({status,headers,contentType:'application/json',body:JSON.stringify(body)});
    if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
    if(url.pathname==='/auth/v1/user')return signedIn?json(user):json({error:'Not authenticated'},401);
    if(url.pathname==='/rest/v1/profiles') {
      const profile={id:uid,username,display_name:'Buyer',whatsapp_number:null,whatsapp_verified_at:null,created_at:now,updated_at:now};
      return json(req.headers().accept?.includes('object+json')?profile:[profile]);
    }
    if(url.pathname==='/functions/v1/foreverlink-api') {
      const command=req.postDataJSON();commands.push(command);
      if(command.action==='catalog.list')return json({data:{products:[{id:'xxx1',title:'Valentine Edition',slug:'valentine-edition',kind:'paid',price_minor:6900,currency:'INR',published:true,template_key:'valentine-edition'},{id:'xxx2',title:'Melody Secret',slug:'melody-secret',kind:'paid',price_minor:6900,currency:'INR',published:true,template_key:'melody-secret'}],capabilities:{payments_enabled:false,guest_checkout_enabled:false,free_claims_enabled:false,artifacts_enabled:false}}});
      if(command.action==='admin.status')return json({data:{is_admin:false}});
      if(command.action==='orders.list')return json({data:{orders:[],payments:[],tickets:commands.some(call=>call.action==='custom.create')?[ticket]:[]}});
      if(command.action==='custom.create')return signedIn?json({data:{ticket,username}}):json({error:{code:'SIGN_IN_REQUIRED',message:'Please sign in to continue.'}},401);
      if(command.action==='support.create')return signedIn?json({data:{reference:'FL-S-SAVED123'}}):json({error:{code:'SIGN_IN_REQUIRED',message:'Please sign in to continue.'}},401);
      return json({error:{code:'UNEXPECTED_COMMAND',message:'Unexpected external command in test fixture.'}},400);
    }
    return json({error:'Unexpected external boundary'},404);
  });
  return {commands};
}
