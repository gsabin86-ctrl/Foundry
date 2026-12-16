import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {floor} from './people-floor.mjs';
import {defaultDemo,sawPickupFloor} from '../src/shops.mjs';
import {tag} from '../src/shop.mjs';
import {sawBay,sawOrders,sawStation,sawLayout} from '../src/drive.mjs';
import {sawCycle} from '../src/saw.mjs';
import {blankSeat} from '../src/blank-pallet.js';
import {crewPath} from '../src/crew-path.mjs';

const pos=o=>o.getWorldPosition(new Vector3());
const near=(x,y)=>assert(Math.abs(x-y)<1e-6,x+' vs '+y);
let samples=0;
for(const p of [defaultDemo(),sawPickupFloor()]){
 const scene=floor(p),line=p.shop.line,s=sawLayout(p),i=sawBay(p);
 const who=scene.world.getObjectByName('Saw operator');
 const slide=scene.world.getObjectByName('Saw loading slide');
 const hands=[3,10].map(j=>({hand:who.children[j],arm:who.children[j+2]}));
 const orders=sawOrders(p),rack=sawStation(p,orders[0]);
 if(i){
   const exit=crewPath(p,'saw',orders[0].id,{})[1][1];
   assert(exit-s.z-.36>.29&&rack.z-.52-exit>.29,'Worker path through the saw lane');
   // Moving the last pallet away from its saw must keep both in the shop.
   const short={...p,depth:20*(i+2),bays:p.bays.slice(0,i+1)};
   const last=sawStation(short,orders[0]);
   assert(last.z+.52<short.depth*.1524);
   assert(last.z-.52-sawLayout(short).z-.36>.76)
 }
 for(const m of orders){
   line.sawId=m.id;line.haul=null;line.sawLoad=false;
   const part=scene.world.getObjectByName('Saw takeoff '+tag(m));
   const rack=sawStation(p,m);
   for(const k of [0,109,119]){
     m.stock.cut=k;
     let prev,contact=0;
     for(let j=-240;j<=300;j++){
       const u=j/300;
       line.cutTime=sawCycle(line,m)-5+5*u;
       for(const update of scene.sim)update(line.cutTime);
       assert(who.visible&&part.visible);
       if(prev)assert(who.position.distanceTo(prev)<1.7/60,'Return walk too fast');
       prev=who.position.clone();
       if(i&&who.position.x>s.x-.52){
         assert(who.position.z>s.z+.47&&who.position.z<rack.z-.6,'Operator crosses the rack or the outfeed')
       }
       for(const {hand,arm} of hands){
         assert(arm.scale.y<1.08,'Saw wrist stretched to reach the shelf');
         if(u<.117||u>.54)continue;
         const fingers=new Vector3(0,0,-1).applyQuaternion(hand.quaternion);
         const forearm=new Vector3(0,-1,0).applyQuaternion(arm.quaternion);
         assert(fingers.angleTo(forearm)<.18,'Wrist turned away from the forearm');
         // The palm has 21 mm of padding. Check actual hand poses in
         // the blank frame while it rotates and rises to either tier.
         const grip=part.worldToLocal(pos(hand));
         near(Math.abs(i?grip.z:grip.x),.021+(i?.09:.062));
         assert(Math.abs(grip.y)<.031&&Math.abs(i?grip.x:grip.z)<.06,'Lost the blank');
         contact++
       }
       if(u>=.54&&u<.89){
         assert(slide.visible);
         near(slide.position.x,part.position.x);
         near(slide.position.z,part.position.z);
         near(slide.position.y+.023,part.position.y)
       }
       samples++
     }
     assert(contact>230);
     const [dx,dy,dz]=blankSeat(m,k);
     near(part.position.x,rack.x-dx);near(part.position.z,rack.z-dz);near(part.position.y,rack.y+dy);
     near(who.position.x,s.operatorX);near(who.position.z,s.operatorZ)
   }
 }
}
console.log('PASS · '+samples+' saw poses, both rack orientations and tiers, hand contacts, release and pedestrian clearance');
