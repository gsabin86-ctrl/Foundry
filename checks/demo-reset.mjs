// Exercise the bundled app with fresh, temporary Chrome storage. Never
// read or write a player's profile, even when testing a deployed URL.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const url=process.env.FOUNDRY_URL||new URL('../Foundry.html',import.meta.url).href;
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const errors=[];
async function capture(page,name){
 if(process.env.CAPTURE_DEMO)await page.screenshot({path:'checks/af-'+name+'.png',animations:'disabled'})
}
const demo='Main workshop',copy='Custom production floor',hire='Alex Rivera';

async function open(mobile=false){
 const page=await browser.newPage({serviceWorkers:'block',isMobile:mobile,hasTouch:mobile,
   viewport:mobile?{width:390,height:844}:{width:1440,height:960}});
 page.setDefaultTimeout(20000);
 page.on('pageerror',e=>errors.push(e.message));
 const el=id=>page.locator(id),hit=id=>mobile?el(id).tap():el(id).click();
 const ready=()=>page.waitForFunction(()=>document.querySelector('#shopClock')?.textContent);
 const frame=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))));
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('foundry-shops-v1')));
 const submit=async()=>{
   await hit('#modalActions .primary');
   await el('#modal').waitFor({state:'hidden'});
   await frame()
 };
 const ask=async(shots=false)=>{
   await hit('#project');
   if(shots)await capture(page,'shop');
   await hit('#resetDemo');
   await el('#cancel').waitFor();
   if(shots)await capture(page,'confirm')
 };
 async function fresh(count){
   assert(await el('#error').isHidden());
   assert.equal(await el('#shopName').textContent(),demo);
   assert.equal(await el('#toggle').getAttribute('aria-label'),'Resume motion');
   assert.equal(await el('#speed').textContent(),'1×');
   assert.equal(await el('#shopClock').textContent(),'Day 1 · 00:00:00');
   // Read the app's own save before a reload or pagehide can mask a
   // missing write. Only the elapsed time and current orders start at zero.
   const {shops,active}=await read();
   assert.equal(shops.length,count);
   const {plan,state}=shops[active];
   assert.equal(plan.name,demo);
   assert.deepEqual(plan.bays.map(m=>m.kind),['swiss','swiss','mill','five']);
   assert(plan.bays.every(m=>!m.done&&!m.held));
   assert.equal(plan.shop.personnel.workers.length,9);
   assert(!plan.shop.personnel.workers.some(w=>w.name===hire));
   assert.equal(plan.shop.minutes,0);
   assert.equal(plan.shop.processed,26); // Prior shift inventory
   assert.equal(state.running,false);assert.equal(state.speed,1);
   return shops
 }
 await page.goto(url,{waitUntil:'domcontentloaded'});await ready();
 return {page,el,hit,submit,ask,read,ready,fresh}
}

try{
 const {page,el,hit,submit,ask,read,ready,fresh}=await open();
 if(await el('#toggle').getAttribute('aria-label')==='Pause motion')await hit('#toggle');
 assert.equal(await el('#shopName').textContent(),demo);
 assert.equal((await read()).shops.length,1);
 const hireWorker=async()=>{
   await hit('[data-system=personnel]');
   assert.equal(await el('#workers button').count(),9);
   await hit('#newWorker');await el('#workerName').fill(hire);
   await hit('input[name=task][value="bar:1"]');
   await submit()
 };
 const advance=async()=>{
   await hit('#shopClock');await el('#skip').selectOption('60');await submit()
 };
 await hireWorker();await advance();
 await hit('#speed');await hit('#speed');
 assert.equal(await el('#speed').textContent(),'4×');
 await hit('#toggle');
 await ask();
 const before=await read(),edited=before.shops[before.active];
 assert.equal(edited.plan.shop.personnel.workers.at(-1).name,hire);
 assert(edited.plan.shop.minutes>=60);
 assert(edited.plan.bays.some(m=>m.done>0));
 assert.equal(edited.state.speed,4);assert.equal(edited.state.running,false);
 await hit('#cancel');
 await el('#modal').waitFor({state:'hidden'});
 // Reopening My shops saves the active floor. This catches a cancel
 // that mutated the floor without immediately persisting the change.
 await hit('#project');assert.deepEqual((await read()).shops[before.active].plan,edited.plan);
 await hit('#closeModal');
 assert.equal(await el('#speed').textContent(),'4×');
 await hit('#toggle');
 await ask();
 const played=(await read()).shops[0].plan;
 await submit();await fresh(1);
 await hit('#undo');
 assert.deepEqual((await read()).shops[0].plan,played);
 await hit('#redo');await fresh(1);
 await page.reload({waitUntil:'domcontentloaded'});await ready();await fresh(1);
 console.log('PASS · Cancel and Undo preserve the staffed floor. Redo restores the paused demo at 1× after reload.');

 // The copy has its own staff, progress and playback state. Resetting
 // from there must target the demo without rewriting the copy.
 await hit('#project');await hit('#copyShop');
 await el('#newName').fill(copy);await submit();
 await hireWorker();await advance();
 await hit('#speed');await hit('#toggle');
 await ask(true);
 const changed=await read(),saved=changed.shops[changed.active];
 assert.equal(changed.shops.length,2);assert.equal(saved.plan.name,copy);
 assert.equal(saved.plan.shop.personnel.workers.length,10);
 assert(saved.plan.shop.minutes>=60);assert.equal(saved.state.speed,2);
 await submit();
 for(let i=0;i<2;i++){
   if(i){await ask();await submit()}
   const shops=await fresh(2);
   assert.deepEqual(shops.find(row=>row.plan.name===copy),saved)
 }
 await page.reload({waitUntil:'domcontentloaded'});await ready();await fresh(2);
 await hit('#project');
 assert.equal(await el('#shopList [data-shop]').count(),2);
 await el('#shopList [data-shop]').filter({hasText:copy}).click();
 await el('#modal').waitFor({state:'hidden'});
 assert.equal(await el('#shopName').textContent(),copy);
 assert.equal(await el('#speed').textContent(),'2×');
 const reopened=await read();
 const custom=reopened.shops[reopened.active].plan;
 assert.equal(custom.shop.minutes,saved.plan.shop.minutes);
 assert.equal(custom.shop.personnel.workers.at(-1).name,hire);
 assert.deepEqual(custom.bays.map(m=>m.done),saved.plan.bays.map(m=>m.done));
 await page.close();
 console.log('PASS · Repeated resets keep one demo and preserve the independent duplicate.');

 const phone=await open(true);
 await phone.hit('#project');
 await capture(phone.page,'mobile');
 assert(await phone.el('#resetDemo').evaluate(button=>{
   const r=button.getBoundingClientRect(),dialog=button.closest('dialog');
   return r.width>0&&r.left>=0&&r.right<=innerWidth&&dialog.scrollWidth<=dialog.clientWidth+1
 }));
 await phone.hit('#resetDemo');await phone.submit();await phone.fresh(1);
 assert.deepEqual(errors,[]);
 console.log('PASS · The mobile shop list and confirmation work by touch.')
}finally{await browser.close()}
