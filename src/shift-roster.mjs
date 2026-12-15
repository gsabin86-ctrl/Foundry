import {manualPosts,sorterStaffed} from './shipping.mjs';
import {onShift} from './shift.mjs';

// Machinists can walk between stations. Department positions are fixed to
// their work area. Both get persistent identities in the same shift list.
const given=['Maya','Luis','Jordan','Kai','Renee','Victor','Nia','Devin','Alex','Emma'];
const family=['Chen','Ruiz','Reed','Patel','Brooks','Hayes','Walker','Kim','Lee','Rivera'];
export function nextName(workers){
 const taken=new Set(workers.map(w=>w.name.toLowerCase()));
 for(let i=0;;i++){
   const name=given[i%10]+' '+family[(i+Math.floor(i/10))%10]+(i>=100?' '+(1+Math.floor(i/100)):'');
   if(!taken.has(name.toLowerCase()))return name
 }
}
export const shiftRoster=p=>[...(p.shop.personnel?.workers||[]),...Object.values(p.shop.postStaff||{})];

// Cost projections, live payroll, and the roster use the same assignments.
// A preview of edits must not change anyone's name or saved position.
function positions(p,post){
 const s=p.shop,l=s.line;
 if(!s.personnel){
   for(const m of p.bays)if(!m.auto&&m.stock.operator)post(m.id,m.wage);
   if(l.saw&&l.attendant)post('saw',l.sawWage)
 }
 for(let i=0;i<s.qc.people;i++)post('qc:'+i,s.qc.wage);
 if(s.truck==='staffed'&&l.driver)post('driver',s.driver);
 if(l.packer){
   const desks=manualPosts(p);
   if(l.sharedPacker&&desks.length)post('pack',l.packWage);
   else for(const key of desks)post(key,l.packWage)
 }
 if(sorterStaffed(s.shipping))post('sort',s.shipping.sorter.wage);
 for(const m of p.bays)m.finishing?.forEach((f,j)=>{
   if(f?.staffed&&f.assigned)post('finish:'+m.id+':'+j,f.wage)
 });
 for(let i=0;i<s.support;i++)post('support:'+i,s.supervisor);
}

export function shiftTotals(p){
 let count=0,pay=0;
 function add(key,wage){count++;pay+=wage}
 positions(p,add);
 for(const w of p.shop.personnel?.workers||[])add(w.id,w.wage);
 return {count,pay}
}

// Only a staffing/layout change can add a post. Rendering can look up an
// employee but cannot create one. Older saves retain their paid positions.
export function syncShift(p,previous=p.shop.postStaff){
 const s=p.shop,people=[...(s.personnel?.workers||[])],jobs=[];
 positions(p,(key,wage)=>jobs.push({key,wage}));
 // Keep the lead packer when switching between shared and separate posts.
 const first=jobs.find(w=>String(w.key).startsWith('pack'));
 const lead=first?.key==='pack'?Object.entries(previous||{}).find(([k])=>k.startsWith('pack:'))?.[1]:previous?.pack;
 // Reserve all existing names first. A new earlier station must never
 // rename the people already on this shift.
 for(const w of jobs){
   const old=previous?.[w.key]??(w===first?lead:null);
   w.id='post:'+w.key;
   if(!old)continue;
   if(typeof old.name!=='string'||!old.name.trim()||old.name.length>36||/[\x00-\x1f<>]/.test(old.name)||
     people.some(v=>v.name.toLowerCase()===old.name.trim().toLowerCase()))throw Error('Invalid or duplicate staff name.');
   w.name=old.name.trim();
   if(Number.isInteger(old.variant)&&old.variant>=0&&old.variant<10000)w.variant=old.variant;
   people.push(w)
 }
 for(const w of jobs){
   if(!w.name){w.name=nextName(people);people.push(w)}
   if(w.variant==null){
     let n=0;
     while(people.some(v=>(v.variant??v.id)===n))n++;
     w.variant=n
   }
 }
 s.postStaff=Object.fromEntries(jobs.map(w=>[w.key,w]));
 return s.postStaff
}
export function workerFor(p,key){
 const s=p?.shop;
 if(!s||!onShift(s))return;
 if(s.personnel&&(key==='saw'||typeof key==='number'))
   return s.personnel.workers.find(w=>w.at===key&&w.to==null);
 return s.postStaff?.[key]
}
