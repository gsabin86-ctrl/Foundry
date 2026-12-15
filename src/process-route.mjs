// Physical route clocks shared by the simulation, live view and previews.
import {pieceRoute} from './outfeed.mjs';
import {carryStroke} from './carry.mjs';
import {handStroke} from './cell-pass.mjs';
import {cartPickupX,cellRollers} from './cart-floor.mjs';
import {railPlan} from './rail.mjs';
import {swissRobot,millRail} from './handling.mjs';
import {exchangeSeconds,shelfOffset,rollerOffset} from './outfeed.mjs';
import {features,inspectionProgram,seat} from './probing.mjs';
import {ease,interpolate,walkProgress,cycleSecond,beltTime,sites} from './transfer.mjs';
import {machineSize} from './sizes.mjs';
import {center,mx,out,stageX} from './shop.mjs';
import {positions,quarantine,gateZ,holdZ} from './floor.mjs';
import {loosePath} from './pack-layout.mjs';
import {roundStock} from './drive.mjs';
import {checkSeconds} from './shipping.mjs';

export const beltSpeed=1.72;
export const finishSeconds=staffed=>staffed?8.2:4.2;
const lerp=interpolate,clamp=x=>Math.max(0,Math.min(1,x));
export {positions,quarantine,gateZ,holdZ};

// Final checks share a single, reversible transfer. Inspection dwell starts
// only after the pallet reaches its locating stop on the side table.
export function finalProgram(m,staffed=false){
 const kind=m.inspection,dx=positions[kind],shape=features(m);
 const program=kind==='cmm'?inspectionProgram(m,'cmm'):null;
 const travel=.37-dx*.59;
 // Only measurement time varies. The transfer and the inspector's walk
 // stay at the same speed for a staffed cycle as for the legacy preview.
 const dwell=staffed?checkSeconds[kind]-2*travel:program?.duration??(kind==='optical'?2.84:4.21);
 const duration=travel*2+dwell;
 const distance=kind==='direct'?0:positions.direct-dx-.34;
 const walkSeconds=distance/1.16+.26;
 return {kind,duration,at(t,reject=false){
   const off=t-travel,u=Math.min(1,Math.max(0,off/dwell));
   const checking=off>=0&&off<dwell;
   const slide=ease(t,0,travel)-ease(t,travel+dwell,duration);
   // Walk at a separate cadence from the pallet. The inspector is in
   // place before the first check and stays there until it finishes.
   const reach=walkProgress(t,.18,.18+walkSeconds);
   const back=walkProgress(t,travel+dwell,travel+dwell+walkSeconds);
   const step=reach-back;
   const walk=distance*(reach+back);
   const heading=distance?Math.PI*.5*(ease(reach,0,.18)-ease(reach,.74,1)-
     ease(back,0,.18)+ease(back,.74,1)):0;
   const base=program&&checking?program.at(staffed?u*program.duration:off):null;
   const capture=kind==='optical'&&u>.075&&u<.928;
   const contact=kind==='direct'&&u>.496&&u<.568;
   const stage=checking?(kind==='direct'?'Measure width':'Check profile'):off<0?'Transfer to final QC':
     m.assembly?'Release to assembly':'Release to shipping';
   const toHold=reject&&off>=dwell;
   const destination=toHold?interpolate(quarantine,dx,slide):dx*slide;
   const caption=base?'Point '+base.point+' of '+base.total:checking?kind==='direct'?(shape.round?'Calipers · nose OD':'Calipers · width'):'Optical comparator':'Part transfer';
   const axes=base?base.axes:contact?{[shape.round?'OD':'Width']:shape.measure}:{};
   return {stage:toHold?'Quarantine':stage,contact:contact||capture,...base,axes,caption,dx:destination,slide,u,step,walk,heading,
     shape:checking?shape:null,capture,width:shape.measure*shape.scale,depth:shape.depth}
 }}
}


