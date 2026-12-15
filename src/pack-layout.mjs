import {cartonSeat} from './carton-fit.mjs';
import {ft,out,pitch} from './floor.mjs';
import {packingCount,packLanes,padZ,boxCount,sendAt,outsourceActive} from './shipping.mjs';
import {sortX,stopZ,palletX,palletBase} from './sort-motion.mjs';

// Local +Z is the operator side of the desk. Keep the first row on the
// near side of the shipping belt, then use the opposite edge of that belt.
export const packZ=p=>-p.depth*ft/2+pitch/2;
const firstX=8.48,minPitch=1.90,wallInset=1.80;
const returnX=9.43,returnWidth=.70,turnZ=4.41,rowStart=5.89,rowPitch=2.20;
// In a cart shop the overflow rollers stay entirely inside packing.
// Their northbound leg turns at a dedicated corner, clear of QC's hatch.
const cartTurn=8.31,cartLeft=cartTurn-.307;
function header(p){
 const carts=p.shop.transport==='cart',west=carts?9.615:firstX;
 const n=packingCount(p)+Number(outsourceActive(p)),span=p.width*ft/2-wallInset-west;
 const cols=Math.min(Math.max(1,n),1+Math.floor(span/minPitch));
 // Overflow desks need a southbound transfer beside the northbound QC
 // queue. Keep the existing column count and leave the door guards clear.
 if(n>2*cols){
   const halfDesk=.91,end=p.width*ft/2-.811-halfDesk;
   const start=Math.min(carts?west:8.89,end-(2*halfDesk+.001)*(cols-1));
   const bypass=carts?cartTurn:Math.min(out+.76,start-halfDesk-.309);
   return {cols,start,step:Math.min(2.55,(end-start)/(cols-1)),extra:n-2*cols,bypass}
 }
 const margin=Math.min(.64,.3*(span-(cols-1)*minPitch));
 const step=cols>1?Math.min(2.55,(span-margin)/(cols-1)):0;
 return {cols,start:west+margin,step,extra:0}
}

// Reserve the first near-side column for a shared, staffed bench facing
// the purple conveyor. The two routes have separate, opposite outlets.
export const vendor=3.55;
export function deliveryRuns(p){
 const Z=packZ(p),edge=p.width*ft/2;
 if(p.shop.transport!=='cart')return [[out-.44,edge,Z],[out+.43,edge,Z+vendor]];
 const runs=[];
 if(packingCount(p)){
   const {extra,start}=header(p);
   runs.push([extra?cartLeft:start-.87,edge,Z])
 }
 if(outsourceActive(p))runs.push([packingSpot(p,-1).x-.58,edge,Z+vendor]);
 return runs
}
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

