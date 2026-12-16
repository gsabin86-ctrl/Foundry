// Test the shipped overview against a real shift in disposable Chrome
// storage. Model time determines the calls, including in the mobile view.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {defaultDemo,shelfKey} from '../src/shops.mjs';
import {initial} from '../src/shop.mjs';
import {advance} from '../src/ops.mjs';
import {millUnloadSeconds} from '../src/transfer.mjs';

const demo=defaultDemo(),night=defaultDemo();
const names=demo.shop.personnel.workers.map(w=>w.name);
assert.equal(names.length,8);
// A cutting mill no longer ties up its operator. Finish the cut while
// Victor is sawing and Luis is walking to inspection. Only Maya can
// take over the saw, and she needs to unload VM-03 first.
advance(demo,28/60);
const mill=demo.bays[2];
mill.seconds=mill.cycle-millUnloadSeconds;
for(const w of demo.shop.personnel.workers){
 if(w.name==='Victor Hayes'||w.name==='Devin Kim')w.tasks=w.tasks.filter(k=>k!=='saw')
}
advance(demo,4/60);
assert(demo.shop.personnel.wait.saw>0&&demo.bays[2].seconds>0);
night.name='After hours';
Object.assign(night.shop,{shifts:1,shiftHours:8,minutes:480});
const legacy=initial();
legacy.name='Legacy department staff';
const book={active:0,demoIndex:0,shops:[demo,night,legacy].map(plan=>({plan,state:{running:false,speed:1}}))};

const {chromium}=createRequire(import.meta.url)('playwright');
const url=process.env.FOUNDRY_URL||new URL('../Foundry.html',import.meta.url).href;
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const errors=[];
async function open(mobile=false){
 const page=await browser.newPage({serviceWorkers:'block',hasTouch:mobile,isMobile:mobile,
   viewport:mobile?{width:390,height:844}:{width:1440,height:960}});
 page.setDefaultTimeout(20000);
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(({key,data})=>localStorage.setItem(key,data),{key:shelfKey,data:JSON.stringify(book)});
 await page.goto(url,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.querySelector('#shopClock')?.textContent);
 const el=id=>page.locator(id),hit=id=>mobile?el(id).tap():el(id).click();
 const frame=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))));
 const read=()=>page.evaluate(key=>{
   window.dispatchEvent(new Event('pagehide'));
   const {active,shops}=JSON.parse(localStorage.getItem(key));
   return shops[active].plan.shop
 },shelfKey);
 const panel=el('#shiftOverview'),rows=panel.locator('.shiftWorker');
 const worker=(name,state)=>panel.locator('.shiftWorker[data-state="'+state+'"]').filter({hasText:name});
 async function overview(){
   if(!await panel.isVisible()){
     if(!await el('#crewLive').isVisible())await hit('#drawer');
     await hit('#crewLive')
   }
   await panel.waitFor();await frame();
   assert(!await el('#modal').isVisible(),'Live shift must leave the production clock available');
   assert.equal(await rows.count(),names.length);
   for(const name of names)assert.equal(await rows.filter({hasText:name}).count(),1,name);
   assert(await panel.evaluate(o=>{
     const r=o.getBoundingClientRect();
     return r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1&&o.scrollWidth<=o.clientWidth+1
   }),'Shift panel fits the viewport')
 }
 async function busy(){
   await overview();
   assert.match(await worker('Maya Chen','working').innerText(),/Carrying part to outfeed/);
   assert.equal(await worker('Victor Hayes','idle').count(),1);
   assert.equal(await worker('Luis Ruiz','walking').count(),1);
   const wait=panel.locator('.shiftWait').filter({hasText:/saw/i}).first();
   await wait.waitFor();
   const detail=await wait.innerText();
   assert.match(detail,/Maya/);
   assert.match(detail,/VM-03|vertical mill|machine tending/i);
   if(process.env.CAPTURE_CREW)await page.screenshot({
     path:mobile?'checks/ah-mobile.png':'checks/ah-crew.png',animations:'disabled'
   })
 }
 assert(await el('#error').isHidden());
 assert.equal(await el('#toggle').getAttribute('aria-label'),'Resume motion');
 return {page,el,hit,frame,read,panel,worker,overview,busy}
}

