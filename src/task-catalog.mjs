import {manualPosts,manualStaging} from './shipping.mjs';
import {barRobot,handPost} from './handling.mjs';
import {roundStock} from './drive.mjs';
import {nextName,shiftRoster,coversPost} from './shift-roster.mjs';
import {offices,isOffice,deskIndex} from './office.mjs';
import {officeCount} from './facility-layout.mjs';

// A route can contain two washes or two grinding stations. Follow the
// specific row the player moved, including its history and current visit.
export function moveDuties(s,id,oldIndices){
 const r=s.personnel;
 if(!r?.flex)return;
 const prefix='finish:'+id+':';
 function map(key){
   if(!String(key).startsWith(prefix))return key;
   const index=oldIndices.indexOf(Number(key.slice(prefix.length)));
   return index===-1?null:prefix+index
 }
 const rewrite=obj=>Object.fromEntries(Object.entries(obj).flatMap(([k,v])=>{
   const next=map(k);
   return next==null?[]:[[next,v]]
 }));
 for(const w of r.workers){
   w.tasks=w.tasks.map(map).filter(k=>k!=null);
   w.time.by=rewrite(w.time.by);
   const at=map(w.at),to=map(w.to);
   if(w.to!=null&&to==null||w.at!=null&&at==null)Object.assign(w,rest());
   else Object.assign(w,{at,to})
 }
 r.wait=rewrite(r.wait);r.delay=rewrite(r.delay)
}

const kind={swiss:'Swiss lathe',turn:'Turning center',mill:'Vertical mill',five:'5-axis mill',jet:'Waterjet'};
const codes={swiss:'SL',turn:'TC',mill:'VM',five:'MT',jet:'WJ'};
const finish={blast:'Sandblasting',grind:'Grinding',coat:'Coating',deburr:'Deburring',wash:'Parts washing'};
const tag=m=>codes[m.kind]+'-'+String(m.id).padStart(2,'0');
export function tasksFor(p){
 const jobs=[],s=p.shop,manual=new Set(manualPosts(p));
 const add=(key,label,m=null,optional=false)=>jobs.push({key,label,cell:m?.id,optional,
   group:m?tag(m)+' · '+kind[m.kind]:'Shop floor',title:m?tag(m)+' · '+label:label});
 add('qc:0','Final QC');
 if(s.truck==='staffed')add('driver','Forklift · receiving, scrap & shipping');
 if(s.line.saw)add('saw','CNC bandsaw');
 if(manual.has('pack:outside'))add('pack:outside','Outside processing · packing');
 if(manual.has('pack:0'))add('pack:0','Previous orders · packing');
 if(s.shipping.sorter.manual||manualStaging(s.shipping))add('sort','Lot staging');
 for(const {key,label} of offices)jobs.push({key,label,group:'Office',title:label,optional:true});
 for(const m of p.bays){
   if(!m.auto)add(m.id,'Machine tending',m);
   else if(handPost(m))add(m.id,'In-cell part handling',m);
   if(s.transport==='cart')add('cart:'+m.id,'Push shop cart',m);
   if(roundStock(m)&&!barRobot(m))add('bar:'+m.id,'Bar cart & magazine',m);
   add('round:'+m.id,'In-process inspection',m,true);
   if(m.kind!=='jet'&&!m.tank.auto)add('coolant:'+m.id,m.oil?'Oil top-up':'Coolant check & top-up',m,true);
   m.finishing.forEach((f,j)=>{
     if(f?.staffed)add('finish:'+m.id+':'+j,(j+1)+' · '+finish[m.route[j]],m)
   });
   if(manual.has('pack:'+m.id))add('pack:'+m.id,'Customer packing',m)
 }
 return jobs
}
export const timer=()=>({work:0,walk:0,idle:0,by:{}});
export const rest=()=>({at:null,to:null,walk:0,travel:0});
export const taskKey=v=>/^\d+$/.test(v)?Number(v):v;
const team=()=>({flex:true,workers:[],next:1,served:{},wait:{},delay:{},service:{},officeNext:0});
export function newWorker(p,name,wage=28){
 const r=p.shop.personnel;
 if(r.workers.length>=250)throw Error('This shift already has 250 employees.');
 const w={id:r.next++,name:name||nextName(r.workers),wage,all:false,tasks:[],time:timer(),...rest()};
 r.workers.push(w);
 return w
}
export function onePerson(p){
 const r=p.shop.personnel=team();
 p.shop.postStaff={};
 const w=newWorker(p);
 w.all=true;
 reconcile(p);
 return r
}

