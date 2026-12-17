import {garnetPrice} from './jet-service.mjs';
import {pressureKit} from './pump-layout.mjs';
import {transportCost,cellTransportPrice} from './transport-cost.mjs';
import {extraKit} from './handling.mjs';
import {machineSize} from './sizes.mjs';
import {cribLoad} from './tooling.mjs';
import {robotPacking,packRobotPrice} from './shipping.mjs';
import {lengthYield,drawing} from './workpieces.mjs';
// Scenario prices in dollars. All deadlines use the active shop's production
// clock. Pausing, inspecting, switching shops and reopening a save cost nothing.
export const costs={oil:1100,concentrate:1650,carton:1.25,fit:6,qc:90000};
const movingBase=5000,rigPerCell=3500;
const starts={easy:10000000,medium:3000000,hard:750000};
export const stationPrices={cmm:68000,optical:19000,coat:46000,grind:39000,blast:17000,deburr:12500,wash:8700};
const contracts={swiss:[18,13,28],turn:[39,30,48],mill:[66,89,78],five:[166,112,154],jet:[56,42,78]};
const day=1440,term=30*day,installments=60,installment=starts.hard/installments,goal=1000000;
const contractPrices=Object.values(contracts).flat();
const minSale=Math.min(...contractPrices),maxSale=Math.max(...contractPrices);
const cents=x=>Math.round(x*100)/100;
const positive=x=>Math.max(0,x);
const periods=(mins,period)=>Math.floor((mins+1e-6)/period);
const trading=s=>s.career&&s.career.mode!=='creative';
const debtOf=c=>c.mode==='hard'?cents(starts.hard-c.principal):0;
const interestDue=debt=>cents(debt*.005);
const maxInterest=interestDue(starts.hard)*(installments+1)/2;
const daily=p=>cents(.03*p.width*p.depth+18*p.bays.length);
const fail=()=>{throw Error('Invalid career accounts. Check the shop save.')};

// Fixed catalogue prices apply to both purchases and resale. Reordering
// stations is free. Each extra copy counts toward the purchase price.
function cellItems(m,add){
 const spec=machineSize(m);
 add(spec.id,spec.price);
 if(m.auto)add('automation',28000);
 if(m.highPressure)add('highPressure',pressureKit.cost);
 const kit=extraKit(m);
 if(kit)add(kit.name,kit.cost);
 if(robotPacking(m))add('packingRobot',packRobotPrice);
 if(m.kind!=='jet')add(m.press?'press':'hopper',m.press?85000:1800);
 if(m.tank?.auto)add('sensor',350);
 for(const k of m.route||[])add(k,stationPrices[k])
}
export function machineItems(m,p,add){
 cellItems(m,add);
 const transport=p?.shop.transport,cost=cellTransportPrice(transport);
 if(cost)add(transport,cost)
}
export function machinePrice(m,p){
 let sum=0;
 machineItems(m,p,(_,price)=>sum+=price);
 return sum
}
function equipment(p){
 const s=p.shop,l=s.line,items=new Map();
 const add=(key,value)=>items.set(key,(items.get(key)||0)+value);
 add(s.truck,s.truck==='staffed'?32000:88000);
 add('toolVending',cribLoad(p).cost);
 if(s.transport)add('transport:'+s.transport,transportCost(p));
 if(l.side)add('fourWay',38000);
 if(l.saw)add('saw',46500);
 add('air',Math.max(0,(p.hp-10)*360,(p.supply-38)*90));
 for(const m of p.bays)cellItems(m,add);
 return items
}
function servicePrice(s,base){
 return cents(65*positive(s.phase3-base.phase3)+34*positive(s.phase1-base.phase1)+325*positive(s.drops-base.drops))
}
export function setupPrice(p){
 const service=servicePrice(p.shop,{phase3:280,phase1:65,drops:12});
 return cents(costs.qc+costs.fit*p.width*p.depth+service+[...equipment(p).values()].reduce((a,b)=>a+b,0))
}

export const salePrice=m=>contracts[m.kind][m.job];
export function materialPrice(m,qty=1){
 const a=m.stock,j=m.material;
 let price;
 if(m.kind==='swiss'||m.kind==='turn'){
   const pounds=drawing(m).lengthLb;
   price=18+pounds*[4,7.25,6.2,21][j]
 }else{
   // Price each flat bar by the number of blanks in its cutting plan.
   const form=a.method==='saw'?lengthYield(m)*.7:a.method==='machined'?1.55:1;
   price=[8,13,12,25][j]*(m.kind==='five'?1.6:1)*form
 }
 return cents(cents(price)*qty)
}

