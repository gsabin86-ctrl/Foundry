// Chrome creates an isolated, disposable storage context for each case.
// Seed only that context, including when testing a deployed build.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {defaultDemo,shelfKey} from '../src/shops.mjs';
import {orderMaterial,returnSaw,stockFor} from '../src/materials.mjs';
import {lengthYield} from '../src/workpieces.mjs';

function seed(available){
 const plan=defaultDemo(),s=plan.shop,m=plan.bays.find(b=>b.kind==='mill');
 // Pause a specific order before replenishment. Retain the shared driver,
 // the rest of the floor and other purchase orders from the actual demo.
 plan.name='Material checks';
 returnSaw(plan);
 m.postRobot=true; // Show this manual mill in the automated cell tour.
 m.stock=stockFor(m,true);
 if(available){
   const perLength=lengthYield(m);
   Object.assign(m.stock,{cut:4,remnant:perLength-4,received:perLength});
   orderMaterial(plan,m,2)
 }else{
   s.line.attendant=false;
   for(const worker of s.personnel.workers){
     worker.all=false;
     worker.tasks=worker.tasks.filter(k=>k!=='saw')
   }
 }
 return plan
}

const {chromium}=createRequire(import.meta.url)('playwright');
const url=process.env.FOUNDRY_URL||new URL('../Foundry.html',import.meta.url).href;
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const errors=[];
async function open(plan,mobile=false){
 const id=String(plan.bays.find(m=>m.kind==='mill').id);
 const page=await browser.newPage({serviceWorkers:'block',isMobile:mobile,hasTouch:mobile,
   viewport:mobile?{width:390,height:844}:{width:1440,height:960}});
 page.setDefaultTimeout(20000);
 page.on('pageerror',e=>errors.push(e.message));
 const book={active:0,shops:[{plan,state:{running:false,speed:1}}]};
 await page.addInitScript(({key,data})=>localStorage.setItem(key,data),{key:shelfKey,data:JSON.stringify(book)});
 await page.goto(url,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.querySelector('#shopClock')?.textContent);
 const el=selector=>page.locator(selector);
 const hit=selector=>mobile?el(selector).tap():el(selector).click();
 const read=()=>page.evaluate(key=>{
   const {shops,active}=JSON.parse(localStorage.getItem(key));
   return shops[active].plan
 },shelfKey);
 const mill=p=>p.bays.find(m=>m.id===Number(id));
 const submit=async()=>{
   await hit('#modalActions .primary');
   await el('#modal').waitFor({state:'hidden'})
 };
 const receiving=async()=>{
   if(await el('[data-system=stock]').isHidden())await hit('#drawer');
   await hit('[data-system=stock]');
   await el('#poJob').selectOption(id);
   assert.equal(await el('#poJob').inputValue(),id)
 };
 const cue=async (selector,title,detail,action)=>{
   const box=el(selector+'.supplyCue');
   await box.waitFor();
   assert.equal(await box.locator('strong').textContent(),title);
   assert.match(await box.locator('span').textContent(),detail);
   const link=box.locator(':scope > button');
   if(action)assert.equal((await link.textContent()).trim(),action);
   else assert.equal(await link.count(),0)
 };
 const capture=async name=>{
   if(process.env.CAPTURE_MATERIAL)await page.screenshot({path:'checks/ag-'+name+'.png',animations:'disabled'})
 };
 assert(await el('#error').isHidden());
 assert.equal(await el('#shopName').textContent(),plan.name);
 assert.equal(await el('#toggle').getAttribute('aria-label'),'Resume motion');
 return {page,id,el,hit,read,mill,submit,receiving,cue,capture}
}

async function stageBlanks(){
 const {page,id,el,hit,read,mill,submit,cue,capture}=await open(seed(true));
 const ready='Ready to stage',stock=/4 cut blanks available at the saw/i;
 // The warning over the empty machine opens this work order directly.
 await el('button.stationAlert[data-supply]').filter({hasText:ready}).click();
 await cue('#stageSupply',ready,stock);
 assert.equal(await el('#stageQty').getAttribute('max'),'4');
 await hit('#toReceiving');
 assert.equal(await el('#poJob').inputValue(),id);
 assert(await el('#followVendor').isVisible());
 await cue('#receivingSupply',ready,stock,'Stage material');
 await hit('#receivingSupply > button');
 await cue('#stageSupply',ready,stock);
 await hit('#cancel');
 // Check the work order and its existing material shortcut as well.
 await hit('#cells');await hit('#cellDetail');
 await cue('#jobSupply',ready,stock,'Stage material');
 await capture('material');
 await hit('#matFocus');
 await cue('#stageSupply',ready,stock);
 await el('#stageQty').fill('2');await submit();
 const saved=await read(),a=mill(saved).stock,h=saved.shop.line.haul;
 assert.equal(a.ordered,2,'Staging must preserve the outstanding PO');
 const moving=h?.id===Number(id)&&h.source==='cut'?h.qty:0;
 assert.equal(a.want+moving,2,'Only two of the four available blanks should be reserved');
 await page.close();
 console.log('PASS · Floor, work order and Receiving stage cut blanks despite an outstanding purchase order.')
}

async function supplySaw(){
 const {page,el,hit,read,mill,submit,receiving,cue,capture}=await open(seed(false),true);
 await receiving();
 await cue('#receivingSupply','Flat stock needed',/order .*lengths of flat stock/i);
 await el('#poQty').fill('2');await submit();
 assert.equal(mill(await read()).stock.ordered,2);
 await receiving();
 await cue('#receivingSupply','Vendor delivery due',/2 lengths of flat stock on order.*120 s/i);
 await hit('#closeModal');
 if(await el('#closePanel').isVisible())await hit('#closePanel');
 // Advance the actual truck and forklift. The two lengths must reach
 // the shelf without a qualified worker turning them into blanks.
 await hit('#shopClock');await el('#skip').selectOption('60');await submit();
 const a=mill(await read()).stock;
 assert.deepEqual([a.ordered,a.square,a.cut,a.local],[0,2,0,0]);
 await receiving();
 await cue('#receivingSupply','No saw operator assigned',/2 lengths of flat stock on the rack/i,'Personnel');
 const button=el('#receivingSupply > button');
 await button.scrollIntoViewIfNeeded();
 assert(await button.evaluate(el=>{
   const r=el.getBoundingClientRect(),dialog=el.closest('dialog');
   return r.width>0&&r.left>=0&&r.right<=innerWidth&&dialog.scrollWidth<=dialog.clientWidth+1
 }),'The mobile Personnel action must fit inside the screen');
 await capture('mobile');
 await button.tap();
 const duty=el('#duties .focusDuty input[value=saw]');
 await duty.waitFor();assert(!await duty.isChecked());
 await duty.tap();await submit();
 assert((await read()).shop.personnel.workers.some(w=>w.tasks.includes('saw')));
 await page.close();
 console.log('PASS · Touch ordering, vendor delivery, blocked bandsaw and highlighted Personnel assignment.')
}

try{
 await stageBlanks();
 await supplySaw();
 assert.deepEqual(errors,[])
}finally{await browser.close()}
