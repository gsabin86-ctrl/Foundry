import assert from 'node:assert/strict';
import {Group} from 'three';
import {center} from '../src/shop.mjs';
import {shiftRoster,syncShift} from '../src/shift-roster.mjs';
import {Parts} from '../src/models.js';
import {stations} from '../src/stations.js';
import {attendants} from '../src/attend.js';
import {routeLine} from '../src/routes.js';
import {qualityDepartment} from '../src/quality.js';
import {waste} from '../src/yard.js';
import {facilityLayout} from '../src/facility-layout.mjs';
import {officeFurniture} from '../src/office-furniture.js';

// Real shop floor callbacks with a stub for drawing shelf and machine labels.
const noop=()=>{};
globalThis.document={documentElement:{dataset:{}},createElement:()=>({getContext:()=>({
 fillRect:noop,fillText:noop,createRadialGradient:()=>({addColorStop:noop}),
 scale:noop,closePath:noop,fill:noop,save:noop,restore:noop,translate:noop,rotate:noop,beginPath:noop,moveTo:noop,lineTo:noop,stroke:noop
})})};
export function floor(p){
 syncShift(p);
 const world=new Group(),add=o=>{world.add(o);return o};
 const scene={plan:p,sim:[],time:0,delta:0,world,player:new Group(),layers:{flow:true,chips:true},samples:{},
   tenders:new Map(),engines:new Map(),armPhases:new Map()};
 const moving=(o,f)=>{add(o);scene.sim.push(t=>f(o,t));return o};
 waste(p,scene,add,moving,noop);
 stations(p,scene,add,moving,noop,noop);
 facilityLayout(p).offices.forEach((desk,i,all)=>officeFurniture(new Parts(),p,desk,i,all.length,noop,moving));
 qualityDepartment(p,scene,add,moving,noop);
 for(const [i,m] of p.bays.entries())if(!m.auto){
   const engine={cover:{open:noop},cut:{duration:1,update:()=>({})}};
   scene.engines.set(m.id,engine);
   if(m.kind==='mill')attendants(m,center(p,i),engine,scene,add);
   routeLine(p,m,i,new Parts(),scene,moving,add,noop,noop)
 }
 function draw(){
   scene.time=p.shop.minutes*60;
   for(const update of scene.binFills)update();
   for(const update of scene.sim)update(scene.time);
   const crew=shiftRoster(p),seen=new Map();
   world.traverseVisible(o=>{
     if(!o.userData.person)return;
     const {workerId:id,workerName:name}=o.userData;
     assert(crew.some(w=>w.id===id&&w.name===name),'Missing employee for '+o.name);
     assert(!seen.has(id),name+' appeared twice');
     seen.set(id,o)
   });
   return seen
 }
 return {draw,...scene}
}
