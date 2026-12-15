import assert from 'node:assert/strict';
import {productionLayout,unit,insert} from '../src/shop.mjs';
import {out,mx,stageX,labEntry} from '../src/floor.mjs';
import {machineSize} from '../src/sizes.mjs';
import {sharedCrewFloor} from '../src/shops.mjs';
import {onePerson} from '../src/task-catalog.mjs';
import {crewPose,crewPath,walkTime} from '../src/crew-path.mjs';
import {packZ,deliveryRuns,packingBelts} from '../src/pack-layout.mjs';
import {cartAisleX,cartBayZ,cartPickupX,sampleX,cellRollers} from '../src/cart-floor.mjs';
import {cartTrip,cartHome} from '../src/cart-path.mjs';
import {bayZ} from '../src/handling.mjs';

const close=(a,b)=>assert(Math.abs(a-b)<1e-7);
const p=sharedCrewFloor(),[mill,swiss]=p.bays;
const trip=(at,to)=>walkTime(p,{at,to});
p.shop.transport='belt';
const round='round:'+mill.id,pack='pack:'+mill.id,cart='cart:'+mill.id;
const inspection=trip(mill.id,round),shipping=trip('qc:0',pack);
assert.equal(cellRollers(p,mill)[1],out-.383);
p.shop.transport='cart';
assert(trip(mill.id,round)<inspection);
assert(trip('qc:0',pack)<shipping);
assert(crewPath(p,'qc:0',pack).some(([x,z])=>x===labEntry(true)&&z>packZ(p)+3.838));
assert(crewPath(p,'qc:0',pack).every(([x])=>x>0&&x<p.width*.1524));
assert(crewPath(p,mill.id,cart).every(([x])=>x<=cartPickupX(mill)));
assert.equal(crewPose(p,{at:round}).x,sampleX(p));
assert(cellRollers(p,mill)[1]<cartPickupX(mill));

// Even the longest manual cell has an open walking lane at the end.
for(const m of [mill,swiss]){
 for(let n=0;n<=5;n++){
   m.route=['grind','deburr','blast','coat','grind'].slice(0,n);
   m.finishing=m.route.map(()=>({staffed:true}));
   const [start,end]=cellRollers(p,m),lane=cartAisleX(p);
   close(start,mx+machineSize(m).w/2);
   if(n)assert(end>stageX(n-1,n,m)+.5);
   assert(lane-end>.49&&sampleX(p)-lane>.8);
   const path=crewPath(p,m.id,'round:'+m.id);
   assert(path.some(([x,z])=>x===lane&&Math.abs(z-bayZ(p,p.bays.indexOf(m)))>1))
 }
}

// The route ends at the moving handle, including a reversed empty trip.
for(const [from,to] of [[-1,mill.route.length],[mill.route.length,-1]]){
 const drive=cartTrip(p,mill,from,to);
 for(let step=0;step<=12;step++){
   const elapsed=drive.duration*step/12,pose=drive.at(elapsed);
   mill.cart={from,to,elapsed};
   const w=crewPose(p,{at:cart});
   close(w.x,pose.hx);close(w.z,pose.hz);close(w.yaw,pose.yaw+pose.turn);
   assert.deepEqual(crewPath(p,'qc:0',cart).at(-1),cartHome(p,mill))
 }
}

// Cross-trained workers keep access to all desks, including overflow,
// without walking along any of the rollers that still carry cartons.
const shop=productionLayout();
shop.width=80;shop.shop.transport='cart';
for(let i=0;i<3;i++)assert(insert(shop,unit('mill',shop.next)));
shop.shop.shipping.sorter.manual=true;
const person=onePerson(shop).workers[0];
assert(packingBelts(shop).length>0);
const footprints=packingBelts(shop);
for(const [left,right,z] of deliveryRuns(shop)){
 assert(left>cartAisleX(shop)+.30);
 footprints.push({x:(left+right)/2,z,w:right-left,d:.894})
}
shop.bays.forEach((m,i)=>{
 const [left,right]=cellRollers(shop,m),z=bayZ(shop,i);
 footprints.push({x:(left+right)/2,z,w:right-left,d:.916},
   {x:cartPickupX(m,shop),z:z+cartBayZ(m),w:1.01,d:.64})
});
const gap=(a,b,x)=>Math.max(Math.min(a,b)-x,x-Math.max(a,b));
for(const from of person.tasks)for(const to of person.tasks){
 if(from===to)continue;
 const route=crewPath(shop,from,to,person);
 assert.deepEqual(route,crewPath(shop,to,from,person).reverse());
 assert(route.every(([x,z])=>Number.isFinite(x+z)&&Math.abs(z)<shop.depth*.1524));
 for(let i=1;i<route.length;i++){
   const [x,z]=route[i-1],[u,v]=route[i];
   for(const b of footprints)assert(gap(x,u,b.x)>b.w/2+.15||gap(z,v,b.z)>b.d/2+.15,
     'Blocked aisle from '+from+' to '+to)
 }
 const w={at:from,to},goal=crewPose(shop,{at:to});
 w.walk=w.travel=walkTime(shop,w);
 const end=crewPose(shop,w);
 close(end.x,goal.x);close(end.z,goal.z)
}
// The final guard can leave barely a cart width against the wall.
// Its handle belongs beyond the last post so an employee can reach it.
const last=shop.bays.at(-1);
last.auto=true;last.route=['grind','coat','optical','blast','cmm'];last.finishing=[];
const [handle]=cartHome(shop,last),lastPost=stageX(4,5,last)+.587;
assert(handle>lastPost+.25);
assert(cartPickupX(last,shop)<=cartAisleX(shop)+1.02);
console.log('PASS · open cart aisles, moving handles, local transfer lengths and crew paths to packing and inspection');
