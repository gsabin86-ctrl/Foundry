// Seconds at 1×. A manual bin stays on the side shelf until its
// operator has seated the last part and set it on the rollers.
export const seatingSeconds=2.4,exchangeSeconds=3.45,returnSeconds=1.05;
export const gripStart=1.11,gripEnd=1.80,pickupSlots=6;
// A separated tray is filled at the finished end of the cell. The first
// queued cutoff owns the robot (or tender) for its whole local route.
export const pieceRoute=m=>!!(m.tray&&(m.tray.size>1&&m.route.length||m.tray.picks.some(a=>a.h!=null)));
export const rackFull=m=>(m.auto||pieceRoute(m))&&m.tray?.picks.length>=pickupSlots;
export const shelfOffset=.627,rollerOffset=.566;
export const binInHand=m=>!m.auto&&!!m.tray&&(
  m.tray.settle>1e-8||m.tray.loads.some(a=>!a.routed&&a.size>1&&(a.waiting||a.t<exchangeSeconds-1e-8))
);
