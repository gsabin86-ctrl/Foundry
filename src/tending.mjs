import {roundStock} from './drive.mjs';
import {beltTime,depositTime,cycleSecond,millUnloadSeconds} from './transfer.mjs';

// Real shop seconds. A mill needs hands through loading, Cycle Start and
// the step clear of the pendant, then again as soon as the doors open.
// The bar programs include their own feed, cutoff and ejection.
const eps=1e-7;
const start=m=>roundStock(m)?1:15.6;
const end=m=>roundStock(m)?m.cycle:m.cycle-millUnloadSeconds;
export function freeCut(m,seconds=m.seconds){
 return !m.auto&&seconds>=start(m)-eps&&seconds<end(m)-eps
}
export function needsUnload(m){
 return !m.auto&&!roundStock(m)&&m.seconds>=end(m)-eps&&!(m.conveyor?.sent>m.done)&&m.seconds<cycleSecond(m,beltTime)-eps
}
export function tendingBoundary(m){
 if(m.auto)return Infinity;
 const a=start(m),b=end(m);
 if(b<=a)return Infinity;
 if(m.seconds<a-eps)return a-m.seconds;
 if(m.seconds<b-eps)return b-m.seconds;
 if(!roundStock(m)){
   const handoff=cycleSecond(m,depositTime);
   if(m.seconds<handoff-eps)return handoff-m.seconds;
   const drop=cycleSecond(m,beltTime);
   if(m.seconds<drop-eps)return drop-m.seconds
 }
 return Infinity
}

// If nobody is back yet, hold the return point at the window.
export const atWindow=m=>!roundStock(m)&&!m.auto&&m.seconds>=start(m)-eps&&m.seconds<=end(m)+eps;
export const windowX=spec=>.393+.21*(spec.w-2.62);
