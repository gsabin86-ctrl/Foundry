// Optional browser integration test. Use a temporary browser context with
// Playwright and Chrome, leaving real shop saves alone.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try{
 const url=process.env.FOUNDRY_URL||new URL('../Foundry.html',import.meta.url).href;
 const page=await browser.newPage({viewport:{width:1500,height:954},serviceWorkers:'block'});
 page.setDefaultTimeout(14000);
 const errors=[];
 page.on('pageerror',e=>(console.error(e.message),errors.push(e.message)));
 await page.goto(url,{waitUntil:'domcontentloaded'});
 const el=id=>page.locator(id),hit=id=>el(id).click(),submit=()=>hit('#modalActions .primary');
 const purchase=async kind=>{await hit('[data-add='+kind+']');await submit();await submit()};
 const read=()=>page.evaluate(()=>{
   window.dispatchEvent(new Event('pagehide'));
   const {shops,active}=JSON.parse(localStorage.getItem('foundry-shops-v1'));
   const {state,plan}=shops[active],{target,yaw,angle,scale,fixture}=state;
   return {pose:{target,yaw,angle,scale,fixture},plan}
 });
 const pose=async()=>(await read()).pose;
 async function steady(before,description){
   await page.waitForFunction(()=>!document.querySelector('dialog[open]'));
   await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true)))));
   assert.deepEqual(await pose(),before,description);
   assert.equal(await el('#toggle').getAttribute('title'),'Resume motion',description);
   assert(!await el('#liftHUD').evaluate(e=>e.classList.contains('tracking')),description)
 }

 const shot=async n=>{if(process.env.CAPTURE){await page.waitForTimeout(260);await page.screenshot({path:'checks/shopO'+n+'.jpg',quality:95})}};
 const newShop=async()=>{await hit('#project');await hit('#newShop')};
 const stock='[data-system=stock]',rack=async()=>{await hit(stock);await hit('#reserveBlanks')};
 await hit('#toggle');
 assert.equal(await el('#revision').innerText(),'REV AO');
 await newShop();await el('#startWith').selectOption('reserve');
 await el('#newAmps').fill('200');await submit();
 await rack();
 assert.match(await el('#reserveList').innerText(),/14 pcs/);
 assert.equal(await el('[data-issue]').count(),1);
 await hit('#rackFocus');await shot('One');
 const anchor=await pose();
 await hit('#shopClock');await submit();
 await steady(anchor,'deliver to warehouse');await shot('Rack');
 await rack();await shot('Inventory');
 assert.match(await el('#reserveList').innerText(),/9 pcs/);
 await el('#warehouseJob').selectOption('2');
 assert.equal(await el('[data-issue]').count(),0);
 await el('#warehouseJob').selectOption('1');await hit('[data-issue="0"]');
 await steady(anchor,'request stored stock');
 await hit('#shopClock');await el('#skip').selectOption('1440');await submit();
 const after=await read();
 assert.equal(after.plan.bays[0].done,14);
 assert.equal(after.plan.bays[0].stock.ordered,0);
 assert.deepEqual(after.plan.shop.warehouse.map(v=>v.qty),[9]);
 console.log('PASS rack view, two lots, compatible reuse, saved counts, no camera jump');
 await newShop();await hit('[data-mode=hard]');await el('#newWidth').fill('80');await el('#newDepth').fill('40');
 await el('#newAmps').fill('280');assert(await el('#newGrow').isHidden());await submit();
 await purchase('five');
 // The next bay would overflow this building, so opening the move quote skips purchase.
 await hit('[data-add=mill]');
 await el('#movePreview').waitFor();
 const old=await read();
 assert.equal(old.plan.bays.length,1);
 assert(!old.plan.grow);
 assert.equal(await el('#moveDepth').inputValue(),'60');
 await el('#moveDepth').fill('420');await el('#moveWidth').fill('200');
 assert(await el('#modalActions .primary').isDisabled());
 await hit('#cancel');assert.deepEqual((await read()).plan,old.plan);
 await hit('#floor');await hit('#moveShop');
 await el('#moveWidth').fill('100');await el('#moveDepth').fill('60');
 assert.match(await el('#movePreview').innerText(),/44,500/);
 await shot('Quote');
 await submit();await page.reload({waitUntil:'domcontentloaded'});await el('#toggle').waitFor();
 const next=await read(),c=next.plan.shop.career;
 assert.equal(c.moves,1);assert.equal(c.moving,44500);
 assert.equal(c.investment-old.plan.shop.career.investment,44500);
 assert.equal(next.plan.width,100);assert.equal(next.plan.depth,60);
 assert.deepEqual(next.plan.bays,old.plan.bays);
 await purchase('mill');assert.equal((await read()).plan.bays.length,2);
 await hit('#bank');assert.match(await el('#form').innerText(),/Moves · 1/);await hit('#closeModal');
 await newShop();await el('#newDepth').fill('40');await el('#newAmps').fill('200');await submit();
 await purchase('mill');await purchase('five');
 assert.equal((await read()).plan.depth,60);
 assert.deepEqual(errors,[]);
 console.log('PASS career building lock, declined move, affordability, paid relocation, saved ledger, new bay and creative growth')
}finally{await browser.close()}
