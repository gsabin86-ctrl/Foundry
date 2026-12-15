import {machineSize} from './sizes.mjs';
import {mx} from './floor.mjs';
import {millDock,roundStock} from './drive.mjs';
import {blankSource,ease,interpolate,walkProgress} from './transfer.mjs';
import {atWindow,windowX} from './tending.mjs';

// The operator goes from their post to the work, steps along the clear
// front of the stations and returns to the post. Keep all times in shop
// seconds so dispatch and the visible grip use one handoff clock.
function approach(m,x,window=false,cart=false){
 const spec=machineSize(m),{w,d}=spec,mill=!roundStock(m);
 const home=window?mx+windowX(spec):cart?mx+blankSource(m)[0]:mill?millDock.x:mx+w/2-.46;
 const aisle=d/2+.902,edge=mx+w/2+.39;
 const corner=Math.abs(edge-x)<.20?x:edge;
 const route=[[home,aisle],[corner,aisle],[corner,1.16],[x,1.16],[x,.794]];
 if(mill)route.unshift([home,window?d/2+.648:cart?blankSource(m)[2]+.416:.81]);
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
   // Face into the first corner on a short approach. Keeping the
   // signed zero avoids switching from +π to −π during the turn.
   return {...location(d),yaw:Math.atan2(a.x-b.x||(back?0:-0),a.z-b.z)}
 }
 return {length,seconds:length/1.25+.42,point,yaw:window?.7*Math.atan2(home-mx+.133,d/2+.448):0}
}

// Preserve the route's grip, fixture and release timestamps across
// saved shops. Leave out the extra walk to the stock tray on both
// ends of a trip made from the mill window during an independent cut.
export const walkFrom=(m,pass)=>pass.windowWalk&&atWindow(m)?pass.windowWalk:pass.cartWalk??pass.walk;
export const walkSaving=(m,pass)=>pass.windowWalk?pass.walk.seconds-walkFrom(m,pass).seconds:0;
export function handRemaining(m,pass,t){
 const skip=walkSaving(m,pass);
 return pass.end-t-skip*(t<=pass.start+1e-8?2:1)
}

export function carryStroke(m,start,fromX,toX,robot,rear=false){
 const distance=Math.abs(toX-fromX),walk=robot?null:approach(m,fromX);
 const windowWalk=walk&&!m.auto&&!roundStock(m)?approach(m,fromX,true):null;
 const cartWalk=windowWalk?approach(m,fromX,false,true):null;
 const arrive=start+(walk?.seconds||0);
 // At release the operator is already on the aisle by the outfeed.
 // Step in from there instead of walking back to stock empty first.
 const aisle=Math.max(1.72,machineSize(m).d/2+.574)+.416;
 const pickup=windowWalk&&!start?{z:aisle,start:arrive-(aisle-.794)/1.25-.42}:null;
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
 return {robot,rear,fromX,toX,walk,windowWalk,cartWalk,pickup,start,arrive,close,across,align,release,clear,back,end,
   transit,fixture,at}
}
