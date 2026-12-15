import assert from 'node:assert/strict';
import {seatingSeconds} from '../src/trays.mjs';
import {routePlan} from '../src/process-route.mjs';
import {initial,unit,insert} from '../src/shop.mjs';
import {emptyFloor} from '../src/shops.mjs';
import {advance,active} from '../src/ops.mjs';
import {accept,release,packLanes,stationLot,outsourceLot,lotCapacity,checkSeconds,staged} from '../src/shipping.mjs';
import {packingBox} from '../src/packing-tray.js';
import {packingMotion,center,origin} from '../src/pack-motion.mjs';

const near=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' vs '+b);
const modes=['robot','person','outside'];
function bench(mode,backlog=0){
 const p=emptyFloor(initial()),s=p.shop,c=s.shipping;
 insert(p,unit('swiss',1));
 const m=p.bays[0],outside=mode==='outside',robot=mode==='robot';
 c.auto=false;m.outside=outside;
 m.packMode=robot?'robot':'person';
 const lanes=packLanes(p);
 const lot=()=>outside?outsourceLot(c):stationLot(c,lanes,0);
 if(backlog){
   // Build a real queue by releasing an inspected lot from assembly.
   m.assembly=!outside;
   m.done=s.processed=backlog;accept(s,m,backlog);
   if(!outside){
     advance(p,backlog*checkSeconds[m.inspection]/60);
     assert.equal(lot().hold,backlog);release(c,m.id,m.batch)
   }
   assert.equal(lot().ready,backlog)
 }
 let key,box;
 function tick(dt,speed=1){
   const start=s.minutes;
   advance(p,dt*speed/60);
   near((s.minutes-start)*60,dt*speed);
   const v=lot();
   if(v?.open&&key!==v.open){
     key=v.open;
     box=packingBox(key,v.dims,lotCapacity(c,v,outside?v:m),v.part,outside)
   }
   const pose=packingMotion(v,box);
   assert.equal(!!pose,!!v?.pick);
   if(pose){
     assert.equal(!!pose.piece,v.pick<.76);
     if(v.pick>=.235&&v.pick<.76)assert.deepEqual(pose.piece,pose.point);
     if(v.pick>=.72&&v.pick<=.788){
       const [x,y,z]=box.target(v.filled);
       near(pose.point[0],center+x);near(pose.point[1],origin+y);near(pose.point[2],z)
     }
   }
   return {v,pose}
 }
 return {p,m,s,c,tick,outside,duration:robot?2.8:4}
}

// Idle time and changing the multiplier have no effect on the next pick.
for(const mode of modes){
 const {p,m,s,c,tick,outside,duration}=bench(mode);
 for(const speed of [1,2,0,4,1])assert.equal(tick(1,speed).pose,null);
 if(outside){
   m.target=1;m.stock.received=m.stock.local=1;
   m.seconds=m.cycle-.073;
   assert(active(s,m))
 }else{
   m.inspection='cmm';m.done=s.processed=1;accept(s,m,1);
   advance(p,(checkSeconds.cmm-.073)/60);
   assert.equal(c.inspected,0)
 }
 assert.equal(tick(.05).pose,null);
 assert.equal(c.inspected,0);if(outside)assert.equal(m.done,0);
 let first=tick(.023);
 if(outside){
   // The packer cannot pick a Swiss part until its tray reaches the tote.
   assert.equal(first.v,undefined);
   const trip=routePlan(p,m,0).period+seatingSeconds;
   assert.equal(tick(trip-.01).v,undefined);
   first=tick(.01)
 }
 assert.equal(first.v.ready,1);
 assert.equal(first.v.filled,0);
 assert.equal(c.inspected,Number(!outside));
 assert.equal(first.pose,null);
 near(tick(.05).v.pick,.05/duration)
}

// A pause freezes the exact pose. The next frame applies only its own
// selected multiplier, even when a backlog is ready to pack.
for(const mode of modes){
 const {tick,duration}=bench(mode,7);
 near(tick(duration*.25).v.pick,.25);
 const {v,pose}=tick(duration*.125,2);
 near(v.pick,.5);assert(pose.point[1]>pose.rim);
 assert.deepEqual(tick(60,0).pose,pose);
 near(tick(duration*.0625,4).v.pick,.75);
 assert.equal(tick(duration*.02).pose.piece,null);
 assert.equal(tick(duration*.23).v.filled,1)
}

// Check elapsed time through two complete seals and seven transfers.
// Saved shops may run as low as 1 s per carton, with a 0.75 s pick.
for(const mode of modes)for(const seconds of [26,1]){
 const {s,c,tick,outside,duration}=bench(mode,7);
 s.line.packSec=seconds;c.carton.pieces=3;
 const cartons=s.line.cartons,pick=seconds===1?.75:duration;
 const total=7*pick+2*(seconds-pick);
 let elapsed=0;
 for(let i=0;elapsed<total-1e-8;i++){
   const speed=[1,2,1,4][i%4],dt=Math.min([1/60,.087,1/30][i%3],(total-elapsed)/speed);
   elapsed+=dt*speed;
   const {v}=tick(dt,speed);
   const sent=outside?c.outsource.boxes*3:staged(c);
   near((sent+v.filled+v.pick)*pick+(sent/3+v.close)*(seconds-pick),elapsed)
 }
 assert.equal(s.line.cartons,cartons-3);
 assert.equal(outside?c.outsource.queue:s.line.queue,1);
 const {v,pose}=tick(1);
 assert.equal(v.filled,1);assert.equal(pose,null)
}

// A held CMM and an absent packer pause only the affected work.
for(const hold of ['climate','shift']){
 const {p,s,c,m,tick}=bench('robot');
 m.inspection='cmm';m.done=s.processed=1;accept(s,m,1);
 const seconds=checkSeconds.cmm-.001;
 advance(p,seconds/60);
 if(hold==='climate')s.qc.hvac=false;
 else {s.shifts=1;s.shiftHours=8;s.minutes=480}
 assert.equal(tick(1).pose,null);
 near(c.time,seconds);
 assert.equal(c.inspected,0)
}
for(const mode of ['person','outside']){
 const {s,tick}=bench(mode,2);
 near(tick(1).v.pick,.25);
 s.line.packer=false;
 near(tick(60).v.pick,.25);
 s.line.packer=true;
 near(tick(.05).v.pick,.25+.05/4)
}
console.log('PASS · real-time packing at QC and vendor release, idle, pause, changing speeds, holds and carton changes');
