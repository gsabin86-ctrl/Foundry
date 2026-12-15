import assert from 'node:assert/strict';
import {Group} from 'three';
import {initial,insert,unit} from '../src/shop.mjs';
import {advance} from '../src/ops.mjs';
import {emptyFloor} from '../src/shops.mjs';
import {onePerson,reconcile} from '../src/task-catalog.mjs';
import {packingStations} from '../src/packing-station.js';
import {sortRoute} from '../src/sort-motion.mjs';
import {accept,packingCount,packingDemand,packingBusy,packingBoundary,
  packSeconds,sealSeconds,sendAt,serveDock,checkSeconds} from '../src/shipping.mjs';

const near=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' vs '+b);
function fixture(modes,manual=false){
 const p=emptyFloor(initial()),s=p.shop,c=s.shipping,l=s.line;
 c.sorter.manual=manual;c.carton.pieces=1;
 modes.forEach((mode,i)=>{
   const m=unit('mill',i+1);
   assert(insert(p,m));
   const lane=p.bays.find(b=>b.id===m.id);
   Object.assign(lane,{outside:mode==='outside',packMode:mode==='robot'?'robot':'person',done:1,target:1});
   accept(s,lane,1);s.processed++
 });
 const [w]=onePerson(p).workers;
 const run=seconds=>serveDock(s,seconds,packingCount(p),p.bays,0,()=>2);
 return {p,s,c,l,w,run}
}

