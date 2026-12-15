import {cartonSeat} from './carton-fit.mjs';
import {ft,out,pitch} from './shop.mjs';
import {packingCount,padZ,boxCount,sendAt,outsourceActive} from './shipping.mjs';
import {sortX,stopZ,palletX,palletBase} from './sort-motion.mjs';

// Local +Z is the operator side of the desk. Keep the first row on the
// near side of the shipping belt, then use the opposite edge of that belt.
export const packZ=p=>-p.depth*ft/2+pitch/2;
const firstX=8.48,minPitch=1.90,wallInset=1.80;
const returnX=9.43,returnWidth=.70,turnZ=4.41,rowStart=5.89,rowPitch=2.20;
function header(p){
 const n=packingCount(p)+Number(outsourceActive(p)),span=p.width*ft/2-wallInset-firstX;
 const cols=Math.min(Math.max(1,n),1+Math.floor(span/minPitch));
 const margin=Math.min(.64,.3*(span-(cols-1)*minPitch));
 const step=cols>1?Math.min(2.55,(span-margin)/(cols-1)):0;
 return {cols,start:firstX+margin,step,extra:Math.max(0,n-2*cols)}
}

// Reserve the first near-side column for a shared, staffed bench facing
// the purple conveyor. The two routes have separate, opposite outlets.
export const vendor=3.55;
export function packingSpot(p,index){
 const {cols,start,step}=header(p),Z=packZ(p);
 if(index===-1)return {x:start,z:Z+vendor-.95,yaw:Math.PI,overflow:false};
 if(outsourceActive(p))index++;
 if(index>=2*cols){
   return {x:returnX+.86,z:Z+rowStart+(index-2*cols)*rowPitch,yaw:Math.PI/2,overflow:true}
 }
 const near=index<cols;
 return {x:start+(index%cols)*step,z:Z+(near?.95:-.95),yaw:near?0:Math.PI,overflow:false}
}

export function outsourcePath(p){
 const {x,z}=packingSpot(p,-1),belt=packZ(p)+vendor;
 return [[x-.21,z],[x-.21,belt],[p.width*ft/2+.33,belt]]
}

// The east wall bank moves as a unit. Leave room to walk around the end
// of the return conveyor and behind the seats, even at the minimum width.
export function amenityShift(p){
 const {extra}=header(p);
 return extra?extra*rowPitch+.53:0
}

// The transfer fits between the outsourcing belt and the pedestrian strip.
// Return already sealed cartons to the northbound rollers past the QC spur.
export function packingBelts(p){
 const {extra}=header(p);
 if(!extra)return [];
 const Z=packZ(p),z=Z+turnZ,edge=z+returnWidth/2;
 const left=out+.447,right=returnX+returnWidth/2;
 const end=Z+rowStart+(extra-1)*rowPitch+.89;
 return [
   {x:(left+right)/2,z,w:right-left,d:returnWidth},
   {x:returnX,z:(edge+end)/2,w:returnWidth,d:end-edge}
 ]
}

export function cartonPath(p,index,pad,manual=false){
 const {x,z,yaw,overflow}=packingSpot(p,index),Z=packZ(p);
 const start=overflow?[x,z-.21]:[x+(yaw?-.21:.21),z];
 const path=overflow?[start,[returnX,start[1]],[returnX,Z+turnZ],[out,Z+turnZ],[out,Z]]:
   [start,[start[0],Z]];
 const elbow=p.width*ft/2+sortX,staging=Z+3.686+padZ(pad);
 if(manual)return [...path,[elbow,Z],[elbow,Z+3.686+stopZ]];
 return [...path,[elbow,Z],[elbow,staging],[elbow+1.752,staging]]
}
// The shared sort bench receives one sealed carton at 0.65 m/s.
const speed=.65;
export function sortTravel(p,index){
 const points=cartonPath(p,index,0,true);
 return points.slice(1).reduce((d,[x,z],i)=>d+Math.hypot(x-points[i][0],z-points[i][1]),0)/speed
}

// A compact transfer head lifts from the conveyor and sets the carton
// down in its own pallet column. X and Z are offsets from the staging pad.
export const pickupAt=.71;
export function setSorting(c,manual,assigned,wage){
 const t=c.sorter.trip;
 if(!manual&&t){
   if(t.time<=t.belt){
     // Both routes use the same belt up to the manual stop. A carton
     // waiting for staff can continue directly to the selected gantry.
     const v=c.lots.find(v=>v.pad===t.pad);
     v.close=sendAt+(1-sendAt)*pickupAt*t.time/(t.belt+(padZ(t.pad)-stopZ)/speed);
     c.sorter.trip=null
   }else assigned=true // Retain the outgoing clerk until the walk ends.
 }
 Object.assign(c.sorter,{manual,assigned,wage})
}
const blend=(a,b,u)=>a+(b-a)*u;
function stroke(t,a,b){
 const u=Math.max(0,Math.min(1,(t-a)/(b-a)));
 return u*u*(3-2*u)
}
export function palletStroke(a,v){
 const u=v?(v.close-sendAt)/(1-sendAt):0;
 const [dx,base,dz]=cartonSeat(a,boxCount(a));
 const rise=stroke(u,.758,.799),shift=stroke(u,.799,.876);
 const down=stroke(u,.876,.94),clear=stroke(u,.94,.968),home=stroke(u,.968,1);
 const x=blend(sortX,palletX+dx,shift),z=dz*shift;
 const y=.94+.29*rise+(palletBase+base-1.23)*down;
 const upper=y+(v?(v.open.height+17)/1000:0);
 const approach=stroke(u,.61,.7),engage=stroke(u,pickupAt,.758)*(1-clear);
 return {x,y,z,railX:blend(sortX,x,1-home),railZ:blend(-.595,z,approach*(1-home)),tip:blend(1.659,upper,engage)}
}
