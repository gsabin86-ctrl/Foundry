import {machineSize} from './sizes.mjs';
import {bayZ,doorZ,home,swissRobot,millRail,millTender} from './handling.mjs';
import {sawBay,sawLayout,roundStock,barStand,millDock} from './drive.mjs';
import {ft,mx,out,positions,gateZ,stageX,labEntry} from './floor.mjs';
import {packZ,packExit,packingBelts} from './pack-layout.mjs';
import {packLanes} from './shipping.mjs';
import {sortX,sortZ} from './sort-motion.mjs';
import {qcActive} from './qc.mjs';

// The front of each cell opens onto a common aisle. Walk around the
// pallet or magazine stand before joining that aisle. Units are metres.
const aisle=-6.977,pace=1.35,patrol=out+1.676;
const west=0,north=1,south=2,overflow=3,east=4;
export function barHome(p,m){
 const {w,d}=machineSize(m);
 // A cell tender and a loader can now be two different people. Leave
 // the control position free, and start both cart and bar moves here.
 return p.shop.personnel?.flex?[barStand.x+2.565,d/2+.79]:[mx+w/2-.46,d/2+.902]
}
function production(p,id,w){
 const i=id==='saw'?sawBay(p):p.bays.findIndex(m=>m.id===id);
 if(i<0){
   // Muster near the receiving counter, clear of the paths to the drums.
   const n=Math.max(0,p.shop.personnel?.workers.indexOf(w)??0);
   const x=-6.376+.60*(n%7),z=-p.depth*.1524+4.298-.53*Math.floor(n/7);
   if(n>=42){
     const xx=-6.376+.60*((n-42)%4),zz=-p.depth*.1524+5.93+.53*Math.floor((n-42)/4);
     return [[xx,zz],[aisle,zz]]
   }
   return [[x,z],[aisle,z]]
 }
 const z=bayZ(p,i);
 if(id==='saw'){
   const {operatorX:x,operatorZ:y}=sawLayout(p);
   const exit=Math.min(z+3.178,p.depth*.1524-.258);
   return [[x,y],[x,exit],[aisle,exit]]
 }
 const m=p.bays[i];
 if(roundStock(m)){
   const {w,d}=machineSize(m),x=mx+w/2-.46;
   const exit=z+barStand.z+.807;
   return [[x,z+d/2+.902],[x,exit],[aisle,exit]]
 }
 // Manual mill tending begins and ends at the blank tray.
 return [[millDock.x,z+.81],[millDock.x,z+1.168],[aisle,z+1.168]]
}

// Each post leads out to a pedestrian aisle. The last point is a common
// junction. crewPath trims the common stretch so coworkers do not retrace
// their steps when moving between two stations in the same department.
function station(p,id,w){
 if(typeof id!=='string'||id==='saw'){
   const yaw=id==null?Math.PI:id==='saw'?sawBay(p)===0?-.673:-Math.PI/2:0;
   return {path:production(p,id,w),yaw}
 }
 const Z=packZ(p),front=Z+4.196,edge=p.width*ft/2;
 if(id==='driver'){
   const z=doorZ(p),x=home-.165;
   return {yaw:-Math.PI/2,path:[[x,z+.016],[x,z+.934],[aisle,z+.934]]}
 }
 if(id==='qc:0'){
   const z=Z+gateZ,x=out+positions.direct,door=labEntry(qcActive(p));
   return {path:[[x,z+.704],[x,z+1.081],[door,z+1.081],[door,front],[aisle,front]]}
 }
 if(id==='sort'){
   const z=doorZ(p)+sortZ;
   return {zone:south,path:[[edge+sortX,z],[edge-.439,z],[edge-.439,Z+2.47]]}
 }
 const [kind,key,j]=id.split(':'),num=Number(key);
 if(kind==='pack'){
   const i=key==='outside'?-1:Math.max(0,packLanes(p).findIndex(m=>m?.id===num));
   const {yaw,seat,row,path}=packExit(p,i);
   if(row===2)path.push([edge-.439,path.at(-1)[1]]);
   return {yaw,zone:row<0?north:row===2?overflow:south,path:[seat,...path]}
 }
 const i=p.bays.findIndex(m=>m.id===num),m=p.bays[i],z=bayZ(p,i);
 if(!m)return station(p,null,w);
 if(kind==='round')return {yaw:Math.PI/2,zone:east,path:[[out+.829+.704,z],[patrol,z]]};
 if(kind==='finish'){
   const x=stageX(+j,m.route.length,m);
   // A rail servicing a later automatic station passes the operator's
   // normal loading face. Walk up to the opposite side in that case.
   const far=(swissRobot(m)||millRail(m))&&m.route.some((_,k)=>k>+j&&!m.finishing?.[k]?.staffed);
   const side=far?-1:1;
   const exit=far&&!i?front:Math.min(p.depth*ft/2-.186,z+side*(far?3.168:millTender(m)?3.206:2.928));
   const path=[[x,z+side*1.172]];
   // Bypass the row of tool cabinets across from the finishing stations.
   const bypass=far?5.984:.812;
   if(far||!millRail(m)&&!swissRobot(m))path.push([x,z+side*1.682],[bypass,z+side*1.682],[bypass,exit]);
   else path.push([x,exit]);
   path.push([aisle,exit]);
   return {yaw:far?Math.PI:0,path}
 }
 // Service automated mills from outside the guard, beside the shuttle.
 if(kind==='coolant'&&millTender(m))return {yaw:-Math.PI/2,path:[[-6.421,z],[aisle,z]]};
 const [x,d]=kind==='bar'?barHome(p,m):[mx,machineSize(m).d/2+.652];
 const exit=z+barStand.z+.807;
 return {path:[[x,z+d],[x,exit],[aisle,exit]]}
}

