import assert from 'node:assert/strict';
import {initial,unit,insert} from '../src/shop.mjs';
import {emptyFloor} from '../src/shops.mjs';
import {advance,active} from '../src/ops.mjs';
import {accept,release,packLanes,stationLot,outsourceLot,lotCapacity,checkSeconds,staged} from '../src/shipping.mjs';
import {pickupRate} from '../src/handling.mjs';
import {yardSpeed} from '../src/freight.mjs';
import {packingSpot} from '../src/pack-layout.mjs';
import {packingBox} from '../src/packing-tray.js';
import {packingTime,packingMotion} from '../src/pack-motion.mjs';

const near=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' vs '+b);
const modes=['robot','person','outside'];
function bench(mode,backlog=0){
 const p=emptyFloor(initial()),s=p.shop,c=s.shipping;
 insert(p,unit('swiss',1));
 const m=p.bays[0],outside=mode==='outside',robot=mode==='robot';
 c.auto=false;m.outside=outside;
 m.packMode=robot?'robot':'person';
 const eye=packingSpot(p,outside?-1:0),lanes=packLanes(p);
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
 return {p,m,s,c,eye,robot,outside,lot,duration:robot?2.8:4}
}

// Mirror the floor's 1× render loop. Switch between ordinary production,
// forklift and flatbed time, then sample the pose after the inventory step.
function watch({p,m,c,eye,robot,outside,lot,duration}){
 const sample=packingMotion(robot);
 let time=0,previous=0,key,box;
 sample(time,true,lot());
 return (dt,rate,close=true)=>{
   const minutes=packingTime(p,dt*rate,dt,close?eye:{x:0,z:0},2);
   assert(minutes>=0&&minutes<=dt*rate+1e-9);
   if(!close)near(minutes,dt*rate);
   advance(p,minutes);
   const v=lot();
   if(v?.open&&key!==v.open){
     key=v.open;
     box=packingBox(key,v.dims,lotCapacity(c,v,outside?v:m),v.part)
   }
   time+=dt;
   const stroke=sample(time,true,v,box),u=stroke?.u??0;
   assert(u>=0&&u<1);
   // Even a frame that finishes the return stroke and starts another pick
   // has only one frame's movement available.
   const moved=u-previous+(u<previous-1e-8?1:0);
   assert(moved<=dt/duration+1e-7,'Motion jumped from '+previous+' to '+u+' in '+dt+' s');
   previous=u;
   if(stroke&&stroke.open===key){
     assert.deepEqual(stroke.target,box.target(stroke.index));
     assert.deepEqual(stroke.pieceSize,box.pieceSize)
   }
   return {v,stroke,minutes}
 }
}

// QC release and the first vendor cut can occur a fraction of a second
// before a tick. The rest of a compressed tick must not consume the pick.
for(const mode of modes){
 const b=bench(mode),{p,m,s,c,outside,duration}=b;
 if(outside){
   m.target=1;m.stock.received=m.stock.local=1;
   m.seconds=m.cycle-.073;
   assert(active(s,m))
 }else{
   m.inspection='cmm';m.done=s.processed=1;accept(s,m,1);
   advance(p,(checkSeconds.cmm-.073)/60);
   assert.equal(c.inspected,0)
 }
 const tick=watch(b),first=tick(.05,1);
 near(first.minutes*60,.073);
 assert.equal(first.v.ready,1);
 assert.equal(first.v.filled,0);
 assert.equal(c.inspected,Number(!outside));
 assert.equal(first.stroke,null);
 const next=tick(.05,pickupRate);
 near(next.stroke.u,.05/duration);
 near(next.v.pick,next.stroke.u)
}

// A busy desk stays at the same visible tempo across clock changes, even
// for a saved shop with its simulated packing time set to the minimum.
for(const mode of modes)for(const seconds of [26,1]){
 const b=bench(mode,7),{s,c,outside}=b,tick=watch(b);
 s.line.packSec=seconds;c.carton.pieces=3;
 const cartons=s.line.cartons;
 let count=0;
 for(let i=0;i<1800&&count<7;i++){
   const dt=[1/60,.087,1/30][i%3],rate=[1,pickupRate,1,yardSpeed][i%4];
   const {v,stroke}=tick(dt,rate);
   const sent=outside?c.outsource.boxes*3:staged(c);
   count=sent+v.filled;
   near(stroke?.u??0,v.pick);
   if(stroke)assert.equal(stroke.index,v.filled)
 }
 assert.equal(count,7);
 assert.equal(s.line.cartons,cartons-3);
 assert.equal(outside?c.outsource.queue:s.line.queue,1)
}

// The robot can run through the night, but a frozen CMM clock should
// not keep clamping every frame to the same millisecond before release.
for(const hold of ['climate','shift']){
 const b=bench('robot'),{p,s,c,m}=b;
 m.inspection='cmm';m.done=s.processed=1;accept(s,m,1);
 const seconds=checkSeconds.cmm-.001;
 advance(p,seconds/60);
 if(hold==='climate')s.qc.hvac=false;
 else {s.shifts=1;s.shiftHours=8;s.minutes=480}
 const tick=watch(b);
 for(let i=0;i<3;i++){
   near(tick(.05,1).minutes,.05);
   near(c.time,seconds);
   assert.equal(c.inspected,0)
 }
}

// An unavailable packer leaves the ledger untouched and does not slow
// the shop. On return, resume the partially completed pick.
for(const mode of ['person','outside']){
 const {p,m,s,c,eye,lot}=bench(mode,2);
 advance(p,1/60);
 const v=lot(),sample=packingMotion(false);
 const box=packingBox(v.open,v.dims,lotCapacity(c,v,m),v.part);
 near(sample(0,true,v,box).u,.25);
 s.line.packer=false;
 near(packingTime(p,.05,.05,eye,2),.05);
 advance(p,1);
 assert.equal(sample(1,false,v,box),null);
 near(v.pick,.25);
 s.line.packer=true;
 advance(p,packingTime(p,.05,.05,eye,2));
 near(sample(1.05,true,v,box).u,.25+.05/4)
}

// Overview and close-up can alternate during a transfer. The visual
// stroke must finish smoothly, without replaying all skipped pieces.
for(const mode of modes){
 const b=bench(mode,96),{lot,duration}=b,tick=watch(b);
 let elapsed=0,midStroke=false;
 for(let i=0;i<600&&lot().filled<96;i++){
   const dt=[.087,1/30,.062,1/60][i%4];
   const {stroke}=tick(dt,i%5?1:yardSpeed,i%2===0);
   elapsed+=dt;
   if(stroke?.u>.45&&stroke.u<.55)midStroke=true
 }
 assert.equal(lot().filled,96);
 assert(elapsed<96*duration/10&&midStroke);
 for(let i=0;i<=duration*30;i++)tick(1/30,1);
 assert.equal(tick(.05,1).stroke,null);
 assert.equal(lot().filled,96)
}

// Zoom in after a compressed frame in the middle of a pick. The sampled
// transfer can finish first. Subsequent picks must converge on the actual
// pocket and release time rather than staying permanently out of phase.
for(const mode of modes){
 const b=bench(mode,96),tick=watch(b),frames=Math.round(30*b.duration);
 for(let i=0;i<29;i++)tick(1/30,1,false);
 for(let i=0;i<3*frames;i++){
   const {stroke,v}=tick(1/30,1);
   if(i<2*frames)continue;
   near(stroke?.u??0,v.pick);
   if(stroke)assert.equal(stroke.index,v.filled)
 }
}
console.log('PASS · packing motion at QC release, vendor arrival, backed-up benches, carton changes and alternating shop clocks');
