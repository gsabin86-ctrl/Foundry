import {prepareHands,readyToLoad,nearbyPickup} from './conveyor.mjs';
import {handCall} from './cell-pass.mjs';
import {freeCut,tendingBoundary} from './tending.mjs';
import {prepareCarts,cartDemand,cartBoundary,cartFull} from './carts.mjs';
import {tasksFor,reconcile,rest} from './task-catalog.mjs';
import {walkTime,preferCellBench} from './crew-path.mjs';
import {onShift,warming} from './shift.mjs';
import {binInHand,rackFull} from './outfeed.mjs';
import {roundStock,sawOrders,millDockBusy} from './drive.mjs';
import {sawDemand,sawCapacity} from './saw.mjs';
import {gateHold} from './handling.mjs';
import {low,dry,need,fill} from './fluids.mjs';
import {lengthYield,stockFits} from './workpieces.mjs';
import {packingDemand,packingBusy,packingBoundary} from './shipping.mjs';
import {sortTravel} from './pack-layout.mjs';
import {nextInspection,inspectionDemand,inspectionBusy,inspectionBoundary} from './inspection-tasks.mjs';
import {officeKeys,isOffice,deskIndex,issueOfficeWork} from './office.mjs';
import {officeCount} from './facility-layout.mjs';

const clock=new WeakMap();
const truck=s=>s.run||s.line.haul||s.freight.move||s.freight.rig;
const cell=(p,key)=>p.bays.find(m=>m.id===+String(key).split(':')[1]);
const cooling=key=>String(key).startsWith('coolant:');
const serviceSeconds=m=>m.oil?60:90;
export function taskDemand(p,key){
 const s=p.shop,l=s.line,h=l.haul;
 if(key==='driver')return !!truck(s);
 if(isOffice(key))return (s.personnel?.service?.[key]||0)>1e-7;
 if(String(key).startsWith('cart:'))return cartDemand(p,cell(p,key));
 if(key==='saw')return l.saw&&(!!l.sawId||sawOrders(p).some((m,i)=>m.stock.cut<sawCapacity&&
    (m.stock.remnant>0||m.stock.square>0&&(i<2||l.sawReady===m.id)&&h?.source!=='feed')&&sawDemand(p,m).blanks>0));
 if(typeof key==='number'){
   const m=p.bays.find(m=>m.id===key);
   if(!m)return false;
   if(m.auto)return !!handCall(m);
   if(binInHand(m)||handCall(m))return true;
   if(freeCut(m))return false;
   return !rackFull(m)&&!cartFull(s,m)&&!warming(s,m)&&m.done<m.target&&!gateHold(m)&&stockFits(m)&&!dry(m)&&
     !!(m.stock.local||!roundStock(m)&&m.stock.staged&&!millDockBusy(h,m))
 }
 if(key.startsWith('bar:')){
   const m=cell(p,key),a=m?.stock;
   if(!m||!stockFits(m)||gateHold(m))return false;
   if(h?.source==='round'&&h.id===m.id)return h.picked&&h.crew==='operator';
   return !!a.staged&&(!binInHand(m)||a.transfer>0)&&m.done+a.local<m.target&&
     Math.ceil(a.local/lengthYield(m))<Math.max(1,Math.floor(6/a.diameter))
 }
 if(cooling(key)){
   const m=cell(p,key);
   return !!m&&!m.tank.auto&&(low(m)||s.personnel.service[key]!=null)&&!need(s,m).error
 }
 if(key==='sort'||key.startsWith('pack:'))return packingDemand(p,key);
 return inspectionDemand(p,key)
}
function engaged(p,key){
 const s=p.shop;
 if(key==='driver')return truck(s)?.time>0;
 if(isOffice(key))return false;
 if(String(key).startsWith('cart:'))return cell(p,key).cart?.elapsed>0;
 if(key==='saw')return s.line.cutTime>1e-7;
 if(typeof key==='number'){
   const m=p.bays.find(m=>m.id===key);
   const call=handCall(m);
   if(binInHand(m)||call&&call.a.t>call.pass.start+1e-8)return true;
   // Do the pickup that's already within this cell before crossing
   // the shop. Otherwise a recurring saw call can take every cut.
   if(call&&!m.auto&&!roundStock(m))return true;
   // A mill operator who has just returned to the blank tray gets
   // the next load started before taking a new call.
   if(!roundStock(m)&&m.stock.transfer||readyToLoad(s,m))return true;
   return !m.auto&&m.seconds>1e-7&&!freeCut(m)
 }
 if(key.startsWith('bar:')){
   const m=cell(p,key);
   return !!m.stock.transfer||s.line.haul?.id===m.id&&s.line.haul.crew==='operator'
 }
 if(cooling(key))return s.personnel.service[key]>0;
 if(key==='sort'||key.startsWith('pack:'))return packingBusy(p,key);
 return inspectionBusy(p,key)
}
function coverage(p){
 const s=p.shop,here=new Set(s.personnel.workers.filter(w=>w.to==null&&!w.stop).map(w=>w.at));
 s.line.attendant=here.has('saw');
 for(const m of p.bays)m.stock.operator=here.has(m.id)
}