try{
 const {page,el,hit,frame,read,panel,worker,overview,busy}=await open();
 await hit('[data-system=personnel]');await el('#roster').waitFor();
 await hit('#showShift');await panel.waitFor();await busy();
 await worker('Luis Ruiz','walking').click();
 assert.equal(await el('#workerName').inputValue(),'Luis Ruiz');
 assert.match(await el('#workerOverview').innerText(),/Walking/);
 await hit('#showRoster');
 assert.equal(await el('#workers [aria-pressed=true] b').textContent(),'Luis Ruiz');
 await hit('#cancel');
 // The same wait appears on the relevant machine and leads back to the
 // live list. Its staffing action opens the specific duty for editing.
 await hit('#closeShift');await hit('#cells');
 for(let i=0;i<3&&!(await el('#tourName').innerText()).includes('SL-02');i++)await hit('#nextCell');
 assert.match(await el('#tourName').innerText(),/SL-02/);
 await hit('#cellDetail');await hit('[data-tab=job]');
 const cue=el('#cellWait');
 assert(await cue.isVisible());
 assert.match(await cue.innerText(),/Luis Ruiz/);
 await cue.click();await overview();
 await panel.locator('.shiftWait[data-key=saw]').click();
 await el('#roster').waitFor();
 assert(await el('.focusDuty input[value="saw"]').isVisible());
 await hit('#cancel');await overview();
 await hit('#closeShift');await hit('#closeInspect');await overview();
 const before=await read();
 assert.equal(before.minutes,demo.shop.minutes);
 await hit('#toggle');
 await page.waitForFunction(start=>document.querySelector('#shopClock').textContent!==start,
   await el('#shopClock').textContent());
 await hit('#toggle');await frame();
 const paused=await read();
 assert(paused.minutes>before.minutes&&paused.personnel.wait.saw>before.personnel.wait.saw);
 assert(await panel.isVisible());
 await frame();assert.equal((await read()).minutes,paused.minutes);
 await hit('#closeShift');await panel.waitFor({state:'hidden'});
 await overview();await hit('#editTeam');await el('#roster').waitFor();
 await el('#workers button').filter({hasText:'Victor Hayes'}).click();
 const saw=el('#duties input[value="saw"]');
 assert(!await saw.isChecked());await saw.check();
 await hit('#modalActions .primary');await el('#modal').waitFor({state:'hidden'});
 await overview();
 const victor=(await read()).personnel.workers.find(w=>w.name==='Victor Hayes');
 assert(victor.tasks.includes('saw'));assert.equal(victor.to,'saw');
 assert.match(await worker('Victor Hayes','walking').innerText(),/saw/i);
 await hit('#closeShift');await page.close();
 console.log('PASS · Live shift shows all eight workers, the saw wait, clock controls and reassignment.');

 const phone=await open(true);
 await phone.busy();
 await phone.worker('Victor Hayes','idle').tap();
 assert.equal(await phone.el('#workerName').inputValue(),'Victor Hayes');
 assert(await phone.el('#workerName').evaluate(o=>o.getBoundingClientRect().bottom<innerHeight/2));
 assert(await phone.el('#modal').evaluate(o=>o.scrollWidth<=o.clientWidth+1));
 assert(!await phone.el('#duties input[value=saw]').isChecked());
 await phone.hit('#duties input[value=saw]');
 await phone.hit('#cancel');
 assert(!(await phone.read()).personnel.workers.find(w=>w.name==='Victor Hayes').tasks.includes('saw'));
 await phone.hit('#closeShift');await phone.panel.waitFor({state:'hidden'});
 if(await phone.el('#closePanel').isVisible())await phone.hit('#closePanel');
 await phone.hit('#project');await phone.hit('[data-shop="1"]');
 await phone.el('#modal').waitFor({state:'hidden'});
 await phone.overview();
 assert.equal(await phone.panel.locator('.shiftWorker[data-state="off"]').count(),names.length);
 await phone.hit('#editTeam');await phone.el('#roster').waitFor();
 assert(await phone.el('#modal').evaluate(o=>o.scrollWidth<=o.clientWidth+1));
 await phone.hit('#cancel');
 // The driver has a string post ID until an edit converts this old shop.
 await phone.hit('#closeShift');await phone.hit('#project');await phone.hit('[data-shop="2"]');
 await phone.hit('#crewLive');await phone.hit('.shiftWorker[data-key="post:driver"]');
 const driver=legacy.shop.postStaff.driver;
 assert.equal(await phone.el('#workerName').inputValue(),driver.name);
 assert(await phone.el('#duties input[value=driver]').isChecked());
 await phone.hit('#cancel');assert(!(await phone.read()).personnel.flex);
 await phone.hit('.shiftWorker[data-key="post:driver"]');
 await phone.el('#workerRate').fill('39');
 await phone.hit('#modalActions .primary');
 assert.equal((await phone.read()).personnel.workers.find(w=>w.name===driver.name).wage,39);
 assert.deepEqual(errors,[]);
 console.log('PASS · Touch navigation, mobile layout, individual cards, legacy driver and team edits.')
}finally{await browser.close()}
