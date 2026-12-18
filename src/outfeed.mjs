// Seconds at 1×. A manual bin stays on the side shelf until its
// operator has seated the last part and set it on the rollers.
export const seatingSeconds=2.4,exchangeSeconds=3.45,returnSeconds=1.05;
export const gripStart=1.11,gripEnd=1.80,pickupSlots=6;
// A separated tray is filled at the finished end of the cell. The first
// queued cutoff owns the robot (or tender) for its whole local route.
export const pieceRoute=m=>!!(m.tray&&(m.tray.size>1&&m.route.length||m.tray.picks.some(a=>a.h!=null)));
// Reserve a return slot for the part at IPQC, even while it is off the rack.
export const pickupCount=m=>(m.tray?.picks.length??0)+(m.tray?.buffer?.length??0);
// The discharge shelf is separate from the six-position cutoff rack.
// A later cycle cannot release another piece into a full shelf.
export const shelfLimit=m=>m.tray?.size>1?4:m.kind==='turn'||m.kind==='swiss'?60:12;
export function shelfFull(m){
 const limit=shelfLimit(m);
 if(!m.tray)return m.done-(m.conveyor?.sent??m.done)>=limit;
 return m.tray.loads.length>=limit&&m.tray.loads.filter(a=>a.waiting).length>=limit
}
export const rackFull=m=>pickupCount(m)>=pickupSlots||shelfFull(m);
export const shelfOffset=.627,rollerOffset=.566;
// First pickup cup relative to the cell outfeed. Sampling and tray
// filling must agree on which side of the chute receives the cutoff.
export function cutoffCup(m){
 const single=pieceRoute(m);
 const rackOnly=!single&&m.tray.size===1&&!m.tray.loads.some(a=>a.size>1);
 const manualBin=!m.auto&&!single&&!rackOnly;
 return {single,rackOnly,manualBin,x:single?0:manualBin?-.24:-.235,z:manualBin?shelfOffset:0}
}
export const binInHand=m=>!m.auto&&!!m.tray&&(
  m.tray.settle>1e-8||m.tray.loads.some(a=>!a.routed&&a.size>1&&(a.waiting||a.t<exchangeSeconds-1e-8))
);
