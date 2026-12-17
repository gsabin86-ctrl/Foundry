import {millRail} from './handling.mjs';
import {person} from './people.js';
import {mx} from './shop.mjs';
import {machineSize} from './sizes.mjs';
import {tendAt,ease,interpolate,loadTime,depositTime,millTime,walkProgress} from './transfer.mjs';
import {freeCut,windowX} from './tending.mjs';
import {workerFor} from './shift-roster.mjs';
import {directCart,millSlot,deckCount} from './carts.mjs';

// During a carry, pivot the part and both wrists together. A walking
// operator faces the direction of travel, then squares up to the vise.
function stance(m,t,through=false,count){
 const a=tendAt(m,t,null,through,count),e=(l,r)=>ease(t,l,r),spec=machineSize(m);
 const [x,y,z]=a.tcp;
 const mix=(a,b)=>interpolate(a,b,watch);
 const watch=e(10.6,11.38)-e(24.1,24.85);
 const out=e(3.14,4.13)-e(6.02,7.08)+e(28.2,28.95)-e(29.68,30.72);
 // Face the conveyor at the downstream screen. Start the return
 // turn only after stepping left, so the shoulder clears its post.
 const rail=millRail(m);
 const back=(rail?e(34.94,35.62):e(34,34.68))-e(38.13,39.06);
 const toPanel=e(11.34,11.74)-e(12.47,12.9);
 const toVise=e(22.96,23.29)-e(23.74,24.1);
 const panel=walkProgress(t,11.38,12.93),leave=walkProgress(t,22.97,24.1);
 // Step from the pendant to the right window. The walk gets a little
 // longer on the wider enclosures. Stand clear of the door tracks.
 const button=m.kind==='jet'?-1.71:spec.w/2-.39,glass=windowX(spec);
 const across=walkProgress(t,13.83,14.09+Math.hypot(button-glass,.28)/1.12);
 const yaw=-1.16*out-(rail?.39*(e(29.3,30.62)-e(34.22,34.96)):0)+1.45*back+1.12*(toVise-toPanel)+.67*Math.sin(across*Math.PI);
 const lower=1-ease(y,1.11,1.395);
 const atVise=e(6.62,7.91)-e(10.22,11.28)+e(24.2,25.1)-e(27.24,28.24);
 // Step sideways for the selected column. Reach over the empty front
 // positions for a rear blank without stepping through the cart.
 let reach=interpolate(.416+lower*.19,.668,atVise);
 if(t<2.7)reach=interpolate(1.716-z,.416,e(2.05,2.7));
 if(through&&t>30.24)reach=interpolate(.416,.441,e(30.24,depositTime));
 const home=m.kind==='jet'?-.25:-.133;
 const stepX=home+(button-home)*(panel-across)+(glass-home)*(across-leave);
 const operatorX=mix(x+Math.sin(yaw)*reach,stepX);
 const operatorZ=mix(z+Math.cos(yaw)*reach,spec.d/2+.928-.28*(across-leave));
 return {x:operatorX,z:operatorZ,yaw,reach,lower,a}
}
// The person carries at waist height after clearing obstructions.
function carryDrop(t){
 return .255*(ease(t,2.24,3.23)-ease(t,6.6,7.7)+ease(t,27.75,28.86)-ease(t,30.12,31.27))
}
function operator(m,z){
 const {root,pose,dress}=person(m.id);
 root.traverse(o=>{if(o.isMesh)o.castShadow=false});
 // Integrate the travel distance once so a paused or scrubbed walk has
 // the same footfalls as live playback.
 const distance=[0],hz=40;
 function integrate(count,end){
   let old=stance(m,0,false,count);
   for(let i=1;i<=end;i++){
     const p=stance(m,i/hz,false,count);
     distance[i]=distance[i-1]+Math.hypot(p.x-old.x,p.z-old.z);old=p
   }
 }
 // Only the first few steps vary by pocket. Keep the rest of the
 // walk shared, shifting its stride phase by the extra sidestep.
 const join=3*hz;
 integrate(12,loadTime*hz);
 const base=distance[join];
 let pocket=12;
 function update(t,seconds=t,through=false,count){
   if(count!==pocket){integrate(count,join);pocket=count}
   // The short walk to the glass belongs to the operator. Never spread
   // it over a several-minute machining cycle.
   t=Math.max(t,Math.min(seconds,15.3));
   const {x,z:posZ,yaw,reach,lower,a}=stance(m,t,through,count);
   const p=stance(m,Math.max(0,t-.025),through,count),q=stance(m,Math.min(loadTime,t+.025),through,count);
   const dx=q.x-p.x,dz=q.z-p.z,len=Math.hypot(dx,dz),c=Math.cos(yaw),s=Math.sin(yaw);
   const stride=Math.min(1,len/.054);
   const i=Math.min(distance.length-2,Math.floor(t*hz)),shift=distance[join]-base;
   const walk=interpolate(distance[i]+(i>join?shift:0),distance[i+1]+(i>=join?shift:0),t*hz-i)/1.23;
   const e=(a,b)=>ease(t,a,b);
   const touch=e(.03,.82)-e(9.57,10.56)+e(24.35,25.25)-e(32.46,33.52);
   // Press Cycle Start, then watch the spindle through the window. Use
   // real seconds to release the button even on a very long program.
   const control=ease(seconds,12.77,13.18)-ease(seconds,13.38,13.84);
   const watching=ease(seconds,13.61,14.23)-e(22.74,23.16);
   const gaze=watching*Math.atan2(x+.133,posZ-.2);
   const hand=side=>{
     const k=side>0?control:0;
     const ready=[side*.255,.833,-.094];
     if(!touch&&!k)return;
     const target=touch?[side*(a.gap+(1-touch)*.058),a.tcp[1]-carryDrop(t),-reach]:[.083,1.295,-.595];
     const lift=.23*(e(.04,.32)-e(.59,.94));
     return ready.map((v,j)=>interpolate(v,target[j],touch||k)+(j===1?lift:0))
   };
   root.position.set(mx+x,0,z+posZ);root.rotation.y=yaw+.7*gaze;
   pose({left:hand(-1),right:hand(1),bend:Math.max(lower*.5*touch,ease(reach,.53,.67)*.515)+.1*control+.08*watching,look:.188+.31*touch,
     turn:.3*gaze+.051*Math.sin(seconds*.72),time:seconds,walk,stride,
     stepX:(c*dx-s*dz)/(len||1),stepZ:(s*dx+c*dz)/(len||1)});
   return yaw
 }
 return {root,update,dress}
}

