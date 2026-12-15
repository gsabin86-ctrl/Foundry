import {seatingSeconds,gripEnd} from './outfeed.mjs';
import {ease,interpolate} from './transfer.mjs';

// The carriage follows one load as far as its last automatic operation.
// Staffed operations and the central QC room do not claim the Swiss arm.
export function railPlan(start,times,first){
 const home=start+.31,stops=times.filter(v=>v.handle);
 let prev=home,depart=0;
 for(const v of stops){
   v.from=prev;v.depart=depart;v.dock=v.x-.28;
   prev=v.dock;depart=v.stop-.27
 }
 const last=a=>a.h&&first>=0?times[first]:stops.at(-1);
 const finish=a=>a.size>1?last(a)?.stop??0:0;
 function position(t){
   for(const v of stops){
     if(t<v.stop-.27)return interpolate(v.from,v.dock,ease(t,v.depart,v.begin+.27))
   }
   return prev
 }
 return {home,end:prev,finish,position,last}
}
const eps=1e-8;
const travel=(rail,back)=>.32+Math.abs(back.from-rail.home)/1.85;
export const riding=(rail,a)=>!a.waiting&&a.t<rail.finish(a)-eps;
export function carriageX(rail,tray){
 const back=tray.back;
 if(back)return interpolate(back.from,rail.home,ease(back.t,0,travel(rail,back)));
 const item=tray.loads.find(a=>riding(rail,a));
 return item?rail.position(item.t):rail.home
}
export function railReleased(lane,a,old){
 const {rail,m}=lane;
 if(!rail||!a.qty||!a.size||a.size===1)return;
 const until=rail.finish(a);
 if(old<until-eps&&a.t>=until-eps)m.tray.back={from:rail.last(a).dock,t:old-until}
}

// A cutoff can occur while the arm is at the CMM. Keep its serial in
// the pickup queue. Only the first pocket can own the gripper, and the
// belt waits for the last placement, even at fast forward or on reload.
export function advanceRail(lane,elapsed,delta){
 const {rail,m,pending}=lane,t=m.tray;
 let used=0;
 if(t.back){
   used=Math.min(delta,travel(rail,t.back)-t.back.t);
   t.back.t+=used;
   if(t.back.t>=travel(rail,t.back)-eps)t.back=null
 }
 const head=pending[0];
 if(t.back||t.loads.some(a=>riding(rail,a)||!a.waiting&&a.t<.43-eps))return Infinity;
 while(t.picks.length){
   const pick=t.picks[0];
   if(head&&pick.n>head.n)break;
   // During this tick a newly scheduled cutoff has a negative time
   // measured from the beginning of the simulation interval.
   if(pick.t<0){
     used=Math.max(used,-pick.t-(elapsed-delta));
     if(used>delta+eps)return Infinity;
     pick.t=0
   }
   const spend=Math.min(seatingSeconds-pick.t,Math.max(0,delta-used));
   pick.t+=spend;used+=spend;
   if(pick.t<seatingSeconds-eps)return Infinity;
   t.picks.shift()
 }
 return head?Math.max(-head.t,elapsed-delta+used):Infinity
}
export function outfeedPockets(m,waiting){
 const {picks,count}=m.tray;
 const qty=waiting?.qty??count;
 const pending=waiting?picks.filter(a=>a.n<=waiting.n).length:picks.length;
 const phase=pending?picks[0].t:null;
 const behind=pending-Number(phase>=gripEnd);
 return {phase,behind,seated:qty-behind,visible:qty-pending+Number(pending>0)}
}
