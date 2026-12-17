// Exercise the shipped controls in a disposable browser profile.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {cycleTimes} from '../src/workpieces.mjs';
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
 const purchase=async kind=>{
   await hit('[data-add='+kind+']');
   await hit('#modalActions .primary');
   await hit('#modalActions .primary')
 };
 const frame=()=>page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true)))));
 const read=()=>page.evaluate(()=>{
   window.dispatchEvent(new Event('pagehide'));
   const {shops,active}=JSON.parse(localStorage.getItem('foundry-shops-v1'));
   return shops[active].plan
 });
 await page.goto(url,{waitUntil:'domcontentloaded'});
 await hit('#toggle');assert(await el('#error').isHidden());
 assert.equal(await el('#revision').innerText(),'REV BD');
 assert.equal(await el('#machines select option').count(),18);
 await pick('#size-swiss','sl8');await purchase('swiss');
 const find=(p,id)=>p.bays.find(m=>m.id===id);
 const plan=await read(),id=plan.next-1,m=find(plan,id);
 assert.equal(m.size,'sl8');assert.equal(m.job,1);
 await hit('#editJob');
 assert.equal(await el('#part option').count(),1);
 assert.equal(await el('#cycle').count(),0);
 const report=async m=>{
   const times=cycleTimes(m),text=await el('#orderTiming').innerText();
   assert(text.includes(times.cycle.toFixed(2)+' s'));
   assert(text.includes(times.cutting.toFixed(2)+' s'));
   assert.equal(await el('#orderTiming input').count(),0)
 };
 await report(m);await pick('#metal','1');await report({...m,material:1});
 await hit('#cancel');
 await hit('[data-tab=setup]');
 assert.match(await el('#sizeInfo').innerText(),/TF15 \/ TD10/);
 assert.match(await el('#sizeInfo').innerText(),/Width with feeder/);
 await pick('#machineSize','sl38');
 assert.match(await el('#sizeInfo').innerText(),/TF43 \/ STM38/);
 await hit('#cellSave');
 assert.equal(find(await read(),id).amps,machineSize({kind:'swiss',size:'sl38'}).amps);
 await hit('[data-tab=job]');await hit('#editJob');await pick('#part','2');await hit('#modalActions .primary');
 await hit('[data-tab=setup]');await pick('#machineSize','sl12');
 assert(await el('#cellSave').isDisabled());assert(await el('#sizeWarning').isVisible());
 await hit('[data-tab=job]');await hit('#showProcess');await hit('#cyclePlay');
 const chapter=async name=>{
   const button=el('#cycleChapters button').filter({hasText:name});
   await button.click();await frame();
   assert.equal(await button.getAttribute('aria-current'),'true',name)
 };
 for(const name of ['Rough ID','Finish ID','Rough OD','Finish OD']){
   await chapter(name);assert.match(await el('#cycleTool').textContent(),/rpm/i);
   assert.match(await el('#cycleCut').innerText(),/in\/rev.*ipm.*sfm/);
   if(name.includes('OD'))assert.match(await el('#cycleStock').innerText(),/Section 1 of 2.*Guide support/)
 }
 await chapter('Section 2');assert.match(await el('#cycleStock').innerText(),/Section 2 of 2 .*Guide support/);
 await chapter('Rapid');assert.match(await el('#cycleCut').innerText(),/Rapid Y1 .*1417 ipm/);
 await chapter('Back work');assert.equal(await el('#axisY2').innerText(),'12.50');
 const stamp=await el('#cycleStamp').textContent();
 await hit('#cycleHead');await frame();
 assert.equal(await el('#cycleStamp').textContent(),stamp);
 const choose=label=>el('#cycleModes button').filter({hasText:label}).click();
 await choose('Exterior');await hit('#cycleHead');await frame();
 assert.equal(await el('#cycleHead').innerText(),'Close headstock door');
 assert.equal(await el('#cycleStamp').textContent(),stamp);
 await hit('#cycleHead');await hit('#cycleClose');
 await hit('#serviceDoor');assert.equal(find(await read(),id).headDoor,'open');
 await hit('#visit');await hit('#walkDoor');
 assert.equal(find(await read(),id).headDoor,'reset');
 await page.waitForTimeout(1150);
 await hit('#walkDoor');assert.equal(find(await read(),id).headDoor,undefined);
 await hit('#exit');
 await pick('#size-mill','vf6');await purchase('mill');
 const mill=(await read()).bays.find(m=>m.size==='vf6');
 assert(mill);await hit('#showProcess');await hit('#cyclePlay');
 assert.equal(await el('#cycleHead').textContent(),'Watch operator');
 await hit('#cycleHead');await chapter('Cut');
 assert.equal(await el('#cycleHead').textContent(),'Follow part');
 await chapter('Unload');await choose('Cutaway');await chapter('Rapid');
 assert.match(await el('#cycleCut').innerText(),/Rapid 600 \/ 600 ipm/);
 await chapter('Rough');assert.match(await el('#cycleCut').innerText(),/Feed .* ipm .*mm deep.*mm wide.*in³\/min/);
 await chapter('Tool change');await hit('#cycleHead');await frame();
 assert.match(await el('#cycleCut').innerText(),/Tool change .*2\.80 s/);
 assert.equal(await el('#cycleAction').innerText(),'Swap tools');await hit('#cycleHead');
 await chapter('Finish');assert.match(await el('#cycleCut').innerText(),/0\.35 mm deep/);
 await hit('#cycleClose');
 await purchase('turn');await hit('#showProcess');await hit('#cyclePlay');
 await chapter('Rapid');assert.match(await el('#cycleCut').innerText(),/Rapid X .*945 ipm/);
 await chapter('Rough OD');assert.match(await el('#cycleCut').innerText(),/in\/rev.*ipm.*sfm/);
 await hit('#cycleClose');
 await pick('#size-turn','tcTwin');await purchase('turn');
 const twin=(await read()).bays.find(m=>m.size==='tcTwin');
 assert(twin);
 await hit('#showProcess');await hit('#cyclePlay');
 assert.equal(await el('#cycleGang').innerText(),'View turrets');
 await chapter('Pickup');assert(+await el('#axisW').textContent()<0);
 const beforeSwitch=await el('#cycleStamp').textContent();
 await hit('#cycleGang');await frame();
 assert.equal(await el('#cycleStamp').textContent(),beforeSwitch);
 await chapter('Transfer');await chapter('Back work');
 assert.match(await el('#cycleTool').textContent(),/Lower turret/);
 await hit('#cycleGang');await chapter('Eject');await hit('#cycleClose');
 await hit('[data-system=shipping]');assert.equal(await el('#stageMode').inputValue(),'auto');
 await pick('#stageMode','manual');await hit('#stageRoster');
 assert(!await el('input[name=task][value=sort]').isChecked());
 await hit('input[name=task][value=sort]');await hit('#modalActions .primary');
 const sorter=(await read()).shop.shipping.sorter;
 assert.deepEqual([sorter.manual,sorter.assigned],[true,true]);
 await hit('[data-system=shipping]');await hit('#viewDock');
 await page.reload({waitUntil:'domcontentloaded'});await el('#toggle').waitFor();
 const restored=await read();
 assert.equal(find(restored,id).size,'sl38');assert.equal(find(restored,id).job,2);
 assert.equal(find(restored,mill.id).size,'vf6');
 assert.equal(find(restored,twin.id).size,'tcTwin');
 assert.deepEqual(restored.shop.shipping.sorter,{manual:true,assigned:true,wage:sorter.wage,trip:null});
 await hit('#project');await hit('#newShop');await pick('#startWith','sorting');
 await el('#newAmps').fill('200');await hit('#modalActions .primary');
 const demo=await read(),trip=demo.shop.shipping.sorter.trip;
 assert.equal(trip.time,trip.belt);assert.equal(trip.pad,0);
 assert.equal(await el('#toggle').getAttribute('aria-label'),'Resume motion');
 await hit('#project');await hit('#newShop');await pick('#startWith','library');
 assert.equal(await el('#newAmps').getAttribute('placeholder'),'Try 800');
 await el('#newAmps').fill('800');await hit('#modalActions .primary');
 const library=await read();
 assert.equal(find(library,4).size,'tcTwin');
 assert.equal(library.shop.phase3,800);
 await hit('#cycles');
 const collar=el('#cycleSelect option').filter({hasText:/TC-04.*Turning center\s*·.*Bearing collar/});
 await pick('#cycleSelect',await collar.getAttribute('value'));
 assert.equal(await el('#cycleGang').innerText(),'View turrets');
 await hit('#cycleGang');await chapter('Transfer');await hit('#cycleClose');
 assert.deepEqual(errors,[]);
 console.log('PASS · size and stock limits, Y2 back work, service door and Walk, live rates and depth, attended staging, reload and TC-04 twin preset')
}finally{await browser.close()}
