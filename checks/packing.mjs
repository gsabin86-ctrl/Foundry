import assert from 'node:assert/strict';
import {emptyFloor} from '../src/shops.mjs';
import {initial,readPlan,insert,unit} from '../src/shop.mjs';
import {advance} from '../src/ops.mjs';
import {accept,stagingPads,packingCount,cartonEvent,perCarton,cartonCapacity,cartonDefaults,packingIssue,
  grossPallet,planLoad,payload,stagedBoxes,staged,serveDock} from '../src/shipping.mjs';
import {serve,operatorCount,wages} from '../src/materials.mjs';
const reload=p=>readPlan(JSON.parse(JSON.stringify(p)));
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
console.log('PASS · carton fit, lot closeout, short packs, parallel benches, tare, reload and delivery')