// An invoice is keyed by machine and lot. Lock the contract at manufacture,
// including parts still in QC, on hold for assembly or waiting at the dock.
// A job change or sale of the originating machine cannot reprice a shipment.
const key=a=>a.id+'-'+a.batch;
export function noteSale(s,m,count){
 if(!count||!trading(s))return;
 const invoice=s.career.pending[key(m)]??={count:0,price:salePrice(m)};
 invoice.count+=count
}
export function shipSale(s,a){
 if(!trading(s))return;
 const c=s.career,k=key(a),invoice=c.pending[k];
 if(!invoice||invoice.count<a.count)fail();
 c.revenue+=a.count*invoice.price;
 c.paid+=a.count;
 invoice.count-=a.count;
 if(!invoice.count)delete c.pending[k]
}

function decision(cost,remaining){
 const cash=cents(remaining),shortfall=cost>0?positive(-cash):0;
 return {ok:!shortfall,cost,cash,shortfall}
}
// Moving retains the equipment. Haul the shop, rig each existing CNC and
// fit out the entire destination. The previous fit-out has no resale value.
export function moveQuote(p,width,depth){
 const valid=Number.isInteger(width)&&width>=80&&width<=200&&Number.isInteger(depth)&&depth>=40&&depth<=420;
 const base=movingBase,rigging=rigPerCell*p.bays.length,fit=valid?costs.fit*width*depth:0;
 const cost=base+rigging+fit;
 const bill=decision(cost,careerStatus(p).cash-cost);
 if(!valid||width*depth<=p.width*p.depth)return {base,rigging,fit,...bill,ok:false,reason:'larger'};
 return {base,rigging,fit,...bill}
}
export function startCareer(p,mode='creative'){
 const s=p.shop;
 if(trading(s))fail();
 if(mode==='creative'){
   s.career={version:1,mode};
   return decision(0,Infinity)
 }
 if(typeof mode!=='string'||!Object.hasOwn(starts,mode)||s.minutes||s.processed||p.bays.length||s.laborSpent)fail();
 const cost=setupPrice(p),result=decision(cost,starts[mode]-cost);
 if(result.ok){
   p.grow=false;
   s.career={version:1,mode,through:0,investment:result.cost,supplies:0,resale:0,
     moves:0,moving:0,overhead:0,revenue:0,paid:0,pending:{},interest:0,principal:0}
 }
 return result
}

// Settling against absolute time makes a second settlement a no-op. A long
// simulation jump pays every installment crossed, even over year boundaries.
export function settleCareer(p){
 const s=p.shop,c=s.career;
 if(!trading(s)||s.minutes===c.through)return;
 if(s.minutes<c.through)fail();
 c.overhead+=(s.minutes-c.through)/day*daily(p);
 const due=periods(s.minutes,term)-periods(c.through,term);
 for(let i=0;i<due&&debtOf(c)>0;i++){
   const debt=debtOf(c);
   c.interest=cents(c.interest+interestDue(debt));
   c.principal=cents(c.principal+Math.min(installment,debt))
 }
 c.through=s.minutes
}

export function careerStatus(p){
 const s=p.shop,mode=s.career?.mode??'creative',dayIndex=periods(s.minutes,day),year=1+Math.floor(dayIndex/365);
 const dates={mode,day:dayIndex+1,year};
 if(!trading(s))return {...dates,cash:Infinity,debt:0,won:false,distress:false};
 const c=s.career,debt=debtOf(c),labor=cents(s.laborSpent);
 const {revenue,supplies,investment,resale,principal,interest}=c;
 const overhead=cents(c.overhead),funding=starts[mode]*(mode==='easy'?year:1);
 const net=cents(revenue-labor-supplies-overhead-interest);
 const cash=cents(funding+net-investment+resale-principal);
 const payment=cents(Math.min(installment,debt)+interestDue(debt));
 const pending=Object.values(c.pending).reduce((v,a)=>v+a.price*a.count,0);
 return {...dates,cash,debt,payment,daysToPayment:debt?30-dayIndex%30:0,
   dailyOverhead:daily(p),funding,revenue,labor,supplies,investment,resale,overhead,moves:c.moves,moving:c.moving,
   pending,principal,interest,net,goal,progress:Math.min(1,positive(net/goal)),
   won:net>=goal&&!debt&&cash>=0,distress:cash<0}
}

export function repay(p,amount){
 if(!Number.isFinite(amount)||amount<=0||amount!==cents(amount))return false;
 const {cash,debt}=careerStatus(p);
 if(amount>Math.min(cash,debt))return false;
 const c=p.shop.career;
 c.principal=cents(c.principal+amount);
 return true
}

