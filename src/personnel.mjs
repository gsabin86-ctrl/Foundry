import {readTaskRoster} from './task-catalog.mjs';
import {assignTasks,taskDemand,taskBoundary,stepTasks} from './task-dispatch.mjs';
import {nextName,shiftRoster,syncShift,coversPost} from './shift-roster.mjs';
import {binInHand} from './outfeed.mjs';
import {walkTime} from './crew-path.mjs';
import {roundStock,sawOrders} from './drive.mjs';
import {sawDemand,sawCapacity} from './saw.mjs';
import {handCall} from './cell-pass.mjs';
import {freeCut} from './tending.mjs';
import {gateHold,barRobot,handLoading,handPost} from './handling.mjs';
import {dry} from './fluids.mjs';
import {stockFits,lengthYield} from './workpieces.mjs';
import {onShift as working,warming} from './shift.mjs';
export {crewPath,crewPose} from './crew-path.mjs';

// One named roster is the staffing template for each scheduled shift.
// A worker can reserve a post, take calls from a home station, or float.
const codes={swiss:'SL',turn:'TC',mill:'VM',five:'MT',jet:'WJ'};
const skills=[...Object.keys(codes),'saw'];
const maxCrew=50;
export function stations(p){
 const result=[];
 for(const m of p.bays)if(!m.auto||roundStock(m)||handPost(m))result.push({
   id:m.id,label:codes[m.kind]+'-'+String(m.id).padStart(2,'0'),skill:m.kind,auto:m.auto
 });
 if(p.shop.line.saw)result.push({id:'saw',label:'CNC bandsaw',skill:'saw',auto:false});
 return result
}
export const eligible=(w,t)=>!!t&&w.skills.includes(t.skill)&&
 (w.dedicated?w.home===t.id:!w.stations.length||t.id===w.home||w.stations.includes(t.id));
