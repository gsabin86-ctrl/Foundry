import {envelope} from './shipping.mjs';
import {drawing} from './workpieces.mjs';
import {taskRoster,reconcile} from './task-catalog.mjs';
import {coversPost,workerFor,onShift} from './presence.mjs';
import {cartTrip,cartStop} from './cart-path.mjs';
import {laneFor} from './conveyor.mjs';
import {routePlan} from './process-route.mjs';
import {credit} from './trays.mjs';
import {climateReady} from './climate.mjs';

// One serial per loose part, or the final serial on a Swiss tray. Never
// copy parts into a second inventory when transferring the load.
const eps=1e-7;
const items=m=>m.tray?.loads??m.conveyor?.items??[];
const task=m=>'cart:'+m.id;
const stock=a=>a.qty??1;
const good=a=>a.h?0:stock(a)-(a.bad||0);
const atExit=(lane,a)=>!a.waiting&&a.t>=lane.collectAt-eps&&!(a.h&&lane.first>=0);
export const cartOwns=(lane,a)=>lane.collectAt!=null&&atExit(lane,a);
const fresh=()=>({from:-1,to:-1,qty:0,elapsed:0,ids:[],index:0,seconds:0,trips:0});
const record=m=>[m.batch,m.job,m.material,m.outside,m.assembly,m.inspection,m.route.join(',')].join('|');
const empty=c=>Object.assign(c,{from:-1,to:-1,qty:0,elapsed:0,ids:[],index:0});
const key=(p,m)=>laneFor(p,m,p.bays.indexOf(m));
const remaining=(lane,a)=>lane.first>=0?good(a):stock(a);
const checkEnd=lane=>lane.gate+lane.dwell;
const atQC=m=>m.cart?.from===m.route.length&&m.cart.to===m.cart.from;
const heldHere=(m,a)=>m.cart?.ids.includes(a.n);
export const onGauge=(m,a)=>atQC(m)&&m.cart.ids[m.cart.index]===a.n;

// The traveller gets the rear 250 mm of the deck. Share this packing
// plan with the actual part instances, including 20 mm separation.
export function cartLayout(m){
 const [x,z]=envelope(m),part=drawing(m);
 // Stand collars on end so they don't roll off the cart.
 const w=part.round?z:x,fit=(a,b)=>Math.floor(608/(a+20))*Math.floor(700/(b+20));
 const rotated=fit(z,w)>fit(w,z),pitchX=(rotated?z:w)+20,pitchZ=(rotated?w:z)+20;
 const columns=Math.floor(608/pitchX),rows=Math.floor(700/pitchZ);
 const capacity=Math.max(1,Math.min(12,columns*rows,Math.floor(150/part.weight)));
 return {capacity,columns,pitchX,pitchZ,rotated}
}
export const cartCapacity=m=>m.tray?.size??cartLayout(m).capacity;
export const millCart=m=>m.kind==='mill'||m.kind==='five'||m.kind==='jet';
export const directCart=(p,m)=>p?.shop?.transport==='cart'&&millCart(m)&&m.auto&&!m.route.length;
const target=m=>m.tray?m.tray.size:Math.min(cartCapacity(m),m.cartBatch??(millCart(m)?cartCapacity(m):Math.max(1,Math.ceil(180/m.cycle))));
// The support and the robot share one slot map. X and Z are relative
// to the cart centre, with the handle behind the last row.
export function deckSlot(layout,j){
 const {columns,pitchX,pitchZ}=layout;
 return [(j%columns-(columns-1)*.5)*pitchX*.001,-.475+pitchZ*.001*(.5+Math.floor(j/columns))]
}
export function millSlot(p,m,index){
 const stop=cartStop(p,m,-1),layout=cartLayout(m);
 const [x,z]=deckSlot(layout,Math.min(index,layout.capacity-1));
 return [stop.x-z,.901,stop.z+x,layout.rotated?0:-Math.PI/2]
}
export function deckCount(p,m){
 const c=m.cart;
 if(!millCart(m)||!c||c.from!==-1)return 0;
 if(c.ids.length)return c.qty;
 const lane=key(p,m);
 return items(m).filter(a=>atExit(lane,a)).length
}
export const cartAway=m=>!!m.cart&&(m.cart.from!==-1||m.cart.to!==-1);
// Enough room for two batches at the output. An attended machine
// finishes its current cycle before waiting for an empty landing.
export function cartFull(s,m){
 if(s.transport!=='cart'||!m.cart||m.seconds>eps)return false;
 if(millCart(m)&&cartAway(m))return true;
 const atMachine=Math.max(0,m.done-(m.conveyor?.sent??m.done));
 return atMachine+items(m).length-m.cart.ids.length>=(m.tray?2:2*cartCapacity(m))
}
function staged(lane){
 const {m}=lane;
 return items(m).filter(a=>a.n<=m.done&&atExit(lane,a)&&!heldHere(m,a))
}

