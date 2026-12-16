// Optional browser check using an isolated shop collection.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {advance} from '../src/ops.mjs';
import {packingSpot} from '../src/pack-layout.mjs';
import {utilityPlan} from '../src/utility-layout.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1450,height:918},serviceWorkers:'block'});
 page.setDefaultTimeout(16000);
 const errors=[];
 page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
 const el=s=>page.locator(s),hit=s=>el(s).click(),submit=()=>hit('#modalActions .primary');
 const read=()=>page.evaluate(()=>{
   window.dispatchEvent(new Event('pagehide'));
   const {shops,active}=JSON.parse(localStorage.getItem('foundry-shops-v1'));
   return shops[active]
 });
 await page.goto(process.env.FOUNDRY_URL||new URL('../Foundry.html',import.meta.url).href,{waitUntil:'domcontentloaded'});
 await hit('#toggle');
 assert.equal(await el('#revision').innerText(),'REV AT');
 await hit('[data-layer=air]');
 const base=await read(),rows=utilityPlan(base.plan);
 await hit('[data-trace=single]');
 assert.deepEqual((await read()).state.target,base.state.target);
 await hit('#utilityDrops');
 for(const k of Object.keys(rows))assert.equal(await el('[data-net='+k+']').count(),rows[k].length);
 await hit('[data-net=single][data-drop="0"]');
 const {state}=await read();
 assert.equal(state.layers.trace,'single');
 assert.equal(state.target[0],rows.single[0].x);
 await hit('#utilityDrops');await hit('#goService');
 const exterior=(await read()).state.target;
 assert(exterior[2]<-base.plan.depth*.1524);
 await page.reload({waitUntil:'domcontentloaded'});
 assert.deepEqual((await read()).state.target,exterior);
 await hit('#panelView');
 assert((await read()).state.target[2]>exterior[2]);
 await hit('#stats');assert.equal((await read()).state.target[1],5.08);
 await hit('#airCard');await hit('#airTrace');
 assert.equal((await read()).state.layers.trace,'air');
 await hit('[data-system=power]');await hit('#viewService');
 await hit('#walk');await hit('#exit');
 console.log('PASS wall panel, exterior service, raised display, individual utility circuits, Walk and saved views');

 await hit('#project');await hit('#newShop');
 await el('#startWith').selectOption('packing');await el('#newAmps').fill('200');await submit();
 const start=await read(),p=start.plan,spot=packingSpot(p,-1);
 assert.equal(start.state.running,false);
 assert.equal(start.state.target[0],spot.x);assert.equal(start.state.target[2],spot.z);
 const packing='[data-system=pack]';
 await hit(packing);
 assert.match(await el('#outsideFill').innerText(),/1 \/ 3 packed/);
 await hit('#tryPack0');await el('#demoPack0 canvas').waitFor();
 await el('#packSec').fill('10');
 await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true)))));
 assert.equal((await read()).plan.shop.minutes,p.shop.minutes,'Packing preview leaves the shop clock paused');
 await el('#packSec').fill('26');await hit('#tryPack0');
 await hit('.vendorPack summary');
 await el('#vendorSize2').selectOption('compact');
 assert.match(await el('#vendorLot2').innerText(),/Check fit/);
 await el('#vendorSize2').selectOption('shop');
 await el('#packer').uncheck();await submit();
 const paused=(await read()).plan;
 assert.equal(paused.shop.line.packer,false);
 const snapshot=structuredClone(paused.shop.shipping.outsource);
 advance(paused,5);assert.deepEqual(paused.shop.shipping.outsource,snapshot);
 await hit(packing);await el('#packer').check();await hit('#viewOutside');
 assert.deepEqual((await read()).state.target,start.state.target);
 await page.reload({waitUntil:'domcontentloaded'});
 assert.deepEqual((await read()).plan.shop.shipping.outsource,snapshot);
 const counts=[];
 for(let n=0;n<120;n++){
   advance(p,1/60);
   const store=p.shop.shipping.outsource;
   if(store.boxes>counts.length)counts.push(store.last.qty)
 }
 assert.deepEqual(counts,[3,3,2]);
 await hit('#shopClock');await submit();
 const {shop:s}=(await read()).plan;
 assert.equal(s.shipping.outsource.boxes,3);assert.equal(s.shipping.outsource.queue,0);
 assert.equal(s.shipping.outsource.last.qty,2);assert.equal(s.line.packed,16);
 assert.equal(s.line.cartons,356);
 await hit(packing);assert.match(await el('#outsideFill').innerText(),/8 pcs sent · 3 cartons dispatched/);
 assert.deepEqual(errors,[]);
 console.log('PASS operator pause and resume, carton fit, persisted partial, 3 + 3 + 2 vendor parts and 16 customer sleeves')
}finally{await browser.close()}
