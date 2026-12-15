// Exercise the shipped controls in a disposable browser profile.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {minimumCycle} from '../src/workpieces.mjs';
import {machineSize} from '../src/sizes.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try{
 const url=process.env.FOUNDRY_URL||new URL('../Foundry.html',import.meta.url).href;
 const page=await browser.newPage({viewport:{width:1440,height:960},serviceWorkers:'block'});
 page.setDefaultTimeout(16000);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const el=id=>page.locator(id),hit=id=>el(id).click(),pick=(id,v)=>el(id).selectOption(v);
 const frame=()=>page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true)))));
 const read=()=>page.evaluate(()=>{
   window.dispatchEvent(new Event('pagehide'));
   const {shops,active}=JSON.parse(localStorage.getItem('foundry-shops-v1'));
   return shops[active].plan
 });
 await page.goto(url,{waitUntil:'domcontentloaded'});
 await hit('#toggle');assert(await el('#error').isHidden());
 assert.equal(await el('#revision').innerText(),'REV S');
 assert.equal(await el('#machines select option').count(),17);
 await pick('#size-swiss','sl8');await hit('[data-add=swiss]');
 const find=(p,id)=>p.bays.find(m=>m.id===id);
 const plan=await read(),id=plan.next-1,m=find(plan,id);
 assert.equal(m.size,'sl8');assert.equal(m.job,1);
 await hit('#editJob');
 assert.equal(await el('#part option').count(),1);
 assert.equal(+(await el('#cycle').getAttribute('min')),minimumCycle(m));
 await el('#cycle').fill('1');assert(!await el('#cycle').evaluate(e=>e.checkValidity()));
 await hit('#cancel');
 await hit('[data-tab=setup]');await pick('#machineSize','sl38');await hit('#cellSave');
 assert.equal(find(await read(),id).amps,machineSize({kind:'swiss',size:'sl38'}).amps);
 await hit('[data-tab=job]');await hit('#editJob');await pick('#part','2');await hit('#modalActions .primary');
 await hit('[data-tab=setup]');await pick('#machineSize','sl12');
 assert(await el('#cellSave').isDisabled());assert(await el('#sizeWarning').isVisible());
 await hit('[data-tab=job]');await hit('#showProcess');await hit('#cyclePlay');
 const chapter=async name=>{
   await el('#cycleChapters button').filter({hasText:name}).click();await frame()
 };
 for(const name of ['Rough ID','Finish ID','Rough OD','Finish OD']){
   await chapter(name);assert.match(await el('#cycleTool').textContent(),/mm\/min.*rpm/i)
 }
 const stamp=await el('#cycleStamp').textContent();
 await hit('#cycleHead');await frame();
 assert.equal(await el('#cycleStamp').textContent(),stamp);
 await hit('#cycleClose');
 await pick('#size-mill','vf6');await hit('[data-add=mill]');
 const mill=(await read()).bays.find(m=>m.size==='vf6');
 assert(mill);await hit('#showProcess');await hit('#cyclePlay');
 assert.equal(await el('#cycleHead').textContent(),'Watch operator');
 await hit('#cycleHead');await chapter('Cut');
 assert.equal(await el('#cycleHead').textContent(),'Follow part');
 await chapter('Unload');await hit('#cycleClose');
 await page.reload({waitUntil:'domcontentloaded'});await el('#toggle').waitFor();
 const restored=await read();
 assert.equal(find(restored,id).size,'sl38');assert.equal(find(restored,id).job,2);
 assert.equal(find(restored,mill.id).size,'vf6');
 assert.deepEqual(errors,[]);
 console.log('PASS · 17 size choices, incompatible bar and short cycle blocked, ID/OD chapters and rates, service access, operator view and saved sizes')
}finally{await browser.close()}
