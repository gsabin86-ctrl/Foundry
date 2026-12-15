import {seatingSeconds,gripEnd} from './outfeed.mjs';
import {ease,interpolate} from './transfer.mjs';

const eps=1e-8;
const travel=(home,from)=>.32+Math.abs(from-home)/1.85;
// The carriage follows one load as far as its last automatic operation.
// Mill pallets arrive from a separate tending arm. Start the second rail
// .485 m beyond its guard line, leaving room for the .38 m track end.
export function railPlan(start,times,first,mill=false){
 const home=start+(mill?.855:.31),stops=times.filter(v=>v.handle);
 let prev=home,depart=0;
 for(const v of stops){
   v.from=prev;v.depart=depart;v.dock=mill?Math.max(home,v.x-.28):v.x-.28;
   prev=v.dock;depart=v.stop-.27
 }
 const last=a=>a.h&&first>=0?times[first]:stops.at(-1);
 const finish=a=>mill||a.size>1?last(a)?.stop??0:0;
 const release=stops.at(-1)?.stop??0;
 const returnAt=mill?release+travel(home,prev):0;
 function position(t){
   for(const v of stops){
     if(t<v.stop-.27)return interpolate(v.from,v.dock,ease(t,v.depart,v.begin+.27))
   }
   return mill?interpolate(prev,home,ease(t,release,returnAt)):prev
 }
 return {home,end:prev,finish,position,last,mill,returnAt}
}
// A second mill pallet may sit on the discharge rollers at t=0 while
// its predecessor still owns the arm or the carriage is returning.
export const riding=(rail,a)=>!a.waiting&&(!rail.mill||a.t>0)&&a.t<rail.finish(a)-eps;
export function carriageX(rail,state){
 const back=state.back;
 if(back)return interpolate(back.from,rail.home,ease(back.t,0,travel(rail.home,back.from)));
 const item=(rail.mill?state.items:state.loads).find(a=>riding(rail,a));
 return item?rail.position(item.t):rail.home
}
export function railReleased(lane,a,old){
 const {rail,m}=lane;
 if(!rail||!rail.mill&&(!a.qty||!a.size||a.size===1))return;
 const until=rail.finish(a);
 const state=rail.mill?lane.state:m.tray;
 if(old<until-eps&&a.t>=until-eps)state.back={from:rail.last(a).dock,t:old-until}
}
export function backSeconds(rail,state){
 return state.back?Math.max(0,travel(rail.home,state.back.from)-state.back.t):Infinity
}
export function returnHome(rail,state,delta){
 if(!state.back)return 0;
 const left=backSeconds(rail,state);
 if(left<=delta+eps)state.back=null;
 else state.back.t=Math.max(0,state.back.t+delta);
 return Math.min(delta,left)
}

// A cutoff can occur while the arm is at the CMM. Keep its serial in
// the pickup queue. Only the first pocket can own the gripper, and the
// belt waits for the last placement, even at fast forward or on reload.
export function advanceRail(lane,elapsed,delta){
 const {rail,m,pending}=lane,t=m.tray;
 let used=returnHome(rail,t,delta);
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
