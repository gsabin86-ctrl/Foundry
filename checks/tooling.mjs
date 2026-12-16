import assert from 'node:assert/strict';
import {initial,insert,unit,readPlan} from '../src/shop.mjs';
import {capacity,freshJob} from '../src/ops.mjs';
import {emptyFloor,workpieceFloor} from '../src/shops.mjs';
import {toolPlan,moveSpare,spareAt,toolKey,cribName} from '../src/tooling.mjs';
import {startCareer,bookChange,careerStatus} from '../src/career.mjs';

const copy=p=>readPlan(JSON.parse(JSON.stringify(p)));
const old=initial();
delete old.shop.toolCrib;
old.bays.forEach(m=>delete m.spares);
const p=copy(old),summary=toolPlan(p);
assert.equal(p.shop.toolCrib,'manual');
assert.deepEqual([summary.count,summary.used,summary.capacity,summary.types,summary.holders,summary.tables],[1,11,30,9,2,1]);
const [first,second]=summary.entries.filter(e=>e.name.includes('profiling insert'));
assert.notEqual(first.m.id,second.m.id);
assert.notEqual(first.bin,second.bin);
assert.equal(toolKey(first.index),'T04');
const legacy=initial();
Object.assign(legacy.bays[0],{timing:2,spares:[0,2,3]});
Object.assign(legacy.bays[1],{timing:2,spares:[0,1]});
const migrated=copy(legacy);
assert.deepEqual(migrated.bays[0].spares,[0,3,4]);
assert.deepEqual(migrated.bays[1].spares,[0,1]);
assert.deepEqual(copy(migrated).bays[0].spares,[0,3,4]);
assert.equal(cribName(first.unit),'CR-01');
assert(moveSpare(first.m,first.index));
assert(!spareAt(second.m,second.index));
assert.throws(()=>moveSpare(first.m,-1));
const restored=copy(p),issued=toolPlan(restored).entries.filter(e=>e.issued);
assert.equal(issued.length,1);
assert.equal(issued[0].bin,first.bin);
assert.equal(issued[0].m.id,first.m.id);
assert(!moveSpare(issued[0].m,issued[0].index));
assert.equal(toolPlan(restored).out,0);
assert(insert(p,first.m));
assert.equal(toolPlan(p).out,1);
freshJob(first.m);
assert.equal(toolPlan(p).out,0);
for(const bad of [[0,0],[999],[-1],[.5],'0']){
 const broken=initial();broken.bays[0].spares=bad;
 assert.throws(()=>copy(broken),/Invalid tool assignment/)
}
for(const bad of ['foo','__proto__',3]){
 const broken=initial();broken.shop.toolCrib=bad;
 assert.throws(()=>copy(broken),/Invalid tool crib/)
}

const library=workpieceFloor();
const kits=toolPlan(library);
// Ø12 and Ø18 have distinct nonferrous and stainless/titanium cutters.
assert.deepEqual([kits.count,kits.used,kits.types,kits.holders,kits.tables],[2,40,29,6,3]);
for(const t of kits.entries)moveSpare(t.m,t.index);
const manual=capacity(library);
library.shop.toolCrib='vending';
const auto=capacity(library);
assert.deepEqual(auto.power.map((r,i)=>r[1]-manual.power[i][1]),[0,8,2]);
assert.equal(auto.investment-manual.investment,32000);
const switched=toolPlan(copy(library));
assert.equal(switched.out,40);
assert.deepEqual([switched.entries[36].unit,switched.entries[36].bin],[1,'A1']);
library.bays[6].auto=true;
assert.equal(toolPlan(library).tables,2);
assert.equal(toolPlan(library).holders,6);

const full=emptyFloor(initial());
assert.equal(toolPlan(full).count,1);
assert.equal(toolPlan(full).entries.length,0);
for(let i=1;i<=20;i++){
 assert(insert(full,unit('turn',full.next,0)));
 for(const mode of ['manual','vending']){
   const plan=toolPlan(full,mode);
   assert.equal(plan.used,i*5);
   assert.equal(plan.count,Math.ceil(i*5/(mode==='manual'?30:36)));
   assert.equal(new Set(plan.entries.map(t=>t.unit+t.bin)).size,plan.used)
 }
}
full.bays.splice(7);
assert.equal(toolPlan(full).count,2);
assert.equal(toolPlan(full,'vending').count,1);
full.bays.pop();
assert.equal(toolPlan(full).count,1);
const swiss=emptyFloor(initial());
for(let i=1;i<=20;i++)assert(insert(swiss,unit('swiss',swiss.next,2)));
assert.equal(toolPlan(swiss).used,120);
assert.equal(toolPlan(swiss).count,4);

const shop=emptyFloor(initial());
assert(startCareer(shop,'medium').ok);
const a=copy(shop),b=copy(a);
b.shop.toolCrib='vending';
assert.equal(bookChange(a,b).cost,16000);
assert.equal(careerStatus(a).cash-careerStatus(b).cash,16000);
const c=copy(b);
c.shop.toolCrib='manual';
assert.equal(bookChange(b,c).cost,-9600);
assert.equal(careerStatus(c).cash-careerStatus(b).cash,9600);
console.log('Tooling checked through 120 bins, including checkout, returns, job changes, legacy saves, power and Career costs.');
