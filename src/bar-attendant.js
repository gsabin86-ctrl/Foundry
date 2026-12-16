import {center} from './shop.mjs';
import {barHome} from './crew-path.mjs';
import {stockPath,barStation} from './drive.mjs';
import {barLoaders,cartCrew} from './materials.mjs';
import {handLoading} from './handling.mjs';
import {workerFor} from './shift-roster.mjs';
import {ease,interpolate,walkProgress} from './transfer.mjs';

// Dispatch decides which jobs are staffed. Keep each support worker
// with their current job when a cart starts or the loader order changes.
const supportJobs=new WeakMap();
export function supportWorker(p,task){
 const s=p.shop;
 if(!s.support)return;
 const jobs=barLoaders(p).filter(m=>handLoading(m)&&!workerFor(p,m.id)).map(m=>m.id);
 if(s.line.haul?.crew==='support')jobs.unshift('cart');
 const last=supportJobs.get(p)||[];
 const slots=Array.from({length:s.support},(_,i)=>jobs.includes(last[i])?last[i]:null);
 for(const key of jobs)if(!slots.includes(key)){
   const free=slots.indexOf(null);
   if(free<0)break;
   slots[free]=key
 }
 supportJobs.set(p,slots);
 const index=slots.indexOf(task);
 if(index>=0)return workerFor(p,'support:'+index)
}

// Only one material truck, hence at most one cart being moved. A
// support worker on this transfer is unavailable for magazine loading.
export function barAttendant(p,scene){
 scene.sim.push(t=>{
   const s=p.shop,h=s.line.haul;
   if(h?.source!=='round'||!h.picked)return;
   const i=p.bays.findIndex(m=>m.id===h.id),m=p.bays[i],crew=cartCrew(s,m);
   if(!crew||crew==='powered')return;
   const attendant=s.personnel?.flex?workerFor(p,'bar:'+m.id):
     crew==='support'?supportWorker(p,'cart'):workerFor(p,m.id);
   if(!attendant)return;
   const path=stockPath(p,h),pose=path.at(h.time),stage=scene.barStages.get(m.id);
   const worker=stage.loader,o=worker.root;
   worker.dress(attendant);
   o.visible=true;
   const z=center(p,i),x=stage.x,[homeX,homeZ]=barHome(p,m);
   const gripX=1.928+.436,stand=barStation(m);
   const distance=Math.hypot(homeX-stand.x-gripX,homeZ-stand.z);
   const travel=distance/1.12+.26;
   const approach=walkProgress((h.time-path.pick)*60,0,travel);
   const leave=1-walkProgress((path.duration-h.time)*60,0,travel);
   const toHandle=approach-leave;
   const heading=Math.PI/2;
   const step=pose.cartMove==null?0:Math.sin(pose.cartMove*Math.PI);
   const walk=(distance*(approach+leave)+stand.x-x)/1.23;
   const stride=Math.max(Math.min(1,Math.sin(Math.PI*toHandle)*1.85),step*.82);
   const reach=ease(toHandle,.76,1);
   const push=side=>reach>0?[side*.177,.918+.058*reach,-.091-.345*reach]:undefined;
   o.position.set(interpolate(homeX,x+gripX,toHandle),0,z+interpolate(homeZ,stand.z,toHandle));
   o.rotation.y=heading*(ease(approach,0,.26)-2*ease(leave,0,.36)+ease(leave,.71,1));
   worker.pose({time:t,bend:.238*reach,turn:.18,look:.24,left:push(-1),right:push(1),
     walk,stride,stepX:0,stepZ:-1,barGrip:reach?{radius:.0225,closed:reach}:null})
 })
}
