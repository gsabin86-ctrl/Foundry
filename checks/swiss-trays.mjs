import assert from 'node:assert/strict';
import {initial,insert,readPlan,unit} from '../src/shop.mjs';
import {emptyFloor,Shops,swissTrayFloor} from '../src/shops.mjs';
import {advance,freshJob} from '../src/ops.mjs';
import {archiveLot,shortages,stockFor,switchLot} from '../src/materials.mjs';
import {editTrays,emptyTray,seatingSeconds,trayGood} from '../src/trays.mjs';
import {carriageX,outfeedPockets,backSeconds} from '../src/rail.mjs';
import {binInHand,exchangeSeconds,pickupSlots} from '../src/outfeed.mjs';
import {swissTray} from '../src/swiss-tray.js';
import {trayLayout} from '../src/tray-layout.mjs';
import {routePlan} from '../src/process-route.mjs';
import {perCarton,release} from '../src/shipping.mjs';
import {startCareer,bookChange,careerStatus,salePrice} from '../src/career.mjs';
import {onePerson} from '../src/task-catalog.mjs';

const copy=p=>readPlan(JSON.parse(JSON.stringify(p)));
function reopen(p){
 const storage={getItem(){return this.data??null},setItem(key,value){this.data=value}};
 assert(new Shops(storage).save(p,{}));
 const book=new Shops(storage);
 assert(!book.recovery);
 const q=book.current.plan;
 assert.deepEqual(q.bays[0].tray,p.bays[0].tray);
 return q
}
function job(target,options={},career=false){
 const base=emptyFloor(initial());
 if(career)assert(startCareer(base,'medium').ok);
 const p=structuredClone(base);
 assert(insert(p,unit('swiss',1,options.job??1)));
 const m=p.bays[0];
 Object.assign(m,{target,every:0,stock:stockFor(m,false,true),...options});
 p.shop.shipping.auto=false;
 if(career)assert(bookChange(base,p).ok);
 return p
}
function tick(p,seconds){
 advance(p,seconds/60);
 const s=p.shop;
 const wip=p.bays.reduce((n,m)=>n+(m.tray?trayGood(m.tray):0),0);
 assert.equal(s.processed,s.hold+wip+s.vendor+s.line.queue+s.line.packed);
 return p.bays[0]
}
const close=(a,b)=>assert(Math.abs(a-b)<1e-6);

// An unfinished sample owns its serial even if its inspector is taken
// off rounds. Leave the remaining pickup pockets available for work.
for(const route of [[],['wash']]){
 const floor=(target,jobIndex,every)=>{
   const p=job(target,{auto:true,outside:true,job:jobIndex,every,route,
     finishing:route.map(()=>({staffed:false,assigned:true,wage:26}))});
   p.shop.transport='belt';p.bays[0].tray.size=5;
   Object.assign(onePerson(p).workers[0],{all:false,tasks:['round:1'],at:'round:1'});
   return p
 };
 let p=floor(10,1,0);
 tick(p,p.bays[0].cycle);
 Object.assign(p.shop.personnel.workers[0],{tasks:[],at:null});
 const m=tick(p,120);
 assert.equal(m.done,pickupSlots);assert.equal(m.tray.count,0);
 assert.equal(p.shop.qc.lanes[0].pending.part,1);
 assert.deepEqual(m.tray.buffer.map(a=>a.n),[1,2,3,4,5,6]);
 assert.equal(m.tray.buffer.filter(a=>a.sampled).length,1);
 const malformed=structuredClone(p);
 malformed.bays[0].tray.buffer[1].n=1;
 assert.throws(()=>copy(malformed));
 p=reopen(p);
 Object.assign(p.shop.personnel.workers[0],{tasks:['round:1'],at:'round:1'});
 tick(p,480);
 assert.equal(p.shop.vendor,10);
 assert.equal(trayGood(p.bays[0].tray),0);

 // Reject the last serial on a vendor lot with no other QC.
 // The two good parts must leave in one short load after the check.
 p=floor(3,0,3);
 const last=tick(p,p.bays[0].cycle*3+1);
 assert.deepEqual(last.tray.buffer,[{n:3,h:true,sampled:true}]);
 assert.equal(last.tray.count,2);assert.equal(p.shop.vendor,0);
 p=reopen(p);
 const done=tick(p,100);
 assert.equal(done.tray.floorHolds,1);
 assert.equal(done.tray.last,2);assert.equal(done.tray.lastHeld,0);
 assert.equal(copy(p).shop.vendor,2)
}

