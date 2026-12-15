import assert from 'node:assert/strict';
import {Matrix4,Vector3} from 'three';
import {unit,initial,insert,readPlan} from '../src/shop.mjs';
import {advance,metals} from '../src/ops.mjs';
import {emptyFloor,barDeliveryFloor} from '../src/shops.mjs';
import {barLoaders,barLoadSeconds,barRackCapacity,canLoadBar,magazine,perBar,limit,dispatch,cartCrew} from '../src/materials.mjs';
import {tightBarRoute,barStand,stockPath} from '../src/drive.mjs';
import {barDiameter,barLength,barModel,barBundle,barSlot} from '../src/round-bar.js';
import {placeBarStage,feederSeat} from '../src/bar-stage.js';
import {syncShift} from '../src/shift-roster.mjs';
import {barShelves} from '../src/bar-rack.js';
import {sizes} from '../src/sizes.mjs';

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' != '+b);
const clone=p=>readPlan(JSON.parse(JSON.stringify(p)));
function model(p,i){
 syncShift(p);
 const scene={barStages:new Map()},m=p.bays[i];
 let tick;
 placeBarStage(p,m,i,scene,()=>{},(o,fn)=>{tick=()=>fn(o,1)},()=>{});
 return {stage:scene.barStages.get(m.id),tick}
}
const matrix=new Matrix4(),size=new Vector3();
// Measure the real operator, including both turns at the control, for
// every enclosure size. The bar must seat before the walk back starts.
for(const kind of ['swiss','turn'])for(const profile of sizes[kind]){
 const p=emptyFloor(initial());insert(p,unit(kind,1,1));
 const m=p.bays[0];m.size=profile.id;m.auto=false;m.stock.staged=9;
 const {stage,tick}=model(p,0);
 let last,home;
 const hz=25;
 for(let i=1;i<=barLoadSeconds*hz;i++){
   m.stock.transfer=i/(barLoadSeconds*hz);tick();
   const point=stage.operator.position.clone();
   if(last)assert(last.distanceTo(point)*hz<1.9,profile.id+' walking pace');
   if(i/hz>=16)assert(!stage.hand.visible);
   home??=point;last=point
 }
 assert(last.distanceTo(home)<.01)
}
function check(group,m,n,full=true){
 const bars=group.getObjectByName('Round stock');
 assert.equal(bars.count,n);
 assert.equal(group.userData.barCount,n);
 assert.equal(bars.material.color.getHex(),metals[m.material].metal);
 for(let j=0;j<n;j++){
   bars.getMatrixAt(j,matrix);size.setFromMatrixScale(matrix);
   near(size.y,m.stock.diameter*.0254);near(size.z,barDiameter(m));
   if(full||j)near(size.x,3.6576)
 }
}

// One carrier is reused for different diameter and alloy orders.
const skid=barBundle(),hand=barModel(null);
for(const [kind,job] of [['swiss',1],['turn',0],['swiss',0],['swiss',2]]){
 const p=emptyFloor(initial());insert(p,unit(kind,1,job));
 const m=p.bays[0],a=m.stock;
 assert(limit(p,m,true)<=barRackCapacity);
 for(const n of [1,6,12,19,27,36]){
   skid.update(m,n);check(skid,m,n);
   const seats=new Set();
   for(let j=0;j<n;j++)seats.add(barSlot(m,j).join(','));
   assert.equal(seats.size,n)
 }
 hand.update(m,[[0,0,0]]);check(hand,m,1);
 a.staged=12;a.local=(magazine(m)-1)*perBar(m)-3;
 m.target=a.local+12*perBar(m);p.shop.support=1;
 const {stage,tick}=model(p,0);
 const loaded=magazine(m)-1;
 assert(feederSeat(m,0)[3]<barLength);
 near(feederSeat(m,1)[3],barLength);
 for(const t of [0,.239,.24,.49,.769,.77,.815,.84,.99]){
   a.transfer=t;tick();
   check(stage.stock,m,12-Number(t>=.24));
   check(stage.hand,m,Number(t>=.24&&t<.77));
   check(stage.magazine,m,loaded+Number(t>=.77),false);
   assert.equal(stage.stock.userData.barCount+stage.hand.userData.barCount+stage.magazine.userData.barCount,loaded+12);
   if(t===.24){
     const [cross,y]=barSlot(m,11);
     near(stage.hand.position.x,barStand.x);near(stage.hand.position.y,barStand.y+y);
     near(stage.hand.position.z,stage.z+cross)
   }
 }
}

