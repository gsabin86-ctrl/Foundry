import assert from 'node:assert/strict';
import {initial,insert,readPlan,unit,removeBay} from '../src/shop.mjs';
import {emptyFloor} from '../src/shops.mjs';
import {capacity,advance} from '../src/ops.mjs';
import {qcActive,assigned} from '../src/qc.mjs';
import {accept,serveDock,release,stagingPads,sumLots} from '../src/shipping.mjs';
import {dispatch} from '../src/materials.mjs';

function setup(n=1){
 const p=emptyFloor(initial());
 for(let j=0;j<n;j++)assert(insert(p,unit('mill',j+1)));
 dispatch(p);return p
}
// Legacy bypasses now use the staffed hand bench. A queued job keeps
// its original inspection method even if the lane is reassigned.
for(const [method,cycle] of [['direct',25],['optical',20],['cmm',75]]){
 const p=setup(),s=p.shop,c=s.shipping,m=p.bays[0];
 assert.equal(s.qc.people,1);
 assert.equal(stagingPads(p),2);
 assert.equal(qcActive(p),true);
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
 for(const m of p.bays){m.stock.local=m.stock.received=12;m.cycle=119;m.every=0}
 p.bays[0].force=true;
 advance(p,4);
 assert.equal(q.samples,2);assert.equal(q.findings,1);assert.equal(s.hold,1);
 const loaded=readPlan(p);advance(loaded,5);assert.equal(loaded.shop.qc.samples,2);
 advance(p,10);assert.equal(q.samples,4);
 assert.deepEqual(q.history.map(v=>v.id),[4,2,3,1]);
 assert.equal(s.hold,1);
 assert.equal(stagingPads(p),6);
 const u=readPlan(p);u.shop.qc.history[0].person=0;assert.throws(()=>readPlan(u))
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