// Reserve the metrology receiving point from departure until the cart
// leaves it. An unassigned cell cannot claim a dock it will never reach.
export function cartDemand(p,m){
 const c=m?.cart;
 if(!c||c.from===c.to)return false;
 if(c.elapsed>eps||c.to<0)return true;
 const n=m.route.length;
 if(c.from===n)return true;
 const vendor=m.outside;
 for(const v of p.bays){
   const d=v.cart;
   if(v===m||!d||v.outside!==vendor)continue;
   const j=v.route.length;
   if(vendor?d.from===j+1:d.from===j)return false;
   if(d.to!==(vendor?j+1:j))continue;
   if(d.elapsed>eps||p.shop.personnel.workers.some(w=>w.to===task(v)))return false;
   if(coversPost(p.shop,task(v))&&(d.called<c.called||d.called===c.called&&v.id<m.id))return false
 }
 return true
}
function leg(p,m,to,qty){
 const c=m.cart;
 c.to=to;c.elapsed=0;c.qty=qty;c.called=p.shop.minutes
}
function startLoad(p,lane,queue){
 const {m}=lane,c=m.cart,n=m.route.length;
 if(!queue.length)return;
 const first=queue[0];
 // During a belt-to-cart retrofit, keep any active or completed checks.
 if(!m.outside&&first.t>=lane.gate-eps){
   c.from=c.to=n;c.ids=[first.n];
   if(first.t>=checkEnd(lane)-eps)finishQC(p,lane);
   return
 }
 const load=queue.filter(a=>a.t<lane.gate-eps).slice(0,m.tray?1:millCart(m)?cartCapacity(m):target(m));
 if(!m.tray&&load.length<target(m)){
   // Cutting can finish several pieces before the last local operation.
   // Flush a short load only after the last eligible fixture catches up.
   if(m.done<m.target&&(millCart(m)||m.stock.local)||m.conveyor.sent<m.done||
      items(m).some(a=>a.n<=m.done&&!atExit(lane,a)&&!(a.h&&lane.first>=0)))return
 }
 c.ids=load.map(a=>a.n);
 leg(p,m,m.outside?n+1:n,load.reduce((v,a)=>v+remaining(lane,a),0))
}
function retire(lane,ids){
 const list=items(lane.m);
 for(let j=list.length-1;j>=0;j--)if(ids.includes(list[j].n))list.splice(j,1)
}
function finishQC(p,lane){
 const {m}=lane,c=m.cart,lot=items(m).filter(a=>heldHere(m,a));
 const rejects=lot.filter(a=>!good(a)).map(a=>a.n);
 retire(lane,rejects);
 c.ids=c.ids.filter(n=>!rejects.includes(n));c.index=0;
 const qty=lot.reduce((v,a)=>v+good(a),0);
 leg(p,m,qty?m.route.length+1:-1,qty)
}
function check(p,lane,dt){
 const {m,gate,dwell}=lane,c=m.cart;
 const a=items(m).find(a=>onGauge(m,a));
 if(!a||!workerFor(p,'qc:0')||!climateReady(p.shop)||p.shop.shipping.lots.some(v=>v.check))return;
 a.t+=dt;
 if(a.t<gate+dwell-eps)return;
 if(a.qty&&(a.checked||0)+1<remaining(lane,a)){
   a.checked=(a.checked||0)+1;a.t=gate;return
 }
 a.t=gate+dwell;
 if(++c.index>=c.ids.length){finishQC(p,lane);return}
 items(m).find(v=>onGauge(m,v)).t=gate
}
function deliver(p,lane){
 const {m}=lane,c=m.cart;
 for(const a of items(m))if(heldHere(m,a)){
   const qty=good(a);
   if(!m.tray&&qty)m.conveyor.pending-=qty;
   credit(p.shop,m.tray?{...m,auto:!a.bin}:m,qty,a.size||1,m.outside?0:qty)
 }
 retire(lane,c.ids);c.ids=[];c.index=0;
 leg(p,m,-1,0)
}
function trip(p,m){return cartTrip(p,m,m.cart.from,m.cart.to)}
export function advanceCart(p,lane,dt){
 const {m}=lane,c=m.cart;
 if(!c||!onShift(p.shop))return;
 if(atQC(m)){check(p,lane,dt);return}
 if(!workerFor(p,task(m))||!cartDemand(p,m))return;
 const t=trip(p,m);
 c.seconds+=Math.min(dt,Math.max(0,t.duration-c.elapsed));c.elapsed+=dt;
 if(c.elapsed<t.duration-eps)return;
 if(c.to===-1){empty(c);return}
 c.trips++;c.from=c.to;c.elapsed=0;c.qty=0;
 if(c.from===m.route.length+1){deliver(p,lane);return}
 items(m).find(a=>onGauge(m,a)).t=lane.gate
}

