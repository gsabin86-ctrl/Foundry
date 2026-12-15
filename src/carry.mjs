import {machineSize} from './sizes.mjs';
import {mx} from './floor.mjs';
import {millDock,roundStock} from './drive.mjs';
import {ease,interpolate,walkProgress} from './transfer.mjs';

// The operator goes from their post to the work, steps along the clear
// front of the stations and returns to the post. Keep all times in shop
// seconds so dispatch and the visible grip use one handoff clock.
function approach(m,x){
 const {w,d}=machineSize(m),mill=!roundStock(m);
 const home=mill?millDock.x:mx+w/2-.46;
 const aisle=d/2+.902,edge=mx+w/2+.39;
 const corner=Math.abs(edge-x)<.20?x:edge;
 const route=[[home,aisle],[corner,aisle],[corner,1.16],[x,1.16],[x,.794]];
 if(mill)route.unshift([home,.81]);
 const points=[];
 let length=0;
 for(const [x,z] of route){
   const prev=points.at(-1);
   if(prev){
     const dx=x-prev.x,dz=z-prev.z,len=Math.hypot(dx,dz);
     if(len<1e-6)continue;
     length+=len;
     prev.dx=dx/len;prev.dz=dz/len
   }
   points.push({x,z,d:length})
 }
 function location(d){
   let j=0;
   while(j<points.length-2&&d>points[j+1].d)j++;
   const a=points[j];
   return {x:a.x+(d-a.d)*a.dx,z:a.z+(d-a.d)*a.dz}
 }
 function point(u,back){
   // Look a half step ahead through the corners of the aisle.
   const d=length*u,lead=back?-.32:.32;
   const a=location(d-lead),b=location(d+lead);
   return {...location(d),yaw:Math.atan2(a.x-b.x,a.z-b.z)}
 }
 return {length,seconds:length/1.25+.42,point}
}

export function carryStroke(m,start,fromX,toX,robot,rear=false){
 const distance=Math.abs(toX-fromX),walk=robot?null:approach(m,fromX);
 const arrive=start+(walk?.seconds||0);
 const close=arrive+(robot?1.12:.88);
 // Lift clear before withdrawing from the tool. Travel parallel to
 // the line with the jaws locked, then insert and lower onto the nest.
 const across=close+(robot?.87:1.01);
 const align=across+(robot?.35+distance/1.77:.37+distance/1.04);
 const release=align+(rear?(robot?2.46:1.56):(robot?.87:1.01));
 const clear=release+(rear?(robot?2.63:1.23):(robot?1.12:.88));
 const back=clear+(robot?0:.36+distance/1.23);
 const end=back+(walk?.seconds||0);
 const transit=t=>walkProgress(t,across,align);
 // A stroke begins and ends parked, clear of both station doors.
 // The renderer uses the precise pocket centre on the last few mm.
 const fixture=t=>interpolate(fromX,toX,transit(t));
 const at=t=>({
   x:fixture(t),grip:ease(t,close-.123,close)-ease(t,release,release+.126),
   pickDoor:ease(t,arrive,arrive+.25)-ease(t,across-.066,across+.21),
   dropDoor:ease(t,align-.21,align+.066)-ease(t,clear-.25,clear)
 });
 return {robot,rear,fromX,toX,walk,start,arrive,close,across,align,release,clear,back,end,
   transit,fixture,at}
}
