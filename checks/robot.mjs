import assert from 'node:assert/strict';
import {fixture as f,pocket,pose} from '../src/robot-path.mjs';
import {catalog,mx} from '../src/shop.mjs';
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-7,x+' differs from '+y);
const base=mx-2.226;
for(const machine of [catalog.mill,catalog.five]){
 const port=mx-machine.w/2-base,drop=port-.302;
 for(let k=0;k<12;k++){
   const src=pocket(k);src.x-=base;
   for(let i=0;i<=1000;i++){
     const a=pose(i/1000,src,drop);
     const theta=a.lift-a.bend;
     const r=f.offset+f.arm*Math.cos(a.lift)+f.fore*Math.cos(theta);
     const y=f.shoulder+f.arm*Math.sin(a.lift)+f.fore*Math.sin(theta)-f.tool;
     const x=r*Math.cos(a.yaw),z=-r*Math.sin(a.yaw);
     // Check forward kinematics, the wrist envelope and stock clearances.
     near(a.r,r);near(a.y,y);
     assert.ok(x+.18<port&&Math.abs(z)+.18<1.31);
     if(a.held){
       near(theta+a.pitch,-Math.PI/2);near(a.roll,0);near(a.gap,f.depth/2);
       if(i<219){near(x,src.x);near(z,src.z);near(a.yaw+a.twist,Math.PI)}
       else if(i<502)assert.ok(y>f.stockY+f.height);
       if(i>=502){near(x,drop);near(z,0);near(a.twist,Math.PI/2);near(a.shuttle,1)}
     }
     if(i===137)near(y,f.stockY);
     if(i===587){near(y,f.tableY);assert.ok(a.loaded&&!a.held)}
     if(a.loaded&&a.shuttle>.1)near(a.door,1)
   }
   assert.deepEqual(pose(0,src,drop).axes,pose(1,src,drop).axes)
 }
}
console.log('Robot pick, wrist clearance, handoff and return checked on 24 pallet paths.');
