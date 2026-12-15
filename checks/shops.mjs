import assert from 'node:assert/strict';
import {initial,readPlan,unit} from '../src/shop.mjs';
import {advance} from '../src/ops.mjs';
import {robotCell,gateHold} from '../src/handling.mjs';
import {Shops,emptyFloor,shelfKey} from '../src/shops.mjs';
const raw=initial();
for(const kind of ['swiss','turn','mill','five']){
 const m=unit(kind,9);m.auto=true;m.guard='open';
 const guarded=kind!=='turn';
 assert.equal(robotCell(m),guarded);
 assert.equal(gateHold(m),guarded);
 m.auto=false;assert(!robotCell(m))
}
raw.bays[0].guard='open';raw.bays[3].guard='open';
const p=readPlan(raw);
assert.equal(p.bays[0].guard,'open');assert.equal(p.bays[3].guard,'open');
const m=p.bays[3];m.stock.request=true;
const qty=m.stock.local;
advance(p,50);assert.equal(m.done,0);assert.equal(m.stock.local,qty);assert.equal(p.bays[0].done,0);
p.bays[0].guard='run';
m.guard='reset';advance(p,20);assert.equal(m.done,0);
m.guard='run';advance(p,40);assert(m.done>0);assert(p.bays[0].done>0);
const store=new Map();
store.set('foundry-shipping-layout-v6',JSON.stringify(raw));
const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
let b=new Shops(storage);
assert.equal(b.rows.length,1);
const first=b.current.plan;
assert(b.save(first,{tour:4,target:[3,4,5],speed:2,running:false,layers:{flow:false}}));
const i=b.create(first,b.current.state);
b.active=i;assert.notEqual(first.name,b.current.plan.name);
advance(b.current.plan,30);assert.equal(first.shop.minutes,0);
assert(b.save(b.current.plan,{speed:4}));
b=new Shops(storage);assert.equal(b.active,1);assert.equal(b.rows[0].state.running,false);assert.equal(b.rows[0].state.tour,4);
assert.equal(b.current.state.speed,4);assert.equal(b.current.plan.shop.minutes,30);
const bad=JSON.parse(store.get(shelfKey));bad.shops.push({plan:{}});
assert.throws(()=>b.importData(bad));assert.equal(b.rows.length,2);
const active=b.importData(JSON.parse(store.get(shelfKey)));
assert.equal(active,3);assert.equal(b.rows.length,4);
const q=emptyFloor(initial());assert.equal(readPlan(q).bays.length,0);assert.equal(q.shop.shipping.slots.filter(Boolean).length,0);
const blocked=new Shops({getItem:()=>null,setItem:()=>{throw Error('quota')}});
assert.equal(blocked.save(initial(),{}),false);
assert.equal(blocked.create(first),1);
console.log('PASS · gate holds, open feeders, independent shops, legacy migration and collection backup')
