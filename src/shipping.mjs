import {trayLayout} from './tray-layout.mjs';
import {cartonDefaults,cartonCapacity,cartonSeat} from './carton-fit.mjs';
import {sortRoute} from './sort-motion.mjs';
export {padZ} from './sort-motion.mjs';
export {cartonDefaults,cartonCapacity};
import {drawing} from './workpieces.mjs';
import {climateReady} from './climate.mjs';
import {workerFor} from './presence.mjs';
// Dispatch weights are scenario settings in pounds. Chip inventory stays in kg.
export const limits=()=>({tractor:19300,trailer:13000,gross:78000,deck:40000,bag:140,bin:870,pallet:55,carton:1,forks:5500,fill:4000});
export const kg=lb=>Math.round(lb*.45359237*1000)/1000;
export const pounds=v=>Math.round(v/.45359237*100)/100;
export const sackSize=s=>kg(s.shipping.limits.fill);
export const available=l=>Math.min(l.deck,l.gross-l.tractor-l.trailer);
export const parts=m=>drawing(m).weight;
export const laneDefaults=()=>({packMode:'follow',packSize:'shop',inspection:'direct',assembly:false,unitLb:0});
// Keep "direct" as the save key for the basic bench route. New customer
// pieces always need a final release, including those from older layouts.
export const laneTypes={direct:'Hand gauges · 25 s',optical:'Comparator · 20 s',cmm:'Ruby CMM · 75 s'};
export const checkSeconds={direct:25,optical:20,cmm:75};
export function stagingPads(p){
 const c=p.shop.shipping;
 const occupiedThrough=c.lots.reduce((n,v)=>Math.max(n,(v.pad??-1)+1),c.slots.findLastIndex(Boolean)+1);
 let lanes=0;
 for(const m of p.bays)if(!m.outside)lanes++;
 return Math.min(6,Math.max(1,2*lanes,occupiedThrough,(c.sorter?.trip?.pad??-1)+1))
}
export const cellName=i=>'S'+String(i+1).padStart(2,'0');
export const lotName=v=>(v.id?'WO-'+(6000+v.id):'Prior')+' · L'+String(v.batch).padStart(3,'0');
export const palletMax=12;
export const boxCount=a=>a?.boxes?.length??a?.count??0;
export const stagedBoxes=c=>c.slots.reduce((n,a)=>n+boxCount(a),0);
export function envelope(m){
 const {round,geometry:g}=drawing(m);
 return round?[g.lengthMM,g.diameterMM,g.diameterMM]:g.finished?.slice()??[g.width,g.height,g.thickness]
}
export const perCarton=(c,m)=>cartonCapacity(cartonFor(c,m),envelope(m),m.unitLb||parts(m));
// A legacy queue can outlive its machine. Preserve one-piece packing if
// there is no drawing to recover. Existing sealed boxes never change.
export const lotCapacity=(c,v,m)=>v.dims?cartonCapacity(v.open||cartonFor(c,m),v.dims,v.unitLb):1;
export const splitCartons=(n,capacity)=>Array.from({length:Math.ceil(n/capacity)},(_,i)=>Math.min(capacity,n-i*capacity));
export const newShipping=()=>({
 limits:limits(),carton:cartonDefaults(),slots:Array(6).fill(null),lots:[],trigger:4,auto:true,request:false,
 sorter:{manual:false,assigned:true,wage:23,trip:null},
 outsource:{lots:[],queue:0,boxes:0,last:null},
 lastCell:-1,time:0,visits:0,sent:0,last:null,turn:0,busy:0,clock:0,inspected:0,released:0
});
export const staged=c=>c.slots.reduce((sum,a)=>sum+(a?.count||0),0);
export const occupied=c=>c.slots.filter(Boolean).length;
export const sumLots=(c,key)=>c.lots.reduce((n,v)=>n+v[key],0);
const packState=()=>({open:null,filled:0,pick:0,close:0,pad:-1});
const design=m=>m?{kind:m.kind,job:m.job,material:m.material}:null;
const finished=m=>m.done>=m.target&&!m.tray?.loads.length&&!m.tray?.count&&!m.tray?.picks.length&&!m.tray?.buffer?.length&&!m.conveyor?.pending;
function passGate(c,v,count){
 v.check-=count;v[v.assembly?'hold':'ready']+=count;c.inspected+=count
}
export function accept(s,m,count,size=1,inspected=0){
 if(!count)return;
 const c=s.shipping,unitLb=m.unitLb||parts(m),lots=m.outside?c.outsource.lots:c.lots;
 let v=lots.find(a=>a.id===m.id&&a.batch===m.batch&&a.unitLb===unitLb&&
   (m.outside||a.inspection===m.inspection&&a.assembly===m.assembly));
 if(!v){
   const route=m.outside?{packSize:m.packSize}:{inspection:m.inspection,assembly:m.assembly,check:0,hold:0};
   v={...packState(),...route,part:design(m),id:m.id,batch:m.batch,unitLb,dims:envelope(m),seal:0,ready:0};
   lots.push(v)
 }
 // Track removable cassettes separately from carton capacity. A tray can
 // feed several cartons or share a carton with the next tray of this lot.
 if(size>1||v.cassettes){
   if(!v.cassettes){
     const loose=v.ready-v.filled+(v.check||0)+(v.hold||0);
     v.cassettes=loose?[[1,loose]]:[]
   }
   v.cassettes.push(size>1&&m.auto===false?[size,count,true]:[size,count])
 }
 v.closed=finished(m);
 if(m.outside){
   // Historical vendor counts include everything routed here. Only the
   // difference between that count and this queue has left the door.
   v.ready+=count;c.outsource.queue+=count;s.vendor+=count
 }else{
   s.line.queue+=count;v.check+=count;
   // A tray can arrive with some or all checks already completed
   // at the physical final QC gate. Only queue outstanding checks.
   if(inspected)passGate(c,v,inspected)
 }
}
export function release(c,id,batch){
 for(const v of c.lots)if(v.id===id&&v.batch===batch){c.released+=v.hold;v.ready+=v.hold;v.hold=0}
}
// Each customer lane owns a cart dock and one packing position. If its machine
// goes away the first remaining position clears its lots, one carton at a time.
export const packingCount=p=>p.bays.reduce((n,m)=>n+Number(!m.outside),0)||Number(!!p.shop?.line?.queue);
export const outsourceActive=p=>!!p.shop?.shipping?.outsource?.queue||p.bays.some(m=>m.outside);
export const robotPacking=m=>!!m&&!m.outside&&(m.packMode==='robot'||m.packMode!=='person'&&m.auto);
export const packRobotPrice=24000,packRobotAmps=5;
export const manualCount=p=>packingCount(p)-p.bays.filter(robotPacking).length+Number(outsourceActive(p));
export const packerCount=p=>p.shop.line.sharedPacker?Math.min(1,manualCount(p)):manualCount(p);
export const packSizes={compact:[180,130,90],large:[540,370,430]};
export function cartonFor(c,m){
 const size=packSizes[m?.packSize],a=c.carton;
 return size?{...a,length:size[0],width:size[1],height:size[2]}:a
}
export const packSeconds=(l,robot)=>Math.min(robot?2.8:4,l.packSec*.75);
export const sealSeconds=(l,robot)=>l.packSec-packSeconds(l,robot);
export const sendAt=.38;
// Leave the installed equipment in service until its last transfer ends.
// A requested change can never send a second handler after a moving box.
export const manualStaging=c=>!!c.sorter.trip||c.sorter.manual&&!c.lots.some(v=>v.close>sendAt);
export const sorterStaffed=c=>manualStaging(c)&&c.sorter.assigned;
export const packLanes=p=>{
 const lanes=p.bays.filter(m=>!m.outside);
 if(!lanes.length&&p.shop.line.queue)lanes.push(null);
 return lanes
};
// The lot follows a machine when bays are reordered. Keep the packer's
// seat and destination tied to that same identity, not the lane index.
export const packPost=(m,i)=>i<0?'pack:outside':'pack:'+(m?.id??0);
function manualDesks(p,lanes=packLanes(p)){
 const desks=[];
 lanes.forEach((m,i)=>{if(!robotPacking(m))desks.push({key:packPost(m,i),i})});
 if(outsourceActive(p))desks.push({key:packPost(null,-1),i:-1});
 return desks
}
export const manualPosts=p=>manualDesks(p).map(d=>d.key);
function placement(p,desks){
 const w=p.shop.shipping.packer;
 const at=desks.find(d=>d.key===w?.at)||desks[0];
 const to=w?.at===at?.key&&desks.find(d=>d.key===w?.to);
 return {at,to}
}
export function packerPost(p){
 const {at,to}=placement(p,manualDesks(p));
 return (to||at)?.key
}
export function seatedPacker(p){
 const {at,to}=placement(p,manualDesks(p));
 return to?null:at?.key
}
export function packerWalk(p){
 const {at,to}=placement(p,manualDesks(p));
 if(!to)return;
 return {from:at.i,to:to.i,progress:p.shop.shipping.packer.progress}
}
const closing=(v,cap)=>v.filled>0&&(v.close||v.filled===cap||v.seal&&v.filled>=v.seal||
  v.closed&&!v.check&&!v.hold&&v.ready===v.filled);
