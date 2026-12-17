import {warehouseSlots} from './warehouse-layout.mjs';
import {roundStock} from './drive.mjs';
import {blankBatch,sawCapacity} from './saw.mjs';

// A location is dedicated to a single originating work order and lot.
// Quantities move on lift and deposit, never when a trip is requested.
export const rackLoad=sawCapacity;
export const stored=p=>p.shop.warehouse||[];
const sameLot=(a,b)=>a.id===b.id&&a.batch===b.batch;
export const fromLot=(p,m)=>stored(p).reduce((n,r)=>n+(sameLot(r,m)?r.qty:0),0);
export const storageTrip=h=>h?.source==='putaway'||h?.source==='reclaim';
export const atSlot=(p,slot)=>stored(p).find(r=>r.slot===slot);
export const fitsWarehouse=(p,width)=>Math.max(-1,...stored(p).map(q=>q.slot),p.shop.line.haul?.slot??-1)<warehouseSlots({width});

export function nextWidth(p){
 for(let w=p.width+1;w<=200;w++)if(warehouseSlots({width:w})>warehouseSlots(p))return w;
 return null
}
const grow=p=>{
 const width=p.grow&&(!p.shop.career||p.shop.career.mode==='creative')&&nextWidth(p);
 if(width)p.width=width;
 return !!width
};
function vacant(p,m){
 const list=stored(p),h=p.shop.line.haul;
 const same=list.find(r=>sameLot(r,m)&&r.qty<rackLoad);
 if(same)return same.slot;
 const used=new Set(list.map(q=>q.slot));
 if(h?.source==='putaway'&&!h.placed)used.add(h.slot);
 for(let i=0;i<warehouseSlots(p);i++)if(!used.has(i))return i;
 return -1
}
export function deposit(p,m,slot,qty){
 let r=atSlot(p,slot);
 if(!r){
   const {id,batch,kind,job,material}=m;
   r={slot,id,batch,kind,job,material,method:m.stock.method,qty:0};
   (p.shop.warehouse??=[]).push(r)
 }
 if(!sameLot(r,m)||r.qty+qty>rackLoad)throw Error('Warehouse position unavailable');
 r.qty+=qty
}
export function removeStored(p,h){
 const r=atSlot(p,h.slot);
 if(!r||r.qty<h.qty)throw Error('Missing warehouse pallet');
 r.qty-=h.qty;
 if(!r.qty)p.shop.warehouse.splice(p.shop.warehouse.indexOf(r),1)
}

