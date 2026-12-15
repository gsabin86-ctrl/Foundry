import assert from 'node:assert/strict';
import {Group} from 'three';
import {initial} from '../src/shop.mjs';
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
delete globalThis.document;
console.log('PASS · named QC, floor rounds, forklift and sorting actors through staffing changes, preview and shift boundaries')
