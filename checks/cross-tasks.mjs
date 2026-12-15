import assert from 'node:assert/strict';
import {initial,insert,readPlan,unit} from '../src/shop.mjs';
import {sharedCrewFloor,emptyFloor} from '../src/shops.mjs';
import {assignCrew} from '../src/personnel.mjs';
import {shiftRoster,shiftTotals,workerFor} from '../src/shift-roster.mjs';
import {advance,capacity,finishDefaults} from '../src/ops.mjs';
import {tasksFor,onePerson,newWorker,taskRoster,moveDuties} from '../src/task-catalog.mjs';
import {setupMode} from '../src/management.js';
import {orderMaterial} from '../src/materials.mjs';
import {level} from '../src/fluids.mjs';

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' vs '+b);
const elapsed=w=>w.time.work+w.time.walk+w.time.idle;
{
 const p=initial(),before=shiftRoster(p).map(w=>[w.name,w.wage]),cost=shiftTotals(p);
 const r=taskRoster(p);
 assert.deepEqual(shiftRoster(p).map(w=>[w.name,w.wage]),before);
 assert.deepEqual(shiftTotals(p),cost);
 assert.equal(before.length,5);
 assert.deepEqual(r.workers[2].tasks,['qc:0']);
 r.workers[2].tasks.push('pack:3');
 r.workers[4].tasks=['pack:outside'];
 advance(p,2);
 for(const w of r.workers)near(elapsed(w),120);
 const q=readPlan(p);
 assert.deepEqual(q.shop.personnel.workers.map(w=>w.tasks),r.workers.map(w=>w.tasks));
 assert.equal(capacity(q).crew,5);
 const bad=structuredClone(q);
 bad.shop.personnel.workers[2].tasks.push('pack:3');
 assert.throws(()=>readPlan(bad),/personnel/);
 bad.shop.personnel.workers[2].tasks.pop();bad.shop.personnel.workers[0].time.idle=-10;
 assert.throws(()=>readPlan(bad),/personnel/)
}
{
 // A constantly supplied Swiss machine previously trapped the floater
 // between putting away a cutoff and starting another cycle.
 const p=sharedCrewFloor(),w=onePerson(p).workers[0],prior=p.shop.laborSpent;
 let q=structuredClone(p);
 advance(p,25);
 for(let i=0;i<1500;i++){
   advance(q,1/60);
   if(i===213)q=readPlan(q);
   const worker=q.shop.personnel.workers[0];
   const posts=worker.tasks.filter(k=>workerFor(q,k));
   assert.equal(posts.length,worker.to==null&&worker.at!=null?1:0)
 }
 for(const k of [1,2,'driver','saw','round:1','round:2','qc:0','pack:1']){
   assert(w.time.by[k]>0,'Missing work at '+k);
   near(w.time.by[k],q.shop.personnel.workers[0].time.by[k])
 }
 near(elapsed(w),1500);near(w.time.walk,q.shop.personnel.workers[0].time.walk);
 near(w.time.work,Object.values(w.time.by).reduce((a,b)=>a+b,0));
 near(p.shop.laborSpent-prior,25*w.wage/60);
 assert(p.shop.personnel.delay.saw>0);
 assert.deepEqual(p.bays.map(m=>m.done),q.bays.map(m=>m.done))
}
{
 const p=emptyFloor(initial());
 assert(setupMode(p,'hard').ok);
 const s=p.shop,w=s.personnel.workers[0];
 assert(w.all);assert.equal(capacity(p).crew,1);
 advance(p,9*60);near(w.time.idle,8*3600);near(s.laborSpent,8*w.wage);
 assert.equal(workerFor(p,'qc:0'),undefined);
 assert(insert(p,{...unit('mill',1),auto:false,route:['wash','deburr'],finishing:['wash','deburr'].map(k=>({...finishDefaults(k),staffed:true}))}));
 assert(w.tasks.includes('finish:1:0')&&w.tasks.includes('finish:1:1'));
 assert(w.tasks.includes('coolant:1'));
 const backup=newWorker(p,'Pat',20);
 backup.tasks=['finish:1:0'];backup.time.by['finish:1:0']=11;
 s.personnel.delay['finish:1:0']=55;
 moveDuties(s,1,[1,0]);
 assert.deepEqual(backup.tasks,['finish:1:1']);
 near(backup.time.by['finish:1:1'],11);
 near(s.personnel.delay['finish:1:1'],55);
 moveDuties(s,1,[0]);assert.deepEqual(backup.tasks,[]);
 backup.tasks=[1,'pack:1'];assignCrew(p);
 assert(insert(p,{...unit('mill',2),auto:false}));
 assert(w.tasks.includes('pack:2'));assert(!backup.tasks.includes(2));
 p.bays[0].auto=true;p.bays[0].packMode='robot';
 // The two staffed steps still require a hand transfer until a process
 // arm can serve them. Automation at the vise alone leaves that task.
 assignCrew(p);assert.deepEqual(backup.tasks,[1]);
 assert.equal(tasksFor(p).find(t=>t.key===1).label,'In-cell part handling');
 p.bays[0].finishing[0].staffed=false;
 assignCrew(p);assert.deepEqual(backup.tasks,[]);
 assert.deepEqual(shiftTotals(p),{count:2,pay:w.wage+20});
 assert.deepEqual(readPlan(p).shop.personnel.workers[0].tasks,tasksFor(p).map(t=>t.key))
}
{
 const p=emptyFloor(initial());onePerson(p);
 insert(p,unit('mill',1));
 const m=p.bays[0],s=p.shop,w=s.personnel.workers[0];
 m.tank.water*=.8;w.all=false;w.tasks=['qc:0'];
 advance(p,2);assert(level(m)<.9);
 w.tasks.push('coolant:1');advance(p,1);
 assert(level(m)<.9);advance(p,2);
 near(level(m),1);near(w.time.by['coolant:1'],90);
 assert(w.time.walk>0&&w.time.idle>0);
 near(elapsed(w),300)
}
// A new career can run from vendor delivery to the staging pad with
// one person. Each machine changes which raw-stock tasks are needed.
for(const kind of ['swiss','mill','turn','five']){
 const p=emptyFloor(initial()),s=p.shop;
 assert(setupMode(p,'hard').ok);
 s.line.saw=true;s.shipping.sorter.manual=true;
 assert(insert(p,{...unit(kind,1),auto:false}));
 const m=p.bays[0],w=s.personnel.workers[0];
 m.target=4;m.every=0;m.stock.autoStage=true;
 orderMaterial(p,m,1);
 advance(p,60);
 const source=kind==='swiss'||kind==='turn'?'bar:1':'saw';
 for(const key of ['driver',source,1,'round:1','qc:0','pack:1','sort'])assert(w.time.by[key]>0,kind+' · '+key);
 assert.deepEqual([m.done,s.shipping.inspected,s.line.packed],[4,4,4]);
 near(w.wage,s.laborSpent);near(elapsed(w),3600);
 assert(w.time.idle>0);readPlan(p)
}
console.log('PASS · roster migration, multi-role dispatch, fast-forward, single payroll, solo career, cell edits and timed coolant')