export function prepareCarts(p){
 if(p.shop.transport!=='cart')return;
 for(const m of p.bays){
   const c=m.cart??=fresh();
   c.layout=record(m);
   if(!items(m).length)continue;
   const lane=key(p,m);
   // A bay move changes the distance to the lab. Keep the actual load
   // at its current stop, preserving time already spent on the gauge.
   if(c.ids.length&&(m.outside||c.gate!=null&&c.gate!==lane.gate)){
     for(const a of items(m))if(heldHere(m,a)){
       const inspected=c.from!==-1&&(c.to!==c.from||c.ids.indexOf(a.n)<c.index);
       a.t=onGauge(m,a)?lane.gate+Math.max(0,a.t-c.gate):inspected?checkEnd(lane):lane.collectAt
     }
   }
   if(!m.outside)c.gate=lane.gate;
   if(c.from!==-1||c.to!==-1)continue;
   startLoad(p,lane,staged(lane))
 }
}
export function cartBoundary(p){
 let next=Infinity;
 for(const m of p.bays){
   const c=m.cart;
   if(!c)continue;
   if(workerFor(p,task(m))&&cartDemand(p,m))next=Math.min(next,trip(p,m).duration-c.elapsed);
   if(!items(m).length)continue;
   const lane=key(p,m);
   for(const a of items(m))if(!a.waiting&&a.t<lane.collectAt-eps&&!(a.h&&lane.first>=0))
     next=Math.min(next,lane.collectAt-a.t)
 }
 return next
}

// Docked carts use ids and index for inspection. The travel quantity is
// zero until the next leg. Only checked failures have left the lot, and
// the one serial on the gauge is rendered separately from the deck.
export function deckInspection(m){
 if(m.tray||!atQC(m))return null;
 const {ids,index}=m.cart;
 let passed=0;
 for(let j=0;j<index;j++){
   const part=items(m).find(a=>a.n===ids[j]);
   if(part&&good(part))passed++
 }
 const next=index+1;
 return {passed,next,qty:passed+Math.max(0,ids.length-next)}
}
export function cartStatus(p,m){
 const c=m.cart||fresh(),n=m.route.length;
 const lane=key(p,m);
 const waiting=staged(lane).reduce((v,a)=>v+remaining(lane,a),0);
 const idle=c.from===c.to,back=!idle&&c.to===-1;
 const deck=millCart(m)?deckCount(p,m):0;
 const onBoard=!idle&&(deck>0||!m.tray&&c.from===n||c.elapsed>=trip(p,m).pickup);
 const state=atQC(m)?'At final QC':idle?waiting?'Building batch':'At cell':
   back?'Empty return':c.elapsed?'In transit':!cartDemand(p,m)?'Dock occupied':
   !coversPost(p.shop,task(m))?'Unassigned':workerFor(p,task(m))?'Loading':'Awaiting worker';
 const destination=idle?'':back?'Cell':c.to===n?'Final QC':m.outside?'Outside packing':m.assembly?'Assembly':'Packing';
 const qty=deckInspection(m)?.qty??(deck||(onBoard?c.qty:0));
 return {state,destination,qty,waiting:Math.max(0,waiting-(idle?deck:0))+(!idle&&!onBoard&&c.from===-1?c.qty:0),
   trips:c.trips,seconds:c.seconds,capacity:cartCapacity(m),target:target(m)}
}

