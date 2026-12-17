import {binInHand} from './outfeed.mjs';
import {handCall} from './cell-pass.mjs';
import {clearTrays} from './trays.mjs';
import {availableReturn,stored,storageTrip,clearLot,readWarehouse,returnJob,issueJob,deposit,removeStored,pendingReturns} from './warehouse.mjs';
import {fitsMachine} from './sizes.mjs';
import {workerFor,coversPost} from './presence.mjs';
import {shiftTotals} from './shift-roster.mjs';
import {assignCrew,crewNeeded,served,canCover} from './personnel.mjs';
import {drawing,stockFits,lengthYield} from './workpieces.mjs';
import {sawCycle,sawDemand,blankBatch,sawCapacity,setupSeconds,flatCapacity} from './saw.mjs';
import {newShipping,stagingPads,manualCount,manualStaging,robotPacking,packLanes,stationLot,packingCount,serveDock,planLoad,packingIssue,sumLots,pounds,available,parts} from './shipping.mjs';
import {sortTravel,packerRoute} from './pack-layout.mjs';
import {startRecovery,dueOrders,dueScrap,fleet} from './freight.mjs';
import {newFreight,readLiftTime,releaseTruck,gateHold,barRobot,handLoading} from './handling.mjs';
import {onShift,lightsOut} from './shift.mjs';
import {tightBarRoute,roundStock,sawing,sawOrders,stockPath,millDockBusy} from './drive.mjs';

