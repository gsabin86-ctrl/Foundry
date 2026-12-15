import assert from 'node:assert/strict';
import {initial,productionLayout,unit,insert,readPlan} from '../src/shop.mjs';
import {emptyFloor} from '../src/shops.mjs';
import {advance,active,freshJob,getJob} from '../src/ops.mjs';
import {barLoadSeconds,orderMaterial,requestStock,freeStock,dispatch,switchLot,magazine,limit} from '../src/materials.mjs';
import {volume,consume,fill,concentration,dry,need} from '../src/fluids.mjs';
import {stockPath} from '../src/drive.mjs';
import {sawCycle,sawDemand,sawMotion,setupSeconds} from '../src/saw.mjs';
import {shortages} from '../src/materials.mjs';
const eq=(a,b)=>assert(Math.abs(a-b)<1e-6, a+' != '+b);
const setup=(...kinds)=>{
 // Independent receiving tests include support for hand-loaded magazines.
 const p=emptyFloor(productionLayout());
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
 const h=s.line.haul,t=stockPath(p,h);
 // Vendor flatbed takes 3.25 seconds to reach the receiving door.
 eq(t.at(h.time).truckZ,-27);
 advance(p,1.625/60);eq(t.at(h.time).truckZ,-13.5);
 advance(p,1.625/60);eq(t.at(h.time).truckZ,0);
 advance(p,t.pick-h.time+.01);
 assert(h.picked&&!h.placed);assert.throws(()=>requestStock(p,a,1));eq(a.stock.received,0);
 const copy=readPlan(JSON.parse(JSON.stringify(p)));
 advance(p,25);advance(copy,25);
 assert.deepEqual(copy.bays[0].stock,a.stock);eq(a.stock.round,30);eq(a.stock.local,0);
 assert.throws(()=>orderMaterial(p,a,1,'buy',.5));assert.throws(()=>requestStock(p,b,1));
 assert.throws(()=>requestStock(p,a,31));requestStock(p,a,27);dispatch(p);
 eq(freeStock(p,a),3);assert.throws(()=>requestStock(p,a,4));
 const stage=s.line.haul,d=stockPath(p,stage);
 advance(p,d.pick+.02);eq(a.stock.round,3);eq(a.stock.local,0);readPlan(p);
 advance(p,d.drop-stage.time+.001);eq(a.stock.staged,27);eq(a.stock.local,0);
 advance(p,d.duration-stage.time);eq(a.stock.transfer,0);
 advance(p,barLoadSeconds/120);eq(a.stock.transfer,.5);eq(a.stock.local,0);
 const carrying=readPlan(JSON.parse(JSON.stringify(p)));eq(carrying.bays[0].stock.transfer,.5);
 advance(p,barLoadSeconds/120);eq(a.stock.local,132);eq(a.stock.staged,26);
 advance(p,23*barLoadSeconds/60);eq(a.stock.staged,3);eq(a.stock.local+a.stock.used,24*132);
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
 s.line.attendant=true;advance(p,35);
 // Four separate rack transfers take 15 seconds each.
 eq(a.stock.cut,60);eq(a.stock.square,1);eq(a.stock.remnant,16);
 advance(p,(95*34+5*setupSeconds)/60-35);eq(a.stock.cut,95);eq(a.stock.square,0);eq(a.stock.remnant,0);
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
 // Require actual put-away, a reserved length and a complete cut before
 // releasing a single blank. Short orders stop until another truck arrives.
 const p=setup('mill','five'),s=p.shop,l=s.line,[m,other]=p.bays;
 l.saw=true;m.target=22;l.cutSec=1;
 const cycle=sawCycle(l,m);
 eq(cycle,34);
 assert.deepEqual([0,1,2,3].map(material=>sawCycle(l,{...m,material})),[34,65,37,249]);
 eq(sawCycle({...l,cutSec:90},m),90);
 assert.deepEqual(sawMotion({...l,cutTime:0},m),{feed:0,approach:0,plunge:0,retract:0,outfeed:0});
 eq(sawMotion({...l,cutTime:17},m).plunge,.5);
 eq(sawMotion({...l,cutTime:cycle-5},m).outfeed,0);
 eq(sawMotion({...l,cutTime:cycle},m).outfeed,1);
 orderMaterial(p,m,1,'saw');eq(sawDemand(p,m).order,1);
 assert(shortages(p).some(([key,msg,id])=>key==='intake'&&msg.includes('1 more')&&id===m.id));
 l.driver=false;advance(p,20);eq(m.stock.square,0);eq(l.sawId,0);eq(l.cutCount,0);
 l.driver=true;dispatch(p);
 const h=l.haul,path=stockPath(p,h);advance(p,path.drop-.001);
 assert(h.picked&&!h.placed);eq(l.sawId,0);eq(m.stock.remnant,0);
 advance(p,.001);assert(h.placed);eq(m.stock.square,1);eq(l.cutCount,0);
 advance(p,path.duration-h.time);
 eq(l.sawId,0);eq(m.stock.square,1);eq(m.stock.remnant,0);
 advance(p,(setupSeconds+cycle-.2)/60);
 eq(l.sawId,m.id);eq(m.stock.square,0);eq(m.stock.remnant,19);eq(m.stock.cut,0);
 assert.throws(()=>requestStock(p,m,1));
 const copy=readPlan(JSON.parse(JSON.stringify(p)));
 advance(copy,.2/60);advance(p,.2/60);eq(m.stock.cut,1);eq(l.cutCount,1);
 assert.deepEqual(copy.bays[0].stock,m.stock);assert.throws(()=>requestStock(p,other,1));
 advance(p,120);eq(l.cutCount,19);eq(m.stock.cut,19);eq(m.stock.remnant,0);
 eq(l.sawId,0);eq(m.done,0);assert.throws(()=>requestStock(p,m,20));
 requestStock(p,m,19);dispatch(p);
 const trip=l.haul;advance(p,stockPath(p,trip).pick+.01);
 assert(trip.picked&&!trip.placed);eq(sawDemand(p,m).blanks,3);
 advance(p,190);eq(m.done,19);eq(l.cutCount,19);eq(sawDemand(p,m).order,1);
 orderMaterial(p,m,1,'saw');eq(sawDemand(p,m).order,0);
 advance(p,50);eq(l.cutCount,22);eq(m.stock.cut,3);eq(m.stock.remnant,16);
 eq(m.stock.received,m.stock.used+m.stock.cut+m.stock.remnant);
 requestStock(p,m,3);advance(p,80);eq(m.done,22);eq(l.cutCount,22);
 m.target=26;advance(p,8);eq(m.stock.remnant,12);eq(m.stock.cut,4);
 eq(readPlan(p).bays[0].stock.remnant,12)
}
{
 // Import an old whole-bar cycle halfway through its fourth cut exactly once.
 const p=setup('mill'),m=p.bays[0],l=p.shop.line;
 l.saw=true;l.sawId=m.id;l.cutTime=3.5*l.cutSec;
 m.stock.method='saw';m.stock.received=19;delete m.stock.remnant;
 const q=readPlan(p),a=q.bays[0].stock;
 eq(a.remnant,16);eq(a.cut,3);eq(q.shop.line.cutTime,17);eq(q.shop.line.cutCount,3);
 const r=readPlan(q);eq(r.bays[0].stock.cut,3);eq(r.shop.line.cutTime,17);
 r.shop.line.attendant=false;advance(r,5);eq(r.shop.line.cutTime,17);
 r.shop.line.attendant=true;advance(r,17/60);eq(r.bays[0].stock.cut,4);
 eq(r.bays[0].stock.remnant,15);
 r.shop.shifts=1;r.shop.shiftHours=8;r.shop.minutes=480;
 advance(r,100);eq(r.bays[0].stock.cut,4);eq(r.shop.line.cutTime,0)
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
   assert(a.done&&b.done);eq(freeStock(p,a),1);assert(a.stock.staged<=1);eq(b.stock.bought,12)
 }
}
{
 const p=initial();p.version=6;delete p.shop.fluids;delete p.shop.archive;
 for(const m of p.bays){delete m.tank;delete m.stock.staged}
 const q=readPlan(p);assert.equal(q.version,7);assert(q.bays.every(m=>!dry(m)));
 advance(q,60);readPlan(q)
}
console.log('PASS · vendor, rack, lot isolation, staging, saw, press, evaporation, sensor, shift and legacy saves')
