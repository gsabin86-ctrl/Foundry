import assert from 'node:assert/strict';
import {Group} from 'three';
import {initial,center} from '../src/shop.mjs';
import {shiftRoster,syncShift,workerFor} from '../src/shift-roster.mjs';
import {dismiss} from '../src/personnel.mjs';
import {sharedCrewFloor,barDeliveryFloor} from '../src/shops.mjs';
import {advance} from '../src/ops.mjs';
import {stockPath} from '../src/drive.mjs';
import {Parts} from '../src/models.js';
import {stations} from '../src/stations.js';
import {attendants} from '../src/attend.js';
import {routeLine} from '../src/routes.js';
import {qualityDepartment} from '../src/quality.js';
import {waste} from '../src/yard.js';

// Real shop floor callbacks with a stub for drawing shelf and machine labels.
const noop=()=>{};
globalThis.document={documentElement:{dataset:{}},createElement:()=>({getContext:()=>({
 fillRect:noop,fillText:noop,createRadialGradient:()=>({addColorStop:noop}),
 save:noop,restore:noop,translate:noop,rotate:noop,beginPath:noop,moveTo:noop,lineTo:noop,stroke:noop
})})};
function floor(p){
 syncShift(p);
 const world=new Group(),add=o=>{world.add(o);return o};
 const scene={plan:p,sim:[],time:0,delta:0,world,player:new Group(),layers:{flow:true,chips:true},samples:{},
   tenders:new Map(),engines:new Map(),armPhases:new Map()};
 const moving=(o,f)=>{add(o);scene.sim.push(t=>f(o,t));return o};
 waste(p,scene,add,moving,noop);
 stations(p,scene,add,moving,noop,noop);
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

// A machinist goes from the takeoff to the mill. While he is at the
// saw or walking the aisle, a mill preview cannot add a second worker.
{
 const p=sharedCrewFloor(),s=p.shop,[mill,swiss]=p.bays;
 const scene=floor(p),saw=workerFor(p,'saw'),lathe=workerFor(p,swiss.id);
 const millRig=scene.engines.get(mill.id).attendant.root;
 const latheRig=scene.engines.get(swiss.id).worker;
 assert.equal(scene.draw().get(saw.id).name,'Saw operator');
 scene.samples[mill.id].preview(-3,.16);assert(!millRig.visible);
 advance(p,10/60);
 assert.equal(saw.to,mill.id);
 assert.match(scene.draw().get(saw.id).name,/Machinist/);
 scene.samples[mill.id].preview(-3,.16);assert(!millRig.visible);
 advance(p,20/60);
 const atMill=scene.draw();
 assert.equal(atMill.get(saw.id),millRig);
 assert.equal(atMill.get(lathe.id),latheRig);
 swiss.stock.staged=1;swiss.stock.transfer=.45;
 assert.equal(scene.draw().get(lathe.id),scene.barStages.get(swiss.id).operator);
 assert(!latheRig.visible);
 Object.assign(s,{shifts:1,shiftHours:8,minutes:480});
 assert.equal(scene.draw().size,0)
}

// The demo has one Swiss specialist. The operator waiting at the cell,
// the cart pusher and the magazine loader are three poses of that person.
{
 const p=initial(),s=p.shop,m=p.bays[1],swiss=workerFor(p,m.id);
 const scene=floor(p),loader=scene.barStages.get(m.id).operator;
 const opening=scene.draw();
 assert.equal(opening.size,5);
 assert.deepEqual([...opening.keys()].sort(),shiftRoster(p).map(w=>w.id).sort());
 const waiting=opening.get(swiss.id);
 assert(waiting&&waiting!==loader);
 const h=s.line.haul={source:'round',id:m.id,qty:1,picked:true,crew:'operator',time:0};
 h.time=stockPath(p,h).pick+.05;
 assert.equal(scene.draw().get(swiss.id),loader);
 s.line.haul=null;
 m.stock.staged=1;m.stock.transfer=.44;
 assert.equal(scene.draw().get(swiss.id),loader);
 m.stock.transfer=0;
 assert.equal(scene.draw().get(swiss.id),waiting);
 dismiss(p,swiss.id);
 assert(!scene.draw().has(swiss.id));
 m.stock.transfer=.44;
 assert(!scene.draw().has(swiss.id)&&!loader.visible)
}

// Count the whole shift on the running demo through several machine
// cycles and the first scrap pickup, including the driver and packer.
{
 const p=initial(),scene=floor(p),ids=shiftRoster(p).map(w=>w.id).sort();
 for(let i=0;i<240;i++){
   advance(p,1/60);
   assert.deepEqual([...scene.draw().keys()].sort(),ids,'demo at second '+(i+1))
 }
}

// A support worker loading a sleeve magazine keeps the same bar even
// when a new cart starts, parks and gives way to a second magazine.
{
 const p=barDeliveryFloor(),s=p.shop,[pin,sleeve]=p.bays;
 s.support=2;
 Object.assign(sleeve.stock,{local:0,staged:2,transfer:.43});
 const scene=floor(p),a=workerFor(p,'support:0').id,b=workerFor(p,'support:1').id;
 const sleeves=scene.barStages.get(sleeve.id).operator,pins=scene.barStages.get(pin.id).operator;
 assert.equal(scene.draw().get(a),sleeves);
 const h=s.line.haul={source:'round',id:pin.id,qty:1,picked:true,crew:'support',time:0};
 h.time=stockPath(p,h).pick+.05;
 const pushing=scene.draw();
 assert.equal(pushing.get(a),sleeves);assert.equal(pushing.get(b),pins);
 s.line.haul=null;Object.assign(pin.stock,{local:0,staged:1,transfer:.16});
 const loading=scene.draw();
 assert.equal(loading.get(a),sleeves);assert.equal(loading.get(b),pins);
 s.line.haul=h;pin.stock.staged=pin.stock.transfer=0;
 s.support=1;syncShift(p);scene.draw();
 assert.equal(scene.draw().get(a),pins);
 assert(!scene.barStages.get(sleeve.id).operator.visible);
 assert(!scene.barStages.get(sleeve.id).hand.visible)
}
delete globalThis.document;
console.log('PASS · named saw, mill, Swiss, cart and loader coverage through walking, transfer, preview and shutdown')
