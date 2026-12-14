import assert from 'node:assert/strict';
import {emptyFloor} from '../src/shops.mjs';
import {initial,readPlan,insert,unit} from '../src/shop.mjs';
import {accept,packingCount,cartonEvent} from '../src/shipping.mjs';
import {serve,operatorCount,wages} from '../src/materials.mjs';
const reload=p=>readPlan(JSON.parse(JSON.stringify(p)));
const p=emptyFloor(initial());
assert.equal(packingCount(p),0);
for(let i=1;i<=5;i++){
 assert(insert(p,unit('swiss',i)));
 assert.equal(packingCount(p),i<=4?1:2)
}
const s=p.shop,l=s.line;
const n=operatorCount(p),pay=wages(p);
p.width=80;
assert.equal(packingCount(p),1);
assert.equal(operatorCount(p),n-1);
assert.equal(wages(p),pay-l.packWage);
p.width=100;
const m=p.bays[0];
accept(s,m,3);s.processed+=3;
const lot=s.shipping.lots[0];lot.check=0;lot.ready=3;
l.packSec=30;
serve(p,15);assert.equal(l.packed,0);
const restored=reload(p);
serve(restored,15);assert.equal(restored.shop.line.packed,2);
serve(p,15);assert.equal(l.packed,2);
assert.equal(cartonEvent(l,1).pad,0);
assert.equal(cartonEvent(l,0).pad,0);
p.bays.forEach(m=>m.outside=true);
assert.equal(packingCount(p),1);
serve(p,29);assert.equal(l.packed,2);
serve(p,1);assert.equal(l.packed,3);
assert.equal(packingCount(p),0);
assert.equal(l.cartons,357);
assert.equal(s.shipping.slots[0].count,3);
assert.equal(packingCount(reload(p)),0);
console.log('PASS · parallel packing, payroll, width limits, partial cycles and backlog contraction')
