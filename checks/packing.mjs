import assert from 'node:assert/strict';
import {Group} from 'three';
import {packingStations} from '../src/packing-station.js';
import {onePerson} from '../src/task-catalog.mjs';
import {emptyFloor,sortingFloor} from '../src/shops.mjs';
import {initial,readPlan,insert,unit} from '../src/shop.mjs';
import {advance} from '../src/ops.mjs';
import {accept,stagingPads,packingCount,cartonEvent,perCarton,cartonCapacity,cartonDefaults,packingIssue,
  outsourceActive,outsourceLot,lotCapacity,manualCount,manualStaging,padZ,sendAt,
  grossPallet,planLoad,payload,stagedBoxes,staged,serveDock} from '../src/shipping.mjs';
import {serve,operatorCount,wages,shortages} from '../src/materials.mjs';
import {startCareer,careerStatus} from '../src/career.mjs';
import {setSorting,sortTravel} from '../src/pack-layout.mjs';
import {cartonSeat} from '../src/carton-fit.mjs';
import {sortRoute,sortPose,sortX,sortZ,stopZ,palletBase,palletX} from '../src/sort-motion.mjs';
const reload=p=>readPlan(JSON.parse(JSON.stringify(p)));
{
 const p=reload(sortingFloor()),c=p.shop.shipping;
 assert.equal(c.sorter.trip.time,c.sorter.trip.belt);
 const cells=[];
 for(let i=0;i<96;i++){
   const n=stagedBoxes(c);
   advance(p,1/60);
   if(stagedBoxes(c)>n)cells.push(c.lastCell)
 }
 assert.deepEqual(cells,[0,1,0,1]);
 assert.deepEqual(c.slots.filter(Boolean).map(a=>[a.id,a.count,a.boxes]),p.bays.map(m=>[m.id,8,[4,4]]));
 assert.equal(p.shop.line.cartons,356);
 assert.equal(reload(p).shop.shipping.sorter.trip,null)
}
{
 const p=emptyFloor(initial());
 assert.equal(packingCount(p),0);
 for(let i=1;i<=5;i++){
   assert(insert(p,unit('swiss',i)));
   assert.equal(packingCount(p),i)
 }
 const s=p.shop,l=s.line;
 const n=operatorCount(p),pay=wages(p);
 p.width=80;
 assert.equal(packingCount(p),5);
 p.bays[1].packMode='person';
 assert.equal(operatorCount(p),n+1);
 assert.equal(wages(p),pay+l.packWage);
 s.shipping.carton.pieces=1;
 for(const m of p.bays.slice(0,2)){accept(s,m,2);s.processed+=2}
 for(const v of s.shipping.lots){v.check=0;v.ready=2}
 l.packSec=30;
 serve(p,15);assert.equal(l.packed,0);
 // Two positions doing real work in parallel, with separate destinations.
 assert.deepEqual(s.shipping.lots.map(v=>v.pad),[0,1]);
 const restored=reload(p);
 serve(restored,15);assert.equal(restored.shop.line.packed,2);
 serve(p,15);assert.equal(l.packed,2);
 assert.equal(cartonEvent(l,1).pad,1);
 assert.equal(cartonEvent(l,0).pad,0);
 l.packer=false;
 serve(p,30);assert.equal(l.packed,3);
 assert.equal(s.shipping.lots[0].id,p.bays[1].id);
 l.packer=true;
 p.bays.forEach(m=>m.outside=true);
 assert.equal(packingCount(p),1);
 serve(p,29);assert.equal(l.packed,3);
 serve(p,1);assert.equal(l.packed,4);
 assert.equal(packingCount(p),0);
 assert.equal(l.cartons,356);
 assert.equal(s.shipping.slots[0].count,2);
 assert.equal(packingCount(reload(p)),0)
}

// The packing model checks padding, all orientations and load limits.
const box=cartonDefaults();
assert.equal(cartonCapacity(box,[25,12,12],.029),100);
assert.equal(cartonCapacity(box,[180,124,40],5.158),4);
assert.equal(cartonCapacity(box,[180,124,40],15.368),1);
assert.equal(cartonCapacity({...box,length:130,width:186,height:92},[180,124,40],1),2);
assert.equal(cartonCapacity({...box,height:45},[180,124,40],1),0);
assert.equal(cartonCapacity(box,[25,12,12],26),0);