// A qualified coworker may take a staffed finish at any time. The
// machinist at the running mill must be able to make it back for unload.
function canLeaveMill(p,w,key){
 if(typeof w.at!=='number'||!String(key).startsWith('finish:'+w.at+':'))return true;
 const m=cell(p,key);
 if(roundStock(m)||!freeCut(m))return true;
 const go=walkTime(p,{at:m.id,to:key,stop:w.stop});
 const back=walkTime(p,{at:key,to:m.id});
 return go+inspectionBoundary(p,key)+back<=tendingBoundary(m)+1e-8
}

function send(p,w,key){
 const m=typeof key==='number'&&p.bays.find(m=>m.id===key);
 const call=m&&!m.auto&&!roundStock(m)&&handCall(m);
 if(call&&call.a.t<=call.pass.start+1e-8&&(w.stop||String(w.at).startsWith('finish:'+key+':'))){
   w.pick={id:key,x:call.pass.fromX};
   if(w.stop?.id===key&&w.stop.x===w.pick.x){
     // Already facing the correct part. Start with the actual pickup.
     call.a.t=call.pass.arrive;
     delete w.stop;delete w.pick;
     return
   }
 }
 if(w.at===key){
   if(!w.stop)return;
   w.at=null
 }
 if(String(key).startsWith('round:')&&preferCellBench(p,w,key))w.nextLocalRound=true;
 w.to=key;w.walk=0;w.travel=walkTime(p,w)
}

// Do not send the inspector across the building in the few seconds
// between a check and packing, or just before a cart arrives. A shared
// worker waits for a full idle minute before leaving the floor.
const idleWindow=60;
const sharedOffice=w=>!isOffice(w.at)&&w.tasks.some(isOffice)&&!w.tasks.every(isOffice);
const officeWait=w=>sharedOffice(w)?idleWindow-(w.officeIdle||0):0;

// Floor calls take priority. Paperwork can be interrupted at the desk
// and resumed by any qualified colleague. Keep working on a batch until
// it clears or another desk has waited a full hour for attention.
function staffOffices(p,open,held,occupied,calls){
 const r=p.shop.personnel;
 if(!officeKeys.some(k=>calls.has(k))||!open.some(w=>!held.has(w)&&w.tasks.some(isOffice)))return;
 const count=officeCount(p);
 if(!count)return;
 const desk=k=>deskIndex(k,count),reserved=new Set([...occupied].filter(isOffice).map(desk));
 const staff=open.filter(w=>!held.has(w)&&!w.stop&&officeWait(w)<1e-7);
 const priority=k=>(r.wait[k]||0)+(staff.some(w=>w.at===k)?3600:0);
 const requests=officeKeys.filter(k=>calls.has(k)).sort((a,b)=>priority(b)-priority(a));
 for(const key of requests){
   const index=desk(key);
   if(reserved.has(index))continue;
   const w=staff.filter(v=>!held.has(v)&&v.tasks.includes(key)).sort((a,b)=>
     Number(desk(b.at)===index)-Number(desk(a.at)===index)||a.tasks.length-b.tasks.length)[0];
   if(!w)continue;
   if(desk(w.at)===index)w.at=key;
   else send(p,w,key);
   reserved.add(index);occupied.add(key);held.add(w)
 }
 for(const w of staff)if(!held.has(w)&&reserved.has(desk(w.at)))Object.assign(w,rest())
}

