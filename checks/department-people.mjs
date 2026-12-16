import assert from 'node:assert/strict';
import {Box3,Group,Vector3} from 'three';
import {initial,insert,unit,center} from '../src/shop.mjs';
import {defaultDemo} from '../src/shops.mjs';
import {sampleX} from '../src/cart-floor.mjs';
import {syncShift,workerFor} from '../src/shift-roster.mjs';
import {sortPose} from '../src/sort-motion.mjs';
import {qualityDepartment} from '../src/quality.js';
import {waste} from '../src/yard.js';

// Use the real Build scene callbacks. The canvas stubs only draw labels.
const p=initial(),s=p.shop,q=s.shipping.sorter;
Object.assign(s,{shifts:1,shiftHours:8,truck:'staffed'});
s.line.driver=true;s.qc.people=2;
Object.assign(q,{manual:true,assigned:true});
syncShift(p);
const world=new Group(),noop=()=>{},add=o=>{world.add(o);return o};
const scene={plan:p,sim:[],time:0,delta:.1,layers:{chips:true,flow:true},player:new Group()};
const moving=(o,f)=>{add(o);scene.sim.push(t=>f(o,t));return o};
globalThis.document={documentElement:{dataset:{}},createElement:()=>({getContext:()=>({
 fillRect:noop,fillText:noop,createRadialGradient:()=>({addColorStop:noop}),
 save:noop,restore:noop,translate:noop,rotate:noop,beginPath:noop,moveTo:noop,lineTo:noop,stroke:noop
})})};
waste(p,scene,add,moving,noop);
qualityDepartment(p,scene,add,moving,noop);
function verify(...posts){
 scene.time+=scene.delta;
 for(const fill of scene.binFills)fill();
 for(const update of scene.sim)update(scene.time);
 const people=[];
 world.traverseVisible(o=>{
   if(o.name==='Machinist'||o.name==='Lot sorter'||o.userData.workerId!=null){
     assert(o.userData.workerName);
     people.push(o.userData)
   }
 });
 const ids=new Set(people.map(a=>a.workerId));
 assert.equal(ids.size,people.length,'a worker appeared at two posts');
 assert.equal(ids.size,posts.length);
 for(const post of posts){
   const worker=workerFor(p,post);
   assert(worker&&people.some(a=>a.workerId===worker.id&&a.workerName===worker.name),post)
 }
}
verify('qc:0','qc:1','sort','driver');
// A mid-trip carton or a cycle preview must never summon a missing worker.
q.trip={pad:1,seat:0,size:[305,229,178],base:.32,time:5,belt:3};
assert(sortPose(q.trip).carton);
verify('qc:0','qc:1','sort','driver');
q.assigned=false;s.line.driver=false;syncShift(p);
verify('qc:0','qc:1');
s.minutes=480;scene.study={j:-4};scene.gateQC.pose();
verify();
s.minutes=1440;scene.study=null;q.assigned=true;s.line.driver=true;syncShift(p);
verify('qc:0','qc:1','sort','driver');
// A new turning center has a usable bench before the first assignment.
// Verify the real model as well as the selection and walk bounds in old
// shops without a second inspector and in shops with the task roster.
for(const plan of [initial(),defaultDemo()]){
 plan.shop.qc.people=1;
 for(const size of ['tc8','tcTwin'])assert(insert(plan,unit('turn',plan.next,0,size)));
 for(const transport of ['cart','belt']){
   plan.shop.transport=transport;
   const floor=new Group(),benches=new Map(),view={...scene,plan,sim:[]};
   const put=o=>{floor.add(o);return o},move=(o,f)=>{put(o);view.sim.push(t=>f(o,t));return o};
   qualityDepartment(plan,view,put,move,(x,z,w,d,h,id,label)=>{
     if(id?.startsWith('sample:'))benches.set(+id.slice(7),{x,z,label})
   });
   for(const step of view.sim)step(0);
   assert.equal(benches.size,plan.bays.length);
   const slabs=[];
   floor.updateMatrixWorld();
   floor.traverseVisible(o=>{
     if(o.name==='Granite surface plate')slabs.push(new Box3().setFromObject(o,true).getCenter(new Vector3()))
   });
   for(const [i,machine] of plan.bays.entries()){
     const {x,z,label}=benches.get(machine.id);
     assert.equal(x,sampleX(plan));assert.equal(z,center(plan,i));
     assert.match(label,/In-process inspection/);
     assert.equal(slabs.filter(v=>Math.hypot(v.x-x,v.z-z)<.05).length,1)
   }
 }
}
delete globalThis.document;
console.log('PASS · named QC, floor rounds, forklift and sorting actors through staffing changes, preview and shift boundaries')
