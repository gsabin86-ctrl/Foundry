import assert from 'node:assert/strict';
import {drawing,jobs,stockFits,lengthYield,getJob} from '../src/workpieces.mjs';
import {initial,insert,readPlan,unit} from '../src/shop.mjs';
import {emptyFloor,workpieceFloor} from '../src/shops.mjs';
import {orderMaterial,requestStock,switchLot,stockFor,unitSize} from '../src/materials.mjs';
import {advance,active} from '../src/ops.mjs';
import {parts} from '../src/shipping.mjs';
import {printView} from '../src/drawing.js';

const drawings=new Set(),shapes=new Set();
const yields={swiss:[127,132,189],turn:[125,250,109],mill:[19,19,19],five:[19,19,19]};
for(const kind of Object.keys(yields)){
 assert.equal(jobs[kind].length,3);
 for(let job=0;job<3;job++){
   const u=unit(kind,1,job),a=drawing(u),g=a.geometry;
   drawings.add(a.code);
   shapes.add(JSON.stringify(g.form||g.cuts.map(c=>[c.outline,c.depth,c.angle])));
   assert.equal(a.yieldCount,yields[kind][job]);assert.deepEqual(getJob(u),jobs[kind][job]);
   assert.equal(a.round,['swiss','turn'].includes(kind));assert(a.net>0&&a.net<a.blank);
   const print=printView(u);assert(print.includes(a.code)&&!(/NaN|undefined/.test(print)));
   for(let material=0;material<4;material++){
     const m={...u,material};m.stock=stockFor(m,true);
     assert(stockFits(m));assert.equal(unitSize(m),a.yieldCount);
     const d=drawing(m);assert.equal(parts(m),d.weight);
     assert(Math.abs((d.blankLb-d.weight)*.45359237-d.chipKg)<.001);
     if(d.round){
       assert(d.barIn*25.4>=g.diameterMM);
       assert(!d.tools.some(t=>/end mill/i.test(t)));
       assert.equal(d.tools.some(t=>/drill/i.test(t)),!!g.boreMM);
       assert.match(d.tools.at(g.edge?-2:-1),/Parting/);
       if(g.edge)assert.match(d.tools.at(-1),/Rear chamfer/);
       m.stock.diameter+=.25;assert(!stockFits(m))
     }else{
       assert.match(d.tools[0],/end mill/);
       assert.equal(g.holes.every(h=>!!h.angle),kind==='five');
       m.stock.method='buy';assert.equal(unitSize(m),1)
     }
   }
 }
}
{
 const p=readPlan(workpieceFloor());
 assert.deepEqual(new Set(p.bays.map(m=>drawing(m).code)),drawings);
 advance(p,15);assert(readPlan(p).bays.every(m=>m.done>0));
}
assert.equal(drawings.size,12);assert.equal(shapes.size,12);
assert.throws(()=>drawing({kind:'swiss',job:'AM-304'}));
{
 const p=emptyFloor(initial());insert(p,unit('swiss',1));
 const m=p.bays[0];m.stock.drawing='AM-304';m.stock.round=10;
 assert.throws(()=>readPlan(p),/drawing/);
 assert.throws(()=>orderMaterial(p,m,1),/new lot/);
 assert.throws(()=>requestStock(p,m,1),/new lot/);
 m.stock.local=1;assert(!active(p.shop,m));advance(p,4);assert.equal(m.done,0)
}
{
 const p=emptyFloor(initial());insert(p,unit('swiss',1));
 const a=p.bays[0].stock;delete a.drawing;a.round=2;a.received=96;
 const q=readPlan(p);assert.equal(lengthYield(q.bays[0]),48);
 a.diameter=.25;a.want=1;
 const r=readPlan(p),m=r.bays[0];assert(!stockFits(m));assert.equal(m.stock.want,0);
 switchLot(r,m,m.material,m.job,true);assert(stockFits(m));
 assert.equal(lengthYield(m),127);assert.equal(r.shop.archive[0].round,2)
}
console.log('PASS · 12 unique drawings, 48 alloy variants, compatible stock, yields, mass and old lots')
