import assert from 'node:assert/strict';
import {initial,productionLayout,readPlan} from '../src/shop.mjs';
import {Shops,shelfKey} from '../src/shops.mjs';
import {advance,capacity} from '../src/ops.mjs';
import {dismiss,enablePersonnel,hire} from '../src/personnel.mjs';
import {workerFor,shiftRoster,syncShift} from '../src/shift-roster.mjs';

const reload=p=>readPlan(JSON.parse(JSON.stringify(p)));
function audit(p){
 const team=shiftRoster(p),c=capacity(p);
 assert.equal(new Set(team.map(w=>w.id)).size,team.length);
 assert.equal(new Set(team.map(w=>w.name.toLowerCase())).size,team.length);
 assert.equal(team.length,c.crew);
 assert.equal(team.reduce((n,w)=>n+w.wage,0),c.pay);
 assert.equal(c.roster,c.crew*p.shop.shifts);
 return team
}
const demo=initial(),team=audit(demo);
assert.deepEqual(team.map(w=>w.name),['Maya Chen','Luis Ruiz','Jordan Reed','Kai Patel','Renee Brooks']);
assert.deepEqual(Object.keys(demo.shop.postStaff),['qc:0','driver','pack']);
assert.equal(workerFor(demo,3),team[0]);
assert.equal(workerFor(demo,2),team[1]);
assert.equal(workerFor(demo,4),undefined);
assert(!capacity(demo).alerts.some(([type])=>type==='personnel'));
const vacancy=reload(demo);
dismiss(vacancy,1);
assert(capacity(vacancy).alerts.some(([,msg])=>msg==='Saw needs an operator'));
assert.deepEqual(audit(reload(demo)),team);
assert.throws(()=>hire(demo,{skills:['saw'],wage:25,name:'Jordan Reed'}),/name/);
const mills=new Set(),lathes=new Set();
for(let t=0;t<7200;t++){
 advance(demo,1/60);
 const [mill,swiss]=demo.shop.personnel.workers;
 if(mill.to==null)mills.add(mill.at);
 if(swiss.to==null)lathes.add(swiss.at);
 assert(!(workerFor(demo,1)&&workerFor(demo,2)));
 assert(!(workerFor(demo,3)&&workerFor(demo,'saw')));
}
assert.deepEqual(mills,new Set([3,'saw']));
assert.deepEqual(lathes,new Set([1,2]));
assert(demo.bays.every(m=>m.done>0));
assert(Math.abs(demo.shop.laborSpent-2*capacity(demo).pay)<1e-6);
assert.deepEqual(audit(reload(demo)),team);
dismiss(demo,2);
assert.equal(audit(demo).length,4);
assert(!workerFor(demo,1)&&!workerFor(demo,2));
demo.shop.shifts=1;demo.shop.minutes=800;
for(const key of ['pack','driver','saw','qc:0',1,2,3])assert(!workerFor(demo,key));

// Legacy simple staffing keeps its people, rates and department identities
// when switching to named machining assignments.
const legacy=reload(productionLayout());
const prior=audit(legacy);
assert.equal(prior.length,11);
legacy.shop.postStaff.driver.name='Sage Lane';
enablePersonnel(legacy);
assert.deepEqual(audit(legacy).map(w=>w.name),prior.map(w=>w.name));
legacy.shop.qc.people=1;legacy.shop.support=0;
legacy.shop.line.packer=false;legacy.shop.truck='auto';
syncShift(legacy);audit(legacy);
assert(!workerFor(legacy,'driver')&&!workerFor(legacy,'support:0')&&!workerFor(legacy,'qc:1'));
assert(!Object.keys(legacy.shop.postStaff).some(k=>k.startsWith('pack')));
assert.deepEqual(audit(reload(legacy)),audit(legacy));

// Only migrate the original local demo. Keep changed staffing, external
// imports, and every machine counter and saved camera intact.
function restore(plan){
 const raw={active:0,shops:[{plan,state:{target:[1,2,3]}}]};
 const book=new Shops({getItem:key=>key===shelfKey?JSON.stringify(raw):null});
 assert(!book.recovery);assert.deepEqual(book.current.state.target,[1,2,3]);
 return book.current.plan
}
const old=productionLayout();advance(old,8);
const upgraded=restore(old);
assert.equal(audit(upgraded).length,5);
assert.deepEqual(upgraded.bays.map(m=>m.done),old.bays.map(m=>m.done));
assert.equal(upgraded.shop.minutes,old.shop.minutes);
assert.equal(audit(reload(old)).length,11);
enablePersonnel(old);delete old.shop.postStaff;
assert.equal(audit(restore(old)).length,5);
old.shop.personnel.workers[0].name='Pat Singh';
const custom=audit(restore(old));
assert.equal(custom.length,11);assert.equal(custom[0].name,'Pat Singh');
console.log('PASS · five people, both mill and Swiss assignments, department roster, payroll, legacy and custom shops')
