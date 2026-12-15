// Shop time is minutes since the start of day one. Staffed shifts are
// contiguous, so only the overnight gap can trigger a cold start.
export const hours=s=>s.shifts*s.shiftHours;
export const onShift=s=>s.minutes%1440<hours(s)*60;
export const finishStaffed=(m,j)=>!!m.finishing?.[j]?.staffed;
export const finishReady=(s,m,j)=>!finishStaffed(m,j)||(m.finishing[j].assigned&&onShift(s));
export const finishBlocked=(s,m)=>m.route.some((k,j)=>!finishReady(s,m,j));
export const warmupSeconds=15*60;
export const lightsOut=m=>m.auto&&m.lights&&!m.finishing?.some(f=>f?.staffed);
export const poweredDown=(s,m)=>!onShift(s)&&!lightsOut(m);

// Day one opens ready to work. Using the shop clock keeps paused and
// reopened layouts at the same point in the spindle cycle.
const restartDay=s=>s.minutes>=1440&&hours(s)<24;
export const warmWindow=s=>restartDay(s)&&s.minutes%1440<warmupSeconds/60;
export const warming=(s,m)=>warmWindow(s)&&!lightsOut(m);
export const warmRemaining=(s,m)=>warming(s,m)?warmupSeconds-s.minutes%1440*60:0;
export const cuttingHours=(s,m)=>lightsOut(m)?24:hours(s)-(restartDay(s)?warmupSeconds/3600:0);
