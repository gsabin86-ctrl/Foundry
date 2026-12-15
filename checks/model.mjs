import assert from 'node:assert/strict';
import {airX,drums} from '../src/amenities.js';
import {gap,road} from '../src/handling.mjs';

import {initial,readPlan} from '../src/shop.mjs';
import {trayGood} from '../src/trays.mjs';
import {advance,getJob,capacity} from '../src/ops.mjs';
import {dispatch,shortages} from '../src/materials.mjs';
import {schedule,onDeck,sackSlot} from '../src/freight.mjs';
import {yardBalance,home,newFreight} from '../src/handling.mjs';
import {accept,newShipping,release,serveDock,staged,occupied,available,planLoad,kg,pounds,payload,deckSpace,sumLots} from '../src/shipping.mjs';
const eq=(a,b)=>assert(Math.abs(a-b)<.0001, a+' != '+b);
function check(p){
 const s=p.shop,c=s.shipping,r=s.freight.rig,l=s.line;
 assert([r,s.run,l.haul,s.freight.move].filter(Boolean).length<=1);
 eq(l.packed,c.sent+staged(c));
 eq(l.queue,sumLots(c,'hold')+sumLots(c,'ready')+sumLots(c,'check'));
 const inTrays=p.bays.reduce((sum,m)=>sum+(m.tray?trayGood(m.tray):0),0);
 eq(s.processed,s.hold+s.vendor+l.packed+l.queue+inTrays);
 assert(c.slots.every(a=>!a||a.count>0&&a.boxes.length<=12&&a.boxes.reduce((n,q)=>n+q,0)===a.count));
 for(const stack of s.freight.stacks)assert(stack.length<=3&&stack.every(v=>v.grade===stack[0].grade));
 if(r){
  const a=payload(r,r.limits);
  assert(a.gross<=r.limits.gross+.0001);
  assert(a.peak<=available(r.limits)+.0001);
  assert(onDeck(r)<=a.peak+.0001);
  if(r.time>=schedule(r).departure)eq(onDeck(r),a.load);
  assert(r.bags.length<=deckSpace(r.grades.length));
 }
}
function scrap(){
 const p=initial(),s=p.shop;
 // Keep all four grades assigned during the replacement-bin exchange.
 for(const m of p.bays)Object.assign(m,{press:false,sack:0,hopper:0,done:m.target,seconds:0});
 // These isolated truck limit cases start after all pallet returns.
 for(const m of p.bays)if(m.kind==='mill'||m.kind==='five'){
   const a=m.stock;
   a.returned=a.local+a.staged+a.cut+a.bought;
   a.local=a.staged=a.cut=a.bought=0
 }
 s.line.sawId=0;s.shipping.request=false;s.shipping.auto=false;s.freight.request=true;
 return p
}
function testPath(p){
 const r=p.shop.freight.rig,path=schedule(r);
 const x=p.width*.1524+home;
 for(const t of [0,path.duration]){const v=path.at(t);eq(v.x,x);eq(v.z,0);eq(v.a,0)}
 let prev=path.at(0);
 for(let t=.03;t<path.duration;t+=.03){
  const v=path.at(t),dx=v.x-prev.x,dz=v.z-prev.z,ang=(v.a+prev.a)/2;
  assert(Math.abs(dx*Math.sin(ang)-dz*Math.cos(ang))<.001);
  assert(Math.hypot(dx,dz)<.081);prev=v
 }
}
{
 const p=initial(),s=p.shop,c=s.shipping;
 dispatch(p);check(p);assert.equal(s.freight.rig.kind,'customer');testPath(p);
 const a=payload(s.freight.rig,c.limits);
 eq(a.net,91.388);eq(a.tare,170);eq(a.load,261.388);
 s.line.driver=false;advance(p,5);eq(s.freight.rig.time,0);assert(!s.line.haul);
 const duration=schedule(s.freight.rig).duration;
 s.line.driver=true;advance(p,(duration-.5)/60);check(p);assert.equal(c.sent,0);
 eq(s.freight.rig.time,duration-.5);
 eq(occupied(c),3);assert.deepEqual(c.slots[0].boxes,[12]);
 assert(c.lots.some(v=>v.batch===2&&v.ready));assert(c.slots[0].batch===1);
 const next=readPlan({...p,width:200});check(next);advance(next,30);check(next);
 advance(p,1/60);assert.equal(c.sent,26);check(p);
}
{
 const p=scrap(),s=p.shop,c=s.shipping,l=c.limits;
 l.deck=15000;
 const {r,left}=planLoad(s,'scrap');
 eq(r.grades.length,4);eq(r.bags.length,2);eq(left,6);
 eq(r.bags[0].tier,2);eq(r.bags[1].tier,1);
 const a=payload(r,l);assert(a.peak<=15000);
 eq(a.tare,4*870+2*140);
 const before=s.bins.map((_,j)=>yardBalance(p,j).total);
 dispatch(p);testPath(p);eq(onDeck(s.freight.rig),3480);
 for(let i=0;i<550;i++){
   advance(p,2.5/60);check(p);
   for(let j=0;j<4;j++)eq(before[j],yardBalance(p,j).total);
   const q=readPlan(JSON.parse(JSON.stringify(p)));
   check(q);if(q.shop.freight.rig)check(readPlan({...q,width:170}));
   if(!s.freight.rig&&!s.freight.request)break
 }
 assert.equal(s.freight.visits,3);eq(s.freight.shippedBags,8);assert.equal(s.freight.rig,null);
 assert(s.bins.every(b=>!b.sealed&&b.loads===1));
}
{
 const p=scrap(),s=p.shop,c=s.shipping,l=c.limits;
 l.gross=l.tractor+l.trailer+4139;
 s.bins.forEach(b=>b.kg=0);
 assert.equal(available(l),4139);
 dispatch(p);assert(!s.freight.rig);assert(shortages(p).some(a=>a[0]==='loads'));
 l.gross++;l.forks=4139;dispatch(p);assert(!s.freight.rig);
 l.forks=4140;dispatch(p);assert.equal(s.freight.rig.bags.length,1);
 const a=payload(s.freight.rig,l);eq(a.net,4000);eq(a.gross,l.gross);
}
{
 const p=scrap(),s=p.shop,l=s.shipping.limits;
 // A full bin would fit by itself but has to share the deck with its replacement.
 s.freight=newFreight();s.bins.forEach(b=>{b.kg=0;b.sealed=0});s.bins[0].kg=kg(500);
 l.deck=2000;assert(!planLoad(s,'scrap').any);
 l.deck=2240;const a=planLoad(s,'scrap');assert(a.any);eq(payload(a.r,l).peak,2240);
}
{
 const p=scrap(),s=p.shop,c=s.shipping,l=c.limits;
 s.freight.pads=6;s.freight.stacks=Array.from({length:6},(_,col)=>Array.from({length:3},()=>({grade:col%4,kg:30})));
 const {r,left}=planLoad(s,'scrap');assert.equal(left,8);assert.equal(r.bags.length,10);
 const cells=new Set();
 for(let i=0;i<r.bags.length;i++){
  const [x,z]=sackSlot(r,i);assert(z>2.88&&z<7.944);cells.add(x+'/'+z);
 }
 assert.equal(cells.size,10);
}
{
 const p=initial(),s=p.shop,c=s.shipping=newShipping(),l=s.line;
 l.packed=0;s.processed=0;c.auto=false;l.packSec=1;
 c.carton.pieces=1; // Exercise staging backpressure with individual packs.
 const m=p.bays[0];m.inspection='cmm';m.assembly=true;
 accept(s,m,1);s.processed++;serveDock(s,74);eq(c.lots[0].check,1);serveDock(s,1);
 eq(sumLots(c,'hold'),1);eq(l.packed,0);release(c,m.id,m.batch);serveDock(s,1);eq(l.packed,1);
 m.inspection='direct';m.assembly=false;
 for(let i=0;i<6;i++){m.batch++;accept(s,m,3);s.processed+=3}
 serveDock(s,500);eq(occupied(c),6);eq(l.queue,3);eq(l.packed,16);
 assert.deepEqual(c.slots.map(a=>a.batch),[2,3,4,5,6,7]);
 const before=l.cartons;serveDock(s,500);eq(before,l.cartons);
 p.bays=[];s.line.sawId=0;check(readPlan(p));c.request=true;c.limits.deck=115;
 advance(p,100);check(p);assert(c.visits>=3);eq(c.sent,19);eq(l.queue,0);
}
{
 const p=initial(),s=p.shop;
 const base=capacity(p);
 // Reassigning a lane uses the same shared final QC department.
 p.bays[0].inspection='optical';assert.equal(capacity(p).equipment,base.equipment);
 p.bays[0].route=[];p.bays[0].force=true;
 advance(p,.5);assert.equal(p.bays[0].held,1);
}
{
 const p=initial(),s=p.shop;
 const before=s.bins.map((_,j)=>yardBalance(p,j).total);
 s.freight.request=true;s.dispatch=36;
 const observed=new Set();
 const trip=s=>s.freight.rig||s.line.haul||s.run||s.freight.move;
 for(let i=0;i<1440*4;i++){
   advance(p,.25);check(p);
   if(i%17===0)check(readPlan(p));
   const k=s.freight.rig?.kind||(s.line.haul?'stock':s.run?'hopper':s.freight.move?'sack':'idle');
   if(trip(s)?.time>0&&!observed.has(k)){
     // Legacy lift trips stored six shop seconds per second of travel.
     // Flatbeds always stored seconds. Loading a second time must be a no-op.
     const legacy=structuredClone(p);
     delete legacy.shop.liftTimeVersion;
     if(!s.freight.rig)trip(legacy.shop).time*=6;
     const migrated=readPlan(legacy);
     eq(trip(migrated.shop).time,trip(s).time);
     eq(trip(readPlan(migrated).shop).time,trip(s).time);
     observed.add(k)
   }
   const pred=[...before];for(const m of p.bays)pred[m.material]+=m.done*getJob(m)[4];
   pred.forEach((v,j)=>eq(v,yardBalance(p,j).total));
 }
 for(const k of ['stock','hopper','sack','customer','scrap'])assert(observed.has(k),k);
 console.log('24h, one lift, pallets, mass balanced.',s.shipping.sent,'shipped,',s.freight.visits,'scrap trips')
}
// Both coolant skids take a straight approach through Receiving. Compare
// the scene's loaded width with the door bollards and the open slots with
// the standard tines in yard.js. The compressor sits behind both landings.
{
 const {x,width,length,rail,railWidth,deck,bays}=drums;
 assert.deepEqual(bays.map(b=>b.key),['oil','concentrate']);
 const loaded=Math.max(.628,width/2);
 for(const b of bays)assert(Math.abs(b.offset)+loaded<1.84-.298-.089);
 assert(bays[1].offset-bays[0].offset>2*loaded);
 assert(.291-.06>railWidth/2&&.291+.06<rail-railWidth/2);
 assert(.06+.048+.055/2<deck);
 assert(gap-length/2>.652+.127/2&&gap+length/2>1.306+1.187/2);
 assert(x-gap-1.255>road+1.11&&x+length/2<airX-2.117)
}
// Resume representative saved layouts without depending on neighboring projects.
for(const empty of [true,false]){
 const p=empty?scrap():initial();
 dispatch(p);advance(p,.6);
 const q=readPlan(JSON.parse(JSON.stringify(p)));
 check(q);advance(q,100);check(readPlan(q))
}
console.log('PASS')
