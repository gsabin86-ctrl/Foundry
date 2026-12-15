// Drive the actual bundled animation loop with known frame intervals. This
// keeps a slow GPU or an irregular frame rate from changing the test result.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {nightShiftFloor,plateFloor,swissTrayFloor,sawLoadingFloor,packingFloor,shelfKey} from '../src/shops.mjs';
import {packingSpot} from '../src/pack-layout.mjs';
import {clock} from '../src/ops.mjs';
import {initial,center,mx} from '../src/shop.mjs';

const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const url=process.env.FOUNDRY_URL||new URL('../Foundry.html',import.meta.url).href;
const near=(a,b,why)=>assert.ok(Math.abs(a-b)<1e-6,why+' expected '+b+', got '+a);
const errors=[];
async function open(plan,state){
 const page=await browser.newPage({viewport:{width:1440,height:940},serviceWorkers:'block'});
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(({plan,state,shelfKey})=>{
   localStorage.setItem(shelfKey,JSON.stringify({active:0,shops:[{plan,state}]}));
   let time=0,queue=[];
   window.requestAnimationFrame=f=>queue.push(f);
   window.tick=ms=>{
     time+=ms;
     const batch=queue;queue=[];
     for(const f of batch)f(time)
   }
 },{plan,state,shelfKey});
 await page.goto(url,{waitUntil:'domcontentloaded'});
 let seconds=plan.shop.minutes*60,rate=state.speed||1,paused=false,hidden=false;
 async function step(ms,control=''){
   const data=await page.evaluate(({ms,control,shelfKey})=>{
     if(control==='hide'||control==='show'){
       Object.defineProperty(document,'hidden',{configurable:true,value:control==='hide'});
       document.dispatchEvent(new Event('visibilitychange'))
     }else if(control)document.getElementById(control).click();
     window.tick(ms);
     window.dispatchEvent(new Event('pagehide'));
     const {active,shops}=JSON.parse(localStorage.getItem(shelfKey));
     return {shop:shops[active].plan.shop,label:document.querySelector('#shopClock').textContent,
       speed:document.querySelector('#speed').textContent}
   },{ms,control,shelfKey});
   if(control==='speed')rate=rate===4?1:rate*2;
   if(control==='toggle')paused=!paused;
   if(control==='hide'||control==='show')hidden=control==='hide';
   if(!paused&&!hidden)seconds+=ms*rate/1000;
   near(data.shop.minutes*60,seconds,'Production clock after '+(control||ms+' ms'));
   assert.equal(data.label,clock({minutes:seconds/60},true),'Displayed time');
   assert.equal(data.speed,rate+'×');
   assert.deepEqual(errors,[]);
   return data.shop
 }
 await step(0);
 const saved=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).shops[0],shelfKey);
 return {step,saved,screen:()=>page.evaluate(()=>[document.querySelector('#machineSignal')?.dataset.status,document.querySelector('#cycleStage')?.textContent,document.querySelector('#chipNoteLive')?.textContent]),close:()=>page.close(),shift:()=>page.evaluate(()=>[document.getElementById('scene').classList.contains('afterHours'),document.querySelector('#shiftStatus:not([hidden])')?.textContent])}
}
try{
 // Run the actual zoomed-in Build view, never the study loop. The forklift
 // is occupied during the first seven cutoffs on the starter Swiss.
 const liveShop=initial(),sl=liveShop.bays[0];
 const live=await open(liveShop,{running:true,tour:sl.id,target:[mx,1.26,center(liveShop,0)],angle:.23,yaw:-.27,scale:12});
 await live.step(0,'cellDetail');
 await live.step(18500);
 const afterOne=await live.saved(),firstView=await live.screen();
 assert.equal(afterOne.plan.bays[0].done,1);near(afterOne.plan.bays[0].seconds,.5,'First restart');
 assert.equal(firstView[0],'production');assert.match(firstView[2],/conveyor paused.*10 g/);
 await live.step(6000);assert.notEqual((await live.screen())[1],firstView[1]);
 await live.step(235500);
 const afterSeven=await live.saved(),seventh=afterSeven.plan.bays[0];
 assert.equal(seventh.done,7);near(seventh.chipBuffer,.1,'Chips while waiting');
 near(seventh.seconds,260-18-sl.cycle*6,'No pickup delay');
 assert.equal((await live.screen())[0],'production');
 assert.deepEqual(afterSeven.state.target,afterOne.state.target);
 await live.step(40000);
 const eighth=(await live.saved()).plan.bays[0];
 assert.equal(eighth.done,8);near(eighth.chipBuffer,0,'Conveyor caught up');
 near(eighth.sack,.115,'Buffered chips and eighth cutoff delivered');
 await live.close();
 console.log('PASS zoomed Build view, active next stroke, seven cutoffs through pickup and full recovery');
 const evening=await open(nightShiftFloor(),{running:true});
 assert.deepEqual(await evening.shift(),[false,'Closing · 00:06']);
 await evening.step(7500);
 assert.deepEqual(await evening.shift(),[true,'Lights out']);
 const atClose=(await evening.saved()).plan.bays;
 await evening.step(8000);
 const after=(await evening.saved()).plan.bays;
 near(atClose[2].seconds,after[2].seconds,'Stopped at closing');
 near(after[0].seconds-atClose[0].seconds,8,'Swiss keeps cutting');
 await evening.step(1000,'toggle');
 assert.deepEqual(await evening.shift(),[true,'Lights out']);
 await evening.close();
 const next=nightShiftFloor();next.shop.minutes=1439.9;
 const morning=await open(next,{running:true});
 assert.deepEqual(await morning.shift(),[true,'Lights out']);
 await morning.step(7000);
 assert.deepEqual(await morning.shift(),[false,'Warm-up · 14:59']);
 await morning.step(898000);
 assert.deepEqual(await morning.shift(),[false,'Warm-up · 00:01']);
 near((await morning.saved()).plan.bays[2].seconds,next.bays[2].seconds,'No cutting during warm-up');
 await morning.step(2000);
 assert.deepEqual(await morning.shift(),[false,undefined]);
 near((await morning.saved()).plan.bays[2].seconds,next.bays[2].seconds+1,'Resumes at spindle ready');
 await morning.close();
 console.log('PASS 1× lights out, automated Swiss, stopped mill, next opening, 15-minute warm-up and restart');
 for(const robot of [false,true]){
   const demo=await open(plateFloor(robot),{running:true});
   const m=(await demo.saved()).plan.bays[0];
   assert.equal(m.conveyor.items.length,12);assert.equal(m.cart.trips,0);
   await demo.step(60000);
   const arrived=(await demo.saved()).plan.bays[0];
   assert.equal(arrived.cart.from,2);assert.equal(arrived.cart.to,2);
   assert.equal(arrived.cart.ids.length,12);
   await demo.close()
 }
 console.log('PASS · hand and robot mill demos deliver one full 12-plate cart to final QC');
 const tray=await open(swissTrayFloor(),{running:true});
 await tray.step(1900);
 assert.equal((await tray.saved()).plan.bays[0].tray.count,24);
 await tray.step(6900);
 const transfer=await tray.saved();
 assert.equal(transfer.plan.shop.vendor,0);
 const route=transfer.plan.bays[0].tray;
 assert.equal(route.count,24);
 assert.equal(route.picks[0].n,25);
 assert.equal(route.loads.length,0);
 await tray.close();
 const washin=await open(transfer.plan,transfer.state);
 await washin.step(24000);
 assert.equal((await washin.saved()).plan.shop.vendor,25);
 await washin.step(82000);
 const cart=await washin.saved();
 assert.equal(cart.plan.shop.vendor,28);
 assert.equal(cart.plan.shop.shipping.outsource.lots[0].cassettes[1][1],3);
 await washin.step(150000);
 const shipped=(await washin.saved()).plan.shop.shipping.outsource;
 assert.equal(shipped.last.qty,28);assert.equal(shipped.boxes,1);
 await washin.close();
 console.log('PASS Swiss 24 / 25 pockets, resume at optical, 25 + 3 through wash and one carton');
 const shop=initial();
 shop.bays[1].target=2;shop.bays[1].tray.size=1;
 const pins=await open(shop,{running:true,speed:4});
 await pins.step(5000);
 const {plan,state}=await pins.saved();
 const items=p=>p.bays[1].tray.loads;
 assert.deepEqual(items(plan).map(a=>a.n),[1,2]);
 near(items(plan)[0].t,20-plan.bays[1].cycle,'First pin at second release');
 await pins.close();
 const resume=await open(plan,state);
 await resume.step(250);
 const resumed=items((await resume.saved()).plan);
 assert.equal(resumed.length,2);
 near(resumed[0].t,21-plan.bays[1].cycle,'Lead pin after reopening');
 near(resumed[1].t,21-2*plan.bays[1].cycle,'Following pin after reopening');
 await resume.step(1000);
 assert.deepEqual(items((await resume.saved()).plan).map(a=>a.n),[2]);
 await resume.close();
 console.log('PASS two cutoffs at 4×, reload with both pallets, first handoff to packing');
 const p=sawLoadingFloor();
 const {step,close}=await open(p,{running:true,fixture:{type:'infeed',id:p.bays[0].id}});
 for(const ms of [16,81,29,374,500])await step(ms);
 const driving=await step(5000,'followLift');
 near(driving.line.haul.time*60,6,'Forklift approaching vendor');
 assert.ok((await step(11000)).line.haul.picked);
 assert.ok((await step(27000,'followLift')).line.haul.placed);
 assert.equal((await step(12000)).line.haul,null);
 const idle=await step(10000);
 assert.equal(idle.line.haul,null);
 assert.ok(idle.line.sawId,'Saw working while lift is parked');
 near(idle.minutes*60,186,'One shop second per second across pickup, drop, parking and idle');
 await step(1000,'plus');
 await step(1250,'speed');
 await step(1500,'speed');
 await step(1000,'speed');
 await step(30000,'toggle');
 await step(500,'followLift');await step(1000,'followLift');
 await step(0,'toggle');await step(1000);
 await step(1000,'hide');await step(90000);await step(0,'show');await step(1000);
 await close();
 console.log('PASS 1× pickup, drop, parked saw, camera changes, manual 2× and 4×, pause and hidden tab');
 const floor=packingFloor(),spot=packingSpot(floor,-1);
 const pack=await open(floor,{running:true,target:[spot.x,1.17,spot.z],scale:20});
 const picking=await pack.step(1000);
 near(picking.shipping.outsource.lots[0].pick,.75,'Hand pick');
 near(picking.shipping.lots[0].pick,.5,'Robot pick');
 await pack.step(9000);
 const loading=await pack.step(70000);
 assert.equal(loading.freight.rig?.kind,'customer');
 const rigTime=loading.freight.rig.time;
 near((await pack.step(1000)).freight.rig.time,rigTime+1,'Flatbed clock');
 assert.equal((await pack.step(120000)).freight.rig,null);
 await pack.step(1000);
 await pack.close();
 assert.equal(clock({minutes:1439.9999},true),'Day 1 · 23:59:59');
 assert.equal(clock({minutes:1440},true),'Day 2 · 00:00:00');
 console.log('PASS close-up hand and robot packing, flatbed loading, idle and midnight rollover')
}finally{await browser.close()}
