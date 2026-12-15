import {climateReady} from './climate.mjs';
import {finishStage} from './finish-line.js';
import {cycleSecond,beltTime,sites,ease,depositTime} from './transfer.mjs';
import {machineSize} from './sizes.mjs';
import {hasOperator,onShift} from './materials.mjs';
import {finalProgram,gateZ,holdZ} from './quality.js';
import {roundStock} from './drive.mjs';
import {inspectionMachine,workpiece} from './inspection.js';
import {features,inspectionProgram,seat} from './probing.mjs';
export {workpiece} from './inspection.js';
import {center,mx,out,stageX} from './shop.mjs';
import {loosePath,vendor} from './pack-layout.mjs';
import {beltSpeed,laneState,registerLane} from './conveyor.mjs';
import {steps,active,isQC} from './ops.mjs';
const steel=0x697f92,ink=0x1e3247,red=0xd82c40;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const lerp=(a,b,t)=>a+(b-a)*t;
export {yardWidth as outer} from './handling.mjs';
export {waste} from './yard.js';
export {vendor,stageX};
function rejectBox(b,x,z){
 b.at(x,z);b.soft(0,.422,-1.032,.926,.825,.713,red);
 b.box(0,.859,-1.032,.891,.075,.713,ink);
 for(let k=0;k<6;k++)b.tube(0,.879,-.737-k*.115,.059,.643,steel,'x');
 for(const d of [-1,1])b.box(.364*d,.907,-1.032,.071,.051,.717,red);
 b.sign('HOLD',0,.666,-1.391,.619,.141,'white','#9b2739',Math.PI);
 b.sign('HOLD',0,.902,-1.329,.454,.105,'white','#9b2739',0,true)
}
export function routeLine(p,m,i,b,scene,moving,add,wall,flag){
 const z=center(p,i),n=m.route.length;
 const mill=!roundStock(m),offset=mill?cycleSecond(m,beltTime):0;
 const first=m.route.findIndex(isQC),start=mx+(mill?sites(m).belt[0]:machineSize(m).w/2+.305);
 const times=[];let cursor=0,prev=start;
 m.route.forEach((k,j)=>{
  const x=stageX(j,n,m),program=isQC(k)?inspectionProgram(m,k):null;
  const finish=program?null:finishStage(p.shop,m,j,x,z,b,add,wall,flag);
  const hold=program?program.duration:finish.length;
  const update=program?inspectionMachine(x,z,k,(j+1)+'  '+steps[k].abbr,add):null;
  cursor+=(x-prev)/beltSpeed;
  times.push({x,begin:cursor,stop:cursor+hold,program,update,finish});
  cursor+=hold;prev=x;
  wall(x,z,program?1.15:1.083,program?1.34:1.147,program?2.39:2.27,m.id);
  if(j===first){rejectBox(b,x,z);wall(x,z-1.032,.967,.749,.94,m.id)}
 });
 const piece=workpiece(m),holdPiece=workpiece(m);
 piece.visible=holdPiece.visible=false;
 add(holdPiece);
 if(first>=0)holdPiece.position.set(times[first].x,seat,z-1.032);
 const final=m.outside?null:finalProgram(m),dwell=final?.duration??0;
 const path=loosePath(p,m,gateZ,holdZ);
 const travel=(out-prev)/beltSpeed+cursor;
 const atGate=travel+(z-path[0][1])/beltSpeed;
 const length=path.reduce((sum,[x,y],i)=>i?sum+Math.hypot(x-path[i-1][0],y-path[i-1][1]):0,0);
 const period=atGate+dwell+length/beltSpeed;
 // Only the part travels down the last spur into the narrow blue tote.
 // The locating fixture stays at the roller stop during that transfer.
 const [cartX,cartZ]=path.at(-1),[stopX,stopZ]=path.at(-2);
 const handoff=m.assembly&&!m.outside?Infinity:period-Math.hypot(cartX-stopX,cartZ-stopZ)/beltSpeed;
 const drop=seat+features(m).base-.953;
 const lead=.355,total=Math.max(mill?m.cycle:0,offset+cursor+1.03);
 const state=laneState(scene,m,offset,period);
 const end=held=>!held?period:first>=0?times[first].stop+.78:atGate+dwell;

 // Reserve the QC stop until the side transfer has returned, even when
 // the pallet itself is several metres off the belt at a measuring table.
 function position(t,held){
   if(held&&first>=0&&t>=times[first].stop){
     const f=clamp((t-times[first].stop)/.78);
     return [times[first].x,z-1.032*f*f*(3-2*f)]
   }
   if(t<0)return [start,z+sites(m).belt[2]*(1-ease(t+beltTime,33.22,beltTime))];
   for(const v of times){
     if(t<v.begin)return [v.x-(v.begin-t)*beltSpeed,z];
     if(t<v.stop)return [v.x,z]
   }
   if(t<travel)return [out-(travel-t)*beltSpeed,z];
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

 // Stable mesh ownership until delivery. Reuse the carrier on a later
 // trip and share the job geometry. Previews borrow a separate fixture.
 const pallets=[piece],assigned=new Map();
 add(piece);
 function duplicate(){
   const o=piece.clone();
   o.payload=o.children.at(-1);o.visible=false;add(o);
   return o
 }
 function carrier(n){
   if(!assigned.has(n)){
     let o=pallets.find(o=>o.serial==null);
     if(!o){o=duplicate();pallets.push(o)}
     o.serial=n;assigned.set(n,o)
   }
   return assigned.get(n)
 }
 let demo;
 const sample=scene.samples[m.id]={
   pallets,time:0,probe:null,times,total,offset,
   inspection(j){
     const objects=[demo??=duplicate()];
     for(const [i,step] of times.entries())if(j===-3||i===j)objects.push(...(step.finish?step.finish.objects:[step.update.bridge]));
     return objects
   },
   duration(j){if(j===-4)return dwell;if(j===-3)return total;const v=times[j];return v.stop-v.begin+lead+Math.min(v.begin,lead)},
   preview(j,phase){
     if(j===-4)this.time=atGate+clamp(phase)*dwell;
     else this.time=j===-3?phase*total-offset:Math.max(0,times[j].begin-lead)+clamp(phase)*this.duration(j);
     for(const o of pallets)o.visible=false;
     render([{n:0,t:this.time,h:false}],true)
   }
 };

 function render(items,preview=false){
   const live=preview||scene.layers.flow,enabled=active(p.shop,m);
   const now=preview?sample.time+offset:m.seconds;
   sample.probe=null;
   if(mill)sample.tending=scene.engines.get(m.id).run(now,enabled||preview,preview||hasOperator(p.shop,m),preview);
   for(const v of times)v.current=null;
   for(const item of items){
     const {n,t,h}=item,o=preview?(demo??=duplicate()):carrier(n);
     const [x,y]=position(t,h);
     o.visible=live;o.payload.visible=!mill||t>=depositTime-beltTime-1e-8;
     o.position.set(x,seat,y);
     const u=t>handoff?ease(t,handoff,period):0;
     o.payload.position.set((cartX-stopX)*u,.062*Math.sin(u*Math.PI)-drop*u*u,(cartZ-stopZ)*u);
     if(h&&first>=0&&t>=times[first].stop)continue;
     if(!live&&!final)continue;
     for(const v of times)if(live&&t>=v.begin&&t<v.stop)v.current={o,elapsed:t-v.begin};
     if(final&&t>=atGate&&t<atGate+dwell&&(!preview||scene.study?.j===-4)){
       const pose=final.at(t-atGate,h&&first<0);
       o.position.x+=pose.dx;
       if(!preview&&scene.gateQC)scene.gateQC.owner=item;
       sample.probe=pose;
       scene.gateQC?.pose(final.kind,live?pose:null)
     }
   }
   // Each station has one controller, even with many pallets on the line.
   for(const v of times){
     const a=v.current;
     if(v.program){
       const probe=a?v.program.at(a.elapsed):null;
       if(probe)sample.probe=probe;
       v.update(v.program.kind,probe)
     }else{
       const r=v.finish.update(a?a.elapsed/(v.stop-v.begin):null,preview,a?.o);
       if(a)sample.probe=r
     }
   }
 }
 function draw(){
   if(demo)demo.visible=false;
   const items=state.items;
   const landing=mill&&m.seconds<offset&&state.sent===m.done&&
     !items.some(a=>a.t<.43);
   for(const [n,o] of assigned)if(!items.some(a=>a.n===n)&&!(landing&&n===m.done+1)){
     o.visible=false;o.serial=null;assigned.delete(n)
   }
   const waiting=landing&&{n:m.done+1,t:m.seconds-offset,h:false};
   render(waiting?[...items,waiting]:items);
   if(waiting&&!active(p.shop,m))carrier(waiting.n).visible=false;
   holdPiece.visible=scene.layers.flow&&first>=0&&m.held>items.filter(a=>a.h).length;
 }
 registerLane(scene,{m,state,out,offset,dwell,position,end,render:draw,inspect:first>=0||!!final,
   gate:final?atGate:Infinity},()=>onShift(p.shop)&&climateReady(p.shop))
}
