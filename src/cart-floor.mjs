import {machineSize} from './sizes.mjs';
import {bayZ,millTender,millRail,swissRobot} from './handling.mjs';
import {mx,out,stageX} from './floor.mjs';

// Global X along the cell and local Z from its machine centre, in metres.
// The push handle trails the top tray by 1.05 m. A rail guard leaves the
// wider aisle behind the fence open, with the tool chests on the far side.
export const cartBayZ=m=>millRail(m)||swissRobot(m)?2.72:millTender(m)&&!m.route.length?1.34:1.81;
const finalX=m=>stageX(m.route.length-1,m.route.length,m);
// A rail leaves no way past a parked cart if this is the final bay
// against the end wall. Put the handle beyond the last fence post.
export const tightRail=(p,m)=>cartBayZ(m)>2&&p?.bays.at(-1)===m&&
  p.depth*.1524-bayZ(p,p.bays.length-1)<3.56;
export function cartPickupX(m,p){
 const x=mx+machineSize(m).w/2;
 const stop=m.route.length?finalX(m):1.18;
 if(tightRail(p,m))return m.route.length?stop+1.997:x+2.518;
 return Math.max(stop,x+(millTender(m)?2.07:1.16))
}

// Long lines need a little more room in the aisle beside the last
// fixture. Move the sampling bench outboard and face it along the bay.
export const sampleX=p=>p.shop.transport==='cart'?8.52:out+.829;
export const cartAisleX=p=>p.bays.reduce((x,m)=>m.route.length?Math.max(x,finalX(m)+1.14):x,out);

// The launch rollers and all in-cell transfers stay with the machine.
// View and Walk use the very same extents as the rendered frame.
export function cellRollers(p,m){
 const start=mx+machineSize(m).w/2;
 if(p?.shop?.transport!=='cart')return [start,out-.383];
 const stop=m.route.length?finalX(m)+.56:
   start+(swissRobot(m)||millTender(m)||m.tray?.size>1?1.207:.814);
 return [start,stop]
}
