import {handCall} from './cell-pass.mjs';
import {seatCutoff} from './trays.mjs';
import {returnHome} from './rail.mjs';
import {finishReady} from './shift.mjs';

const eps=1e-8;
export const localItems=m=>m.tray?.picks[0]?.h!=null ? [m.tray.picks[0],...m.tray.loads] :
 m.tray?.loads??m.conveyor?.items??[];
export const lastStroke=(lane,a)=>a.h&&lane.first>=0?lane.reject:lane.delivery;
export function transferAt(lane,a){
 if(a.waiting||a.routed||a.t<0)return null;
 const stop=a.h&&lane.first>=0?lane.first+1:lane.times.length;
 for(let j=0;j<stop;j++){
   const v=lane.times[j];
   if(a.t<v.stop-eps)return v.pass&&a.t>=v.pass.start-eps&&a.t<v.begin-eps?v.pass:null
 }
 const pass=lastStroke(lane,a);
 return pass&&a.t>=pass.start-eps&&a.t<pass.end-eps?pass:null
}

// Only one loose cutoff can be in the cell. Later cutoffs stay in the
// pickup rack. A transfer and the process following it have independent
// staff requirements, including when one employee covers both posts.
export function advanceCutoffs(p,lane,seconds){
 const {m,rail}=lane,t=m.tray;
 let time=0;
 while(time<seconds-eps&&!lane.hold){
   if(t.back&&rail){
     time+=returnHome(rail,t,seconds-time);
     if(t.back)break
   }
   const a=t.picks[0];
   if(!a||a.h==null)break;
   if(a.t<0){time=Math.max(time,-a.t);a.t=0}
   if(time>=seconds-eps)break;
   const last=lastStroke(lane,a);
   const pass=transferAt(lane,a);
   let end=last.end;
   if(pass){
     if(!pass.robot&&(!lane.tender||handCall(m)?.a!==a))break;
     end=pass.end
   }else{
     const j=lane.times.findIndex(v=>a.t<v.stop-eps);
     if(j>=0&&a.t<last.start-eps){
       if(!finishReady(p.shop,m,j))break;
       end=lane.times[j].stop
     }
   }
   const dt=Math.max(0,Math.min(end-a.t,seconds-time));
   a.t+=dt;time+=dt;
   if(a.t>=last.end-eps){
     seatCutoff(lane,a);
     if(rail)t.back={from:last.toDock,t:0}
   }else if(dt<eps)break
 }
 for(const a of t.picks)if(a.t<0)a.t=0
}
