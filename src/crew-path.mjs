import {machineSize} from './sizes.mjs';
import {bayZ} from './handling.mjs';
import {sawBay,sawLayout,roundStock,barStand,millDock} from './drive.mjs';

// The front of each cell opens onto a common aisle. Walk around the
// pallet or magazine stand before joining that aisle. Units are metres.
const aisle=-6.977,pace=1.35;
function approach(p,id,w){
 const i=id==='saw'?sawBay(p):p.bays.findIndex(m=>m.id===id);
 if(i<0){
   // Muster near the receiving counter, clear of the paths to the drums.
   const n=w?p.shop.personnel.workers.indexOf(w):0;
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
   const {w,d}=machineSize(m),x=-1.37+w/2-.46;
   const exit=z+barStand.z+.807;
   return [[x,z+d/2+.902],[x,exit],[aisle,exit]]
 }
 // Manual mill tending begins and ends at the blank tray.
 return [[millDock.x,z+.81],[millDock.x,z+1.168],[aisle,z+1.168]]
}
export function crewPath(p,from,to,w){
 const route=approach(p,from,w).concat(approach(p,to,w).reverse());
 return route.filter(([x,z],j)=>!j||x!==route[j-1][0]||z!==route[j-1][1])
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
function facing(p,id){
 if(id===null)return Math.PI;
 if(id==='saw')return sawBay(p)===0?-.673:-Math.PI/2;
 return 0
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
 const [x,z]=approach(p,w.at,w)[0];
 if(w.to==null)return {x,z,yaw:facing(p,w.at),walk:0,stride:0};
 const route=crewPath(p,w.at,w.to,w);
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
     yaw=face(facing(p,w.at),yaw,t/.28);
     yaw=face(facing(p,w.to),yaw,(end-t)/.28);
     return {x:x+dx*left/length,z:z+dz*left/length,yaw,
       walk:d/1.23,stride:Math.min(1,t/a,(end-t)/a)}
   }
   left-=length
 }
 return {x,z,yaw:0,walk:0,stride:0}
}
