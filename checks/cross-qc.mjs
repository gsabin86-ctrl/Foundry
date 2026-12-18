import assert from 'node:assert/strict';
import {initial,unit,insert,readPlan} from '../src/shop.mjs';
import {emptyFloor} from '../src/shops.mjs';
import {advance,finishDefaults} from '../src/ops.mjs';
import {onePerson} from '../src/task-catalog.mjs';
import {workerFor} from '../src/presence.mjs';
import {inspectionDemand,inspectionBusy,inspectionBoundary,inspectionQueue} from '../src/inspection-tasks.mjs';
import {checkSeconds} from '../src/shipping.mjs';
import {climateDefaults} from '../src/climate.mjs';
import {crewPose,walkTime,preferCellBench,roundStation} from '../src/crew-path.mjs';
import {sampleX} from '../src/cart-floor.mjs';
import {cellSpots} from '../src/tool-layout.mjs';

const close=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' vs '+b);
function floor(kind='mill',n=1){
 const p=emptyFloor(initial());
 assert(insert(p,unit(kind,1)));
 const m=p.bays[0];
 m.auto=kind==='swiss';m.every=0;m.target=m.stock.local=n;
 m.stock.received=m.auto?1:n;
 m.route=['deburr'];m.finishing=[{...finishDefaults('deburr'),staffed:true}];
 m.seconds=m.cycle-10;
 const w=onePerson(p).workers[0];w.at=m.auto?'qc:0':1;
 return p
}
const finish='finish:1:0',round='round:1',qc='qc:0';
for(const transport of ['cart','belt']){
 // The sole employee tends a Swiss machine. The physical bench, walking
 // time, sample timer and departure position must all agree after reload.
 let p=floor('swiss'),m=p.bays[0],w=p.shop.personnel.workers[0];
 p.shop.transport=transport;m.auto=false;m.route=[];m.finishing=[];w.at=1;
 advance(p,11/60);
 assert.equal(w.to,round);assert(w.nextLocalRound);
 assert(w.travel<walkTime(p,{at:1,to:round}));
 assert.equal(p.shop.qc.lanes[0].pending.elapsed,0);
 const pose=crewPose(p,w);
 p=readPlan(p);w=p.shop.personnel.workers[0];
 assert.deepEqual(crewPose(p,w),pose);
 const bench=roundStation(p,0,w);
 assert(bench.local);close(bench.x,cellSpots(p,0).find(v=>v.type==='table').x);
 advance(p,(w.travel-w.walk+2)/60);
 assert.equal(w.at,round);close(inspectionBoundary(p,round),23);
 p=readPlan(p);w=p.shop.personnel.workers[0];
 const at=crewPose(p,w);
 close(at.x,bench.x);close(at.z,bench.z-.704);close(at.yaw,Math.PI);
 advance(p,23/60);close(w.time.by[round],25);
 assert.equal(p.shop.qc.history[0].employee,w.id);
 close(crewPose(p,w).x,at.x);close(crewPose(p,w).z,at.z);
 // A dedicated floor inspector uses the established sampling station.
 assert(!preferCellBench(p,{at:qc,tasks:[round]},round));
 close(roundStation(p,0,{at:round}).x,sampleX(p));
 p.bays[0].auto=true;
 assert(!preferCellBench(p,{at:1,tasks:[1,round]},round))
}
{
 // One machinist may make a part without a dedicated finisher. Neither
 // an unstaffed process nor a worker en route may advance it.
 let p=floor(),w=p.shop.personnel.workers[0];
 w.all=false;w.tasks=[1];
 advance(p,2);
 assert.equal(p.bays[0].done,1);
 assert(inspectionDemand(p,finish));assert(!inspectionBusy(p,finish));
 assert(!inspectionDemand(p,round));assert(!inspectionDemand(p,qc));
 assert.equal(p.shop.line.queue,0);assert.equal(p.shop.line.packed,0);
 p=readPlan(p);w=p.shop.personnel.workers[0];w.tasks.push(finish);
 // The worker is still beside the fixture. Only a step to the controls remains.
 advance(p,.1/60);
 assert.equal(w.to,finish);assert(!workerFor(p,finish));
 close(inspectionBoundary(p,finish),8.2);
 advance(p,1);
 close(w.time.by[finish],8.2);assert(!inspectionDemand(p,finish));
 assert(inspectionDemand(p,qc));assert.equal(p.shop.shipping.inspected,0);
 assert.equal(inspectionQueue(p),1);
 close(inspectionBoundary(p,qc),checkSeconds.direct);
 w.tasks.push(qc);p.shop.qc.hvac=false;advance(p,1);
 assert.equal(p.shop.shipping.inspected,0);assert(!inspectionDemand(p,qc));
 Object.assign(p.shop.qc,climateDefaults());advance(p,2);
 close(w.time.by[qc],checkSeconds.direct);
 assert.equal(p.shop.shipping.inspected,1);assert.equal(p.shop.line.queue,1);
 assert.equal(p.shop.line.packed,0);assert.equal(p.bays[0].conveyor.pending,0);
 w.tasks.push('pack:1');advance(p,3);
 assert.equal(p.shop.line.packed,1)
}
{
 // Save and resume one shared worker in the middle of an in-process
 // sample. It cannot complete in transit or be charged to final QC.
 let p=floor();
 for(let i=0;i<600&&!inspectionBusy(p,round);i++)advance(p,1/60);
 assert(inspectionBusy(p,round));assert.equal(p.shop.qc.samples,0);
 const left=inspectionBoundary(p,round);
 p=readPlan(p);close(inspectionBoundary(p,round),left);
 advance(p,(left-.1)/60);assert.equal(p.shop.qc.samples,0);
 advance(p,.1/60);assert.equal(p.shop.qc.samples,1);
 advance(p,8);
 const w=p.shop.personnel.workers[0];
 close(w.time.by[round],25);close(w.time.by[finish],8.2);close(w.time.by[qc],25);
 assert.equal(p.shop.line.packed,1);assert.equal(p.shop.qc.history.length,1);
 assert.equal(readPlan(p).shop.qc.history[0].employee,w.id)
}
{
 // A three-piece tray needs three checks, including when restored after
 // the first pocket. The dock must not charge for those checks again.
 let p=floor('swiss',3);
 p.bays[0].inspection='cmm';
 for(let i=0;i<700&&!p.bays[0].tray.loads[0]?.checked;i++)advance(p,1/60);
 assert.equal(p.bays[0].tray.loads[0]?.checked,1);
 p=readPlan(p);
 assert.equal(p.bays[0].tray.loads[0].checked,1);
 assert.equal(inspectionQueue(p),2);
 advance(p,8);
 const w=p.shop.personnel.workers[0];
 close(w.time.by[qc],3*checkSeconds.cmm);
 assert.equal(p.shop.shipping.inspected,3);assert.equal(p.shop.line.packed,3)
}
console.log('PASS · shared finishing, floor samples, one final check per pocket, save and resume')
