import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {track,aisleShot} from '../src/tracking.js';
import {tendAt,sites,loadTime,beltTime,depositTime,source,millTime,cycleSecond,handlingSeconds,inCycle} from '../src/transfer.mjs';
import {minimumCycle} from '../src/workpieces.mjs';
import {millPose,millCutSeconds,millScale,millProgram} from '../src/mill-path.mjs';
import {tableDatum} from '../src/transfer.mjs';
import {seat,top} from '../src/probing.mjs';
import {catalog,initial,productionLayout,mx,unit,insert} from '../src/shop.mjs';
import {emptyFloor} from '../src/shops.mjs';
import {active,advance} from '../src/ops.mjs';
import {sizes} from '../src/sizes.mjs';
import {attendants} from '../src/attend.js';
import {crewPath,crewPose,walkTime} from '../src/crew-path.mjs';
import {bayZ} from '../src/handling.mjs';
import {syncShift,workerFor} from '../src/shift-roster.mjs';
import {milling} from '../src/milling.js';
import {routeLine} from '../src/routes.js';

const close=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} ≠ ${b}`);
for(const kind of ['mill','five']){
 const {vise,belt}=sites(kind),at=t=>tendAt(kind,t);
 const five=kind==='five';
 close(vise[0],-.133);close(vise[1],(five?1.112:.994)+.059);
 close(belt[0],catalog[kind].w/2+.36);close(belt[1],seat+top-.02);
 at(0).tcp.forEach((value,i)=>close(value,at(loadTime).tcp[i]));
 assert.deepEqual(at(1.23).tcp,source);
 assert.deepEqual(at(9.17).tcp,vise);
 assert.deepEqual(at(26.21).tcp,vise);
 assert.deepEqual(at(depositTime).tcp,belt);
 for(let i=0;i<=loadTime*100;i++){
   const t=i/100,a=at(t),spindle=millPose(a.cut,five);
   // Exactly one owner before the second blank is presented.
   assert.equal(Number(a.stock&&!a.deposit)+Number(a.held)+Number(a.loaded)+Number(a.deposit),1);
   if(a.held){
     close(a.gap,.09);assert(!a.milling);
     if(a.tcp[0]===vise[0]&&a.tcp[2]<1.45){close(a.door,1);close(a.table,1)}
   }
   if(a.milling){
     close(a.clamped,1);close(a.table,0);close(a.door,0);assert(a.loaded)
   }
   if(spindle.contact)assert(a.loaded&&!a.held&&a.milling);
   if(a.deposit){assert(a.finished);close(spindle.progress,1);close(spindle.rotate,0);close(spindle.tilt,0)}
   if(t>=33.22&&t<=beltTime)assert(a.tcp[1]-.012>seat+top+.08&&!a.held);
   if(t===beltTime)assert(a.tcp[2]>belt[2]+.55);
   if(t>0)assert(Math.hypot(...a.tcp.map((v,j)=>v-at(t-.01).tcp[j]))<.026)
 }
}
// Test the same animated operator as the floor. Neither a 15 minute
// custom cycle nor a larger enclosure should stretch a walk into the cut.
const noop=()=>{};
for(const kind of ['mill','five'])for(const size of sizes[kind]){
 const p=productionLayout(),m=p.bays.find(m=>m.kind===kind);
 Object.assign(m,{auto:false,size:size.id,route:[],outside:true});
 m.stock.operator=true;syncShift(p);
 m.cycle=minimumCycle(m);
 const duration=millCutSeconds(m);
 close(duration+handlingSeconds,m.cycle);
 const stroke=(sites(m).vise[2]-tableDatum)/millScale;
 const {rapidIPM}=millPose(0,m);
 for(const [from,to] of [[3.66,6.59],[10.4,13.14],[22.79,25.5],[27.36,30.09]]){
   let last=tendAt(m,from).table,peak=0;
   for(let i=1;i<=Math.round((to-from)*100);i++){
     const table=tendAt(m,from+i*.01).table;
     peak=Math.max(peak,Math.abs(table-last)*stroke*6000/25.4);
     assert(table>=0&&table<=1);
     last=table
   }
   close(peak,rapidIPM);
   close(Math.abs(tendAt(m,to).table-tendAt(m,from).table),1)
 }
 const engine={cover:{open:noop},cut:{duration,update:(u,seconds)=>{
   close(seconds,u*engine.cut.duration);return {contact:false}
 }}};
 const scene={plan:p,sim:[],tenders:new Map(),engines:new Map([[m.id,engine]]),samples:{},
   layers:{flow:true},armPhases:new Map(),trays:new Map([[m.id,{update:noop}]]),delta:0};
 attendants(m,0,engine,scene,noop);
 const person=engine.attendant.root;
 // Project the machinist and blank through both Watch Cycle views.
 // Include side and rear pockets, a phone and a widescreen display.
 const study={m,engine,target:new Vector3(),z:0,sample:{times:[],delivery:{toX:mx+6}}};
 const local=m.stock.local;
 for(let count=12;count>0;count--){
   m.stock.local=count;
   for(const t of [0,1.23,1.6,2.4,3.8,5.2,6.7]){
     const a=study.sample.tending=engine.run(t,true,true);
     const blank=new Vector3(...a.tcp);blank.x+=mx;
     if(a.held&&t<3){
       const hand=i=>person.children[i].getWorldPosition(new Vector3());
       close(hand(3).lerp(hand(10),.5).distanceTo(blank),0)
     }
     for(const aspect of [16/9,390/844])for(const follow of [true,false]){
       const {height,tilt,yaw}=follow?track(study,t,aspect):aisleShot(study,aspect);
       const range=height*Math.max(1,1.365/aspect)/(2*Math.tan(37*Math.PI/360));
       const camera=new PerspectiveCamera(37,aspect,Math.max(.018,range-1.42),range+18);
       camera.position.set(Math.sin(yaw)*Math.cos(tilt),Math.sin(tilt),Math.cos(yaw)*Math.cos(tilt))
         .multiplyScalar(range).add(study.target);
       camera.lookAt(study.target);camera.updateMatrixWorld();
       for(const point of [blank.clone(),person.position.clone().setY(1.8),person.position.clone().setY(.85)]){
         point.project(camera);
         assert(Math.abs(point.x)<.98&&Math.abs(point.y)<.98&&Math.abs(point.z)<1,
           'Keep the operator and workpiece in frame at '+size.id+' '+t+'s '+point.toArray())
       }
     }
   }
 }
 m.stock.local=local;
 function walk(cycle){
   m.cycle=cycle;engine.cut.duration=millCutSeconds(m);
   close(cycleSecond(m,loadTime),cycle);
   close(cycleSecond(m,depositTime),cycle-7.9);
   m.seconds=1.22;assert.equal(inCycle(m),0);
   m.seconds=1.23;assert.equal(inCycle(m),1);
   let last,then,watch;
   const trail=[];
   for(let i=0;i<=800;i++){
     // Sample all steps up to the viewing window in real time, then
     // sample the long part of the program by its normalized stroke.
     const t=i/20,seconds=t<15.3?t:cycleSecond(m,t);
     close(cycleSecond(m,millTime(m,seconds)),seconds);
     engine.run(seconds,true,true);
     if(last)assert(person.position.distanceTo(last)/(seconds-then)<1.85,'Walking pace at '+size.id+' '+t);
     if(t>15.1&&t<22.7){
       watch??=person.position.clone();
       close(watch.distanceTo(person.position),0);
       assert(watch.x<mx+size.w/2-.76,'The operator has stepped to the window');
       assert(person.rotation.y>.1,'Watching the cutting area')
     }
     last=person.position.clone();then=seconds;trail.push(last)
   }
   // Check the moving portions of the shorter walk from and to the cart.
   const rate=(a,b)=>trail[a*20].distanceTo(trail[b*20])/(b-a);
   assert(rate(5,6)>1);assert(rate(35,37)>1);
   return trail
 }
 const normal=walk(m.cycle),long=walk(900);
 normal.forEach((pos,i)=>close(long[i].distanceTo(pos),0));
 // The walk to another post starts at the viewing window. If the
 // program finishes first, the return walk still ends at that window.
 const base=bayZ(p,p.bays.indexOf(m));
 for(const returning of [false,true]){
   m.seconds=returning?cycleSecond(m,22.71):15.6;
   engine.run(m.seconds,true,true);
   const w=returning?{at:'saw',to:m.id}:{at:m.id,to:'saw'};
   w.travel=walkTime(p,w);w.walk=returning?w.travel:0;
   const [x,z]=crewPath(p,w.at,w.to,w).at(returning?-1:0);
   close(x,person.position.x);close(z,base+person.position.z);
   const pose=crewPose(p,w);
   close(pose.x,x);close(pose.z,z);close(pose.yaw,person.rotation.y)
 }
 m.seconds=0;
 const objects=[];
 routeLine(p,m,p.bays.indexOf(m),null,scene,noop,o=>objects.push(o),noop,noop);
 const pallet=objects.at(-1);
 for(const t of [0,10,14,19,22.7,31,32.05,32.14,34.05]){
   const sec=cycleSecond(m,t);
   scene.delta=sec-m.seconds;m.seconds=sec;scene.sim.forEach(f=>f());
   assert.equal(pallet.payload.visible,t>=depositTime);
   close(pallet.position.x,mx+size.w/2+.36)
 }
}
// Test the actual mill, fixture and attendant through shutdown and
// warm-up. The vise labels only need a dummy canvas in Node.
for(const kind of ['mill','five']){
 const p=productionLayout(),m=p.bays.find(m=>m.kind===kind);
 m.auto=false;m.stock.operator=true;syncShift(p);
 globalThis.document={documentElement:{dataset:{}},createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})};
 const cut=milling(m);
 delete globalThis.document;
 let door,tray,transfer,running;
 const engine={cover:{open:t=>door=t},cut:{duration:cut.duration,update(...args){
   running=args[2];transfer=args[3];return cut.update(...args)
 }}};
 attendants(m,0,engine,{plan:p,tenders:new Map(),trays:new Map([[m.id,{update:t=>tray=t}]])},noop);
 const person=engine.attendant.root;
 const blank=cut.root.getObjectByName('Mill workpiece');
 for(const t of [1.23,4.4,7,9.17,18,26.21,29.1,32.09]){
   engine.run(cycleSecond(m,t),true,true);
   assert(blank.visible);
   const unit=blank.getWorldScale(new Vector3());
   close(unit.x,1);close(unit.y,1);close(unit.z,1);
   if(transfer.held){
     const at=blank.getWorldPosition(new Vector3());
     close(at.x,transfer.tcp[0]);close(at.y,transfer.tcp[1]+.02);close(at.z,transfer.tcp[2])
   }
 }
 // Sample inside a real cutting block. The middle of a cycle can
 // coincide with a retract or tool exchange on a longer Z stroke.
 const block=millProgram(m).blocks.find(b=>b.mill);
 const seconds=13.2+block.start+block.seconds/2;
 m.seconds=seconds;
 const live=engine.run(seconds,true,true);
 assert(live.contact&&person.visible);
 const watch=person.position.clone(),position=blank.getWorldPosition(new Vector3());
 const tool=cut.root.getObjectByName('Holder '+live.magazine.spindle);
 const cuttingAngle=tool.rotation.y;
 // The operator can leave to tend the next station. The cutter, jaws,
 // part and coolant must stay on the same uninterrupted program.
 m.stock.operator=false;syncShift(p);
 assert.deepEqual(engine.run(seconds,true,false),live);
 assert(!person.visible&&running&&transfer.loaded&&transfer.clamped===1&&!door&&blank.visible);
 close(blank.getWorldPosition(new Vector3()).distanceTo(position),0);
 m.seconds+=.01;
 assert(engine.run(m.seconds,true,false).contact);
 assert(running&&!person.visible&&tool.rotation.y!==cuttingAngle);
 // The finished piece stays clamped until the operator returns.
 m.seconds=cycleSecond(m,22.71);
 engine.run(m.seconds,false,false);
 assert(!running&&!person.visible&&blank.visible&&!door&&transfer.clamped===1);
 m.stock.operator=true;syncShift(p);
 engine.run(m.seconds,true,true);
 assert(person.visible);
 close(person.position.distanceTo(watch),0);
 m.seconds=seconds;
 engine.poweredDown=true;
 for(const t of [4,18,29]){
   const off=engine.run(cycleSecond(m,t),false,true);
   assert(!person.visible&&!transfer.held&&!door&&!off.rpm&&!off.contact&&!running);
   assert.equal(transfer.loaded,t!==4);
   assert.equal(tray===0,t===4)
 }
 engine.poweredDown=false;
 engine.warmElapsed=450;
 const warm=engine.run(seconds,false,true),angle=tool.rotation.y;
 assert(person.visible&&transfer.loaded&&!door&&!running);
 assert.deepEqual(engine.run(seconds,false,false),warm);
 assert(!person.visible&&blank.visible&&transfer.clamped===1);
 assert.equal(warm.stage,'Spindle warm-up');
 assert(!warm.contact&&!warm.rapid&&!warm.mrr&&!warm.feedRate&&!warm.ipm);
 close(warm.rpm,1000);close(warm.tip,millPose(0,m).tip);
 close(warm.travel,live.travel);close(warm.depth,live.depth);
 engine.warmElapsed+=.01;engine.run(seconds,false,true);
 close((angle-tool.rotation.y)*60/(.01*2*Math.PI),warm.rpm);
 assert.deepEqual(engine.run(seconds,true,true,true),live);
 engine.warmElapsed=null;
 assert.deepEqual(engine.run(seconds,true,true),live);
 assert.equal(person.userData.workerId,workerFor(p,m.id).id);
 m.stock.operator=false;syncShift(p);
 for(const preview of [false,true]){
   engine.run(cycleSecond(m,4),true,true,preview);
   assert(!person.visible&&!transfer.held,'No operator or carried part at an unassigned mill')
 }
 m.stock.operator=true;syncShift(p);Object.assign(p.shop,{minutes:510,shifts:1,shiftHours:8});
 engine.run(cycleSecond(m,4),true,true,true);
 assert(!person.visible&&!transfer.held,'Preview must respect shift coverage')
}
// A long turning program must never release phantom parts onto a
// conveyor while the bar is still in the spindle.
for(const kind of ['swiss','turn']){
 const p=emptyFloor(initial());insert(p,unit(kind,1));
 const m=p.bays[0];
 // Keep the 46-second observation window clear of the next real part.
 if(m.tray)m.tray.size=1;
 m.cycle=Math.max(60,m.cycle);
 m.outside=true;m.route=[];m.stock.local=m.stock.received=3;
 assert.ok(active(p.shop,m));
 const s={samples:{},sim:[],armPhases:new Map(),layers:{flow:true},delta:1},objects=[];
 routeLine(p,m,0,null,s,noop,o=>objects.push(o),noop,noop);
 const part=objects.at(-1),tick=()=>{advance(p,1/60);s.sim.forEach(f=>f());return part.visible};
 for(let i=1;i<m.cycle;i++)assert.equal(tick(),false);
 assert.equal(tick(),true);assert.equal(m.done,1);
 for(let i=0;i<45;i++)tick();
 assert.equal(tick(),false)
}
console.log('PASS · fixed tending pace, watch stance, handoff and one actual release across all mill sizes and both lathes');