export const batch=blankBatch;
export const shuttleSeconds=9;
// Scenario limits for a single waist-height rack and a hand-loaded bar.
export const barRackCapacity=36,barLoadSeconds=20;
export const loadSeconds=m=>barRobot(m)?10:barLoadSeconds;
export const perBar=lengthYield;
export {onShift};
export const staffed=(s,key)=>s.line[key]&&onShift(s);
export const driveOK=s=>s.truck==='auto'||(s.personnel?.flex?!!workerFor({shop:s},'driver'):staffed(s,'driver'));
export const hasOperator=(s,m)=>m.auto||m.stock.operator&&onShift(s);
export const sourceOf=(p,m)=>roundStock(m)?'round':m.stock.method==='saw'?'cut':'bought';
export const waitingFor=m=>m.stock.local<=0&&m.done<m.target;
export const lotID=m=>m.kind+'-'+m.material+'-'+m.job;
export const lot=()=>({round:0,square:0,remnant:0,bought:0,cut:0,local:0,staged:0,used:0,received:0});
export function stockFor(m,saw=true,example=false){
 const bar=roundStock(m);
 const stock={...lot(),transfer:0,drawing:drawing(m).code,method:!bar&&m.kind!=='jet'&&saw?'saw':'buy',operator:true,request:false,reserve:{},autoStage:example,want:0,ordered:0,due:0,diameter:bar?drawing(m).barIn:.5};
 if(example){
  if(bar)stock.round=9;else if(stock.method==='saw')stock.square=14;else stock.bought=144;
  stock.local=bar?perBar(m):batch;
  stock.received=stock.local+stock.round*perBar(m)+stock.square*lengthYield(m)+stock.bought;
 }
 return stock
}
export function lineDefaults(){return {
 saw:true,attendant:true,packer:true,driver:true,side:false,
 sawCost:46500,sawAmps:12,sideCost:38000,cutSec:18,packSec:26,sawWage:26,packWage:23,
 cartons:360,packed:0,queue:0,cutTime:0,sawId:0,cutCount:0,haul:null
}}
export function startup(p){
 p.shop.archive=[];p.shop.warehouse=[];const L=p.shop.line=lineDefaults();p.shop.freight=newFreight();p.shop.shipping=newShipping();
 p.bays.forEach(m=>m.stock=stockFor(m,true,true));
 // The demonstration starts with two partially sawn lots. Keep the
 // original number of length equivalents and the remaining offcuts.
 for(const [m,cut] of [[p.bays[2],16],[p.bays[3],9]]){
   const a=m.stock;
   a.square--;a.remnant=lengthYield(m)-cut;a.cut=cut;L.cutCount+=cut
 }
 const a=p.bays[0];a.age=256;a.stock.received-=a.stock.local;a.stock.local=0;
 const v=p.bays[2];v.stock.local=3;v.stock.received-=9;
 dispatch(p);
 return p
}
export function returnHaul(p){
 const l=p.shop.line,h=l.haul;
 if(!h)return;
 const m=p.bays.find(x=>x.id===h.id);
 if(storageTrip(h))throw Error('Finish the warehouse trip first');
 if(m&&h.source!=='inbound'&&h.source!=='feed'&&!h.placed){
   if(h.picked)m.stock[h.source]+=h.qty;
   m.stock.want+=h.qty
 }
 l.haul=null
}
export function returnSaw(p){
 const l=p.shop.line,m=p.bays.find(x=>x.id===l.sawId);
 // A partly cut bar stays with its lot. Only a full length can go back.
 if(m&&m.stock.remnant===lengthYield(m)){m.stock.square++;m.stock.remnant=0}
 l.sawId=0;l.cutTime=0;delete l.sawLoad
}
export const magazine=m=>Math.max(1,Math.floor(6/m.stock.diameter));
export const vendorSource=m=>roundStock(m)?'round':m.stock.method==='saw'?'square':'bought';
export const unitSize=m=>roundStock(m)?perBar(m):m.stock.method==='saw'?lengthYield(m):1;
export const stockLabel=m=>roundStock(m)?'bars':m.stock.method==='saw'?'lengths':'blanks';
export const busyLot=(p,m)=>!!m.stock.pull||m.stock.ordered>0||p.shop.line.haul?.id===m.id||p.shop.line.sawId===m.id||m.stock.want>0;
export function archiveLot(p,m){
 if(busyLot(p,m))throw Error('Finish the transfer before closing this work order');
 const a=m.stock;
 clearLot(p,m);
 clearTrays(p.shop,m);
 const balance=a.received-(a.returned||0);
 if(balance>a.used)p.shop.archive.push({id:m.id,batch:m.batch,material:m.material,kind:m.kind,job:m.job,method:a.method,diameter:a.diameter,...Object.fromEntries(Object.keys(lot()).map(k=>[k,a[k]])),received:balance})
}
export function switchLot(p,m,grade,job,reset=false){
 if(!fitsMachine(m,drawing({...m,job,material:grade})))throw Error('This workpiece exceeds machine or jaw capacity.');
 if(!reset&&grade===m.material&&job===m.job)return;
 archiveLot(p,m);
 m.stock={...stockFor({...m,job},p.shop.line.saw),operator:m.stock.operator,reserve:m.stock.reserve}
}
// Nominal unit weights, with one skid or bundle per vendor visit.
export function limit(p,m,inbound){
 const l=p.shop.shipping.limits;
 const job=drawing(m);
 const lb=roundStock(m)||inbound&&m.stock.method==='saw'?job.lengthLb:job.blankLb;
 const room=Math.min(l.forks,inbound?available(l):Infinity)-l.pallet;
 return Math.max(0,Math.min(roundStock(m)?barRackCapacity:inbound&&m.stock.method==='saw'?flatCapacity:10000,Math.floor(room/lb)))
}
export function orderMaterial(p,m,qty,method=m.stock.method,diameter=m.stock.diameter){
 const a=m.stock;
 if(!fitsMachine(m,drawing(m)))throw Error('Check workpiece size against machine capacity.');
 if(a.pull||p.shop.line.haul?.id===m.id&&p.shop.line.haul.source==='reclaim')throw Error('Finish the warehouse transfer before ordering.');
 if(!Number.isInteger(qty)||qty<1||qty>1e7||a.ordered)throw Error('Check vendor quantity or outstanding delivery');
 if(!['saw','buy','machined'].includes(method)||(roundStock(m)||m.kind==='jet')&&method!=='buy'||method==='saw'&&!p.shop.line.saw)throw Error('Choose an available stock form');
 if(roundStock(m)&&diameter!==drawing(m).barIn)throw Error('This drawing requires '+drawing(m).stock);
 if(!stockFits(m))throw Error('Start a new lot for the approved stock');
 if(!Number.isFinite(diameter)||diameter<.125||diameter>4||a.received&&(method!==a.method||diameter!==a.diameter))throw Error('Stock specification locked to this work order');
 if(!limit(p,{...m,stock:{...a,method,diameter}},true))throw Error('One unit exceeds the vehicle limits');
 Object.assign(a,{ordered:qty,method,diameter,due:p.shop.minutes+2})
}
export const inTransit=(p,m)=>{const h=p.shop.line.haul;return h?.id===m.id&&!h.placed&&!h.picked&&(h.source===sourceOf(p,m)||h.source==='putaway'&&h.origin===sourceOf(p,m))?h.qty:0};
export const freeStock=(p,m)=>m.stock[sourceOf(p,m)]-m.stock.want-inTransit(p,m);
export function requestStock(p,m,qty){
 if(!stockFits(m))throw Error('Start a new lot for the approved stock');
 if(!Number.isInteger(qty)||qty<1||qty>freeStock(p,m))throw Error('Insufficient stock on this work order');
 if(!limit(p,m,false))throw Error('One unit exceeds the forklift limit');
 m.stock.want+=qty;m.stock.request=true
}
// The incoming pallet waits on the outer rollers, clear of the
// working tray. Nobody can put another load down in that position.
export function canTransfer(s,m){
 const a=m.stock,h=s.line.haul;
 return !roundStock(m)&&(m.auto||!handCall(m))&&a.staged>0&&!a.local&&m.done<m.target&&stockFits(m)&&
   !gateHold(m)&&hasOperator(s,m)&&!millDockBusy(h,m)
}
const ownLoader=(s,m)=>s.personnel?.flex?!!workerFor({shop:s},'bar:'+m.id):m.stock.operator&&(!m.auto||!!s.personnel);
const barSlots=m=>magazine(m)-Math.ceil(m.stock.local/perBar(m));
const neededBars=m=>Math.max(0,Math.ceil((m.target-m.done-m.stock.local)/perBar(m)));
// A cart keeps the same attendant until its return trip is complete.
// If nobody is free at pickup, power the cart and leave the bars on
// the low rack for the next available person to load by hand.
function assignCart(p,m){
 const s=p.shop;
 if(!onShift(s)||barRobot(m))return 'powered';
 if(ownLoader(s,m)&&!binInHand(m))return 'operator';
 const busy=p.bays.filter(v=>roundStock(v)&&!ownLoader(s,v)&&handLoading(v)).length;
 return busy<s.support?'support':'powered'
}
export function cartCrew(s,m){
 const h=s.line.haul;
 if(h?.source!=='round'||!h.picked||h.id!==m.id)return null;
 if(barRobot(m))return 'powered';
 if(onShift(s)&&((h.crew==='operator'&&ownLoader(s,m))||(h.crew==='support'&&s.support)))return h.crew;
 return 'powered'
}
const availableLoaders=s=>Math.max(0,s.support-Number(s.line.haul?.crew==='support'));
// A partially used spindle bar still occupies its pocket. Top off only
// empty pockets, after the lift has withdrawn from this particular rack.
export function canLoadBar(s,m){
 const a=m.stock,h=s.line.haul;
 const robot=barRobot(m);
 const ready=robot?onShift(s)||lightsOut(m):onShift(s)&&(ownLoader(s,m)||availableLoaders(s)>0&&!s.personnel?.workers.some(w=>w.to===m.id));
 return roundStock(m)&&ready&&(robot||!binInHand(m)||a.transfer>0)&&a.staged>0&&m.done+a.local<m.target&&stockFits(m)&&
   barSlots(m)>0&&!gateHold(m)&&
   !(h?.id===m.id&&h.source==='round')
}
// Keep a support worker with the bar already in hand. As each worker
// becomes available, give the next turn to the least supplied machine.
export function barLoaders(p){
 const s=p.shop,assigned=[],shared=[];
 for(const m of p.bays)if(canLoadBar(s,m)){
   if(barRobot(m)||ownLoader(s,m))assigned.push(m);
   else shared.push(m)
 }
 const n=availableLoaders(s);
 if(shared.length>n)shared.sort((a,b)=>
   Number(b.stock.transfer>0)-Number(a.stock.transfer>0)||
   a.stock.local*a.cycle-a.seconds-(b.stock.local*b.cycle-b.seconds));
 for(let i=0;i<shared.length&&i<n;i++)assigned.push(shared[i]);
 return assigned
}
export function refill(s,m){
 const a=m.stock;
 if(a.transfer!==1)return;
 if(roundStock(m)){
   if(!canLoadBar(s,m))return;
   a.staged--;a.local+=perBar(m)
 }else{
   if(!canTransfer(s,m))return;
   const take=Math.min(a.staged,batch,m.target-m.done);
   a.staged-=take;a.local+=take
 }
 a.transfer=0
}
export function readMaterials(raw,p,n,flag){
 const s=p.shop,modern=raw.version>=4,source=raw.shop?.line,l=s.line=lineDefaults();
 s.feed=0;
 if(modern){
  for(const [k,v] of Object.entries(l)){
    if(k==='haul')continue;
    const a=source[k];
    if(typeof v==='boolean'){l[k]=flag(a);continue}
    const time=k==='cutTime';
    const precise=['sawCost','sideCost','sawAmps','sawWage','packWage'].includes(k);
    n(a,['cutSec','packSec'].includes(k)?1:0,1e12,!time&&!precise);l[k]=a
  }

  if(source.sharedPacker!==undefined)l.sharedPacker=flag(source.sharedPacker);
  if(source.sawLoad)l.sawLoad=flag(source.sawLoad);
  if(source.haul){
   const v=source.haul;
   if(!storageTrip(v)&&!['round','cut','bought','inbound','feed'].includes(v.source))throw Error('Unknown stock type');
   n(v.time,0,1e4);
   l.haul={id:n(v.id,1,1e8,true),source:v.source,qty:raw.version<7&&v.source==='round'?1:n(v.qty,1,10000,true),picked:flag(v.picked),placed:flag(v.placed),side:flag(v.side),time:readLiftTime(raw,v.time)};
   if(storageTrip(v)){
     l.haul.slot=v.slot;l.haul.split=flag(v.split??false);
     if(v.source==='putaway')l.haul.origin=v.origin
   }
   if(v.source==='round'&&v.picked){
     if(v.crew!==undefined&&!['operator','support','powered'].includes(v.crew))throw Error('Unknown bar cart crew');
     l.haul.crew=v.crew??'powered'
   }
   if(s.run||l.haul.placed&&!l.haul.picked)throw Error('Truck already occupied')
  }
 }else{
  l.saw=false;l.packed=Math.max(0,s.processed-s.hold-s.vendor)
 }
 const checked=q=>Object.fromEntries(Object.keys(lot()).map(k=>[k,n(q[k]??(k==='remnant'||raw.version<7&&k==='staged'?0:NaN),0,1e12,true)]));
 s.archive=(raw.version<7?[]:raw.shop.archive).map(q=>{
   if(!['mill','five','turn','swiss','jet'].includes(q.kind)||!['saw','buy','machined'].includes(q.method))throw Error('Invalid closed lot');
   return {id:n(q.id,1,1e8,true),batch:n(q.batch,1,1e9,true),material:n(q.material,0,3,true),kind:q.kind,job:n(q.job,0,2,true),method:q.method,...checked(q),diameter:n(q.diameter,.125,4)}
 });
 p.bays.forEach((m,i)=>{
  if(!modern){m.stock=stockFor(m,false,true);return}
  const q=raw.bays[i].stock;
  if(q.drawing!==undefined&&q.drawing!==drawing(m).code)throw Error('Stock drawing and machine do not match');
  const a=m.stock={...stockFor(m),autoStage:true,...checked(q),operator:flag(q.operator),request:flag(q.request),method:['saw','machined'].includes(q.method)?q.method:'buy',reserve:{}};
  if(raw.version>=7){
    for(const key of ['want','ordered'])a[key]=n(q[key],0,1e7,true);
    n(q.due,0,1e12);a.due=q.due;n(q.diameter,.125,4);a.diameter=q.diameter;
    a.autoStage=flag(q.autoStage);
    n(q.transfer??0,0,1);a.transfer=q.transfer??0;
    if(a.transfer&&(!a.staged||a.local&&!roundStock(m)))throw Error('Invalid material transfer');
    if(q.flatPack)a.flatPack=n(q.flatPack,1,flatCapacity,true);
    if(q.legacyYield===true||!q.drawing&&(a.received||a.ordered))a.legacyYield=true;
    if(!stockFits(m)&&!a.legacyYield){
      if(q.drawing)throw Error('Incompatible bar stock');
      a.diameter=drawing(m).barIn
    }
    if(!stockFits(m)){a.want=0;a.request=false}
    if(a.want>a[sourceOf(p,m)]||(roundStock(m)||m.kind==='jet')&&a.method!=='buy')throw Error('Invalid stock assignment')
  }else if(!l.saw&&!roundStock(m))a.method='buy';
  if(a.remnant&&(roundStock(m)||a.method!=='saw'||a.remnant>lengthYield(m)))throw Error('Invalid saw remnant');
  for(const [key,v] of Object.entries(q.reserve)){
   if(!/^(mill|five|turn|swiss|jet)-[0-3]-[0-2]$/.test(key))throw Error('Unknown workpiece');
   a.reserve[key]=checked(v)
  }
 });
 const m=p.bays.find(m=>m.id===l.sawId);
 if(l.sawId&&(!m||!sawing(p,m)))returnSaw(p);
 else if(m){
   const cycle=sawCycle(l,m);
   // Earlier saves reserved the full bar and posted all blanks at once.
   // Post the completed strokes once and preserve the current stroke.
   if(raw.bays[p.bays.indexOf(m)].stock.remnant===undefined){
     const progress=l.cutTime/l.cutSec,done=Math.floor(progress);
     m.stock.remnant=lengthYield(m)-done;
     m.stock.cut+=done;l.cutCount+=done;l.cutTime=(progress-done)*cycle
   }
   if(m.stock.remnant<1||l.cutTime>=cycle)throw Error('Invalid saw progress')
 }else l.cutTime=0;
 readWarehouse(raw,p,n);
 if(source?.parkedSaw&&!l.sawId&&p.bays.some(m=>m.id===source.parkedSaw&&sawing(p,m)&&m.stock.remnant))l.parkedSaw=source.parkedSaw;
 if(source?.sawReady){
   const ready=p.bays.find(m=>m.id===source.sawReady);
   if(ready&&ready.stock.square&&sawOrders(p).indexOf(ready)>1)l.sawReady=ready.id
 }
 if(l.haul&&!storageTrip(l.haul)){
  const a=l.haul,q=p.bays.find(m=>m.id===a.id);
  if(a.source==='inbound'){
    if(!q||!a.placed&&q.stock.ordered<a.qty)throw Error('Missing vendor order')
  }else if(a.source==='feed'){
    if(!q||!sawing(p,q)||!q.stock.square||a.qty!==1)throw Error('Missing flat stock transfer')
  }else if(!q||a.source!==sourceOf(p,q))returnHaul(p);
  else if(!a.picked&&q.stock[a.source]<a.qty+q.stock.want)throw Error('Missing pickup stock')
 }
}
export const needsBatch=(m)=>m.done<m.target&&m.stock.local<Math.min(m.target-m.done,roundStock(m)?perBar(m):batch);
export function dispatch(p){
 const s=p.shop,l=s.line;
 if(!l)return;
 if(s.personnel)assignCrew(p);
 for(const m of p.bays){
   const a=m.stock;
   if(roundStock(m)&&(a.want||a.transfer)){
     // Shortening a lot may release an uncollected request. A bar
     // still in hand remains part of the rack balance until seated.
     const h=l.haul,trip=h?.id===m.id&&h.source==='round'&&!h.placed?h.qty:0;
     const need=neededBars(m);
     if(!need)a.transfer=0;
     a.want=Math.min(a.want,Math.max(0,need-a.staged-trip));
     a.request=a.want>0
   }
   if(!roundStock(m)){
     const h=l.haul,truck=h?.id===m.id&&!h.placed&&['cut','bought','reclaim'].includes(h.source)?h.qty:0;
     const need=Math.max(0,m.target-m.done-a.local-a.staged-truck);
     a.want=Math.min(a.want,need);a.request=a.want>0;
     if(a.pull){
       a.pull.qty=Math.min(a.pull.qty,Math.max(0,need-a.want));
       if(!a.pull.qty)delete a.pull
     }
     // Reverse the pallet shuttle at lot completion. A previous load
     // must clear the dock before the working tray can come out.
     if(m.done>=m.target&&!a.staged&&a.local&&!millDockBusy(h,m)){
       a.staged=a.local;a.local=0;a.transfer=1
     }
   }
   refill(s,m)
 }
 if(l.saw&&!l.sawId&&staffed(s,'attendant')){
   // Keep the feed mechanism parked until the lift has cleared the bay.
   const jobs=sawOrders(p);
   const loading=l.haul?.source==='feed'||l.haul?.source==='inbound'&&jobs.slice(0,2).some(b=>b.id===l.haul.id);
   const m=jobs.filter((m,index)=>m.stock.cut<sawCapacity&&(m.stock.remnant||m.stock.square&&!loading&&(index<2||l.sawReady===m.id))&&sawDemand(p,m).blanks)
    .sort((a,b)=>Number(b.stock.request)-Number(a.stock.request)||
      (a.stock.local+a.stock.staged+a.stock.cut)*a.cycle-(b.stock.local+b.stock.staged+b.stock.cut)*b.cycle)[0];
   if(m){
     if(!m.stock.remnant){
       const a=m.stock;
       if(l.sawReady===m.id)delete l.sawReady;
       a.flatPack=Math.min(flatCapacity,Math.max(a.flatPack||0,a.square));
       a.square--;a.remnant=lengthYield(m);l.sawLoad=true
     }
     delete l.parkedSaw;l.sawId=m.id;l.cutTime=0
   }
 }
 if(l.sawReady&&!sawOrders(p).slice(2).some(m=>m.id===l.sawReady&&m.stock.square&&sawDemand(p,m).blanks))delete l.sawReady;
 const c=s.shipping;c.pads=stagingPads(p);
 // Queue a trip for a qualified floater before they reach the truck.
 // driveOK still requires that person seated before any travel advances.
 if(s.run||s.freight.move||s.freight.rig||l.haul||!driveOK(s)&&!(s.personnel?.flex&&onShift(s)&&l.driver))return;
 // One rotating queue gives material deliveries a turn between pickups.
 for(let i=0;i<4;i++){
   const task=(c.turn+i)%4;
   if(task===0||task===1)startRecovery(p,task===1);
   if(task===2)stockJob(p);
   if(task===3)releaseTruck(p);
   if(s.run||s.freight.move||s.freight.rig||l.haul){
     c.turn=(task+1)%4;
     if(s.personnel?.flex)assignCrew(p);
     break
   }
 }
}
export const wantsStock=(p,m)=>stockFits(m)&&!m.stock.staged&&!gateHold(m)&&m.stock[sourceOf(p,m)]>0&&
 (m.stock.want>0||m.stock.autoStage&&m.stock.local<=Math.ceil((roundStock(m)?perBar(m):batch)/4)&&needsBatch(m));
