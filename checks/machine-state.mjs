import assert from 'node:assert/strict';
import {PerspectiveCamera} from 'three';
import {Parts,body,release} from '../src/models.js';
import {sizes} from '../src/sizes.mjs';
import {machineState} from '../src/machine-state.mjs';
import {active,advance} from '../src/ops.mjs';
import {barDeliveryFloor,workpieceFloor} from '../src/shops.mjs';
import {initial,productionLayout,readPlan} from '../src/shop.mjs';
import {fill} from '../src/fluids.mjs';

function check(s,m,state,reason){
 const result=machineState(s,m);
 assert.equal(result.state,state,m.kind+' · '+result.reason);
 assert.equal(result.state==='production',active(s,m));
 if(reason)assert.match(result.reason,reason)
}

{
 const p=workpieceFloor(),s=p.shop;
 for(const m of p.bays){
   check(s,m,'production');
   m.stock.local=0;check(s,m,'idle',/stock/);
   m.stock.staged=2;check(s,m,'idle',/tray|bar/);
   m.stock.local=1;check(s,m,'production');
   m.done=m.target;check(s,m,'idle',/Complete/)
 }
}
{
 const p=productionLayout(),s=p.shop,[swiss,,mill,five]=p.bays;
 const now=swiss.seconds;
 swiss.headDoor='open';check(s,swiss,'alarm',/Headstock/);
 advance(p,1/60);assert.equal(swiss.seconds,now);assert(mill.seconds>0);
 const opened=readPlan(structuredClone(p));check(opened.shop,opened.bays[0],'alarm',/Headstock/);
 swiss.headDoor='reset';advance(p,1/60);assert.equal(swiss.seconds,now);check(s,swiss,'alarm',/Restart/);
 delete swiss.headDoor;check(s,swiss,'production');
 // Changing an interlock while the shop clock is stopped still updates the lamp.
 five.guard='open';check(s,five,'alarm',/Gate/);
 five.guard='reset';check(s,five,'alarm',/Restart/);
 const saved=readPlan(structuredClone(p));
 check(saved.shop,saved.bays[3],'alarm',/Restart/);
 five.guard='run';check(s,five,'production');
 swiss.stock.diameter*=2;check(s,swiss,'alarm',/stock/);
 swiss.stock.diameter/=2;
 swiss.tank.oil=.85*swiss.tank.size;check(s,swiss,'production');
 swiss.tank.oil=.75*swiss.tank.size;check(s,swiss,'alarm',/Coolant/);
 assert(fill(s,swiss));check(s,swiss,'production');
 mill.stock.operator=false;check(s,mill,'idle',/Operator/);
 mill.stock.operator=true;mill.finishing[1].assigned=false;
 check(s,mill,'idle',/Finishing/);
 s.shifts=1;s.minutes=60*s.shiftHours;
 check(s,mill,'off',/Powered down/);check(s,swiss,'production',/Lights out/);
 swiss.lights=false;check(s,swiss,'off',/Powered down/)
}
{
 const p=initial(),s=p.shop,[press,m]=p.bays;
 m.hopper=.9*m.boxLimit;check(s,m,'production');
 s.run={id:m.id,placed:false};check(s,m,'production');
 m.hopper=m.boxLimit;check(s,m,'production');
 m.hopper=0;check(s,m,'production');
 s.run.placed=true;check(s,m,'production');
 s.freight.jobs.push({id:press.id});check(s,press,'production')
}
{
 // An empty magazine goes idle until the first bar is seated. Loading
 // additional bars must never switch a cutting machine back to yellow.
 const p=barDeliveryFloor(),s=p.shop,[m]=p.bays;
 check(s,m,'idle',/delivery/);
 let topOff=false;
 for(let i=0;i<1200&&!topOff;i++){
   advance(p,.05);
   check(s,m,m.stock.local?'production':'idle');
   topOff=m.stock.local>0&&m.stock.transfer>0
 }
 assert(topOff)
}
// Exercise the actual lamp assemblies. Only the labels need a canvas.
{
 const noop=()=>{},camera=new PerspectiveCamera();
 globalThis.document={documentElement:{dataset:{}},createElement:()=>({getContext:()=>({
   fillRect:noop,fillText:noop,createRadialGradient:()=>({addColorStop:noop})
 })})};
 for(const [kind,models] of Object.entries(sizes))for(const {id:size,w,d} of models){
   const parts=new Parts(),bodywork=body(parts,{kind,size}),{signal}=bodywork;
   // The open waterjet carries its tower on the controller pedestal.
   const cover=kind==='jet'?parts.root:bodywork;
   const lamp=cover.children.find(o=>o.material?.userData.beacon);
   const lit=()=>{const items=[];cover.traverseVisible(o=>{if(o.material?.userData.beacon)items.push(o)});return items};
   signal.set('production');signal.frame(camera,0);
   assert.equal(lit().length,2);
   signal.night(1);signal.frame(camera,.05);
   assert.equal(lit().length,4);
   const spill=lit().find(o=>o.isMesh&&o!==lamp);
   const vertices=spill.geometry.attributes.position;
   for(let i=0;i<vertices.count;i++){
     assert(Math.abs(vertices.getX(i)+lamp.position.x)<=w/2);
     assert(Math.abs(vertices.getZ(i)+lamp.position.z)<=d/2)
   }
   for(const state of ['alarm','idle','production']){
     signal.set('off');assert.equal(lit().length,0);
     signal.set(state);assert.equal(lit().length,4);
     for(const o of lit())assert(o.material.color.equals(lamp.material.color))
   }
   signal.night(0);signal.frame(camera,0);
   assert.equal(lit().length,2);
   release(parts.done())
 }
 delete globalThis.document
}
console.log('Machine states · production, idle, alarm, shutdown, night beacons and live magazine top-off passed');