// An occupied floater leaves a queued call, not a vacant position.
export function canCover(s,post){
 if(s.personnel?.flex)return coversPost(s,post==='saw'?'saw':post.id);
 const t=post==='saw'?{id:'saw',skill:'saw'}:{id:post.id,skill:post.kind};
 return s.personnel?.workers.some(w=>eligible(w,t))
}
export const operatorAt=(s,key)=>s.personnel?.workers.find(w=>w.at===key&&w.to==null);
const sameName=(a,b)=>a.toLowerCase()===b.toLowerCase();
export const suggestName=p=>nextName(shiftRoster(p));
function profile(p,data,id){
 const s=p.shop,r=s.personnel,slots=stations(p);
 const name=typeof data.name==='string'?data.name.trim():'',wage=data.wage;
 const min=s.career&&s.career.mode!=='creative'?15:1;
 if(!name||name.length>36||/[\x00-\x1f<>]/.test(name))throw Error('Enter a name of 1 to 36 characters.');
 if(shiftRoster(p).some(w=>w.id!==id&&sameName(w.name,name)))throw Error('That name is already on this shift.');
 if(!Number.isInteger(wage)||wage<min||wage>150)throw Error('Use a whole hourly rate from $'+min+' to $150.');
 const trades=data.skills,home=data.home??null,dedicated=data.dedicated??false,areas=data.stations??[];
 if(!Array.isArray(trades)||!trades.length||trades.length>skills.length||trades.some(t=>!skills.includes(t))||
   new Set(trades).size!==trades.length)throw Error('Choose at least one machine skill.');
 const valid=k=>slots.some(t=>t.id===k&&trades.includes(t.skill));
 if(typeof dedicated!=='boolean'||dedicated&&home==null||home!=null&&!valid(home))
   throw Error('Select a home station this person can operate.');
 if(dedicated&&r.workers.some(w=>w.id!==id&&w.dedicated&&w.home===home))
   throw Error('Another worker is dedicated to this station.');
 if(!Array.isArray(areas)||areas.length>slots.length||new Set(areas).size!==areas.length||areas.some(k=>!valid(k)))
   throw Error('Select only stations matching this worker’s skills.');
 return {id,name,wage,skills:[...trades],home,dedicated,stations:dedicated?[]:[...areas]}
}
const parked=()=>({at:null,to:null,walk:0,travel:0});
export function enablePersonnel(p){
 const s=p.shop;
 if(s.personnel)return s.personnel;
 const r=s.personnel={next:1,workers:[],served:{}};
 for(const t of stations(p)){
   const m=p.bays.find(m=>m.id===t.id);
   if(t.auto||!(m?m.stock.operator:s.line.attendant))continue;
   const wage=m?m.wage:s.line.sawWage;
   const min=s.career&&s.career.mode!=='creative'?15:1;
   r.workers.push({id:r.next++,name:s.postStaff?.[t.id]?.name??suggestName(p),wage:Math.min(150,Math.max(min,Math.round(wage))),skills:[t.skill],home:t.id,
     dedicated:true,stations:[],...parked(),at:t.id})
 }
 assignCrew(p);
 syncShift(p);
 return r
}
export function disablePersonnel(p){
 const s=p.shop;
 if(!s.personnel)return;
 for(const t of stations(p)){
   const w=s.personnel.workers.find(w=>(w.home??w.to??w.at)===t.id);
   if(t.id==='saw'){
     s.line.attendant=!!w;
     if(w)s.line.sawWage=w.wage
   }else{
     const m=p.bays.find(m=>m.id===t.id);
     m.stock.operator=m.auto||!!w;
     if(w&&!m.auto)m.wage=w.wage
   }
 }
 delete s.personnel;
 syncShift(p)
}
export function hire(p,spec){
 const r=enablePersonnel(p);
 if(r.workers.length>=maxCrew)throw Error('The roster holds up to 50 people per shift.');
 const w={...profile(p,spec,r.next),...parked()};
 r.next++;r.workers.push(w);assignCrew(p);
 return w
}
function lookup(p,id){
 const w=p.shop.personnel?.workers.find(x=>x.id===id);
 if(!w)throw Error('Select someone on the current shift.');
 return w
}
export function editWorker(p,id,spec){
 const w=lookup(p,id);
 Object.assign(w,profile(p,{...w,...spec},id));
 assignCrew(p);
 return w
}
export function dismiss(p,id){
 const w=lookup(p,id),r=p.shop.personnel;
 r.workers.splice(r.workers.indexOf(w),1);
 assignCrew(p)
}