// Check the actual rendered centers as well as the nominal pocket grid.
// Wider drawings need a four-by-four cassette, even with a 25-part order.
for(const [index,capacity] of [16,25,16].entries()){
 const p=job(25,{job:index,outside:true}),m=p.bays[0];
 const layout=trayLayout(m),tray=swissTray(m),side=Math.sqrt(capacity);
 assert.equal(layout.capacity,capacity);assert.equal(m.tray.size,capacity);
 tray.fill(capacity);
 assert.equal(tray.filled,capacity);
 const pitch=tray.pocket(1)[0]-tray.pocket(0)[0];
 close(tray.pocket(side)[1]-tray.pocket(0)[1],pitch);
 assert(pitch>2*tray.partRadius);
 const centers=[];
 for(let i=0;i<capacity;i++){
   const [x,z]=tray.pocket(i),center=tray.partCenter(undefined,i);
   close(center.x,x);close(center.z,z);
   for(const other of centers)assert(center.distanceTo(other)>2*tray.partRadius);
   centers.push(center)
 }
 tick(p,capacity*m.cycle);
 assert.equal(m.tray.loads[0].qty,capacity);
 const q=reopen(p);
 q.bays[0].tray.size=capacity+1;
 assert.throws(()=>copy(q));
 q.bays[0].tray.size=capacity;
 q.bays[0].tray.loads[0].size=capacity+1;
 assert.throws(()=>copy(q))
}

// Lose the operator both just after cutoff and halfway to the rollers.
// Neither the clock nor reopening the shop can finish the handoff.
{
 let p=job(7,{auto:false,outside:true});
 tick(p,7*p.bays[0].cycle);
 for(const wait of [0,seatingSeconds+exchangeSeconds/2]){
   const m=wait?tick(p,wait):p.bays[0],load=m.tray.loads[0],t=load.t;
   assert(load.bin&&binInHand(m));assert.equal(load.waiting,!wait);
   if(wait)close(t,exchangeSeconds/2);
   m.stock.operator=false;
   tick(p,180);
   assert.equal(p.shop.vendor,0);assert.equal(p.shop.shipping.outsource.queue,0);
   assert(shortages(p).some(([key])=>key==='crew'));
   p=reopen(p);
   close(p.bays[0].tray.loads[0].t,t);
   p.bays[0].stock.operator=true
 }
 p.shop.line.packer=false;tick(p,180);
 assert(!binInHand(p.bays[0]));assert.equal(p.shop.vendor,7);
 assert.deepEqual(p.shop.shipping.outsource.lots[0].cassettes,[[25,7,true]]);
 p=reopen(p);p.shop.line.packer=true;tick(p,180);
 const o=p.shop.shipping.outsource;
 assert.equal(o.queue,0);assert.equal(o.boxes,1);assert.equal(o.last.qty,7)
}

// A staffed wash station holds a loose piece overnight. An
// automated one can still finish and queue the tray for hand packing.
for(const staffed of [true,false]){
 const p=job(1,{auto:true,lights:true,outside:true,route:['wash'],
   finishing:[{staffed,assigned:true,wage:26}]}),s=p.shop,m=p.bays[0];
 const [wash]=routePlan(p,m,0).times,until=m.cycle+wash.begin+1;
 s.shifts=1;s.shiftHours=8;s.minutes=480-until/60;
 tick(p,until);
 assert.equal(m.tray.loads.length,0);assert.equal(m.tray.count,0);
 const age=m.tray.picks[0].t;
 assert(age>wash.begin&&age<wash.stop);
 tick(p,180);
 assert.equal(s.vendor,staffed?0:1);assert.equal(s.shipping.outsource.boxes,0);
 if(staffed){
   close(m.tray.picks[0].t,age);
   const q=reopen(p);
   tick(q,(1440-q.shop.minutes)*60+1);
   close(q.bays[0].tray.picks[0].t,age+1)
 }
}

