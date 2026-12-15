import assert from 'node:assert/strict';
import {productionLayout,readPlan,insert} from '../src/shop.mjs';
import {Shops} from '../src/shops.mjs';
import {active,advance,capacity,finishBlocked,finishDefaults,finishReady,finishStaffed,runHours} from '../src/ops.mjs';

{
 const p=productionLayout();
 assert(finishStaffed(p.bays[2],1));
 assert(finishStaffed(p.bays[3],0));
 for(const m of p.bays)delete m.finishing;
 const old=readPlan(p);
 for(const m of old.bays)assert.deepEqual(m.finishing,m.route.map(finishDefaults));
 assert.equal(runHours(old.shop,old.bays[3]),24);
 const broken=structuredClone(old);
 broken.bays[3].finishing[0].wage=-1;
 assert.throws(()=>readPlan(broken));
 broken.bays[3].finishing[0]={staffed:'yes',assigned:true,wage:37};
 assert.throws(()=>readPlan(broken))
}
{
 const p=productionLayout(),s=p.shop,m=p.bays[3];
 s.shifts=1;s.shiftHours=8;
 m.route=['grind','optical','grind'];
 m.finishing=m.route.map(finishDefaults);
 const base=capacity(p);
 assert(active(s,m));assert.equal(runHours(s,m),24);
 const [a,qc,b]=m.finishing;
 assert.equal(qc,null);
 Object.assign(a,{staffed:true,wage:31});
 Object.assign(b,{staffed:true,wage:43});
 const c=capacity(p);
 assert.equal(c.pay-base.pay,74);
 assert.equal(c.crew-base.crew,2);
 assert.equal(c.labor-base.labor,74*8);
 assert.equal(runHours(s,m),8);
 assert(finishReady(s,m,1));assert(!finishBlocked(s,m));
 b.assigned=false;
 const missing=capacity(p);
 assert(missing.alerts.some(([type,msg])=>type==='crew'&&msg.includes('3 Grinding')));
 assert.equal(missing.crew,base.crew+1);assert.equal(missing.pay,base.pay+31);
 assert.equal(runHours(s,m),0);
 assert(!active(s,m));assert(finishBlocked(s,m));
 const snapshot=()=>[m.stock.used,m.done,m.seconds,m.tank.hours];
 const before=snapshot();
 advance(p,15);
 assert.deepEqual(snapshot(),before);
 assert(Math.abs(s.laborSpent-missing.pay/4)<1e-5);
 b.assigned=true;
 assert(active(s,m));advance(p,1);assert(Math.abs(m.seconds-60)<1e-6);
 s.minutes=479.5;
 const labor=s.laborSpent;
 advance(p,1);
 assert(Math.abs(m.seconds-90)<1e-6);
 assert(Math.abs((s.laborSpent-labor)-c.pay/120)<1e-5);
 assert(!finishReady(s,m,0));assert(!active(s,m));
 a.staffed=b.staffed=false;
 assert(active(s,m));
 advance(p,1);assert(Math.abs(m.seconds-150)<1e-6);
 a.staffed=b.staffed=true;
 s.minutes=1439.5;advance(p,1);assert(Math.abs(m.seconds-150)<1e-6);
 assert(!active(s,m));assert.equal(runHours(s,m),7.75);
 advance(p,15);assert(Math.abs(m.seconds-180)<1e-6);assert(active(s,m));
 const saved=readPlan(structuredClone(p));
 assert.deepEqual(saved.bays[3].finishing,m.finishing);
 saved.bays[3].stock.operator=false;
 assert(insert(saved,saved.bays[3],4));
 const dup=saved.bays[4];
 assert.equal(dup.stock.operator,false);
 assert.deepEqual(dup.finishing,m.finishing);
 dup.finishing[0].wage=37;
 assert.equal(saved.bays[3].finishing[0].wage,31);
 const book=new Shops({getItem:()=>null,setItem:()=>{}});
 const idx=book.create(saved);
 const clone=new Shops({getItem:()=>null,setItem:()=>{}});
 clone.importData(book.exportData());
 assert.deepEqual(clone.rows[idx+1].plan.bays[4].finishing,dup.finishing)
}
console.log('PASS · independent finishing assignments, labor, shift stops, legacy saves and copies');
