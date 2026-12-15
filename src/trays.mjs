import {accept} from './shipping.mjs';
import {noteSale} from './career.mjs';

import {trayLayout} from './tray-layout.mjs';
import {binInHand,pieceRoute,seatingSeconds,returnSeconds,pickupSlots} from './outfeed.mjs';
export {seatingSeconds};
export const emptyTray=(size=25)=>({size,count:0,held:0,last:0,lastHeld:0,settle:0,loads:[],picks:[],buffer:[],back:null});
export const trayGood=t=>t.count-t.held+t.loads.reduce((sum,a)=>sum+a.qty-a.bad,0)+
 t.picks.filter(a=>a.h===false).length+(t.buffer?.filter(a=>!a.h).length??0);

export function readTray(m,v){
 // Earlier saves already credited every cutoff. Never recreate that stock.
 const capacity=trayLayout(m).capacity;
 if(v===undefined)return emptyTray(capacity);
 const bad=()=>{throw Error('Invalid Swiss outfeed tray')};
 const num=(x,lo,hi)=>Number.isSafeInteger(x)&&x>=lo&&x<=hi?x:bad();
 if(!v||!Array.isArray(v.loads)||v.loads.length>m.done)bad();
 const t=emptyTray(num(v.size,1,capacity));
 if(v.rejects!=null)t.rejects=num(v.rejects,0,m.held);
 if(v.floorHolds!=null)t.floorHolds=num(v.floorHolds,0,m.held);
 t.count=num(v.count,0,Math.min(t.size-1,m.done));
 t.held=num(v.held,0,t.count);
 if(!Number.isFinite(v.settle)||v.settle<0||v.settle>seatingSeconds+returnSeconds+1e-6)bad();
 t.settle=v.settle;
 t.last=num(v.last,0,Math.min(25,m.done));
 t.lastHeld=num(v.lastHeld,0,t.last);
 let previous=0,flagged=t.held+(t.rejects||0)+(t.floorHolds||0);
 for(const a of v.loads){
   if(!a||!Number.isFinite(a.t)||a.t< -seatingSeconds-1e-6||a.t>600||typeof a.waiting!=='boolean'||a.t<0&&!a.waiting)bad();
   const bin=a.bin===true;
   const size=num(a.size,1,bin?25:trayLayout({...m,auto:true}).capacity),qty=num(a.qty,1,size),n=num(a.n,previous+qty,m.done-t.count);
   const held=num(a.bad,0,qty);
   flagged+=held;previous=n;
   const checked=num(a.checked??0,0,qty-1);
   t.loads.push({n,size,qty,...(bin?{bin}:{}),...(checked?{checked}:{}),...(a.routed?{routed:true}:{}),bad:held,h:qty===held,t:a.t,waiting:a.waiting})
 }
 if(v.back!=null){
   const {from,t:time}=v.back;
   if(!m.auto||!Number.isFinite(from)||from<0||from>7||!Number.isFinite(time)||time<0||time>5)bad();
   t.back={from,t:time}
 }
 if(v.picks!=null){
   if(!Array.isArray(v.picks)||v.picks.length>Math.min(pickupSlots,m.done))bad();
   let prev=0;
   for(const pick of v.picks){
     const n=num(pick?.n,prev+1,m.done),age=pick.t;
     if(typeof pick.h==='boolean'){
       if(!Number.isFinite(age)||age<0||age>600||prev&&age>0||n<=previous+t.count)bad();
       t.picks.push({n,t:age,h:pick.h});prev=n;
       if(pick.h)flagged++;
       continue
     }
     if(!m.auto||!Number.isFinite(age)||age<0||age>=seatingSeconds||prev&&age>0)bad();
     // The open tray's serial range can include gaps left by failed
     // floor checks. The tail awaiting inspection has not joined it.
     const earliest=Math.max(previous,m.done-t.count-(v.buffer?.length??0)-(t.floorHolds||0));
     if(n<=earliest&&!t.loads.some(a=>a.waiting&&n<=a.n&&n>a.n-a.qty))bad();
     t.picks.push({n,t:age});prev=n
   }
 }
 if(v.buffer!=null){
   // A floor sample and every later cutoff are a contiguous tail of
   // the order. No serial can also belong to a tray or the gripper.
   if(!Array.isArray(v.buffer)||v.buffer.length+t.picks.length>pickupSlots)bad();
   const prior=m.done-v.buffer.length;
   if(prior<previous+t.count||prior<(t.picks.at(-1)?.n||0))bad();
   let sample=false;
   for(const [j,a] of v.buffer.entries()){
     if(a?.n!==prior+j+1||typeof a.h!=='boolean'||a.sampled!=null&&(a.sampled!==true||sample))bad();
     t.buffer.push({n:a.n,h:a.h,...(a.sampled?{sampled:true}:{})});
     if(a.sampled)sample=true;
     if(a.h)flagged++
   }
 }
 // Before individual routing, waiting gripper picks were already
 // included in the open tray. Never create a second copy on upgrade.
 if(m.route.length&&t.size>1)t.picks=t.picks.filter(a=>a.h!=null);
 if(flagged>m.held||trayGood(t)>m.done-m.held||t.count&&m.done===m.target&&!t.picks.length&&!t.buffer.length)bad();
 return t
}

