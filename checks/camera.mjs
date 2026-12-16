// Optional browser integration test. Use a temporary browser context with
// Playwright and Chrome, leaving real shop saves alone.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {initial as demo,center} from '../src/shop.mjs';
import {barStation} from '../src/drive.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try{
 const url=process.env.FOUNDRY_URL||new URL('../Foundry.html',import.meta.url).href;
 const page=await browser.newPage({viewport:{width:1440,height:940},serviceWorkers:'block'});
 page.setDefaultTimeout(14000);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 // Aim an ordinary Build view at the cart without visiting the loader first.
 const plan=demo(),stand=barStation(plan.bays[0]);
 const state={target:[stand.x,stand.y,center(plan,0)+stand.z],angle:1.05,yaw:.17,scale:9,running:true};
 await page.addInitScript(data=>{
   if(!localStorage.getItem('foundry-shops-v1'))localStorage.setItem('foundry-shops-v1',data)
 },JSON.stringify({active:0,shops:[{plan,state}]}));
 await page.goto(url,{waitUntil:'domcontentloaded'});
 const el=id=>page.locator(id),hit=id=>el(id).click(),submit=()=>hit('#modalActions .primary');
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
 const check=async expected=>assert.equal(await el('#machineSignal').getAttribute('data-status'),expected);
 const order='[data-system=stock]';
 await hit('#toggle');
 const initial=await read();
 const box=await el('#scene canvas').boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+4,y);await page.mouse.up();
 assert.match(await el('#modal h2').innerText(),/Stage material · SL-01/);
 assert.deepEqual(await pose(),initial.pose);
 await hit('#cancel');await steady(initial.pose,'dismiss cart staging');
 await page.mouse.click(x,y);
 assert.deepEqual(await pose(),initial.pose);
 await hit('#seeFeeder');
 const feeder=await pose();
 assert.equal(feeder.fixture.type,'dock');assert.equal(feeder.fixture.id,plan.bays[0].id);
 assert.notDeepEqual(feeder.target,initial.pose.target);
 await hit('#watchClose');
 console.log('PASS cart selection stays in place until View bar feeder');
 // A live robot cell, the gate interlock, reset hold and restart.
 await hit('#cells');await hit('#cellDetail');
 await check('production');
 const cell=await pose();
 for(const [expected,reason] of [['alarm','Gate open'],['alarm','Restart needed'],['production','Running']]){
   await hit('#changeGate');await check(expected);
   assert((await el('#liveJob').innerText()).includes(reason));
   await steady(cell,'gate change')
 }
 await hit('#closeInspect');
 await hit('#plus');
 const custom=await pose();
 await hit(order);await el('#poJob').selectOption('1');await el('#poQty').fill('3');await submit();
 await steady(custom,'vendor order');
 assert.equal((await read()).plan.bays[0].stock.ordered,3);
 await hit('#undo');await steady(custom,'undo purchase');
 await hit('#redo');await steady(custom,'redo purchase');
 await hit('#undo');await steady(custom,'undo purchase again');
 console.log('PASS gate signal, restart, paused purchase, undo and redo');
 // Retain a customized shelf close-up while making a request, even after
 // the simulation moves the material to another location.
 await hit(order);await el('#poJob').selectOption('1');await hit('#seeRack');
 await hit('#plus');const rack=await pose();
 assert.equal(rack.fixture.type,'pallets');
 await hit('#watchRequest');await el('#stageQty').fill('2');await submit();
 await steady(rack,'staging from a close-up');
 const pending=await read();
 assert(pending.plan.bays[0].stock.want||pending.plan.shop.line.haul?.id===1);
 await hit('#shopClock');await submit();await steady(rack,'simulated pickup and delivery');
 assert((await read()).plan.bays[0].stock.round<=7);
 await hit('#watchClose');
 // A mill delivery to a dock which is already occupied goes in the queue.
 const a=initial.plan.bays[2].stock;
 a.staged=2;a.cut-=2;a.autoStage=false;
 // Simulate an older save with tracking enabled by a previous request.
 const legacy=JSON.stringify({active:0,shops:[{plan:initial.plan,state:{...initial.pose,running:false,following:true}}]});
 await page.addInitScript(data=>localStorage.setItem('foundry-shops-v1',data),legacy);
 await page.reload({waitUntil:'domcontentloaded'});
 await el('#toggle').waitFor();await steady(initial.pose,'legacy save');
 await hit('#plus');const mid=await pose();
 await hit(order);await el('#poJob').selectOption('3');await hit('#toStage');
 await el('#stageQty').fill('2');await submit();await steady(mid,'occupied mill dock');
 assert.equal((await read()).plan.bays[2].stock.want,2);
 await hit('[data-system=crib]');await hit('[data-spare="0"]');await steady(mid,'issue tool without visiting');
 console.log('PASS Swiss shelf, mill queue, time advance, legacy save and tool issue');
 await hit('#followLift');await page.waitForFunction(()=>document.querySelector('#liftHUD').classList.contains('tracking'));
 await page.waitForTimeout(650);
 assert.notDeepEqual(await pose(),mid);
 assert.equal(await el('#toggle').getAttribute('title'),'Resume motion','Tracking keeps a paused shop paused');
 await hit('#followLift');
 const stopped=await pose();
 assert.notEqual(stopped.scale,1);
 await steady(stopped,'end follow in place');
 await hit('#followLift');await page.keyboard.press('Escape');
 assert.equal(await el('#toggle').getAttribute('title'),'Resume motion');
 assert.notEqual((await pose()).scale,1);
 await hit('[data-add=turn]');await submit();await submit();
 await check('idle');
 assert.deepEqual(errors,[]);
 console.log('PASS explicit follow, stop, Esc and new idle turning center')
}finally{await browser.close()}
