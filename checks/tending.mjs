import assert from 'node:assert/strict';
import {millUnloadSeconds,depositTime,cycleSecond} from '../src/transfer.mjs';
import {crewStatus} from '../src/crew-status.mjs';
import {initial,unit,insert,readPlan} from '../src/shop.mjs';
import {emptyFloor} from '../src/shops.mjs';
import {advance,finishDefaults,active} from '../src/ops.mjs';
import {assignCrew} from '../src/personnel.mjs';
import {onePerson} from '../src/task-catalog.mjs';
import {freeCut,needsUnload} from '../src/tending.mjs';
import {handCall} from '../src/cell-pass.mjs';
import {laneFor,routeCounts} from '../src/conveyor.mjs';
function floor(kind,route=['deburr','wash'],count=4){
 const p=emptyFloor(initial());p.shop.transport='cart';
 const w=onePerson(p).workers[0];
 insert(p,{...unit(kind,1),auto:false,route,finishing:route.map(k=>({...finishDefaults(k),staffed:k==='deburr'}))});
 const m=p.bays[0];
 m.target=count;m.every=0;m.stock.local=count;m.stock.received=m.tray?1:count;
 if(!m.tray)m.cartBatch=count;
 Object.assign(w,{at:1,all:false,tasks:[1,'finish:1:0','cart:1','qc:0','pack:1']});
 assignCrew(p);
 return p
}
const close=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' vs '+b);
const save=p=>readPlan(JSON.parse(JSON.stringify(p)));

// With a clear landing the same worker continues directly to deburr.
// A save between physical discharge and the production counter tick
// must keep the original serial and leave it with exactly one carrier.
for(const kind of ['mill','five']){
 let p=floor(kind),m=p.bays[0];
 const drop=cycleSecond(m,depositTime);
 advance(p,(drop-.05)/60);
 assert(!handCall(m));
 advance(p,.1/60);
 assert.equal(handCall(m).a.n,1);
 assert(handCall(m).a.t>handCall(m).pass.across);
 assert.equal(m.done,0);
 p=save(p);m=p.bays[0];
 assert.equal(handCall(m).a,m.conveyor.items[0]);
 assert.equal(m.done,0);
 assert.equal(handCall(m).a.n,1);
 const first=laneFor(p,m,0).times[0];
 advance(p,(first.pass.clear-m.conveyor.items[0].t)/60);
 const w=p.shop.personnel.workers[0];
 assert.equal(w.to,m.id);
 assert(!handCall(m));
 close(m.conveyor.items[0].t,first.begin);
 advance(p,(w.travel+.1)/60);
 assert.equal(m.done,1);
 close(m.seconds,.1);
 assert(!handCall(m));
 close(m.conveyor.items[0].t,first.begin);
 advance(p,9/60);
 assert.equal(p.shop.personnel.workers[0].at,1);
 assert(!freeCut(m));
 advance(p,12/60);
 assert(freeCut(m)&&active(p.shop,m));
 assert(!m.stock.operator);
 assert.equal(p.shop.personnel.workers[0].at,'finish:1:0');
 assert(m.conveyor.items[0].t>first.begin)
}

// Never carry another plate onto an occupied fixture. Restoring the
// operator's deburring duty must drain the queue without losing parts.
{
 const p=floor('mill'),m=p.bays[0],w=p.shop.personnel.workers[0],tasks=w.tasks;
 w.tasks=[1];
 advance(p,10);
 assert.equal(m.done,4);
 assert.equal(routeCounts(p,m).pending,4);
 assert.equal(m.conveyor.items[1].t,0);
 assert(!handCall(m));
 w.tasks=tasks;
 advance(p,15);
 assert.equal(p.shop.line.packed,4);
 assert.equal(routeCounts(p,m).pending,0)
}

// One qualified person has to actually move every piece, run the
// staffed station, take the full cart to QC and pack the entire lot.
for(const kind of ['mill','five','swiss','turn']){
 // The gauges must not prompt a trip too late to make the unload.
 const skip=kind==='mill'?floor(kind,['deburr','cmm','optical']):floor(kind);
 let p=save(skip),during=false,placed=false,held=false;
 for(let i=0;i<2000;i++){
   const m=p.bays[0],w=p.shop.personnel.workers[0],call=handCall(m);
   if(w.at==='finish:1:0'&&w.to==null&&freeCut(m)){
     assert(active(p.shop,m)&&!m.stock.operator);
     during=true
   }
   if(call&&freeCut(m)&&m.done>=1&&call.a.t>call.pass.start+1e-8){
     assert(active(p.shop,m)&&m.stock.operator);
     assert.equal(crewStatus(p).workers[0].state,'working');
     placed=true
   }
   if(needsUnload(m)&&call){
     close(m.seconds,m.cycle-millUnloadSeconds);
     assert(!active(p.shop,m));
     held=true
   }
   if(i===76||i===114||i===152)p=save(p);
   advance(p,1/60)
 }
 assert(during&&placed,kind+' should handle earlier work while cutting');
 if(kind==='mill')assert(!held,'Do not start a carry that would delay the unload');
 advance(skip,2000/60);
 for(const plan of [skip,p]){
   const m=plan.bays[0],w=plan.shop.personnel.workers[0];
   assert.deepEqual(routeCounts(plan,m),{pending:0,held:0,released:4});
   assert.equal(m.stock.used,4);
   assert.equal(plan.shop.line.packed,4);
   close(w.time.by['finish:1:0'],4*8.2);
   close(w.time.work+w.time.walk+w.time.idle,2000)
 }
 for(const k of ['work','walk','idle'])close(skip.shop.personnel.workers[0].time[k],p.shop.personnel.workers[0].time[k])
}
console.log('PASS · direct mill handoff, restart, four staffed machine types, mid-cut finishing, timely unloads, saved trips and full lots');
