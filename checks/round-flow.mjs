import assert from 'node:assert/strict';
import {Matrix4,Vector3} from 'three';
import {unit,initial,insert,readPlan,mx,center} from '../src/shop.mjs';
import {advance,metals} from '../src/ops.mjs';
import {emptyFloor,barDeliveryFloor} from '../src/shops.mjs';
import {barLoaders,barLoadSeconds,barRackCapacity,canLoadBar,magazine,perBar,limit,dispatch,cartCrew} from '../src/materials.mjs';
import {tightBarRoute,barStand,barStation,stockPath} from '../src/drive.mjs';
import {gap} from '../src/handling.mjs';
import {barHome,crewPath} from '../src/crew-path.mjs';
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
// The larger turning centre has its own approach, in front of the
// cabinet and behind the cart. Check both the tender and a separate
// loader, picking from the near and far rows. Include the real sleeves
// and boots in the clearance test, not just the person's origin.
for(const flex of [false,true])for(const n of [11,12]){
 const p=emptyFloor(initial());insert(p,unit('turn',1,1));
 const m=p.bays[0],z=center(p,0);
 const path=()=>stockPath(p,{id:m.id,source:'round'});
 const drop=()=>{const a=path();return a.at(a.drop).z+gap};
 near(drop(),z+barStand.z);
 m.size='tcTwin';m.auto=false;m.stock.staged=n;
 const {w,d}=sizes.turn.find(s=>s.id===m.size),left=mx-w/2,front=z+d/2;
 const stand=barStation(m),{stage,tick}=model(p,0);
 if(flex)p.shop.personnel={flex:true,workers:[{id:1,at:'bar:1',tasks:['bar:1']}]};
 const [x0,z0]=barHome(p,m);
 near(stage.z,z+stand.z);near(stage.z,drop());
 assert(stage.z-.38>front+.69);
 const worker=stage.operator,v=new Vector3();
 let prev;
 for(let i=1;i<=500;i++){
   m.stock.transfer=i/500;tick();
   assert(worker.visible);
   if(prev)assert(prev.distanceTo(worker.position)*25<1.9);
   prev=worker.position.clone();
   if(worker.position.x>left-.6){
     worker.updateMatrixWorld(true);
     for(const part of worker.children){
       if(!part.geometry||part.geometry.type==='PlaneGeometry')continue;
       const coords=part.geometry.attributes.position;
       for(let j=0;j<coords.count;j++){
         v.fromBufferAttribute(coords,j).applyMatrix4(part.matrixWorld);
         assert(v.x<left-.025||v.z>front+.129,'Twin loader crosses the cabinet')
       }
     }
   }
   if(stage.hand.visible)for(const side of [-1,1]){
     v.set(side*barLength/2,0,0).applyQuaternion(stage.hand.quaternion).add(stage.hand.position);
     assert(v.x<left-.07||v.z>front+.18,'Bar swings through the twin headstock')
   }
   if(i===120)near(stage.hand.position.z,stage.z+barSlot(m,n-1)[0]);
   if(i===385){
     stage.magazine.getObjectByName('Round stock').getMatrixAt(0,matrix);
     v.setFromMatrixPosition(matrix);near(v.x,mx-3.725);near(v.z,0)
   }
 }
 near(worker.position.x,x0);near(worker.position.z,z+z0)
}
{
 const p=emptyFloor(initial());
 for(let i=0;i<3;i++)insert(p,unit('turn',p.next,1));
 p.bays[1].size='tcTwin';
 const route=crewPath(p,p.bays[0].id,p.bays[2].id);
 assert(route.some(([x])=>x<mx-3.725-1.895-.32),'Walk around the twin feeder')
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
