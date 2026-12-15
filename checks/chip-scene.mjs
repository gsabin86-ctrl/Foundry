import assert from 'node:assert/strict';
import {Group,Matrix4,Vector3} from 'three';
import {initial,insert,unit} from '../src/shop.mjs';
import {active,metals} from '../src/ops.mjs';
import {addChips,conveyorPaused,drainChips,sealBag} from '../src/handling.mjs';
import {waste} from '../src/yard.js';

// Exercise the actual Build callbacks without a WebGL renderer.
const p=initial(),s=p.shop,world=new Group(),updates=[],noop=()=>{};
assert(insert(p,unit('turn',p.next)));
const scene={plan:p,layers:{chips:true,flow:true}};
const add=o=>world.add(o);
globalThis.document={documentElement:{dataset:{}},createElement:()=>({getContext:()=>({
 fillRect:noop,fillText:noop,createRadialGradient:()=>({addColorStop:noop})
})})};
waste(p,scene,add,(o,f)=>{add(o);updates.push(t=>f(o,t))},noop);
let now=0;
function draw(dt=0){
 scene.delta=dt;now+=dt;
 for(const f of scene.binFills)f();
 for(const update of updates)update(now)
}

const press=p.bays.find(m=>m.press),puck=world.getObjectByName('Released briquette '+press.id);
const piston=world.getObjectByName('Briquette piston '+press.id);
draw(1.11);
assert(puck.visible);
const height=puck.position.y;
press.done=press.target;draw(.09);
assert(puck.visible&&puck.position.y<height);
press.done=0;sealBag(s,press);

for(const m of p.bays){
 const pan=world.getObjectByName('Chip pan '+m.id);
 const flight=world.getObjectByName('Chip flight '+m.id);
 const chute=world.getObjectByName('Chute discharge '+m.id);
 m.stock.local=1;
 if(!m.press)m.hopper=m.boxLimit;
 assert(active(s,m)&&conveyorPaused(s,m));
 const before=flight.position.clone(),ram=piston.position.y;
 addChips(s,m,.05);draw(.4);
 assert(pan.visible&&!chute.visible);
 const bank=pan.getObjectByName('Buffered curls'),count=bank.count;
 assert(count>0);
 assert.equal(bank.material.color.getHex(),metals[m.material].metal);
 addChips(s,m,.05);draw(1.1);
 assert(bank.count>count);
 assert(flight.position.equals(before));
 if(m.press){
   assert.equal(piston.position.y,ram);
   assert(!puck.visible);
   s.freight.jobs.shift()
 }else m.hopper=0;
 // With cutting now stopped, the belt should still clear the pan.
 m.done=m.target;
 assert(!active(s,m)&&!conveyorPaused(s,m));
 const full=bank.count;
 drainChips(s,m,.3);draw(.3);
 assert(bank.count<full&&bank.count>0&&chute.visible);
 assert(!flight.position.equals(before));
 if(m.press)assert.notEqual(piston.position.y,ram);
 const v=new Vector3(),a=new Matrix4();
 for(let i=0;i<bank.count;i++){
   bank.getMatrixAt(i,a);v.setFromMatrixPosition(a);
   assert(v.y>.64&&v.y<.86);
   assert(Math.abs(v.x)<1&&Math.abs(v.z)<.68)
 }
 scene.layers.chips=false;draw();assert(!pan.visible&&!chute.visible);
 scene.layers.chips=true;draw();assert(pan.visible&&chute.visible);
 drainChips(s,m,10);draw(10);
 assert(!bank.count&&!pan.visible&&!chute.visible)
}
delete globalThis.document;
console.log('PASS · chip conveyor, internal swarf, halted pickups, press gravity and idle runout')