function suppliesBought(p,q){
 const a=p.shop,b=q.shop;
 let amount=positive(b.line.cartons-a.line.cartons)*costs.carton;
 for(const k of ['oil','concentrate']){
   // A restock may dispense straight into several dry tanks in one edit.
   const used=k+'Used';
   const gallons=b.fluids[k]+b.fluids[used]-a.fluids[k]-a.fluids[used];
   amount+=positive(Math.round(gallons/55))*costs[k]
 }
 for(const m of q.bays){
   const old=p.bays.find(v=>v.id===m.id);
   if(m.jet&&old?.jet)amount+=positive(m.jet.garnet-old.jet.garnet)*garnetPrice;
   if(!m.stock.ordered)continue;
   const prior=old?.batch===m.batch?old.stock.ordered:0;
   amount+=materialPrice(m,positive(m.stock.ordered-prior))
 }
 return cents(amount)
}

// Called on the validated candidate before dispatch. Denials leave both
// snapshots untouched. Undo / redo restores the plan and its ledger together.
export function bookChange(p,q,{relocate=false}={}){
 const s=p.shop,t=q.shop;
 if((s.career?.mode??'creative')!==(t.career?.mode??'creative')||trading(s)&&t.minutes<s.minutes)fail();
 if(!trading(s))return decision(0,Infinity);
 if(!relocate&&(p.width!==q.width||p.depth!==q.depth)){
   return {...decision(0,careerStatus(p).cash),ok:false,reason:'move'}
 }
 const move=relocate?moveQuote(p,q.width,q.depth):null;
 if(move&&!move.ok)return move;
 const before=equipment(p),after=equipment(q),c=s.career;
 const service=Math.max(t.upgrade-s.upgrade,servicePrice(t,s));
 const moving=move?.cost??0;
 let buy=service+moving,sell=0;
 for(const [k,n] of after)buy+=positive(n-(before.get(k)||0));
 for(const [k,n] of before)sell+=.6*positive(n-(after.get(k)||0));
 buy=cents(buy);sell=cents(sell);
 const supplies=suppliesBought(p,q);
 const ledger={...t.career,investment:cents(c.investment+buy),resale:cents(c.resale+sell),supplies:cents(c.supplies+supplies),
   moves:c.moves+Number(!!move),moving:c.moving+moving};
 const cash=careerStatus({...q,shop:{...t,career:ledger}}).cash;
 const result=decision(cents(buy+supplies-sell),cash);
 if(result.ok){t.career=ledger;q.grow=false}
 return result
}

// Keep the optional ledger within the shop so older layouts remain Creative.
// Derive cash instead of trusting an imported balance. Reconcile every unpaid
// unit with a live queue or staging slot, including a truck being loaded.
export function readCareer(raw,p){
 const s=p.shop,c=raw.shop?.career;
 if(c===undefined){s.career={version:1,mode:'creative'};return}
 if(!c||c.version!==1||typeof c.mode!=='string')fail();
 if(c.mode==='creative'){s.career={version:1,mode:'creative'};return}
 if(!Object.hasOwn(starts,c.mode)||c.through!==s.minutes||c.paid!==s.shipping.sent||
   !Number.isSafeInteger(c.paid)||!c.pending||typeof c.pending!=='object'||Array.isArray(c.pending))fail();
 const ledger={version:1,mode:c.mode,through:c.through,paid:c.paid,pending:{},moves:0,moving:0};
 for(const k of ['investment','supplies','resale','overhead','revenue','interest','principal']){
   const value=c[k];
   if(!Number.isFinite(value)||value<0||value>9e13||k!=='overhead'&&value!==cents(value))fail();
   ledger[k]=value
 }
 // Older careers predate relocations. They keep their current building
 // and all historical investment without an extra charge on import.
 if(c.moves!==undefined||c.moving!==undefined){
   if(!Number.isSafeInteger(c.moves)||c.moves<0||!Number.isSafeInteger(c.moving)||
      c.moving<c.moves*(movingBase+costs.fit*80*40)||!c.moves&&c.moving)fail();
   ledger.moves=c.moves;ledger.moving=c.moving
 }
 if(ledger.investment<costs.qc+ledger.moving||ledger.resale>ledger.investment||ledger.principal>starts.hard||
   !Number.isSafeInteger(ledger.revenue)||ledger.revenue<minSale*c.paid||ledger.revenue>maxSale*c.paid||
   ledger.interest>maxInterest||ledger.principal<(c.mode==='hard'?Math.min(starts.hard,periods(s.minutes,term)*installment):0)||
   c.mode!=='hard'&&(ledger.principal||ledger.interest))fail();
 const quantities=new Map(),add=(v,n)=>quantities.set(key(v),(quantities.get(key(v))||0)+n);
 for(const v of s.shipping.lots)add(v,v.check+v.hold+v.ready);
 for(const v of s.shipping.slots)if(v)add(v,v.count);
 if(Object.keys(c.pending).length!==quantities.size)fail();
 for(const [k,count] of quantities){
   const invoice=c.pending[k];
   if(!invoice||invoice.count!==count||!count||!contractPrices.includes(invoice.price))fail();
   ledger.pending[k]={count,price:invoice.price}
 }
 s.career=ledger;p.grow=false
}
