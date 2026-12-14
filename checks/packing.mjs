import assert from 'node:assert/strict';
import {emptyFloor} from '../src/shops.mjs';
import {initial,readPlan,insert,unit} from '../src/shop.mjs';
import {advance} from '../src/ops.mjs';
import {accept,packingCount,cartonEvent,perCarton,cartonCapacity,cartonDefaults,packingIssue,
  grossPallet,planLoad,payload,stagedBoxes,staged,serveDock} from '../src/shipping.mjs';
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
s.shipping.carton.pieces=1;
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
 assert.equal(l.cartons,360);assert.equal(l.queue,99);assert(!packingIssue(s));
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
 // One available carton, parallel benches and an operator-requested short run.
 const p=bench(),s=p.shop,l=s.line,c=s.shipping;
 produce(p,215);
 l.cartons=0;serveDock(s,6000,2);assert.equal(l.packed,0);
 assert.equal(packingIssue(s),'Out of shipping cartons');
 l.cartons=1;serveDock(s,52,2);assert.equal(l.packed,100);
 l.cartons=2;serveDock(s,52,2);assert.equal(l.packed,200);
 c.lots[0].seal=15;serveDock(s,26,2);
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
 for(const a of old.shop.shipping.slots)if(a){a.count=1;delete a.boxes}
 old.shop.line.packed=old.shop.processed=2;delete old.shop.shipping.carton;
 const restored=reload(old);assert.equal(stagedBoxes(restored.shop.shipping),2);
 assert.deepEqual(restored.shop.shipping.carton,box)
}
{
 const p=bench('mill',6),s=p.shop,c=s.shipping;
 c.carton.height=10;produce(p,6);serve(p,400);
 assert.match(packingIssue(s),/exceeds/);assert.equal(s.line.cartons,360);
 c.carton.height=180;serve(p,52);
 assert.deepEqual(c.slots[0].boxes,[4,2]);
 assert.equal(s.line.cartons,358)
}
console.log('PASS · carton fit, lot closeout, short packs, parallel benches, tare, reload and delivery')
