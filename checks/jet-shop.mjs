import assert from 'node:assert/strict';
import {emptyFloor,waterjetFloor} from '../src/shops.mjs';
import {unit,insert,readPlan,productionLayout} from '../src/shop.mjs';
import {orderMaterial,requestStock,freeStock} from '../src/materials.mjs';
import {advance,capacity} from '../src/ops.mjs';
import {machineState} from '../src/machine-state.mjs';
import {jetProgram} from '../src/jet-path.mjs';
import {garnetLpm,garnetCapacity,waterGpm,garnetPrice} from '../src/jet-service.mjs';
import {startCareer,bookChange} from '../src/career.mjs';
import {purchaseQuote} from '../src/purchase.mjs';
import {drawing} from '../src/workpieces.mjs';
import {tasksFor} from '../src/task-catalog.mjs';
const near=(v,expected)=>assert(Math.abs(v-expected)<1e-6,v+' vs '+expected);
const copy=p=>readPlan(JSON.parse(JSON.stringify(p)));

// Receive five bought plates against a two-part order. The rest go to reserve.
for(let job=0;job<3;job++){
 const p=emptyFloor(productionLayout()),s=p.shop;
 s.line.saw=true;const previous={...s.fluids};
 insert(p,unit('jet',1,job));
 const m=p.bays[0];
 assert.deepEqual(s.fluids,previous);
 assert.equal(m.stock.method,'buy');
 assert.throws(()=>orderMaterial(p,m,5,'saw'));
 assert.throws(()=>orderMaterial(p,m,5,'machined'));
 m.target=2;orderMaterial(p,m,5);
 advance(p,6);assert.equal(freeStock(p,m),2);requestStock(p,m,2);
 advance(p,48);
 assert.equal(m.stock.used,2);assert.equal(m.done,2);assert.equal(s.line.packed,2);
 assert.equal(s.warehouse[0].qty,3);assert.equal(s.warehouse[0].kind,'jet');
 const time=2*jetProgram(m).cutting/60;
 near(s.fluids.waterUsed,time*waterGpm);near(m.jet.water,s.fluids.waterUsed);
 near(m.jet.used,time*garnetLpm);near(m.jet.offcuts,2*drawing(m).chipKg);
 near(m.jet.used+m.jet.garnet,garnetCapacity);assert.equal(s.fluids.concentrateUsed,0);
 assert.equal(m.hopper+m.chipBuffer+m.sack,0);
 assert.deepEqual(copy(p).bays[0].jet,m.jet)
}
{
 const p=copy(waterjetFloor()),m=p.bays[0],s=p.shop;
 assert.equal(machineState(s,m).state,'production');
 assert.equal(capacity(p).alerts.length,0);
 assert(tasksFor(p).some(t=>t.key===m.id));
 assert(!tasksFor(p).some(t=>t.key==='coolant:'+m.id));
 advance(p,138);assert.equal(m.done,12);assert.equal(s.line.packed,12);assert(m.cart.trips>0);
 near(m.jet.used,12*jetProgram(m).cutting*garnetLpm/60);copy(p)
}
// Exhaustion holds the same plate at exactly the point of interruption.
for(const resource of ['water','garnet']){
 const p=waterjetFloor(),s=p.shop,m=p.bays[0],before=m.seconds;
 if(resource==='water')s.waterGal=s.fluids.waterToday+waterGpm/60;
 else m.jet.garnet=garnetLpm/60;
 advance(p,1);
 near(m.seconds,before+1);assert.equal(m.stock.used,0);
 assert.equal(machineState(s,m).reason,resource==='water'?'Daily water limit':'Refill garnet');
 const resumed=copy(p),q=resumed.bays[0];
 advance(resumed,.5);near(q.seconds,m.seconds);
 q.jet.garnet=garnetCapacity;resumed.shop.waterGal=1600;
 advance(resumed,1);assert.equal(q.done,1);assert.equal(q.stock.used,1);copy(resumed)
}
{
 const p=emptyFloor(productionLayout());
 startCareer(p,'hard');const buy=purchaseQuote(p,unit('jet',1),0);
 assert(buy.ok);assert(!buy.items.some(v=>['sensor','press','hopper','highPressure'].includes(v.key)));
 const q=buy.next;q.bays[0].jet.garnet=50;
 const refill=copy(q);refill.bays[0].jet.garnet=100;
 assert(bookChange(q,refill).ok);near(refill.shop.career.supplies-q.shop.career.supplies,50*garnetPrice);
 const malformed=structuredClone(q);malformed.bays[0].jet.garnet=120;
 assert.throws(()=>copy(malformed));
 const old=productionLayout();old.utilities.push({name:'Service',unit:'kW',max:200,base:1,loads:{swiss:1,mill:1,turn:2,five:2}});
 assert.equal(copy(old).utilities[0].loads.jet,0)
}
console.log('PASS 55100 receiving, warehouse, jet time, alarms, refill, save, cart, QC, packing and Career billing');
