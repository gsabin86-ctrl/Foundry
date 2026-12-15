import assert from 'node:assert/strict';
import {Frustum,Matrix4,OrthographicCamera} from 'three';
import {switchTransport} from '../src/carts.mjs';
import {initial,out,pitch} from '../src/shop.mjs';
import {packZ} from '../src/pack-layout.mjs';
import {gateZ} from '../src/quality.js';
import {swissTrayFloor,Shops} from '../src/shops.mjs';
import {advance} from '../src/ops.mjs';
import {climateDefaults} from '../src/climate.mjs';
import {routeLine} from '../src/routes.js';
import {routePlan} from '../src/process-route.mjs';
import {syncShift} from '../src/shift-roster.mjs';
import {features,seat,top} from '../src/probing.mjs';
import {Parts} from '../src/models.js';

// Keep single-piece orders available alongside batch transfers.
function individual(){
 const p=initial();
 for(const m of p.bays)if(m.tray)m.tray.size=1;
 return p
}
// Use the shop's actual optical station and parts. Only the 2D label
// textures on the inspection equipment need a canvas in this Node check.
const noop=()=>{};
globalThis.document={documentElement:{dataset:{}},createElement:()=>({getContext:()=>({
 fillRect:noop,fillText:noop,createRadialGradient:()=>({addColorStop:noop})
})})};
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,`${a} != ${b}`);
function line(p,phases=[],lanes=[1]){
 const s={samples:{},sim:[],armPhases:new Map(phases),layers:{flow:true},
   gateQC:{owner:null,queue:[],pose:noop},delta:0};
 for(const i of lanes)routeLine(p,p.bays[i],i,new Parts(),s,noop,noop,noop,noop);
 const live=sample=>sample.pallets.filter(o=>o.visible&&o.payload.visible);
 function tick(seconds=0){
   if(seconds)advance(p,seconds/60);
   s.delta=seconds;s.sim.forEach(fn=>fn());
   return Object.values(s.samples).flatMap(live).map(o=>o.position.clone()).sort((a,b)=>a.z-b.z||b.x-a.x)
 }
 return {p,tick,s}
}
function samePositions(a,b){
 assert.equal(a.length,b.length);
 a.forEach((v,i)=>near(v.distanceTo(b[i]),0))
}
function reopen({p,s}){
 const storage={getItem(){return this.data??null},setItem(key,data){this.data=data}};
 assert(new Shops(storage).save(p,{phases:[...s.armPhases]}));
 const book=new Shops(storage);
 assert(!book.recovery);
 return line(book.current.plan,book.current.state.phases)
}

// The default SL-02 cuts off a pin every ten seconds. The first is on
// the common belt when the second leaves the receptacle.
{
 const p=individual(),m=p.bays[1];
 m.target=2;
 const running=line(p),{tick,s}=running,sample=s.samples[m.id];
 assert.equal(tick(9.75).length,0);
 const [first]=tick(10);
 const lead=sample.pallets.find(o=>o.visible);
 near(first.x,out);
 const both=tick(.5);
 assert.equal(m.done,2);
 assert.equal(both.length,2,'The second cutoff must leave the leading pin on the conveyor');
 near(both[0].x,out);near(both[0].z,first.z-.5*1.72);
 assert(both[1].x<1&&both[1].z>both[0].z);
 assert(lead.visible&&lead.position.equals(both[0]),'The leading carrier keeps its physical identity');
 const demo=sample.inspection(0)[0];
 s.study={m,j:0};sample.preview(0,.5);
 assert(demo.visible&&!sample.pallets.some(o=>o.visible));
 s.study=null;
 samePositions(tick(),both);
 assert(!demo.visible&&lead.visible);
 const rebuilt=reopen(running);
 samePositions(rebuilt.tick(),both);
 const other=individual();other.bays[1].target=2;
 samePositions(line(other).tick(20.25),both);
 rebuilt.s.layers.flow=false;
 assert.equal(rebuilt.tick(1).length,2,'Floor markings do not hide in-flight parts');
 rebuilt.s.layers.flow=true;
 const after=rebuilt.tick();
 assert.equal(after.length,2);near(after[0].z,both[0].z-1.72);
 assert.equal(rebuilt.tick(4).length,1);
 assert.equal(rebuilt.tick(12).length,0,'Both pins left after the machine stopped');
 assert.equal(reopen(rebuilt).tick().length,0)
}

// Reject the trailing pin while the good one is en route to packing.
{
 const p=individual(),m=p.bays[1];
 m.target=m.every=2;
 const {tick}=line(p);
 tick(10);
 const parts=tick(10.25);
 assert.equal(m.held,1);assert.equal(parts.length,2);
 near(parts[0].x,out);
 const diverted=tick(5.5);
 assert.equal(diverted.length,1);
 assert(diverted[0].z<0&&diverted[0].x<out);
 assert.equal(tick(1).length,0)
}