function stockJob(p){
 const s=p.shop,l=s.line;
 const send=job=>{l.haul={...job,picked:false,placed:false,time:0,side:l.side}};
 const issue=issueJob(p,limit,gateHold);
 if(issue)return send(issue);
 // A lot can have usable stock and an outstanding vendor order at the
 // same time. Reserve the ready pieces first, even for a short pallet.
 const stage=p.bays.filter(m=>wantsStock(p,m)&&limit(p,m,false)>0)
   .sort((a,b)=>Number(!!b.stock.want)-Number(!!a.stock.want)||a.stock.local*a.cycle-b.stock.local*b.cycle)[0];
 if(stage){
   const m=stage,a=m.stock,source=sourceOf(p,m),bar=roundStock(m);
   const automatic=bar?Math.min(neededBars(m),barSlots(m)):m.target-m.done-a.local;
   const qty=Math.min(a.want||automatic,a[source],limit(p,m,false),bar?Infinity:batch);
   if(qty>0){
     a.want=Math.max(0,a.want-qty);a.request=a.want>0;
     return send({id:m.id,source,qty})
   }
 }
 if(l.saw&&(staffed(s,'attendant')||coversPost(s,'saw'))&&!l.sawId&&!l.sawReady){
   // The third and later lots use remote racks. The flatbed is gone,
   // so only the lift's rating applies to this full-length transfer.
   const {forks,pallet}=s.shipping.limits;
   const next=sawOrders(p).slice(2).find(m=>m.stock.square&&!m.stock.remnant&&m.stock.cut<sawCapacity&&
     sawDemand(p,m).blanks&&drawing(m).lengthLb<=forks-pallet);
   if(next)return send({id:next.id,source:'feed',qty:1})
 }
 const putaway=returnJob(p,limit);
 if(putaway)return send(putaway);
 const vendor=p.bays.filter(m=>m.stock.ordered&&m.stock.due<=s.minutes&&limit(p,m,true)>0&&
   (!sawing(p,m)||!m.stock.square&&(!l.sawLoad||l.cutTime>=setupSeconds))).sort((a,b)=>a.stock.due-b.stock.due)[0];
 if(vendor)send({id:vendor.id,source:'inbound',qty:Math.min(vendor.stock.ordered,limit(p,vendor,true))})
}
export function runHaul(p,dt){
 const s=p.shop,l=s.line,h=l.haul;
 if(!h)return;
 const path=stockPath(p,h),m=p.bays.find(m=>m.id===h.id),a=m.stock,inbound=h.source==='inbound';
 h.time+=dt;
 if(h.time+1e-9>=path.pick&&!h.picked){
   if(h.source==='putaway'){
     a[h.origin]-=h.qty;
     a.returned=(a.returned||0)+h.qty
   }else if(h.source==='reclaim')removeStored(p,h);
   else if(!inbound&&h.source!=='feed')a[h.source]-=h.qty;
   if(h.source==='round')h.crew=assignCart(p,m);
   h.picked=true
 }
 if(h.time+1e-9>=path.drop&&!h.placed){
   if(inbound){
     if(sawing(p,m))a.flatPack=Math.min(flatCapacity,h.qty);
     a[vendorSource(m)]+=h.qty;a.ordered-=h.qty;a.received+=h.qty*unitSize(m);a.due=s.minutes+2
   }else if(h.source==='feed')l.sawReady=m.id;
   else if(h.source==='putaway')deposit(p,m,h.slot,h.qty);
   else{
     a.staged+=h.qty;s.delivery++;
     if(h.source==='reclaim')a.received+=h.qty
   }
   h.placed=true
 }
 if(h.time+1e-9>=path.duration)l.haul=null
}
export function serve(p,seconds,offSeconds=0){
 const l=p.shop.line;
 if(l.sawId&&l.saw&&l.attendant){
   const m=p.bays.find(m=>m.id===l.sawId);
   l.cutTime+=seconds;
   // advance() splits time at each completed blank, before dispatching
   // another lift. A partially consumed length stays on this work order.
   while(l.cutTime+1e-8>=sawCycle(l,m)){
     l.cutTime-=sawCycle(l,m);delete l.sawLoad;
     if(l.cutTime<1e-8)l.cutTime=0;
     m.stock.remnant--;m.stock.cut++;l.cutCount++;
     served(p.shop,'saw',p.shop.minutes+seconds/60);
     if(m.stock.cut>=sawCapacity||!m.stock.remnant||!sawDemand(p,m).blanks){
       if(m.stock.remnant)l.parkedSaw=m.id;
       l.sawId=0;l.cutTime=0;break
     }
   }
 }
 serveDock(p.shop,seconds,packingCount(p),p.bays,offSeconds,i=>sortTravel(p,i),(a,b)=>packerRoute(p,a,b).seconds);
}
// Existing callers count support staff separately from station operators.
export const operatorCount=(p,s=p.shop)=>shiftTotals(s===p.shop?p:{...p,shop:s}).count-s.support;
export const wages=(p,s=p.shop)=>shiftTotals(s===p.shop?p:{...p,shop:s}).pay;
export function shortages(p){
 const s=p.shop,l=s.line,ret=[],open=onShift(s);
 const left=p.bays.filter(m=>m.done<m.target);
 const returns=pendingReturns(p);
 if(returns.some(b=>b.full))ret.push(['warehouse','Blank reserve full · Reuse stock or widen the shop']);
 else if(open&&(returns.length||left.some(m=>m.stock.pull))&&!driveOK(s))ret.push(['warehouse','Warehouse waiting for forklift driver']);
 const tight=left.find(m=>tightBarRoute(p,m));
 if(tight)ret.push(['intake','Check 12 ft bar clearance at the saw',tight.id]);
 if(open&&s.personnel?.flex){
   if(!coversPost(s,'qc:0')&&(s.shipping.lots.some(v=>v.check)||left.some(m=>!m.outside)))ret.push(['personnel','Final QC needs an inspector']);
   for(const m of packLanes(p))if(!robotPacking(m)&&!coversPost(s,'pack:'+(m?.id??0)))
     ret.push(['personnel',(m?'Bay '+(p.bays.indexOf(m)+1):'Previous orders')+' needs a packer']);
   if(!coversPost(s,'pack:outside')&&(s.shipping.outsource.queue||left.some(m=>m.outside)))ret.push(['personnel','Outside processing needs a packer'])
 }else if(open&&!l.packer&&manualCount(p)){
   const lanes=packLanes(p);
   if(lanes.some((m,i)=>!robotPacking(m)&&(!m||m.done<m.target||stationLot(s.shipping,lanes,i)?.ready)))
     ret.push(['pack','Packing needs an operator'])
   if(s.shipping.outsource.queue||left.some(m=>m.outside))
     ret.push(['pack','Outside processing needs a packer'])
 }
 if(open&&!l.attendant&&(s.personnel?crewNeeded(p,'saw')&&!canCover(s,'saw'):left.some(m=>sawing(p,m))))
   ret.push([s.personnel?'personnel':'saw','Saw needs an operator','saw']);
 const c=s.shipping;
 if(open&&manualStaging(c)&&!c.sorter.assigned&&(l.queue||left.some(m=>!m.outside)||c.sorter.trip))
   ret.push([s.personnel?.flex?'personnel':'shipping','Lot staging needs a sorter']);
 if(sumLots(c,'hold'))ret.push(['shipping','Assembly release needed']);
 const pack=packingIssue(s,p.bays);
 if(pack)ret.push([pack.startsWith('Staging')?'shipping':pack.startsWith('Loaded')?'loads':'pack',pack]);
 if(!s.freight.rig){
   for(const k of ['scrap','customer']){
     if(!(k==='scrap'?dueScrap(p):dueOrders(c)))continue;
     const a=planLoad(s,k,fleet(p).retire);if(!a.any&&a.blocked)ret.push(['loads',a.blocked])
   }
   if(s.freight.jobs.some(a=>pounds(a.kg)+c.limits.bag>c.limits.forks))ret.push(['loads','Sealed sack exceeds lift rating'])
 }
 if(open&&!driveOK(s)&&!coversPost(s,'driver')&&(p.bays.length||s.freight.rig||s.freight.jobs.length||dueOrders(c)||dueScrap(p)||s.parked.length))ret.push([s.personnel?.flex?'personnel':'crew','Forklift needs a driver','driver']);
 if(!l.cartons&&!pack&&(l.queue||left.length))ret.push(['pack','Out of shipping cartons']);
 for(const m of p.bays)if(open&&m.done===m.target&&binInHand(m)&&!hasOperator(s,m)&&!canCover(s,m))
   ret.push([s.personnel?'personnel':'crew','Bay '+(1+p.bays.indexOf(m))+' needs an operator for the last bin']);
 for(const m of left){
  if(!stockFits(m)){ret.push(['stock','Bay '+(1+p.bays.indexOf(m))+' requires a new lot · '+drawing(m).stock]);continue}
  const covered=canCover(s,m);
  if(open&&!hasOperator(s,m)&&(!s.personnel||!covered&&crewNeeded(p,m.id)))ret.push([s.personnel?'personnel':'crew','Bay '+(1+p.bays.indexOf(m))+' needs an operator',m.id]);
  if((m.stock.ordered&&!limit(p,m,true))||(m.stock.want&&!limit(p,m,false)))ret.push(['loads','Material exceeds load limit']);
  if(open&&roundStock(m)&&m.stock.staged&&m.done+m.stock.local<m.target){
    if(!barRobot(m)&&!ownLoader(s,m)&&!s.support&&(s.personnel?.flex?!coversPost(s,'bar:'+m.id):!covered&&(!s.personnel||m.auto)))ret.push([s.personnel?'personnel':'crew','Bay '+(1+p.bays.indexOf(m))+' needs staff to load bars','bar:'+m.id]);
  }
  if(!roundStock(m)&&stored(p).some(r=>availableReturn(p,m,r))){
    ret.push(['warehouse','Bay '+(p.bays.indexOf(m)+1)+' has matching blanks in reserve',m.id]);continue
  }
  if(!m.stock.autoStage&&!m.stock.local&&!m.stock.staged&&!m.stock.want&&!m.stock.pull&&freeStock(p,m)>0&&
     !(l.haul?.id===m.id&&l.haul.source===sourceOf(p,m)&&!l.haul.placed))
    ret.push(['stock','Bay '+(1+p.bays.indexOf(m))+' · Stage '+(roundStock(m)?'bars':sawing(p,m)?'cut blanks':'blanks'),m.id]);
  if(sawing(p,m)){
    const {order}=sawDemand(p,m);
    if(order)ret.push(['intake','Bay '+(p.bays.indexOf(m)+1)+' needs '+order+' more flat bar length'+(order===1?'':'s'),m.id])
  }else if(!m.stock.local&&!m.stock.staged&&!m.stock.ordered&&l.haul?.id!==m.id&&!m.stock[sourceOf(p,m)])ret.push(['intake','Bay '+(p.bays.indexOf(m)+1)+' needs '+(roundStock(m)?'round bar':'purchased blanks'),m.id])
 }
 return ret
}
export function stateKey(p){
 const s=p.shop,l=s.line;
 const posts=s.personnel?.workers.map(w=>w.id+'/'+w.at+'/'+w.to).join('|');
 return [onShift(s),posts,s.warehouse?.length,l.haul?.source,s.shipping.visits,!!sumLots(s.shipping,'hold'),s.shipping.slots.filter(Boolean).length,l.sawId,l.haul?.id,!!l.cartons,!!l.queue&&(!staffed(s,'packer')||!l.cartons),!!s.shipping.outsource.queue,...p.bays.map(m=>[!!m.stock.local,!!m.stock.staged,!!m.stock.want,!!m.stock.ordered,m.done===m.target,!!m.stock[sourceOf(p,m)]].join('/'))].join(',')
}
