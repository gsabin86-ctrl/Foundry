import assert from 'node:assert/strict';
import {initial,insert,unit,readPlan} from '../src/shop.mjs';
import {defaultDemo,emptyFloor} from '../src/shops.mjs';
import {switchTransport} from '../src/carts.mjs';
import {advance,finishDefaults} from '../src/ops.mjs';
import {onePerson} from '../src/task-catalog.mjs';
import {roundStock} from '../src/drive.mjs';
import {orderMaterial} from '../src/materials.mjs';
import {lengthYield} from '../src/workpieces.mjs';
import {routeCounts} from '../src/conveyor.mjs';
import {trayGood} from '../src/trays.mjs';

const sum=(list,value)=>list.reduce((n,a)=>n+value(a),0);
const route=['grind','coat','optical'];
function order(kind,mode,{auto=true,job=0,target=8,every=4,steps=route,outside=false,saw=false}={}){
 const p=emptyFloor(initial()),s=p.shop;
 s.transport=mode;s.line.saw=saw;s.shipping.trigger=1;
 onePerson(p);
 insert(p,{...unit(kind,1,job),auto,target,every,route:steps,finishing:steps.map(finishDefaults),outside});
 const m=p.bays[0];
 if(m.tray)m.tray.size=5;else m.cartBatch=3;
 m.stock.autoStage=true;
 const units=roundStock(m)||saw?Math.ceil(target/lengthYield(m)):target;
 orderMaterial(p,m,units,saw?'saw':'buy');
 return p
}

// At each observation a completed serial belongs to one of three groups:
// held, still on the cell route (including its cart), or at the dock and beyond.
// A mill can have an extra serial at the output while the gripper returns.
// Its blank is still charged to local stock until the cycle completes.
function inProcess(p,m){
 const a=m.stock,h=p.shop.line.haul;
 const carried=h?.id===m.id&&h.picked&&!h.placed&&['round','bought','cut'].includes(h.source)?h.qty:0;
 const raw=(a.round+a.square)*lengthYield(m)+a.remnant+a.cut+a.bought+a.local+
   (a.staged+carried)*(roundStock(m)?lengthYield(m):1);
 assert.equal(a.received,raw+(a.returned||0)+a.used,'received stock balance');
 assert.equal(a.used,m.done);
 const f=m.conveyor,items=m.tray?.loads??f?.items??[];
 const ids=new Set(items.map(a=>a.n));
 assert.equal(ids.size,items.length,'duplicate carrier');
 for(const n of m.cart?.ids||[])assert(ids.has(n),'cart references a missing serial');
 const flow=routeCounts(p,m);
 assert.equal(flow.pending+flow.released+flow.held,m.done);
 assert(flow.pending>=0&&flow.released>=0&&flow.held>=0);
 const pending=m.tray?trayGood(m.tray):f?.pending??0;
 assert(pending>=0&&pending<=m.done-m.held);
 if(f){
   const periodic=!m.outside||m.route.some(k=>k==='cmm'||k==='optical');
   let goods=items.filter(v=>v.n<=m.done&&!v.h).length;
   // Serial numbers waiting at the machine include an active floor sample.
   for(let n=f.sent+1;n<=m.done;n++)
     if(!f.exceptions.includes(n)&&!(periodic&&m.every&&n%m.every===0))goods++;
   assert.equal(pending,goods,'routed and waiting serials')
 }
 return pending
}
function balance(p,prior=0){
 const s=p.shop,l=s.line,c=s.shipping,o=c.outsource;
 const pending=sum(p.bays,m=>inProcess(p,m));
 assert.equal(s.processed,prior+sum(p.bays,m=>m.done));
 assert.equal(prior+sum(p.bays,m=>routeCounts(p,m).released),l.queue+l.packed+s.vendor);
 assert.equal(s.hold,sum(p.bays,m=>m.held));
 assert.equal(l.queue,sum(c.lots,v=>v.check+v.hold+v.ready));
 assert.equal(o.queue,sum(o.lots,v=>v.ready));
 assert.equal(l.packed,c.sent+sum(c.slots.filter(Boolean),v=>sum(v.boxes,n=>n)));
 assert.equal(s.processed,s.hold+pending+l.queue+l.packed+s.vendor,'cut to dispatch');
 return pending
}
function reload(p,prior){
 const next=readPlan(JSON.parse(JSON.stringify(p)));
 assert.equal(balance(next,prior),balance(p,prior));
 return next
}
function finish(p){
 advance(p,120);
 assert.equal(balance(p),0);
 const s=p.shop,m=p.bays[0],good=m.target-m.held;
 assert.equal(m.done,m.target);
 assert.equal(s.shipping.inspected,m.outside?0:good);
 assert.equal(s.shipping.sent,m.outside?0:good);
 assert.equal(s.vendor,m.outside?good:0);
 assert.equal(s.shipping.outsource.queue,0);
 assert.equal(m.tray?.loads.length??m.conveyor.items.length,0);
 reload(p)
}

// Start with only an order at receiving. Sample real forklift trips,
// in-cell passes, cart or belt transfers, release, packing and shipment.
for(const kind of ['swiss','turn','mill','five'])for(const mode of ['belt','cart']){
 let p=order(kind,mode,{auto:kind!=='turn'&&kind!=='mill',saw:kind==='five'});
 for(let i=0;i<850;i++){
   advance(p,5/60);balance(p);
   if(i%59===7)p=reload(p)
 }
 finish(p);
 assert.equal(p.bays[0].held,2)
}

