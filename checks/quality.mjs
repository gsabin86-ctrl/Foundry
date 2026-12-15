import assert from 'node:assert/strict';
import {initial,insert,readPlan,unit,removeBay} from '../src/shop.mjs';
import {emptyFloor} from '../src/shops.mjs';
import {capacity,advance,freshJob} from '../src/ops.mjs';
import {qcActive,assigned,currentSample} from '../src/qc.mjs';
import {floorPlan} from '../src/quality-rounds.mjs';
import {finalProgram} from '../src/quality.js';
import {accept,serveDock,release,stagingPads,sumLots} from '../src/shipping.mjs';
import {dispatch} from '../src/materials.mjs';

function setup(n=1){
 const p=emptyFloor(initial());
 for(let j=0;j<n;j++)assert(insert(p,unit('mill',j+1)));
 dispatch(p);return p
}
// A longer inspection means more time at the instrument. Walking to and
// from it stays at shop-floor pace, with no motion during measurement.
for(const inspection of ['optical','cmm']){
 const p=finalProgram({...setup().bays[0],inspection});
 let before=p.at(0),peak=0,working=false;
 for(let i=1;i<=Math.ceil(p.duration*50);i++){
   const state=p.at(i/50);
   const rate=(state.walk-before.walk)*50;
   assert(rate>=-1e-7&&rate<1.4);
   peak=Math.max(peak,rate);
   if(state.shape){
     working=true;
     assert.equal(state.step,1);assert.equal(state.heading,0)
   }
   before=state
 }
 assert(working&&peak>1);
 assert.equal(before.step,0);
}
// Legacy bypasses now use the staffed hand bench. A queued job keeps
// its original inspection method even if the lane is reassigned.
for(const [method,cycle] of [['direct',25],['optical',20],['cmm',75]]){
 const p=setup(),s=p.shop,c=s.shipping,m=p.bays[0];
 assert.equal(s.qc.people,1);
 assert.equal(stagingPads(p),2);
 assert.equal(qcActive(p),true);
 c.carton.pieces=1; // Isolate release timing from carton accumulation.
 m.inspection=method;m.assembly=true;
 accept(s,m,1);s.processed++;
 m.inspection='optical';
 serveDock(s,cycle-1);assert.equal(sumLots(c,'check'),1);
 assert.equal(c.inspected,0);assert.equal(s.line.packed,0);
 const loaded=readPlan(p);
 serveDock(loaded.shop,1);assert.equal(loaded.shop.shipping.inspected,1);
 serveDock(s,1);assert.equal(sumLots(c,'hold'),1);
 release(c,m.id,m.batch);serveDock(s,s.line.packSec);assert.equal(s.line.packed,1);
 assert.equal(c.inspected,1);
 delete p.shop.qc;assert.equal(readPlan(p).shop.qc.people,1);
}
{
 const p=setup(),s=p.shop,m=p.bays[0];
 s.shipping.carton.pieces=1;
 s.shifts=1;s.shiftHours=8;s.minutes=480;
 accept(s,m,1);s.processed++;advance(p,960);
 assert.equal(s.shipping.inspected,0);assert.equal(s.qc.elapsed,0);
 advance(p,25/60);assert.equal(s.shipping.inspected,1);
 assert.equal(s.line.packed,0);
 advance(p,1);assert.equal(s.line.packed,1);
 s.qc.people=0;assert.throws(()=>readPlan(p));
}
{
 const p=setup(4),s=p.shop,q=s.qc,base=capacity(p);
 q.people=3;q.wage=32;
 assert.equal(capacity(p).crew,base.crew+2);
 assert.equal(capacity(p).pay,base.pay+64);
 assert.deepEqual([assigned(p,0).id,assigned(p,1).id],[1,3]);
 const onePiece=p.bays[0].cycle/60;
 for(const m of p.bays){m.stock.local=m.stock.received=12;m.every=0}
 p.bays[0].force=true;
 advance(p,onePiece);
 assert.equal(q.samples,2);assert.equal(q.findings,1);assert.equal(s.hold,1);
 // Each floor inspector takes one of two simultaneously completed parts.
 // The adjacent bay gets a check on its next available piece.
 const loaded=readPlan(p);advance(loaded,onePiece);assert.equal(loaded.shop.qc.samples,4);
 assert.deepEqual([assigned(loaded,0).id,assigned(loaded,1).id],[2,4]);
 assert.equal(currentSample(loaded,0).part,2);
 advance(p,onePiece*5);assert.equal(q.samples,4);
 assert.deepEqual(q.history.map(v=>v.id),[4,2,3,1]);
 assert.equal(s.hold,1);
 assert.equal(stagingPads(p),6);
 const u=readPlan(p);u.shop.qc.history[0].person=0;assert.throws(()=>readPlan(u))
}
// Simulated AQL 1.0, normal II. Sample demand follows output, including
// pauses and cycle changes. Unstaffed checks never count as completed.
for(const cycle of [60,30]){
 const p=setup(),s=p.shop,m=p.bays[0],q=s.qc;
 q.people=2;m.cycle=cycle;m.every=0;m.stock.received=m.stock.local=120;
 const rate=3600/cycle/15;
 assert.equal(floorPlan(p,m).samples,80);assert.equal(floorPlan(p,m).review,3);
 assert.equal(floorPlan(p,m).perHour,rate);
 advance(p,60);assert.equal(q.samples,rate);assert.equal(m.done,3600/cycle);
 advance(p,120);assert.equal(q.samples,8);assert.equal(floorPlan(p,m).due,8);
 assert.equal(currentSample(p,0),null);
 const legacy=structuredClone(p);delete legacy.shop.qc.lanes;
 for(const row of legacy.shop.qc.history)delete row.stamp;
 assert.equal(readPlan(legacy).shop.qc.lanes[0].checked,8);
 const invalid=structuredClone(p);invalid.shop.qc.lanes[0].checked=9;assert.throws(()=>readPlan(invalid));
 freshJob(m);assert.equal(floorPlan(p,m).checked,0);assert.equal(floorPlan(p,m).next,1)
}
{
 const p=setup(),s=p.shop,m=p.bays[0];
 m.cycle=30;m.target=10;m.every=2;m.outside=true;m.stock.received=m.stock.local=10;
 s.qc.people=2;advance(p,5);
 assert.equal(s.qc.samples,10);assert.equal(s.qc.findings,5);
 assert.equal(s.vendor,5);assert.equal(s.hold,5);assert.equal(m.held,5);
 assert.equal(floorPlan(p,m).findings,5)
}
{
 const p=setup(),s=p.shop,m=p.bays[0];
 m.cycle=1;m.target=120;m.every=0;m.stock.received=m.stock.local=120;
 s.qc.people=2;advance(p,2);
 assert.equal(floorPlan(p,m).due,13);
 assert.deepEqual(s.qc.history.map(v=>v.part),[101,76,51,26,1]);
 // A check selected inside a multi-piece tick keeps its production number.
 assert.equal(s.qc.samples,5);
 assert.deepEqual(readPlan(p).shop.qc.lanes,s.qc.lanes)
}
{
 const p=setup(),s=p.shop,m=p.bays[0];
 m.cycle=60;m.stock.received=m.stock.local=120;
 advance(p,60);assert.equal(s.qc.samples,0);assert.equal(floorPlan(p,m).due,4);
 s.qc.people=2;advance(p,60);assert.equal(s.qc.samples,8);
 assert(s.qc.history.every(log=>log.part>60));
}
// Automatic production outside staffed hours earns no samples. The total
// current-lot count must outlive the 20 history entries and survive reload.
{
 const p=setup(),s=p.shop,m=p.bays[0];
 m.auto=true;m.lights=true;m.outside=true;m.cycle=5;m.every=0;
 m.stock.local=m.stock.received=1200;
 s.qc.people=2;s.shifts=1;s.shiftHours=8;s.minutes=480;
 advance(p,1);assert.equal(m.done,12);assert.equal(s.qc.samples,0);
 s.minutes=1440;advance(p,50);
 const loaded=readPlan(p);assert.equal(loaded.shop.qc.history.length,20);
 assert(floorPlan(loaded,loaded.bays[0]).checked>20);
 // Normal saves respect the machining minimum. Restore this synthetic
 // throughput for the rest of the high-volume sampling test.
 assert.equal(loaded.bays[0].cycle,unit('mill',1).cycle);
 loaded.bays[0].cycle=m.cycle;
 advance(loaded,65);assert.equal(loaded.bays[0].done,1200);assert.equal(loaded.shop.qc.samples,80)
}
{
 const p=setup(4),s=p.shop,c=s.shipping;
 c.slots[4]={id:4,batch:1,unitLb:1,count:6};s.line.packed=s.processed=6;
 p.bays.length=1;dispatch(p);
 assert.equal(stagingPads(p),5); // Existing lot retains its position.
 c.slots[4]=null;c.sent=6;dispatch(p);assert.equal(stagingPads(p),2);
 p.bays[0].outside=true;dispatch(p);assert.equal(stagingPads(p),1);assert(!qcActive(p));
 p.minDepth=p.depth;
 removeBay(p,true);assert.equal(readPlan(p).minDepth,p.depth);
}
console.log('PASS · staffed final QC, saved queues, shift boundaries, rounds, sample holds and variable staging');