// Older layouts timed local handoffs at roller speed. Preserve the active
// operation and any time already spent measuring when adding a tender.
function retimeLocal(m,before,after){
 for(const a of items(m)){
   if(a.waiting||a.t<before.exchange)continue;
   const j=before.times.findIndex(v=>a.t<v.stop);
   if(j<0){
     if(a.h&&before.first>=0)continue;
     // Keep checks on the gauge. An already loaded cart or a part on
     // the outgoing belt cannot be sent through local operations again.
     const end=before.delivery?.end??before.times.at(-1)?.stop??before.exchange;
     const dest=after.delivery?.end??after.times.at(-1)?.stop??after.exchange;
     if(a.t>=before.atGate-eps)a.t=after.atGate+Math.max(0,a.t-before.atGate);
     else if(a.t>=end-eps)a.t=dest+Math.max(0,a.t-end);
     else if(before.delivery){
       const u=(a.t-before.delivery.start)/(end-before.delivery.start);
       a.t=after.delivery?after.delivery.start+(dest-after.delivery.start)*u:dest
     }
     continue
   }
   const old=before.times[j],next=after.times[j];
   if(a.t>=old.begin)a.t+=next.begin-old.begin;
   else{
     const start=before.times[j-1]?.stop??before.exchange;
     const now=after.times[j-1]?.stop??after.exchange;
     a.t=now+(next.begin-now)*(a.t-start)/(old.begin-start)
   }
 }
}
export function switchTransport(p,mode){
 const s=p.shop;
 if(mode!=='cart'&&mode!=='belt')throw Error('Unknown transport method');
 if((s.transport||'belt')===mode)return;
 const original=p.bays.map((m,i)=>items(m).length?routePlan(p,m,i):null);
 const roster=taskRoster(p),prior=new Map();
 for(const m of p.bays){
   prior.set(m.id,roster.workers.find(w=>w.tasks.includes(m.id))||
     roster.workers.find(w=>w.tasks.includes('bar:'+m.id))||
     roster.workers.find(w=>w.tasks.includes('coolant:'+m.id)))
 }
 s.transport=mode;
 for(const [i,m] of p.bays.entries()){
   if(original[i])retimeLocal(m,original[i],routePlan(p,m,i));
   if(mode==='belt'){
     // The parts keep their original serials and progress. They feed
     // onto the new belt in order, including a partially checked tray.
     delete m.cart
   }else{
     m.cart=fresh();
     const w=prior.get(m.id);
     if(w&&!w.tasks.includes(task(m)))w.tasks.push(task(m))
   }
 }
 reconcile(p);prepareCarts(p)
}

export function readCarts(raw,p){
 const mode=raw.shop?.transport;
 const fail=()=>{throw Error('Invalid shop cart or transfer')};
 if(mode!=null&&mode!=='cart'&&mode!=='belt')fail();
 if(mode)p.shop.transport=mode;
 if(mode==='cart'&&raw.shop?.personnel?.flex!==true)fail();
 const scalar=v=>Number.isFinite(v)&&v>=0&&v<=1e15;
 for(const [i,m] of p.bays.entries()){
   const previous=raw.bays[i],v=previous.cart;
   if(previous.cartBatch!=null){
     if(!Number.isInteger(previous.cartBatch)||previous.cartBatch<1||previous.cartBatch>12)fail();
     m.cartBatch=Math.min(previous.cartBatch,cartCapacity(m))
   }
   if(mode!=='cart')continue;
   const n=m.route.length,c=m.cart=fresh();
   if(!v)continue;
   if(!scalar(v.seconds)||!Number.isSafeInteger(v.trips)||v.trips<0)fail();
   c.seconds=v.seconds;c.trips=v.trips;
   if(v.layout&&v.layout!==record(m))continue;
   const {from,to,qty,elapsed,ids,index,called=0}=v;
   if(![from,to].every(k=>[-1,n,n+1].includes(k))||
      !Number.isSafeInteger(qty)||qty<0||qty>25||!scalar(elapsed)||elapsed>1000||
      !Array.isArray(ids)||ids.length>(m.tray?1:12)||new Set(ids).size!==ids.length||
      ids.some(k=>!Number.isInteger(k)||k<1||k>m.done)||!Number.isInteger(index)||index<0||
      index>=Math.max(1,ids.length)||!scalar(called))fail();
   const has=ids.length>0;
   if(from===to&&(elapsed||qty)||!has&&(to!==-1||qty)||
      has&&(to<0||from===n+1||from===-1&&to!==(m.outside?n+1:n)||
       from===n&&m.outside||to!==from&&!qty))fail();
   if(has&&ids.some(k=>!items(m).some(a=>a.n===k&&!a.waiting)))fail();
   Object.assign(c,{from,to,qty,elapsed,ids:ids.slice(),index,called});
   if(scalar(v.gate))c.gate=v.gate;
   if(from!==to)c.elapsed=Math.min(elapsed,trip(p,m).duration-1e-6)
 }
}

// The deck owns a mill plate at placement. Trays and turned parts
// wait side by side on the discharge rollers until the handler lifts
// the batch. At QC only the current serial leaves a loose-part deck.
export function cartDisplay(p,lane,itemsToDraw){
 const m=lane.m,c=m.cart;
 if(!c||p.shop.transport!=='cart')return itemsToDraw;
 const list=itemsToDraw.filter(a=>!atExit(lane,a)||onGauge(m,a));
 const showLoad=c.from!==c.to&&c.ids.length&&c.elapsed<trip(p,m).pickup;
 if(!millCart(m)){
   let slot=0;
   for(const a of itemsToDraw){
     if(!atExit(lane,a)||heldHere(m,a)&&!(showLoad&&c.from===-1))continue;
     list.push({...a,t:lane.collectAt,shelf:slot++})
   }
 }
 if(showLoad&&c.from===m.route.length&&m.tray){
   const a=itemsToDraw.find(a=>c.ids[0]===a.n);
   if(a)list.push({...a,t:checkEnd(lane)})
 }
 return list
}
