import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {emptyFloor} from '../src/shops.mjs';
import {setupMode} from '../src/management.js';
import {initial,insert,unit,readPlan} from '../src/shop.mjs';
import {advance} from '../src/ops.mjs';
import {dispatch,orderMaterial,requestStock} from '../src/materials.mjs';
import {pathFor,sackPath,queueBag,home,doorZ} from '../src/handling.mjs';
import {schedule} from '../src/freight.mjs';
import {liftPose,liftClear} from '../src/lift-pose.mjs';
import {floor} from './people-floor.mjs';

const raw=emptyFloor(initial());
assert(setupMode(raw,'hard').ok);
const p=readPlan(raw),s=p.shop,[worker]=s.personnel.workers;
const spot=new Vector3(home,0,doorZ(p));
const position=o=>o.getWorldPosition(new Vector3());
function render(){
 const scene=floor(p);
 let truck;
 return (seated=false,off=false)=>{
   scene.layers.flow=scene.layers.chips=false;
   const actors=scene.draw(),lifts=[];
   scene.world.traverseVisible(o=>{if(o.name.endsWith('forklift · 01'))lifts.push(o)});
   assert.equal(lifts.length,1);
   truck??=lifts[0];assert.equal(lifts[0],truck);
   assert.equal(actors.size,off?0:1);
   const person=actors.get(worker.id);
   assert.equal(person?.parent===truck,seated);
   return {truck,person}
 }
}
assert(position(render()().truck).equals(spot));
const parked=liftPose(p);
assert(!liftClear(parked,spot.x,spot.z));
assert(!liftClear(parked,spot.x+1.83,spot.z+.29));
assert(liftClear(parked,spot.x,spot.z+1.05));
assert(insert(p,unit('swiss',1)));
const m=p.bays[0],draw=render();
orderMaterial(p,m,2);s.minutes=m.stock.due;dispatch(p);
assert.equal(worker.to,'driver');
advance(p,(worker.travel-.01)/60);
const boarding=draw();
assert.equal(s.line.haul.time,0);
assert(position(boarding.truck).equals(spot));
const last=position(boarding.person);
advance(p,.02/60);
assert(last.distanceTo(position(draw(true).person))<.01);

// Removing the sole qualification mid-unload stops the truck at the
// trailer. On return the worker must walk there before the forks move.
advance(p,16/60);
const away=liftPose(p);
assert(away.x< -p.width*.1524);
assert(liftClear(away,spot.x,spot.z));
s.minutes=480;advance(p,30);
assert.deepEqual(liftPose(p),away);
draw(false,true);
s.minutes=1440;
worker.all=false;worker.tasks=[];advance(p,.05);
assert.deepEqual(liftPose(p),away);
draw();
worker.all=true;dispatch(p);
advance(p,(worker.travel-.01)/60);
assert.deepEqual(liftPose(p),away);
const reboard=position(draw().person);
advance(p,.02/60);
assert(reboard.distanceTo(position(draw(true).person))<.01);
advance(p,1);
assert(position(draw(true).truck).equals(spot));
requestStock(p,m,2);
for(let i=0;i<70&&!worker.to;i++)advance(p,1/60);
assert.equal(worker.to,'bar:1');
assert(position(draw().truck).equals(spot));
advance(p,worker.travel/60);
assert(position(draw().truck).equals(spot));
s.minutes=1440+480;assert(position(draw(false,true).truck).equals(spot));

// Automated pickups continue after hours without inventing a driver.
s.truck='auto';m.hopper=4;m.waiting=true;
dispatch(p);
const auto=render();
function roundTrip(minutes){
 advance(p,minutes);
 const truck=auto(false,true).truck;
 assert(position(truck).distanceTo(spot)>1);
 advance(p,5);
 assert(position(auto(false,true).truck).equals(spot))
}
roundTrip(pathFor(p,s.run).pick);
s.freight.request=true;dispatch(p);
roundTrip(schedule(s.freight.rig).arrive/60);
m.press=true;queueBag(s,m,13);
advance(p,5); // return the unused loose-chip bin
queueBag(s,m,14);dispatch(p);
roundTrip(sackPath(p,s.freight.move).pick);
console.log('PASS · parked FL-01, driver boarding, interrupted unloading, unattended hopper, flatbed and sack trips')
