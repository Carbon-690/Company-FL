import { expect, test, type Page } from '@playwright/test';
import { handoffMessage, setupBackendBoundary, ticketReference } from './helpers/backend-fixtures';

async function openRequest(page:Page) {
  await page.goto('/custom');
  await page.getByRole('button',{name:'Start a custom order',exact:true}).first().click();
  return page.getByRole('dialog',{name:'Start a custom order'});
}
async function createTicket(page:Page) {
  const dialog=await openRequest(page);
  await dialog.getByRole('button',{name:'Continue to process',exact:true}).click();
  await dialog.getByRole('checkbox').check();
  await dialog.getByRole('button',{name:'Create my ticket',exact:true}).click();
  await expect(dialog.getByText(ticketReference,{exact:true})).toBeVisible();
  return dialog;
}

test('opening a custom request requires sign-in and returns focus when dismissed',async({page})=>{
  const {commands}=await setupBackendBoundary(page);
  const dialog=await openRequest(page);
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('CUSTOM REQUEST',{exact:true})).toBeVisible();
  const close=dialog.getByRole('button',{name:'Close custom order request',exact:true});
  await expect(close).toBeFocused();
  await expect(dialog.getByRole('button',{name:'Continue with Google',exact:true})).toBeVisible();
  await dialog.getByRole('button',{name:'Continue with email',exact:true}).click();
  await expect(dialog.getByLabel('Your email address',{exact:true})).toBeVisible();
  await expect(dialog.getByRole('button',{name:'Send sign-in code',exact:true})).toBeVisible();
  await expect(dialog.getByRole('button',{name:'Continue to process',exact:true})).toBeDisabled();
  expect(commands.filter(call=>call.action==='custom.create')).toHaveLength(0);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button',{name:'Start a custom order',exact:true}).first()).toBeFocused();
});
test('acceptance gates persisted tickets and stepping back reuses the saved request key',async({page})=>{
  const {commands}=await setupBackendBoundary(page,{signedIn:true});
  const dialog=await openRequest(page);
  await dialog.getByRole('button',{name:'Continue to process',exact:true}).click();
  const acceptance=dialog.getByRole('checkbox'), create=dialog.getByRole('button',{name:'Create my ticket',exact:true});
  await expect(acceptance).not.toBeChecked();await expect(create).toBeDisabled();
  await expect(dialog.getByRole('link',{name:'Terms and Conditions',exact:true})).toHaveAttribute('href','/terms-and-conditions.html');
  await acceptance.check();await create.click();
  await expect(dialog.getByLabel('WhatsApp message',{exact:true})).toHaveValue(handoffMessage);
  await expect(dialog.getByText(ticketReference,{exact:true})).toBeVisible();
  await dialog.getByRole('button',{name:'Back',exact:true}).click();
  await expect(acceptance).toBeChecked();await expect(create).toBeEnabled();await create.click();
  await expect(dialog.getByText(ticketReference,{exact:true})).toBeVisible();
  const saves=commands.filter(call=>call.action==='custom.create');expect(saves).toHaveLength(2);
  expect(saves[0].payload.accepted).toBe(true);expect(saves[0].payload.request_key).toBe(saves[1].payload.request_key);
  await dialog.getByRole('button',{name:'Close custom order request',exact:true}).click();
  await page.getByRole('button',{name:'Start a custom order',exact:true}).first().click();
  await dialog.getByRole('button',{name:'Continue to process',exact:true}).click();
  await expect(acceptance).not.toBeChecked();
  await page.keyboard.press('Escape');await page.goto('/account#custom-requests');
  await expect(page.getByText(ticketReference,{exact:true})).toBeVisible();
});
test('copy reports success only after the persisted ticket message reaches the clipboard',async({page,context})=>{
  await setupBackendBoundary(page,{signedIn:true});await context.grantPermissions(['clipboard-read','clipboard-write']);
  const dialog=await createTicket(page);
  await page.evaluate(()=>navigator.clipboard.writeText('previous clipboard content'));
  await dialog.getByRole('button',{name:'Copy message',exact:true}).click();
  await expect(dialog.getByRole('status')).toContainText('Message copied.');
  expect(await page.evaluate(()=>navigator.clipboard.readText())).toBe(handoffMessage);
});
test('failed clipboard access offers the complete selectable persisted message',async({page})=>{
  await setupBackendBoundary(page,{signedIn:true});const dialog=await createTicket(page);
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:()=>Promise.reject(new DOMException('Clipboard denied','NotAllowedError'))}}));
  await dialog.getByRole('button',{name:'Copy message',exact:true}).click();
  await expect(dialog.getByRole('status')).toContainText('Select and copy the message below.');
  await expect(dialog.getByRole('status')).not.toContainText('Message copied.');
  const message=dialog.getByLabel('WhatsApp message',{exact:true});await expect(message).toHaveValue(handoffMessage);await expect(message).toBeFocused();
  expect(await message.evaluate((element:HTMLTextAreaElement)=>element.selectionEnd-element.selectionStart)).toBe(handoffMessage.length);
});
test('WhatsApp handoff retains the saved ticket and provides a working account destination',async({page})=>{
  await setupBackendBoundary(page,{signedIn:true});const dialog=await createTicket(page);
  await dialog.getByRole('button',{name:'Continue on WhatsApp',exact:true}).click();
  await expect(dialog.getByRole('heading',{name:'Your conversation starts here.',exact:true})).toBeVisible();
  await expect(dialog.getByLabel('WhatsApp message',{exact:true})).toHaveValue(handoffMessage);
  const whatsapp=dialog.getByRole('link',{name:'Open WhatsApp',exact:true});
  if(await whatsapp.count()) {
    const target=new URL((await whatsapp.getAttribute('href'))!);expect(target.origin).toBe('https://wa.me');expect(target.searchParams.get('text')).toBe(handoffMessage);
  } else await expect(dialog.getByText('The WhatsApp contact is being configured. Your ticket is saved in your account.',{exact:true})).toBeVisible();
  await dialog.getByRole('link',{name:'View my requests',exact:true}).click();
  await page.getByRole('navigation',{name:'Account sections'}).getByRole('link',{name:'Custom requests',exact:true}).click();
  await expect(page).toHaveURL(/\/account#custom-requests$/);await expect(page.getByText(ticketReference,{exact:true})).toBeVisible();
});
test('modal keyboard focus stays contained and backdrop returns to the exact trigger',async({page})=>{
  await setupBackendBoundary(page,{signedIn:true});await page.goto('/custom');
  const trigger=page.getByRole('button',{name:'Start a custom order',exact:true}).last();await trigger.click();
  const dialog=page.getByRole('dialog',{name:'Start a custom order'}),close=dialog.getByRole('button',{name:'Close custom order request',exact:true});
  await expect(close).toBeFocused();await expect(dialog.getByRole('button',{name:'Continue to process',exact:true})).toBeEnabled();
  await page.keyboard.press('Shift+Tab');await expect(dialog.getByRole('button',{name:'Continue to process',exact:true})).toBeFocused();
  await page.keyboard.press('Tab');await expect(close).toBeFocused();
  expect(await page.evaluate(()=>document.body.style.overflow)).toBe('hidden');await page.mouse.click(2,2);
  await expect(dialog).toBeHidden();await expect(trigger).toBeFocused();expect(await page.evaluate(()=>document.body.style.overflow)).not.toBe('hidden');
});
test('saved requests remain usable without horizontal overflow at narrow widths',async({page})=>{
  await setupBackendBoundary(page,{signedIn:true});await page.emulateMedia({reducedMotion:'reduce'});
  for(const width of [320,390,768,1440]) {
    await page.setViewportSize({width,height:800});const dialog=await createTicket(page);
    const box=await dialog.evaluate(element=>({client:element.clientWidth,scroll:element.scrollWidth,width:element.getBoundingClientRect().width}));
    expect(box.scroll,`dialog overflow at ${width}px`).toBeLessThanOrEqual(box.client+1);expect(box.width).toBeLessThan(width);
    await expect(dialog.getByRole('button',{name:'Continue on WhatsApp',exact:true})).toBeVisible();await page.keyboard.press('Escape');
  }
});