// Each manual position has its own chair. Step out sideways to the
// service aisle, then follow it behind the guarding of the robot stations.
export function packExit(p,i){
 const Z=packZ(p),{x,z,yaw,overflow}=packingSpot(p,i);
 const seat=[x-.24*Math.cos(yaw)+.497*Math.sin(yaw),z+.24*Math.sin(yaw)+.497*Math.cos(yaw)];
 if(i<0)return {yaw,seat,row:1,path:[[x+.62,z-.5],[x+1.14,z-.5],[x+1.14,Z+2.47]]};
 if(overflow)return {yaw,seat,row:2,path:[[x+.5,z+.62],[x+1.39,z+.62]]};
 const row=yaw?-1:1;
 return {yaw,seat,row,path:[[x-.62*row,z+.5*row],[x-.62*row,Z+row*2.47]]}
}
export function packerRoute(p,from,to){
 const cross=p.width*ft/2-.42;
 const start=packExit(p,from),finish=packExit(p,to),path=start.path;
 if(start.row!==finish.row){
   path.push([cross,path.at(-1)[1]],[cross,finish.path.at(-1)[1]])
 }
 path.push(...finish.path.reverse());
 let length=0;
 const legs=[];
 for(let j=1;j<path.length;j++){
   const [x,z]=path[j-1],[a,b]=path[j],span=Math.hypot(a-x,b-z);
   if(span<1e-6)continue;
   legs.push({x,z,a,b,span,begin:length,yaw:Math.atan2(x-a,z-b)});
   length+=span
 }
 const pace=1.35,rise=.55,seconds=length/pace+2*rise;
 const turn=(a,b,k)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k;
 return {seconds,pose(progress){
   const time=progress*seconds,d=Math.min(length,Math.max(0,(time-rise)*pace));
   const leg=legs.find(v=>v.begin+v.span>=d)||legs.at(-1),i=legs.indexOf(leg);
   const {x,z,a,b,begin,span}=leg,u=(d-begin)/span;
   const endStop=time<rise?start:finish;
   const seated=Math.max(0,1-Math.min(time,seconds-time)/rise);
   let yaw=leg.yaw;
   if(i&&d-begin<.2)yaw=turn(yaw,legs[i-1].yaw,.5-(d-begin)/.4);
   if(legs[i+1]&&begin+span-d<.2)yaw=turn(yaw,legs[i+1].yaw,.5-(begin+span-d)/.4);
   yaw=turn(yaw,endStop.yaw,seated);
   const [sx,sz]=endStop.seat;
   return {x:(x+(a-x)*u)*(1-seated)+sx*seated,z:(z+(b-z)*u)*(1-seated)+sz*seated,
     yaw,squat:.25*seated,walk:d/1.23,stride:Math.min(1,d/.17,(length-d)/.17)}
 }}
}

export function outsourcePath(p){
 const {x,z}=packingSpot(p,-1),belt=packZ(p)+vendor;
 return [[x-.21,z],[x-.21,belt],[p.width*ft/2+.33,belt]]
}

// A loose piece enters the blue cart at local X = -.71. The carton
// leaves the opposite side of the desk on its own transfer (cartonPath).
export function loosePath(p,m,gateZ=2.19,holdZ=.76){
 const Z=packZ(p),belt=Z+(m.outside?vendor:0);
 const path=m.outside?[[out,belt]]:[[out,Z+gateZ]];
 if(!m.outside&&m.assembly)return [...path,[out,Z+holdZ],[out-2.61,Z+holdZ]];
 const lane=m.outside?-1:Math.max(0,packLanes(p).findIndex(v=>v?.id===m.id));
 const {x,z,yaw,overflow}=packingSpot(p,lane);
 if(!m.outside)path.push([out,Z]);
 if(overflow){
   const {bypass}=header(p);
   return [...path,[bypass,Z],[bypass,Z+turnZ],[returnX,Z+turnZ],[returnX,z+.71],[x,z+.71]]
 }
 const cart=x-.71*Math.cos(yaw);
 return [...path,[cart,belt],[cart,z]]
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
 const {extra,bypass}=header(p);
 if(!extra)return [];
 const Z=packZ(p),z=Z+turnZ,edge=z+returnWidth/2;
 const carts=p.shop.transport==='cart',left=carts?cartLeft:out+.447,right=returnX+returnWidth/2;
 const span=carts?turnZ-returnWidth/2-.447:vendor-.894;
 const end=Z+rowStart+(extra-1)*rowPitch+.89;
 return [
   {x:(left+right)/2,z,w:right-left,d:returnWidth},
   {x:returnX,z:(edge+end)/2,w:returnWidth,d:end-edge},
   // In a cart shop this return is independent of the vendor rollers.
   {x:(left+bypass+.307)/2,z:Z+.447+span/2,w:bypass+.307-left,d:span}
 ]
}

export function cartonPath(p,index,pad,manual=false){
 const {x,z,yaw,overflow}=packingSpot(p,index),Z=packZ(p);
 const start=overflow?[x,z-.21]:[x+(yaw?-.21:.21),z];
 const turn=p.shop.transport==='cart'?cartTurn:out;
 const path=overflow?[start,[returnX,start[1]],[returnX,Z+turnZ],[turn,Z+turnZ],[turn,Z]]:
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
