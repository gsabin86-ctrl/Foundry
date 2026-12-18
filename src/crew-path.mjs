import {machineSize} from './sizes.mjs';
import {atWindow,windowX} from './tending.mjs';
import {cutoffCup} from './outfeed.mjs';
import {blankSource,walkProgress,ease} from './transfer.mjs';
import {bayZ,doorZ,swissRobot,millRail,millTender} from './handling.mjs';
import {liftPose,parkedLift,cab} from './lift-pose.mjs';
import {sawBay,sawLayout,roundStock,barStand,barStation,millDock} from './drive.mjs';
import {ft,mx,out,positions,gateZ,stageX,labEntry} from './floor.mjs';
import {packZ,packExit,packingBelts} from './pack-layout.mjs';
import {packLanes} from './shipping.mjs';
import {sortX,sortZ} from './sort-motion.mjs';
import {qcActive} from './qc.mjs';
import {cartAisleX,cartBayZ,cartPickupX,tightRail,sampleX} from './cart-floor.mjs';
import {cartHome,cartPose} from './cart-path.mjs';
import {cellSpots} from './tool-layout.mjs';
import {isOffice,deskIndex} from './office.mjs';
import {facilityLayout} from './facility-layout.mjs';

// The front of each cell opens onto a common aisle. Walk around the
// pallet or magazine stand before joining that aisle. Units are metres.
const aisle=-6.977,pace=1.35,patrol=out+1.676;
const west=0,north=1,south=2,overflow=3,east=4;
export function barHome(p,m){
 const {w,d}=machineSize(m);
 // A cell tender and a loader can now be two different people. Leave
 // the control position free, and start both cart and bar moves here.
 return p.shop.personnel?.flex?[barStand.x+2.565,barStation(m).passage?1.9:d/2+.79]:[mx+w/2-.46,d/2+.902]
}
function barExit(m,x,z,d){
 const {passage}=barStation(m);
 if(!passage){
   const exit=z+barStand.z+.807;
   return [[x,z+d],[x,exit],[aisle,exit]]
 }
 // Go past the twin's controls before turning into the narrow side
 // passage. An independent loader already starts at its entrance.
 const corner=barStand.x+2.565;
 return [[x,z+d],[corner,z+d],[corner,z+passage],[aisle,z+passage]]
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
   const {operatorX:x,operatorZ:y,z:blade}=sawLayout(p);
   // Cross between the roller stop and the saw pallet. Going around
   // the far end of the new shelf would take people through the rack.
   const exit=i?blade+.78:Math.min(z+3.36,p.depth*.1524-.258);
   return [[x,y],[x,exit],[aisle,exit]]
 }
 const m=p.bays[i];
 if(roundStock(m)){
   const {w,d}=machineSize(m),x=mx+w/2-.46;
   return barExit(m,x,z,d/2+.902)
 }
 if(!m.auto){
   const [x,,pick]=blankSource(m),exit=z+machineSize(m).d/2+.902;
   return [[mx+x,z+pick+.416],[mx+x,exit],[aisle,exit]]
 }
 return [[millDock.x,z+.81],[millDock.x,z+1.168],[aisle,z+1.168]]
}

// The first step on a staffed Swiss inspection trip ends within reach
// of the cutoff. The cup stays occupied until the hand actually closes.
const takeSeconds=.74;
export function sampleCup(m,z){
 const cup=cutoffCup(m);
 // Stand on the open side of the chute and turn toward the cup. The
 // same grip straight ahead would put the operator's head in the pendant.
 const yaw=.78,grip=.154,stand=.539,reach=(stand-grip*Math.sin(yaw))/Math.cos(yaw);
 return {x:mx+machineSize(m).w/2+.305+cup.x,z:z+cup.z,single:cup.single,
   yaw,grip,stand,reach,offset:reach*Math.sin(yaw)-grip*Math.cos(yaw)}
}

// The sample, calipers and worker share this datum. The employee keeps the
// chosen bench through the check and the walk away, even after a save.
export function roundStation(p,i,w){
 const m=p.bays[i],key='round:'+m.id;
 if((w?.to===key?w.nextLocalRound:w?.localRound)&&!m.auto&&!millRail(m)){
   const table=cellSpots(p,i).find(s=>s.type==='table');
   if(table&&(p.shop.transport!=='cart'||Math.abs(cartPickupX(m,p)-table.x)>=.86))
     return {x:table.x,z:table.z+.078,yaw:table.yaw,local:true}
 }
 return {x:sampleX(p),z:bayZ(p,i),yaw:p.shop.transport==='cart'?0:Math.PI/2,local:false}
}

