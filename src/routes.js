import {handCall} from './cell-pass.mjs';
import {workerFor} from './presence.mjs';
import {person} from './people.js';
import {workCart} from './work-cart.js';
import {cartDisplay} from './carts.mjs';
import {climateReady} from './climate.mjs';
import {finishStage} from './finish-line.js';
import {beltTime,ease,depositTime} from './transfer.mjs';
import {routePlan,quarantine} from './process-route.mjs';
import {seatingSeconds,shelfOffset,returnSeconds,gripEnd} from './outfeed.mjs';
import {outfeedPockets} from './rail.mjs';
import {stationMotion,swissOutfeed,loadPocket,binLift} from './swiss-handling.js';
import {millHandling,millMotion} from './mill-handling.js';
import {swissTray} from './swiss-tray.js';
import {hasOperator,onShift} from './materials.mjs';
import {inspectionMachine,workpiece} from './inspection.js';
import {seat} from './probing.mjs';
export {workpiece} from './inspection.js';
import {stageX} from './shop.mjs';
import {vendor} from './pack-layout.mjs';
import {laneState,registerLane} from './conveyor.mjs';
import {steps,active} from './ops.mjs';
const steel=0x697f92,ink=0x1e3247,red=0xd82c40;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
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
 const plan=routePlan(p,m,i);
 if(p.shop.transport==='cart')workCart(p,m,i,b,scene,moving,add,wall,flag);
 const {z,out,exchange,first,start,mill,offset,times,final,dwell,atGate,period,lead,total,position,
   cartX,cartZ,stopX,stopZ,handoff,drop}=plan;
 times.forEach((v,j)=>{
   const {x,program}=v,k=m.route[j];
   if(program)v.update=inspectionMachine(x,z,k,(j+1)+'  '+steps[k].abbr,add);
   else v.finish=finishStage(p,m,j,x,z,b,add,wall,flag,plan.rail&&x<plan.rail.end);
   wall(x,z,program?1.15:1.083,program?1.34:1.147,program?2.39:2.27,m.id);
   if(j===first){rejectBox(b,x,z);wall(x,z-1.032,.967,.749,.94,m.id)}
 });
 const state=laneState(scene,m,offset,period),tray=m.tray;
 const millRobot=mill&&!!plan.rail;
 const tender=times.some(v=>v.pass)?person(m.id):null;
 if(tender){
   tender.root.visible=false;tender.root.name='In-cell transfer · '+m.id;
   const engine=scene.engines?.get(m.id);
   if(engine)engine.passer=tender.root;
   add(tender.root)
 }
 const work=millRobot?millHandling(plan,state,add,wall):tray&&(tray.size>1||tray.loads.some(a=>a.size>1))?
   swissOutfeed(plan,p,b,add,wall,scene.engines?.get(m.id)):null;
 const holdPiece=workpiece(m);
 holdPiece.visible=false;add(holdPiece);
 const checkEnd=first>=0?times[first].stop:atGate+dwell;
 const pallets=[],assigned=new Map();
 function fixture(size=tray?.size,bin=!m.auto){
   const o=size>1?swissTray({...m,auto:!bin}):workpiece(m,millRobot);
   o.bin=bin;
   o.visible=false;add(o);return o
 }
 pallets.push(fixture());
 function carrier(n,size=1,bin=false){
   if(!assigned.has(n)){
     let o=pallets.find(o=>o.serial==null&&!!o.fill===(size>1)&&(!o.fill||o.bin===bin));
     if(!o){o=fixture(size,bin);pallets.push(o)}
     o.serial=n;assigned.set(n,o)
   }
   return assigned.get(n)
 }
 let demo,loading;
 const sample=scene.samples[m.id]={
   work,pallets,time:0,probe:null,times,total,offset,
   inspection(j){
     const objects=[demo??=fixture()];
     for(const [i,step] of times.entries())if(j===-3||i===j)objects.push(...(step.finish?step.finish.objects:[step.update.bridge]));
     if(work?.arm&&(j===-3||times[j]?.handle))objects.push(work.arm.root);
     return objects
   },
   duration(j){if(j===-4)return dwell;if(j===-3)return total;const v=times[j];return v.stop-v.begin+lead+Math.min(v.begin,lead)},
   preview(j,phase){
     if(j===-4)this.time=atGate+clamp(phase)*dwell;
     else this.time=j===-3?phase*total-offset:Math.max(0,times[j].begin-lead)+clamp(phase)*this.duration(j);
     for(const o of pallets)o.visible=false;
     if(loading)loading.visible=false;
     render([{n:0,t:this.time,h:false,qty:tray?.size,size:tray?.size,bad:0}],true)
   }
 };

 function render(items,preview=false){
   const live=preview||scene.layers.flow,enabled=active(p.shop,m),staff=preview||hasOperator(p.shop,m);
   const now=preview?sample.time+offset:m.seconds;
   sample.probe=null;
   if(mill)sample.tending=scene.engines.get(m.id).run(now,enabled||preview,staff,preview);
   for(const v of times)v.current=null;
   for(const item of items){
     const {n,t,h,qty,bad,size}=item,o=preview?(demo??=fixture()):carrier(n,size,!!item.bin);
     // Rest a hand-carried bin on the shelf or rollers while the worker
     // is away. The handoff clock itself resumes where it stopped.
     const pose=!staff&&t>=0&&t<exchange?(t<exchange/2?0:exchange):t;
     const [x,y]=position(pose,h);
     o.visible=live;o.payload.visible=!mill||t>=depositTime-beltTime-1e-8;
     o.position.set(x,seat+(pose<exchange&&pose>=0?binLift(pose):0),y);
     const u=t>handoff?ease(t,handoff,period):0;
     const fall=o.fill?seat+o.bottom-.953:drop;
     o.locate?.();
     o.payload.position.set((cartX-stopX)*u,.062*Math.sin(u*Math.PI)-fall*u*u,(cartZ-stopZ)*u);
     if(o.fill){
       // One representative piece rises to the existing gauge datum.
       // Other pockets remain on the indexed tray through finishing.
       const count=qty-(!h&&t>=checkEnd?bad:0);
       const stage=times.find((v,j)=>(v.handle||v.program||['grind','deburr'].includes(m.route[j]))&&t>=v.begin&&t<v.stop);
       const gauge=stage||final&&t>=atGate&&t<atGate+dwell;
       const lift=stage?.handle?stationMotion(stage,t-stage.begin).lift:gauge?clamp(Math.min(t-(stage?.begin??atGate),(stage?.stop??atGate+dwell)-t)/.38):0;
       o.fill(count,gauge?Math.max(0,count-1-(item.checked||0)):-1,lift,1,size);
       if(!preview&&bad&&!h&&t>=checkEnd&&t<checkEnd+.78){
         // Pull the flagged piece aside while the accepted pockets travel on.
         const f=ease(t-checkEnd,0,.78);
         holdPiece.visible=live;
         holdPiece.position.set(first>=0?times[first].x:out+quarantine*f,
           seat+.087*Math.sin(f*Math.PI),first>=0?z-1.032*f:position(atGate,false)[1])
       }
     }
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
   let task=null;
   // Each station has one controller, even with many pallets on the line.
   for(const v of times){
     const a=v.current;
     const motion=a&&v.handle?(millRobot?millMotion(v,a.elapsed,a.o):a.o.fill?stationMotion(v,a.elapsed):null):null;
     if(motion?.inward||motion?.align)task={object:a.o,motion};
     const process=motion?motion.process:(a?a.elapsed*v.duration/(v.stop-v.begin):0);
     const action=motion&&(motion.taking||motion.returning)?{
       stage:millRobot?(motion.taking?'Load fixture':'Return to pallet'):(motion.taking?'Load from tray':'Return to pocket'),
       caption:'Robot transfer',contact:false,axes:{}
     }:null;
     if(v.program){
       const probe=a&&!action?v.program.at(process):null;
       if(a)sample.probe=action||probe;
       v.update(v.program.kind,probe)
     }else{
       const r=v.finish.update(a?process/v.duration:null,a?.o,motion?.open);
       if(a)sample.probe=action||r
     }
   }
   if(preview){
     if(millRobot)work.pose(task,sample.time);
     else work?.pose(null,null,null,0,task,true,sample.time)
   }
   return task
 }
 function draw(){
   if(demo)demo.visible=false;
   const items=tray?[...state.items,...tray.loads.filter(a=>!a.waiting)]:state.items;
   const unreleased=(tray?.held||0)+(tray?.loads.reduce((sum,a)=>sum+(a.t<checkEnd?a.bad:0),0)??0);
   holdPiece.visible=scene.layers.flow&&first>=0&&m.held>unreleased+state.items.filter(a=>a.h).length;
   if(first>=0)holdPiece.position.set(times[first].x,seat,z-1.032);
   let placing=null,phase=null;
   if(tray){
     const held=tray.loads.find(a=>a.waiting);
     const size=held?.size??tray.size;
     const clear=items.every(a=>a.t>=exchange+.43);
     if(loading)loading.visible=false;
     if(size>1&&clear&&(held||tray.count||m.done<m.target)){
       const bin=held?!!held.bin:!m.auto;
       if(!loading||loading.bin!==bin)loading=fixture(size,bin);
       sample.loading=placing=loading;
       loading.visible=scene.layers.flow;
       loading.position.set(start,seat,z+(exchange?shelfOffset:0));
       const total=outfeedPockets(m,held);
       phase=m.auto?total.phase:held?seatingSeconds+held.t:
         tray.count&&tray.settle>0?seatingSeconds+returnSeconds-tray.settle:null;
       if(phase!=null&&phase<gripEnd&&!hasOperator(p.shop,m))phase=0;
       loadPocket(loading,total.visible,size,phase)
     }
   }
   const landing=mill&&m.seconds<offset&&state.sent===m.done&&
     !items.some(a=>a.t<.43);
   const waiting=landing&&{n:m.done+1,t:m.seconds-offset,h:false};
   const shown=cartDisplay(p,plan,waiting?[...items,waiting]:items);
   // A cart retains the serial in inventory while the part is physically
   // away from the rollers. Release the old rendering at pickup.
   for(const [n,o] of assigned)if(!shown.some(a=>a.n===n)){
     o.visible=false;o.serial=null;assigned.delete(n)
   }
   const task=render(shown);
   if(millRobot)work.pose(task);
   else if(work){
     const bin=exchange&&items.find(a=>a.t<exchange);
     work.pose(bin?assigned.get(bin.n):placing,phase,bin?bin.t:null,scene.time||0,task,scene.layers.flow)
   }
   if(tender){
     const pass=handCall(m),worker=pass&&workerFor(p,m.id);
     tender.root.visible=!!worker;
     if(worker){
       // Hand the existing tender to the short roller stroke. Keep
       // one visible employee even when final QC is behind schedule.
       const engine=scene.engines.get(m.id);
       if(engine.worker)engine.worker.visible=false;
       if(engine.attendant)engine.attendant.root.visible=false;
       const a=pass.pass.at(pass.a.t),hold=a.touch;
       tender.dress(worker);
       tender.root.position.set(a.x,0,z+a.z);tender.root.rotation.y=a.yaw;
       const hand=d=>hold?[.193*d,.843+.198*hold,-.104-.487*hold]:undefined;
       tender.pose({time:scene.time,walk:a.walk,stride:a.stride,bend:.369*hold,
         stepX:hold?1:0,stepZ:hold?0:-1,left:hand(-1),right:hand(1),look:.21+.34*hold})
     }
   }
   if(waiting&&!active(p.shop,m))carrier(waiting.n).visible=false;
 }
 registerLane(p,scene,{...plan,state,render:draw},()=>onShift(p.shop)&&climateReady(p.shop))
}
