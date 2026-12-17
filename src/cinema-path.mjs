import {ft,center,mx,out,raw,installed} from './shop.mjs';
import {facilityLayout,officeCount} from './facility-layout.mjs';
import {apronBounds} from './apron.mjs';
import {doorZ} from './handling.mjs';
import {roundStock,sawBay,sawLayout} from './drive.mjs';
import {packingSpot,packZ} from './pack-layout.mjs';
import {qcActive} from './qc.mjs';
import {stagingPads,padZ} from './shipping.mjs';
import {crewPose} from './crew-path.mjs';

const half=Math.PI/2;
const mix=(a,b,u)=>a+(b-a)*u;
const ease=u=>u*u*(3-2*u);
export function featuredWorker(p){
 const crew=p.shop.personnel?.workers||[];
 return crew.find(w=>!w.dedicated&&w.to!=null)||crew.find(w=>!w.dedicated)||crew[0]
}

// The timeline is in seconds of screen time. Line and close-up occur in
// pairs so that a tour of a new layout visits every machine in bay order.
export function itinerary(p){
 const shots=[];
 const add=(key,label,seconds,line=null)=>shots.push({key,label,seconds,line});
 const count=p.bays.length;
 add('orbit','Shop sweep',13);
 add('inbound','Receiving',9);
 if(sawBay(p)>=0)add('saw','Bandsaw',8);
 if(featuredWorker(p))add('machinist','Machinist',15);
 if(count){
   add('lift','Forklift',12);
   if(count>1)add('aisle','Stock aisle',Math.max(10,2.5*count));
   for(const line of p.bays.keys()){
     add('line','Follow line',15,line);
     add('cell','Cell close-up',9,line)
   }
   if(qcActive(p))add('qc','Final inspection',9);
   add('packing','Packing',8)
 }
 if(officeCount(p))add('offices','Front office',10);
 add('shipping','Shipping',10);
 add('overhead','Overhead',14);
 return shots
}
export function advanceShot(shots,index,t,dt,auto){
 const cycle=auto?shots.reduce((n,s)=>n+s.seconds,0):shots[index].seconds;
 t+=dt%cycle;
 while(t>=shots[index].seconds){
   t-=shots[index].seconds;
   if(auto)index=(index+1)%shots.length
 }
 return {index,t}
}

