import assert from 'node:assert/strict';
import {Group,Vector3} from 'three';
import './people-floor.mjs';
import {Parts} from '../src/models.js';
import {defaultDemo,emptyFloor} from '../src/shops.mjs';
import {initial,unit,insert,readPlan} from '../src/shop.mjs';
import {onePerson} from '../src/task-catalog.mjs';
import {advance} from '../src/ops.mjs';
import {routeLine} from '../src/routes.js';
import {switchTransport,prepareCarts} from '../src/carts.mjs';
import {cartTrip} from '../src/cart-path.mjs';
import {qualityDepartment} from '../src/quality.js';
import {features} from '../src/probing.mjs';
import {beltTime,depositTime} from '../src/transfer.mjs';
import {transferAt} from '../src/local-flow.mjs';

const noop=()=>{};
function sceneFor(p,i){
 const m=p.bays[i],world=new Group(),sim=[];
 const scene={plan:p,world,sim,engines:new Map([[m.id,{run:noop}]]),player:new Group(),
   layers:{flow:false},samples:{},armPhases:new Map(),delta:0};
 const add=o=>{world.add(o);return o};
 const moving=(o,f)=>{add(o);sim.push(t=>f(o,t));return o};
 qualityDepartment(p,scene,add,moving,noop);
 const bench=world.children.find(o=>o.name===features(m).job.code+' · loose part');
 routeLine(p,m,i,new Parts(),scene,moving,add,noop,noop);
 const sample=scene.samples[m.id],lane=scene.conveyors[0];
 function draw(dt=0){
   if(dt)advance(p,dt/60);
   scene.time=p.shop.minutes*60;scene.delta=dt;
   for(const f of sim)f(scene.time);
   return sample.pallets.filter(o=>o.visible&&o.payload.visible)
 }
 return {scene,sample,bench,lane,draw}
}
function deck(sample){
 const c=sample.cart?.cargo;
 return c?.visible?(c.children[0].filled??c.children[0].count):0
}

// Exercise actual floor callbacks, independent of the cycle viewer.
// Follow cell four from release through all three stops, including its
// floor sample and the start of the next cut, with markings toggled.
for(const mode of ['cart','belt']){
 const p=defaultDemo();
 if(mode==='cart')switchTransport(p,mode);
 const m=p.bays[3];
 advance(p,(m.cycle-8)/60);
 const {scene,draw,sample,bench,lane}=sceneFor(p,3);
 assert.equal(draw().length,0);
 const arm=sample.work.arm.root,pt=name=>arm.getObjectByName(name).getWorldPosition(new Vector3());
 const passes=new Set(),stops=new Set();
 let checked=false,placed=false,restored=false;
 for(let i=0;i<1400;i++){
   scene.layers.flow=(i%9)<4;
   const shown=draw(1/12);
   if(!m.done&&m.seconds<lane.offset+depositTime-beltTime-1e-8)continue;
   const active=m.conveyor.items.find(a=>a.n===1);
   const part=shown.find(o=>o.serial===1);
   const onTable=p.shop.qc.lanes.some(q=>q.id===4&&q.pending?.part===1);
   assert.equal(bench.visible,onTable);
   checked||=onTable;
   if(m.done&&!m.conveyor.pending){assert(!part);break}
   const count=Number(bench.visible)+Number(!!part)+deck(sample)+sample.buffer.filter(o=>o.visible).length;
   assert.equal(count,1,'Serial 1 must have exactly one visible owner at '+p.shop.minutes);
   if(deck(sample)){placed=true;continue}
   if(!part||!active)continue;
   const t=active.t,pass=transferAt(lane,active);
   const center=part.partCenter();
   assert(center.toArray().every(Number.isFinite));
   if(pass&&t>=pass.close&&t<pass.release){
     passes.add(pass);
     const pinch=pt('Left plate jaw').lerp(pt('Right plate jaw'),.5);
     assert(pinch.distanceTo(center)<1e-6,'Missing plate between the jaws');
     if(!restored){
       const clone=readPlan(JSON.parse(JSON.stringify(p)));
       const copy=sceneFor(clone,3).draw().find(o=>o.serial===1);
       assert(copy&&copy.partCenter().distanceTo(center)<1e-6);
       restored=true
     }
   }
   for(const v of lane.times)if(t>=v.begin&&t<v.stop){
     assert(Math.abs(v.x-center.x)<1e-6);stops.add(v)
   }
 }
 assert(checked&&restored);
 assert.equal(stops.size,3);assert.equal(passes.size,4);
 if(mode==='cart'){
   assert(placed);
   advance(p,(m.cycle-8)/60);
   draw();assert.equal(deck(sample),2,'New machining cannot remove prior plates')
 }
}

// The whole waiting batch is visible until the pickup instant. The
// incoming tray never shares the full insert's space on the shelf.
for(const kind of ['turn','swiss']){
 const p=emptyFloor(initial());p.shop.transport='cart';
 insert(p,{...unit(kind,1),auto:true});onePerson(p);
 const m=p.bays[0],swiss=kind==='swiss';
 if(swiss)m.tray.size=3;else m.cartBatch=3;
 prepareCarts(p);
 const {sample,draw,lane}=sceneFor(p,0),c=m.cart;
 const units=swiss?2:5,qty=swiss?3:1;
 m.done=qty*units;
 const loads=Array.from({length:units},(_,i)=>({n:(i+1)*qty,h:false,t:lane.collectAt,
   ...(swiss?{qty,bad:0,size:qty,waiting:false,routed:true}:{})}));
 if(swiss)m.tray.loads=loads;
 else Object.assign(m.conveyor,{sent:m.done,done:m.done,items:loads,pending:m.done});
 Object.assign(c,{ids:swiss?[3]:[1,2,3],to:m.route.length,qty:3});
 const pickup=cartTrip(p,m,c.from,c.to).pickup;
 for(const elapsed of [0,pickup-.001,pickup,pickup+.1]){
   c.elapsed=elapsed;
   const shown=draw();
   const positions=new Set(shown.map(o=>o.position.toArray().join()));
   assert.equal(positions.size,shown.length);
   assert.equal(deck(sample),elapsed>=pickup?3:0);
   assert.equal(shown.reduce((s,o)=>s+(o.filled??1),0)+deck(sample),m.done)
 }
}
console.log('PASS · live cell 4 jaws, three stations, IPQC, reload, Flow toggle and stacked cart handoffs');
