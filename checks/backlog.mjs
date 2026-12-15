import assert from 'node:assert/strict';
import {readPlan} from '../src/shop.mjs';
import {cartFloor,defaultDemo} from '../src/shops.mjs';
import {advance,active,finishDefaults} from '../src/ops.mjs';
import {laneFor,routeCounts} from '../src/conveyor.mjs';
import {handCall} from '../src/cell-pass.mjs';
import {shuttleSeconds} from '../src/materials.mjs';
import {freeCut} from '../src/tending.mjs';
import {rackFull,shelfLimit} from '../src/outfeed.mjs';

const restore=p=>readPlan(JSON.parse(JSON.stringify(p)));
const close=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' vs '+b);

// Recreate an older VM-03 save. The first plate is done deburring,
// the second is through the CMM and the third is on the landing.
// Later serials, if any, are still on the discharge shelf.
function backlog({staged=false,extra=0,carrying=false}={}){
 const p=restore(defaultDemo()),m=p.bays[2];
 const {times,delivery}=laneFor(p,m,2);
 const used=3+extra;
 m.done=used;p.shop.processed+=used;
 m.stock.used=used;
 m.stock.cut-=used;
 if(staged){m.stock.cut+=m.stock.local;m.stock.local=0}
 Object.assign(m.conveyor,{done:used,sent:3,seconds:0,pending:used,items:[
   {n:1,h:false,t:carrying?delivery.across:times[1].stop},
   {n:2,h:false,t:times[0].stop},
   {n:3,h:false,t:0}
 ]});
 return restore(p)
}

// Clear the next cycle first, including with just one discharge slot
// left. If all stock is staged, finish the shuttle before picking up.
const capacity=shelfLimit({kind:'mill'});
for(const extra of [0,capacity-1])for(const staged of [false,true]){
 let p=backlog({staged,extra}),m=p.bays[2];
 const queue=structuredClone(m.conveyor.items),blanks=m.stock.local+m.stock.staged;
 if(staged){
   advance(p,shuttleSeconds/120);
   assert(!handCall(m),'Index staged blanks before taking another trip');
   close(m.stock.transfer,.5);
   assert.equal(m.stock.local,0);
   p=restore(p);m=p.bays[2];
   advance(p,shuttleSeconds/120)
 }
 advance(p,2/60);
 assert(!handCall(m),'Load the open mill before walking past it');
 assert(active(p.shop,m));
 close(m.seconds,2);
 assert.equal(m.stock.used,3+extra);
 assert.equal(m.stock.local+m.stock.staged,blanks);
 assert.equal(m.stock.transfer,0);
 assert.deepEqual(m.conveyor.items,queue);
 assert.equal(routeCounts(p,m).pending,m.done);

 // Once the mill cuts, the operator can take the oldest ready plate
 // off the deburring station and free that fixture for the CMM output.
 advance(p,16/60);
 assert(freeCut(m)&&active(p.shop,m));
 assert.equal(handCall(m)?.a.n,1);
 assert(m.conveyor.items[0].t>queue[0].t)
}

// Neither a full discharge shelf nor a piece already in the worker's
// hands is permission to load another blank. Resume once clear.
for(const full of [false,true]){
 const p=backlog({extra:full?capacity:0,carrying:!full}),m=p.bays[2];
 assert.equal(rackFull(m),full);
 const first=handCall(m);
 assert.equal(first.a.n,1);
 advance(p,.1/60);
 assert.equal(handCall(m).a,first.a);
 assert.equal(m.seconds,0);
 for(let i=0;i<100&&!m.seconds;i++){
   advance(p,1/60);
   if(rackFull(m))assert.equal(m.seconds,0)
 }
 assert(m.seconds>0&&!rackFull(m),'Resume after the handoff clears a slot');
 assert(!handCall(m));
 assert(first.a.t>=first.pass.release)
}
// With no final inspector, the queue can back all the way up to
// deburr. On a long line another cell's plates can block the merge.
// Neither queue should strand the machinist mid-handoff.
for(const long of [false,true]){
 let p=defaultDemo(),m=p.bays[2];
 if(long){
   m.route=['cmm','wash','blast','grind','deburr'];
   m.finishing=m.route.map(finishDefaults)
 }
 m.target=26;m.every=0;
 const qc=new Set();
 for(const w of p.shop.personnel.workers)if(w.tasks.includes('qc:0')){
   qc.add(w.id);w.tasks=w.tasks.filter(task=>task!=='qc:0')
 }
 advance(p,40);
 assert(m.done>=18,'Fill the belt back to the last in-cell station');
 assert.equal(routeCounts(p,m).pending,m.done);
 const serials=m.conveyor.items.map(a=>a.n);
 p=restore(p);m=p.bays[2];
 assert.deepEqual(m.conveyor.items.map(a=>a.n),serials);
 let previous,stuck=0;
 for(let i=0;i<60;i++){
   advance(p,1/60);
   const hand=handCall(m);
   stuck=hand&&hand.a===previous?.a&&hand.a.t===previous.t?stuck+1:0;
   assert(stuck<15,'Do not hold a plate in front of deburr while waiting for final QC');
   previous=hand&&{a:hand.a,t:hand.a.t}
 }
 assert.equal(routeCounts(p,m).pending,m.done);
 for(const w of p.shop.personnel.workers)if(qc.has(w.id))w.tasks.push('qc:0');
 advance(p,50);
 assert.equal(m.done,26);
 assert.deepEqual(routeCounts(p,m),{pending:0,held:0,released:26});
 assert.equal(m.conveyor.items.length,0)
}
// The shared saw operator must still service this cell during cuts.
// Repeated saw calls used to take every available cutting interval.
{
 const p=cartFloor(),mill=p.bays[2];
 assert.deepEqual(mill.cart.ids,[1,2,3]);
 assert(mill.cart.elapsed>=3&&mill.cart.trips===0);
 assert(p.shop.personnel.workers.some(w=>w.time.by.saw>0&&w.time.by[mill.id]>0))
}
console.log('PASS · saved VM backlog, local and staged blank priority, full shelf, QC recovery and uninterrupted handoffs');