// The same dispatch decisions drive both the work clock and the people.
// Reserve a whole trip, load, inspection or pick. At each safe handoff,
// give the longest waiting eligible station a turn.
export function assignTasks(p){
 const s=p.shop,r=s.personnel,jobs=reconcile(p),team=r.workers;
 prepareHands(p);prepareCarts(p);
 if(onShift(s))issueOfficeWork(p);
 const calls=new Set(jobs.filter(t=>taskDemand(p,t.key)).map(t=>t.key));
 const held=new Set(),occupied=new Set();
 for(const w of team){
   if(w.to!=null){
     const travel=walkTime(p,w);
     if(w.travel!==travel){w.walk*=travel/w.travel;w.travel=travel}
     held.add(w);occupied.add(w.to)
   }else if(w.at!=null&&calls.has(w.at)&&(w.arrived||engaged(p,w.at))){
     held.add(w);occupied.add(w.at)
   }
 }
 if(onShift(s)){
   const open=team.filter(w=>!held.has(w)),requests=[];
   for(const key of calls)if(!occupied.has(key)&&!isOffice(key)){
     const pool=open.filter(w=>w.tasks.includes(key)&&canLeaveMill(p,w,key)).sort((a,b)=>
       Number(b.at===key)-Number(a.at===key)||a.tasks.length-b.tasks.length);
     if(pool.length)requests.push({key,pool})
   }
   requests.sort((a,b)=>(r.wait[b.key]||0)-(r.wait[a.key]||0)||a.pool.length-b.pool.length);
   // Try a different qualified employee before leaving a request open.
   const selected=new Map();
   function place(req,seen){
     for(const w of req.pool){
       if(seen.has(w))continue;
       seen.add(w);
       const prev=selected.get(w);
       if(!prev||place(prev,seen)){selected.set(w,req);return true}
     }
     return false
   }
   for(const req of requests)place(req,new Set());
   for(const [w,{key}] of selected){
     held.add(w);occupied.add(key);
     if(w.at!==key)send(p,w,key)
   }
   // When no job needs them, return to a running cell they cover.
   // Watching is optional and never creates a staffing delay.
   const watching=p.bays.filter(m=>freeCut(m)&&!calls.has(m.id)&&!occupied.has(m.id)&&
     m.stock.local&&m.done<m.target&&!gateHold(m)&&!dry(m)&&!warming(s,m)&&stockFits(m)&&!rackFull(m));
   for(const w of open)if(!held.has(w)&&watching.some(m=>m.id===w.at)){
     held.add(w);occupied.add(w.at)
   }
   for(const m of watching)if(!occupied.has(m.id)){
     const w=open.find(w=>!held.has(w)&&w.tasks.includes(m.id));
     if(!w)continue;
     held.add(w);occupied.add(m.id);
     w.to=m.id;w.walk=0;w.travel=walkTime(p,w)
   }
   staffOffices(p,open,held,occupied,calls);
   for(const w of open)if(!held.has(w)&&occupied.has(w.at))Object.assign(w,rest())
   for(const w of team)if(w.stop&&w.to==null){
     const m=p.bays.find(m=>m.id===w.at);
     if(!m){delete w.stop;continue}
     const next=!calls.has(m.id)&&nearbyPickup(p,m,w);
     if(next?.x===w.stop.x)continue;
     if(next)w.pick={id:m.id,x:next.x};
     send(p,w,m.id)
   }
 }
 coverage(p);
 clock.set(r,calls)
}
export function taskBoundary(p,minutes){
 const s=p.shop,r=s.personnel;
 if(!onShift(s))return minutes;
 let seconds=Math.min(minutes*60,s.transport==='cart'?cartBoundary(p):Infinity,nextInspection(p),packingBoundary(p,i=>sortTravel(p,i)));
 if(r.officeNext>s.minutes+1e-8)seconds=Math.min(seconds,(r.officeNext-s.minutes)*60);
 for(const w of r.workers){
   if(w.to==null&&!clock.get(r)?.has(w.at)){
     const wait=officeWait(w);
     if(wait>1e-7)seconds=Math.min(seconds,wait)
   }
   if(w.to!=null)seconds=Math.min(seconds,w.travel-w.walk);
   else if(w.at!=null){
     if(cooling(w.at))seconds=Math.min(seconds,serviceSeconds(cell(p,w.at))-(r.service[w.at]||0));
     else if(isOffice(w.at)&&r.service[w.at])seconds=Math.min(seconds,r.service[w.at]);
     else if(/^(qc|round|finish):/.test(w.at))seconds=Math.min(seconds,inspectionBoundary(p,w.at))
   }
 }
 return seconds>1e-8?seconds/60:Math.min(minutes,1/600)
}
export function stepTasks(p,seconds){
 const s=p.shop,r=s.personnel,calls=clock.get(r)||new Set();
 if(!seconds)return;
 const working=new Set();
 for(const w of r.workers){
   const t=w.time,k=w.at;
   delete w.arrived;
   if(w.to!=null||calls.has(k))delete w.officeIdle;
   if(w.to!=null){
     // A local return is already being serviced by its operator.
     if(w.stop?.id===w.to)working.add(w.to);
     t.walk+=seconds;w.walk+=seconds;
     if(w.walk>=w.travel-1e-7){
       if(w.pick)w.stop=w.pick;else delete w.stop;
       delete w.pick;
       if(w.nextLocalRound)w.localRound=true;else delete w.localRound;
       delete w.nextLocalRound;
       Object.assign(w,{...rest(),at:w.to,arrived:true})
     }
   }else if(k!=null&&calls.has(k)){
     working.add(k);t.work+=seconds;t.by[k]=(t.by[k]||0)+seconds;
     if(cooling(k)){
       const m=cell(p,k);
       r.service[k]=(r.service[k]||0)+seconds;
       if(r.service[k]>=serviceSeconds(m)-1e-7){fill(s,m);delete r.service[k]}
     }else if(isOffice(k)){
       r.service[k]-=seconds;
       if(r.service[k]<1e-7)delete r.service[k]
     }
   }else{
     t.idle+=seconds;
     if(sharedOffice(w))w.officeIdle=Math.min(idleWindow,(w.officeIdle||0)+seconds)
   }
 }
 for(const {key} of tasksFor(p)){
   if(!calls.has(key)||working.has(key))r.wait[key]=0;
   else{
     r.wait[key]=(r.wait[key]||0)+seconds;
     r.delay[key]=(r.delay[key]||0)+seconds
   }
 }
 coverage(p)
}
