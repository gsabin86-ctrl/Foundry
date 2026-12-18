import {ft} from './floor.mjs';
import {doorZ,home,pathFor,sackPath,pickupRate,forkLength} from './handling.mjs';
import {stockPath} from './drive.mjs';
import {schedule} from './freight.mjs';

// One truck serves all four queues. Its position belongs to the trip,
// even if the shift ends or the driver is reassigned partway through.
export const cab={x:-.165,y:1.066,z:.016,climbSeconds:.85};
const lowered=-.02; // lower face of the 55 mm tines just above the slab
export function parkedLift(p){
 return {x:home,z:doorZ(p),a:0,l:lowered,tilt:0,dirt:0,parked:true,label:'Parked · FL-01'}
}
// Walk shares FL-01's pose. Measure clearance in truck coordinates so
// the empty parking space opens up as soon as the truck leaves it.
export function liftClear(pose,x,z){
 if(!pose)return true;
 const dx=x-pose.x,dz=z-pose.z,c=Math.cos(pose.a),s=Math.sin(pose.a);
 const along=dx*c+dz*s,across=Math.abs(dz*c-dx*s);
 return along< -1.50||along>(pose.tip??forkLength)+.254||across>(along<.93?.86:.61)
}
export function liftPose(p){
 const {run,freight:{rig,move},line:{haul}}=p.shop;
 const job=run||move||haul||rig;
 if(!job||!job.time)return parkedLift(p);
 const path=run?pathFor(p,run):move?sackPath(p,move):haul?stockPath(p,haul):schedule(rig);
 const pose=path.at(job.time);
 if(rig){
   // Flatbed choreography is relative to the yard gate, in seconds.
   pose.x-=p.width*ft/2;pose.z+=doorZ(p)
 }
 const seconds=Math.min(job.time,path.duration-job.time)/(rig?1:pickupRate);
 if(seconds<.45){
   const t=Math.max(0,seconds/.45);
   pose.l=lowered+(pose.l-lowered)*t*t*(3-2*t)
 }
 return pose
}