// Walk around the rollers through the shipping and outsourcing doors.
// The warehouse aisle connects to the far side of packing behind the
// metrology room. A shorter return around the last machine is possible
// if its robot guard leaves room before the end wall.
function passage(p,a,b){
 const first=a.zone??west,last=b.zone??west;
 if(first===last)return [];
 if(first>last)return passage(p,b,a).reverse();
 const Z=packZ(p),edge=p.width*ft/2,E=edge-.439;
 const path=[];
 if(first===west&&last===east){
   const end=bayZ(p,p.bays.length-1)+(millTender(p.bays.at(-1))?3.23:2.928);
   if(end<p.depth*ft/2-.1)return [[aisle,end],[patrol,end]]
 }
 if(first===west){
   const front=Z+4.196;
   path.push([aisle,front]);
   if(p.bays.some(m=>!m.outside&&m.assembly)||p.shop.shipping.lots.some(v=>v.hold)){
     // The assembly hold occupies the short passage behind QC. Use
     // the utility aisle behind the coolant pallets and air receiver.
     path.push([-2.74,front],[-2.74,Z-1.555],[-1.85,Z-1.555],[-1.85,Z-1.961],[6.36,Z-1.961])
   }else path.push([.063,front],[.063,Z+.765],[4.38,Z+.765],[4.38,Z-1.54],[6.36,Z-1.54]);
   path.push([6.36,Z-2.47])
 }
 if(first<=north&&last>north){
   path.push([E,Z-2.47],[E,Z-1.093],[edge+1.912,Z-1.093],[edge+1.912,Z+1.056],[E,Z+1.056],[E,Z+2.47])
 }
 if(first<=south&&last>south){
   path.push([E,Z+2.47],[E,Z+2.674],[edge+.43,Z+2.674],[edge+.43,Z+4.424],[E,Z+4.424])
 }
 if(last===east){
   const run=packingBelts(p)[1],z=run?run.z+run.d/2+.46:Z+4.424;
   path.push([E,z],[patrol,z])
 }
 return path
}
function routeFor(p,a,b){
 const route=a.path.concat(passage(p,a,b),b.path.reverse());
 const result=[];
 for(const point of route){
   const [x,z]=point;
   while(result.length>1&&((result.at(-1)[0]===x&&result.at(-2)[0]===x)||
     (result.at(-1)[1]===z&&result.at(-2)[1]===z)))result.pop();
   if(x!==result.at(-1)?.[0]||z!==result.at(-1)?.[1])result.push(point)
 }
 return result
}
export function crewPath(p,from,to,w){
 return routeFor(p,station(p,from,w),station(p,to,w))
}
function span(route,i){
 const [x,z]=route[i], [a,b]=route[i-1];
 return Math.hypot(x-a,z-b)
}
function distance(route){
 let d=0;
 for(let i=1;i<route.length;i++)d+=span(route,i);
 return d
}
export function walkTime(p,w){
 return distance(crewPath(p,w.at,w.to,w))/pace+.24
}
function yawAt(route,i){
 const [x,z]=route[i-1],[a,b]=route[i];
 return Math.atan2(x-a,z-b)
}
function face(from,to,t){
 const a=Math.max(0,Math.min(1,t));
 const turn=Math.atan2(Math.sin(to-from),Math.cos(to-from));
 return from+turn*a*a*(3-2*a)
}
export function crewPose(p,w){
 const start=station(p,w.at,w),[x,z]=start.path[0];
 if(w.to==null)return {x,z,yaw:start.yaw??0,walk:0,stride:0};
 const finish=station(p,w.to,w),route=routeFor(p,start,finish);
 const total=distance(route),t=w.walk,end=w.travel;
 const a=Math.min(.24,end/2);
 const covered=t<a?t*t/(2*a):end-t<a?end-a-(end-t)**2/(2*a):t-a/2;
 const d=total*covered/(end-a);
 let left=d;
 for(let i=1;i<route.length;i++){
   const length=span(route,i);
   if(left<=length||i===route.length-1){
     const [x,z]=route[i-1],[u,v]=route[i],dx=u-x,dz=v-z;
     // Lead each corner with the shoulders, allowing 20 cm on each
     // side of the turn. End in the working pose of the new station.
     let yaw=yawAt(route,i);
     if(i>1){
       const b=Math.min(.2,length/2,span(route,i-1)/2);
       if(left<b)yaw=face(yawAt(route,i-1),yaw,.5+.5*left/b)
     }
     if(i<route.length-1){
       const b=Math.min(.2,length/2,span(route,i+1)/2);
       if(length-left<b)yaw=face(yaw,yawAt(route,i+1),.5-.5*(length-left)/b)
     }
     yaw=face(start.yaw??0,yaw,t/.28);
     yaw=face(finish.yaw??0,yaw,(end-t)/.28);
     return {x:x+dx*left/length,z:z+dz*left/length,yaw,
       walk:d/1.23,stride:Math.min(1,t/a,(end-t)/a)}
   }
   left-=length
 }
 return {x,z,yaw:0,walk:0,stride:0}
}
