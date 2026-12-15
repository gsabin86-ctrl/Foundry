import {Vector3} from 'three';
import {features,top} from './probing.mjs';
import {carriageX} from './rail.mjs';
import {transferArm} from './swiss-arm.js';
import {ease,interpolate} from './transfer.mjs';

// Transfer from the extended forks to the locating nest. The door opens
// and the head retracts before entry. Run the exact reverse for unload.
export function millMotion(v,elapsed,o){
 const {duration,handle}=v;
 const t=Math.min(elapsed,duration+2*handle-elapsed)*2.45/handle;
 const rise=(a,b)=>ease(t,a,b);
 const slide=.286*rise(.19,.665);
 const lift=.076*(rise(1.015,1.18)-rise(1.55,1.705));
 o.locate(slide*(1-rise(1.198,1.65)),rise(1.17,1.49));
 o.payload.position.set(0,lift,slide*(1-rise(1.18,1.55)));
 return {
   process:Math.max(0,Math.min(duration,elapsed-handle)),
   taking:elapsed<handle,returning:elapsed>handle+duration,
   open:rise(0,.33)-rise(2.12,2.45),
   align:rise(.275,.564)-rise(2.08,2.365),
   inward:rise(.324,.74)-rise(1.925,2.199),
   down:rise(.74,.906)-rise(1.85,1.925),
   grip:rise(.906,1.015)-rise(1.705,1.85)
 }
}

// One arm travels the automatic stations on this lane. Its carriage is
// independent of the mill tender, which can already be loading new work.
export function millHandling({rail,z,m},state,add,wall){
 const {x,base}=features(m),center=(top+base)/2;
 const arm=transferArm(rail.home,rail.end,z,add,x),tcp=new Vector3();
 wall((rail.home+rail.end)/2,z+1.72,rail.end-rail.home+.76,.62,2.14,m.id);
 return {arm,pose(task,preview){
   const at=preview==null?carriageX(rail,state):rail.position(preview);
   arm.move(at);
   if(!task){arm.pose(null);return}
   const {object,motion:{align,inward,down,grip}}=task;
   // Track the visible workpiece through both strokes. Align laterally
   // outside the door so even the open jaws clear the side columns.
   object.payload.localToWorld(tcp.set(0,center,0));
   tcp.x=interpolate(at,tcp.x,align);
   tcp.z=interpolate(z+.83,tcp.z,inward);
   tcp.y=interpolate(1.30,tcp.y,down);
   arm.pose(tcp,grip)
 }}
}