// A partially filled cassette can expand into a hand bin. Switching back
// with 18 parts must release that bin before the next 16-pocket cassette.
{
 function mode(p,auto){
   const q=structuredClone(p);
   q.bays[0].auto=auto;editTrays(p,q);
   return reopen(q)
 }
 let p=job(34,{job:0,outside:true});
 p.shop.line.packer=false;
 const cycle=p.bays[0].cycle;
 tick(p,9*cycle);p=mode(p,false);
 assert.equal(p.bays[0].tray.size,25);assert.equal(p.bays[0].tray.count,9);
 tick(p,9*cycle);p=mode(p,true);
 const tray=p.bays[0].tray;
 assert.equal(tray.size,16);assert.equal(tray.count,0);
 assert.deepEqual(tray.loads.map(a=>[a.size,a.qty,a.bin]),[[25,18,true]]);
 tick(p,16*cycle);p=mode(p,false);
 assert.equal(p.bays[0].tray.size,25);
 tick(p,180);p=reopen(p);
 assert.deepEqual(p.shop.shipping.outsource.lots[0].cassettes,[[25,18,true],[16,16]]);
 p.shop.line.packer=true;tick(p,360);
 assert.equal(p.shop.shipping.outsource.last.qty,34)
}

// One shared rail travels from pickup to inspection and washing. Two
// completed pins wait in the pickup rack during service and return.
{
 let p=swissTrayFloor(),m=p.bays[0];
 const {rail,times,delivery}=routePlan(p,m,0);
 const pos=()=>carriageX(rail,m.tray);
 close(pos(),rail.home);
 const [first,wash]=times,across=(first.pass.across+first.pass.align)/2;
 tick(p,2+across);
 assert(pos()>rail.home&&pos()<first.dock);
 const onRail=pos();
 p=reopen(p);m=p.bays[0];close(pos(),onRail);
 tick(p,first.begin-across+.25);
 close(pos(),first.dock);
 tick(p,wash.begin-first.begin);
 close(pos(),wash.dock);
 assert.equal(m.tray.count,24);assert.equal(m.tray.loads.length,0);
 tick(p,delivery.end-wash.begin);
 assert.deepEqual(m.tray.picks,[{n:26,t:0,h:false},{n:27,t:0,h:false}]);
 assert.equal(outfeedPockets(m).seated,0);
 assert.equal(m.tray.loads[0].qty,25);
 assert(m.tray.back&&pos()<rail.end&&pos()>rail.home);
 const returning=pos();
 p=reopen(p);m=p.bays[0];close(pos(),returning);
 tick(p,backSeconds(rail,m.tray)+.02);close(pos(),rail.home);
 assert.equal(m.tray.picks[0].n,26);
 tick(p,delivery.end);
 assert.equal(outfeedPockets(m).seated,1);
 assert.equal(m.tray.picks[0].n,27);
 tick(p,180);assert.equal(p.shop.vendor,28)
}

// Stress one rail across a mixed route. Short transfers back up rather
// than creating another gripper, overfilling the rack, or losing a part.
{
 const route=['cmm','wash','deburr','optical','coat'];
 const p=job(20,{route,outside:true,finishing:route.map((_,i)=>[0,3].includes(i)?null:
   {staffed:i===1,assigned:true,wage:25})});
 const m=p.bays[0];m.tray.size=2;
 const {rail,times}=routePlan(p,m,0);
 assert(times.every(v=>v.pass?.robot));
 let full=false;
 const timeout=m.cycle+20*rail.returnAt+60;
 for(let t=0;t<timeout;t+=.5){
   tick(p,.5);
   const {picks,loads,back}=m.tray;
   if(picks.length===pickupSlots)full=true;
   assert(picks.length<=pickupSlots);
   assert(picks.slice(back?0:1).every(a=>a.t===0));
   assert(loads.every(a=>a.routed&&a.t>=rail.finish(a)));
   if(picks[0]?.t>0)close(carriageX(rail,m.tray),rail.position(picks[0].t))
 }
 assert(full);assert.equal(p.shop.vendor,20);
 assert.equal(copy(p).shop.shipping.outsource.last.qty,20)
}