// One cross-trained employee can inspect, pack either route and sort.
// No work is credited during a walk or at a different packing position.
{
 const {p,c,l,w,run}=fixture(['person','outside'],true);
 const [v]=c.lots,[o]=c.outsource.lots,pick=packSeconds(l,false),seal=sealSeconds(l,false);
 l.sharedPacker=true;
 w.at='pack:1';
 run(100);
 assert.equal(c.inspected,0);assert.equal(o.open,null);assert(!packingDemand(p,w.at));
 w.at='qc:0';run(checkSeconds[v.inspection]);
 assert.equal(c.inspected,1);assert(packingDemand(p,'pack:1'));
 w.to='pack:1';run(100);
 assert.equal(v.open,null);assert.equal(o.open,null);
 w.at=w.to;w.to=null;
 near(packingBoundary(p),pick);
 run(pick/2);assert(packingBusy(p,w.at));near(packingBoundary(p),pick/2);
 run(pick/2);assert(packingBusy(p,w.at));near(packingBoundary(p),sendAt*seal);
 run(sendAt*seal);assert.equal(v.close,sendAt);
 assert(!packingDemand(p,w.at));assert(!packingBusy(p,w.at));
 near(packingBoundary(p),2);assert(!packingDemand(p,'sort'));
 run(100);assert.equal(c.sorter.trip.time,2);assert(packingDemand(p,'sort'));
 assert(!packingBusy(p,'sort'));assert.equal(l.packed,0);
 w.at='pack:outside';run(pick+sendAt*seal);
 assert(!packingDemand(p,w.at));assert.equal(c.outsource.boxes,0);
 assert.equal(c.sorter.trip.time,2);
 w.at='sort';run(.1);assert(packingBusy(p,w.at));
 const t=c.sorter.trip,{place,end}=sortRoute(t);
 w.to='qc:0';run(100);near(t.time,2.1);
 assert.equal(c.outsource.boxes,1);assert.equal(l.packed,0);
 w.to=null;near(packingBoundary(p),place-t.time);
 run(place-t.time);assert.equal(l.packed,1);assert(packingBusy(p,w.at));
 run(end-t.time);assert(!packingDemand(p,w.at));assert.equal(c.sorter.trip,null);
 assert.equal(l.cartons,358)
}
// A packing robot needs no staff, but its manual sorter does.
{
 const {p,c,l,w,run}=fixture(['robot'],true);
 const [v]=c.lots;
 w.at='qc:0';run(checkSeconds[v.inspection]);
 assert(!packingDemand(p,'pack:1'));
 near(packingBoundary(p),packSeconds(l,true)+sendAt*sealSeconds(l,true));
 run(100);assert.equal(l.packed,0);assert.equal(c.sorter.trip.time,2);
 w.at='sort';run(100);assert.equal(l.packed,1)
}
// Final QC releases that were already earned on the conveyor cannot
// draw the same employee back for a second check at the bench.
{
 const {p,s,c,w,run}=fixture(['person']);
 const m=p.bays[0],v=c.lots[0];
 accept(s,m,3,3,3);
 assert.deepEqual([v.check,v.ready,c.inspected],[1,3,3]);
 w.at='qc:0';run(100);
 assert.deepEqual([v.check,v.ready,c.inspected],[0,4,4])
}
// Keep a carton's ready pieces together. The person can leave again
// if another piece is still on its way through finishing.
{
 const {p,s,c,l,w,run}=fixture(['person']);
 const m=p.bays[0],v=c.lots[0];
 c.carton.pieces=4;m.done=m.target=3;m.conveyor={pending:1};accept(s,m,1);
 w.at='qc:0';run(checkSeconds[v.inspection]*2);
 w.at='pack:1';const pick=packSeconds(l,false);
 near(packingBoundary(p),2*pick);
 run(pick);assert(packingBusy(p,w.at));
 run(pick);assert(!packingDemand(p,w.at));assert.equal(v.filled,2);
 run(100);assert.equal(l.packed,0);
 m.conveyor.pending=0;accept(s,m,1);w.at='qc:0';run(checkSeconds[v.inspection]);
 w.at='pack:1';run(100);
 assert.equal(l.packed,3);assert.equal(l.cartons,359)
}
// Leftover orders survive machine deletion. Supply and staging limits
// release the worker instead of monopolizing them until a truck arrives.
{
 const {p,c,l,w,run}=fixture(['person']);
 const [v]=c.lots;
 p.bays=[];reconcile(p);w.at='qc:0';run(checkSeconds[v.inspection]);
 assert(!packingDemand(p,'pack:1'));assert(packingDemand(p,'pack:0'));
 w.at='pack:0';l.cartons=0;run(60);
 assert(!packingDemand(p,w.at));assert.equal(v.open,null);
 l.cartons=1;c.pads=0;run(60);
 assert.equal(v.close,sendAt);assert(!packingDemand(p,w.at));
 c.pads=1;w.at='qc:0';run(60);assert.equal(l.packed,1)
}
{
 const {p,c,w,run}=fixture(['person'],true);
 const [v]=c.lots;
 c.pads=0;w.at='qc:0';run(checkSeconds[v.inspection]);
 w.at='pack:1';run(60);assert.equal(v.close,sendAt);
 assert.equal(packingBoundary(p),Infinity);
 c.pads=1;w.at='qc:0';near(packingBoundary(p,()=>2),2);
 run(2);assert(packingDemand(p,'sort'))
}
// The shop clock, including travel and labor, must give the same
// result when fast-forwarding as it does in short increments.
{
 const simulate=span=>{
   const {p,c,l,w}=fixture(['person','outside','robot'],true);
   c.auto=false;
   for(let t=0;t<600;t+=span)advance(p,span/60);
   assert.deepEqual([c.inspected,l.packed,c.outsource.boxes,c.sorter.trip],[2,2,1,null]);
   const {work,walk,idle,by}=w.time;
   near(work+walk+idle,600);
   assert(walk>0&&idle>0&&by.sort>0);
   const hand=packSeconds(l,false)+sendAt*sealSeconds(l,false);
   near(by['pack:1'],hand);near(by['pack:outside'],hand);
   return [work,walk,idle]
 };
 const skip=simulate(600);
 simulate(.5).forEach((n,i)=>near(n,skip[i]))
}
// In the real station rigs only the worker's current bench has a person.
{
 const {p,w,l}=fixture(['person','person','outside']);
 l.sharedPacker=true;
 const noop=()=>{},world=new Group(),draw=[];
 globalThis.document={documentElement:{dataset:{}},createElement:()=>({getContext:()=>({
   fillRect:noop,fillText:noop,createRadialGradient:()=>({addColorStop:noop})
 })})};
 packingStations(p,{world,layers:{flow:true}},(o,update)=>{world.add(o);draw.push(()=>update(o,0))},noop,noop);
 const visible=()=>{
   draw.forEach(fn=>fn());
   const people=[];
   world.traverseVisible(o=>{if(o.userData.person)people.push(o.userData.workerId)});
   return people
 };
 w.at='pack:1';assert.deepEqual(visible(),[w.id]);
 w.to='pack:outside';assert.deepEqual(visible(),[]);
 w.at=w.to;w.to=null;assert.deepEqual(visible(),[w.id]);
 w.at='qc:0';assert.deepEqual(visible(),[]);
 delete globalThis.document
}
console.log('PASS · one named worker across final QC, customer and outside packing, lot staging and idle benches');