export function attendants(m,z,engine,view,add){
 const arm=view.tenders.get(m.id),tray=view.trays.get(m.id);
 const attendant=arm||operator(m,z);
 if(!arm)add(attendant.root);
 engine.attendant=attendant;
 engine.run=(seconds,enabled,staff,preview=false,through=false)=>{
   const t=Math.min(loadTime,Math.max(0,millTime(m,seconds)));
   let slot;
   if(arm&&t>28.24&&t<38.77&&directCart(view.plan,m)){
     const [x,deck,at,yaw]=millSlot(view.plan,m,deckCount(view.plan,m));
     slot=[x-mx,deck+.02,at-z,yaw]
   }
   const count=preview?12:m.stock.local;
   const transfer=tendAt(m,t,slot,through,count);
   const down=!preview&&engine.poweredDown,warm=preview?null:engine.warmElapsed;
   // A cycle preview may turn on motion, but it cannot borrow a
   // machinist who's off shift, walking, or working at another post.
   const worker=!arm&&staff&&view.plan&&workerFor(view.plan,m.id);
   // After Cycle Start the closed mill can keep cutting while its
   // operator works elsewhere. Wait for their return before unloading.
   const parked=down||warm!=null||!arm&&!worker&&!freeCut(m,seconds);
   // The operator waits at the window on restart. While no one is
   // carrying it, a raw blank stays on the skid and a finished part
   // stays in the vise. Never change the live transfer clock or stock.
   const a=parked?tendAt(m,18):transfer;
   if(parked){
     a.cut=transfer.cut;a.poweredDown=down;
     a.loaded=transfer.loaded||transfer.held&&transfer.finished;
     a.clamped=Number(a.loaded)
   }
   attendant.root.visible=!!arm||!!worker&&!down;
   if(worker)attendant.dress(worker);
   const v=attendant.update(arm?a:a.t,parked?18+(warm||0):seconds,through,count);
   if(!arm){
     a.yaw=a.held?v:0;
     a.tcp[1]-=carryDrop(a.t)
   }
   tray.update(parked&&transfer.held&&!transfer.finished?0:seconds,count,preview);
   engine.cover.open(a.door);
   const pose=engine.cut.update(a.cut,a.cut*engine.cut.duration,enabled&&!parked,a,warm);
   if(parked)return {...pose,caption:pose.stage};
   if(a.milling)return {...pose,caption:pose.contact?'Cutting':'Positioning'};
   return {...a,axes:arm?v:{},contact:a.held,caption:a.held?(arm?'Gripping':'In hand'):a.clamped===1?'Clamped':''}
 }
}