// Each serial is the last cutoff in a load. A failed part still occupies
// a pocket until the first inspection. Carton capacity is independent.
function depart(m,delay=0,size=m.tray.size,auto=m.auto,serial=m.done,exit=null){
 const t=m.tray;
 if(!t.count)return;
 t.last=t.count;t.lastHeld=t.held;
 t.loads.push({n:serial,qty:t.count,size,...(!auto&&size>1?{bin:true}:{}),bad:t.held,h:t.count===t.held,
   ...(exit==null?{waiting:true,t:-(delay+(size===1?0:seatingSeconds))}:{routed:true,waiting:false,t:exit})});
 t.count=t.held=0
}
function enqueue(m,n,rejected,delay){
 const t=m.tray;
 if(pieceRoute(m)){
   t.picks.push({n,t:-delay,h:!!rejected});
   return
 }
 if(t.size>1&&m.auto)t.picks.push({n,t:-delay});
 t.settle=t.size>1&&!m.auto?delay+seatingSeconds:0;
 t.count++;
 if(rejected)t.held++;
 if(t.count===t.size||n===m.target)depart(m,delay,t.size,m.auto,n);
 else if(!m.auto)t.settle+=returnSeconds
}
export function collectCutoff(m,rejected,delay,sampled=false){
 const t=m.tray;
 if(sampled||t.buffer?.length){
   (t.buffer??=[]).push({n:m.done,h:!!rejected,...(sampled?{sampled:true}:{})});
   return
 }
 enqueue(m,m.done,rejected,delay)
}

// The inspection table owns the sampled part until the check finishes.
// Subsequent serials stay at pickup so none can close the lot ahead of it.
export function releaseCutoffs(s,m,delay){
 const t=m.tray,b=t.buffer;
 if(!b?.length)return;
 const pending=s.qc.lanes.find(a=>a.id===m.id&&a.batch===m.batch)?.pending;
 const returned=b.find(a=>a.sampled&&a.n!==pending?.part);
 if(returned)delete returned.sampled;
 while(b.length&&!b[0].sampled&&!binInHand(m)){
   const a=b.shift();
   if(a.h&&m.outside&&!m.route.some(k=>k==='cmm'||k==='optical')){
     // The floor sample is the only check on this route. Keep a failure
     // at the bench, including when it closes a short end-of-lot tray.
     t.floorHolds=(t.floorHolds||0)+1;
     if(a.n===m.target&&!t.picks.some(v=>v.h!=null))
       depart(m,0,t.size,m.auto,a.n-1,pieceRoute(m)?0:null);
     continue
   }
   enqueue(m,a.n,a.h,returned?delay:0)
 }
}
// One pocket is committed only when the gripper has placed the part.
// A failed inline check goes to the side tray and consumes no good slot.
export function seatCutoff(lane,a){
 const {m}=lane,t=m.tray;
 t.picks.shift();
 if(a.h&&lane.first>=0)t.rejects=(t.rejects||0)+1;
 else{t.count++;if(a.h)t.held++}
 const last=m.done===m.target&&!t.picks.length&&!t.buffer?.length;
 if(t.count===t.size||last)depart(m,0,t.size,m.auto,a.n,lane.exit)
}
export function credit(s,m,count,size=1,inspected=0){
 if(count<=0)return;
 accept(s,m,count,size,inspected);
 if(!m.outside)noteSale(s,m,count)
}

// On sale or changeover, move the remaining work to its original lot
// before its machine and routing disappear from the layout.
export function clearTrays(s,m,route=m){
 delete m.cart;
 if(m.conveyor){
   const count=m.conveyor.pending;
   delete m.conveyor;
   credit(s,route,count)
 }
 if(!m.tray)return;
 const t=m.tray;
 m.tray=emptyTray(t.size);
 const row={...route,tray:m.tray};
 for(const a of t.loads)credit(s,{...row,auto:!a.bin},a.qty-a.bad,a.size);
 for(const a of t.picks)if(a.h===false)credit(s,row,1,t.size);
 for(const a of t.buffer??[])if(!a.h)credit(s,row,1,t.size);
 credit(s,row,t.count-t.held,t.size)
}

export function editTrays(before,next){
 for(const m of next.bays){
   const old=before.bays.find(v=>v.id===m.id);
   if(m.conveyor&&old&&['outside','assembly','inspection','unitLb'].some(k=>m[k]!==old[k]))clearTrays(next.shop,m,old);
   if(!m.tray)continue;
   if(!old?.tray||old.batch!==m.batch||old.job!==m.job||old.material!==m.material)continue;
   // The last serial on the outgoing tray must precede the loose work.
   const loose=m.tray.picks.filter(a=>a.h!=null).length+(m.tray.buffer?.length??0);
   const close=()=>depart(m,0,old.tray.size,old.auto,m.done-loose,old.route.length&&old.tray.size>1?0:null);
   if(old.auto!==m.auto){
     m.tray.picks=m.tray.picks.filter(a=>a.h!=null);m.tray.back=null;m.tray.settle=0;
     const capacity=trayLayout(m).capacity;
     m.tray.size=m.tray.size===trayLayout(old).capacity?capacity:Math.min(capacity,m.tray.size);
     if(m.tray.count>=m.tray.size)close()
   }
   // Preserve the original contract and destination on a route change.
   if(['outside','assembly','inspection','unitLb'].some(k=>m[k]!==old[k])){
     clearTrays(next.shop,m,old);
     if(old.tray.rejects)m.tray.rejects=old.tray.rejects;
     if(old.tray.floorHolds)m.tray.floorHolds=old.tray.floorHolds;
     continue
   }
   if(m.auto===old.auto&&m.tray.size!==old.tray.size||m.target===m.done&&!loose)close()
 }
}
