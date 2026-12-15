import {climateReady} from './climate.mjs';
import {finishStage} from './finish-line.js';
import {cycleSecond,beltTime,sites,ease,depositTime} from './transfer.mjs';
import {machineSize} from './sizes.mjs';
import {hasOperator,onShift} from './materials.mjs';
import {finalProgram,gateZ,holdZ} from './quality.js';
import {roundStock} from './drive.mjs';
import {inspectionMachine,workpiece} from './inspection.js';
import {inspectionProgram,seat} from './probing.mjs';
export {workpiece} from './inspection.js';
import {Parts} from './models.js';
import {ft,center,mx,out,pitch,stageX} from './shop.mjs';
import {packingSpot,vendor} from './pack-layout.mjs';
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
 const z=center(p,i),back=-p.depth*ft/2+pitch/2+(m.outside?vendor:0),n=m.route.length;
 const mill=!roundStock(m),offset=mill?cycleSecond(m,beltTime):0;
 const first=m.route.findIndex(isQC),start=mx+(mill?sites(m).belt[0]:machineSize(m).w/2+.305);
 const times=[];let cursor=0,prev=start;
 m.route.forEach((k,j)=>{
  const x=stageX(j,n,m),program=isQC(k)?inspectionProgram(m,k):null;
  const finish=program?null:finishStage(p.shop,m,j,x,z,b,add,wall,flag);
  const hold=program?program.duration:finish.length;
  const update=program?inspectionMachine(x,z,k,(j+1)+'  '+steps[k].abbr,add):null;
  cursor+=(x-prev)/1.72;
  times.push({x,begin:cursor,stop:cursor+hold,program,update,finish});
  cursor+=hold;prev=x;
  wall(x,z,program?1.15:1.083,program?1.34:1.147,program?2.39:2.27,m.id);
  if(j===first){rejectBox(b,x,z);wall(x,z-1.032,.967,.749,.94,m.id)}
 });
 const piece=workpiece(m),holdPiece=workpiece(m);
 add(holdPiece);
 if(first>=0)holdPiece.position.set(times[first].x,seat,z-1.032);
 const gate=!m.outside;
 const final=gate?finalProgram(m):null,dwell=final?.duration??0;
 const shared=gate?scene.gateQC:null;
 const travel=(out-prev)/1.72+cursor,atGate=travel+(z-back-gateZ)/1.72,toDoor=travel+(z-back)/1.72+dwell;
 // Loose work travels up to the cart. Only the packing station can
 // release a sealed carton through the outside processing door.
 const dock=m.outside?packingSpot(p,-1):null;
 const run=dock?dock.x+.71-out:1.56;
 const period=toDoor+(gate&&m.assembly?2.61-holdZ:run+(dock?.95:0))/1.72+1.1;
 const lead=.355;
 const total=Math.max(mill?m.cycle:0,offset+cursor+1.03);
 const saved=(scene.armPhases.get(m.id)??0)*(period+offset)-offset;
 const sample=scene.samples[m.id]={
    time:saved>0?saved:mill?m.seconds-offset:0,
    showHold:false,probe:null,times,total,offset,
    inspection(j){
      if(j===-4)return [piece];
      const objects=[piece];
      for(const [i,step] of times.entries())if(j===-3||i===j)objects.push(...(step.finish?step.finish.objects:[step.update.bridge]));
      return objects
    },
    seek(j){this.time=Math.max(0,times[j].begin-.24);this.showHold=false},
    duration(j){if(j===-4)return dwell;if(j===-3)return total;const v=times[j];return v.stop-v.begin+lead+Math.min(v.begin,lead)},
    preview(j,phase){
      if(j===-4)this.time=atGate+clamp(phase)*dwell;
      else this.time=j===-3?phase*total-offset:Math.max(0,times[j].begin-lead)+clamp(phase)*this.duration(j);
      this.demo=true;this.showHold=false;render(piece)
    }
 };
 // An already produced sample must finish its trip even if stock or
 // staffing runs out before the next machine cycle can start.
 let last=m.held,made=m.done,clearing=saved>0;
 if(gate&&!active(p.shop,m)&&p.shop.shipping.lots.some(v=>v.id===m.id&&v.batch===m.batch&&v.check)){
   clearing=true;sample.time=travel
 }
 add(piece);
 scene.sim.push(()=>{if(!scene.study)render(piece)});
 function resetRoute(){
   sample.time=mill?m.seconds-offset:0;
   sample.demo=false;sample.showHold=false;clearing=false
 }
 function render(o){
  const finalReject=first<0&&!!final;
  if(!scene.study&&last<m.held&&(first>=0||finalReject)){
    sample.showHold=true;
    if(first>=0)sample.time=Math.min(sample.time,times[first].begin-.082);
    else if(sample.time>=atGate+dwell*.5)sample.time=atGate-.23;
    last=m.held
  }
  const waiting=shared?.owner===m.id&&sample.time<atGate+dwell&&!(onShift(p.shop)&&climateReady(p.shop));
  const enabled=active(p.shop,m);
  if(!waiting&&scene.delta>0&&(mill&&enabled||clearing||sample.showHold||sample.demo))sample.time+=scene.delta;
  if(!scene.study&&m.done!==made){
   // A turned component leaves the receptacle only after a real cutoff.
   // Keep the previous sample moving through QC while the next part runs.
   if(!waiting&&m.done>made&&!sample.demo){
     if(!mill){clearing=true;sample.time=m.seconds}
     else if(!enabled){clearing=true;sample.time=Math.max(0,sample.time)}
   }
   made=m.done
  }
  if(sample.time>=period&&!scene.study)resetRoute();
  const live=scene.layers.flow&&(mill&&enabled||clearing||sample.demo||sample.showHold);
  if(mill){
    // Tie a live gripper and its stock pocket to the same blank
    // that the shop clock will consume. A cycle preview is independent.
    const now=scene.study?sample.time+offset:m.seconds;
    // The outbound pallet waits until the gripper releases the part.
    // Once on the belt it resumes its own clock.
    if(!scene.study&&enabled&&!sample.demo&&!clearing&&sample.time<depositTime-beltTime)
      sample.time=Math.min(0,now-offset);
    sample.tending=scene.engines.get(m.id).run(now,enabled||sample.demo,!!scene.study||hasOperator(p.shop,m),!!scene.study)
  }
  // One inspector owns the final transfer. Overnight parts wait on the belt.
  if(shared&&!scene.study){
    const q=shared.queue,slot=q.indexOf(m.id);
    const present=live&&(!sample.showHold||finalReject)&&sample.time>=travel&&sample.time<=atGate+dwell+.58;
    if(!present){
      if(slot>=0)q.splice(slot,1);
      if(shared.owner===m.id){shared.owner=null;shared.pose()}
    }else if(shared.owner!==m.id){
      // Each waiting pallet needs its own position on the common belt.
      const rank=slot>=0?slot:q.length;
      const stop=Math.max(travel,atGate-.58-rank*.424);
      if(sample.time>=stop){
        if(!shared.owner&&!rank&&onShift(p.shop)&&climateReady(p.shop)){
          if(slot===0)q.shift();
          shared.owner=m.id
        }else{
          if(slot<0)q.push(m.id);
          sample.time=stop
        }
      }
    }
  }
  const a=sample.time;sample.probe=null;
  let x=start,from=0;
  const reject=sample.showHold&&first>=0&&a>=times[first].stop;
  for(const v of times){
   if(a<from)break;
   if(a<v.begin){x=lerp(x,v.x,clamp((a-from)/(v.begin-from)));break}
   x=v.x;from=v.stop;if(a<from)break;
  }
  if(a>=cursor)x=Math.min(out,prev+(a-cursor)*1.72);
  o.visible=live&&a<period-1.1;
  const distance=Math.max(0,a-toDoor)*1.72;
  o.position.set(x+Math.min(run,distance),seat,Math.max(back,a<travel?z:z-(a-travel)*1.72)-(dock?Math.max(0,distance-run):0));
  if(mill){
    o.payload.visible=a>=depositTime-beltTime;
    if(a<0){
      o.position.z=z+sites(m).belt[2]*(1-ease(a+beltTime,33.22,beltTime));
      o.visible=live
    }
  }
  const quarantined=finalReject&&sample.showHold;
  const checking=final&&a>=atGate&&a<atGate+dwell?final.at(a-atGate,quarantined):null;
  if(gate&&a>=atGate){
   const next=Math.max(0,a-atGate-dwell)*1.72;
   const turn=gateZ-(m.assembly?holdZ:0);
   o.position.set(out+(checking?.dx||0)+(m.assembly?-1:1)*Math.max(0,next-turn),seat,back+gateZ-Math.min(turn,next))
  }
  if(quarantined&&a>=atGate+dwell){
    o.visible=false;resetRoute()
  }
  if(reject){
    const f=clamp((a-times[first].stop)/.78);
    o.position.set(times[first].x,seat,z-1.032*f*f*(3-2*f));
    if(f===1){resetRoute();o.visible=false}
  }
  if(!scene.study&&!sample.demo){
    if(sample.time>0)scene.armPhases.set(m.id,(sample.time+offset)/(period+offset));
    else scene.armPhases.delete(m.id)
  }
  holdPiece.visible=first>=0&&m.held>0&&!sample.showHold;
  for(const v of times)if(v.program){
    const state=live&&!reject&&a>=v.begin&&a<v.stop?v.program.at(a-v.begin):null;
    if(state)sample.probe=state;
    v.update(v.program.kind,state)
  }else{
    const u=live&&!reject&&a>=v.begin&&a<v.stop?(a-v.begin)/(v.stop-v.begin):null;
    const r=v.finish.update(u,!!scene.study,o);
    if(u!==null)sample.probe=r
  }
  if(final&&(scene.study?.j===-4&&scene.study.m===m||!scene.study&&shared?.owner===m.id)){
    if(checking)sample.probe=checking;
    shared.pose(final.kind,checking)
  }
 }
}