export function routePlan(p,m,i){
 const z=center(p,i),n=m.route.length;
 const mill=!roundStock(m),offset=mill?cycleSecond(m,beltTime):0;
 const qc=k=>k==='optical'||k==='cmm';
 const first=m.route.findIndex(qc),start=mx+(mill?sites(m).belt[0]:machineSize(m).w/2+.305);
 const batched=m.tray&&(m.tray.size>1||m.tray.loads.some(a=>a.size>1));
 const handling=swissRobot(m)||millRail(m);
 const single=pieceRoute(m),carts=p.shop.transport==='cart';
 const carried=single||mill&&(n>0||!m.auto);
 const exchange=batched&&!m.auto&&!single?exchangeSeconds:0;
 let cursor=exchange,prev=start+(exchange?rollerOffset:0);
 const times=m.route.map((k,j)=>{
   const x=stageX(j,n,m),program=qc(k)?inspectionProgram(m,k):null;
   const pass=carried?carryStroke(m,cursor,prev,x,handling):
     p.shop.transport&&!handling&&!m.auto?handStroke(m,cursor,prev,x):null;
   const begin=pass?pass.end:cursor+(x-prev)/beltSpeed;
   const staffed=m.finishing?.[j]?.staffed;
   const duration=program?program.duration:finishSeconds(staffed);
   cursor=begin+duration;
   prev=x;
   return {x,begin,stop:cursor,program,duration,pass}
 });
 const staffedQC=!!p.shop.personnel?.flex&&!m.outside;
 const final=m.outside?null:finalProgram(m,staffedQC),dwell=final?.duration??0;
 const path=loosePath(p,m,gateZ,holdZ);
 // The loose part makes one final handoff, to the good tray, cart
 // slot or belt. Only completed loads enter the department route.
 const exitX=single?prev+.30:mill&&carts?cartPickupX(m,p):Math.min(out-.23,prev+.33);
 const delivery=carried&&(single||n||carts)?carryStroke(m,cursor,prev,exitX,handling,mill&&carts):null;
 const reject=carried&&first>=0?carryStroke(m,times[first].stop,times[first].x,times[first].x,handling):null;
 const exit=delivery?.end??cursor+.43;
 const release=delivery?exit:cursor,releaseX=delivery?exitX:prev;
 const travel=(out-releaseX)/beltSpeed+release;
 const atGate=travel+(z-path[0][1])/beltSpeed;
 const length=path.reduce((sum,[x,y],i)=>i?sum+Math.hypot(x-path[i-1][0],y-path[i-1][1]):0,0);
 const period=atGate+dwell+length/beltSpeed;
 // Only the part travels down the last spur into the narrow blue tote.
 // The locating fixture stays at the roller stop during that transfer.
 const [cartX,cartZ]=path.at(-1),[stopX,stopZ]=path.at(-2);
 const handoff=m.assembly&&!m.outside?Infinity:period-Math.hypot(cartX-stopX,cartZ-stopZ)/beltSpeed;
 const drop=seat+features(m).base-.953;
 const rail=handling?railPlan(start,times,first,mill,delivery,reject,exitX):null;
 const lead=.355,total=Math.max(mill?m.cycle:0,offset+release+1.03,offset+(rail?.returnAt||0));
 const end=held=>!held?period:first>=0?reject?.end??times[first].stop+.78:atGate+dwell;
 const stop=carts&&!delivery?cellRollers(p,m)[1]-.23:out;

 // Reserve the QC stop until the side transfer has returned, even when
 // the pallet itself is several metres off the belt at a measuring table.
 function position(t,held){
   if(held&&first>=0&&t>=times[first].stop){
     const f=clamp((t-times[first].stop)/.78);
     return [times[first].x,z-1.032*f*f*(3-2*f)]
   }
   if(t<0)return [start,z+sites(m).belt[2]*(1-ease(t+beltTime,33.22,beltTime))];
   if(t<exchange)return [start+rollerOffset*ease(t,.48,1.26),z+shelfOffset*(1-ease(t,1.07,1.85))];
   for(const v of times){
     if(t<v.begin)return [v.pass?v.pass.fixture(t):v.x-(v.begin-t)*beltSpeed,z];
     if(t<v.stop)return [v.x,z]
   }
   if(delivery&&t<release)return [delivery.fixture(t),z];
   if(t<travel)return [Math.min(stop,out-(travel-t)*beltSpeed),z];
   if(t<atGate)return [out,z-(t-travel)*beltSpeed];
   if(t>=handoff)return [stopX,stopZ];
   let d=Math.max(0,t-atGate-dwell)*beltSpeed;
   for(let j=1;j<path.length;j++){
     const [x,y]=path[j-1],[x1,y1]=path[j],span=Math.hypot(x1-x,y1-y);
     if(d<span)return [lerp(x,x1,d/span),lerp(y,y1,d/span)];
     d-=span
   }
   return path.at(-1)
 }


 // The exit shelf is downstream of every in-cell process. Only the
 // interdepartmental segment changes when the shop buys conveyors.
 const collectAt=carts?(delivery?exit:mill&&m.auto&&!n?0:Math.min(travel-.005,exit)):null;
 return {m,z,out,exchange,rail,first,single,delivery,reject,exitX,exit,collectAt,start,mill,offset,times,final,staffedQC,dwell,atGate,period,lead,total,position,end,
   gate:final?atGate:Infinity,inspect:first>=0||!!final,cartX,cartZ,stopX,stopZ,handoff,drop}
}