// A real route with inspection and washing. The cart must stay empty
// until physical delivery, even if the shop is reopened at each stage.
{
 let p=reopen(swissTrayFloor());
 const path=routePlan(p,p.bays[0],0);
 const cartons=p.shop.line.cartons;
 let m=tick(p,1.9);
 assert.equal(m.done,24);
 assert.equal(m.tray.count,24);assert.equal(m.tray.loads.length,0);
 assert.equal(p.shop.vendor,0);assert.equal(p.shop.line.cartons,cartons);
 tick(p,.1);
 assert.equal(m.done,25);assert.equal(m.tray.count,24);
 assert.equal(m.tray.loads.length,0);
 assert.deepEqual(m.tray.picks,[{n:25,t:0,h:false}]);
 p=reopen(p);
 const halfway=path.times[1].begin+1;
 m=tick(p,halfway);
 close(m.tray.picks[0].t,halfway);
 assert.equal(m.tray.count,24);assert.equal(m.tray.loads.length,0);
 p=reopen(p);
 m=tick(p,path.exit-halfway+.01);
 assert.equal(m.tray.count,0);assert.equal(m.tray.loads[0].qty,25);
 assert(m.tray.loads[0].routed&&!m.tray.loads[0].waiting);
 p=reopen(p);
 m=tick(p,path.period-path.exit-.06);
 assert.equal(m.tray.picks.length,2,'Later pins wait their turn on the rail');
 assert.equal(p.shop.vendor,0);assert.equal(p.shop.line.cartons,cartons);
 tick(p,.1);
 assert.equal(p.shop.vendor,25);
 assert.equal(p.shop.shipping.outsource.queue,25);
 assert.deepEqual(p.shop.shipping.outsource.lots[0].cassettes,[[25,25]]);
 tick(p,3*path.rail.returnAt+path.exit-path.period);
 assert.equal(m.done,28);
 assert.equal(m.tray.loads[0].qty,3);assert.equal(m.tray.count,0);
 assert.equal(p.shop.shipping.outsource.lots[0].closed,false);
 p=reopen(p);tick(p,180);
 const s=p.shop,o=s.shipping.outsource;
 assert.equal(s.vendor,28);assert.equal(o.queue,0);
 assert.equal(o.boxes,1);assert.equal(o.last.qty,28);
 assert.equal(s.line.cartons,cartons-1);
 tick(copy(p),600)
}

// With no inline inspection mixed trays leave on cutoff 25. Only passed pieces become
// billable, and every one still needs a final release before assembly.
{
 let p=job(26,{assembly:true,every:17,force:true},true);
 const m=tick(p,26*p.bays[0].cycle),rate=salePrice(m);
 assert.equal(m.held,2);
 assert.deepEqual(m.tray.loads.map(a=>[a.n,a.qty,a.bad]),[[25,25,2],[26,1,0]]);
 assert.equal(careerStatus(p).pending,0);
 p=reopen(p);tick(p,720);
 const s=p.shop,c=s.shipping;
 assert.equal(c.inspected,24);assert.equal(c.lots[0].hold,24);
 assert.deepEqual(c.lots[0].cassettes,[[25,23],[25,1]]);
 assert.equal(c.lots[0].ready,0);assert.equal(s.line.packed,0);
 assert.equal(careerStatus(copy(p)).pending,24*rate);
 release(c,m.id,m.batch);tick(p,300);
 assert.deepEqual(c.slots[0].boxes,[24]);assert(c.slots[0].final);
 c.auto=true;c.request=true;
 p=copy(p);tick(p,2400);
 assert.equal(p.shop.shipping.sent,24);
 assert.equal(careerStatus(copy(p)).pending,0);
 assert.equal(careerStatus(p).revenue,24*rate)
}

// A 100-piece carton can take four trays. A tray must not close a lot.
{
 const p=job(100,{outside:true}),s=p.shop,c=s.shipping;
 const m=p.bays[0],cartons=s.line.cartons;
 assert.equal(perCarton(c,m),100);
 tick(p,m.cycle*99);
 assert.equal(c.outsource.boxes,0);assert.equal(s.vendor,75);
 assert.equal(m.tray.count,24);assert.equal(c.outsource.lots[0].filled,75);
 tick(p,m.cycle+240);
 assert.equal(c.outsource.boxes,1);assert.equal(c.outsource.last.qty,100);
 assert.equal(s.line.cartons,cartons-1)
}

// Running dry leaves the open tray at the Swiss. Its duplicate and
// a fresh lot inherit the setting but never the previous work.
{
 let p=job(70,{outside:true}),m=p.bays[0];
 m.tray.size=12;
 m.stock.local=m.stock.received=7;m.stock.round=0;m.stock.autoStage=false;
 tick(p,600);
 assert.equal(m.tray.count,7);assert.equal(p.shop.vendor,0);
 p=reopen(p);m=p.bays[0];
 assert(insert(p,m));
 assert.deepEqual(p.bays[1].tray,emptyTray(12));
 assert.equal(m.tray.count,7);
 switchLot(p,m,m.material,m.job,true);freshJob(m);
 assert.deepEqual(m.tray,emptyTray(12));
 assert.equal(p.shop.vendor,7);
 assert.equal(copy(p).shop.shipping.outsource.lots[0].batch,m.batch-1)
}

