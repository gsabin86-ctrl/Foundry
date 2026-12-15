import assert from 'node:assert/strict';
import {initial,unit,insert,readPlan} from '../src/shop.mjs';
import {emptyFloor} from '../src/shops.mjs';
import {advance,finishDefaults} from '../src/ops.mjs';
import {onePerson,newWorker} from '../src/task-catalog.mjs';
import {assignCrew} from '../src/personnel.mjs';
import {cartStatus,switchTransport,cartFull} from '../src/carts.mjs';
import {handCall} from '../src/cell-pass.mjs';
import {inspectionQueue} from '../src/inspection-tasks.mjs';
import {laneFor} from '../src/conveyor.mjs';
import {floor as renderFloor} from './people-floor.mjs';
import {checkSeconds} from '../src/shipping.mjs';

function floor(kind='mill',qty=3,route=[],auto=false,outside=false){
 const p=emptyFloor(initial());
 p.shop.transport='cart';
 const w=onePerson(p).workers[0];
 insert(p,{...unit(kind,1),auto,outside,packMode:'person',route,
   finishing:route.map(k=>k==='deburr'?{...finishDefaults(k),staffed:true}:finishDefaults(k))});
 const m=p.bays[0];
 m.target=qty;m.every=0;m.stock.local=qty;m.stock.received=m.tray?1:qty;
 m.seconds=m.cycle-10;
 if(!m.tray)m.cartBatch=3;
 w.at=auto?'qc:0':1;
 assignCrew(p);
 return p
}

