// A swivel-caster cart can nose around a corner without swinging its
// handle across the cabinets. Distances, including the worker's steps,
// are in metres. There is no simulated time hidden in the render loop.
import {gateZ,holdZ,out} from './floor.mjs';
import {bayZ} from './handling.mjs';
import {cartAisleX,cartBayZ,cartPickupX} from './cart-floor.mjs';
import {packZ,vendor} from './pack-layout.mjs';

const half=Math.PI/2,stand=1.05;
const blend=(a,b,u)=>a+(b-a)*u;
const clamp=t=>Math.min(1,Math.max(0,t));
const ramp=t=>{const u=clamp(t);return u*u*(3-2*u)};
const handle=({x,z,yaw})=>[x+stand*Math.sin(yaw),z+stand*Math.cos(yaw)];
export function cartStop(p,m,j){
 const n=m.route.length;
 // The entire cell, including its finishing route, has one pickup.
 if(j<n)return {x:cartPickupX(m,p),z:bayZ(p,p.bays.indexOf(m))+cartBayZ(m),yaw:-half};
 const dock=j===n?gateZ:m.outside?vendor:m.assembly?holdZ:0;
 return {x:out+.19,z:packZ(p)+dock,yaw:0}
}

// Map a leg from production toward dispatch. A returning worker uses
// this same corridor in reverse, pulling the unloaded cart. That avoids
// a 180-degree swing through the lab wall or a neighbouring station.
function path(p,start,finish,aisle,bay){
 const points=[{...start,d:0,walk:0,roll:0}];
 function add(x,z,yaw=0){
   const prev=points.at(-1),next={x,z,yaw};
   const [u,v]=handle(prev),[hx,hz]=handle(next);
   const step=Math.hypot(hx-u,hz-v),roll=Math.hypot(x-prev.x,z-prev.z);
   const dist=Math.max(step,roll,Math.abs(yaw-prev.yaw)*.62);
   if(dist<1e-8)return;
   points.push({...next,d:prev.d+dist,walk:prev.walk+step,roll:prev.roll+roll})
 }
 if(start.yaw!==finish.yaw){
   const rail=bay>2;
   // With a rail guard the operator pivots alongside the last fence
   // post, moving the caster end around it toward the cross aisle.
   add(aisle+(rail?1.02:0),start.z,-half);
   for(let i=1;i<=24;i++){
     const t=half*i/24;
     add(aisle+(rail?1.02*Math.cos(t)**1.72:0),start.z-(bay-1.15)*Math.sin(t),t-half)
   }
   add(aisle,packZ(p)+5.37);
   // Keep the wheel tracks inside the receiving apron beside QC.
   const end=packZ(p)+4.66;
   for(let i=1;i<=14;i++){
     const u=i/14;
     add(blend(aisle,finish.x,ramp(u)),blend(packZ(p)+5.37,end,u))
   }
 }
 add(finish.x,finish.z,finish.yaw);
 return points
}

// Dispatch, scene and crew movement all ask about a leg. Reuse its
// samples until a stop or the aisle moves, including on shop edits.
const legs=new WeakMap();
export function cartTrip(p,m,from,to){
 const returning=to<from,parked=from===to;
 const start=cartStop(p,m,Math.min(from,to)),finish=cartStop(p,m,Math.max(from,to));
 const aisle=cartAisleX(p),bay=cartBayZ(m);
 const key=[from,to,start.x,start.z,start.yaw,finish.x,finish.z,finish.yaw,aisle,bay].join('/');
 const cached=legs.get(m);
 if(cached?.key===key)return cached.leg;
 const points=path(p,start,finish,aisle,bay);
 const last=points.at(-1),speed=returning?1.12:1.05;
 // Constant walking speed between a short start and stop. A returned
 // cart needs time to change from a two-handed grip to a trailing hand.
 const accel=Math.min(.42,Math.sqrt(last.d/2.6)),travel=last.d/speed+accel;
 const launch=parked?0:returning?1.62:2.3,coast=launch+travel;
 const duration=parked?0:coast+(returning?1.62:1.9);
 const pickup=parked||returning?0:.82,drop=parked||returning?duration:duration-1.15;
 function at(elapsed){
   const t=Math.max(0,Math.min(duration,elapsed)),u=Math.max(0,Math.min(travel,t-launch));
   const dist=!accel?0:u<accel?u*u/(2*accel)*speed:u>travel-accel?
     last.d-(travel-u)**2/(2*accel)*speed:(u-accel/2)*speed;
   const d=returning?last.d-dist:dist;
   let j=1;
   while(j<points.length-1&&points[j].d<d)j++;
   const left=points[j-1],right=points[j]||left,s=clamp((d-left.d)/(right.d-left.d||1));
   const pose={x:blend(left.x,right.x,s),z:blend(left.z,right.z,s),yaw:blend(left.yaw,right.yaw,s)};
   const walk=blend(left.walk,right.walk,s),roll=blend(left.roll,right.roll,s);
   const stride=accel?clamp(Math.min(u,travel-u)/accel):0;
   const [hx,hz]=handle(pose);
   const turn=returning?Math.PI*ramp(Math.min(t,duration-t)/1.52):0;
   const theta=Math.atan2(left.x-right.x,left.z-right.z);
   const swivel=parked?0:theta-pose.yaw;
   const ds=right.d-left.d;
   return {...pose,hx,hz,turn,swivel,
     walk:(returning?last.walk-walk:walk)/1.23+turn/Math.PI*.5,
     stride:Math.max(stride*(ds?(right.walk-left.walk)/ds:0),.43*Math.sin(turn)),
     roll,returning,pushing:t>=launch&&t<coast,
     loaded:!parked&&!returning&&t>=pickup&&t<duration}
 }
 const leg={pickup,drop,launch,coast,duration,at};
 legs.set(m,{key,leg});
 return leg
}

export function cartPose(p,m){
 const c=m.cart;
 if(!c||c.from===c.to)return cartStop(p,m,c?.from??-1);
 return cartTrip(p,m,c.from,c.to).at(c.elapsed)
}
export function cartHome(p,m){return handle(cartPose(p,m))}
