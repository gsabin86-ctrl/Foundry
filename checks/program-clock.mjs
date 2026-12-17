import assert from 'node:assert/strict';
import {cycleTimes,drawing,turned,retime} from '../src/workpieces.mjs';
import {sizes,fitsMachine} from '../src/sizes.mjs';
import {turningSpec,pathAt} from '../src/turning-path.mjs';
import {jetProgram,jetAt} from '../src/jet-path.mjs';
import {millProgram,millPose} from '../src/mill-path.mjs';
import {millTime,cycleSecond,handlingSeconds,millUnloadSeconds,beltTime} from '../src/transfer.mjs';
import {initial,readPlan} from '../src/shop.mjs';
import {automationFloor} from '../src/shops.mjs';
import {advance} from '../src/ops.mjs';
import {laneState} from '../src/conveyor.mjs';

const near=(a,b,tol=1e-8)=>assert(Math.abs(a-b)<tol,a+' vs '+b);
const reopen=p=>readPlan(JSON.parse(JSON.stringify(p)));

// Independently measure the contact intervals in the rendered motion.
// Entry into a pilot hole and a Swiss radial approach can start in air.
let programs=0;
for(const [kind,profiles] of Object.entries(sizes))for(const {id:size} of profiles){
 for(let job=0;job<3;job++)for(let material=0;material<4;material++){
   const m={kind,size,job,material,cycle:800};
   if(!fitsMachine(m,drawing(m)))continue;
   const {cycle,program,cutting,handling}=cycleTimes(m);
   const lathe=turned(m),jet=kind==='jet',q=lathe?turningSpec(m):jet?jetProgram(m):millProgram(m);
   near(cycle,program+handling);
   near(program,q.blocks.at(-1).end);
   near(handling,lathe?0:handlingSeconds);
   let measured=0;
   for(const b of q.blocks){
     if(!b.rate&&b.kind!=='pierce')continue;
     const engaged=u=>{
       const phase=(b.start+u*b.seconds)/program;
       return (lathe?pathAt(q,phase):jet?jetAt(m,phase):millPose(phase,m)).contact
     };
     if(!engaged(1-1e-6))continue;
     let lo=0,hi=1;
     for(let j=0;j<36;j++){
       const mid=(lo+hi)/2;
       if(engaged(mid))hi=mid;else lo=mid
     }
     measured+=b.seconds*(1-hi)
   }
   assert(cutting>0&&cutting<program);
   near(cutting,measured);
   assert.equal(cycleTimes({...m,cycle:1}).cycle,cycle);
   if(!lathe){
     const order={...m,cycle:86400};
     order.seconds=cycleSecond(order,beltTime);
     retime(order,true);
     assert.equal(order.seconds,cycleSecond(order,beltTime))
   }
   programs++
 }
}

// Preserve a real cut, trim the old wait after the tool has cleared,
// and keep an already-released mill pallet on the same conveyor.
for(const seconds of [4.2,33.75,191,221]){
 const p=initial(),v=p.bays[2];
 Object.assign(v,{cycle:225,seconds});
 const m=reopen(p).bays[2];
 assert.equal(m.cycle,cycleTimes(m).cycle);
 if(seconds<40)near(m.seconds,seconds);
 else if(seconds===191)near(m.seconds,m.cycle-millUnloadSeconds);
 else{
   near(millTime(m),millTime(v));
   const key=[m.kind,m.batch,m.job,m.material].join('/');
   const state={key,done:0,held:0,sent:1,seconds,items:[{n:1,t:seconds-cycleSecond(v,beltTime),h:false}]};
   const scene={armPhases:new Map([[m.id,state]])};
   assert.equal(laneState(scene,m,cycleSecond(m,beltTime),15),state)
 }
}

// A turn parked after ejection in an older save completes once on
// resumption. Loading the file itself must not consume or count stock.
{
 const old=initial(),v=old.bays[1],stock=v.stock.local;
 Object.assign(v,{cycle:60,seconds:48});
 const p=reopen(old),m=p.bays[1];
 assert.equal(m.stock.local,stock);assert.equal(m.done,0);
 advance(p,.01/60);
 assert.equal(m.done,1);assert.equal(m.stock.local,stock-1);
 advance(p,m.cycle/60);assert.equal(m.done,2)
}

// Long frames and fractional playback must agree at the exact clock
// boundaries. Frequent saves must never round the counter or the period.
{
 let p=automationFloor();
 // Isolate uninterrupted spindle clocks. A slow process rail fills all
 // six Swiss pickup slots in the mixed demo and intentionally stops it.
 p.bays[0].route=[];p.bays[0].finishing=[];
 const initialState=p.bays.map(m=>({cycle:m.cycle,done:m.done,seconds:m.seconds}));
 let elapsed=0;
 for(let i=1;i<=900;i++){
   const dt=i%17===0?3.18:.217;elapsed+=dt;
   advance(p,dt/60);
   if(i%70===0)p=reopen(p);
   for(const [j,m] of p.bays.entries()){
     const start=initialState[j],time=start.seconds+elapsed;
     assert.equal(m.cycle,start.cycle);
     assert.equal(m.done,start.done+Math.floor(time/m.cycle));
     near(m.seconds,time%m.cycle,1e-6)
   }
 }
}
console.log('PASS · '+programs+' measured cutting clocks, continuous production, legacy unloading and precise save progress')