// Only machinists have a second station. Compare actual walking routes
// from the current post, keeping the aisle bench for dedicated inspectors.
export function preferCellBench(p,w,key){
 const id=Number(key.slice(6)),i=p.bays.findIndex(m=>m.id===id);
 if(i<0||!w.tasks.includes(id))return false;
 const trip={...w,to:key,nextLocalRound:true};
 if(!roundStation(p,i,trip).local)return false;
 const local=walkTime(p,trip);
 trip.nextLocalRound=false;
 return local<=walkTime(p,trip)
}

// Each post leads out to a pedestrian aisle. The last point is a common
// junction. crewPath trims the common stretch so coworkers do not retrace
// their steps when moving between two stations in the same department.
function post(p,id,w){
 if(typeof id!=='string'||id==='saw'){
   if(typeof id==='number'){
     const i=p.bays.findIndex(m=>m.id===id),m=p.bays[i];
     if(m&&atWindow(m)){
       const spec=machineSize(m),x=windowX(spec),z=bayZ(p,i)+spec.d/2;
       return {yaw:.7*Math.atan2(x+.133,spec.d/2+.448),
         path:[[mx+x,z+.648],[mx+x,z+.902],[aisle,z+.902]]}
     }
   }
   const yaw=id==null?Math.PI:id==='saw'?sawBay(p)===0?-.673:-Math.PI/2:0;
   return {path:production(p,id,w),yaw}
 }
 const Z=packZ(p),front=Z+4.196,edge=p.width*ft/2;
 if(isOffice(id)){
   const {offices}=facilityLayout(p),desk=offices[deskIndex(id,offices.length)];
   if(!desk)return post(p,null,w);
   const {seat,door:[x,z],yaw}=desk;
   return {yaw,zone:east,path:[seat,[seat[0],z],[x-.56,z],[patrol,z]]}
 }
 if(id==='driver'){
   // Trips return to FL-01 before releasing the operator. A replacement
   // for an interrupted trip must board at the stopped cab, even outside.
   const leaving=w?.at===id&&w.to!=null;
   const {x,z,a}=leaving?parkedLift(p):liftPose(p),c=Math.cos(a),s=Math.sin(a);
   const X=x+cab.x*c,Z0=z+cab.x*s,stepX=X-.934*s,stepZ=Z0+.934*c;
   const path=[[X-cab.z*s,Z0+cab.z*c],[stepX,stepZ]],yaw=-Math.PI/2-a;
   if(x>edge){
     path.push([edge+1.912,stepZ],[edge+1.912,Z+1.056],[edge-.439,Z+1.056],[edge-.439,Z+2.47]);
     return {yaw,zone:south,path}
   }
   if(x< -edge||z< -p.depth*ft/2){
     const gate=p.shop.line.haul?Z:doorZ(p);
     if(z< -p.depth*ft/2)path.push([-edge-4.35,stepZ]);
     path.push([path.at(-1)[0],gate],[aisle,gate])
   }else path.push([aisle,stepZ]);
   return {yaw,path}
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
 if(!m)return post(p,null,w);
 if(kind==='cart'){
   const pose=cartPose(p,m);
   return {yaw:pose.yaw+(pose.turn||0),path:[cartHome(p,m)],pose}
 }
 if(kind==='round'){
   const {x,z:datum,yaw,local}=roundStation(p,i,w);
   if(!local)return {yaw,zone:east,path:yaw?[[x+.704,z],[patrol,z]]:[[x,z+.704]]};
   // Approach from the fixture side of the parked cart. The operator
   // turns to face the granite, opposite the direction of the line.
   const edge=mx+machineSize(m).w/2+.36,cross=z+1.166;
   const origin=production(p,m.id,w);
   const cup=m.tray&&w.at===num&&w.to===id&&!w.stop?sampleCup(m,z):null;
   return {yaw,local:num,cup,path:[[x,datum-.704],[x,cross],[edge,cross],[edge,origin[0][1]],...origin]}
 }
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
   const cross=z+side*(!far&&p.shop.transport==='cart'?1.166:1.682);
   if(far||!millRail(m)&&!swissRobot(m))path.push([x,cross],[bypass,cross],[bypass,exit]);
   else path.push([x,exit]);
   path.push([aisle,exit]);
   return {yaw:far?Math.PI:0,path}
 }
 // Service automated mills from outside the guard, beside the shuttle.
 if(kind==='coolant'&&millTender(m))return {yaw:-Math.PI/2,path:[[-6.421,z],[aisle,z]]};
 const [x,d]=kind==='bar'?barHome(p,m):[mx,machineSize(m).d/2+.652];
 return {path:barExit(m,x,z,d)}
}
function station(p,id,w){
 const stop=w&&(id===w.at?w.stop:id===w.to?w.pick:null);
 if(stop){
   const i=p.bays.findIndex(m=>m.id===stop.id);
   if(i>=0){
     const z=bayZ(p,i),{x}=stop,spec=machineSize(p.bays[i]);
     const edge=mx+spec.w/2+.36,front=z+spec.d/2+.902;
     return {id,stop,path:[[x,z+.794],[x,z+1.16],[edge,z+1.16],[edge,front],[aisle,front]]}
   }
 }
 return {...post(p,id,w),id}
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
// In a cart shop the east side of production is open all the way to
// the QC door. Follow the operator face past the local rollers. On a
// guarded line use the strip beyond the fence, or the rear service face.
function cartExit(p,s){
 const Z=packZ(p),front=Z+4.196,lane=cartAisleX(p),dock=out+.19;
 const [x,z]=s.path[0],{id,path,zone}=s;
 if(zone===east)return [...path,[lane,z]];
 if(id==='qc:0')return [...path.slice(0,-1),[dock,front]];
 if(zone===overflow){
   const run=packingBelts(p)[1],end=run.z+run.d/2+.46;
   return [...path,[path.at(-1)[0],end],[lane,end]]
 }
 if(zone===south&&packingBelts(p).length){
   // The return spur blocks the near side of packing in a deep shop.
   return [...path,...passage(p,s,{zone:north}),[dock,Z-2.47]]
 }
 if(zone===north||zone===south)return [...path,[dock,path.at(-1)[1]]];
 const [kind,key]=String(id).split(':'),num=typeof id==='number'?id:Number(key);
 const i=p.bays.findIndex(m=>m.id===num),m=p.bays[i];
 if(s.pose&&z<Z+5.3)return path;
 if(s.local)return [path[0],path[1],[lane,path[1][1]]];
 if(m&&(!millTender(m)||kind==='cart'||kind==='finish')){
   const base=bayZ(p,i),exit=base+cartBayZ(m);
   if(s.yaw===Math.PI)return [[x,z],[x,base-1.682],[lane,base-1.682]];
   // Pass a parked deck on the fixture side for manual cells, or on
   // the cabinet side where the sliding robot occupies the fixture face.
   const rail=cartBayZ(m)>2,tight=tightRail(p,m);
   const turn=base+(tight?1.665:rail?3.34:1.166);
   const handle=cartPickupX(m,p)-1.05;
   if(kind==='finish'&&x>handle&&!tight)return [[x,z],[x,base+1.166],[lane,base+1.166]];
   return [[x,z],[x,exit],[handle,exit],[handle,turn],[lane,turn]]
 }
 return [...path,[aisle,front],[dock,front]]
}
function openPath(p,a,b){
 const left=cartExit(p,a),right=cartExit(p,b);
 const [x]=left.at(-1),[u]=right.at(-1);
 if(x!==u){
   const Z=packZ(p),turn=[[out+.19,Z+4.66],[cartAisleX(p),Z+5.37]];
   left.push(...(x===out+.19?turn:turn.reverse()))
 }
 return trim(left.concat(right.reverse()))
}
function trim(route){
 const result=[];
 for(const point of route){
   const [x,z]=point;
   while(result.length>1&&((result.at(-1)[0]===x&&result.at(-2)[0]===x)||
     (result.at(-1)[1]===z&&result.at(-2)[1]===z)))result.pop();
   if(x!==result.at(-1)?.[0]||z!==result.at(-1)?.[1])result.push(point)
 }
 return result
}
// Leave shoulder room at the end of the longer magazine, including
// trips between other stations that pass the twin along the west aisle.
function routeFor(p,a,b){
 const path=stationRoute(p,a,b);
 for(let j=1;j<path.length;j++){
   const a=path[j-1],b=path[j];
   if(a[0]!==aisle||b[0]!==aisle)continue;
   const lo=Math.min(a[1],b[1])-.9,hi=Math.max(a[1],b[1])+.9;
   if(p.bays.some((m,i)=>barStation(m).passage&&bayZ(p,i)>lo&&bayZ(p,i)<hi))a[0]=b[0]=-7.44
 }
 return path
}
function stationRoute(p,a,b){
 if(b.cup){
   const cross=b.path[1],pick=[b.cup.x+b.cup.offset,b.cup.z+b.cup.stand];
   return [a.path[0],...trim([pick,...(Math.abs(pick[1]-cross[1])>.001?[[pick[0],cross[1]]]:[]),cross,b.path[0]])]
 }
 if(a.local||b.local){
   const [table,from]=a.local?[a,b]:[b,a],key=table.local;
   let path;
   if(from.stop?.id===key||String(from.id).startsWith('finish:'+key+':')){
     const [x,z]=from.path[0];
     path=[...table.path.slice(0,2),[x,table.path[1][1]],[x,z]]
   }else if(from.id===key||from.id==='bar:'+key||from.id==='coolant:'+key){
     const [x,z]=from.path[0];
     path=[...table.path.slice(0,4),[x,table.path[3][1]],[x,z]]
   }
   if(path)return trim(table===a?path:path.reverse())
 }
 if(isOffice(a.id)&&isOffice(b.id)){
   // The west doors share a hallway. Stay next to the offices when
   // changing desks instead of going back out to the production aisle.
   return trim(a.path.slice(0,-1).concat(b.path.slice(0,-1).reverse()))
 }
 // A staffed finishing bench shares the mill's front aisle. Avoid
 // going via the warehouse when tending both sides of the same cell.
 const [mill,bench]=typeof a.id==='number'?[a,b]:[b,a];
 if(!mill.stop&&!bench.stop&&String(bench.id).startsWith('finish:'+mill.id+':')&&bench.yaw===0){
   const m=p.bays.find(v=>v.id===mill.id);
   if(m&&!roundStock(m)&&!m.auto&&!millRail(m)){
     const [x,z]=bench.path[0],edge=mx+machineSize(m).w/2+.36;
     const local=[...mill.path.slice(0,2),[edge,mill.path[1][1]],[edge,z],[x,z]];
     return trim(mill===a?local:local.reverse())
   }
 }
 // A handoff ends at the receiving fixture. Follow the clear side
 // of the line directly to the next pick, panel, or pallet shuttle.
 if(a.stop||b.stop){
   const [u,v]=a.stop?[a,b]:[b,a];
   const key=u.stop.id,[x,z]=v.path[0];
   let local;
   if(v.stop?.id===key||String(v.id).startsWith('finish:'+key+':')){
     local=[...u.path.slice(0,2),[x,u.path[1][1]],[x,z]]
   }else if(v.id===key){
     local=[...u.path.slice(0,-1),[x,u.path[3][1]],[x,z]]
   }
   if(local)return trim(a.stop?local:local.reverse())
 }
 const carts=p.shop.transport==='cart';
 // Keep the west aisle available for short trips between neighbours.
 // Bring the walker to the actual handle even after the cart has moved.
 if(carts&&(a.pose||b.pose||a.zone===east||b.zone===east))return openPath(p,a,b);
 const normal=trim(a.path.concat(passage(p,a,b),b.path.slice().reverse()));
 if(!carts)return normal;
 const open=openPath(p,a,b);
 return distance(open)<distance(normal)-1e-6?open:normal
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
 const a=station(p,w.at,w),b=station(p,w.to,w);
 return distance(routeFor(p,a,b))/pace+.24+(b.cup?.24+takeSeconds:0)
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
 if(w.to==null)return {x,z,yaw:start.yaw??0,walk:start.pose?.walk??0,stride:start.pose?.stride??0};
 const finish=station(p,w.to,w),route=routeFor(p,start,finish);
 let t=w.walk,end=w.travel;
 if(finish.cup){
   const length=span(route,1),arrive=length/pace+.24,leave=arrive+takeSeconds;
   if(t<leave){
     const u=walkProgress(t,0,arrive),[px,pz]=route[1];
     const lift=ease(t,arrive+.29,leave),yaw=finish.cup.yaw*ease(u,.46,1)*(1-lift);
     return {x:x+(px-x)*u,z:z+(pz-z)*u,yaw,walk:u*length/1.23,
       stride:.62*Math.sin(Math.PI*u),cup:finish.cup,
       reach:ease(t,arrive-.2,arrive+.24),lift}
   }
   t-=leave;end-=leave;route.shift()
 }
 const total=distance(route);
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
     // Turn into the cab during the climb, before reaching for the wheel.
     yaw=face(start.yaw??0,yaw,t/(w.at==='driver'?cab.climbSeconds:.28));
     yaw=face(finish.yaw??0,yaw,(end-t)/(w.to==='driver'?cab.climbSeconds:.28));
     return {x:x+dx*left/length,z:z+dz*left/length,yaw,
       walk:d/1.23,stride:Math.min(1,t/a,(end-t)/a)}
   }
   left-=length
 }
 return {x,z,yaw:0,walk:0,stride:0}
}
