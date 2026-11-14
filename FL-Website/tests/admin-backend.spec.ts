import { expect, test, type Page } from '@playwright/test';

const host='https://wbmymigalgpaictdhxhq.supabase.co';
const now='2026-11-07T10:00:00Z';
const user={id:'97b21306-6955-419e-93d5-779970e3810a',email:'admin@example.com',email_confirmed_at:now,is_anonymous:false,aud:'authenticated',role:'authenticated',app_metadata:{provider:'email'},user_metadata:{},created_at:now};
const originalProduct={id:'xxx1',slug:'valentine-edition',title:'Valentine Edition',kind:'paid',price_minor:6900,currency:'INR',published:true,template_key:'valentine-edition'};
async function boundary(page:Page,{admin=true,failSave=false}={}) {
  const calls:{action:string;payload:any}[]=[]; let product={...originalProduct};
  await page.addInitScript(({user,host})=>{
    const exp=Math.floor(Date.now()/1000)+3600;
    const encode=(v:object)=>btoa(JSON.stringify(v)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
    localStorage.setItem('sb-wbmymigalgpaictdhxhq-auth-token',JSON.stringify({access_token:`${encode({alg:'HS256',typ:'JWT'})}.${encode({sub:user.id,aud:'authenticated',exp,iss:`${host}/auth/v1`})}.fixture`,refresh_token:'fixture-refresh',expires_in:3600,expires_at:exp,user}));
  },{user,host});
  await page.route(`${host}/**`,async route=>{
    const request=route.request(), url=new URL(request.url());
    const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,OPTIONS'};
    const json=(body:unknown,status=200)=>route.fulfill({headers,status,contentType:'application/json',body:JSON.stringify(body)});
    if(request.method()==='OPTIONS') return route.fulfill({status:204,headers});
    if(url.pathname==='/auth/v1/user') return json(user);
    if(url.pathname==='/rest/v1/profiles') return json({id:user.id,username:'fl_fixture',display_name:'Admin',whatsapp_number:null});
    if(url.pathname==='/functions/v1/foreverlink-api') {
      const command=request.postDataJSON(); calls.push(command);
      if(command.action==='admin.status') return json({data:{is_admin:admin}});
      if(command.action==='admin.overview') return json({data:{products:[product],orders:[],tickets:[],support_requests:[],jobs:[],payments:[],settings:{}}});
      if(command.action==='admin.catalog.media.pending') return json({data:{deletions:[]}});
      if(command.action==='admin.catalog.update') {
        if(failSave) return json({error:{code:'DOMAIN_ERROR',message:'The catalogue change could not be saved.'}},409);
        product={...product,...command.payload}; return json({data:{product}});
      }
      return json({error:{code:'NOT_AVAILABLE',message:'Unavailable fixture command'}},400);
    }
    return json({},404);
  });
  return calls;
}

test('customer role cannot load privileged overview or render admin forms',async({page})=>{
  const calls=await boundary(page,{admin:false}); await page.goto('/admin');
  await expect(page.getByRole('heading',{name:'Admin access required'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Save product',exact:true})).toHaveCount(0);
  expect(calls.filter(call=>call.action==='admin.overview')).toHaveLength(0);
});
test('admin product changes are saved through the API with minor currency units',async({page},testInfo)=>{
  const calls=await boundary(page); await page.goto('/admin');
  await page.getByRole('link',{name:'Gift Catalogue',exact:true}).click();
  await page.getByRole('button',{name:'Edit gift Valentine Edition',exact:true}).click();
  const product=page.getByRole('article',{name:'Valentine Edition'});
  await product.getByLabel('Price (INR; 0 means free)',{exact:true}).fill('79.50');
  await product.getByLabel('Published').uncheck();
  await product.getByRole('button',{name:'Save product',exact:true}).click();
  await expect(product.getByRole('status')).toContainText(/saved/i);
  expect(calls.find(call=>call.action==='admin.catalog.update')?.payload).toMatchObject({product_id:'xxx1',price_minor:7950,currency:'INR',published:false});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
  await page.screenshot({path:`/tmp/foreverlink-admin-${testInfo.project.name}.png`,fullPage:true});
});
test('failed product save stays editable and never reports success',async({page})=>{
  await boundary(page,{failSave:true}); await page.goto('/admin');
  await page.getByRole('link',{name:'Gift Catalogue',exact:true}).click();
  await page.getByRole('button',{name:'Edit gift Valentine Edition',exact:true}).click();
  const product=page.getByRole('article',{name:'Valentine Edition'});
  await product.getByLabel('Price (INR; 0 means free)',{exact:true}).fill('89');
  await product.getByRole('button',{name:'Save product',exact:true}).click();
  await expect(product.getByRole('alert')).toContainText('could not be saved');
  await expect(product.getByLabel('Price (INR; 0 means free)',{exact:true})).toHaveValue('89');
  await expect(product.getByRole('button',{name:'Save product',exact:true})).toBeEnabled();
  await expect(product.getByRole('status').filter({hasText:/saved/i})).toHaveCount(0);
});