// Aim in metres. For shots beneath the ceiling keep the physical camera
// on the aisle and widen the lens for a portrait screen. For aerial shots
// vary altitude instead. This keeps low shots out of adjacent machinery.
export function cinemaPose(p,shot,t,aspect,subject,selected=0){
 const i=shot.line??selected;
 const w=p.width*ft,d=p.depth*ft,north=-d/2,west=-w/2;
 const first=center(p,0),last=center(p,p.bays.length-1),z=center(p,i);
 const u=Math.min(1,Math.max(0,t/shot.seconds)),a=ease(u),s=.56*u+.44*a;
 const along=(from,to)=>mix(from,to,s),Z=packZ(p);
 const shotAt=(x,y,z,yaw,angle,distance,fov,extra)=>({
   x,y,z,yaw,angle,distance,fov,...extra
 });
 function aerial(x,y,z,yaw,angle,height,width,fov=39,extra){
   const span=Math.max(height,width/aspect);
   return shotAt(x,y,z,yaw,angle,span/(2*Math.tan(Math.PI*fov/360)),fov,extra)
 }
 function dolly(x,y,z,cx,cy,cz,fov){
   const horizontal=Math.hypot(cx-x,cz-z);
   return shotAt(x,y,z,Math.atan2(cx-x,cz-z),Math.atan2(cy-y,horizontal),
     Math.hypot(horizontal,cy-y),Math.min(83,fov+Math.max(0,1.4-aspect)*29),{interior:true})
 }
 switch(shot.key){
 case 'orbit':{
   const len=Math.max(0,last-first);
   return aerial(-.83,1,north+7.1+Math.min(8,len*.38)+along(1.3,-.65),
     along(-.63,.36),along(.56,.86),along(18.2,14.1),along(23,17),38)
 }
 case 'inbound':
   return dolly(west+.72,1.92,Z+.12,west+along(7.26,5.66),along(3.74,2.26),Z+along(1.84,-.92),52);
 case 'saw':{
   const saw=sawLayout(p);
   return aerial(saw.x+.22,1,saw.z+along(-2.87,.35),along(1.79,1.12),along(.67,.53),4.38,5.3,46)
 }
 case 'lift':{
   // Track the physical carriage, including empty returns. A fixed compass
   // direction avoids swinging the camera through a complete U-turn.
   const {x=raw,z=Z,a=0,l=0}=subject||{};
   return aerial(x+.55*Math.cos(a),.86+l*.32,z+.55*Math.sin(a),
     along(-.48,.29),1.035,6.78,7.18,44)
 }
 case 'machinist':{
   const {x,z}=subject||crewPose(p,featuredWorker(p));
   return aerial(x,1,z,along(-.52,.37),.884,4.62,4.37,42)
 }
 case 'aisle':{
   const cz=along(last+1.32,first+1.83);
   return dolly(raw+1.78,1.19,cz-4.91,raw-.32,3.83,cz,54)
 }
 case 'line':{
   // The camera traverses the actual lane from its material entrance to
   // the outbound conveyor. Ease toward the center of the cell, then rise.
   const lift=Math.sin(Math.PI*s);
   return aerial(along(raw+.72,out-.09),1,z+.12,along(-.51,.28),
     .876-.313*lift,6.11-2.21*lift,7.6-2.91*lift,43)
 }
 case 'cell':{
   const m=p.bays[i],robot=!roundStock(m)&&m.auto;
   const span=installed(m).d;
   if(robot)return aerial(mx+along(-2.96,.05),1.19,z+1.26,along(.67,.14),.815,4.45,4.17,46);
   return dolly(mx+along(-.47,.24),1.37,z+span*.31,mx+along(-1.72,1.18),along(2.68,2.06),z+2.83,
      Math.min(70,50+span*6))
 }
 case 'qc':
   return aerial(along(2.26,4.86),1.15,Z+2.39,along(-.23,.2),along(.82,.62),3.97,4.34,41);
 case 'packing':{
   const m=p.bays[i],k=m.outside?-1:p.bays.slice(0,i).filter(b=>!b.outside).length;
   const {x,z,yaw}=packingSpot(p,k);
   return aerial(x,1.086,z,yaw+Math.PI+along(-.43,.36),.672,2.59,2.74,35,{foreground:1.29})
 }
 case 'offices':{
   const rooms=facilityLayout(p).offices,first=rooms[0],last=rooms.at(-1);
   const z=along(first.z-.12,last.z-.56);
   return aerial(first.x-.16,1.13,z,along(-.67,-1.03),along(.79,.93),along(3.62,4.68),4.68,43)
 }
 case 'shipping':{
   const row=padZ(stagingPads(p)-1);
   return aerial(w/2+2.99,.94,doorZ(p)+along(-1.35,Math.max(1,row-.96)),
     along(1.32,.887),along(.57,.804),7.55,8.37,43)
 }
 case 'overhead':{
   // Orthographic projection keeps both long and short shops to scale.
   const site=apronBounds(p),total=site.east-site.west;
   const start=site.north,end=Math.max(d/2,site.south),depth=end-start;
   // Rotate the plan when the long side fits better along the other edge.
   const upright=Math.max(depth,total/aspect),rotated=Math.max(total,depth/aspect);
   const height=Math.min(upright,rotated)*along(1.26,1.055);
   return shotAt((site.east+site.west)/2,0,(start+end)/2,0,half,185,0,{height,roll:rotated<upright?-half:0})
 }
 default:throw Error('Unknown tour shot')
 }
}
