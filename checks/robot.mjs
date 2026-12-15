import assert from 'node:assert/strict';
import {fixture as f,pose} from '../src/robot-path.mjs';
import {sizes} from '../src/sizes.mjs';
import {tendAt,loadTime,sites,source,beltTime,depositTime} from '../src/transfer.mjs';
import {productionLayout,center,mx} from '../src/shop.mjs';
import {millSlot,cartCapacity,directCart} from '../src/carts.mjs';

const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-7,x+' differs from '+y);
for(const kind of ['mill','five'])for(const size of sizes[kind]){
 const m={kind,size:size.id,auto:true},limit=size.w/2;
 const {vise,belt}=sites(m);
 near(belt[0],limit+.36);
 let park;
 // Verify the complete cycle once, plus the approach and lift at
 // every other occupied pocket before the paths rejoin at 2.7 s.
 for(let n=12;n>0;n--)for(let i=0;i<=(n===12?loadTime:2.7)*100;i++){
   const sample=tendAt(m,i/100,null,false,n);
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
   if(sample.held){near(x+gap,x+.09);near(x-gap,x-.09)}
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
   sample.tcp.forEach((v,j)=>near(v,at[j]));near(sample.gap,.09)
 }
 const start=pose(tendAt(m,0)),end=pose(tendAt(m,loadTime));
 for(const joint in start.axes)near(start.axes[joint],end.axes[joint]);
 near(start.rail,end.rail)
}
// Direct-cart routes rotate the part with the wrist, place it in its
// own slot, then withdraw without shifting it as the deck count changes.
const p=productionLayout();p.shop.transport='cart';
for(const kind of ['mill','five'])for(const size of sizes[kind]){
 const m=p.bays.find(v=>v.kind===kind),right=size.w/2;
 Object.assign(m,{size:size.id,auto:true,route:[]});
 assert(directCart(p,m));
 const homeZ=center(p,p.bays.indexOf(m));
 let returning;
 for(let i=0;i<cartCapacity(m);i++){
   const [x,y,z,angle]=millSlot(p,m,i),slot=[x-mx,y+.02,z-homeZ,angle];
   for(let step=2824;step<=3877;step++){
     const t=step/100,a=tendAt(m,t,slot);
     const {rail,yaw,lift,bend,twist}=pose(a);
     const fore=lift-bend,elbow=f.offset+f.arm*Math.cos(lift);
     const radius=elbow+f.fore*Math.cos(fore);
     near(rail+radius*Math.cos(yaw),a.tcp[0]);
     near(f.shoulder+f.arm*Math.sin(lift)+f.fore*Math.sin(fore)-f.tool,a.tcp[1]);
     near(f.railZ-radius*Math.sin(yaw),a.tcp[2]);
     near(yaw+twist,Math.PI/2+(a.yaw||0));
     assert(rail+.324<right+1.90-.116&&rail-.324>f.railLeft+.116);
     const rear=elbow-.317*Math.cos(fore);
     assert(f.railZ-rear*Math.sin(yaw)+.175*Math.cos(yaw)<f.guardZ-.04);
     if(t===depositTime){
       a.tcp.forEach((n,j)=>near(n,slot[j]));near(a.yaw,angle);
       assert(!a.held)
     }
     if(t>=depositTime&&t<beltTime)assert.deepEqual(a.placed,slot);
     if(a.tcp[1]<y+.05)assert(a.gap+.018<.11,'Jaws clear the next part');
     if(t===beltTime){
       returning??=a.tcp;
       assert(!a.placed);
       a.tcp.forEach((n,j)=>near(n,returning[j]))
     }
   }
 }
}
console.log('PASS · all mill sizes, rail limits, vise load, outfeed and every direct-cart slot');
