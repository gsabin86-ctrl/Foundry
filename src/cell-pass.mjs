import {machineSize} from './sizes.mjs';
import {mx} from './floor.mjs';
import {millDock,roundStock} from './drive.mjs';
import {ease,walkProgress,interpolate} from './transfer.mjs';

// A staffed cell without a process arm uses its tender to move a
// fixture along the short rollers. This entire stroke belongs to the
// cell. It is independent of the shop's cart or conveyor purchase.
export function handStroke(m,start,from,to){
 const mill=!roundStock(m),spec=machineSize(m);
 const home=mill?millDock.x:mx+spec.w/2-.46;
 const aisle=spec.d/2+.902;
 const line=.865,offset=mx+spec.w/2+.39;
 const points=[[home,aisle],[offset,aisle],[from,1.17],[from,line]];
 if(mill)points.unshift([home,.81]);
 const marks=[0];
 for(let j=1;j<points.length;j++){
   const [x,z]=points[j-1],[u,v]=points[j];
   marks[j]=marks[j-1]+Math.hypot(x-u,z-v)
 }
 const approach=marks.at(-1)/1.29+.33,grab=start+approach;
 const push=grab+.39,release=push+(to-from)/.94+.24,back=release+.38;
 const retreat=back+(to-from)/1.28+.21,end=retreat+approach;
 const fixture=t=>interpolate(from,to,walkProgress(t,push,release));
 function at(t){
   const touch=ease(t,grab,push)-ease(t,release,back);
   const returning=t>=back;
   const travel=t<grab?walkProgress(t,start,grab):1-walkProgress(t,retreat,end);
   const d=travel*marks.at(-1);
   let x=fixture(t),z=line,dx=1,dz=0;
   if(t>=back)x=interpolate(to,from,walkProgress(t,back,retreat));
   if(travel<1){
     const j=Math.max(1,marks.findIndex(v=>v>=d));
     const u=(d-marks[j-1])/(marks[j]-marks[j-1]||1);
     [x,z]=points[j-1];dx=points[j][0]-x;dz=points[j][1]-z;
     x+=u*dx;z+=u*dz
   }
   const walk=returning?marks.at(-1)*(2-travel)+(to-from)+(to-x)*(t<retreat?1:0)+(t>=retreat?to-from:0):
      d+(x-from)*Number(t>push);
   const stride=(ease(t,start,start+.18)-ease(t,grab-.18,grab))+
     (ease(t,push,push+.14)-ease(t,release-.14,release))+
     (ease(t,back,back+.19)-ease(t,end-.2,end));
   const yaw=touch?0:(returning?Math.atan2(dx,dz):Math.atan2(-dx,-dz))*stride;
   return {x,z,yaw,touch,stride,walk:walk/1.23}
 }
 return {start,end,at,fixture}
}

// Chosen once per simulation interval. A handoff cannot be performed
// by the operator while that same person attends another cycle.
const current=new WeakMap();
export const handCall=m=>current.get(m);
export function setHandCall(m,call){
 if(call)current.set(m,call);
 else current.delete(m)
}
