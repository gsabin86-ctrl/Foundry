import assert from 'node:assert/strict';
import {initial,unit,insert,readPlan} from '../src/shop.mjs';
import {emptyFloor} from '../src/shops.mjs';
import {advance,active,freshJob,getJob} from '../src/ops.mjs';
import {orderMaterial,requestStock,freeStock,dispatch,switchLot,magazine,limit} from '../src/materials.mjs';
import {volume,consume,fill,concentration,dry,need} from '../src/fluids.mjs';
import {stockPath} from '../src/drive.mjs';
const eq=(a,b)=>assert(Math.abs(a-b)<1e-6, a+' != '+b);
const setup=(...kinds)=>{
 const p=emptyFloor(initial());
 for(const k of kinds)assert(insert(p,unit(k,p.next),p.bays.length));
 return readPlan(p)
};
{
 const p=setup('swiss','swiss'),[a,b]=p.bays,s=p.shop;
 eq(s.fluids.oil,46);eq(s.fluids.oilUsed,64);
 advance(p,50);eq(a.done,0);eq(volume(a.tank),32);
 assert.throws(()=>requestStock(p,a,1));
 assert.throws(()=>orderMaterial(p,a,30,'buy',.25),/requires/);
 switchLot(p,a,2,1);a.job=1;a.material=2;freshJob(a);a.cycle=getJob(a)[3];a.target=10000;
 orderMaterial(p,a,30,'buy',.25);assert.equal(magazine(a),24);
 assert.throws(()=>orderMaterial(p,a,4));
 assert.throws(()=>switchLot(p,a,0,1));
 s.line.driver=false;advance(p,25);eq(a.stock.round,0);
 s.line.driver=true;dispatch(p);
 const h=s.line.haul,t=stockPath(p,h);advance(p,t.pick+.01);
 assert(h.picked&&!h.placed);assert.throws(()=>requestStock(p,a,1));eq(a.stock.received,0);
 const copy=readPlan(JSON.parse(JSON.stringify(p)));
 advance(p,25);advance(copy,25);
 assert.deepEqual(copy.bays[0].stock,a.stock);eq(a.stock.round,30);eq(a.stock.local,0);
 assert.throws(()=>orderMaterial(p,a,1,'buy',.5));assert.throws(()=>requestStock(p,b,1));
 assert.throws(()=>requestStock(p,a,31));requestStock(p,a,27);dispatch(p);
 eq(freeStock(p,a),3);assert.throws(()=>requestStock(p,a,4));
 const stage=s.line.haul,d=stockPath(p,stage);
 advance(p,d.pick+.02);eq(a.stock.round,3);eq(a.stock.local,0);readPlan(p);
 advance(p,d.drop-stage.time+.001);eq(a.stock.staged,3);eq(a.stock.local,24*132);
 advance(p,150);assert(a.done>132);assert(a.stock.staged<3);
 eq(a.stock.received,a.stock.used+a.stock.local+(a.stock.staged+a.stock.round)*132);
 switchLot(p,a,a.material,a.job,true);freshJob(a);eq(a.stock.round,0);
 assert(s.archive[0].received>s.archive[0].used);readPlan(p)
}
{
 const p=setup('mill','five'),[a,b]=p.bays,s=p.shop;
 assert.throws(()=>orderMaterial(p,a,5,'saw'));
 s.line.saw=true;orderMaterial(p,a,5,'saw');orderMaterial(p,b,55,'machined');
 s.line.attendant=false;advance(p,60);
 eq(a.stock.square,5);eq(b.stock.bought,55);eq(a.stock.cut,0);assert.throws(()=>requestStock(p,a,1));
 assert.throws(()=>orderMaterial(p,b,15,'buy'));
 s.line.attendant=true;advance(p,35);eq(a.stock.cut,95);eq(a.stock.square,0);
 requestStock(p,a,17);requestStock(p,b,17);advance(p,25);
 for(const v of [a,b]){
   assert(v.done>0);eq(v.stock.local+v.stock.staged+v.stock.used,17);
   assert(concentration(v)>10);const {oil,water}=need(s,v);
   assert(oil/(water+oil)<.1);assert(fill(s,v));eq(concentration(v),10);
   eq(volume(v.tank),v.tank.size)
 }
 readPlan(p)
}
{
 const p=setup('swiss'),m=p.bays[0],s=p.shop;
 m.press=true;consume(s,m,8760,getJob(m)[4]);eq(m.tank.lost,5);eq(m.tank.returned,87.6);
 eq(volume(m.tank),27);assert(fill(s,m));eq(s.fluids.oil,73);
 m.press=false;consume(s,m,2000,getJob(m)[4]);assert(dry(m));eq(volume(m.tank),24);
 m.stock.local=48;const t=m.tank.hours;
 advance(p,60);eq(m.done,0);eq(m.tank.hours,t);assert(!active(s,m));
 m.tank.auto=true;advance(p,10);assert(m.done>0);assert(!dry(m));eq(m.tank.tops,2)
}
{
 const p=setup('mill','swiss','swiss','swiss','swiss'),s=p.shop,m=p.bays[0];
 assert(dry(p.bays[4]));s.fluids.oil+=55;assert(fill(s,p.bays[4]));
 m.tank.auto=true;const f=s.fluids;
 s.water=false;consume(s,m,135,.51);eq(m.tank.tops,0);
 s.water=true;const before=f.concentrate;
 consume(s,m,1,.51);eq(m.tank.tops,1);assert(before-f.concentrate<.2);
 eq(concentration(m),10);eq(volume(m.tank),48);eq(f.waterUsed,f.waterToday);
 advance(p,1440);eq(f.waterToday,0);readPlan(p)
}
{
 for(const width of [80,100,200]){
   const p=setup('turn','mill'),[a,b]=p.bays;p.width=width;
   p.shop.shipping.limits.forks=160;
   assert(limit(p,a,true)<10);orderMaterial(p,a,10);orderMaterial(p,b,20,'buy');
   advance(p,150);eq(a.stock.round,10);eq(b.stock.bought,20);
   requestStock(p,a,9);requestStock(p,b,8);advance(p,120);readPlan(p);
   assert(a.done&&b.done);eq(a.stock.round,1);eq(b.stock.bought,12)
 }
}
{
 const p=initial();p.version=6;delete p.shop.fluids;delete p.shop.archive;
 for(const m of p.bays){delete m.tank;delete m.stock.staged}
 const q=readPlan(p);assert.equal(q.version,7);assert(q.bays.every(m=>!dry(m)));
 advance(q,60);readPlan(q)
}
console.log('PASS · vendor, rack, lot isolation, staging, saw, press, evaporation, sensor, shift and legacy saves')
