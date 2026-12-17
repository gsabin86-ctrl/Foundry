import assert from 'node:assert/strict';
import {advance} from '../src/ops.mjs';
import {defaultDemo,emptyFloor} from '../src/shops.mjs';
import {initial,insert,unit,readPlan} from '../src/shop.mjs';
import {careerStatus,startCareer} from '../src/career.mjs';
import {assignCrew} from '../src/personnel.mjs';
import {onePerson,newWorker} from '../src/task-catalog.mjs';
import {shiftTotals} from '../src/shift-roster.mjs';
import {crewStatus} from '../src/crew-status.mjs';
import {facilityLayout} from '../src/facility-layout.mjs';
import {officeKeys,officeAt,officeReport} from '../src/office.mjs';

const close=(a,b)=>assert(Math.abs(a-b)<1e-5,a+' vs '+b);
const reopen=p=>readPlan(JSON.parse(JSON.stringify(p)));
{
 // A floor worker should stay near the machine through short idle gaps.
 // Save during the wait and resume on the same schedule as a time skip.
 const p=emptyFloor(initial());
 onePerson(p);
 assert(insert(p,unit('mill',1)));
 const worker=p=>p.shop.personnel.workers[0];
 advance(p,.5);assert.equal(worker(p).to,null);
 const q=reopen(p);
 advance(q,.5);
 assert.equal(worker(q).to,'office:plan');
 advance(q,.75);advance(p,1.25);
 assert.equal(worker(q).at,'office:plan');
 close(worker(p).time.idle,60);
 close(worker(q).time.work,worker(p).time.work)
}
{
 const p=defaultDemo(),s=p.shop,r=s.personnel,admin=r.workers.at(-1),pay=shiftTotals(p);
 const {desks,rows,demand,overload}=officeReport(p);
 assert.equal(desks,3);
 assert.equal(overload,0);
 assert(demand>0&&demand<60);
 assert(rows.every(v=>v.staff.length===1&&v.staff[0]===admin));
 assert.equal(officeAt(p,0),admin);
 assert.equal(crewStatus(p).workers.at(-1).state,'working');
 assert.equal(pay.count,r.workers.length);
 // Reopening during the first batch must not double the work or lose
 // the partial progress. All three duties belong to one paid worker.
 advance(p,3);
 const saved=reopen(p);
 close(officeReport(saved).pending,demand-3);
 advance(saved,42);advance(p,42);
 close(officeReport(p).pending,0);
 close(s.laborSpent,.75*pay.pay);
 close(admin.time.work,60*demand);
 assert(admin.time.walk>0&&admin.time.idle>0);
 for(const {key,demand} of rows){
   close(admin.time.by[key],demand*60);
   close(saved.shop.personnel.workers.at(-1).time.by[key],demand*60)
 }
 // Unassigned paperwork must not shut down the shop.
 r.workers.pop();assignCrew(p);
 const before=s.processed;
 advance(p,90);
 assert(officeReport(p).pending>0);
 assert(s.processed>before);
 assert(!officeAt(p,2));
 assert.equal(officeReport(p).overload,officeReport(p).demand);
 assert.equal(reopen(p).shop.personnel.workers.length,r.workers.length)
}
{
 const p=defaultDemo(),r=p.shop.personnel,admin=r.workers.at(-1);
 for(let i=0;i<7;i++)assert(insert(p,unit('swiss',p.next)));
 const {demand,overload}=officeReport(p);
 assert(demand>60&&overload===demand-60);
 const buyer=newWorker(p);buyer.tasks=['office:buy'];
 assert.equal(officeReport(p).overload,0);
 admin.tasks=['office:plan'];
 assert(officeReport(p).overload>0,'Accounts still needs a qualified person');
 assert.throws(()=>reopen({...p,shop:{...p.shop,personnel:{...r,officeNext:-1}}}),/personnel/);
}
{
 const p=emptyFloor(initial()),s=p.shop;
 p.depth=60;
 Object.assign(s,{shifts:1,shiftHours:8});
 assert(startCareer(p,'medium').ok);
 const r=onePerson(p),worker=r.workers[0];
 assert(insert(p,unit('mill',1)));
 assert.equal(facilityLayout(p).offices.length,1);
 const other=newWorker(p);
 worker.all=false;worker.tasks=['office:plan'];
 other.tasks=['office:buy','office:accounts'];
 assignCrew(p);
 const occupied=()=>r.workers.filter(w=>officeKeys.includes(w.to??w.at));
 assert.equal(occupied().length,1);
 advance(p,10);
 assert(r.workers.every(w=>w.time.work>0));
 assert.equal(occupied().length,1);
 close(careerStatus(p).labor,Math.round(shiftTotals(p).pay*100/6)/100);
 assert.equal(officeReport(p).pending,0);
 p.depth=40;assignCrew(p);
 assert.equal(occupied().length,0);
 assert.equal(officeReport(p).desks,0);
 advance(p,60);
 const pending=officeReport(p).pending;
 assert(pending>0);
 p.depth=60;s.minutes=480;
 advance(p,60);
 assert.equal(officeReport(p).pending,pending);
 assert(!officeAt(p,0))
}
console.log('PASS · shared office duties, workload, desk limits, saves, payroll and after-hours queue');
