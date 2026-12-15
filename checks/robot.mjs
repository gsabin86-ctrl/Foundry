import assert from 'node:assert/strict';
import {fixture as f,pose} from '../src/robot-path.mjs';
import {sizes} from '../src/sizes.mjs';
import {tendAt,loadTime,sites,source} from '../src/transfer.mjs';

const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-7,x+' differs from '+y);
for(const kind of ['mill','five'])for(const size of sizes[kind]){
 const m={kind,size:size.id,auto:true},limit=size.w/2;
 const {vise,belt}=sites(m);
 near(belt[0],limit+.36);
 let park;
 for(let i=0;i<=loadTime*100;i++){
   const sample=tendAt(m,i/100);
   const {rail,yaw,lift,bend,roll,pitch,twist,gap}=pose(sample);
   const foreAngle=lift-bend;
   const elbowRadius=f.offset+f.arm*Math.cos(lift);
   const radius=elbowRadius+f.fore*Math.cos(foreAngle);
   // Independent forward kinematics to the two pads, including the carriage.
   const x=rail+radius*Math.cos(yaw);
   const z=f.railZ-radius*Math.sin(yaw);
   const y=f.shoulder+f.arm*Math.sin(lift)+f.fore*Math.sin(foreAngle)-f.tool;
   near(x,sample.tcp[0]);near(y,sample.tcp[1]);near(z,sample.tcp[2]);
   near(roll,0);near(foreAngle+pitch,-Math.PI/2);near(yaw+twist,Math.PI/2);
   if(sample.held){near(x+gap,x+.18);near(x-gap,x-.18)}
   if(sample.milling){
     if(!park)park=pose(sample);
     assert.deepEqual(pose(sample),park);assert.ok(x< -limit-.25)
   }
   // The motor projects behind the elbow. Include its length and half-width.
   const rear=elbowRadius-.317*Math.cos(foreAngle);
   assert.ok(f.railZ-rear*Math.sin(yaw)+.175*Math.cos(yaw)<f.guardZ-.04);
   assert.ok(rail+rear*Math.cos(yaw)-.175*Math.sin(yaw)>-4.57);
   assert.ok(rail-.324>f.railLeft+.116&&rail+.324<limit+.65-.116);
   assert.ok(x+.26<limit+.69);
   if(Math.abs(x-vise[0])<.26&&z<size.d/2+.185)near(sample.door,1)
 }
 for(const [time,at] of [[1.23,source],[8.95,vise],[26.24,vise],[32.05,belt]]){
   const sample=tendAt(m,time);
   sample.tcp.forEach((v,j)=>near(v,at[j]));near(sample.gap,.18)
 }
 const start=pose(tendAt(m,0)),end=pose(tendAt(m,loadTime));
 for(const joint in start.axes)near(start.axes[joint],end.axes[joint]);
 near(start.rail,end.rail)
}
console.log('Rail travel, pick, vise load, parked cutting, unloading and belt release verified across all mill sizes.');
