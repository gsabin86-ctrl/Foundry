import {inspectionMachine,workpiece} from './inspection.js';
import {inspectionProgram,seat} from './probing.mjs';
export {workpiece} from './inspection.js';
import {Parts} from './models.js';
import {ft,center,mx,out,pitch,catalog} from './shop.mjs';
import {steps,active,isQC} from './ops.mjs';
const steel=0x697f92,metal=0xbccbd4,ink=0x1e3247,snow=0xf3f6f7,red=0xd82c40,violet=0x774ac4;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const lerp=(a,b,t)=>a+(b-a)*t;
export {yardWidth as outer} from './handling.mjs';
export {waste} from './yard.js';
export const vendor=3.55;
export const stageX=(i,n)=>3.409+(i-(n-1)*.5)*1.218;
function rejectBox(b,x,z){
 b.at(x,z);b.soft(0,.422,-1.032,.926,.825,.713,red);
 b.box(0,.859,-1.032,.891,.075,.713,ink);
 for(let k=0;k<6;k++)b.tube(0,.879,-.737-k*.115,.059,.643,steel,'x');
 for(const d of [-1,1])b.box(.364*d,.907,-1.032,.071,.051,.717,red);
 b.sign('HOLD',0,.666,-1.391,.619,.141,'white','#9b2739',Math.PI);
 b.sign('HOLD',0,.902,-1.329,.454,.105,'white','#9b2739',0,true)
}
function station(b,k,x,z,idx){
 const d=steps[k],c=d.color;
 b.at(x,z);b.shadow(0,0,1.637,1.993);
 for(const s of [-1,1]){
  b.box(0,1.099,s*.485,1.024,.164,.12,steel);
  for(const xx of [-.433,.433])b.box(xx,1.063,s*.489,.096,2.096,.093,ink)
 }
 b.soft(0,2.118,0,1.108,.282,1.169,c);
 b.sign((idx+1)+'  '+d.abbr,0,2.122,.59,1.078,.269,'white',c);
 b.sign(d.abbr,0,2.269,0,1.035,.298,'white',c,0,true);
 b.soft(0,1.414,-.479,1.056,1.241,.168,snow);
 b.soft(0,.571,0,1.095,.864,1.195,snow);
 b.box(0,.398,.609,1.031,.232,.062,c);
 b.box(0,1.62,.498,1.012,.713,.111,snow);
 b.box(0,1.598,.566,.814,.421,.062,ink);
 b.box(0,1.621,.601,.686,.302,.026,0x294c61);
 if(k==='grind'){b.tube(0,1.628,.62,.238,.038,metal,'z');b.tube(0,1.628,.641,.097,.034,steel,'z')}
 else for(let j=0;j<4;j++)b.box(-.233+.158*j,1.635,.616,.039,.207,.03,c,0,0,k==='blast'?.465:0);
 b.tube(0,2.31,0,.457,.118,ink);b.tube(0,2.382,0,.314,.034,steel);
}
export function routeLine(p,m,i,b,scene,moving,add,wall){
 const z=center(p,i),back=-p.depth*ft/2+pitch/2+(m.outside?vendor:0),W=p.width*ft,n=m.route.length;
 const first=m.route.findIndex(isQC),start=mx+catalog[m.kind].w/2+.305;
 const times=[];let cursor=0,prev=start;
 m.route.forEach((k,j)=>{
  const x=stageX(j,n),program=isQC(k)?inspectionProgram(m,k):null;
  const hold=program?program.duration:1.27;
  const update=program?inspectionMachine(x,z,k,(j+1)+'  '+steps[k].abbr,add):null;
  cursor+=(x-prev)/1.72;
  times.push({x,begin:cursor,stop:cursor+hold,program,update});
  cursor+=hold;prev=x;
  if(!program)station(b,k,x,z,j);
  wall(x,z,program?1.15:1.083,program?1.34:1.147,program?2.39:2.27,m.id);
  if(j===first){rejectBox(b,x,z);wall(x,z-1.032,.967,.749,.94,m.id)}
 });
 const piece=workpiece(m),pkg=new Parts(),holdPiece=workpiece(m);
 if(m.outside){pkg.soft(0,.188,0,.671,.376,.579,violet);pkg.box(0,.381,0,.711,.056,.616,ink);pkg.box(0,.205,.298,.341,.131,.021,snow)}

 const pack=add(pkg.done());add(holdPiece);
 if(first>=0)holdPiece.position.set(times[first].x,seat,z-1.032);
 const gate=!m.outside&&(m.assembly||m.inspection!=='direct');
 const final=gate&&m.inspection!=='direct'?inspectionProgram(m,m.inspection,true):null,dwell=final?.duration??0;
 const shared=!m.outside?scene.gateQC:null;
 const travel=(out-prev)/1.72+cursor,atGate=travel+(z-back-1.59)/1.72,toDoor=travel+(z-back)/1.72+dwell,period=(gate&&m.assembly?atGate+dwell+2.61/1.72:toDoor+(m.outside?W/2-out:1.56)/1.72)+1.1;
 const lead=.355;
 const sample=scene.samples[m.id]={
    time:n?times[0].begin*.5:0,showHold:false,probe:null,
    seek(j){this.time=Math.max(0,times[j].begin-.24);this.showHold=false},
    duration(j){const v=times[j];return v.stop-v.begin+lead+Math.min(v.begin,lead)},
    preview(j,phase){
      this.time=Math.max(0,times[j].begin-lead)+clamp(phase)*this.duration(j);
      this.demo=true;this.showHold=false
    }
 };
 let last=m.held;
 moving(piece,(o,t)=>{
  if(last<m.held&&first>=0){sample.showHold=true;sample.time=Math.min(sample.time,times[first].begin-.082);last=m.held}
  if(scene.delta>0&&(active(p.shop,m)||sample.showHold||sample.demo))sample.time+=scene.delta;
  if(sample.time>=period){sample.time%=period;sample.demo=false;sample.showHold=false}
  const live=scene.layers.flow&&(active(p.shop,m)||sample.demo||sample.showHold);
  // Hold the incoming transfer clear until the shared bridge is unoccupied.
  if(shared&&!scene.study){
    const q=shared.queue,slot=q.indexOf(m.id);
    const present=live&&!sample.showHold&&sample.time>=travel&&sample.time<=atGate+dwell+.58;
    if(!present){
      if(slot>=0)q.splice(slot,1);
      if(shared.owner===m.id){shared.owner=null;shared.pose()}
    }else if(shared.owner!==m.id){
      // Each waiting pallet needs its own position on the common belt.
      const rank=slot>=0?slot:q.length;
      const stop=Math.max(travel,atGate-.58-rank*.424);
      if(sample.time>=stop){
        if(!shared.owner&&!rank){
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
  o.visible=live&&(m.outside?a<toDoor:a<period-1.1);pack.visible=m.outside&&live&&a>=toDoor&&a<period-1.1;
  o.position.set(x+Math.max(0,a-toDoor)*1.72,seat,Math.max(back,a<travel?z:z-(a-travel)*1.72));
  if(gate&&a>=atGate){
   const next=Math.max(0,a-atGate-dwell)*1.72;
   if(m.assembly)o.position.set(out-next,seat,back+1.59);
   else o.position.set(out+Math.max(0,next-1.59),seat,back+Math.max(0,1.59-next))
  }
  if(reject){
    const f=clamp((a-times[first].stop)/.78);
    o.position.set(times[first].x,seat,z-1.032*f*f*(3-2*f));
    if(f===1){sample.showHold=false;sample.demo=false;sample.time=0;o.visible=false}
  }
  pack.position.set(out+1.72*(a-toDoor),.907,back);
  holdPiece.visible=first>=0&&m.held>0&&!sample.showHold;
  for(const v of times)if(v.program){
    const state=live&&!reject&&a>=v.begin&&a<v.stop?v.program.at(a-v.begin):null;
    if(state)sample.probe=state;
    v.update(v.program.kind,state)
  }
  if(shared?.owner===m.id&&final&&!scene.study){
    const state=a>=atGate&&a<atGate+dwell?final.at(a-atGate):null;
    if(state)sample.probe=state;
    shared.pose(final.kind,state)
  }
 });
}