// Import legacy names and wages once, including department positions.
// Explicit lists never silently acquire new cells. Only "all" opts in.
export function taskRoster(p,convertedIds){
 const s=p.shop;
 if(s.personnel?.flex)return s.personnel;
 const previous=shiftRoster(p),priorNext=s.personnel?.next||1,r=s.personnel=team(),jobs=tasksFor(p);
 const keys=jobs.map(t=>t.key),taken=new Set();
 r.next=Math.max(priorNext,...previous.filter(w=>typeof w.id==='number').map(w=>w.id+1));
 for(const old of previous){
   const k=old.key;
   const allowed=key=>old.dedicated?old.home===key:!old.stations?.length||old.home===key||old.stations.includes(key);
   const tasks=keys.filter(key=>{
     if(k!=null){
       if(key===k)return true;
       if(k==='pack')return String(key).startsWith('pack:');
       if(String(k).startsWith('qc:')&&k!=='qc:0')return String(key).startsWith('round:');
       if(String(k).startsWith('support:'))return /^(bar|coolant):/.test(key);
       return typeof k==='number'&&(key==='bar:'+k||key==='coolant:'+k)
     }
     if(key==='saw')return old.skills.includes('saw')&&allowed(key);
     const id=typeof key==='number'?key:+key.split(':')[1];
     const m=p.bays.find(b=>b.id===id);
     return !!m&&(key===id||key==='bar:'+id||key==='coolant:'+id)&&old.skills.includes(m.kind)&&allowed(id)
   });
   const w={id:typeof old.id==='number'?old.id:r.next++,name:old.name,wage:old.wage,variant:old.variant,
     tasks,time:timer(),all:false,...rest()};
   if(old.id!==w.id)convertedIds?.set(old.id,w.id);
   const map=v=>tasks.includes(v)?v:tasks.includes('bar:'+v)?'bar:'+v:null;
   const at=k!=null?map(k)??tasks[0]:map(old.at);
   const to=k==null?map(old.to):null;
   if(to!=null&&old.travel>old.walk&&to!==at&&!taken.has(to)){
     Object.assign(w,{at,to,walk:old.walk,travel:old.travel});taken.add(to)
   }else if(at!=null&&!taken.has(at)){w.at=at;taken.add(at)}
   r.workers.push(w)
 }
 delete s.shipping.packer;
 s.postStaff={};
 reconcile(p,jobs);
 return r
}
export function reconcile(p,jobs=tasksFor(p)){
 const s=p.shop,r=s.personnel,keys=jobs.map(t=>t.key),valid=new Set(keys);
 const reserved=new Set();
 let desks;
 for(const w of r.workers){
   w.tasks=w.all?keys.slice():w.tasks.filter(k=>valid.has(k));
   w.dedicated=w.tasks.length===1;
   w.home=w.dedicated?w.tasks[0]:null;
   // A new cell can issue paperwork before its operator and stock are
   // assigned. Until the first step, the employee is still at the source.
   // Reconsider desk trips after floor calls without losing that position.
   if(isOffice(w.to)&&!w.walk)Object.assign(w,{to:null,travel:0});
   if(w.to!=null&&!w.tasks.includes(w.to)||w.at!=null&&!valid.has(w.at)||
       w.to==null&&w.at!=null&&!w.tasks.includes(w.at))Object.assign(w,rest());
   let key=w.to??w.at;
   if(isOffice(key)){
     desks??=officeCount(p);
     key=desks?'desk:'+deskIndex(key,desks):null;
     if(key==null)Object.assign(w,rest())
   }
   if(key!=null&&reserved.has(key))Object.assign(w,rest());
   else if(key!=null)reserved.add(key)
   if(w.stop&&((w.to==null&&w.at!==w.stop.id)||!valid.has(w.stop.id)))delete w.stop;
   if(w.pick&&w.to!==w.pick.id)delete w.pick;
   if(w.localRound&&!String(w.at).startsWith('round:'))delete w.localRound;
   if(w.nextLocalRound&&!String(w.to).startsWith('round:'))delete w.nextLocalRound
 }
 for(const obj of [r.wait,r.delay,r.service])for(const k of Object.keys(obj))if(!valid.has(taskKey(k)))delete obj[k];
 s.support=0;
 s.line.driver=coversPost(s,'driver');
 s.line.packer=keys.some(k=>String(k).startsWith('pack:')&&coversPost(s,k));
 s.line.sharedPacker=false;
 s.shipping.sorter.assigned=coversPost(s,'sort');
 s.qc.people=Math.min(1+p.bays.length,Math.max(1,r.workers.filter(w=>w.tasks.some(k=>/^(qc:0|round:)/.test(k))).length));
 for(const m of p.bays)m.finishing.forEach((f,j)=>{if(f?.staffed)f.assigned=coversPost(s,'finish:'+m.id+':'+j)});
 return jobs
}

