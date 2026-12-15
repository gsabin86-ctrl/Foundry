import assert from 'node:assert/strict';
import {Group} from 'three';
import {initial,insert,readPlan,unit} from '../src/shop.mjs';
import {emptyFloor} from '../src/shops.mjs';
import {accept,manualPosts,packerCount,packerPost,seatedPacker,packerWalk,sendAt,sealSeconds,packSeconds} from '../src/shipping.mjs';
import {packerRoute} from '../src/pack-layout.mjs';
import {packingStations} from '../src/packing-station.js';
import {operatorCount,serve,wages} from '../src/materials.mjs';
import {syncShift,workerFor} from '../src/shift-roster.mjs';

const near=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' vs '+b);
const reload=p=>readPlan(JSON.parse(JSON.stringify(p)));
function example(robot=false){
 const p=emptyFloor(initial()),s=p.shop;
 for(let i=1;i<=(robot?3:2);i++){
   assert(insert(p,unit('mill',i)));
   const m=p.bays.find(m=>m.id===i);
   Object.assign(m,{outside:i===2,packMode:i===3?'robot':'person',done:2,target:2});
   accept(s,m,2);s.processed+=2
 }
 for(const v of s.shipping.lots){v.check=0;v.ready=2}
 s.shipping.carton.pieces=1;
 s.line.sharedPacker=true;
 syncShift(p);
 return p
}
{
 const p=initial();
 assert.deepEqual(manualPosts(p),['pack:3','pack:outside']);
 assert.equal(packerCount(p),1);
 assert.equal(seatedPacker(p),'pack:3');
 assert(workerFor(p,'pack'));
 assert(!workerFor(p,'pack:outside'))
}
{
 const p=example(true),s=p.shop,l=s.line,c=s.shipping;
 const id=workerFor(p,'pack').id,staff=operatorCount(p),pay=wages(p);
 const release=packSeconds(l,false)+sendAt*sealSeconds(l,false);
 const walk=packerRoute(p,0,-1);
 serve(p,2);
 // A robotic desk can run simultaneously. The human's second desk cannot.
 assert.equal(c.lots[0].pick,.5);assert(c.lots[1].pick>.5);
 assert.equal(c.outsource.lots[0].pick,0);assert.equal(l.cartons,358);
 serve(p,release-2+walk.seconds/2);
 assert.equal(seatedPacker(p),null);assert.equal(packerPost(p),'pack:outside');
 const trip=packerWalk(p);
 assert.equal(trip.from,0);assert.equal(trip.to,-1);near(trip.progress,.5);
 const pose=walk.pose(trip.progress);
 assert(pose.stride>0&&Number.isFinite(pose.x+pose.z));
 const q=reload(p);
 assert.deepEqual(packerWalk(q),trip);assert.equal(workerFor(q,'pack').id,id);
 const broken=structuredClone(q);
 broken.shop.shipping.packer.progress=1;assert.throws(()=>readPlan(broken),/shipping/);
 // A pause in the staffed window freezes the walk and hand loading.
 serve(p,0,60);
 assert.deepEqual(packerWalk(p),trip);
 assert.equal(c.outsource.lots[0].pick,0);
 assert.equal(l.packed,3);
 serve(p,walk.seconds/2+2);
 assert.equal(seatedPacker(p),'pack:outside');near(c.outsource.lots[0].pick,.5);
 serve(p,240);serve(q,240);
 for(const plan of [p,q]){
   const {line,shipping}=plan.shop;
   assert.equal(line.packed,4);assert.equal(shipping.outsource.boxes,2);
   assert.equal(line.queue+shipping.outsource.queue,0);assert.equal(line.cartons,354);
   reload(plan)
 }
 l.sharedPacker=false;syncShift(p);
 assert.equal(operatorCount(p),staff+1);assert.equal(wages(p),pay+l.packWage);
 assert(!workerFor(p,'pack'));
 assert.notEqual(workerFor(p,'pack:1').id,workerFor(p,'pack:outside').id)
}
{
 const p=example(),q=reload(p);
 serve(p,40);
 for(let i=0;i<400;i++)serve(q,.1);
 const state=({shop:{line,shipping:c}})=>[line.packed,c.outsource.boxes,line.cartons,c.packer.at,c.packer.to];
 assert.deepEqual(state(p),state(q));
 near(p.shop.shipping.packer.progress,q.shop.shipping.packer.progress);
 for(const route of [s=>s.shipping,s=>s.shipping.outsource]){
   const a=route(p.shop).lots[0],b=route(q.shop).lots[0];
   near(a.close,b.close);near(a.pick,b.pick)
 }
}
{
 const p=example(),s=p.shop;
 s.line.packer=false;syncShift(p);serve(p,500);
 assert(!workerFor(p,'pack'));assert.equal(s.line.cartons,360);
 s.line.packer=true;s.line.sharedPacker=false;syncShift(p);
 serve(p,2);
 assert.equal(s.shipping.lots[0].pick,.5);assert.equal(s.shipping.outsource.lots[0].pick,.5)
}
// Check the actual station actors across both handoffs. Only the label
// canvases are stubbed. A blank roster may never produce a placeholder.
{
 const p=example(),s=p.shop,l=s.line;
 const noop=()=>{},world=new Group(),draw=[];
 globalThis.document={documentElement:{dataset:{}},createElement:()=>({getContext:()=>({
   fillRect:noop,fillText:noop,createRadialGradient:()=>({addColorStop:noop})
 })})};
 const moving=(o,update)=>{world.add(o);draw.push(()=>update(o,0))};
 packingStations(p,{world,layers:{flow:true}},moving,noop,noop);
 const verify=()=>{
   draw.forEach(fn=>fn());
   const people=[],employee=workerFor(p,'pack');
   world.traverseVisible(o=>{if(o.userData.person)people.push(o)});
   assert.equal(people.length,employee?1:0);
   if(employee){
     assert.equal(people[0].userData.workerId,employee.id);
     assert.equal(people[0].userData.workerName,employee.name)
   }
   return people[0]
 };
 const customer=verify(),walk=packerRoute(p,0,-1);
 serve(p,packSeconds(l,false)+sendAt*sealSeconds(l,false)+walk.seconds/2);
 const walking=verify();assert.notEqual(walking,customer);assert.equal(walking.parent,world);
 serve(p,walk.seconds/2+.1);
 const vendor=verify();assert.notEqual(vendor,walking);assert.notEqual(vendor,customer);
 s.shifts=1;s.shiftHours=8;s.minutes=480;verify();
 s.minutes=0;delete s.postStaff.pack;verify();
 delete globalThis.document
}
console.log('PASS · shared packing, roster visibility, travel time, payroll, shift pause, save and independent robots');