function pending(c,v,m){
 return v.ready&&(v.ready>(v.filled||0)||closing(v,lotCapacity(c,v,m)))
}
function lotsAt(c,lanes,i){
 return c.lots.filter(v=>v.id===lanes[i]?.id||!i&&!lanes.some(m=>m?.id===v.id))
}
function current(c,lots,m){
 // Finish a transfer in progress before starting a different lot.
 const t=c.sorter.trip;
 if(t&&t.time<sortRoute(t).place){
   const moving=lots.find(v=>v.pad===t.pad);
   if(moving)return moving
 }
 return lots.find(v=>v.pad>=0)||lots.find(v=>v.pick||v.close)||lots.find(v=>pending(c,v,m))||lots.find(v=>v.ready)||lots[0]
}
export const stationLot=(c,lanes,i)=>current(c,lotsAt(c,lanes,i),lanes[i]);
// One person at the outside door. Keep each unfinished carton with its
// own lot cart and finish available picks before pulling another cart.
export function outsourceLot(c){
 const lots=c.outsource.lots;
 return lots.find(v=>v.pick||v.close)||
   lots.find(v=>v.open&&pending(c,v,v))||
   lots.find(v=>v.ready&&!v.open&&lotCapacity(c,v,v))||
   lots.find(v=>v.ready)
}

