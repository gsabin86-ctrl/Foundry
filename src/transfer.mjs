import {machineSize} from './sizes.mjs';
import {millScale,rapidLimit,slideProfile} from './mill-rates.mjs';
// A single reversible clock owns the part. Local X runs along the cell,
// +Z faces the aisle. All targets are the centre of the 180 × 124 × 40 billet.
export const pickTime=1.23,loadTime=40,seatTime=32.05,depositTime=32.1,releaseTime=32.48,beltTime=34.05;
// The 40 s reference path has a closed-door interval from 13.2 to
// 22.71. Only this interval grows with the part program. Keep the
// operator's walking, the robot, the clamps and the doors in real seconds.
export const cutStart=13.2,cutEnd=22.71;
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
// Fill each skid rear to front and lift the last occupied position.
// The remaining count identifies the next blank even on a partial
// delivery or after saving the shop halfway through a pickup.
export const palletLayout={cart:1,shuttle:.094,robot:.468,front:.334,pitch:.136};
export function blankPocket(k){
 const seat=k%12;
 return [[1,-1,0][seat%3]*.252,palletLayout.front-(3-Math.floor(seat/3))*palletLayout.pitch]
}
export const source=[-3.69,1.105,palletLayout.robot+palletLayout.front];
// A staffed mill draws from the cart alongside the left door jamb.
// The robot still reaches all the way to the pallet shuttle.
export const blankSource=m=>m.auto===false?[-machineSize(m).w/2-.56,m.kind==='jet'?1.091:1.105,1.30]:source;
export const tableDatum=.024;
export function sites(m){
 if((m.kind??m)==='jet')return {vise:[-.25,.956,.68],belt:[machineSize(m).w/2+.36,1.232,.55]};
 const five=(m.kind??m)==='five';
 return {vise:[-.133,five?1.171:1.053,five?.79:.693],belt:[machineSize(m).w/2+.36,1.246,.55]}
}
// Short acceleration and deceleration, with a steady pace down the aisle.
export function walkProgress(t,a,b){
 const u=Math.min(1,Math.max(0,(t-a)/(b-a))),r=.17;
 if(u<r)return u*u/(2*r*(1-r));
 if(u>1-r)return 1-(1-u)**2/(2*r*(1-r));
 return (u-r*.5)/(1-r)
}
function path(m){
 const {vise:v,belt:b}=sites(m),s=blankSource(m),{w,d}=machineSize(m);
 // A manual carry pivots the part. The rail keeps the billet square,
 // leaving room for the robot's elbow between carriage and guard.
 const high=1.396,aisle=Math.max(1.72,d/2+(m.auto===false?.574:.515));
 const park=[Math.min(-1.97,-w/2-.3),high,aisle];
 const clear=p=>[p[0],high,p[2]],carry=p=>[p[0],high,aisle];
 const stops=[
   [0,clear(s),'Approach blank'],[.85,s,'Grip blank'],[1.27,s,'Lift blank'],
   [2.05,clear(s),'Clear magazine'],[m.auto===false?4.8-Math.max(0,w-2.62)*.23:3.33,carry(s),'Carry to mill'],
   [6.72,carry(v),'Enter open mill'],[7.97,clear(v),'Seat in vise'],[8.83,v,'Clamp vise'],
   [9.57,v,'Clear vise'],[10.18,clear(v),'Withdraw'],[11.28,carry(v),'Close doors'],
   [cutStart,park,'Machine part'],[22.94,park,'Open doors'],[24.15,carry(v),'Reach for part'],
   [25.12,clear(v),'Lower to part'],[25.84,v,'Grip finished part'],[26.24,v,'Release vise'],
   [26.6,v,'Lift from vise'],[27.23,clear(v),'Clear mill'],[28.24,carry(v),'Carry to outfeed'],
   [30.24,carry(b),'Position at outfeed'],[31.37,clear(b),'Set down part'],[seatTime,b,'Release part'],
   [releaseTime,b,'Clear part'],[33.12,clear(b),'Clear outfeed'],[34.14,carry(b),'Return to stock'],
   [m.auto===false?37.65:38.77,carry(s),'Reach over tray'],[loadTime,clear(s),'Approach blank']
 ];
 if(m.kind==='jet'){
   const stages={2.05:'Clear plate cart',4.8:'Carry to table',6.72:'Position plate',7.97:'Set on slats',8.83:'Clamp plate',9.57:'Clear table',11.28:'Start pump',13.2:'Cut profile',22.94:'Stop pump',26.24:'Release plate',26.6:'Lift from slats',27.23:'Clear table'};
   for(const step of stops)step[2]=stages[step[0]]||(step[2]==='Carry to mill'?'Carry to table':step[2])
 }
 return stops
}
const paths=new Map();
export function tendAt(m,t,slot=null,through=false,count=m.stock?.local??12){
 const id=machineSize(m).id+(m.auto===false?'-hand':'');
 if(!paths.has(id)){
   const mm=(sites(m).vise[2]-tableDatum)/millScale;
   paths.set(id,{p:path(m),slide:m.kind==='jet'?{time:0,at:()=>0}:slideProfile(mm,rapidLimit(m))})
 }
 const {p,slide}=paths.get(id),e=(a,b)=>ease(t,a,b);
 let i=0;
 while(i<p.length-2&&p[i+1][0]<=t)i++;
 const [when,from,stage]=p[i],[end,to]=p[i+1];
 const travel=Math.abs(from[0]-to[0])>.84||Math.abs(from[2]-to[2])>.84;
 const u=travel?walkProgress(t,when,end):e(when,end);
 const tcp=from.map((x,j)=>interpolate(x,to[j],u));
 // Approach over the pocket, lift straight up, then withdraw across
 // the other blanks. The return still ends at the same neutral pose.
 if(count>0&&t<2.7){
   const [dx,dz]=blankPocket(count-1);
   const reach=e(.02,.62)-e(1.64,2.7);
   const center=m.auto===false?palletLayout.cart:palletLayout.robot;
   tcp[0]+=dx*reach;
   tcp[2]+=(center+dz-blankSource(m)[2])*reach
 }
 const first=e(.88,pickTime)-e(9.17,9.52),last=e(25.88,26.21)-e(depositTime,32.44);
 const door=e(4.82,6.58)-e(11.34,12.67)+e(22.95,24.13)-e(28.3,29.95);
 // Run the Y slide at machine speed between the load and cut stations.
 // Extra time stays parked at the handoff, outside the actual traverse.
 const table=slide.at(t-3.66)-slide.at(t-13.14+slide.time)
   +slide.at(t-22.79)-slide.at(t-30.09+slide.time);
 const clamped=e(8.84,9.14)-e(26.25,26.58);
 const cut=Math.min(1,Math.max(0,(t-cutStart)/(cutEnd-cutStart)));
 const a={t,tcp,stage,door,table,clamped,cut,gap:.1095-.0195*(first+last),
   held:(t>=pickTime&&t<9.17)||(t>=26.21&&t<depositTime),
   stock:t<pickTime||t>=35.2,loaded:t>=9.17&&t<26.21,finished:t>=cutEnd,
   milling:t>=cutStart&&t<cutEnd,deposit:t>=depositTime};
 // Walk round the right jamb without setting down and re-gripping a
 // part bound for an open station. End exactly at the carry pose.
 if(through&&t>=30.24&&t<=depositTime){
   const u=walkProgress(t,30.24,depositTime);
   a.tcp=[from[0],interpolate(1.396,1.185,u),interpolate(p[4][1][2],.716,u)];
   a.stage='Carry to first station'
 }
 if(slot&&t>28.24&&t<38.77){
   // Lift clear of the vise before moving the rail. Approach a slot
   // vertically and leave it vertically, then rejoin the empty return.
   const [x,y,z,yaw]=slot,aisle=p[4][1][2],high=p[4][1][1];
   const {vise,belt}=sites(m),via=belt[0]+1.27;
   const outbound=walkProgress(t,28.24,30.96),back=walkProgress(t,beltTime,38.77);
   const clear=e(33.12,beltTime),lower=e(30.96,seatTime)-e(releaseTime,33.12);
   a.tcp=[interpolate(interpolate(interpolate(vise[0],x,outbound),via,clear),source[0],back),
     interpolate(high,y,lower),interpolate(aisle,z,outbound-clear)];
   a.yaw=yaw*(e(28.24,30.96)-clear);
   a.cartReach=e(28.24,30.96)-e(beltTime,35.7);
   // A jaw occupies 18 mm of the 20 mm lane between adjacent parts.
   // Crack it open on contact, spreading fully only above the deck.
   if(t>=depositTime)a.gap=.09+.0015*e(depositTime,releaseTime)+.018*e(32.66,33.12);
   if(t>=depositTime&&t<beltTime)a.placed=slot;
   a.stage=t<30.96?'Carry to cart':t<seatTime?'Lower to cart':t<releaseTime?'Release part':t<beltTime?'Clear cart':'Return to stock'
 }
 return a
}
