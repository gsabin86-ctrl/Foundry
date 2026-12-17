import {workerFor,hours,onShift} from './presence.mjs';
// Shop time is minutes since the start of day one. Staffed shifts are
// contiguous, so only the overnight gap can trigger a cold start.
export {hours,onShift};
export const finishStaffed=(m,j)=>!!m.finishing?.[j]?.staffed;
export const finishReady=(s,m,j)=>!finishStaffed(m,j)||(s.personnel?.flex?
 !!workerFor({shop:s},'finish:'+m.id+':'+j):m.finishing[j].assigned&&onShift(s));
// A shared machinist can cut the next piece, then walk to its finishing
// station. The conveyor holds work at that station while it is unstaffed.
export const finishBlocked=(s,m)=>!s.personnel?.flex&&m.route.some((k,j)=>!finishReady(s,m,j));
export const warmupSeconds=15*60;
export const lightsOut=m=>m.auto&&m.lights&&!m.finishing?.some(f=>f?.staffed);
export const poweredDown=(s,m)=>!onShift(s)&&!lightsOut(m);

// Day one opens ready to work. Using the shop clock keeps paused and
// reopened layouts at the same point in the spindle cycle.
const restartDay=s=>s.minutes>=1440&&hours(s)<24;
export const warmWindow=s=>restartDay(s)&&s.minutes%1440<warmupSeconds/60;
export const warming=(s,m)=>m.kind!=='jet'&&warmWindow(s)&&!lightsOut(m);
export const warmRemaining=(s,m)=>warming(s,m)?warmupSeconds-s.minutes%1440*60:0;
export const cuttingHours=(s,m)=>lightsOut(m)?24:hours(s)-(m.kind!=='jet'&&restartDay(s)?warmupSeconds/3600:0);