function invalid(){throw Error('Invalid personnel assignments or time records.')}
const seconds=value=>Number.isFinite(value)&&value>=0&&value<=1e15?value:invalid();
function readTimes(source={}){
 if(!source||typeof source!=='object'||Array.isArray(source))invalid();
 const output={};
 for(const [k,v] of Object.entries(source)){
   if(!validKey(taskKey(k)))invalid();
   output[k]=seconds(v)
 }
 return output
}
const validKey=k=>isOffice(k)||Number.isSafeInteger(k)&&k>0&&k<=1e8||typeof k==='string'&&
 /^(?:driver|sort|saw|qc:0|pack:outside|(?:bar|round|coolant|pack|cart):\d{1,9}|finish:\d{1,9}:\d)$/.test(k);
export function readTaskRoster(a,p){
 if(!Array.isArray(a.workers)||a.workers.length>250||!Number.isSafeInteger(a.next)||a.next<1||a.next>1e9)invalid();
 const r=p.shop.personnel=team();
 r.next=a.next;r.wait=readTimes(a.wait);r.delay=readTimes(a.delay);r.service=readTimes(a.service);
 r.officeNext=seconds(a.officeNext??0);
 for(const v of a.workers){
   if(!v||!Number.isSafeInteger(v.id)||v.id<1||v.id>=r.next||
     typeof v.name!=='string'||!v.name.trim()||v.name.length>36||/[\x00-\x1f<>]/.test(v.name)||
     !Number.isFinite(v.wage)||v.wage<0||v.wage>1e12||
     r.workers.some(w=>w.id===v.id||w.name.toLowerCase()===v.name.trim().toLowerCase())||
     typeof v.all!=='boolean'||!Array.isArray(v.tasks)||v.tasks.length>256||
     v.tasks.some(k=>!validKey(k))||new Set(v.tasks).size!==v.tasks.length||
     v.at!==null&&!validKey(v.at)||v.to!==null&&!validKey(v.to))invalid();
   const {id,wage,at,to}=v,walk=seconds(v.walk),travel=seconds(v.travel);
   if(to===null?walk||travel:at===to||walk>=travel||travel>1000)invalid();
   const t=v.time||timer(),time={work:seconds(t.work),walk:seconds(t.walk),idle:seconds(t.idle),by:readTimes(t.by)};
   const w={id,name:v.name.trim(),wage,all:v.all,tasks:v.tasks.slice(),at,to,walk,travel,time};
   for(const key of ['stop','pick'])if(v[key]!=null){
     const {id,x}=v[key];
     if(!Number.isSafeInteger(id)||!Number.isFinite(x)||Math.abs(x)>30)invalid();
     if(p.bays.some(m=>m.id===id&&!m.auto&&!roundStock(m)))w[key]={id,x}
   }
   if(Number.isInteger(v.variant)&&v.variant>=0&&v.variant<1e4)w.variant=v.variant;
   if(v.arrived===true)w.arrived=true;
   if(v.localRound===true)w.localRound=true;
   if(v.nextLocalRound===true)w.nextLocalRound=true;
   if(v.officeIdle!=null)w.officeIdle=seconds(v.officeIdle);
   r.workers.push(w)
 }
 reconcile(p)
}
