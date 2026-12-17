import assert from 'node:assert/strict';
import {sizes,machineSize,fitsMachine,defaults} from '../src/sizes.mjs';
import {feederSpan} from '../src/swiss-workholding.mjs';
import {unit,initial,insert,readPlan,air,mx,stageX} from '../src/shop.mjs';
import {emptyFloor} from '../src/shops.mjs';
import {drawing,minimumCycle} from '../src/workpieces.mjs';
import {switchLot,orderMaterial} from '../src/materials.mjs';
import {maxStages} from '../src/floor.mjs';
import {sites} from '../src/transfer.mjs';
import {machinePrice,bookChange,startCareer} from '../src/career.mjs';

const copy=p=>readPlan(JSON.parse(JSON.stringify(p)));
const near=(a,b)=>assert(Math.abs(a-b)<1e-9,a+' vs '+b);
assert.deepEqual(sizes.swiss.map(({w,d})=>[w,d]),[
 [1.865,.795],[1.84,.97],[2.12,1.22],[2.52,1.382],[2.52,1.382]
]);
for(const s of sizes.swiss)near(feederSpan(s),5.165+s.w/2);
{
 const p=initial(),vf=p.bays[2],umc=p.bays[3];
 delete vf.timing;delete umc.timing;
 Object.assign(vf,{cycle:225,seconds:45});
 Object.assign(umc,{cycle:501,seconds:100});
 const old=structuredClone(p);
 for(const v of old.bays)delete v.timing;
 Object.assign(old.bays[0],{cycle:90,seconds:45});
 Object.assign(old.bays[2],{cycle:78,timedMill:true,seconds:39});
 const upgraded=copy(old);
 for(const i of [0,2]){
   const v=upgraded.bays[i];
   assert.equal(v.cycle,minimumCycle(v));assert.equal(v.seconds,v.cycle/2)
 }
 const current=copy(p),m=current.bays[2];
 assert.equal(m.cycle,minimumCycle(m));near(m.seconds/m.cycle,.2);
 const five=current.bays[3];
 assert.equal(five.cycle,minimumCycle(five));near(five.seconds/five.cycle,100/501);
 m.cycle=225;assert.equal(copy(current).bays[2].cycle,minimumCycle(m))
}
{
 const p=initial(),m=p.bays[0];
 Object.assign(m,{timing:2,cycle:47,seconds:11.75});
 const q=copy(p),v=q.bays[0];
 assert.equal(v.cycle,minimumCycle(v));near(v.seconds,v.cycle/4);
 assert.equal(v.timing,3);
 m.cycle=53;assert.equal(copy(p).bays[0].cycle,minimumCycle(m));
 v.cycle=47;assert.equal(copy(q).bays[0].cycle,minimumCycle(v));
 // The current machine's spindle limits govern even on a legacy order.
 const r=emptyFloor(initial());insert(r,unit('swiss',1,1,'sl8'));
 Object.assign(r.bays[0],{timing:2,material:3,cycle:51,seconds:25.5});
 const s=copy(r).bays[0];
 assert.equal(s.cycle,minimumCycle(s));near(s.seconds,s.cycle/2);
 Object.assign(p.bays[2],{timing:2,cycle:225,seconds:100});
 assert.equal(copy(p).bays[2].cycle,minimumCycle(p.bays[2]))
}
for(const [kind,profiles] of Object.entries(sizes)){
 assert.equal(unit(kind,1).size,defaults[kind]);
 let area=0,price=0;
 for(const spec of profiles){
   const p=emptyFloor(initial());
   for(let i=0;i<3;i++){
     const cell=unit(kind,p.next,i,spec.id);
     assert(insert(p,cell));
     const m=p.bays.at(-1);
     assert.equal(machineSize(m),spec);
     assert.equal(m.amps,spec.amps);
     assert.equal(air(m),spec.flow+Number(m.auto));
     assert.equal(m.price,spec.price);
     assert(fitsMachine(m,drawing(m)));
     assert.equal(m.cycle,minimumCycle(m));
     if(spec.travel){
       assert.equal(sites(m).belt[0],spec.w/2+.36);
       assert.equal(maxStages(m),kind==='jet'?4:5);
       for(let count=1;count<=maxStages(m);count++){
         let prev=mx+spec.w/2+.73;
         for(let j=0;j<count;j++){
           const x=stageX(j,count,m);
           assert(x-prev>=(j>0?1.15:.58),'outfeed clearance '+spec.id);
           prev=x
         }
         assert(prev<=6.52+1e-8)
       }
     }
   }
   if(kind==='jet'){
     const a=p.bays[0];
     a.route=Array(maxStages(a)).fill('deburr');
     assert.equal(copy(p).bays[0].route.length,4);
     a.route.push('deburr');
     assert.throws(()=>copy(p),/Invalid operations settings/);
     a.route.pop()
   }
   const saved=copy(p);
   assert.deepEqual(saved.bays.map(m=>m.size),Array(3).fill(spec.id));
   // The larger spindle option uses the same L32 enclosure.
   if(spec.id==='sl38')near(spec.w*spec.d,area);
   else assert(spec.w*spec.d>area);
   assert(machinePrice(p.bays[0])>price);
   area=spec.w*spec.d;price=machinePrice(p.bays[0]);
   if(kind==='swiss'&&spec.bar<12.7){
     const m=p.bays[0];
     assert.equal(m.job,1);
     assert.throws(()=>switchLot(p,m,1,0),/capacity/);
     m.job=0;assert.throws(()=>orderMaterial(p,m,2),/capacity/)
   }
 }
}
{
 const p=initial(),m=p.bays[0];
 m.size='sl8';assert.throws(()=>copy(p),/capacity/);
 m.size='vf6';assert.throws(()=>copy(p),/size/);
 for(const v of p.bays)delete v.size;
 m.seconds=10;m.cycle=20;
 const q=copy(p);
 assert.equal(q.bays[0].seconds,q.bays[0].cycle/2);
 assert.deepEqual(q.bays.map(v=>v.size),['sl32','sl32','vf2','umc500']);
 assert.equal(copy(q).bays[0].seconds,q.bays[0].seconds)
}
{
 const p=emptyFloor(initial());insert(p,unit('turn',1));
 const m=p.bays[0];m.jawMin=32;m.jawMax=48;
 assert.equal(copy(p).bays[0].jawMin,32);
 m.jawMax=37;assert.throws(()=>copy(p),/capacity/)
}
{
 const p=emptyFloor(initial());assert(startCareer(p,'medium').ok);
 const q=copy(p);insert(q,unit('mill',1));
 assert.equal(bookChange(p,q).cost,machinePrice(q.bays[0]));
 const r=copy(q);r.bays[0].size='vf6';
 assert.equal(bookChange(q,r).cost,machineSize('mill').price*-.6+machineSize(r.bays[0]).price)
}
console.log('PASS · '+Object.values(sizes).flat().length+' machine profiles, work envelopes, Swiss stock, chuck setup, conveyor alignment, trade-in costs and older jobs')