// Finish the available picks for one carton before switching jobs.
// Waiting on more parts or a free staging pad never holds the worker.
function benchTask(s,v,m,robot=false){
 if(!v?.ready||v.close>=sendAt||!v.open&&!s.line.cartons)return;
 const cap=lotCapacity(s.shipping,v,m);
 if(!cap)return;
 const seal=(sendAt-v.close)*sealSeconds(s.line,robot);
 if(closing(v,cap))return {seconds:seal,busy:true};
 const filled=Math.min(cap,v.ready,v.seal||Infinity);
 if(filled<=v.filled)return;
 const picks=(filled-v.filled-v.pick)*packSeconds(s.line,robot);
 // A robot needs a dispatch event only when it releases a carton
 // to a manual sorting belt.
 if(robot)return closing({...v,filled},cap)?{seconds:picks+seal}:undefined;
 return {seconds:picks,busy:v.pick>0||v.filled>0}
}
function packingTask(p,key){
 const s=p.shop,c=s.shipping;
 if(key==='sort'){
   const trip=c.sorter.trip;
   if(trip&&trip.time>=trip.belt)return {busy:trip.time>trip.belt};
   return
 }
 if(key==='pack:outside'){
   const v=outsourceLot(c);
   return benchTask(s,v,v)
 }
 if(!String(key).startsWith('pack:'))return;
 const lanes=packLanes(p),i=lanes.findIndex((m,i)=>packPost(m,i)===key);
 if(i>=0&&!robotPacking(lanes[i]))return benchTask(s,stationLot(c,lanes,i),lanes[i])
}
export const packingDemand=(p,key)=>!!packingTask(p,key);
export const packingBusy=(p,key)=>!!packingTask(p,key)?.busy;

