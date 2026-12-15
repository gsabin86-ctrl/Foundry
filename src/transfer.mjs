import {machineSize} from './sizes.mjs';
import {millScale,rapidLimit,slideProfile} from './mill-rates.mjs';
// A single reversible clock owns the part. Local X runs along the cell,
// +Z faces the aisle. All targets are the centre of the 360 × 248 × 80 billet.
export const pickTime=1.23,loadTime=40,seatTime=32.05,depositTime=32.1,releaseTime=32.48,beltTime=34.05;
// The 40 s reference path has a closed-door interval from 13.2 to
// 22.71. Only this interval grows with the part program. Keep the
// operator's walking, the robot, the clamps and the doors in real seconds.
const cutStart=13.2,cutEnd=22.71;
export const millUnloadSeconds=loadTime-cutEnd;
export const handlingSeconds=loadTime-(cutEnd-cutStart);
export function millTime(m,seconds=m.seconds){
 const extra=Math.max(0,m.cycle-loadTime);
 if(seconds<=cutStart)return seconds;
 if(seconds>=cutEnd+extra)return seconds-extra;
 return cutStart+(seconds-cutStart)*(cutEnd-cutStart)/(cutEnd-cutStart+extra)
}
// Inverse for the chapter strip, the live outbound conveyor and previews.
export function cycleSecond(m,t){
 const extra=Math.max(0,m.cycle-loadTime);
 if(t<=cutStart)return t;
 if(t>=cutEnd)return t+extra;
 return t+(t-cutStart)*extra/(cutEnd-cutStart)
}
export const inCycle=m=>Number(m.stock.local>0&&millTime(m)>=pickTime);
export const ease=(t,a,b)=>{
 const v=Math.min(1,Math.max(0,(t-a)/(b-a)));
 return v*v*(3-2*v)
};
export const interpolate=(a,b,u)=>a+(b-a)*u;
export const source=[-3.69,1.105,.394];
export const tableDatum=.024;
export function sites(m){
 const five=(m.kind??m)==='five';
 return {vise:[-.133,five?1.23:1.112,five?.79:.693],belt:[machineSize(m).w/2+.36,1.226,.55]}
}
// Short acceleration and deceleration, with a steady pace down the aisle.
export function walkProgress(t,a,b){
 const u=Math.min(1,Math.max(0,(t-a)/(b-a))),r=.17;
 if(u<r)return u*u/(2*r*(1-r));
 if(u>1-r)return 1-(1-u)**2/(2*r*(1-r));
 return (u-r*.5)/(1-r)
}
function path(m){
 const {vise:v,belt:b}=sites(m),s=source,{w,d}=machineSize(m);
 // A manual carry pivots the part. The rail keeps the billet square,
 // leaving room for the robot's elbow between carriage and guard.
 const high=1.396,aisle=Math.max(1.72,d/2+(m.auto===false?.574:.515));
 const park=[Math.min(-1.97,-w/2-.3),high,aisle];
 const clear=p=>[p[0],high,p[2]],carry=p=>[p[0],high,aisle];
 return [
   [0,clear(s),'Approach blank'],[.85,s,'Grip blank'],[1.27,s,'Lift blank'],
   [2.05,clear(s),'Clear magazine'],[3.33,carry(s),'Carry to mill'],
   [6.72,carry(v),'Enter open mill'],[7.97,clear(v),'Seat in vise'],[8.83,v,'Clamp vise'],
   [9.57,v,'Clear vise'],[10.18,clear(v),'Withdraw'],[11.28,carry(v),'Close doors'],
   [cutStart,park,'Machine part'],[22.94,park,'Open doors'],[24.15,carry(v),'Reach for part'],
   [25.12,clear(v),'Lower to part'],[25.84,v,'Grip finished part'],[26.24,v,'Release vise'],
   [26.6,v,'Lift from vise'],[27.23,clear(v),'Clear mill'],[28.24,carry(v),'Carry to conveyor'],
   [30.24,carry(b),'Position on pallet'],[31.37,clear(b),'Set down part'],[seatTime,b,'Release part'],
   [releaseTime,b,'Clear conveyor'],[33.12,clear(b),'Dispatch pallet'],[34.14,carry(b),'Return to stock'],
   [38.77,carry(s),'Reach over tray'],[loadTime,clear(s),'Approach blank']
 ]
}
const paths=new Map();
export function tendAt(m,t){
 const id=machineSize(m).id+(m.auto===false?'-hand':'');
 if(!paths.has(id)){
   const mm=(sites(m).vise[2]-tableDatum)/millScale;
   paths.set(id,{p:path(m),slide:slideProfile(mm,rapidLimit(m))})
 }
 const {p,slide}=paths.get(id),e=(a,b)=>ease(t,a,b);
 let i=0;
 while(i<p.length-2&&p[i+1][0]<=t)i++;
 const [when,from,stage]=p[i],[end,to]=p[i+1];
 const travel=Math.abs(from[0]-to[0])>.84||Math.abs(from[2]-to[2])>.84;
 const u=travel?walkProgress(t,when,end):e(when,end);
 const tcp=from.map((x,j)=>interpolate(x,to[j],u));
 const first=e(.88,pickTime)-e(9.17,9.52),last=e(25.88,26.21)-e(depositTime,32.44);
 const door=e(4.82,6.58)-e(11.34,12.67)+e(22.95,24.13)-e(28.3,29.95);
 // Run the Y slide at machine speed between the load and cut stations.
 // Extra time stays parked at the handoff, outside the actual traverse.
 const table=slide.at(t-4.67)-slide.at(t-13.14+slide.time)
   +slide.at(t-22.79)-slide.at(t-30.09+slide.time);
 const clamped=e(8.84,9.14)-e(26.25,26.58);
 const cut=Math.min(1,Math.max(0,(t-cutStart)/(cutEnd-cutStart)));
 return {t,tcp,stage,door,table,clamped,cut,gap:.219-.039*(first+last),
   held:(t>=pickTime&&t<9.17)||(t>=26.21&&t<depositTime),
   stock:t<pickTime||t>=35.2,loaded:t>=9.17&&t<26.21,finished:t>=cutEnd,
   milling:t>=cutStart&&t<cutEnd,deposit:t>=depositTime}
}
