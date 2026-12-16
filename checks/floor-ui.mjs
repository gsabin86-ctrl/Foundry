// Real pointer events in a paused Build view. Seed only the shop and camera,
// keeping the entire path through raycasting, hover and card dispatch intact.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {defaultDemo,shelfKey} from '../src/shops.mjs';
import {insert,unit,tag,center,out,ft,pitch} from '../src/shop.mjs';
import {workerFor} from '../src/shift-roster.mjs';
import {gateZ,positions} from '../src/process-route.mjs';
import {sampleX} from '../src/cart-floor.mjs';
import {rackX,rackZ} from '../src/drive.mjs';

const plan=defaultDemo(),lathe=unit('turn',plan.next);
lathe.auto=false;
assert(insert(plan,lathe));
const inspector=workerFor(plan,'qc:0'),task='round:'+lathe.id;
assert(inspector&&inspector.id!==plan.shop.personnel.workers[0].id);
assert(!plan.shop.personnel.workers.some(w=>w.tasks.includes(task)));

const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const url=process.env.FOUNDRY_URL||new URL('../Foundry.html',import.meta.url).href;
const errors=[];
async function aim(target){
 const page=await browser.newPage({viewport:{width:1280,height:840},serviceWorkers:'block'});
 page.on('pageerror',error=>errors.push(error.message));
 page.setDefaultTimeout(16000);
 const state={target,angle:1.22,yaw:0,scale:10,running:false};
 const data=JSON.stringify({active:0,shops:[{plan,state}]});
 await page.addInitScript(({key,data})=>localStorage.setItem(key,data),{key:shelfKey,data});
 await page.goto(url,{waitUntil:'domcontentloaded'});
 const el=s=>page.locator(s);
 await el('#shopClock').waitFor();
 const canvas=el('#scene canvas'),r=await canvas.boundingBox();
 const x=r.x+r.width/2,y=r.y+r.height/2;
 async function select(kind,title){
   await page.mouse.move(x,y);
   const hint=el('#floorHint');
   await hint.waitFor();
   assert.equal(await hint.innerText(),title);
   assert.equal(await hint.getAttribute('data-kind'),kind);
   assert.equal(await canvas.evaluate(o=>o.style.cursor),'pointer');
   await page.mouse.click(x,y);
   await el('#modal').waitFor();
   await hint.waitFor({state:'hidden'})
 }
 return {page,el,select}
}
try{
 // Aim at the final inspector's torso, in front of the measuring bench.
 const worker=await aim([out+positions.direct,1.21,-plan.depth*ft/2+pitch/2+gateZ+.704]);
 await worker.select('person',inspector.name);
 assert(await worker.el('#workerOverview').isVisible());
 assert.equal(await worker.el('#workerName').inputValue(),inspector.name);
 assert(await worker.el('#duties input[value="qc:0"]').isChecked());
 await worker.el('#cancel').click();
 await worker.page.close();
 console.log('PASS · Hovering and clicking the final inspector opens their individual card');

 // Use the second rack so a generic Receiving card cannot pass this test.
 const rack=await aim([rackX(plan),1.53,rackZ(plan,1)]),swiss=plan.bays[1];
 await rack.select('station',`R2 · ${tag(swiss)} · Ø${swiss.stock.diameter}″ · ${swiss.stock.round} bars`);
 assert.equal(await rack.el('#poJob').inputValue(),String(swiss.id));
 await rack.page.close();
 console.log('PASS · Hovering a round bar rack shows inventory and opens its own work order');

 // A bench exists before its first assignment. Make an assignment through
 // that bench, then select it again to verify the saved worker and duty.
 const index=plan.bays.findIndex(m=>m.id===lathe.id);
 const {page,el,select}=await aim([sampleX(plan),.9,center(plan,index)]);
 const duty=el('#duties .focusDuty input[value="'+task+'"]');
 for(const assigned of [false,true]){
   await select('station',tag(lathe)+' · In-process inspection');
   assert.equal(await el('#modal h2').innerText(),'In-process inspection · '+tag(lathe));
   assert.equal((await el('#qcAssign').innerText()).trim(),assigned?'Edit coverage':'Assign inspector');
   if(assigned)assert.equal(await el('#benchStaff').innerText(),inspector.name);
   await el('#qcAssign').click();
   assert.equal(await el('#crewArea').inputValue(),String(lathe.id));
   assert(await duty.isVisible());
   assert.equal(await duty.isChecked(),assigned);
   if(assigned){
     assert.equal(await el('#workerName').inputValue(),inspector.name);
     break
   }
   await el('#workers [data-person="'+inspector.id+'"]').click();
   await duty.check();
   await el('#modalActions .primary').click();
   await el('#modal').waitFor({state:'hidden'})
 }
 assert.deepEqual(errors,[]);
 console.log('PASS · Unassigned lathe bench opens the exact inspection duty and retains coverage')
}finally{await browser.close()}
