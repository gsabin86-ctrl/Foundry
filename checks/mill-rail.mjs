import assert from 'node:assert/strict';
import {initial,insert,unit,mx} from '../src/shop.mjs';
import {emptyFloor,Shops,swissTrayFloor} from '../src/shops.mjs';
import {advance,finishDefaults} from '../src/ops.mjs';
import {stockFor} from '../src/materials.mjs';
import {laneState,registerLane} from '../src/conveyor.mjs';
import {routePlan} from '../src/process-route.mjs';
import {carriageX,riding} from '../src/rail.mjs';
import {sizes} from '../src/sizes.mjs';
import {seatingSeconds} from '../src/outfeed.mjs';

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' differs from '+b);
const tick=(p,seconds)=>advance(p,seconds/60);
function floor(kind='mill'){
 const p=emptyFloor(initial());insert(p,unit(kind,1));
 const m=p.bays[0];
 m.auto=true;m.target=4;m.outside=true;m.every=0;
 m.route=['wash','cmm','grind','deburr','coat'];m.finishing=m.route.map(finishDefaults);
 m.stock=stockFor(m,false,true);
 return p
}
function connect(p,phases=[]){
 const scene={sim:[],armPhases:new Map(phases)},m=p.bays[0];
 const plan=routePlan(p,m,0),state=laneState(scene,m,plan.offset,plan.period);
 registerLane(p,scene,{...plan,state,render(){}},()=>true);
 return {...plan,p,state,scene,x:()=>carriageX(plan.rail,state)}
}
function reopen({p,scene}){
 const storage={getItem(){return this.data??null},setItem(key,text){this.data=text}};
 assert(new Shops(storage).save(p,{phases:[...scene.armPhases]}));
 const book=new Shops(storage);
 assert(!book.recovery);
 return connect(book.current.plan,book.current.state.phases)
}

for(const kind of ['mill','five']){
 const p=floor(kind),m=p.bays[0];
 for(const size of sizes[kind]){
   m.size=size.id;
   const {rail,times}=routePlan(p,m,0);
   const fence=mx+size.w/2+.73;
   assert(rail.home-.38>fence+.1);
   for(const v of times){
     near(v.stop-v.begin,v.duration+2*v.handle);
     near(v.handle,2.45);
     assert(v.dock>=rail.home&&v.dock<=rail.end);
     near(rail.position(v.begin+1.2),v.dock)
   }
   near(rail.position(rail.returnAt),rail.home)
 }
 m.postRobot=false;assert.equal(routePlan(p,m,0).rail,null);
 m.auto=false;m.postRobot=true;assert(routePlan(p,m,0).rail);
 m.route=['wash'];m.finishing=[{...finishDefaults('wash'),staffed:true}];
 assert.equal(routePlan(p,m,0).rail,null);
 m.route=[];m.finishing=[];
 assert.equal(routePlan(p,m,0).rail,null)
}

// Reload during a grip and on the return stroke. Opening the gate and
// closing it both leave the arm stationary until the cell restarts.
for(const kind of ['mill','five']){
 const p=floor(kind),m=p.bays[0];
 m.finishing[2].staffed=true;
 const start=connect(p),check=start.times[1],last=start.times.at(-1);
 assert(!start.times[2].handle);
 tick(p,start.offset+check.begin+1.24);
 near(start.x(),check.dock);
 const scan=reopen(start),item=scan.state.items[0];
 near(scan.x(),start.x());
 const t=item.t;
 for(const guard of ['open','reset']){
   scan.m.guard=guard;tick(scan.p,12);
   near(item.t,t);near(scan.x(),check.dock)
 }
 scan.m.guard='run';
 tick(scan.p,last.stop+.48-item.t);
 assert(scan.state.back&&scan.x()<last.dock&&scan.x()>scan.rail.home);
 const back=reopen(scan);
 near(back.x(),scan.x());
 back.m.guard='open';tick(back.p,9);near(back.x(),scan.x());
 back.m.guard='run';tick(back.p,6);near(back.x(),back.rail.home)
}

// Stress the rail with a deliberately short synthetic production interval.
// Serial 2 waits on the landing, then relinquishes the arm at first inspection.
{
 const p=floor(),m=p.bays[0];m.cycle=40;m.every=2;
 const lane=connect(p),{rail,state}=lane;
 let queued=false,rejected=false;
 for(let i=0;i<900;i++){
   tick(p,.25);
   const active=state.items.filter(a=>riding(rail,a));
   assert(active.length+Number(!!state.back)<=1);
   if(active.some(a=>a.n===1)&&state.items.some(a=>a.n===2&&!a.t))queued=true;
   if(state.back?.from===lane.times[1].dock)rejected=true;
   if(state.items.length>1){
     const [[x,z],[a,b]]=state.items.map(v=>lane.position(v.t,v.h));
     assert(Math.abs(x-a)>.72||Math.abs(z-b)>.72)
   }
 }
 assert(queued&&rejected);assert.equal(m.held,2);assert.equal(state.sent,4);
 assert.equal(state.items.length,0);near(lane.x(),rail.home)
}

// Swiss service-door and guard holds also freeze a live tray transfer.
{
 const p=swissTrayFloor(),m=p.bays[0],{rail,times}=routePlan(p,m,0);
 tick(p,2+seatingSeconds+times[0].begin+1.4);
 const t=m.tray.loads[0].t;
 for(const hold of ['guard','headDoor']){
   for(const state of ['open','reset']){
     m[hold]=state;tick(p,5);near(m.tray.loads[0].t,t);
     near(carriageX(rail,m.tray),times[0].dock)
   }
   if(hold==='guard')m.guard='run';else delete m.headDoor
 }
 tick(p,.5);near(m.tray.loads[0].t,t+.5)
}
console.log('PASS · mill post-process rails, mixed staffing, one arm, rejects, clearance, gate holds and reloads');
