import {machineSize} from './sizes.mjs';

// Shared by travel times and the 3-D scene. Keep the geometry independent
// of shop creation and dispatch so station lookups can run during startup.
export const ft=.3048,pitch=20*ft,raw=-8.15,out=6.8,mx=-1.37;
export const positions={direct:-1.286,optical:-2.804,cmm:-4.129},quarantine=-5.311;
export const gateZ=2.19,holdZ=.76;
export const labWest=full=>full?.647:3.396;
export const labEntry=full=>labWest(full)+.968;
// A 4.60 m table leaves room for four stations and a clear outfeed.
export const maxStages=m=>m.kind==='jet'?4:5;
export function stageX(i,n,m){
 const first=(n===5?3.79:3.409)-(n-1)*.609;
 if(!m||n<(m.kind==='jet'?3:4)||!['five','mill','jet'].includes(m.kind))return first+i*1.218;
 // Keep the first station beyond the outfeed landing and robot guard.
 const x=Math.max(first,mx+machineSize(m).w/2+.73+.575+.04);
 return x+i*Math.min(1.218,(6.52-x)/(n-1))
}