// A revised transfer size closes the old tray with its original capacity.
// Shortening the order to exactly the current output also frees a partial.
{
 let p=job(60,{outside:true});
 tick(p,180);
 const q=structuredClone(p);
 q.bays[0].tray.size=5;editTrays(p,q);
 p=copy(q);
 assert.deepEqual(p.bays[0].tray.loads.map(v=>[v.size,v.qty]),[[25,18]]);
 const m=tick(p,70);
 assert.equal(p.shop.vendor,23);assert.equal(m.tray.count,2);
 const short=structuredClone(p);
 short.bays[0].target=m.done;editTrays(p,short);
 p=reopen(short);tick(p,180);
 assert.equal(p.shop.shipping.outsource.last.qty,25)
}

// A route edit preserves all work under its previous destination. At
// cutoff 51, three holds leave exactly two full 24-pin trays, one en route.
{
 const p=job(52,{every:13,outside:true,route:['optical'],finishing:[null]});
 p.shop.line.packer=false;
 const m=p.bays[0];
 m.tray.size=24;
 m.stock.local=m.stock.received=51;m.stock.round=0;m.stock.autoStage=false;
 const {rail}=routePlan(p,m,0);
 for(let t=0;t<52*rail.returnAt&&!(m.tray.loads.length&&p.shop.vendor);t++)tick(p,1);
 assert.equal(m.done,51);assert.equal(m.tray.rejects,3);
 assert.equal(m.tray.loads.length,1);assert.equal(m.tray.count,0);
 assert.equal(m.tray.loads[0].qty,24);assert.equal(m.tray.loads[0].bad,0);
 assert.equal(p.shop.vendor,24);
 const changed=structuredClone(p);
 changed.bays[0].outside=false;editTrays(p,changed);
 const q=copy(changed);
 assert.equal(q.shop.vendor,48);assert.equal(q.shop.hold,3);
 assert.equal(q.shop.shipping.outsource.queue,48);
 assert.equal(trayGood(q.bays[0].tray),0);
 // The final lone pocket fails. It cannot open a new carton or a sale.
 q.bays[0].stock.local++;q.bays[0].stock.received++;
 tick(q,60);
 assert.equal(q.shop.vendor,48);assert.equal(q.shop.hold,4);
 assert.equal(q.shop.line.queue,0);assert.equal(q.shop.shipping.lots.length,0);
 assert.equal(copy(q).bays[0].tray.loads.length,0)
}

// Reject malformed pocket counts, duplicated serials and delivery
// records that could otherwise create unearned stock on a reload.
{
 const p=job(60,{outside:true});
 p.shop.line.packer=false;
 tick(p,505);
 const invalid=fn=>{
   const q=structuredClone(p);
   fn(q.bays[0].tray,q.shop.shipping.outsource.lots[0]);
   assert.throws(()=>copy(q))
 };
 invalid(t=>t.size=26);
 invalid(t=>t.count=25);
 invalid(t=>t.loads.push({...t.loads[0]}));
 invalid(t=>t.loads[0].bad=1);
 invalid(t=>t.loads[0].qty=26);
 invalid((t,v)=>v.cassettes[0][1]--);
 assert.deepEqual(copy(p).bays[0].tray,p.bays[0].tray)
}

// Old saves already credited their loose work. A delivery in progress
// cleared on cell removal can never arrive a second time.
{
 const p=job(50,{outside:true});
 const m=tick(p,255);
 assert.equal(m.tray.loads.length,1);
 archiveLot(p,m);p.bays.splice(0,1);
 assert.equal(p.shop.vendor,25);
 const removed=copy(p);tick(removed,180);
 assert.equal(removed.shop.vendor,25);
 assert.equal(removed.shop.shipping.outsource.last.qty,25);
 const old=job(7,{outside:true});
 tick(old,200);delete old.bays[0].tray;
 const resumed=copy(old);
 assert.deepEqual(resumed.bays[0].tray,emptyTray());
 tick(resumed,200);
 assert.equal(resumed.shop.vendor,7);
 assert.equal(resumed.shop.shipping.outsource.boxes,1)
}
console.log('PASS · Swiss tray cutoffs, routing, holds, carton consolidation, changes, saves and career revenue');
