import assert from 'node:assert/strict';
import {millPose,trace,channelDepth,cutterRadius,pathLength} from '../src/mill-path.mjs';
const near=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' vs '+b);
let length=0;
for(let i=0;i<=3600;i++){
 const t=i/3600,point=trace(t);
 const inner=trace(t,-cutterRadius),outer=trace(t,cutterRadius);
 near(Math.hypot(...outer.map((x,k)=>x-inner[k])),2*cutterRadius);
 assert(Math.abs(outer[0])<180&&Math.abs(outer[1])<124);
 if(i){
   const before=trace((i-1)/3600);
   length+=Math.hypot(...point.map((x,k)=>x-before[k]))
 }
}
assert(Math.abs(length-pathLength)<.001);
for(const five of [false,true]){
 let prev=millPose(0,five),travel=0,cut=0;
 const start=prev;
 for(let i=0;i<=5000;i++){
   const pose=millPose(i/5000,five),{axes,table,progress,contact,tip}=pose;
   near(table[0]*1000,-axes.X);near(table[2]*1000,axes.Y);near(table[1],0);
   near(tip*1000,axes.Z);
   if(contact){
     const [x,y]=trace(progress);
     near(x,axes.X);near(y,axes.Y);cut++;
     assert(axes.Z>=-channelDepth&&axes.Z<=1e-6);
     if(progress>0&&progress<1)near(axes.Z,-channelDepth)
   }
   if(pose.tilt||pose.rotate){
     assert(five&&axes.Z>=220&&!contact);
     // Swept envelope below the tilted platter stays clear of the saddle.
     assert(1.112-.275*Math.sin(Math.abs(pose.tilt))-.06>.929)
   }
   travel+=Math.hypot(axes.X-prev.axes.X,axes.Y-prev.axes.Y);
   for(const axis of Object.keys(axes))assert(Math.abs(axes[axis]-prev.axes[axis])<1.6);
   prev=pose
 }
 assert(cut>1800&&travel>pathLength);
 for(const key of Object.keys(start.axes))near(start.axes[key],prev.axes[key])
}
console.log('PASS · channel geometry, tool engagement, X/Y slides, Z stroke, trunnion indexing and return')
