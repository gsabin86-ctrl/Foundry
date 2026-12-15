import {onePerson} from '../src/task-catalog.mjs';
import assert from 'node:assert/strict';
import {initial,unit,readPlan,where,canInsert,report} from '../src/shop.mjs';
import {emptyFloor,cameraState} from '../src/shops.mjs';
import {capacity} from '../src/ops.mjs';
import {pressureKit} from '../src/pump-layout.mjs';
import {utilityPlan} from '../src/utility-layout.mjs';
import {machinePrice,careerStatus,bookChange,startCareer} from '../src/career.mjs';
import {configureMachine,purchaseQuote,retimeSetup} from '../src/purchase.mjs';
import {cycleSecond,beltTime,millTime} from '../src/transfer.mjs';
import {trayLayout} from '../src/tray-layout.mjs';

const copy=p=>readPlan(JSON.parse(JSON.stringify(p)));
const legacy=initial();
for(const m of legacy.bays)delete m.highPressure;
assert(copy(legacy).bays.every(m=>m.highPressure===false));
legacy.bays[1].highPressure=1;
assert.throws(()=>copy(legacy));
const fixture={type:'pump',id:2,unit:0};
assert.deepEqual(cameraState({fixture}).fixture,fixture);

const floor=mode=>{
 const p=emptyFloor(initial());
 p.shop.transport='cart';onePerson(p);
 assert(startCareer(p,mode).ok);
 return copy(p)
};
function candidate(p,kind,pressure){
 const base=unit(kind,p.next);
 return configureMachine(base,{size:base.size,auto:true,lights:true,packMode:'follow',barRobot:kind==='swiss',
   autoFill:true,press:true,highPressure:pressure})
}
for(const mode of ['medium','creative'])for(const kind of ['swiss','mill','turn','five']){
 const p=floor(mode),before=structuredClone(p);
 const base=purchaseQuote(p,candidate(p,kind,false),0),offer=purchaseQuote(p,candidate(p,kind,true),0);
 assert(base.ok&&offer.ok);
 assert.deepEqual(p,before,'Shopping must not change the shop');
 const {added,items,bill,total}=offer;
 assert(added.highPressure&&added.auto&&added.tank.auto&&added.press);
 assert.equal(added.id,p.next);assert.equal(added.done,0);
 assert.equal(total,base.total+pressureKit.cost);
 assert.equal(total,machinePrice(added,p));
 assert.equal(items.filter(a=>a.key==='highPressure').length,1);
 assert.equal(items.find(a=>a.key==='cart').cost,450);
 const installed=copy(offer.next),standard=copy(base.next);
 assert.equal(careerStatus(installed).cash,careerStatus(p).cash);
 assert.deepEqual(bookChange(p,installed),bill);
 assert.equal(bill.cost,mode==='creative'?0:total);
 assert.equal(careerStatus(installed).cash,bill.cash);
 assert.deepEqual(installed.shop.fluids,standard.shop.fluids);
 assert.equal(report(installed).load,report(standard).load);
 const cost=capacity(installed),plain=capacity(standard);
 assert.equal(cost.power[0][1]-plain.power[0][1],pressureKit.amps);
 assert.equal(cost.equipment-plain.equipment,pressureKit.cost);
 const drop=utilityPlan(installed).three.filter(v=>v.name.includes(pressureKit.name));
 assert.equal(drop.length,1);assert.equal(drop[0].load,pressureKit.amps);
 const retrofit=copy(standard),m=retrofit.bays[0];
 m.highPressure=true;retimeSetup(standard.bays[0],m);
 assert.equal(m.cycle,added.cycle);assert(m.cycle<base.added.cycle);
 assert.equal(bookChange(standard,retrofit).cost,mode==='creative'?0:pressureKit.cost);
 const saved=copy(retrofit);
 assert(saved.bays[0].highPressure);
 assert.equal(bookChange(retrofit,saved).cost,0);
 const sell=copy(saved);
 sell.bays[0].highPressure=false;retimeSetup(saved.bays[0],sell.bays[0]);
 assert.equal(bookChange(saved,sell).cost,mode==='creative'?0:-.6*pressureKit.cost);
 assert.equal(sell.bays[0].cycle,base.added.cycle);
 if(kind==='mill'||kind==='five')for(const t of [3,12,15,25,beltTime-.01,beltTime,beltTime+.01,39.9]){
   const old={...base.added,seconds:cycleSecond(base.added,t)},q={...old,highPressure:true};
   retimeSetup(old,q);
   assert(Math.abs(millTime(q)-t)<1e-8);
   assert.equal(q.seconds>=cycleSecond(q,beltTime),t>=beltTime)
 }
}
const demo=initial(),original=structuredClone(demo);
const source=demo.bays[0];
const options={size:'sl8',auto:false,lights:true,packMode:'person',barRobot:false,autoFill:false,press:false,highPressure:true};
const oil=candidate(demo,'mill',false);
const filled=purchaseQuote(demo,configureMachine(oil,{...options,size:oil.size,oil:true}),demo.bays.length);
assert(filled.ok&&filled.added.oil&&filled.added.tank.oil===48&&filled.added.tank.water===0);
assert.equal(demo.shop.fluids.oil-filled.next.shop.fluids.oil,48);
const quote=options=>purchaseQuote(demo,configureMachine(source,options,true),where(demo,source.kind));
assert(!quote(options).ok);
const cloned=quote({...options,size:source.size});
assert(cloned.ok);assert.equal(cloned.added.tray.size,trayLayout(cloned.added).capacity);
assert.deepEqual(cloned.added.route,source.route);
assert.deepEqual(demo,original);
const hard=floor('hard'),high=candidate(hard,'five',true);
const first=purchaseQuote(hard,unit('mill',1),0);
const next=copy(first.next);assert(bookChange(hard,next).ok);
const raw=structuredClone(next),denied=purchaseQuote(next,{...high,size:'umc1000'},1);
assert(!denied.ok&&denied.bill.shortfall>0);assert.deepEqual(next,raw);
next.depth=40;assert(!canInsert(next));
console.log('Purchase quotes, Creative and Career, duplication, denied purchase, resale, pump retrofits, clock handoffs and legacy saves passed.');
