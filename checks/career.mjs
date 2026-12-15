import assert from 'node:assert/strict';
import {initial,readPlan,insert,unit} from '../src/shop.mjs';
import {advance} from '../src/ops.mjs';
import {emptyFloor,Shops} from '../src/shops.mjs';
import {orderMaterial} from '../src/materials.mjs';
import {startCareer,careerStatus as status,settleCareer,bookChange,moveQuote,repay,setupPrice,machinePrice,materialPrice,salePrice,costs} from '../src/career.mjs';

const day=1440;
const copy=p=>readPlan(JSON.parse(JSON.stringify(p)));
function shop(mode){
 const p=emptyFloor(initial());
 Object.assign(p.shop,{phase3:280,shifts:1,shiftHours:8,support:1,truck:'staffed'});
 assert(startCareer(p,mode).ok);
 return copy(p)
}
function edit(p,fn,expected){
 const raw=structuredClone(p);
 fn(raw);
 const q=readPlan(raw);
 const bill=bookChange(p,q);
 assert.equal(bill.ok,true);
 assert.equal(bill.cost,expected);
 assert.equal(bill.cash,status(q).cash);
 return copy(q)
}
const add=(p,kind)=>edit(p,q=>assert(insert(q,unit(kind,q.next))),status(p).mode==='creative'?0:machinePrice(unit(kind,p.next)));
{
 const p=initial();
 delete p.shop.career;
 const old=copy(p);
 assert.equal(status(old).mode,'creative');
 assert.equal(status(old).cash,Infinity);
 assert.equal(status(add(old,'five')).cash,Infinity);
 advance(old,65);
 assert.equal(status(copy(old)).mode,'creative');
 const giant=emptyFloor(initial());
 Object.assign(giant.shop,{phase3:10000,phase1:10000});
 const bill=startCareer(giant,'hard');
 assert(!bill.ok&&bill.shortfall===setupPrice(giant)-750000);
 assert.equal(status(giant).mode,'creative');
 assert.throws(()=>startCareer(p,'medium'))
}
{
 let p=shop('hard');
 assert.equal(status(p).cash,568000);
 assert.equal(status(p).debt,750000);
 assert.equal(status(p).payment,16250);
 p=add(p,'five');
 const denied=copy(p);
 insert(denied,unit('five',2));
 const before=structuredClone(denied);
 const bill=bookChange(p,denied);
 assert(!bill.ok&&bill.shortfall===109600);
 assert.deepEqual(denied,before);
 assert.equal(status(p).cash,229200);
 // A second robot is over budget. Buy the lathe with a staffed station.
 const manual={...unit('swiss',p.next),packMode:'person'};
 p=edit(p,q=>assert(insert(q,manual)),machinePrice(manual));
 const upgrade=copy(p);upgrade.bays.find(m=>m.kind==='swiss').packMode='robot';
 assert(!bookChange(p,upgrade).ok);
 // Running out of operating cash blocks purchases. Selling a machine and
 // reducing expenses remain possible, even when the account is overdrawn.
 p=edit(p,q=>advance(q,30*day),0);
 assert(status(p).distress);
 p=edit(p,q=>{q.shop.support=0},0);
 const n=copy(p);n.shop.line.cartons++;
 assert(!bookChange(p,n).ok);
 p=edit(p,q=>{q.bays.pop()},-131880);
 assert(!status(p).distress)
}
{
 let p=add(shop('medium'),'mill');
 assert.equal(status(p).investment,182000+89800);
 const route=(...keys)=>q=>q.bays[0].route=keys;
 p=edit(p,route('grind','grind','wash'),86700);
 p=edit(p,route('grind','wash','grind'),0);
 p=edit(p,route('grind','wash'),-23400);
 p=edit(p,q=>{q.bays[0].auto=true;q.bays[0].tank.auto=true},80350);
 p=edit(p,q=>{q.shop.line.saw=true;q.shop.upgrade+=6500},53000);
 p=edit(p,q=>{q.shop.line.saw=false},-27900);
 p=edit(p,q=>{q.bays[0].price=9999999},0);
 p=edit(p,q=>{q.bays=[]},-Math.round((89800+39000+8700+80350)*.6));
 assert.equal(status(p).net,0);
 assert.equal(status(p).funding,3000000)
}
{
 // An old auto-growing career adopts its current dimensions at no charge.
 const legacy=shop('medium');
 legacy.grow=true;
 delete legacy.shop.career.moves;delete legacy.shop.career.moving;
 const restored=copy(legacy);
 assert.equal(restored.grow,false);
 assert.equal(status(restored).moves,0);assert.equal(status(restored).moving,0);
 assert.equal(status(restored).cash,status(legacy).cash);
 for(const mode of ['easy','medium','hard'])assert.equal(shop(mode).grow,false);
 const creative=shop('creative');
 assert.equal(creative.grow,true);
 const larger=copy(creative);larger.depth+=20;
 assert.equal(bookChange(creative,larger).cost,0);
 // A manual resize, even one preserving the area, is never a relocation.
 const p=add(restored,'mill');
 for(const [width,depth] of [[101,100],[100,120],[80,125],[100,80]]){
   const candidate={...copy(p),width,depth},before=structuredClone(candidate);
   const bill=bookChange(p,candidate);
   assert(!bill.ok&&bill.reason==='move');
   assert.deepEqual(candidate,before)
 }
 for(const [width,depth] of [[100,100],[80,125],[100,80],[201,120],[100,421],[99.5,120]]){
   assert(!moveQuote(p,width,depth).ok);
   assert(!bookChange(p,{...copy(p),width,depth},{relocate:true}).ok)
 }
 // Keep the current site and ledger untouched when a move is unaffordable.
 const hard=add(shop('hard'),'five'),dest={...copy(hard),width:200,depth:420};
 const before=structuredClone(hard),after=structuredClone(dest);
 const quote=moveQuote(hard,200,420),denied=bookChange(hard,dest,{relocate:true});
 assert(!quote.ok&&denied.shortfall===quote.cost-status(hard).cash);
 assert.deepEqual(hard,before);assert.deepEqual(dest,after);
}
{
 // Move a live job twice. Purchased equipment, materials and invoices
 // stay with the shop. Only the destination incurs future overhead.
 let p=add(add(shop('medium'),'mill'),'turn');
 p=edit(p,q=>{
   q.bays[0].stock.autoStage=true;orderMaterial(q,q.bays[0],100)
 },materialPrice(p.bays[0],100));
 advance(p,60);p=copy(p);
 assert(status(p).pending>0);
 let total=0;
 for(const [moves,width,depth] of [[1,100,120],[2,120,140]]){
   const prior=status(p),quote=moveQuote(p,width,depth);
   const q=copy(p);
   Object.assign(q,{width,depth,minDepth:depth,retired:0});
   const result=bookChange(p,q,{relocate:true});
   assert.deepEqual(quote,{base:5000,rigging:7000,fit:6*width*depth,cost:12000+6*width*depth,
     shortfall:0,cash:Math.round((prior.cash-12000-6*width*depth)*100)/100,ok:true});
   assert(result.ok&&result.cost===quote.cost&&result.cash===quote.cash);
   total+=result.cost;
   const after=status(q);
   assert.equal(after.moves,moves);assert.equal(after.moving,total);
   assert.equal(after.investment,prior.investment+quote.cost);
   assert.equal(after.cash,quote.cash);assert.equal(after.net,prior.net);
   assert.equal(after.pending,prior.pending);assert.equal(after.overhead,prior.overhead);
   assert.equal(after.dailyOverhead,.03*width*depth+36);
   assert.deepEqual(q.bays,p.bays);assert.deepEqual(q.shop.shipping,p.shop.shipping);
   assert.equal(q.grow,false);assert.deepEqual(status(p),prior);
   p=copy(q);
   assert.deepEqual(status(p),after);
   assert.equal(bookChange(p,copy(p)).cost,0)
 }
 for(const [key,value] of [['moves',-1],['moves',2.5],['moving',1],['moving',1e9]]){
   const bad=copy(p);bad.shop.career[key]=value;
   assert.throws(()=>copy(bad),/career/)
 }
}
{
 let p=add(shop('medium'),'mill');
 p=edit(p,q=>{
   q.shop.line.cartons+=80;
   q.shop.fluids.oil+=55;
   q.shop.fluids.concentrate+=53;
   q.shop.fluids.concentrateUsed+=2
 },costs.oil+costs.concentrate+80*costs.carton);
 p=edit(p,q=>{
   const m=q.bays[0];
   m.stock.autoStage=true;
   orderMaterial(q,m,100)
 },materialPrice(p.bays[0],100));
 const rate=salePrice(p.bays[0]);
 // At four parts per carton the second pickup cell opens on carton 13.
 for(let i=0;i<360&&!p.shop.freight.rig;i++)advance(p,1);
 assert.equal(p.shop.freight.rig?.pallets[0]?.boxes.length,12);
 assert.equal(p.shop.freight.rig?.pallets[0]?.count,48);
 assert.equal(p.shop.freight.rig?.kind,'customer');
 assert.equal(status(p).revenue,0);
 assert(status(p).pending>0);
 const broken=structuredClone(p);broken.shop.career.pending={};
 assert.throws(()=>copy(broken),/career/);
 // Finish the active shipment from a saved, partially loaded truck.
 p=copy(p);
 advance(p,480-p.shop.minutes);
 const s=p.shop,ledger=status(p);
 assert(s.shipping.sent>0);
 assert.equal(ledger.revenue,s.shipping.sent*rate);
 assert.equal(ledger.pending,(s.processed-s.hold-s.shipping.sent)*rate);
 assert.equal(ledger.overhead,106);
 assert.equal(ledger.labor,Math.round(s.laborSpent*100)/100);
 assert.equal(ledger.cash,ledger.funding-ledger.investment+ledger.net);
 assert.equal(ledger.supplies,costs.oil+costs.concentrate+80*costs.carton+800);
 assert(s.hold>0);
 assert.deepEqual(status(copy(p)),ledger);
 const book=new Shops({getItem:()=>null});
 const idx=book.create(p),dup=book.create(p);
 advance(book.rows[idx].plan,day);
 assert.deepEqual(status(book.rows[dup].plan),ledger)
}
{
 const p=shop('easy');
 // Jump the calendar directly to isolate grant and loan boundaries from
 // production. Splitting a skip and reopening saves must not replay income.
 const jump=(p,mins)=>{p.shop.minutes+=mins;settleCareer(p)};
 jump(p,365*day-1);
 assert.equal(status(p).funding,10000000);
 jump(p,1);
 assert.equal(status(p).funding,20000000);
 const q=copy(p);
 jump(q,0);
 assert.deepEqual(status(q),status(p));
 jump(q,365*day*3);
 assert.equal(status(q).funding,50000000);
 const r=shop('hard');
 assert(!repay(r,1e6));
 assert(!repay(r,-1));
 jump(r,30*day);
 assert.equal(status(r).interest,3750);
 assert.equal(status(r).principal,12500);
 assert.equal(status(r).payment,16187.5);
 const prepaid=edit(r,n=>assert(repay(n,50000)),0);
 jump(prepaid,30*day);
 assert.equal(status(prepaid).debt,675000);
 assert.equal(status(prepaid).interest,7187.5);
 jump(r,59*30*day);
 assert.equal(status(copy(r)).debt,0);
 assert.equal(status(r).interest,114375);
 jump(r,365*day);
 assert.equal(status(r).payment,0);
 assert.equal(status(r).interest,114375);
 assert(status(r).distress);
 for(const [k,v] of [['version',6],['through',Infinity],['paid',9],['mode','free'],['investment',-1],['revenue',NaN],['principal',0]]){
   const bad=structuredClone(r);
   bad.shop.career[k]=v;
   assert.throws(()=>readPlan(bad),/career/)
 }
}
{
 // Prove that Hard can be completed using the normal shop clock, delivery
 // truck, shift coverage, final inspection and dispatch. Only one day shift.
 let p=add(shop('hard'),'mill');
 p=edit(p,q=>{
   const m=q.bays[0];
   m.tank.auto=true;m.stock.autoStage=true;m.target=50000;
   orderMaterial(q,m,5000);
   q.shop.line.cartons+=5000
 },350+materialPrice(p.bays[0],5000)+5000*costs.carton);
 for(let i=1;i<=220;i++){
   const m=p.bays[0];
   if(!(i%20)){
     const order=!m.stock.ordered&&m.stock.bought<5000;
     p=edit(p,q=>{
       if(order)orderMaterial(q,q.bays[0],2500);
       q.shop.line.cartons+=2500
     },2500*costs.carton+(order?materialPrice(m,2500):0))
   }
   advance(p,day);
   p=copy(p)
 }
 const result=status(p);
 assert.equal(result.progress,1);
 assert(result.debt>0&&!result.won);
 p=edit(p,q=>assert(repay(q,result.debt)),0);
 assert(status(p).won);
 assert.equal(status(p).debt,0)
}
console.log('PASS · Creative, fixed careers, paid moves, annual funding, purchases, overdraft recovery and a debt-free Hard win')
