import assert from 'node:assert/strict';
import {initial,unit,insert,readPlan} from '../src/shop.mjs';
import {emptyFloor} from '../src/shops.mjs';
import {advance,freshJob} from '../src/ops.mjs';
import {orderMaterial,requestStock,dispatch,shuttleSeconds,switchLot,shortages} from '../src/materials.mjs';
import {stockPath} from '../src/drive.mjs';
import {gap} from '../src/handling.mjs';
import {lengthYield} from '../src/workpieces.mjs';
import {blankBatch,sawDemand} from '../src/saw.mjs';
import {warehouseSlots,warehouseSpot} from '../src/warehouse-layout.mjs';
import {atSlot,availableReturn,clearLot,fitsWarehouse,fromLot,nextWidth,pendingReturns,rackLoad,requestReturn,stored,uncovered} from '../src/warehouse.mjs';
import {startCareer,bookChange,moveQuote,careerStatus} from '../src/career.mjs';

const reload=p=>readPlan(JSON.parse(JSON.stringify(p)));
const close=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' != '+b);
const total=p=>stored(p).reduce((sum,r)=>sum+r.qty,0);
function shop(count=1,mode='creative'){
 let p=emptyFloor(initial());p.width=80;p.shop.line.saw=true;p.shop.shipping.auto=false;
 assert(startCareer(p,mode).ok);
 for(let i=0;i<count;i++){
   const q=structuredClone(p);
   assert(insert(q,unit('mill',q.next)));
   assert(bookChange(p,q).ok);p=q
 }
 return reload(p)
}
// Import older closed lots once. A full warehouse leaves the overflow
// in the archive and never forces a building change.
{
 const p=shop(),[m]=p.bays;
 const capacity=warehouseSlots(p)*rackLoad;
 const q={...m.stock,id:m.id,kind:m.kind,job:m.job,batch:m.batch,material:m.material,method:'buy',used:4,bought:capacity+2,received:capacity+6};
 p.shop.archive.push(q);
 delete p.shop.warehouse;
 const next=reload(p);
 assert.equal(next.width,p.width);assert.equal(total(next),capacity);
 assert.equal(next.shop.archive[0].bought,2);assert.equal(next.shop.archive[0].received,6);
 assert.deepEqual(reload(next).shop.warehouse,next.shop.warehouse);
 q.bought=9;q.received=13;
 const smaller=reload(p);
 assert.equal(total(smaller),9);assert.equal(smaller.shop.archive.length,0)
}
// Exclude reservations. A pallet on the forks is no longer in its source
// and becomes part of its destination only at the drop event.
function balance(p,expected){
 const h=p.shop.line.haul;
 let n=total(p)+(h?.picked&&!h.placed?h.qty:0);
 for(const m of p.bays){
   const a=m.stock;
   n+=a.bought+a.cut+a.square*lengthYield(m)+a.remnant+a.local+a.staged+a.used
 }
 assert.equal(n,expected);
 assert(stored(p).every(r=>r.qty>0&&r.qty<=rackLoad&&r.slot<warehouseSlots(p)))
}
function trip(p,source,origin,qty,expected){
 dispatch(p);
 const h=p.shop.line.haul,put=source==='putaway';
 assert(h,'Expected a warehouse trip');
 assert.equal(h.source,source);assert.equal(h.origin,origin);assert.equal(h.qty,qty);
 assert(h.qty<=blankBatch);
 const path=stockPath(p,h),r=warehouseSpot(p,h.slot),pose=path.at(put?path.drop:path.pick);
 close(pose.x,r.x);close(pose.l,r.y);
 if(h.split)assert(pose.z-gap>r.z+1); // transfer beside the occupied pallet
 else close(pose.z-gap,r.z);
 const start=total(p);
 for(const event of [path.pick-.001,path.pick,path.drop,path.duration]){
   advance(p,event-p.shop.line.haul.time);
   const picked=event>=path.pick,placed=event>=path.drop;
   assert.equal(total(p),start+(put?(placed?qty:0):(picked?-qty:0)));
   if(event<path.duration){
     assert.equal(p.shop.line.haul.picked,picked);
     assert.equal(p.shop.line.haul.placed,placed)
   }else assert.equal(p.shop.line.haul,null);
   p=reload(p);balance(p,expected)
 }
 return p
}