// Run the real four-cell demo through a full five-axis cart and a final
// partial one. Include the previous shift's loaded pallets exactly once.
for(const mode of ['cart','belt']){
 let p=defaultDemo();
 const prior=p.shop.line.packed,five=p.bays[3];
 if(mode==='cart'){
   switchTransport(p,mode);
   const key='cart:'+five.id,crew=p.shop.personnel.workers;
   assert(crew.some(w=>w.tasks.includes(key)),'the demo has a handler for cell 4')
 }
 for(const m of p.bays)m.target=m.kind==='swiss'?35:13;
 for(let t=0;t<180;t++){
   advance(p,1);balance(p,prior);
   if(t%19===7)p=reload(p,prior)
 }
 assert(p.bays.every(m=>m.done===m.target));
 const accepted=outside=>sum(p.bays.filter(m=>m.outside===outside),m=>m.done-m.held);
 assert.equal(p.shop.shipping.inspected,accepted(false));
 assert.equal(p.shop.shipping.sent,prior+accepted(false));
 assert.equal(p.shop.vendor-p.shop.shipping.outsource.queue,accepted(true))
}

// Hold the cart call while production builds up, then release the same
// tray or set of loose serials. The manual lathe takes three per push.
for(const swiss of [true,false]){
 let p=order(swiss?'swiss':'turn','cart',{auto:swiss,job:swiss?1:0,steps:['wash','optical'],every:0,target:12});
 if(swiss)p.bays[0].tray.size=3;
 const w=p.shop.personnel.workers[0];
 w.all=false;w.tasks=w.tasks.filter(k=>k!=='cart:1');
 advance(p,35);
 p=reload(p);
 const m=p.bays[0];
 assert.equal(m.cart.trips,0);assert.equal(m.cart.qty,3);
 assert.deepEqual(m.cart.ids,swiss?[3]:[1,2,3]);
 assert.equal(balance(p),m.done);
 p.shop.personnel.workers[0].tasks.push('cart:1');
 finish(p)
}

// With no inline check, one Swiss tray can have multiple holds. Resume
// mid-gauge after every pocket, retaining the original rejects exactly once.
for(const mode of ['cart','belt']){
 let p=order('swiss',mode,{steps:[],target:5,every:2});
 const seen=new Set();
 for(let i=0;i<1000;i++){
   advance(p,1/60);balance(p);
   const tray=p.bays[0].tray.loads[0];
   if(!tray?.checked||seen.has(tray.checked))continue;
   seen.add(tray.checked);
   p=reload(p);
   const restored=p.bays[0].tray.loads[0];
   assert.equal(restored.bad,2);assert.equal(restored.checked,tray.checked);
   assert.equal(restored.t,tray.t)
 }
 assert.deepEqual([...seen],[1,2,3,4]);
 finish(p)
}

// Handed-off trays must also clear the exact end of the bin exchange
// when the tender has gone to a different station.
{
 const p=order('swiss','belt',{auto:false,steps:[]});
 p.bays[0].tray.size=3;
 finish(p)
}

// A fast pin can be on the floor inspector's table while the previous
// pin is still in the gripper over the first well of the next tray.
{
 let p=order('swiss','belt',{job:1,steps:[],target:32,every:3}),overlap=false;
 for(let i=0;i<1200;i++){
   advance(p,1/60);balance(p);
   const t=p.bays[0].tray;
   if(!t.buffer.length||!t.picks.length)continue;
   overlap=true;
   p=reload(p);
   assert.deepEqual(p.bays[0].tray.buffer,t.buffer);
   assert.deepEqual(p.bays[0].tray.picks,t.picks)
 }
 assert(overlap);
 finish(p)
}

// A missing attendant cannot cause a second discharge on an occupied
// locator. The full buffer holds the machine until the handler returns.
{
 let p=order('mill','belt',{target:20,every:0,steps:['wash']});
 p.bays[0].postRobot=false;
 const w=p.shop.personnel.workers[0];w.all=false;w.tasks=['driver'];
 advance(p,60);p=reload(p);
 const m=p.bays[0],f=m.conveyor;
 assert.equal(f.items.length,1);assert.equal(f.items[0].t,0);
 assert.equal(m.done-f.sent,12);
 p.shop.personnel.workers[0].all=true;
 finish(p)
}

// No downstream inspector exists on this route. A failed floor sample
// must not travel to the vendor or displace the next accepted serial.
for(const kind of ['turn','mill'])for(const mode of ['cart','belt']){
 let p=order(kind,mode,{steps:[],outside:true});
 p.bays[0].force=true;
 let resumed=false;
 for(let i=0;i<600;i++){
   advance(p,2/60);balance(p);
   const a=p.shop.qc.lanes[0]?.pending;
   if(!a)continue;
   assert(p.bays[0].conveyor.sent<a.part,'floor sample already handed off');
   if(a.fail&&!resumed){p=reload(p);resumed=true}
 }
 assert(resumed);
 finish(p);assert(p.bays[0].held>0)
}
console.log('PASS · received stock, WIP serials, delayed carts, Swiss pocket saves, holds, packing and dispatch');
