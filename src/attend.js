import {person} from './people.js';
import {mx} from './shop.mjs';
import {tendAt,ease,interpolate,loadTime} from './transfer.mjs';

// The stock on the skid is actual size. Match the larger tooling
// illustration only as the lifted stock approaches the enclosure.
function loadPose(kind,t){
 const a=tendAt(kind,t);
 a.scale=.5+.5*ease(t,3.33,6.72);
 a.gap*=a.scale;
 return a
}

// During a carry, pivot the part and both wrists together. A walking
// operator faces the direction of travel, then squares up to the vise.
function stance(kind,t){
 const a=loadPose(kind,t),e=(l,r)=>ease(t,l,r);
 const [x,y,z]=a.tcp;
 const mix=(a,b)=>interpolate(a,b,watch);
 const watch=e(10.6,11.38)-e(24.1,24.85);
 const out=e(3.14,4.13)-e(5.76,6.72)+e(28.2,28.95)-e(29.56,30.38);
 const back=e(34,34.68)-e(38.1,38.88);
 const yaw=-1.16*out+1.45*back;
 const lower=1-ease(y,1.11,1.395);
 const atVise=e(6.62,7.91)-e(10.22,11.28)+e(24.2,25.1)-e(27.24,28.24);
 const reach=interpolate(.416+lower*.19,.668,atVise);
 const operatorX=mix(x+Math.sin(yaw)*reach,-.133+1.11*(e(11.39,13.24)-e(22.64,24.11)));
 const operatorZ=mix(z+Math.cos(yaw)*reach,2.029);
 return {x:operatorX,z:operatorZ,yaw,reach,lower,a}
}
// The person carries at waist height after clearing obstructions.
function carryDrop(t){
 return .255*(ease(t,2.24,3.23)-ease(t,6.6,7.7)+ease(t,27.75,28.86)-ease(t,30.12,31.27))
}
function operator(kind,id,z){
 const {root,pose}=person(id);
 root.traverse(o=>{if(o.isMesh)o.castShadow=false});
 // Integrate the travel distance once so a paused or scrubbed walk has
 // the same footfalls as live playback.
 const distance=[0],hz=40;
 let old=stance(kind,0);
 for(let i=1;i<=loadTime*hz;i++){
   const p=stance(kind,i/hz);
   distance.push(distance[i-1]+Math.hypot(p.x-old.x,p.z-old.z));old=p
 }
 function update(t){
   const {x,z:posZ,yaw,reach,lower,a}=stance(kind,t);
   const p=stance(kind,Math.max(0,t-.025)),q=stance(kind,Math.min(loadTime,t+.025));
   const dx=q.x-p.x,dz=q.z-p.z,len=Math.hypot(dx,dz),c=Math.cos(yaw),s=Math.sin(yaw);
   const stride=Math.min(1,len/.054);
   const i=Math.min(distance.length-2,Math.floor(t*hz)),walk=interpolate(distance[i],distance[i+1],t*hz-i)/1.23;
   const e=(a,b)=>ease(t,a,b);
   const touch=e(.03,.82)-e(9.57,10.56)+e(24.35,25.25)-e(32.46,33.52);
   const control=e(12.61,13.24)-e(13.56,14.1);
   const hand=side=>{
     const k=side>0?control:0;
     const ready=[side*.255,.833,-.094];
     if(!touch&&!k)return;
     const target=touch?[side*(a.gap+(1-touch)*.058),a.tcp[1]-carryDrop(t),-reach]:[.083,1.295,kind==='five'?-.475:-.582];
     return ready.map((v,j)=>interpolate(v,target[j],touch||k))
   };
   root.position.set(mx+x,0,z+posZ);root.rotation.y=yaw;
   pose({left:hand(-1),right:hand(1),bend:Math.max(lower*.5*touch,ease(reach,.53,.67)*.515)+.1*control,look:.188+.31*touch,
     turn:.61*(e(13.23,14.7)-e(22,23))+.145*Math.sin(t*.72),time:t,walk,stride,
     stepX:(c*dx-s*dz)/(len||1),stepZ:(s*dx+c*dz)/(len||1)});
   return yaw
 }
 return {root,update}
}

export function attendants(m,z,engine,view,add){
 const arm=view.tenders.get(m.id),tray=view.trays.get(m.id);
 const attendant=arm||operator(m.kind,m.id,z);
 if(!arm)add(attendant.root);
 engine.attendant=attendant;
 engine.run=(seconds,enabled,staff,preview=false)=>{
   const t=Math.min(loadTime,Math.max(0,seconds));
   const a=loadPose(m.kind,t);
   const count=preview?12:m.stock.local;
   attendant.root.visible=!!arm||staff;
   const v=attendant.update(arm?a:t);
   if(!arm){
     a.yaw=a.held?v:0;
     a.tcp[1]-=carryDrop(t)
   }
   tray.update(t,count,preview);
   engine.cover.open(a.door);
   const pose=engine.cut.update(a.cut,a.cut*14,enabled,a);
   if(a.milling)return {...pose,caption:pose.contact?'Cutting':'Positioning'};
   return {...a,axes:arm?v:{},contact:a.held,caption:a.held?(arm?'Gripping':'In hand'):a.clamped===1?'Clamped':''}
 }
}