{
 // The vendor supplies 27 blanks against a four-piece work order. Reserve
 // the surplus in two trips, then issue 20 of them to a matching mill.
 let p=shop(3);
 const [m]=p.bays;m.target=4;
 orderMaterial(p,m,27,'buy');advance(p,2);dispatch(p);
 const inbound=p.shop.line.haul;
 assert.equal(inbound.source,'inbound');
 advance(p,stockPath(p,inbound).duration);
 assert.equal(m.stock.bought,27);
 p=trip(p,'putaway','bought',12,27);
 p=trip(p,'putaway','bought',11,27);
 const [supplier,user,other]=p.bays;
 assert.equal(supplier.stock.bought,4);assert.equal(fromLot(p,supplier),23);
 assert.equal(supplier.stock.returned,23);
 const lot=atSlot(p,0);user.target=20;
 assert.equal(availableReturn(p,user,lot),20);
 for(const qty of [0,-1,1.5,21])assert.throws(()=>requestReturn(p,user,0,qty));
 for(const change of [{kind:'five'},{material:1},{job:1},{stock:{...user.stock,received:1,method:'machined'}}]){
   const mismatch={...user,...change};
   assert.equal(availableReturn(p,mismatch,lot),0);
   assert.throws(()=>requestReturn(p,mismatch,0,1))
 }
 requestReturn(p,user,0,20);
 assert.equal(uncovered(p,user),0);assert.equal(total(p),23);
 assert.throws(()=>requestReturn(p,other,0,1));
 assert.throws(()=>orderMaterial(p,user,1,'buy'));
 const corrupt=structuredClone(p);corrupt.bays[2].stock.pull={slot:0,qty:1};
 assert.throws(()=>reload(corrupt));
 p=trip(reload(p),'reclaim',undefined,12,27);
 assert.equal(p.bays[1].stock.staged,12);assert.equal(p.bays[1].stock.pull.qty,8);
 advance(p,shuttleSeconds/60);
 p=trip(p,'reclaim',undefined,8,27);
 assert.equal(p.bays[1].stock.received,20);
 assert.equal(total(p),3);
 advance(p,180);balance(p,27);assert.equal(p.bays[1].done,20);
 assert.equal(p.bays[0].stock.bought,4)
}
{
 // Shorten a job during a saw stroke. Keep the unsawn length and remnant
 // separate from usable blanks in the reserve and the archive.
 const p=shop(),[m]=p.bays;
 m.target=19;orderMaterial(p,m,2,'saw');advance(p,9);
 assert.equal(p.shop.line.sawId,m.id);assert(m.stock.cut>2);
 m.target=2;advance(p,30);
 const a=m.stock;
 assert.equal(a.cut,2);assert.equal(sawDemand(p,m).blanks,0);
 assert.equal(fromLot(p,m),p.shop.line.cutCount-2);
 assert.equal(a.square,1);assert(a.remnant>0);
 balance(p,2*lengthYield(m));
 switchLot(p,m,m.material,m.job,true);freshJob(m);
 const q=reload(p),[closed]=q.shop.archive;
 assert.equal(closed.received,closed.square*lengthYield(m)+closed.remnant);
 assert.equal(closed.cut,0);assert.equal(total(q),q.shop.line.cutCount);
 assert.equal(fromLot(q,q.bays[0]),0);
 assert.equal(atSlot(q,0).batch,m.batch-1)
}
{
 // A full dock, a full working tray and eight extra blanks at the saw.
 // The tray reverses onto the freed dock after the final piece finishes.
 let p=shop(),[m]=p.bays;
 m.target=32;m.press=true; // keep the forklift free at lot completion
 orderMaterial(p,m,2,'saw');advance(p,55);
 requestStock(p,m,24);
 while(!m.stock.local||!m.stock.staged||p.shop.line.haul){
   assert(p.shop.minutes<58,'Both pallets arrive before the first cut ends');advance(p,1/60)
 }
 const expected=2*lengthYield(m);
 assert.deepEqual([m.stock.cut,m.stock.staged,m.stock.local],[8,12,12]);
 m.target=4;
 p=trip(p,'putaway','staged',12,expected);
 p=trip(p,'putaway','cut',8,expected);
 m=p.bays[0];
 advance(p,((m.target-m.done)*m.cycle-m.seconds)/60);
 advance(p,shuttleSeconds/120);
 p=reload(p);
 close(p.bays[0].stock.transfer,.5);
 assert.equal(p.bays[0].stock.local,0);assert.equal(p.bays[0].stock.staged,8);
 advance(p,shuttleSeconds/120);
 p=trip(p,'putaway','staged',8,expected);
 const a=p.bays[0].stock;
 assert.equal(a.used,4);assert.equal(a.local+a.staged+a.cut,0);
 assert.equal(total(p),28);assert.equal(a.returned,28)
}
{
 // Stop a job after the second pallet leaves the rack. The dock is owed
 // to the arriving load until the forklift carries that pallet away.
 let p=shop(),[m]=p.bays;
 m.target=24;m.cycle=10;m.press=true;
 orderMaterial(p,m,24,'buy');advance(p,15);requestStock(p,m,24);dispatch(p);
 const line=p.shop.line;
 advance(p,stockPath(p,line.haul).duration+shuttleSeconds/60);
 advance(p,m.cycle/60);
 assert.equal(m.done,1);assert(line.haul.picked&&!line.haul.placed);
 m.target=m.done;
 const path=stockPath(p,line.haul);
 advance(p,path.drop-line.haul.time);
 assert.equal(m.stock.local,11);assert.equal(m.stock.staged,12);
 advance(p,path.duration-line.haul.time);
 p=trip(reload(p),'putaway','staged',12,24);
 advance(p,shuttleSeconds/60);
 p=trip(p,'putaway','staged',11,24);
 assert.equal(total(p),23);
 assert.equal(p.bays[0].stock.used,1)
}
{
 // A released position is immediately available without another rack.
 // Keep identical drawings from two different lots on separate pallets.
 let p=shop(3,'medium'),q=reload(p);
 const [a,b,c]=q.bays;
 a.target=1;b.target=1;c.target=5;
 orderMaterial(q,a,6,'machined');orderMaterial(q,b,9,'machined');
 assert(bookChange(p,q).ok);p=q;advance(p,45);
 assert.equal(stored(p).length,2);
 assert.equal(fromLot(p,a),5);assert.equal(fromLot(p,b),8);
 const slot=stored(p).find(r=>r.id===a.id).slot;
 const charges=careerStatus(p).supplies;
 q=reload(p);
 requestReturn(q,q.bays[2],slot,5);
 assert.equal(q.bays[2].stock.method,'machined');
 assert.equal(bookChange(p,q).cost,0);
 p=trip(q,'reclaim',undefined,5,15);
 assert.equal(careerStatus(p).supplies,charges);
 assert(!atSlot(p,slot));assert.equal(fromLot(p,b),8);
 clearLot(p,p.bays[0]);
 assert.equal(atSlot(p,slot).qty,1);
 balance(reload(p),15)
}
for(const mode of ['creative','medium']){
 // A fourth pallet grows the Creative shop. A fixed building must keep
 // the excess visible and waiting until a paid move adds shelf space.
 let p=shop(1,mode),q=reload(p);
 const width=nextWidth(p),capacity=rackLoad*warehouseSlots(p),ordered=capacity+20;
 q.bays[0].target=4;orderMaterial(q,q.bays[0],ordered,'buy');
 assert(bookChange(p,q).ok);p=q;advance(p,200);balance(p,ordered);
 if(mode==='medium'){
   assert.equal(p.width,80);assert.equal(total(p),capacity);
   assert(pendingReturns(p).some(v=>v.full&&v.qty===16));
   assert(shortages(p).some(([id])=>id==='warehouse'));
   q=reload(p);q.width=width;
   const quote=moveQuote(p,width,q.depth);
   assert(bookChange(p,q,{relocate:true}).ok);
   assert.equal(careerStatus(q).cash,quote.cash);
   p=reload(q);advance(p,30)
 }else assert.equal(careerStatus(p).cash,Infinity);
 assert.equal(p.width,width);assert.equal(p.bays[0].stock.bought,4);
 assert.equal(total(p),ordered-4);assert.equal(pendingReturns(p).length,0);
 assert(!fitsWarehouse(p,80));
 assert.throws(()=>reload({...p,width:80}));
 balance(reload(p),ordered)
}
{
 const p=shop(),[m]=p.bays;
 p.grow=false;
 const qty=warehouseSlots(p)*rackLoad+1;
 m.target=qty;orderMaterial(p,m,qty,'buy');advance(p,60);
 assert.equal(m.stock.bought,qty);
 const before=structuredClone(p);
 assert.throws(()=>clearLot(p,m),/full/i);
 assert.deepEqual(p,before);
 p.width=nextWidth(p);clearLot(p,m);
 assert.equal(m.stock.bought,0);assert.equal(total(p),qty);
 balance(reload(p),qty)
}
console.log('PASS · overage return and reuse, reserved lots, reverse shuttle, reloads and warehouse space in Creative and Career')
