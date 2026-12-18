import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {release} from '../src/models.js';
import {services} from '../src/amenities.js';
import {defaultDemo,emptyFloor} from '../src/shops.mjs';
import {facilityLayout} from '../src/facility-layout.mjs';
import {launchFlight} from '../src/flight.mjs';

const run=(f,seconds,input={},truck,fps=60)=>{
 for(let i=0;i<Math.round(seconds*fps);i++)f.step(1/fps,input,truck)
};
const near=(a,b,delta=1e-6)=>assert(Math.abs(a-b)<delta,a+' vs '+b);
const noop=()=>{},gradient=()=>({addColorStop:noop});
globalThis.document={documentElement:{dataset:{}},createElement:()=>({getContext:()=>({
 fillRect:noop,fillText:noop,createRadialGradient:gradient,createLinearGradient:gradient,
 save:noop,restore:noop,translate:noop,scale:noop,beginPath:noop,rect:noop,clip:noop
})})};
const demo=defaultDemo();
for(const p of [demo,emptyFloor(defaultDemo()),Object.assign(emptyFloor(defaultDemo()),{width:80,depth:50})]){
 // Use the real desk model, room shells, glass panels and chairs.
 const walls=[],room=facilityLayout(p).offices[0];
 const wall=(x,z,w,d,h,id,label,base)=>wall.above(x,z,w,d,h,base);
 wall.above=(x,z,w,d,h,base=0)=>walls.push({x,z,w,d,h,base});
 const shop=services(p,wall,noop);
 const quad=shop.getObjectByName('Mini Whoop'),origin=quad.getWorldPosition(new Vector3());
 const lens=quad.getWorldDirection(new Vector3());
 for(const fps of [12,60]){
   const f=launchFlight(p,origin,walls),input={forward:1,boost:fps===12};
   near(Math.sin(f.yaw),lens.x);near(-Math.cos(f.yaw),lens.z);
   run(f,1,input,null,fps);
   assert(!f.launching&&f.y>1.58&&f.y<2);
   near(f.x,origin.x);near(f.z,origin.z);near(f.speed,0);
   for(let i=0;i<2*fps&&f.x>=room.door[0]-.05;i++){
     f.step(1/fps,input);
     assert.equal(f.bump,0,'unobstructed path to the doorway')
   }
   assert(f.x<room.door[0]-.05,'cleared the wall');
   if(p===demo){
     run(f,1,input,null,fps);
     assert(f.x<9&&f.range>5,'over the shop floor');
     run(f,1.5);
     near(f.speed,0,.001);near(f.roll,0,.001);
     const {x,y,z}=f;
     f.refresh(p,walls);
     run(f,.5);
     near(f.x,x,.001);near(f.y,y);near(f.z,z,.001)
   }
 }
 const f=launchFlight(p,origin,walls);
 run(f,1);
 run(f,1,{up:-1});
 assert(f.y>.84&&f.y<1,'can settle just over the worktop');
 run(f,.7,{up:1});
 run(f,1.5,{forward:1});
 assert(f.x>room.door[0],'cannot fly through the lintel or glass');
 release(shop)
}
delete globalThis.document;

// Approaching a thin wall at boost, even after a delayed frame, must
// stop the forward component without blocking a sideways slide.
const start=()=>{const f=launchFlight(demo,{x:0,y:.811,z:0});run(f,1);f.yaw=0;return f};
{
 const f=start();
 f.refresh(demo,[{x:0,z:-1,w:6,h:2,d:.008}]);
 f.step(.25,{forward:1,boost:true});
 assert(f.bump>.2&&f.z> -1&&f.z<-.85);
 run(f,.5,{forward:1,right:1});
 assert(f.z> -1&&f.x>.85&&f.roll>0);
 run(f,1,{up:1});run(f,1,{forward:1});
 assert(f.z< -2,'can clear a low wall');
 run(f,3,{up:1});
 assert(f.y>5&&f.y<5.3&&f.speed<.001);
 run(f,3,{up:-1,boost:true});
 assert(f.y>.07&&f.y<.2);
 const {yaw,pitch}=f;
 f.step(.05,{lookX:.3,lookY:.2});
 near(f.yaw-yaw,.3);near(f.pitch-pitch,.2);
 run(f,20,{forward:1,boost:true});
 assert(Math.abs(f.x)<15.24&&Math.abs(f.z)<15.24)
}
{
 const f=start(),truck={x:0,z:-2,a:Math.PI/2,l:1.2};
 run(f,1,{forward:1},truck);
 assert(f.z> -1.4,'live mast blocks entry');
 truck.z=f.z;
 run(f,1,{right:1},truck);
 assert(f.x>2,'can escape if crossed by FL-01');
 run(f,1,{yaw:-1,pitch:-1});
 assert(f.pitch< -1&&f.yaw< -1)
}
{
 const f=start();
 const operator={min:{x:-.3,y:0,z:-1.5},max:{x:.3,y:1.85,z:-1}};
 f.step(.25,{forward:1,boost:true},null,[operator]);
 assert(f.z> -1&&f.speed<.001,'stop short of a nearby operator');
 f.step(.25,{forward:1,boost:true});
 assert(f.z< -1,'clear when they leave')
}
console.log('Mini Whoop · desk launch, flight controls, doorway, clearance, hover, forklift and layout refresh passed');
