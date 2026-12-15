import {center,mx} from './shop.mjs';
import {machineSize} from './sizes.mjs';
import {stockPath,barStand} from './drive.mjs';
import {cartCrew} from './materials.mjs';
import {ease,interpolate,walkProgress} from './transfer.mjs';

// Only one material truck, hence at most one cart being moved. A
// support worker on this transfer is unavailable for magazine loading.
export function barAttendant(p,scene){
 scene.sim.push(t=>{
   const s=p.shop,h=s.line.haul;
   if(h?.source!=='round'||!h.picked)return;
   const i=p.bays.findIndex(m=>m.id===h.id),m=p.bays[i],crew=cartCrew(s,m);
   if(!crew||crew==='powered')return;
   const path=stockPath(p,h),pose=path.at(h.time),stage=scene.barStages.get(m.id);
   const worker=stage.loader,o=worker.root;
   o.visible=true;
   const z=center(p,i),x=stage.x,{w,d}=machineSize(m);
   const homeX=mx+w/2-.46,homeZ=d/2+.902;
   const gripX=1.928+.436;
   const distance=Math.hypot(homeX-barStand.x-gripX,homeZ-barStand.z);
   const travel=distance/1.12+.26;
   const approach=walkProgress((h.time-path.pick)*60,0,travel);
   const leave=1-walkProgress((path.duration-h.time)*60,0,travel);
   const toHandle=approach-leave;
   const heading=Math.PI/2;
   const step=pose.cartMove==null?0:Math.sin(pose.cartMove*Math.PI);
   const walk=(distance*(approach+leave)+barStand.x-x)/1.23;
   const stride=Math.max(Math.min(1,Math.sin(Math.PI*toHandle)*1.85),step*.82);
   const reach=ease(toHandle,.76,1);
   const push=side=>reach>0?[side*.177,.918+.058*reach,-.091-.345*reach]:undefined;
   o.position.set(interpolate(homeX,x+gripX,toHandle),0,z+interpolate(homeZ,barStand.z,toHandle));
   o.rotation.y=heading*(ease(approach,0,.26)-2*ease(leave,0,.36)+ease(leave,.71,1));
   worker.pose({time:t,bend:.238*reach,turn:.18,look:.24,left:push(-1),right:push(1),
     walk,stride,stepX:0,stepZ:-1,barGrip:reach?{radius:.0225,closed:reach}:null})
 })
}
