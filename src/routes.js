import {carryPose} from './carry.js';
import {Parts} from './models.js';

import {transferAt} from './local-flow.mjs';
import {cellRollers} from './cart-floor.mjs';
import {millSlot,deckCount,directCart} from './carts.mjs';
import {features} from './probing.mjs';
import {fixture as locator} from './inspection.js';
import {handCall} from './cell-pass.mjs';
import {workerFor} from './presence.mjs';
import {person} from './people.js';
import {workCart} from './work-cart.js';
import {cartDisplay} from './carts.mjs';
import {climateReady} from './climate.mjs';
import {finishStage} from './finish-line.js';
import {beltTime,ease,depositTime} from './transfer.mjs';
import {routePlan,quarantine} from './process-route.mjs';
import {seatingSeconds,shelfOffset,returnSeconds,gripEnd,shelfLimit} from './outfeed.mjs';
import {outfeedPockets} from './rail.mjs';
import {swissOutfeed,loadPocket,binLift} from './swiss-handling.js';
import {millHandling} from './mill-handling.js';
import {swissTray} from './swiss-tray.js';
import {hasOperator,onShift} from './materials.mjs';
import {inspectionMachine,workpiece} from './inspection.js';
import {seat,top} from './probing.mjs';
export {workpiece} from './inspection.js';
import {stageX,tag} from './shop.mjs';
import {vendor} from './pack-layout.mjs';
import {laneState,registerLane,routeCounts,directHandoff} from './conveyor.mjs';
import {steps,active} from './ops.mjs';
const steel=0x697f92,ink=0x1e3247,red=0xd82c40;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export {yardWidth as outer} from './handling.mjs';
export {waste} from './yard.js';
export {vendor,stageX};
function rejectBox(b,x,z){
 b.at(x,z);b.soft(0,.422,-1.032,.926,.825,.713,red);
 b.box(0,.859,-1.032,.891,.075,.713,ink);
 for(let k=0;k<6;k++)b.tube(0,.879,-.737-k*.115,.059,.744,steel,'x');
 for(const d of [-1,1])b.box(.412*d,.907,-1.032,.071,.051,.717,red);
 b.sign('HOLD',0,.666,-1.391,.619,.141,'white','#9b2739',Math.PI);
 b.sign('HOLD',.16,.91,-1.302,.299,.079,'white','#9b2739',Math.PI,true)
}
// A narrow three-place drawer fits between the gauge pedestal and
// the bridge. The next empty position slides up to the loading point.
function plateDrawer(m,base){
 const b=new Parts(),bed=.012;
 b.fold(0,.005,0,.218,.01,.624,red);
 const pocket=i=>[0,.204*(1-i)];
 for(let i=0;i<3;i++){
   b.box(0,.011,pocket(i)[1],.198,.002,.15,ink);
   for(const side of [-1,1])b.box(0,.015,pocket(i)[1]+side*.08,.19,.01,.006,red)
 }
 const drawer=b.done(),plates=[];
 drawer.name='Mill HOLD drawer';
 drawer.bottom=0;drawer.bed=bed;drawer.pocket=pocket;
 drawer.fill=count=>{
   if(drawer.filled===count)return;
   drawer.filled=count;
   while(plates.length<count){
     const o=workpiece(m);
     o.position.set(0,bed-base,pocket(plates.length)[1]);
     drawer.add(o);plates.push(o)
   }
   plates.forEach((o,i)=>o.visible=i<count)
 };
 return drawer
}
export function routeLine(p,m,i,b,scene,moving,add,wall,flag){
 const plan=routePlan(p,m,i);
 const cart=p.shop.transport==='cart'?workCart(p,m,i,b,scene,moving,add,wall,flag):null;
 const base=features(m).base;
 const rollerEnd=cellRollers(p,m)[1];
 const station=x=>{const support=locator(m);support.position.set(x,seat,plan.z);add(support)};
 if(plan.mill&&!directCart(p,m))station(plan.start);
 const {z,out,exchange,first,start,mill,offset,times,final,dwell,atGate,period,lead,total,position,
   cartX,cartZ,stopX,stopZ,handoff}=plan;
 times.forEach((v,j)=>{
   const {x,program}=v,k=m.route[j];
   if(program){station(x);v.update=inspectionMachine(x,z,k,(j+1)+'  '+steps[k].abbr,add)}
   else v.finish=finishStage(p,m,j,x,z,b,add,wall,flag,plan.rail&&x<plan.rail.end);
   wall(x,z,program?1.15:1.083,program?1.34:1.147,program?2.39:2.27,'route:'+m.id,tag(m)+' · '+(j+1)+' · '+steps[k].name);
   if(j===first){rejectBox(b,x,z);wall(x,z-1.032,.967,.749,.94,'route:'+m.id,tag(m)+' · Held parts')}
 });
 const state=laneState(scene,m,offset,period),tray=m.tray;
 const millRobot=mill&&!!plan.rail;
 const tender=!plan.rail&&(plan.delivery||times.some(v=>v.pass))?person(m.id):null;
 if(tender){
   tender.root.visible=false;tender.root.name='In-cell transfer · '+m.id;
   const engine=scene.engines?.get(m.id);
   if(engine)engine.passer=tender.root;
   add(tender.root)
 }
 const work=millRobot?millHandling(plan,state,add,wall):tray&&b?
   swissOutfeed(plan,p,b,add,wall,scene.engines?.get(m.id)):null;
 // Only the part leaves a process locator. The two trays remain on
 // separate stands. The reject drawer comes forward for a handoff.
 const slim=plan.single,output=slim?swissTray(m,true):null;
 const rejects=slim&&first>=0?swissTray(m,true,'hold'):mill&&plan.reject?plateDrawer(m,base):null;
 const holdSlots=slim?tray.size:3;
 if(output){
   b.at(plan.exitX,z);
   b.fold(0,seat-.022,.624,.302,.047,.372,steel);
   b.fold(0,.452,.707,.073,.876,.07,ink);
   b.fold(0,.025,.707,.222,.034,.145,ink);
   b.sign('PASS',0,seat-.02,.815,.206,.039,'white','#09746c');
   output.position.set(plan.exitX,seat-output.bottom,z+.65);add(output)
 }
 if(rejects){
   // The left-hand drawer clears the fixed gauge pedestal and leaves
   // the right-hand console accessible throughout the return stroke.
   rejects.position.set(times[first].x-(slim?.215:.251),seat-rejects.bottom,z-1.032);
   if(slim){
     // The footprint of a pin insert is smaller than the roller pitch.
     // Seat it on a sliding shoe that spans at least two rollers.
     const shoe=new Parts();
     shoe.fold(0,rejects.bottom-.005,0,.214,.01,.293,steel);
     for(const d of [-1,1])shoe.fold(.103*d,rejects.bottom+.004,0,.009,.009,.253,ink);
     rejects.add(shoe.done())
   }
   add(rejects)
 }
 const holdPiece=workpiece(m);
 holdPiece.visible=false;add(holdPiece);
 const checkEnd=first>=0?times[first].stop:atGate+dwell;
 const pallets=[],assigned=new Map();
 function fixture(size=tray?.size,bin=!m.auto){
   const o=size>1?swissTray({...m,auto:!bin},true):workpiece(m);
   o.bin=bin;
   o.visible=false;add(o);return o
 }
 pallets.push(fixture());
 function carrier(n,size=1,bin=false){
   const prior=assigned.get(n);
   if(prior&&!!prior.fill!==(size>1)){
     prior.serial=null;prior.visible=false;assigned.delete(n)
   }
   if(!assigned.has(n)){
     let o=pallets.find(o=>o.serial==null&&!!o.fill===(size>1)&&(!o.fill||o.bin===bin));
     if(!o){o=fixture(size,bin);pallets.push(o)}
     o.serial=n;assigned.set(n,o)
   }
   return assigned.get(n)
 }
 // Station previews include the actual approach and withdrawal at
 // the nest. Dwell and handoff use the same times as live production.
 for(const [j,v] of times.entries()){
   const next=times[j+1]?.pass??plan.delivery;
   v.open=v.pass?.align??Math.max(0,v.begin-lead);
   v.close=next?.across??v.stop+lead;
   v.arrival=v.pass?.release;v.pickup=next?.close
 }
 // Completed serials can still be behind the live line when the next
 // locator is occupied. Give them their own pockets on the rear shelf.
 // They are already in the work order's pending total.
 const buffer=[];
 let shelf;
 function showBuffer(placing,held){
   let used=0;
   const park=(n,size=1,bin=false,qty=1)=>{
     if(!shelf){
       const rack=new Parts();
       rack.fold(0,seat+.016,0,.50,.028,.246,steel);
       rack.box(0,seat+.032,0,.48,.004,.229,ink);
       shelf=rack.done();shelf.position.set(start,0,z-.305);add(shelf)
     }
     const j=used++,wide=size>1;
     let o=buffer[j];
     if(!o||!!o.fill!==wide||wide&&o.bin!==bin){
       if(o)shelf.remove(o);
       o=wide?swissTray({...m,auto:!bin},true):workpiece(m);
       o.bin=bin;buffer[j]=o;shelf.add(o)
     }
     o.visible=true;o.serial=n;
     const cols=wide||mill?2:12,rows=wide||mill?1:5;
     const dx=wide?.232:mill?.207:.04,dz=.043;
     const dy=wide?.12:top-base;
     o.position.set((j%cols-(cols-1)/2)*dx,seat+.034-(wide?o.bottom:base)+dy*Math.floor(j/(rows*cols)),
       (Math.floor(j/cols)%rows-(rows-1)/2)*dz);
     if(wide)o.fill(qty,-1,0,1,size)
   };
   if(!tray){
     const sample=p.shop.qc.lanes.find(v=>v.id===m.id&&v.batch===m.batch)?.pending;
     for(let n=state.sent+1;n<=m.done&&used<shelfLimit(m);n++){
       if(n===sample?.part||!plan.inspect&&state.exceptions.includes(n))continue;
       park(n)
     }
   }else if(!slim){
     for(const a of tray.loads){
       if(!a.waiting||placing&&a===held)continue;
       const qty=a.qty-tray.picks.filter(v=>v.n<=a.n&&v.n>a.n-a.qty).length;
       if(qty>0)park(a.n,a.size,!!a.bin,qty)
     }
   }
   for(let i=used;i<buffer.length;i++)buffer[i].visible=false;
   if(shelf)shelf.visible=used>0
 }
 let demo,loading;
 const sample=scene.samples[m.id]={
   work,pallets,cart,buffer,direct:directCart(p,m),delivery:plan.delivery,loading:output,rejects,time:0,probe:null,times,total,offset,
   inspection(j){
     const objects=[demo??=fixture(1)];
     for(const [i,step] of times.entries())if(j===-3||i===j)objects.push(...(step.finish?step.finish.objects:[step.update.bridge]));
     if(work?.arm&&(j===-3||times[j]?.pass?.robot))objects.push(work.arm.root);
     if(tender&&(j===-3||times[j]?.pass))objects.push(tender.root);
     return objects
   },
   duration(j){if(j===-4)return dwell;if(j===-3)return total;const v=times[j];return v.close-v.open},
   preview(j,phase){
     if(j===-4)this.time=atGate+clamp(phase)*dwell;
     else this.time=j===-3?phase*total-offset:times[j].open+clamp(phase)*this.duration(j);
     for(const o of pallets)o.visible=false;
     if(loading)loading.visible=false;
     render([{n:0,t:this.time,h:false,qty:1,size:1,bad:0}],true)
   }
 };

 function render(items,preview=false){
   const enabled=active(p.shop,m),staff=preview||hasOperator(p.shop,m);
   const now=preview?sample.time+offset:m.seconds;
   sample.probe=null;
   if(mill){
     const through=!preview&&directHandoff(p,{m,state,times});
     sample.tending=scene.engines.get(m.id).run(now,enabled||preview,staff,preview,through)
   }
   let task=null;
   for(const v of times){v.current=null;v.access=0}
   if(rejects)rejects.position.z=z-1.032;
   for(const item of items){
     const {n,t,h,qty,bad,size}=item,o=preview?(demo??=fixture(1)):carrier(n,size,!!item.bin);
     o.rotation.y=0;
     // Rest a hand-carried bin on the shelf or rollers while the worker
     // is away. The handoff clock itself resumes where it stopped.
     const pose=!staff&&t>=0&&t<exchange?(t<exchange/2?0:exchange):t;
     const [x,y]=position(pose,h);
     o.payload.visible=!mill||t>=depositTime-beltTime-1e-8;
     o.visible=o.payload.visible;
     o.position.set(x,seat+(pose<exchange&&pose>=0?binLift(pose):0),y);
     const u=t>handoff?ease(t,handoff,period):0;
     const fall=o.fill?seat-.953:seat+.004-.953;
     if(preview&&sample.direct&&t<0)o.visible=false;
     if(o.fill)o.position.y-=o.bottom;
     o.payload.position.set((cartX-stopX)*u,.062*Math.sin(u*Math.PI)-fall*u*u,(cartZ-stopZ)*u);
     if(item.shelf!=null){
       // Keep completed trays clear of the new PASS insert. The
       // turning centre has room for two 12-piece batches in rows.
       const slot=item.shelf,pitch=o.fill?.24:.052,rows=o.fill?3:12;
       o.position.set(rollerEnd-pitch*(.6+Math.floor(slot/rows)),
         seat+.004-(o.fill?o.bottom:base),z+(slot%rows-(rows-1)/2)*pitch);
       if(o.fill)o.fill(first>=0?qty-bad:qty,-1,0,1,size);
       continue
     }
     if(sample.direct&&item.landing||preview&&scene.study?.j===-3&&cart&&mill&&t>=plan.exit){
       const [sx,sy,sz,yaw]=millSlot(p,m,deckCount(p,m));
       o.position.set(sx,sy-base,sz);o.rotation.y=yaw;
       continue
     }
     const pass=!o.fill&&transferAt(plan,item);
     if(pass&&pass.robot!=null){
       const j=times.findIndex(v=>v.pass===pass);
       const source=j>=0?j-1:pass===plan.reject?first:times.length-1;
       const from=[pass.fromX,seat+base,z];
       let to=[pass.toX,seat+base,z];
       if(j<0){
         const bad=pass===plan.reject;
         if(slim||bad){
           const holder=bad?rejects:output;
           const count=bad?rejects.filled:tray.count;
           const [dx,dz]=holder.pocket(count%holdSlots);
           let dock=holder.position.z;
           if(bad){
             dock=slim?z:z+.046-dz;
             const out=ease(t,pass.close-.35,pass.align)-ease(t,pass.release+.43,Math.min(pass.end,pass.release+1.65));
             holder.position.z=z-1.032+(dock-z+1.032)*out
           }
           to=[holder.position.x+dx,holder.position.y+holder.bed,dock+dz]
         }else if(cart)to=millSlot(p,m,deckCount(p,m));
         else to=[pass.toX,seat+.004,z]
       }
       const liveActor=pass.robot?(mill?t>0&&!state.back:!tray.back):handCall(m)?.a===item&&staff&&!!workerFor(p,m.id);
       if(liveActor||preview){
         task=carryPose(m,pass,t,from,to,o);
         // The loose part rides back in the drawer after release. The
         // withdrawing hand or gripper stays on the loading side.
         if(pass===plan.reject&&t>=pass.release)o.position.z=rejects.position.z+rejects.pocket(rejects.filled%holdSlots)[1];
         if(source>=0)times[source].access=task.motion.pickDoor;
         if(j>=0)times[j].access=task.motion.dropDoor;
         sample.probe={stage:t<pass.close?'Pick up part':t<pass.release?'Carry part':'Place part',
           caption:pass.robot?'Robot transfer':'Hand transfer',contact:false,axes:{}}
       }else if(t>=pass.release)carryPose(m,pass,t,from,to,o);
       else o.position.set(from[0],seat,from[2]);
       continue
     }
     if(o.fill&&item.routed&&t<plan.exit+.38)o.position.z+=.65*(1-ease(t,plan.exit,plan.exit+.38));
     if(!o.fill&&(!plan.delivery||t>=plan.exit)){
       // The station locators lift the loose part to a common datum.
       // On the open belt its underside rides just above the rollers.
       const atStop=(a,b)=>ease(t,a-.48,a)-ease(t,b,b+.48);
       let lift=final?atStop(atGate,atGate+dwell):0;
       if(!plan.delivery){
         if(mill&&!sample.direct)lift=Math.max(lift,1-ease(t,0,.38));
         for(const v of times)lift=Math.max(lift,atStop(v.begin,v.stop))
       }
       o.position.y=seat+.004-base+(base-.004)*lift
     }
     if(o.fill){
       // One representative piece rises to the existing gauge datum.
       // Other pockets remain on the indexed tray through finishing.
       const count=qty-(!h&&t>=checkEnd?bad:0);
       const stage=times.find((v,j)=>(v.program||['grind','deburr'].includes(m.route[j]))&&t>=v.begin&&t<v.stop);
       const gauge=stage||final&&t>=atGate&&t<atGate+dwell;
       const lift=gauge?clamp(Math.min(t-(stage?.begin??atGate),(stage?.stop??atGate+dwell)-t)/.38):0;
       o.fill(count,gauge?Math.max(0,count-1-(item.checked||0)):-1,lift,1,size);
       if(first>=0&&!preview&&bad&&!h&&t>=checkEnd&&t<checkEnd+.78){
         // Pull the flagged piece aside while the accepted pockets travel on.
         const f=ease(t-checkEnd,0,.78);
         holdPiece.visible=true;
         holdPiece.position.set(first>=0?times[first].x:out+quarantine*f,
           seat+.087*Math.sin(f*Math.PI),first>=0?z-1.032*f:position(atGate,false)[1])
       }
     }
     if(h&&first>=0&&t>=times[first].stop)continue;
     for(const v of times)if(t>=v.begin&&t<v.stop)v.current={o,elapsed:t-v.begin};
     if(final&&t>=atGate&&t<atGate+dwell&&(!preview||scene.study?.j===-4)){
       const pose=final.at(t-atGate,h&&first<0);pose.tray=!!o.fill;
       o.position.x+=pose.dx;
       if(!preview&&scene.gateQC)scene.gateQC.owner=item;
       sample.probe=pose;
       scene.gateQC?.pose(final.kind,pose)
     }
   }
   // Each station has one controller, even with many pallets on the line.
   for(const v of times){
     const a=v.current;
     const process=a?a.elapsed:0;
     if(v.program){
       const probe=a?v.program.at(process):null;
       if(a)sample.probe=probe;
       v.update(v.program.kind,probe)
     }else{
       const r=v.finish.update(a?process/v.duration:null,a?.o,v.access);
       if(a)sample.probe=r
     }
   }
   if(preview){
     if(millRobot)work.pose(task,sample.time);
     else work?.pose(null,null,null,0,task,true,sample.time);
     if(tender){
       const person=task?.operator&&workerFor(p,m.id);
       tender.root.visible=!!person;
       if(person){
         const engine=scene.engines?.get(m.id);
         if(engine?.worker)engine.worker.visible=false;
         if(!m.auto&&engine?.attendant)engine.attendant.root.visible=false;
         tender.dress(person);task.operator(tender,sample.time+offset)
       }
     }
   }
   return task
 }
 function draw(){
   if(demo)demo.visible=false;
   const pick=slim?tray.picks[0]:null;
   const items=tray?[...state.items,...tray.loads.filter(a=>!a.waiting),...(pick?[pick]:[])]:state.items;
   if(output){
     output.fill(tray.count,-1,0,1,tray.size)
   }
   const unreleased=(tray?.held||0)+(tray?.loads.reduce((sum,a)=>sum+(a.t<checkEnd?a.bad:0),0)??0);
   const held=m.conveyor?routeCounts(p,m,i).held:Math.max(0,m.held-unreleased-state.items.filter(a=>a.h).length);
   if(rejects){
     const num=slim?tray.rejects||0:held;
     const replace=num&&num%holdSlots===0&&items.some(a=>a.h&&a.t>=plan.reject.close-.35);
     rejects.fill(num&&!replace?1+(num-1)%holdSlots:0,-1,0,1,holdSlots)
   }
   holdPiece.visible=!rejects&&first>=0&&held>0;
   if(first>=0)holdPiece.position.set(times[first].x,seat,z-1.032);
   let placing=null,phase=null,heldLoad;
   if(tray&&!slim){
     const held=tray.loads.find(a=>a.waiting);
     heldLoad=held;
     const size=held?.size??tray.size;
     const clear=items.every(a=>a.t>=exchange+.43);
     if(loading)loading.visible=false;
     if(size>1&&clear&&(held||tray.count||m.done<m.target)){
       const bin=held?!!held.bin:!m.auto;
       if(!loading||loading.bin!==bin)loading=fixture(size,bin);
       sample.loading=placing=loading;
       loading.visible=true;
       loading.position.set(start,seat,z+(exchange?shelfOffset:0));
       const total=outfeedPockets(m,held);
       phase=m.auto?total.phase:held?seatingSeconds+held.t:
         tray.count&&tray.settle>0?seatingSeconds+returnSeconds-tray.settle:null;
       if(phase!=null&&phase<gripEnd&&!hasOperator(p.shop,m))phase=0;
       loadPocket(loading,total.visible,size,phase)
     }
   }
   showBuffer(placing,heldLoad);
   // Keep the freshly released plate at the landing until the line
   // accepts that exact serial. A blocked line or a reserved floor
   // sample can postpone acceptance past the normal transfer instant.
   const landing=mill&&state.sent<=m.done&&m.done<m.target&&
     (!sample.direct||m.seconds>=offset);
   const blocked=state.sent<m.done||items.some(a=>a.t<.43&&!a.waiting);
   const waiting=landing&&{n:m.done+1,t:Math.min(m.seconds-offset,blocked?-1.94:-1e-6),h:false,landing:true};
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
     work.pose(bin?assigned.get(bin.n):placing,phase,bin?bin.t:null,scene.time||0,task)
   }
   if(tender){
     const pass=handCall(m),worker=pass&&workerFor(p,m.id);
     tender.root.visible=!!worker;
     if(worker){
       // Hand the existing tender to the short roller stroke. Keep
       // one visible employee even when final QC is behind schedule.
       const engine=scene.engines?.get(m.id)||{};
       if(engine.worker)engine.worker.visible=false;
       if(!m.auto&&engine.attendant)engine.attendant.root.visible=false;
       tender.dress(worker);
       if(task?.operator){task.operator(tender,scene.time);return}
       const a=pass.pass.at(pass.a.t),hold=a.touch;
       tender.root.position.set(a.x,0,z+a.z);tender.root.rotation.y=a.yaw;
       const hand=d=>hold?[.193*d,.843+.198*hold,-.104-.487*hold]:undefined;
       tender.pose({time:scene.time,walk:a.walk,stride:a.stride,bend:.369*hold,
         stepX:hold?1:0,stepZ:hold?0:-1,left:hand(-1),right:hand(1),look:.21+.34*hold})
     }
   }
 }
 registerLane(p,scene,{...plan,state,render:draw},()=>onShift(p.shop)&&climateReady(p.shop))
}