// Final QC is closed. Queue an entire order, rebuild the scene, restore
// climate control and wait for the day shift to clear the lab.
{
 const p=individual(),m=p.bays[1];
 Object.assign(m,{target:6,every:0,route:[],finishing:[],outside:false});
 p.shop.minutes=1438;p.shop.qc.hvac=false;
 const running=line(p),{tick}=running;
 tick(60);
 const waiting=tick(30);
 assert.equal(waiting.length,m.target);
 for(let i=1;i<waiting.length;i++)assert(waiting[i].z-waiting[i-1].z>=.597,'Pallets must not overlap in the queue');
 const rebuilt=reopen(running);
 samePositions(rebuilt.tick(1),waiting);
 Object.assign(rebuilt.p.shop.qc,climateDefaults());rebuilt.p.shop.shifts=1;
 samePositions(rebuilt.tick(28),waiting);
 let visits=0,occupied=false;
 for(let i=0;i<900;i++){
   const parts=rebuilt.tick(.1),checking=parts.filter(v=>v.x<out-.1);
   assert(checking.length<=1,'One pallet at a time on the QC transfer');
   if(checking.length&&!occupied)visits++;
   occupied=!!checking.length
 }
 assert.equal(visits,m.target);
 assert.equal(rebuilt.tick().length,0);
 assert.equal(rebuilt.p.bays[1].done,m.target)
}

// Fill the rollers all the way back to the cell. Extra cutoffs wait
// without stacking geometry. When the room recovers every pin gets a turn.
{
 const p=individual(),m=p.bays[1];
 Object.assign(m,{target:44,every:0,route:[],finishing:[],outside:false});
 p.shop.qc.hvac=false;
 const running=line(p),stopped=running.tick(460);
 assert.equal(m.done,44);
 assert(stopped.length>10&&stopped.length<m.done);
 assert.equal(running.s.samples[m.id].pallets.length,stopped.length);
 const buffered=running.s.samples[m.id].buffer.filter(o=>o.visible);
 assert.equal(stopped.length+buffered.length,44);
 assert.equal(new Set(buffered.map(o=>o.position.toArray().join())).size,buffered.length);
 const rebuilt=reopen(running);
 samePositions(rebuilt.tick(),stopped);
 Object.assign(rebuilt.p.shop.qc,climateDefaults());
 const visited=new Set(),sample=rebuilt.s.samples[m.id];
 for(let t=0;t<400;t++){
   rebuilt.tick(1);
   for(const o of sample.pallets)if(o.visible&&o.position.x<out-.25&&
     Math.abs(o.position.z-packZ(p)-gateZ)<.001)visited.add(o.serial)
 }
 assert.equal(visited.size,44);
 assert.equal(rebuilt.tick().length,0)
}

// Time two cutoffs so the sleeve joins the shipping belt as the pin
// arrives from the next bay. Both jobs must reach the same gauge bench.
{
 const p=individual(),[sleeve,pin]=p.bays;
 for(const m of [sleeve,pin])Object.assign(m,{target:1,every:0,route:[],finishing:[],outside:false,inspection:'direct'});
 sleeve.seconds=sleeve.cycle-pin.cycle-pitch/1.72;
 const {tick,s}=line(p,[],[0,1]),seen=new Set(),bench=packZ(p)+gateZ;
 for(let i=0;i<1000;i++){
   const parts=tick(.05);
   if(parts.length===2){
     const [a,b]=parts;
     assert(Math.abs(a.x-b.x)>=.59||Math.abs(a.z-b.z)>=.597,'Parts overlap at the merge at '+i*.05+' s')
   }
   const inspecting=[sleeve,pin].filter(m=>s.samples[m.id].pallets.some(({visible,position:v})=>
     visible&&v.x<out-.5&&Math.abs(v.z-bench)<.01));
   assert(inspecting.length<=1,'Only one job reaches the final inspector at a time');
   if(inspecting.length)seen.add(inspecting[0].id)
 }
 assert.equal(seen.size,2);assert.equal(tick().length,0)
}
// Visit an empty pickup rack first, then stay zoomed in as the next
// cutoffs queue behind the part already travelling to inspection.
for(const mode of ['belt','cart','manual']){
 const p=swissTrayFloor(mode!=='manual'),m=p.bays[0];
 if(mode==='cart')switchTransport(p,mode);
 const {tick,s}=line(p,[],[0]),sample=s.samples[m.id],rack=sample.work.rack;
 const {start,z}=s.conveyors[0],camera=new OrthographicCamera(-.2,.2,.2,-.2,.1,2);
 camera.position.set(start,seat+features(m).base,z+.6);camera.updateMatrixWorld();
 const view=new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
 tick();rack.updateMatrixWorld();assert.equal(rack.count,0);
 view.intersectsObject(rack); // Three computes the initial bounds on the first draw.
 tick(2+m.cycle*(m.auto?2:3)+.1);
 function verify(){
   rack.updateMatrixWorld();
   assert(view.intersectsObject(rack),'The queued cutoffs must render in a close-up');
   assert.equal(rack.count,m.auto?2:1);
   const loose=sample.pallets.filter(o=>o.visible&&!o.fill);
   assert.deepEqual(loose.map(o=>o.serial),[25]);
   assert.equal(sample.loading.filled+loose.length+rack.count,m.done);
   const at=new Matrix4();
   for(let i=0;i<rack.count;i++){
     rack.getMatrixAt(i,at);at.premultiply(rack.matrixWorld);
     near(at.elements[12],start);near(at.elements[13],seat+features(m).base);
     near(at.elements[14],z-.048*(i+1))
   }
 }
 verify();
 s.layers.flow=false;tick();verify();
 s.layers.flow=true;tick();verify()
}