// Only call the saw if stock can be cut or fetched. Keep the person
// through a complete blank before reconsidering a waiting machine.
export function crewNeeded(p,key){
 if(p.shop.personnel?.flex)return taskDemand(p,key);
 const s=p.shop,l=s.line;
 if(key==='saw')return l.saw&&(!!l.sawId||sawOrders(p).some(m=>
   (m.stock.remnant>0||m.stock.square>0)&&m.stock.cut<sawCapacity&&sawDemand(p,m).blanks>0));
 const m=p.bays.find(v=>v.id===key);
 if(m&&(binInHand(m)||handCall(m)))return true;
 if(!m||m.done>=m.target||!stockFits(m)||gateHold(m))return false;
 const a=m.stock,h=l.haul;
 if(roundStock(m)&&!barRobot(m)){
   if(h?.id===m.id&&h.source==='round'&&h.picked&&h.crew==='operator')return true;
   // Support staff already carrying a bar finish that transfer. Don't
   // send a second person into the same animation halfway through it.
   if(m.auto&&a.transfer&&s.support&&!operatorAt(s,key))return false;
   if(a.staged&&m.done+a.local<m.target&&Math.ceil(a.local/lengthYield(m))<Math.floor(6/a.diameter)&&
     !(h?.id===m.id&&h.source==='round'))return true
 }
 if(m.auto||freeCut(m)||dry(m)&&!m.tank.auto)return false;
 if(m.finishing.some(f=>f?.staffed&&!f.assigned))return false;
 return !!(a.local||!roundStock(m)&&a.staged)
}
function busy(p,id){
 if(id==='saw')return p.shop.line.cutTime>1e-8;
 const m=p.bays.find(m=>m.id===id),h=p.shop.line.haul;
 return !!handCall(m)||binInHand(m)||handLoading(m)||!m.auto&&m.seconds>1e-8&&!freeCut(m)||
   h?.id===id&&h.crew==='operator'&&h.picked
}
export function served(s,id,when){
 if(s.personnel&&!s.personnel.flex)s.personnel.served[id]=when
}
function coverage(p){
 const s=p.shop;
 s.line.attendant=!!operatorAt(s,'saw');
 for(const m of p.bays)m.stock.operator=!!operatorAt(s,m.id)
}
function recruit(p,w,post){
 if(w.to===post||w.to==null&&w.at===post)return;
 w.to=post;w.walk=0;w.travel=walkTime(p,w)
}
export function assignCrew(p){
 const s=p.shop,r=s.personnel;
 if(!r)return;
 if(r.flex)return assignTasks(p);
 const slots=stations(p),posts=new Map(slots.map(t=>[t.id,t]));
 // Changes to the layout can remove a desk or automate a cell. Keep
 // the person on payroll and drop only references to vanished posts.
 for(const k of Object.keys(r.served))if(!posts.has(k==='saw'?k:Number(k)))delete r.served[k];
 for(const w of r.workers){
   if(w.home!=null&&!posts.has(w.home)){w.home=null;w.dedicated=false}
   if(w.stations.some(k=>!posts.has(k)))w.stations=w.stations.filter(k=>posts.has(k));
   if(w.to!=null&&!eligible(w,posts.get(w.to))||w.at!=null&&!posts.has(w.at)||
     w.to==null&&w.at!=null&&!eligible(w,posts.get(w.at)))Object.assign(w,parked());
   if(w.to!=null){
     const duration=walkTime(p,w);
     if(duration!==w.travel){w.walk*=duration/w.travel;w.travel=duration}
   }
 }
 const needed=slots.filter(t=>crewNeeded(p,t.id));
 const calls=new Set(needed.map(t=>t.id)),held=new Map(),claimed=new Set();
 function reserve(w,k){
   held.set(k,w);claimed.add(w);recruit(p,w,k)
 }
 // Dedicated posts are reserved even when idle. A journey or an active
 // handling/cutting operation is never interrupted by another call.
 for(const w of r.workers)if(w.dedicated)reserve(w,w.home);
 for(const w of r.workers)if(!claimed.has(w)){
   const k=w.to??w.at;
   if(k==null)continue;
   if(held.has(k))Object.assign(w,parked());
   else if(w.to!=null||busy(p,k)&&(calls.has(k)||p.bays.some(m=>m.id===k&&handLoading(m))))reserve(w,k)
 }
 if(working(s)){
   // Cover scarce skills first. If a second call needs the same person,
   // try an eligible replacement before leaving either post unstaffed.
   const free=r.workers.filter(w=>!claimed.has(w));
   const demand=needed.filter(t=>!held.has(t.id)).map(t=>{
     const candidates=free.filter(w=>eligible(w,t)).sort((a,b)=>
       Number(b.home===t.id)-Number(a.home===t.id)||Number(b.at===t.id)-Number(a.at===t.id)||
       a.skills.length-b.skills.length);
     const home=candidates.some(w=>w.home===t.id);
     return {id:t.id,candidates,home}
   });
   demand.sort((a,b)=>Number(b.home)-Number(a.home)||a.candidates.length-b.candidates.length||
     (r.served[a.id]??-1)-(r.served[b.id]??-1));
   const jobs=new Map();
   function cover(task,seen){
     for(const w of task.candidates){
       if(seen.has(w))continue;
       seen.add(w);
       const other=jobs.get(w);
       if(!other||cover(other,seen)){jobs.set(w,task);return true}
     }
     return false
   }
   for(const task of demand)cover(task,new Set());
   for(const [w,task] of jobs)reserve(w,task.id);
   for(const w of free)if(!claimed.has(w)&&w.home!=null&&!held.has(w.home))reserve(w,w.home)
 }
 for(const w of r.workers)if(!claimed.has(w)&&held.has(w.at))Object.assign(w,parked());
 coverage(p)
}
// Split time skips at each arrival and completed attended cycle so a
// floater can leave and return during a single advance.
export function crewBoundary(p,minutes){
 const s=p.shop;
 if(!s.personnel||!working(s))return minutes;
 if(s.personnel.flex)return taskBoundary(p,minutes);
 for(const w of s.personnel.workers)if(w.to!=null)minutes=Math.min(minutes,(w.travel-w.walk)/60);
 for(const m of p.bays)if(!m.auto&&!warming(s,m)&&m.stock.operator&&m.stock.local&&m.done<m.target&&m.cycle-m.seconds>1e-7)
   minutes=Math.min(minutes,(m.cycle-m.seconds)/60);
 return minutes
}
export function stepCrew(p,seconds){
 const r=p.shop.personnel;
 if(!r||!seconds)return;
 if(r.flex)return stepTasks(p,seconds);
 for(const w of r.workers)if(w.to!=null){
   w.walk+=seconds;
   if(w.walk>=w.travel-1e-7)Object.assign(w,{...parked(),at:w.to})
 }
 coverage(p)
}
export function readPersonnel(raw,p){
 const a=raw.shop?.personnel;
 if(a==null)return;
 if(a.flex===true){readTaskRoster(a,p);assignTasks(p);return}
 const fail=()=>{throw Error('Invalid shift roster')};
 if(!Array.isArray(a.workers)||a.workers.length>maxCrew||!Number.isSafeInteger(a.next)||a.next<1||a.next>1e8)fail();
 const r=p.shop.personnel={next:a.next,workers:[],served:{}};
 const slotIDs=stations(p).map(t=>t.id),occupied=new Set();
 for(const k of slotIDs){
   const t=a.served?.[k];
   if(t===undefined)continue;
   if(!Number.isFinite(t)||t<0||t>p.shop.minutes+1e-6)fail();
   r.served[k]=t
 }
 for(const w of a.workers){
   if(!w||!Number.isSafeInteger(w.id)||w.id<1||w.id>=a.next||r.workers.some(x=>x.id===w.id))fail();
   // Layout editing passes through readPlan as well as file import.
   // Previous machine IDs can disappear when a bay is sold or automated.
   const valid=k=>k==='saw'||Number.isSafeInteger(k)&&k>0&&k<p.next;
   if(!Array.isArray(w.stations)||w.stations.length>21||w.stations.some(k=>!valid(k))||
     w.home!==null&&!valid(w.home)||typeof w.dedicated!=='boolean')fail();
   const home=slotIDs.includes(w.home)?w.home:null;
   const spec=profile(p,{...w,home,dedicated:home!=null&&w.dedicated,
      stations:w.stations.filter(k=>slotIDs.includes(k))},w.id);
   let {at,to,walk,travel}=w;
   if(at!==null&&!valid(at)||to!==null&&!valid(to)||to!==null&&to===at||
    !Number.isFinite(walk)||walk<0||!Number.isFinite(travel)||travel<0||travel>1000||
    (to===null?walk!==0||travel!==0:walk>=travel))fail();
   if(at!=null&&!slotIDs.includes(at)||to!=null&&!slotIDs.includes(to)){at=to=null;walk=travel=0}
   const post=to??at;
   if(post!=null){
     if(occupied.has(post))fail();
     occupied.add(post)
   }
   r.workers.push({...spec,at,to,walk,travel})
 }
 assignCrew(p)
}