{
 const p=barDeliveryFloor(),s=p.shop,l=s.line,[m,n]=p.bays,a=m.stock;
 assert.equal(a.diameter,.25);assert.equal(n.stock.diameter,.5);
 const tally=()=>{
   const {vendor,reserve,pickup,transit}=barShelves(p,m);
   assert.equal(vendor+reserve+pickup+transit+a.staged+(a.local+a.used)/perBar(m),16);
   assert.equal(n.stock.round,6)
 };
 const truck=stockPath(p,l.haul);tally();
 assert(!l.haul.picked&&l.haul.time<truck.pick);
 advance(p,truck.pick-l.haul.time+.0001);tally();
 assert.equal(barShelves(p,m).transit,16);assert.equal(a.round,0);
 advance(p,truck.drop-l.haul.time+.0001);tally();assert.equal(a.round,16);
 advance(p,truck.duration-l.haul.time+.001);tally();
 const h=l.haul,path=stockPath(p,h);
 assert.equal(barShelves(p,m).pickup,10);
 advance(p,path.pick-h.time+.001);tally();
 assert.equal(cartCrew(s,m),'support');assert.equal(a.round,6);
 advance(p,path.drop-h.time+.001);tally();
 assert.equal(a.staged,10);assert.equal(a.local,0);assert.equal(canLoadBar(s,m),false);
 const restored=clone(p);assert.equal(cartCrew(restored.shop,restored.bays[0]),'support');
 advance(p,path.duration-h.time+barLoadSeconds/120);tally();
 near(a.transfer,.5);assert.equal(a.local,0);
 const saved=clone(p);
 advance(p,barLoadSeconds/120);advance(saved,barLoadSeconds/120);
 assert.deepEqual(a,saved.bays[0].stock);
 assert.equal(a.staged,9);assert.equal(a.local,132);
 advance(p,10*barLoadSeconds/60);tally();assert.equal(a.staged,0);
 assert.equal(a.used+a.local,1320)
}

{
 const p=emptyFloor(initial());p.shop.line.saw=true;
 insert(p,unit('mill',p.next));insert(p,unit('swiss',p.next));
 const m=p.bays[1];
 p.width=80;assert(tightBarRoute(p,m));
 p.width=100;assert(!tightBarRoute(p,m))
}

// Automated CNC tending still needs a person for magazine loading.
{
 const p=emptyFloor(initial()),s=p.shop;
 for(let i=0;i<3;i++)insert(p,unit('swiss',p.next));
 for(const m of p.bays){m.stock.received=2*perBar(m);m.stock.staged=2}
 const [a,b,c]=p.bays;c.auto=false;
 s.support=0;dispatch(p);advance(p,barLoadSeconds/60);
 assert.equal(a.stock.local+b.stock.local,0);assert(c.stock.local);
 s.support=1;assert.deepEqual(barLoaders(p),[c,a]);
 advance(p,barLoadSeconds/120);near(a.stock.transfer,.5);near(b.stock.transfer,0);
 const {stage,tick}=model(p,0);
 tick();assert(stage.operator.visible&&stage.hand.visible);check(stage.stock,a,1);
 s.shifts=1;s.shiftHours=8;s.minutes=540;tick();
 assert(!stage.operator.visible&&!stage.hand.visible);check(stage.stock,a,2);
 advance(p,5);near(a.stock.transfer,.5);assert.equal(a.stock.staged,2);
 s.minutes=1440;tick();assert(stage.operator.visible&&stage.hand.visible);check(stage.stock,a,1);
 advance(p,barLoadSeconds/120);
 assert.equal(a.stock.local,perBar(a));assert.equal(b.stock.local,0)
}
console.log('PASS · 12 ft bar geometry, alloy, handoff ownership, separate high stock, cart, steady feed, staffing, shifts and reloads')