// Return seconds until dispatch can change. Splitting long advances at
// these events keeps a part, a trip and a worker on the same clock.
export function packingBoundary(p,travel=()=>8){
 const s=p.shop,c=s.shipping,l=s.line,trip=c.sorter.trip;
 if(!l.queue&&!c.outsource.queue&&!trip)return Infinity;
 let next=Infinity;
 function event(t){if(t>1e-7)next=Math.min(next,t)}
 if(trip){
   if(trip.time<trip.belt)event(trip.belt-trip.time);
   else if(workerFor(p,'sort')){
     const {place,end}=sortRoute(trip);
     event(place-trip.time);event(end-trip.time)
   }
 }
 function bench(v,m,i){
   if(!v?.ready)return;
   const robot=i>=0&&robotPacking(m),seal=sealSeconds(l,robot);
   if(v.close>=sendAt){
     if(i>=0&&v.pad<0&&destination(s,v)<0)return;
     if(i<0||!manualStaging(c))event((1-v.close)*seal);
     else if(!trip)event(travel(i));
     return
   }
   if(robot?c.sorter.manual:workerFor(p,packPost(m,i)))event(benchTask(s,v,m,robot)?.seconds)
 }
 const lanes=packLanes(p);
 lanes.forEach((m,i)=>bench(stationLot(c,lanes,i),m,i));
 const outside=outsourceLot(c);
 bench(outside,outside,-1);
 return next
}
function assignOutside(o,bays){
 for(const v of o.lots){
   const m=bays.find(m=>m.id===v.id&&m.batch===v.batch&&m.outside&&(m.unitLb||parts(m))===v.unitLb);
   // An orphaned cart can use the editable shop carton if the old
   // station size was too small. Existing boxes retain their own fit.
   v.closed=!m||finished(m);
   v.packSize=m?.packSize??'shop'
 }
}
// A new pallet has to meet the same weight limits as a partially filled one.
function overweight(l,v){
 return v.filled*v.unitLb+l.pallet+l.carton>Math.min(l.forks,available(l))+1e-8
}
function destination(s,v){
 const c=s.shipping,l=c.limits,lock=s.freight.rig?.pallets||[];
 if(overweight(l,v))return -1;
 const max=Math.min(l.forks,available(l));
 const clear=i=>i<(c.pads??6)&&!lock.some(t=>t.index===i)&&!c.lots.some(w=>w!==v&&w.pad===i);
 const fits=(a,i)=>a&&a.id===v.id&&a.batch===v.batch&&a.unitLb===v.unitLb&&
   boxCount(a)<palletMax&&grossPallet(a,l)+v.filled*v.unitLb+l.carton<=max&&clear(i);
 const pad=c.slots.findIndex(fits);
 return pad>=0?pad:c.slots.findIndex((a,i)=>!a&&clear(i))
}
export function packingIssue(s,bays=[]){
 const c=s.shipping;
 for(const v of c.lots)if(v.ready){
   const cap=lotCapacity(c,v,bays.find(m=>m.id===v.id&&!m.outside)||bays.find(m=>!m.outside));
   if(!cap)return 'Part exceeds carton limits';
   if(!v.open&&!s.line.cartons)return 'Out of shipping cartons';
   if(closing(v,cap)&&v.pad<0){
     if(overweight(c.limits,v))return 'Loaded carton and pallet exceed lift or truck capacity';
     if(destination(s,v)<0)return 'Staging full · waiting for pickup'
   }
 }
 for(const v of c.outsource.lots)if(v.ready){
   if(!lotCapacity(c,v,v))return 'Outside processing · part exceeds carton limits';
   if(!v.open&&!s.line.cartons)return 'Outside processing · out of shipping cartons'
 }
 return ''
}
const completions=new WeakMap();
export const cartonEvent=(line,index)=>completions.get(line)?.[index];
const sizeOf=a=>[a.length,a.width,a.height];
function stage(s,v,index){
 const c=s.shipping,l=s.line,pad=v.pad,qty=v.filled;
 const a=c.slots[pad]??={id:v.id,batch:v.batch,unitLb:v.unitLb,count:0,boxes:[],sizes:[]};
 a.boxes??=Array(a.count).fill(1);
 a.sizes??=a.boxes.map(()=>sizeOf(cartonDefaults()));
 a.boxes.push(qty);a.sizes.push(sizeOf(v.open));a.count+=qty;v.ready-=qty;
 if(v.closed&&!v.check&&!v.ready&&!v.hold)a.final=true;
 c.lastCell=pad;l.packed+=qty;l.queue-=qty;
 if(!completions.has(l))completions.set(l,[]);
 completions.get(l)[index]={pad,qty,dims:v.dims};
}
function sendOutside(o,v){
 const {id,batch,unitLb,filled:qty}=v;
 o.last={id,batch,unitLb,qty,size:sizeOf(v.open)};
 o.boxes++;o.queue-=qty;v.ready-=qty;
 // Give other carts a turn at each carton boundary.
 o.lots.shift();
 if(v.ready)o.lots.push(v)
}
function resetCarton(v){
 v.seal=Math.max(0,(v.seal||0)-v.filled);
 Object.assign(v,packState())
}
// 'ready' includes the pieces already in the open carton until it physically
// reaches staging or leaves the outside door. Both routes share the supply
// of empty cartons but only customer shipments use pads and earn revenue.
function workBench(s,lots,m,index,left,offShift){
 const c=s.shipping,l=s.line,robot=robotPacking(m),outside=index<0;
 const unattended=!robot&&(offShift||!s.personnel?.flex&&!l.packer);
 while(left>1e-8){
   const v=outside?outsourceLot(c):current(c,lots,m);
   // An already released carton keeps travelling when the shift ends.
   if(!v?.ready||unattended&&(v.close<sendAt||!outside&&v.pad<0&&!l.sharedPacker&&!s.personnel?.flex))return;
   const lane=outside?v:m,cap=lotCapacity(c,v,lane);
   if(!cap)return;
   if(!v.open){
     if(!l.cartons)return;
     v.open={...cartonFor(c,lane)};l.cartons--
   }
   // Keep this cart at the head of the queue until it runs out of work.
   if(outside&&lots[0]!==v){
     lots.splice(lots.indexOf(v),1);lots.unshift(v)
   }
   if(closing(v,cap)){
     const sec=sealSeconds(l,robot);
     if(!outside&&v.pad<0){
       v.pad=destination(s,v);
       if(v.pad<0){
         v.close+=left/sec;
         if(v.close>=sendAt-1e-9)v.close=sendAt;
         return
       }
     }
     // The staffed conveyor takes a single carton at a time. Other
     // benches can seal their own cartons and wait at the merge.
     const wait=!outside&&v.close<=sendAt&&(c.sorter.manual||c.sorter.trip);
     const dt=Math.min(left,((wait?sendAt:1)-v.close)*sec);
     v.close+=dt/sec;left-=dt;
     if(Math.abs(v.close-sendAt)<1e-9)v.close=sendAt;
     if(wait&&v.close>=sendAt-1e-9){v.close=sendAt;return {v,index,left}}
     if(v.close>=1-1e-9){
       if(outside)sendOutside(c.outsource,v);else stage(s,v,index);
       resetCarton(v)
     }
   }else{
     if(v.filled>=v.ready)return;
     const sec=packSeconds(l,robot),dt=Math.min(left,(1-v.pick)*sec);
     v.pick+=dt/sec;left-=dt;
     if(v.pick>=1-1e-9){
       v.filled++;v.pick=0;
       if(v.cassettes?.length&&--v.cassettes[0][1]===0)v.cassettes.shift()
     }
   }
 }
}
// 'left' is time remaining in this interval when each desk reaches
// the merge. Sort oldest first and break simultaneous ties by pad.
function sortCartons(s,ready,left,off,travel,bench){
 const c=s.shipping,q=c.sorter;
 while(q.trip||ready.length){
   if(!q.trip){
     if(!manualStaging(c))return;
     const rank=a=>(a.v.pad-c.lastCell+5)%6;
     ready.sort((a,b)=>b.left-a.left||rank(a)-rank(b));
     const item=ready.shift(),{v,index}=item,pad=v.pad,a=c.slots[pad],seat=boxCount(a);
     left=Math.min(left,item.left);
     q.trip={pad,seat,size:sizeOf(v.open),base:cartonSeat(a,seat)[1],time:0,belt:travel(index)}
   }
   const trip=q.trip,{place,end}=sortRoute(trip),before=trip.time;
   // A dispatch boundary can differ from the exact arrival by one
   // floating-point rounding step after converting minutes to seconds.
   const arrival=before+left;
   const snap=t=>Math.abs(arrival-t)<1e-8;
   // A powered belt can bring the carton to the stop outside staffed
   // hours. The actual lift and walk require the assigned clerk.
   if(off||!s.personnel?.flex&&!q.assigned){
     if(before<trip.belt)trip.time=snap(trip.belt)?trip.belt:Math.min(trip.belt,arrival);
     return
   }
   trip.time=snap(trip.belt)?trip.belt:snap(place)?place:snap(end)?end:Math.min(end,arrival);
   if(before<place&&trip.time>=place){
     const v=c.lots.find(v=>v.pad===trip.pad),index=bench.find(v);
     stage(s,v,index);resetCarton(v);
     bench.run(index,left-(place-before))
   }
   if(trip.time<end)return;
   left=Math.max(0,left-(end-before));q.trip=null
 }
}
// A shared packer finishes the picks available for this carton and
// seals it before taking another call. Belts, robots and the lot sorter
// have their own clocks and can keep moving during the walk.
function sharePacking(p,lanes,desks,dt,walk,run){
 const c=p.shop.shipping,l=p.shop.line,posts=manualDesks(p,lanes);
 if(posts.length<2){delete c.packer;run(dt,posts[0]?.i);return}
 const where=placement(p,posts);
 let at=where.at,to=where.to;
 const worker=c.packer??={};
 Object.assign(worker,{at:at.key,to:to?.key??null,progress:to?worker.progress:0});
 while(dt>1e-8){
   // If no one can start yet, reconsider when a dispatched carton
   // clears a bench. No idle time is credited to the next pick.
   let wake=dt;
   function task({i}){
     const v=i<0?outsourceLot(c):current(c,desks[i],lanes[i]);
     if(!v?.ready||!v.open&&!l.cartons)return 0;
     const cap=lotCapacity(c,v,i<0?v:lanes[i]);
     if(!cap)return 0;
     if(v.close>=sendAt){
       const trip=c.sorter.trip;
       const remain=i>=0&&trip&&v.pad===trip.pad?sortRoute(trip).place-trip.time:
         i>=0&&manualStaging(c)?0:(1-v.close)*sealSeconds(l,false);
       if(remain>1e-8)wake=Math.min(wake,remain);
       return 0
     }
     if(closing(v,cap))return (sendAt-v.close)*sealSeconds(l,false);
     const end=Math.min(cap,v.ready,v.seal||Infinity);
     return (end-v.filled-v.pick)*packSeconds(l,false)
   }
   if(!to){
     const work=task(at);
     if(work>1e-8){
       const span=Math.min(dt,work);run(span,at.i);dt-=span;continue
     }
     // Give waiting benches the next turn in physical lane order.
     const currentPost=posts.indexOf(at);
     for(let j=1;j<posts.length;j++){
       const next=posts[(currentPost+j)%posts.length];
       if(task(next)>1e-8){to=next;worker.to=to.key;break}
     }
     if(!to){run(wake,null);dt-=wake;continue}
   }
   const seconds=walk(at.i,to.i);
   const span=Math.min(dt,seconds*(1-worker.progress));
   run(span,null);dt-=span;worker.progress+=span/seconds;
   if(worker.progress>=1-1e-9){
     at=to;to=null;Object.assign(worker,{at:at.key,to:null,progress:0})
   }
 }
}
export function serveDock(s,seconds,benches=1,bays,offSeconds=0,travel=()=>8,walk=()=>5){
 const c=s.shipping,l=s.line,o=c.outsource;
 if(!l.queue&&!o.queue&&!c.sorter.trip&&!c.slots.some(a=>a&&!a.final))return;
 // A final reject, deleted cell or job change can close a previously
 // staged pallet even if no more accepted pieces reach the bench.
 if(bays)for(const a of c.slots)if(a&&!a.final&&
   !bays.some(m=>m.id===a.id&&m.batch===a.batch&&!m.outside&&!finished(m))&&
   !c.lots.some(v=>v.id===a.id&&v.batch===a.batch))a.final=true;
 if(!l.queue&&!o.queue&&!c.sorter.trip)return;
 if(bays)for(const v of c.lots){
   const m=bays.find(m=>m.id===v.id&&m.batch===v.batch);
   v.closed=!m||m.outside||finished(m)||(m.unitLb||parts(m))!==v.unitLb||m.inspection!==v.inspection||m.assembly!==v.assembly
 }
 if(bays)assignOutside(o,bays);
 const p={shop:s,bays:bays||[]};
 const flex=s.personnel?.flex;
 const lanes=benches?packLanes(p):[];
 const desks=lanes.map((m,i)=>lotsAt(c,lanes,i));
 function pack(dt,off=false){
   if(dt<=1e-8)return;
   if(!flex&&l.sharedPacker&&l.packer&&!off){
     sharePacking(p,lanes,desks,dt,walk,(span,seat)=>tick(span,false,seat))
   }else tick(dt,off)
 }
 function tick(dt,off,seat){
   const ready=[];
   const away=i=>off||(flex?!workerFor(p,packPost(lanes[i],i)):seat!==undefined&&seat!==i);
   function run(i,span){
     if(!desks[i]?.length)return;
     const item=workBench(s,desks[i],lanes[i],i,span,away(i));
     const t=c.sorter.trip;
     if(item&&(item.v.pad!==t?.pad||t.time>=sortRoute(t).place))ready.push(item)
   }
   desks.forEach((_,i)=>run(i,dt));
   if(c.sorter.trip||ready.length)sortCartons(s,ready,dt,off||flex&&!workerFor(p,'sort'),travel,{run,find:v=>desks.findIndex(a=>a.includes(v))});
   if(o.queue)workBench(s,o.lots,null,-1,dt,away(-1))
 }
 let left=seconds;
 // Keep packing previously cleared work. A lab hold freezes the check clock.
 if(l.queue&&climateReady(s)&&(!flex||workerFor(p,'qc:0')))for(const v of c.lots){
   const cycle=checkSeconds[v.inspection];
   while(v.check&&left>1e-8){
     const dt=Math.min(left,Math.max(0,cycle-c.time));
     pack(dt);left-=dt;c.time+=dt;
     if(c.time+1e-8>=cycle){
       passGate(c,v,1);c.time=0
     }
   }
   if(left<1e-8)break
 }
 pack(left);pack(offSeconds,true);
 c.lots=c.lots.filter(v=>v.check||v.hold||v.ready)
}
export const grossPallet=(a,l)=>a.count*a.unitLb+boxCount(a)*l.carton+l.pallet;
export const rigBase=()=>({weights:[0,0,0,0],loaded:[0,0,0,0],grades:[],returns:[],bags:[],pallets:[],time:0});
export function payload(r,l){
 let net=0,tare=0,deck=(r.grades.length-r.returns.length)*l.bin,peak=deck;
 for(const i of r.grades){
   const load=pounds(r.weights[i]);
   net+=load;tare+=l.bin;
   // The trailer carries an incoming empty only for a bin that stays in service.
   deck+=load+l.bin;peak=Math.max(peak,deck);
   if(!r.returns.includes(i))deck-=l.bin
 }
 for(const a of r.bags){net+=pounds(a.kg);tare+=l.bag}
 for(const a of r.pallets){net+=a.count*a.unitLb;tare+=boxCount(a)*l.carton+l.pallet}
 const load=net+tare;
 return {net,tare,load,peak:Math.max(load,peak),gross:l.tractor+l.trailer+load}
}
// Two skids abreast. Yard stacks are broken down to a single layer on the trailer.
export const deckSpace=n=>2*Math.floor((15.96-2.49*n)/1.15);
export function planLoad(s,kind,retire=[],returnsOnly=false){
 const c=s.shipping,l=c.limits,cap=available(l);
 const r={...rigBase(),kind};
 let blocked='',left=0;
 function allow(weight,peak,name){
   if(weight<=l.forks&&peak<=cap+1e-8)return true;
   left++;
   if(!blocked)blocked=name+(weight>l.forks?' exceeds lift rating':' exceeds available payload');
   return false
 }
 if(kind==='customer'){
   c.slots.forEach((a,index)=>{
    if(!a||c.lots.some(v=>v.pad===index))return;
    const weight=grossPallet(a,l);
    if(allow(weight,payload(r,l).load+weight,cellName(index)))r.pallets.push({...a,index})
   })
 }else{
   // Finish swaps before loading discontinued grades. A return may be empty.
   r.binSlots=s.freight.binSlots.slice();
   const swaps=returnsOnly?[]:s.bins.flatMap((b,i)=>b.kg&&!retire.includes(i)?[i]:[]);
   for(const i of [...swaps,...retire]){
    const b=s.bins[i],remove=retire.includes(i);
    if(remove)r.returns.push(i);
    r.weights[i]=b.kg;r.grades.push(i);
    if(!allow(pounds(b.kg)+l.bin,payload(r,l).peak,'Bin '+(i+1))){
     r.weights[i]=0;r.grades.pop();
     if(remove)r.returns.pop()
    }
   }
   if(!returnsOnly)s.freight.stacks.forEach((stack,col)=>{
     for(let tier=stack.length-1;tier>=0;tier--){
       if(r.bags.length>=deckSpace(r.grades.length)){left+=tier+1;blocked||='No open skid position on deck';break}
       const a=stack[tier],weight=pounds(a.kg)+l.bag;
       if(!allow(weight,payload(r,l).load+weight,'Sack '+(col+1))){left+=tier;break}
       r.bags.push({...a,col,tier})
     }
   })
 }
 return {r,blocked,left,any:!!(r.grades.length+r.bags.length+r.pallets.length)}
}
export function readShipping(raw,p,validate,flag){
 const n=(v,...args)=>{validate(v,...args);return v};
 const s=p.shop,c=s.shipping=newShipping(),l=s.line;
 const bad=()=>{throw Error('Invalid shipping inventory')};
 const lane=a=>{
   if(!Object.hasOwn(laneTypes,a.inspection))bad();
   return {unitLb:n(a.unitLb,0,100000),inspection:a.inspection,assembly:flag(a.assembly)}
 };
 p.bays.forEach((m,i)=>{
   const a=raw.bays[i];
   // Existing career saves have not purchased packing robots.
   const packMode=a.packMode??(raw.shop?.career?.mode&&raw.shop.career.mode!=='creative'?'person':'follow');
   const packSize=a.packSize??'shop';
   if(!['follow','person','robot'].includes(packMode)||!['shop','compact','large'].includes(packSize))bad();
   Object.assign(m,raw.version>=6?lane(a):laneDefaults(),{packMode,packSize})
 });
 if(raw.version<6){
  c.limits.fill=1102.311; // Legacy press target is exactly 500 kg to the gram.
  c.sent=l.packed;
  if(l.queue)c.lots.push({...laneDefaults(),...packState(),id:0,batch:0,unitLb:1,ready:l.queue,hold:0,check:0});
  return
 }
 const q=raw.shop.shipping;
 const readCarton=a=>{
   const out={};
   for(const key of Object.keys(cartonDefaults())){
     const weight=key==='net';
     out[key]=n(a[key],weight?.001:1,key==='pieces'?1e5:weight?1e5:3000,!weight)
   }
   return out
 };
 if(q.carton)c.carton=readCarton(q.carton);
 for(const k in c.limits)c.limits[k]=n(q.limits[k],k==='fill'?1:0,1e6);
 for(const k of ['auto','request'])c[k]=flag(q[k]);
 for(const k of ['visits','sent','inspected','released','busy','clock','time'])c[k]=n(q[k],0,1e12);
 c.trigger=n(q.trigger,1,6,true);c.lastCell=n(q.lastCell,-1,5,true);c.turn=n(q.turn,0,3,true);
 const lot=a=>({id:n(a.id,0,1e8,true),batch:n(a.batch,0,1e9,true),unitLb:n(a.unitLb,.001,1e5)});
 if(q.slots.length!==6||q.lots.length>100000)bad();
 c.slots=q.slots.map(a=>{
   if(!a)return null;
   const count=n(a.count,1,a.boxes?palletMax*1e5:palletMax,true);
   const boxes=a.boxes??Array(count).fill(1);
   if(!Array.isArray(boxes)||boxes.length>palletMax||boxes.reduce((k,x)=>k+n(x,1,1e5,true),0)!==count)bad();
   const sizes=a.sizes??boxes.map(()=>sizeOf(cartonDefaults()));
   if(!Array.isArray(sizes)||sizes.length!==boxes.length)bad();
   for(const size of sizes)if(!Array.isArray(size)||size.length!==3||size.some(x=>!n(x,1,3000,true)))bad();
   return {...lot(a),count,boxes:boxes.slice(),sizes:sizes.map(x=>x.slice()),final:flag(a.final??false)}
 });
 const reserved=new Set();
 function resume(a,outside=false){
   const m=p.bays.find(m=>m.id===a.id&&m.batch===a.batch);
   const dims=a.dims??(m?envelope(m):null);
   if(dims&&(!Array.isArray(dims)||dims.length!==3))bad();
   const part=design(a.part??m);
   if(part){
     if(!['swiss','turn','mill','five'].includes(part.kind))bad();
     n(part.job,0,2,true);n(part.material,0,3,true)
   }
   const route=outside?{packSize:a.packSize}:{...lane(a),check:n(a.check,0,1e12,true),hold:n(a.hold,0,1e12,true)};
   const v={...route,...lot(a),part,open:a.open?readCarton(a.open):null,filled:n(a.filled??0,0,a.ready,true),
      pick:n(a.pick??0,0,1),close:n(a.close??0,0,1),pad:n(a.pad??-1,-1,5,true),ready:n(a.ready,0,1e12,true),
      dims:dims?.map(x=>n(x,.001,1e5))??null,closed:flag(a.closed??(!m||m.outside||m.done>=m.target)),seal:n(a.seal??0,0,a.ready,true)};
   if(a.cassettes!=null){
     if(part?.kind!=='swiss'||!Array.isArray(a.cassettes))bad();
     v.cassettes=a.cassettes.map(slot=>{
       const bin=slot?.[2]===true;
       if(!Array.isArray(slot)||slot.length!==(bin?3:2))bad();
       const size=n(slot[0],bin?2:1,bin?25:trayLayout(part).capacity,true);
       const qty=n(slot[1],1,size===1?1e7:size,true);
       return bin?[size,qty,true]:[size,qty]
     });
     if(v.cassettes.reduce((sum,q)=>sum+q[1],0)!==v.ready-v.filled+(v.check||0)+(v.hold||0))bad()
   }
   if(outside&&(!v.ready||!v.id||!v.batch||!part||!dims||v.pad>=0||!['shop','compact','large'].includes(v.packSize)))bad();
   const cap=lotCapacity(c,v,outside?v:m),dest=c.slots[v.pad];
   if(v.filled>cap||v.open&&!cap||!v.open&&(v.filled||v.pick||v.close)||v.open&&!v.ready||
      v.pick&&(v.filled>=v.ready||closing(v,cap))||v.seal&&v.seal<v.filled||
      v.close&&!closing(v,cap)||!outside&&v.close>sendAt&&v.pad<0)bad();
   if(v.pad>=0){
     if(!v.close||reserved.has(v.pad)||dest&&(dest.id!==v.id||dest.batch!==v.batch||dest.unitLb!==v.unitLb||boxCount(dest)>=palletMax))bad();
     reserved.add(v.pad)
   }
   return v
 }
 c.lots=q.lots.map(a=>resume(a));
 if(q.sorter!==undefined){
   const a=q.sorter,r=c.sorter;
   if(!a)bad();
   r.manual=flag(a.manual);r.assigned=flag(a.assigned);r.wage=n(a.wage,1,150,true);
   if(a.trip){
     const t=a.trip,pad=n(t.pad,0,5,true),seat=n(t.seat,0,palletMax-1,true);
     if(!Array.isArray(t.size)||t.size.length!==3||c.lots.some(v=>v.close>sendAt))bad();
     r.trip={pad,seat,size:t.size.map(d=>n(d,1,3000,true)),base:n(t.base,.2085,4),belt:n(t.belt,.01,1e4)};
     const {place,end}=sortRoute(r.trip);
     r.trip.time=n(t.time,0,end);
     if(t.time<place){
       const v=c.lots.find(v=>v.pad===pad);
       if(!v||v.close!==sendAt||boxCount(c.slots[pad])!==seat||t.base!==cartonSeat(c.slots[pad],seat)[1]||
          t.size.some((d,j)=>d!==sizeOf(v.open)[j]))bad()
     }
   }
 }
 // Layouts predating vendor packing have already sent every vendor part.
 // Do not re-pack those parts or retroactively charge them for cartons.
 if(q.outsource!==undefined){
   const a=q.outsource,o=c.outsource;
   if(!a||!Array.isArray(a.lots)||a.lots.length>1e5)bad();
   o.lots=a.lots.map(v=>resume(v,true));
   o.queue=n(a.queue,0,s.vendor,true);o.boxes=n(a.boxes,0,s.vendor-o.queue,true);
   if(sumLots(o,'ready')!==o.queue||o.lots.filter(v=>v.pick||v.close).length>1||!!o.boxes!==!!a.last)bad();
   assignOutside(o,p.bays);
   if(a.last){
     const {size,qty}=a.last;
     if(!Array.isArray(size)||size.length!==3)bad();
     o.last={...lot(a.last),qty:n(qty,1,Math.min(1e5,s.vendor-o.queue-o.boxes+1),true),size:size.map(x=>n(x,1,3000,true))}
   }
 }
 if(l.queue!==sumLots(c,'check')+sumLots(c,'ready')+sumLots(c,'hold')||l.packed!==staged(c)+c.sent)bad();
 if(!raw.shop?.personnel?.flex&&l.sharedPacker&&q.packer){
   const {at,to,progress}=q.packer;
   const valid=k=>typeof k==='string'&&/^pack:(?:outside|\d{1,9})$/.test(k);
   if(!valid(at)||to!==null&&(!valid(to)||to===at)||!Number.isFinite(progress)||progress<0||
      progress>=1||to===null&&progress!==0)bad();
   const posts=manualPosts(p);
   if(posts.includes(at))c.packer=to&&!posts.includes(to)?{at,to:null,progress:0}:{at,to,progress}
 }
 c.pads=stagingPads(p);
 if(q.last){
   const a=q.last;
   if(!['scrap','customer'].includes(a.kind))bad();
   c.last={kind:a.kind};
   for(const k of ['net','tare','load','peak','gross','cap','units'])c.last[k]=n(a[k],0,1e12)
 }
}
