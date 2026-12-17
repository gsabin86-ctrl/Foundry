import {officeCount,officeKeys} from './facility-layout.mjs';
import {onShift} from './presence.mjs';

export {officeKeys};
const labels=['Production planning','Purchasing','Shipping & accounts'];
export const offices=officeKeys.map((key,i)=>({key,label:labels[i]}));
export const isOffice=key=>officeKeys.includes(key);

// In a compact building several duties share the last available desk.
// The same seat is reserved while a worker is walking to the office.
export const deskIndex=(key,count)=>Math.min(officeKeys.indexOf(key),count-1);
export function officeAt(p,index,count=officeCount(p)){
 const s=p.shop;
 if(!s.personnel?.flex||!onShift(s)||index<0||index>=count)return null;
 return s.personnel.workers.find(w=>w.to==null&&deskIndex(w.at,count)===index&&w.tasks.includes(w.at))??null
}

// Estimated minutes of paperwork per staffed hour. Longer routings need
// more planning, open purchase orders need follow-up, and staged lots
// still need shipping documents even if the machine finished its order.
function workload(p){
 let plan=0,buy=0,accounts=p.shop.shipping.lots.length;
 for(const m of p.bays){
   if(m.stock.ordered)buy+=2;
   if(m.done>=m.target)continue;
   plan+=2+.5*m.route.length;
   buy+=1.5;
   accounts+=m.outside?3:2
 }
 return [plan,buy,accounts]
}

// Issue a batch once per staffed hour. Unfinished work carries over
// independently of the production queue, including across save/load.
export function issueOfficeWork(p){
 const s=p.shop,r=s.personnel;
 if(!p.bays.length&&!s.shipping.lots.length||s.minutes+1e-8<r.officeNext)return;
 const hour=Math.floor((s.minutes+1e-8)/60);
 r.officeNext=(hour+1)*60;
 const remaining=r.officeNext-s.minutes,minutes=workload(p);
 officeKeys.forEach((k,i)=>{
   if(minutes[i])r.service[k]=(r.service[k]||0)+minutes[i]*remaining
 })
}

export function officeReport(p){
 const r=p.shop.personnel,desks=officeCount(p),minutes=workload(p);
 const rows=offices.map(({key,label},i)=>({key,label,desk:deskIndex(key,desks),demand:minutes[i],
   pending:(r?.service?.[key]||0)/60,staff:r?.workers.filter(w=>w.tasks?.includes(key))||[]}));
 const demand=rows.reduce((sum,v)=>sum+v.demand,0),pending=rows.reduce((sum,v)=>sum+v.pending,0);
 // Best-case minutes with these assignments. Check every subset of the
 // three roles: shared staff and shared desks each contribute at most
 // one hour, even if all three responsibilities are checked.
 let capacity=demand;
 for(let mask=0;mask<1<<rows.length;mask++){
   const people=new Set(),available=Array(desks).fill(0);
   rows.forEach(({staff,demand,desk},i)=>{
     if(mask&(1<<i))staff.forEach(w=>people.add(w.id));
     else if(desk>=0)available[desk]=Math.min(60,available[desk]+demand)
   });
   capacity=Math.min(capacity,people.size*60+available.reduce((n,v)=>n+v,0))
 }
 return {desks,rows,demand,pending,overload:demand-capacity}
}