const close=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' vs '+b);
const operator=p=>p.shop.personnel.workers[0];
const route=['deburr','wash','optical'];
const push='cart:1',finish='finish:1:0',qc='qc:0';
function until(p,condition){
 for(let i=0;i<3600&&!condition(p.bays[0]);i++)advance(p,1/60);
 assert(condition(p.bays[0]),'Timed out waiting for handoff')
}
{
 // The operator moves each fixture through all three in-cell stations
 // before calling a cart. No one is qualified for delivery yet.
 let p=floor('mill',3,route),w=operator(p);
 w.all=false;w.tasks=[1,finish];
 until(p,m=>!!handCall(m));
 assert.equal(p.bays[0].cart.trips,0);
 advance(p,30);
 let m=p.bays[0],v=cartStatus(p,m);
 assert.equal(m.done,3);assert.equal(v.state,'Unassigned');assert.equal(v.qty,3);
 assert.deepEqual(m.cart.ids,[1,2,3]);assert.equal(v.trips,0);
 assert.equal(inspectionQueue(p),0);close(w.time.by[finish],3*8.2);
 assert(m.conveyor.items.every(a=>a.t>laneFor(p,m,0).times.at(-1).stop));
 p=readPlan(p);operator(p).tasks.push(push);
 until(p,m=>m.cart.elapsed>3);
 assert.equal(p.bays[0].cart.from,-1);assert.equal(p.bays[0].cart.to,route.length);
 assert.equal(cartStatus(p,p.bays[0]).qty,3);
 p=readPlan(p);advance(p,2);
 m=p.bays[0];assert.equal(m.cart.trips,1);assert.equal(inspectionQueue(p),3);
 assert.equal(p.shop.shipping.inspected,0);assert.equal(p.shop.line.packed,0);
 operator(p).tasks.push(qc,'pack:1');
 until(p,m=>m.cart.index===1);
 p=readPlan(p);advance(p,10);
 m=p.bays[0];w=operator(p);
 assert.equal(p.shop.shipping.inspected,3);assert.equal(p.shop.line.packed,3);
 assert.equal(m.cart.trips,2);assert.equal(m.cart.from,-1);
 assert.equal(m.conveyor.pending,0);assert.equal(m.conveyor.items.length,0);
 close(w.time.by[push],m.cart.seconds);close(w.time.by[qc],3*checkSeconds.direct)
}
{
 // An arm moves the tray through local operations. A person takes
 // the good pockets to final QC and brings them on to packing.
 let p=floor('swiss',4,route,true),m=p.bays[0];
 m.inspection='cmm';m.every=3;
 assert(laneFor(p,m,0).rail);
 until(p,m=>m.cart.elapsed>3);
 assert.equal(m.cart.qty,3);assert.equal(m.cart.to,route.length);
 p=readPlan(p);until(p,m=>m.tray.loads[0]?.checked===1);
 p=readPlan(p);advance(p,15);m=p.bays[0];
 assert.equal(m.held,1);assert.equal(m.tray.loads.length,0);
 assert.equal(m.cart.trips,2);assert.equal(m.cart.from,-1);
 close(operator(p).time.by[qc],3*checkSeconds.cmm);
 assert.equal(p.shop.line.packed,3)
}
{
 // Every serial requires its own local operation, including a rejected
 // serial when the first check comes after deburring. No plate rides
 // the cart before that operation and the first inspection are complete.
 for(const kind of ['swiss','mill','five'])for(const auto of [true,false]){
   const p=floor(kind,4,route,auto),m=p.bays[0];
   m.every=3;
   if(!m.tray)delete m.cartBatch;
   until(p,m=>cartStatus(p,m).qty>0);
   if(!m.tray){
     const load=cartStatus(p,m);
     assert.equal(load.qty,1);assert.equal(load.trips,0);assert.equal(load.target,load.capacity);
     assert.equal(m.cart.to,-1)
   }
   const resumed=readPlan(p);advance(resumed,55);
   const v=resumed.bays[0];
   close(operator(resumed).time.by[finish],4*8.2);
   assert.equal(v.held,1);assert.equal(resumed.shop.line.packed,3);
   assert.equal(v.cart.trips,2);
   if(v.tray)assert.equal(v.tray.rejects,1)
 }
}
{
 // A separate machine tender cannot substitute for an absent handler.
 const p=floor('mill',1,['optical'],true),m=p.bays[0],w=operator(p);
 m.postRobot=false;w.all=false;w.tasks=[push,qc,'pack:1'];
 advance(p,5);assert.equal(m.done,1);
 assert.equal(m.conveyor.items[0].t,0);
 assert.equal(cartStatus(p,m).qty,0);
 w.tasks.push(m.id);advance(p,10);
 assert(w.time.by[m.id]>0);assert.equal(p.shop.line.packed,1)
}
{
 const p=floor('turn',5,route,false,true);
 advance(p,65);
 assert.equal(p.bays[0].cart.trips,2); // 3 + 2, both straight to outside packing
 assert.equal(p.shop.vendor,5);assert.equal(p.shop.shipping.inspected,0);
 assert.equal(p.shop.shipping.outsource.queue,0);
 assert(operator(p).time.by['pack:outside']>0)
}
{
 // A one-person shop must complete the final partial lot, at any speed.
 for(const step of [1/60,60]){
   const p=floor('mill',4,route);
   for(let i=0;i<Math.round(60/step);i++)advance(p,step);
   assert.equal(p.bays[0].cart.trips,4);assert.equal(p.shop.line.packed,4);
   close(operator(p).time.by[push],p.bays[0].cart.seconds)
 }
}
{
 const p=floor('turn',40,route),w=operator(p);
 w.all=false;w.tasks=[1];advance(p,90);
 const m=p.bays[0];
 assert(cartFull(p.shop,m));assert(m.done<m.target);assert.equal(m.cart.trips,0);
 w.all=true;advance(p,240);assert.equal(m.done,40);assert.equal(p.shop.line.packed,40)
}
{
 // Two active cells cannot occupy the same QC dock at once.
 const p=floor('mill',1,[],true);
 insert(p,{...unit('mill',2),auto:true,route:[],finishing:[]});
 const second=p.bays.find(m=>m.id===2);
 second.target=second.stock.local=second.stock.received=1;
 second.seconds=second.cycle-10;second.every=0;
 newWorker(p).tasks=['cart:2'];newWorker(p).tasks=[push];
 for(let i=0;i<400;i++){
   advance(p,1/60);
   assert(p.bays.filter(m=>m.cart.from===0||m.cart.to===0&&m.cart.elapsed>0).length<=1)
 }
 assert.equal(p.shop.shipping.inspected,2);
 assert(p.bays.every(m=>m.cart.trips===2))
}
{
 // The purchase preserves work in transit and a partly inspected tray.
 for(const kind of ['mill','swiss']){
   let p=floor(kind,4,['wash'],true);
   until(p,m=>m.tray?m.tray.loads[0]?.checked===1:m.cart.elapsed>4);
   switchTransport(p,'belt');p=readPlan(p);advance(p,60);
   assert.equal(p.shop.line.packed,4);assert.equal(p.shop.shipping.inspected,4);
   close(operator(p).time.by[qc],4*checkSeconds.direct)
 }
 // A pre-cart layout has shorter local transfers. Installing carts
 // during a final check cannot repeat that inspection or any finishing.
 let p=floor('mill',1,route);
 delete p.shop.transport;p=readPlan(p);
 until(p,()=>operator(p).time.by[qc]>5);
 switchTransport(p,'cart');p=readPlan(p);advance(p,10);
 close(operator(p).time.by[qc],checkSeconds.direct);
 close(operator(p).time.by[finish],8.2);assert.equal(p.shop.line.packed,1)
}
// Follow the same person through the visible handoff. When the payload
// leaves the shelf, there must be no leftover copy on the local rollers.
for(const kind of ['mill','swiss']){
 const p=readPlan(floor(kind,3,route)),m=p.bays[0],w=operator(p),world=renderFloor(p);
 let local=false,pushed=false;
 for(let i=0;i<1100;i++){
   advance(p,1/60);
   const actor=world.draw().get(w.id);
   assert(actor);
   if(actor.name==='In-cell transfer · 1')local=true;
   if(m.cart.elapsed>3&&m.cart.qty){
     assert.equal(actor.name,'Cart handler · 1');
     assert(!world.samples[1].pallets.some(o=>o.visible));
     pushed=true
   }
 }
 assert(local&&pushed);assert.equal(p.shop.line.packed,3)
}
console.log('PASS · staffed local handoffs, complete cart loads, shared QC dock, outside packing, saves and upgrades')
