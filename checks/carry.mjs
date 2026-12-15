import assert from 'node:assert/strict';
import {Vector3} from 'three';
import './people-floor.mjs';
import {unit,initial,insert} from '../src/shop.mjs';
import {emptyFloor} from '../src/shops.mjs';
import {features,seat} from '../src/probing.mjs';
import {finishDefaults} from '../src/ops.mjs';
import {workpiece} from '../src/inspection.js';
import {transferArm} from '../src/swiss-arm.js';
import {person} from '../src/people.js';
import {carryPose} from '../src/carry.js';
import {routePlan} from '../src/process-route.mjs';
import {millSlot} from '../src/carts.mjs';

const close=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' differs from '+b);
const point=o=>o.getWorldPosition(new Vector3());
for(const kind of ['swiss','mill','five'])for(const robot of [true,false]){
 const p=emptyFloor(initial());p.shop.transport='cart';
 insert(p,unit(kind,1));
 const m=p.bays[0];
 m.route=['wash','cmm'];m.finishing=m.route.map(finishDefaults);m.auto=robot;
 const {z,rail,times,delivery,reject}=routePlan(p,m,0);
 const {round,x}=features(m);
 const arm=robot?transferArm(rail.home,rail.end,z,()=>{},round?0:x):null;
 const who=robot?null:person(1);
 const left=robot?arm.root.getObjectByName(round?'Left OD pad':'Left plate jaw'):who.root.children[3];
 const right=robot?arm.root.getObjectByName(round?'Right OD pad':'Right plate jaw'):who.root.children[10];
 // Run complete approach, pickup, carry, insertion, release and return
 // strokes at full scale. Check both far and near pockets on the cart.
 for(const [j,pass] of [...times.map(v=>v.pass),delivery,delivery,reject].entries()){
   assert.equal(pass.robot,robot);
   m.job=j%3;
   const base=seat+features(m).base,o=workpiece(m);
   const from=[pass.fromX,base,z];
   const to=pass===delivery?(round?[pass.toX+.03,.921,z+.68]:millSlot(p,m,j===2?2:9)):
     pass===reject?[pass.toX-.215-(robot?.032:.064),.921,z-(robot?.032:.064)]:[pass.toX,base,z];
   let prior,prev,contacts=0;
   for(let i=0;i<=(pass.end-pass.start)*60;i++){
     const t=pass.start+i/60;
     const {motion:q,operator}=carryPose(m,pass,t,from,to,o);
     if(arm){
       arm.move(q.carriage);arm.pose(q.tcp,q.grip,q.radius,q.turn);
       close(arm.carriage.position.x,rail.position(t,pass===reject))
     }else{
       operator(who,t);
       for(const index of [5,12])assert(who.root.children[index].scale.y<1.10,'Arm overextended')
     }
     const r=point(right),l=point(left);
     if(prior)assert(Math.max(prior.distanceTo(r),prev.distanceTo(l))<.09,'Abrupt wrist motion');
     prior=r;prev=l;
     close(o.scale.distanceTo(new Vector3(1,1,1)),0);
     close(o.payload.position.length(),0);
     if(t<pass.close||t>pass.release){
       const support=t<pass.close?from:to;
       close(o.partCenter(new Vector3(),0,0).distanceTo(new Vector3(...support)),0);
       continue
     }
     contacts++;
     const center=o.partCenter(new Vector3(),0,round?.8:.5);
     const pinch=robot||!round?r.clone().lerp(l,.5):r;
     close(pinch.distanceTo(center),0);
     if(robot)close(r.distanceTo(l),2*o.gripRadius)
   }
   assert(contacts>60)
 }
}
console.log('PASS · one-to-one plate and Swiss transfers, whole arm and hand paths, pocket and cart contacts');
