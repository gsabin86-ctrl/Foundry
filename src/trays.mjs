import {accept} from './shipping.mjs';
import {noteSale} from './career.mjs';

import {trayLayout} from './tray-layout.mjs';
import {seatingSeconds,returnSeconds,pickupSlots} from './outfeed.mjs';
export {seatingSeconds};
export const emptyTray=(size=25)=>({size,count:0,held:0,last:0,lastHeld:0,settle:0,loads:[],picks:[],back:null});
export const trayGood=t=>t.count-t.held+t.loads.reduce((sum,a)=>sum+a.qty-a.bad,0);

export function readTray(m,v){
 // Earlier saves already credited every cutoff. Never recreate that stock.
 const capacity=trayLayout(m).capacity;
 if(v===undefined)return emptyTray(capacity);
 const bad=()=>{throw Error('Invalid Swiss outfeed tray')};
 const num=(x,lo,hi)=>Number.isSafeInteger(x)&&x>=lo&&x<=hi?x:bad();
 if(!v||!Array.isArray(v.loads)||v.loads.length>m.done)bad();
 const t=emptyTray(num(v.size,1,capacity));
 t.count=num(v.count,0,Math.min(t.size-1,m.done));
 t.held=num(v.held,0,t.count);
 if(!Number.isFinite(v.settle)||v.settle<0||v.settle>seatingSeconds+returnSeconds+1e-6)bad();
 t.settle=v.settle;
 t.last=num(v.last,0,Math.min(25,m.done));
 t.lastHeld=num(v.lastHeld,0,t.last);
 let previous=0,flagged=t.held;
 for(const a of v.loads){
   if(!a||!Number.isFinite(a.t)||a.t< -seatingSeconds-1e-6||a.t>600||typeof a.waiting!=='boolean'||a.t<0&&!a.waiting)bad();
   const bin=a.bin===true;
   const size=num(a.size,1,bin?25:trayLayout({...m,auto:true}).capacity),qty=num(a.qty,1,size),n=num(a.n,previous+qty,m.done-t.count);
   const held=num(a.bad,0,qty);
   flagged+=held;previous=n;
   const checked=num(a.checked??0,0,qty-1);
   t.loads.push({n,size,qty,...(bin?{bin}:{}),...(checked?{checked}:{}),bad:held,h:qty===held,t:a.t,waiting:a.waiting})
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
     if(!m.auto||!Number.isFinite(age)||age<0||age>=seatingSeconds||prev&&age>0)bad();
     if(n<=m.done-t.count&&!t.loads.some(a=>a.waiting&&n<=a.n&&n>a.n-a.qty))bad();
     t.picks.push({n,t:age});prev=n
   }
 }
 if(flagged>m.held||trayGood(t)>m.done-m.held||t.count&&m.done===m.target)bad();
 return t
}

// Each serial is the last cutoff in a load. A failed part still occupies
// a pocket until the first inspection. Carton capacity is independent.
function depart(m,delay=0,size=m.tray.size,auto=m.auto){
 const t=m.tray;
 if(!t.count)return;
 t.last=t.count;t.lastHeld=t.held;
 t.loads.push({n:m.done,qty:t.count,size,...(!auto&&size>1?{bin:true}:{}),bad:t.held,h:t.count===t.held,
   waiting:true,t:-(delay+(size===1?0:seatingSeconds))});
 t.count=t.held=0
}
export function collectCutoff(m,rejected,delay){
 const t=m.tray;
 if(t.size>1&&m.auto)t.picks.push({n:m.done,t:-delay});
 t.settle=t.size>1&&!m.auto?delay+seatingSeconds:0;
 t.count++;
 if(rejected)t.held++;
 if(t.count===t.size||m.done===m.target)depart(m,delay);
 else if(!m.auto)t.settle+=returnSeconds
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
 credit(s,row,t.count-t.held,t.size)
}

export function editTrays(before,next){
 for(const m of next.bays){
   const old=before.bays.find(v=>v.id===m.id);
   if(m.conveyor&&old&&['outside','assembly','inspection','unitLb'].some(k=>m[k]!==old[k]))clearTrays(next.shop,m,old);
   if(!m.tray)continue;
   if(!old?.tray||old.batch!==m.batch||old.job!==m.job||old.material!==m.material)continue;
   if(old.auto!==m.auto){
     m.tray.picks=[];m.tray.back=null;m.tray.settle=0;
     const capacity=trayLayout(m).capacity;
     m.tray.size=m.tray.size===trayLayout(old).capacity?capacity:Math.min(capacity,m.tray.size);
     if(m.tray.count>=m.tray.size)depart(m,0,old.tray.size,old.auto)
   }
   // Preserve the original contract and destination on a route change.
   if(['outside','assembly','inspection','unitLb'].some(k=>m[k]!==old[k])){
     clearTrays(next.shop,m,old);
     continue
   }
   if(m.auto===old.auto&&m.tray.size!==old.tray.size||m.target===m.done)depart(m,0,old.tray.size,old.auto)
 }
}