function bench(kind='swiss',goal=1200){
 const p=emptyFloor(initial());insert(p,unit(kind,1));
 p.bays[0].target=goal;p.shop.shipping.auto=false;
 return p
}
function produce(p,qty){
 const m=p.bays[0];m.done+=qty;
 accept(p.shop,m,qty);p.shop.processed+=qty
}
{
 const p=bench('swiss',237),s=p.shop,c=s.shipping,l=s.line;
 assert.equal(perCarton(c,p.bays[0]),100);
 produce(p,99);serve(p,3000);
 assert.equal(l.cartons,359);assert.equal(c.lots[0].filled,99);assert.equal(l.queue,99);assert(!packingIssue(s));
 assert.equal(cartonEvent(l,0),undefined);
 produce(p,1);serve(p,25+13);
 const q=reload(p);serve(q,13);serve(p,13);
 assert.deepEqual(q.shop.shipping.slots,c.slots);
 assert.equal(cartonEvent(l,0).qty,100);
 assert.equal(l.cartons,359);assert.equal(l.packed,100);
 produce(p,137);serve(p,4000);
 assert.deepEqual(c.slots[0].boxes,[100,100,37]);
 assert.equal(staged(c),237);assert.equal(stagedBoxes(c),3);
 assert.equal(l.cartons,357);assert.equal(l.queue,0);
 const skid=c.slots[0];assert.equal(grossPallet(skid,c.limits),237*skid.unitLb+58);
 const {r}=planLoad(s,'customer'),weight=payload(r,c.limits);
 assert.equal(weight.tare,58);assert.equal(weight.net,237*skid.unitLb);
 assert.deepEqual(reload(p).shop.shipping.slots,c.slots);
 const bad=structuredClone(p);bad.shop.shipping.slots[0].boxes[2]++;
 assert.throws(()=>reload(bad),/shipping inventory/);
 c.auto=true;advance(p,1);assert(s.freight.rig);
 const resumed=reload(p);advance(resumed,45);assert.equal(resumed.shop.shipping.sent,237)
}
{
 // One available carton, a single lane and an operator-requested short run.
 const p=bench(),s=p.shop,l=s.line,c=s.shipping;
 produce(p,215);
 l.cartons=0;serveDock(s,6000,2);assert.equal(l.packed,0);
 assert.equal(packingIssue(s),'Out of shipping cartons');
 l.cartons=1;serveDock(s,422,2);assert.equal(l.packed,100);
 l.cartons=2;serveDock(s,422,2);assert.equal(l.packed,200);
 c.lots[0].seal=15;serveDock(s,82,2);
 assert.deepEqual(c.slots[0].boxes,[100,100,15]);
 assert.equal(l.cartons,0)
}
{
 // No mixing across a lot change or a removed lane, even with a loose tail.
 const p=bench(),m=p.bays[0],s=p.shop,c=s.shipping;
 produce(p,6);serve(p,300);m.batch++;m.done=0;
 produce(p,20);serve(p,600);assert.deepEqual(c.slots[0].boxes,[6]);
 assert.equal(s.line.queue,20);p.bays=[];serve(p,26);
 assert.deepEqual(c.slots[1].boxes,[20]);assert.equal(s.line.cartons,358);
 const old=structuredClone(p);
 for(const a of old.shop.shipping.slots)if(a){a.count=1;delete a.boxes;delete a.sizes}
 old.shop.line.packed=old.shop.processed=2;delete old.shop.shipping.carton;
 const restored=reload(old);assert.equal(stagedBoxes(restored.shop.shipping),2);
 assert.deepEqual(restored.shop.shipping.carton,box)
}
{
 const p=bench('mill',6),s=p.shop,c=s.shipping;
 c.carton.height=10;produce(p,6);serve(p,400);
 assert.match(packingIssue(s),/exceeds/);assert.equal(s.line.cartons,360);
 c.carton.height=180;serve(p,68);
 assert.deepEqual(c.slots[0].boxes,[4,2]);
 assert.equal(s.line.cartons,358)
}
{
 // The last physical box remains usable, even after resizing future cartons.
 const p=bench('mill',8),m=p.bays[0],s=p.shop,c=s.shipping;
 s.line.cartons=1;produce(p,3);serve(p,77);
 const v=c.lots[0];assert.equal(v.filled,2);assert.equal(v.pick,.5);
 assert.equal(s.line.cartons,0);assert.equal(packingIssue(s),'');
 m.packSize='compact';assert.equal(perCarton(c,m),0);
 const restored=reload(p);produce(restored,5);serve(restored,400);
 const q=restored.shop.shipping;
 assert.equal(q.slots[0].count,4);
 assert.deepEqual(q.slots[0].sizes,[[360,260,180]]);
 assert.match(packingIssue(restored.shop,restored.bays),/exceeds/);
 restored.bays[0].packSize='large';restored.shop.line.cartons=1;
 serve(restored,200);
 assert.deepEqual(q.slots[0].boxes,[4,4]);
 assert.deepEqual(q.slots[0].sizes[1],[540,370,430]);
 assert.equal(restored.shop.line.cartons,0);
 const bad=structuredClone(p);bad.shop.shipping.lots[0].filled=4;
 assert.throws(()=>reload(bad))
}
{
 const p=bench('swiss',2),s=p.shop;
 s.shifts=1;s.shiftHours=8;s.minutes=480;
 produce(p,2);
 const v=s.shipping.lots[0];v.check=0;v.ready=2;
 p.bays[0].packMode='person';advance(p,1);
 assert.equal(v.filled,0);assert.equal(s.line.cartons,360);
 p.bays[0].packMode='robot';advance(p,1);
 assert.equal(s.line.packed,2);assert.equal(s.line.cartons,359)
}
{
 // Repeating an early seal during closure should request a second short
 // carton without absorbing a part that arrived after the first seal.
 const p=bench(),s=p.shop,c=s.shipping;
 produce(p,1);serve(p,30);
 let v=c.lots[0];v.seal=1;serve(p,8);assert(v.close>0);
 produce(p,1);v.check=0;v.ready=2;v.seal=2;
 const q=reload(p);serve(q,80);
 assert.deepEqual(q.shop.shipping.slots[0].boxes,[1,1])
}
{
 // Seven stations merge into one catch-up desk with all six pads
 // reserved. Send the outgoing boxes before trying the blocked carton.
 const p=bench(),s=p.shop,c=s.shipping;
 for(let i=2;i<=7;i++)insert(p,unit('swiss',i));
 c.carton.pieces=1;
 for(const m of [...p.bays].reverse()){
   accept(s,m,1);s.processed++;
   Object.assign(c.lots.at(-1),{check:0,ready:1})
 }
 serve(p,15);
 assert.equal(c.lots.filter(a=>a.pad>=0).length,6);
 assert.equal(staged(c),0);
 p.bays=[];
 const q=reload(p);assert.equal(stagingPads(q),6);
 serve(q,200);assert.equal(staged(q.shop.shipping),6);
 q.shop.shipping.auto=true;advance(q,100);
 assert.equal(q.shop.shipping.sent,7);assert.equal(q.shop.line.queue,0)
}
{
 const p=bench('mill',4),s=p.shop,c=s.shipping;
 c.limits.forks=60;
 produce(p,4);serve(p,200);
 assert.match(packingIssue(s),/exceed lift/);
 assert.equal(staged(c),0);assert.equal(c.lots[0].filled,4);
 c.limits.forks=500;serve(p,25);
 assert.equal(staged(c),4);assert.equal(s.line.cartons,359)
}
{
 // Power rollers can finish a handoff that left the bench on shift.
 const p=bench('mill',1),s=p.shop;
 produce(p,1);serve(p,40);
 assert(s.shipping.lots[0].close>.38);
 s.line.packer=false;serve(p,30);
 assert.equal(staged(s.shipping),1)
}
{
 // A single human packs every outside lot, including output from an
 // automated Swiss machine. An old save's 12 prior parts are already gone.
 const old=bench('swiss',107);
 old.bays[0].outside=true;old.shop.processed=old.shop.vendor=12;
 delete old.shop.shipping.outsource;
 const p=reload(old),s=p.shop,l=s.line,c=s.shipping,o=c.outsource;
 assert.equal(packingCount(p),0);assert(outsourceActive(p));
 assert.equal(manualCount(p),1);assert.equal(o.queue,0);
 assert.equal(l.cartons,360);assert.equal(o.boxes,0);
 const staff=operatorCount(p),pay=wages(p);
 l.packer=false;produce(p,107);serve(p,600);
 assert(shortages(p).some(([k,msg])=>k==='pack'&&msg.includes('Outside')));
 assert.equal(operatorCount(p),staff-1);assert.equal(wages(p),pay-l.packWage);
 assert.equal(o.queue,107);assert.equal(s.vendor,119);
 assert.equal(l.cartons,360);assert.equal(outsourceLot(c).open,null);
 l.packer=true;serve(p,398);
 const v=outsourceLot(c);
 assert.equal(lotCapacity(c,v,v),100);
 assert.equal(v.filled,99);assert.equal(v.pick,.5);assert.equal(l.cartons,359);
 const paused=reload(p);serve(paused,13);
 assert.equal(outsourceLot(paused.shop.shipping).close,.5);
 const q=reload(paused);serve(q,11);serve(p,24);
 assert.equal(o.last.qty,100);assert.equal(o.boxes,1);assert.equal(o.queue,7);
 assert.deepEqual(q.shop.shipping.outsource,o);
 serve(p,50);
 assert.equal(o.last.qty,7);assert.equal(o.boxes,2);assert.equal(o.queue,0);
 assert.equal(l.cartons,358);assert.deepEqual(reload(p).shop.shipping.outsource,o);
 assert.equal(c.inspected+c.sent+l.queue+l.packed+staged(c),0);
}
{
 // Net weight, fit and supply limits apply equally to vendor cartons.
 const p=bench('mill',5),s=p.shop,m=p.bays[0],l=s.line,c=s.shipping,o=c.outsource;
 Object.assign(m,{outside:true,unitLb:10,packSize:'compact'});
 produce(p,5);serve(p,200);
 assert.match(packingIssue(s),/exceeds/);assert.equal(l.cartons,360);
 m.packSize='shop';l.cartons=1;serve(p,6);
 assert.equal(outsourceLot(c).pick,.5);
 c.carton.net=100;serve(p,100);
 assert.equal(o.last.qty,2);assert.equal(o.last.unitLb,10);
 assert.equal(o.queue,3);assert.match(packingIssue(s),/out of shipping cartons/);
 l.cartons=1;serve(p,34);
 assert.equal(o.last.qty,3);assert.deepEqual(o.last.size,[360,260,180]);
 assert.equal(o.queue,0);assert.equal(o.boxes,2);assert.equal(l.cartons,0);
 const broken=reload(p);broken.shop.shipping.outsource.queue=1;
 assert.throws(()=>reload(broken),/inventory/);
}
{
 // Partial cartons ride on their own carts. The second lot retains the
 // operator until all its waiting parts are packed. A deleted machine's
 // work still has a staffed door until the last short carton leaves.
 const p=bench('swiss',3);insert(p,unit('swiss',2,1));
 const [a,b]=p.bays,s=p.shop,c=s.shipping,o=c.outsource;
 a.outside=b.outside=true;
 assert.equal(manualCount(p),1);
 produce(p,2);serve(p,8);
 b.done=4;accept(s,b,4);s.processed+=4;
 serve(p,2);produce(p,1);serve(p,6);
 assert.equal(outsourceLot(c).id,b.id);assert.equal(outsourceLot(c).filled,2);
 assert.equal(o.lots.find(v=>v.id===a.id).filled,2);
 assert.equal(s.line.cartons,358);
 serve(p,34);assert.equal(o.last.id,a.id);assert.equal(o.last.qty,3);
 assert.equal(o.queue,4);p.bays=[];
 const q=reload(p);assert(outsourceActive(q));assert.equal(manualCount(q),1);
 serve(q,22);const end=q.shop.shipping.outsource;
 assert.equal(end.last.id,b.id);assert.equal(end.last.qty,4);
 assert.equal(end.boxes,2);assert(!outsourceActive(q));assert.equal(manualCount(q),0);
}
{
 // Staging and the vendor exit can operate at the same time. The only
 // empty carton cannot be consumed twice. Unstaffed time can finish
 // an outgoing sealed carton but cannot start the next pick.
 const p=bench('swiss',2),s=p.shop,c=s.shipping,l=s.line;
 insert(p,{...unit('mill',2),outside:true});
 const b=p.bays.find(m=>m.outside);
 l.cartons=1;b.target=b.done=2;
 produce(p,2);accept(s,b,2);s.processed+=2;
 serve(p,17);
 assert.equal(l.cartons,0);assert(outsourceLot(c).close>.38);
 serve(p,0,30);assert.equal(c.outsource.last.qty,2);
 serve(p,100);assert.equal(l.packed,0);assert.equal(l.queue,2);
 l.cartons=1;serve(p,30);assert.equal(l.packed,2);
 assert.equal(l.cartons,0);assert.equal(staged(c),2);
 assert.equal(reload(p).shop.shipping.outsource.boxes,1)
}
{
 // Lights-out machining still produces parts, but the person starts
 // packing on the next shift. Sending them out never creates a sale.
 const p=emptyFloor(initial()),s=p.shop;
 assert(startCareer(p,'easy').ok);
 insert(p,unit('swiss',1));
 const m=p.bays[0];
 Object.assign(m,{outside:true,cycle:30,target:5,every:0});
 m.stock.received=m.stock.local=5;
 s.shifts=1;s.shiftHours=8;s.minutes=480;
 advance(p,960);
 assert.equal(s.vendor,5);assert.equal(s.shipping.outsource.queue,5);
 assert.equal(s.line.cartons,360);assert.equal(outsourceLot(s.shipping).pick,0);
 advance(p,42/60);
 const q=reload(p);
 assert.equal(q.shop.shipping.outsource.last.qty,5);
 assert.equal(q.shop.line.cartons,359);
 assert.equal(careerStatus(q).pending,0);assert.equal(careerStatus(q).revenue,0)
}
{
 // A single clerk handles both lanes. Sealed cartons wait at individual
 // benches once there is a carton at the end of the powered belt.
 const p=bench('swiss',3),s=p.shop,c=s.shipping,l=s.line;
 insert(p,unit('swiss',2));c.carton.pieces=1;
 const old=structuredClone(p);delete old.shop.shipping.sorter;
 assert(!manualStaging(reload(old).shop.shipping));
 const pay=wages(p),staff=operatorCount(p);
 setSorting(c,true,false,28);
 for(const m of p.bays){
   m.done=m.target=3;accept(s,m,3);s.processed+=3
 }
 for(const v of c.lots){v.check=0;v.ready=3}
 serve(p,60);
 assert(shortages(p).some(([id,msg])=>id==='shipping'&&msg.includes('sorter')));
 assert.equal(wages(p),pay);assert.equal(operatorCount(p),staff);
 assert.deepEqual(c.lots.map(v=>v.close),[sendAt,sendAt]);
 assert.equal(l.cartons,358);
 const q=c.sorter,t=q.trip;
 assert.equal(t.pad,0);assert.equal(t.belt,sortTravel(p,0));assert.equal(t.time,t.belt);
 assert.equal(staged(c),0);assert(!planLoad(s,'customer').any);
 const auto=reload(p),a=auto.shop.shipping;
 setSorting(a,false,false,28);
 assert(!manualStaging(a));assert.equal(a.sorter.trip,null);
 serve(auto,180);assert.equal(staged(a),6);assert.equal(auto.shop.line.cartons,354);
 q.assigned=true;
 assert.equal(wages(p),pay+28);assert.equal(operatorCount(p),staff+1);
 serve(p,0,120);assert.equal(t.time,t.belt);assert.equal(staged(c),0);
 const {place}=sortRoute(t);
 serve(p,place-t.time-.1);
 assert.equal(l.packed,0);assert.equal(l.queue,6);
 assert.deepEqual(reload(p).shop.shipping.sorter,q);
 const invalid=structuredClone(p);invalid.shop.shipping.sorter.trip.seat=3;
 assert.throws(()=>reload(invalid),/shipping inventory/);
 const mid=reload(p),b=mid.shop.shipping;
 setSorting(b,false,true,28);assert(manualStaging(b));
 serve(mid,25);assert(!manualStaging(b));serve(mid,180);assert.equal(staged(b),6);
 serve(p,.11);assert.equal(l.packed,1);assert.equal(l.queue,5);
 assert.equal(c.slots[0].id,p.bays[0].id);assert(!c.slots[1]);
 const copy=reload(p);serve(p,400);
 for(let i=0;i<400;i++)serve(copy,1);
 assert.deepEqual(copy.shop.shipping.slots,c.slots);
 assert.equal(q.trip,null);assert.equal(l.cartons,354);
 assert.equal(l.queue,0);assert.equal(l.packed,6);
 assert.deepEqual(c.slots.filter(Boolean).map(a=>[a.id,a.batch,a.count]),p.bays.map(m=>[m.id,m.batch,3]));
 assert.equal(planLoad(s,'customer').r.pallets.length,2)
}
{
 // Extend the walk to every cell, including both rows and both tiers.
 const near=(a,b)=>assert(Math.abs(a-b)<1e-5);
 for(let pad=0;pad<6;pad++)for(let seat=0;seat<12;seat++){
   const [dx,base,dz]=cartonSeat(null,seat);
   const trip={seat,pad,base,belt:5,size:[360,260,180]};
   const {lift,place,end}=sortRoute(trip);
   const at=time=>sortPose({...trip,time});
   const pick=at(lift).carton,put=at(place-.00001).carton;
   near(pick.x,sortX);near(pick.y,.94);near(pick.z,stopZ);
   near(put.x,palletX+dx);near(put.y,palletBase+base);near(put.z,padZ(pad)+dz);
   assert(!at(place).carton);
   const done=at(end);near(done.x,sortX);near(done.z,sortZ);near(Math.cos(done.yaw),1);
   let prev=at(5);
   for(let t=5.05;t<end;t+=.05){
     const cur=at(t);
     assert(Math.hypot(prev.x-cur.x,prev.z-cur.z)<=1.361*.05);
     for(let i=0;i<6;i++)assert(Math.abs(cur.x-palletX)>.9||Math.abs(cur.z-padZ(i))>.89);
     prev=cur
   }
 }
}
// Count real meshes in the tote, between the fingers and in the carton.
// A missing worker, unavailable carton or disabled floor overlay must
// never remove stock from the bench.
{
 const noop=()=>{};
 globalThis.document={documentElement:{dataset:{}},createElement:()=>({getContext:()=>({
   fillRect:noop,fillText:noop,createRadialGradient:()=>({addColorStop:noop})
 })})};
 function station(kind,outside=false,robot=false){
   const p=bench(kind,12),s=p.shop,m=p.bays[0];
   Object.assign(m,{outside,packMode:robot?'robot':'person',done:12});
   s.shipping.carton.pieces=2;
   const [w]=onePerson(p).workers,post=outside?'pack:outside':'pack:1';
   w.at='qc:0';
   const scene={world:new Group(),layers:{flow:false}},draw=[];
   packingStations(p,scene,(o,update)=>{scene.world.add(o);draw.push(()=>update(o,0))},noop,noop);
   function verify(tote,hand=0,carton=0){
     draw.forEach(update=>update());
     const seen=[0,0,0];
     scene.world.traverseVisible(o=>{
       if(o.name==='Loose parts awaiting packing')seen[0]+=o.children[0].count;
       if(o.name.startsWith('Pocketed '))seen[0]+=o.count;
       if(o.name==='Packing transfer')seen[1]++;
       if(o.name==='Carton contents')seen[2]+=o.children[0].count
     });
     assert.deepEqual(seen,[tote,hand,carton],kind+' '+(outside?'vendor':'customer')+' '+seen)
   }
   return {s,m,w,post,verify,run:t=>serve(p,t)}
 }
 for(const [kind,outside,robot] of [['five',false,true],['mill',false,false],['turn',true,false]]){
   const {s,m,w,post,run,verify}=station(kind,outside,robot);
   accept(s,m,12,1,outside?0:12);
   s.line.cartons=0;
   run(20);verify(12);
   s.line.cartons=1;
   if(!robot){run(10);verify(12);w.at=post}
   if(!outside){m.packSize='compact';run(10);verify(12);m.packSize='shop'}
   const pick=robot?2.8:4;
   run(pick*.25);verify(11,1);
   if(!robot){w.at='qc:0';verify(12);w.at=post;verify(11,1)}
   run(pick*.55);verify(11,0,1);
   run(pick*.4);verify(10,1,1);
   run(pick*.8);verify(10,0,2);
   run(50);verify(10);
   assert.equal(outside?s.shipping.outsource.queue:s.line.queue,10)
 }
 {
   const {s,m,w,post,run,verify}=station('swiss');
   accept(s,m,4,4,4);accept(s,m,4,4,4);accept(s,m,4,4,2);
   verify(10); // Two of the final four pockets still need final QC.
   w.at=post;run(1);verify(9,1);run(2.2);verify(9,0,1);
   w.at='qc:0';verify(9,0,1)
 }
 delete globalThis.document
}
console.log('PASS · carton fit, visible packing queues and picks, lots, parallel benches, staffing, hand sorting, outside processing, reload and delivery')
