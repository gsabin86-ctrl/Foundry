import {seatingSeconds,gripEnd} from './outfeed.mjs';
import {ease,interpolate} from './transfer.mjs';

const eps=1e-8;
const travel=(home,from)=>.32+Math.abs(from-home)/1.85;
// The carriage follows one loose part to its destination.
// Mill pallets arrive from a separate tending arm. Start the second rail
// .485 m beyond its guard line, leaving room for the .38 m track end.
export function railPlan(start,times,first,mill=false,delivery,reject,exitX){
 if(delivery){
   const home=start+(mill?.855:.31),moves=[...times.map(v=>v.pass),delivery];
   let prev=home;
   for(const [j,pass] of moves.entries()){
     pass.fromDock=prev;
     pass.toDock=Math.max(home,(times[j]?.x??exitX)-.28);
     if(times[j])times[j].dock=pass.toDock;
     prev=pass.toDock
   }
   if(reject)reject.fromDock=reject.toDock=times[first].dock;
   const last=a=>a.h&&reject?reject:delivery;
   const finish=a=>last(a).end;
   const returnAt=delivery.end+travel(home,prev);
   function position(t,held=false){
     if(held&&reject&&t>=reject.start)return reject.toDock;
     for(const pass of moves){
       if(t<pass.start)return pass.fromDock;
       if(t<pass.end)return interpolate(pass.fromDock,pass.toDock,pass.transit(t))
     }
     return interpolate(prev,home,ease(t,delivery.end,returnAt))
   }
   return {home,end:Math.max(...moves.map(v=>v.toDock)),mill,returnAt,finish,position,individual:true,
     last:a=>({dock:last(a).toDock})}
 }
 // A Swiss with no local processes only needs the pickup position.
 const home=start+.31;
 return {home,end:home,mill,returnAt:0,finish:()=>0,position:()=>home,last:()=>null}
}
// A second plate may sit on the discharge rollers at t=0 while
// its predecessor still owns the arm or the carriage is returning.
export const riding=(rail,a)=>!a.waiting&&(!rail.mill||a.t>0)&&a.t<rail.finish(a)-eps;
export function carriageX(rail,state){
 const back=state.back;
 if(back)return interpolate(back.from,rail.home,ease(back.t,0,travel(rail.home,back.from)));
 if(rail.individual&&!rail.mill){
   const pick=state.picks[0];
   return pick?rail.position(pick.t,pick.h):rail.home
 }
 const item=(rail.mill?state.items:state.loads).find(a=>riding(rail,a));
 return item?rail.position(item.t,item.h):rail.home
}
export function railReleased(lane,a,old){
 const {rail,m}=lane;
 if(lane.single||!rail||!rail.mill&&(!a.qty||!a.size||a.size===1))return;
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
 if(picks[0]?.h!=null)return {phase:null,behind:picks.length,seated:count,visible:count};
 const qty=waiting?.qty??count;
 const pending=waiting?picks.filter(a=>a.n<=waiting.n).length:picks.length;
 const phase=pending?picks[0].t:null;
 const behind=pending-Number(phase>=gripEnd);
 return {phase,behind,seated:qty-behind,visible:qty-pending+Number(pending>0)}
}
