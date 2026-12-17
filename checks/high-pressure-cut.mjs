import assert from 'node:assert/strict';
import {millPose,millProgram} from '../src/mill-path.mjs';
import {pathAt,turningSpec} from '../src/turning-path.mjs';
import {cycleTimes,drawing,turned} from '../src/workpieces.mjs';
import {fitsMachine,sizes} from '../src/sizes.mjs';
import {milling} from '../src/milling.js';
import {turning} from '../src/turning.js';

const near=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' vs '+b);
const midpoint=(program,b)=>(b.start+b.seconds/2)/program.duration;
let programs=0;
for(const kind in sizes)for(const {id:size} of sizes[kind])
for(const job of [0,1,2])for(const material of [0,1,2,3]){
 const m={kind,size,job,material},pump={...m,highPressure:true};
 if(!fitsMachine(m,drawing(m)))continue;
 // The jet has an integral cutting pump. A spindle coolant flag must
 // never speed up its contour program or change the pierce dwell.
 if(kind==='jet'){
   assert.deepEqual(cycleTimes(m),cycleTimes(pump));continue
 }
 const lathe=turned(m),compile=lathe?turningSpec:millProgram;
 const pose=(machine,q,b)=>lathe?pathAt(q,midpoint(q,b)):millPose(midpoint(q,b),machine);
 const normal=cycleTimes(m),a=compile(m);
 const fast=cycleTimes(pump),b=compile(pump);
 near(fast.program,b.duration);
 near(fast.cutting,b.cutting);
 near(fast.cycle,b.duration+normal.handling);
 assert(fast.cutting<normal.cutting&&fast.cycle<normal.cycle);
 assert.equal(a.blocks.length,b.blocks.length);
 for(const [i,block] of b.blocks.entries()){
   const base=a.blocks[i];
   if(block.axis||block.motion||block.exchange)near(block.seconds,base.seconds);
   if(!block.rate)continue;
   const on=pose(pump,b,block);
   if(!on.contact){assert(!on.pressure);continue}
   const off=pose(m,a,base);
   assert(off.contact&&!off.pressure);
   const tool=lathe?b.ops[on.toolIndex].type:on.toolIndex?'drill':'mill';
   const through=tool==='pilot'||tool==='drill';
   const external=tool==='cutoff'||tool==='od'&&!on.finish;
   const factor=through?1.10:external?1.05:1;
   assert.equal(on.pressure??null,through?'through':external?'external':null);
   near(on.rpm,off.rpm);
   near(on.ipm,off.ipm*factor);
   if(lathe)near(on.ipr*on.rpm,on.ipm);
   near(block.seconds*factor,base.seconds);
   near(on.mrr*block.seconds,off.mrr*base.seconds)
 }
 pump.highPressure=false;
 assert.equal(cycleTimes(pump),normal);
 near(compile(pump).duration,a.duration);
 programs++
}

// Exercise actual spray updates, including the inclined five-axis face
// and an interrupted cut. Stub only the lettering on the machine models.
globalThis.document={documentElement:{dataset:{}},createElement:()=>({getContext:()=>({fillText(){},fillRect(){}})})};
for(const kind in sizes){
 if(kind==='jet')continue;
 const m={kind,job:0,material:1,highPressure:true,oil:kind==='swiss'};
 const q=turned(m)?turningSpec(m):millProgram(m),scene=turned(m)?turning(m):milling(m);
 near(scene.duration,cycleTimes(m).program);
 for(const mode of turned(m)?['external','through']:['through']){
   const block=q.blocks.find(b=>b.pressure===mode&&b.length>1);
   const phase=midpoint(q,block),time=phase*q.duration;
   assert.equal(scene.update(phase,time,true).pressure,mode);
   scene.root.traverseVisible(o=>{
     if(o.isInstancedMesh)assert(o.instanceMatrix.array.every(Number.isFinite))
   });
   assert(!scene.update(phase,time,false).pressure)
 }
}
delete globalThis.document;
console.log('PASS · '+programs+' high-pressure programs, pump-off clocks, feed and removal rates, rapid timing and coolant motion')