// One carriage loads all the stations, including the far side of a
// staffed washer. Its operator starts the process with the door closed.
{
 const p=swissTrayFloor(true,0),m=p.bays[0];
 m.route=['cmm','wash','deburr'];
 m.finishing=[null,{staffed:true,assigned:true,wage:26},{staffed:false,assigned:true,wage:26}];
 syncShift(p);
 const {rail,delivery,period}=routePlan(p,m,0);
 const {tick,s}=line(p,[],[0]);
 const sample=s.samples[m.id],arm=sample.work.arm,stations=sample.times;
 tick(0);
 assert.equal(sample.loading.filled,15);
 assert.equal(sample.loading.capacity,16);
 assert.equal(sample.inspection(-3).filter(o=>o===arm.root).length,1);
 const [check,manual,deburr]=stations;
 const [hatch,,worker]=manual.finish.objects;
 assert.equal(worker.rotation.y,Math.PI);
 let time=-2;
 function at(t){assert(t>time);tick(t-time);time=t}
 at((check.pass.across+check.pass.align)/2);
 assert.equal(sample.probe.caption,'Robot transfer');
 const loose=sample.pallets.find(o=>o.serial===16);
 assert(loose.visible&&!loose.fill);
 for(const station of stations){
   at(station.pass.release);
   near(arm.carriage.position.x,station.dock);
   assert.equal(sample.probe.caption,'Robot transfer');
   if(station.finish)assert(station.finish.objects[0].position.y>1);
   at(station.begin+1);
   assert.equal(sample.loading.filled,15);
   assert.equal(m.tray.loads.length,0);
   const center=loose.partCenter();
   near(center.x,station.x);near(center.y,seat+(features(m).base+top)/2);
   if(station.finish)near(station.finish.objects[0].position.y,0);
   if(station===manual){
     assert(worker.visible);near(hatch.position.y,0);
     assert.equal(sample.probe.caption,'Staffed')
   }
 }
 at(delivery.release+.01);
 const [dx,dz]=sample.loading.pocket(15),center=loose.partCenter();
 near(center.x,sample.loading.position.x+dx);near(center.z,sample.loading.position.z+dz);
 at(delivery.end+.1);
 const full=sample.pallets.find(o=>o.serial===16);
 assert(full!==loose&&full.visible&&full.filled===16);
 assert.equal(sample.loading.filled,0);
 assert(m.tray.back&&m.tray.picks[0].n===17);
 near(arm.carriage.position.x,rail.position(delivery.end+.1));
 at(rail.returnAt+.05);near(arm.carriage.position.x,rail.home);
 assert.equal(m.done,17);assert.equal(p.shop.vendor,0);
 at(period+.05);assert.equal(p.shop.vendor,16)
}

// A flagged pin leaves the first inspection in the same hand or jaws.
// The held piece occupies a real pocket after the drawer returns, never
// the last empty pocket of the good tray. Washing is bypassed.
for(const auto of [true,false]){
 const p=swissTrayFloor(auto,1),m=p.bays[0];
 m.force=true;m.target=25;
 syncShift(p);
 const {times,reject}=routePlan(p,m,0);
 const {tick,s}=line(p,[],[0]);
 const sample=s.samples[m.id],hold=sample.rejects;
 tick(2+times[0].begin+.1);
 assert.equal(m.held,1);assert.equal(hold.filled,0);
 assert.equal(sample.loading.filled,24);
 tick(reject.release+.01-times[0].begin-.1);
 const part=sample.pallets.find(o=>o.serial===25);
 assert.equal(sample.probe.caption,auto?'Robot transfer':'Hand transfer');
 assert(part.visible&&!part.fill);
 const [dx,dz]=hold.pocket(0),center=part.partCenter();
 near(center.x,hold.position.x+dx);near(center.z,hold.position.z+dz);
 near(center.y,hold.position.y+hold.bed+(top-features(m).base)/2);
 tick(reject.end-reject.release);
 assert.equal(hold.filled,1);assert.equal(sample.loading.filled,0);
 // The last cutoff closes the order, releasing the 24 good pins.
 assert.equal(m.tray.loads.length,1);assert.equal(m.tray.loads[0].qty,24);
 assert.equal(m.tray.loads[0].bad,0);assert(!part.visible);
 assert.equal(sample.pallets.find(o=>o.visible).filled,24);
 assert(hold.position.z<sample.loading.position.z-1);
 assert.deepEqual(hold.pocket(0),sample.loading.pocket(0));
 near(hold.partCenter().y,center.y);
 assert.equal(hold.capacity,sample.loading.capacity)
}
delete globalThis.document;
console.log('PASS · overlapping Swiss cutoffs, frame skips, flow visibility, save and restore, individual rejects and final QC queues');
