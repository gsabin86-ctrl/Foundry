import {center,catalog,mx} from './shop.mjs';
import {stockPath,barStand} from './drive.mjs';
import {cartCrew} from './materials.mjs';
import {ease,interpolate} from './transfer.mjs';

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
   const z=center(p,i),x=stage.x;
   const toHandle=ease(h.time,path.pick,path.pick+.31)*(1-ease(h.time,path.duration-.29,path.duration));
   const heading=Math.PI/2;
   const step=pose.cartMove==null?0:Math.sin(pose.cartMove*Math.PI);
   const walk=1.91*(1-toHandle)+(barStand.x-x)/1.252;
   const stride=Math.max(Math.sin(Math.PI*toHandle),step*.82);
   const reach=ease(toHandle,.76,1);
   const push=side=>reach>0?[side*.177,.918+.058*reach,-.091-.345*reach]:undefined;
   o.position.set(interpolate(mx+catalog[m.kind].w/2-.46,x+1.928+.436,toHandle),0,
     z+interpolate(catalog[m.kind].d/2+.902,barStand.z,toHandle));
   o.rotation.y=heading*ease(toHandle,0,.26);
   worker.pose({time:t,bend:.238*reach,turn:.18,look:.24,left:push(-1),right:push(1),
     walk,stride,stepX:0,stepZ:-1,barGrip:reach?{radius:.0225,closed:reach}:null})
 })
}