// When a lot is explicitly replaced or its machine sold, the changeover
// includes clearing its remaining blanks. Keep full lengths and remnants
// segregated in the closed lot instead of counting them as completed blanks.
export function clearLot(p,m){
 if(roundStock(m))return;
 const a=m.stock;
 let count=a.local+a.staged+a.cut+a.bought;
 if(!count)return;
 // Quote on a private copy. A failed clearance must leave every unit
 // in the old lot, including when some positions would have been free.
 const original=p;
 p={...p,shop:{...p.shop,warehouse:structuredClone(stored(p))}};
 while(count){
   let slot=vacant(p,m);
   if(slot<0&&grow(p))slot=vacant(p,m);
   if(slot<0)throw Error('Warehouse full. Reuse stored blanks or move to a wider shop before closing this lot.');
   const n=Math.min(count,rackLoad-(atSlot(p,slot)?.qty||0));
   deposit(p,m,slot,n);
   count-=n
 }
 original.width=p.width;
 original.shop.warehouse=p.shop.warehouse;
 a.returned=(a.returned||0)+a.local+a.staged+a.cut+a.bought;
 a.local=a.staged=a.bought=a.cut=a.transfer=0
}
export function remaining(m){return Math.max(0,m.target-m.done)}
const incoming=(p,m)=>{
 const h=p.shop.line.haul;
 return h?.id===m.id&&!h.placed&&(h.source==='reclaim'||h.picked&&['bought','cut'].includes(h.source))?h.qty:0
};
export function uncovered(p,m){
 const a=m.stock;
 return Math.max(0,remaining(m)-a.local-a.staged-a.cut-a.bought-incoming(p,m)-(a.pull?.qty||0)-
   (a.method==='saw'?0:a.ordered))
}
export function excess(p,m){
 if(roundStock(m))return null;
 const a=m.stock,need=remaining(m),key=a.method==='saw'?'cut':'bought';
 const dock=Math.max(0,a.staged-Math.max(0,need-a.local));
 if(dock&&!a.transfer)return {origin:'staged',qty:dock};
 const surplus=Math.min(a[key]-a.want,a.local+a.staged+a[key]+incoming(p,m)-need);
 return surplus>0?{origin:key,qty:Math.min(surplus,a[key])}:null
}
export function pendingReturns(p){
 const h=p.shop.line.haul;
 return p.bays.flatMap(m=>{
   const extra=excess(p,m);
   if(!extra)return [];
   const n=h?.source==='putaway'&&h.id===m.id&&!h.picked&&extra.origin===h.origin?h.qty:0;
   if(extra.qty<=n)return [];
   return [{m,qty:extra.qty-n,full:vacant(p,m)<0,origin:extra.origin}]
 })
}
export function compatible(m,r){
 return !!r&&m.kind===r.kind&&m.material===r.material&&m.job===r.job&&
   (!m.stock.received&&!m.stock.ordered||(m.stock.method==='machined')===(r.method==='machined'))
}
export function availableReturn(p,m,r){
 if(!compatible(m,r)||m.stock.pull||p.bays.some(b=>b.stock.pull?.slot===r.slot))return 0;
 const h=p.shop.line.haul;
 if(h?.slot===r.slot&&!h.placed)return 0;
 return Math.min(r.qty,uncovered(p,m))
}
export function requestReturn(p,m,slot,qty){
 const r=atSlot(p,slot);
 if(!Number.isSafeInteger(qty)||qty<1||qty>availableReturn(p,m,r))throw Error('Check the drawing, alloy, blank form and unfilled quantity.');
 if(!m.stock.received&&!m.stock.ordered)m.stock.method=r.method==='machined'?'machined':'buy';
 m.stock.pull={slot,qty}
}
export function returnJob(p,limit){
 for(const m of p.bays){
   const extra=excess(p,m);
   if(!extra||limit(p,m,false)<1)continue;
   let slot=vacant(p,m);
   if(slot<0&&grow(p))slot=vacant(p,m);
   if(slot<0)continue;
   const qty=Math.min(extra.qty,rackLoad-(atSlot(p,slot)?.qty||0),limit(p,m,false),blankBatch);
   if(qty>0)return {id:m.id,source:'putaway',slot,origin:extra.origin,split:!!atSlot(p,slot),qty}
 }
}
export function issueJob(p,limit,blocked){
 for(const m of p.bays){
   const a=m.stock,r=a.pull;
   if(!r||a.staged||blocked(m))continue;
   const qty=Math.min(r.qty,limit(p,m,false),blankBatch);
   if(qty<1)continue;
   r.qty-=qty;
   if(!r.qty)delete a.pull;
   return {id:m.id,source:'reclaim',slot:r.slot,split:atSlot(p,r.slot).qty>qty,qty}
 }
}
export function readWarehouse(raw,p,n){
 const rows=raw.shop?.warehouse??[],slots=warehouseSlots(p);
 if(!Array.isArray(rows)||rows.length>slots)throw Error('Warehouse exceeds floor space');
 const used=new Set();
 p.shop.warehouse=rows.map(v=>{
   const {kind,method}=v;
   if(!['mill','five','jet'].includes(kind)||kind==='jet'&&method!=='buy'||!['saw','buy','machined'].includes(method)||used.has(v.slot))throw Error('Invalid warehouse lot');
   used.add(v.slot);
   return {id:n(v.id,1,1e8,true),batch:n(v.batch,1,1e9,true),kind,method,material:n(v.material,0,3,true),job:n(v.job,0,2,true),
    slot:n(v.slot,0,slots-1,true),qty:n(v.qty,1,rackLoad,true)}
 });
 // Before this rack existed, finished blanks stayed in closed lots.
 // Move only what fits on initial import. Never resize an existing shop.
 if(raw.shop?.warehouse===undefined){
   for(const q of p.shop.archive){
     if(roundStock(q))continue;
     const m={...q,stock:q};
     for(const key of ['cut','bought','staged','local']){
       while(q[key]>0&&q.received>q.used){
         const slot=vacant(p,m);
         if(slot<0)break;
         const qty=Math.min(q[key],q.received-q.used,rackLoad-(atSlot(p,slot)?.qty||0));
         deposit(p,m,slot,qty);
         q[key]-=qty;q.received-=qty
       }
     }
   }
   p.shop.archive=p.shop.archive.filter(q=>q.received>q.used)
 }
 const h=p.shop.line.haul;
 const reserved=new Set();
 for(const [i,m] of p.bays.entries()){
   const q=raw.bays[i].stock;
   if(q?.returned)m.stock.returned=n(q.returned,0,1e12,true);
   if(!q?.pull)continue;
   const slot=n(q.pull.slot,0,slots-1,true),r=atSlot(p,slot);
   if(!compatible(m,r)||reserved.has(slot))throw Error('Invalid warehouse reservation');
   const held=h?.source==='reclaim'&&!h.picked&&h.slot===slot?h.qty:0;
   m.stock.pull={slot,qty:n(q.pull.qty,1,r.qty-held,true)};
   reserved.add(slot)
 }
 if(!storageTrip(h))return;
 const m=p.bays.find(b=>b.id===h.id),r=atSlot(p,h.slot);
 if(!m||roundStock(m)||h.qty>blankBatch)throw Error('Invalid warehouse trip');
 n(h.slot,0,slots-1,true);
 if(h.source==='putaway'){
   if(!['cut','bought','staged'].includes(h.origin)||!h.picked&&m.stock[h.origin]<h.qty||
      r&&!sameLot(m,r)||!h.placed&&(r?.qty||0)+h.qty>rackLoad)throw Error('Invalid blank return')
 }else if(!h.picked&&(!compatible(m,r)||r.qty<h.qty))throw Error('Invalid warehouse pickup')
}
