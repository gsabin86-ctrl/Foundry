import {enablePersonnel,disablePersonnel,assignCrew,hire,editWorker,dismiss,suggestName,stations,operatorAt,eligible,crewNeeded} from './personnel.mjs';
import {money,steps} from './ops.mjs';
import {shiftRoster,syncShift} from './shift-roster.mjs';
import {barRobot} from './handling.mjs';
import {manualStaging,packerCount,manualPosts,packerPost,seatedPacker} from './shipping.mjs';
import {tag} from './shop.mjs';
import {onShift} from './materials.mjs';
import {isCareer} from './management.js';

const $=id=>document.getElementById(id);
const text=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const skills={swiss:'Swiss',turn:'Turning center',mill:'Vertical mill',five:'5-axis mill',saw:'Bandsaw'};
const stationKey=v=>v==='saw'?v:v?Number(v):null;
function initials(name){
 const words=name.trim().split(/\s+/);
 return (words[0][0]+(words.length>1?words.at(-1)[0]:'')).toUpperCase()
}
function department(p,w){
 const s=p.shop,[role,id,j]=w.key.split(':');
 const machine=p.bays.find(m=>m.id===+id);
 const bench=key=>{
   const lane=p.bays.find(m=>'pack:'+m.id===key);
   return key==='pack:outside'?'Outside processing':lane?tag(lane)+' customer orders':'Previous orders'
 };
 if(role==='driver')return ['Forklift operator','Receiving, material deliveries, scrap and truck loading',s,'driver'];
 if(role==='qc')return [+id?'In-process inspector':'Final QC inspector',+id?'Production floor rounds':'Inspection room · final release before shipping',s.qc,'wage','QC'];
 if(role==='sort')return ['Shipping clerk','Sort sealed cartons by work order for pickup',s.shipping.sorter,'wage'];
 if(role==='finish')return [steps[machine.route[j]].name,tag(machine)+' · Finishing station '+(+j+1),machine.finishing[j],'wage'];
 if(role==='pack')return ['Packaging',id?bench(w.key):manualPosts(p).map(bench).join(' · '),s.line,'packWage','packing'];
 return ['Support crew','Bar carts and magazine loading',s,'supervisor','support']
}
function trade(w){
 if(w.skills.includes('swiss')&&w.skills.length===1)return 'Swiss';
 if(w.skills.includes('mill')&&w.skills.every(t=>['mill','five','saw'].includes(t)))return 'Milling';
 return w.skills.length===1?skills[w.skills[0]]:'Machinist'
}
export function stationLabel(p,id){
 const s=p.shop,r=s.personnel;
 if(!r)return 'Assign an operator';
 if(!onShift(s))return 'Off shift';
 const worker=operatorAt(s,id),heading=r.workers.find(w=>w.to===id);
 if(worker)return worker.name+' · '+(worker.dedicated?'Dedicated':'Floater');
 if(heading)return heading.name+' · '+Math.ceil(heading.travel-heading.walk)+' s away';
 const station=stations(p).find(t=>t.id===id);
 if(!r.workers.some(w=>eligible(w,station)))return station?.auto&&s.support?'Support crew':'Unassigned';
 return crewNeeded(p,id)?'Waiting for shared operator':'On call'
}
// Use an isolated draft for the entire shift. Save once so that undo
// restores the roster, pay and work in progress as a single operation.
export function roster(ctx,focus){
 const {icon,pop,change}=ctx;
 const p=structuredClone(ctx.plan),s=p.shop,started=!!s.personnel;
 const r=enablePersonnel(p),slots=stations(p),min=isCareer(p)?15:1;
 syncShift(p);
 const all=()=>shiftRoster(p);
 const home=k=>slots.find(t=>t.id===k);
 const label=k=>home(k)?.label??'Available';
 const location=t=>t.label+(t.skill==='saw'?'':' · '+skills[t.skill]+(t.auto?' · Bar loading':''));
 const selected=home(focus);
 const current=operatorAt(s,focus)||r.workers.find(w=>w.home===focus||w.to===focus);
 let id=(current||all()[0])?.id;
 const chosen=()=>all().find(w=>w.id===id);
 const status=w=>!onShift(s)?'Off shift':w.to!=null?'Walking to '+label(w.to)+' · '+Math.ceil(w.travel-w.walk)+' s':
   w.at==null?'Available':label(w.at)+(crewNeeded(p,w.at)?' · Working':' · Ready');
 const body=`<section id="roster">
   <div class="rosterIntro">Everyone assigned to a shift is listed here. Select a name to edit pay or coverage. The same positions repeat across your ${s.shifts} scheduled ${s.shiftHours}-hour shift${s.shifts>1?'s':''}.</div>
   <div id="crewTotal"></div>
   <div class="rosterGrid">
     <div class="rosterRail"><div class="between"><b>Shift roster</b><button type="button" class="lightBtn" id="newWorker">${icon('Plus')} Hire</button></div>
       <div id="workers"></div>
     </div>
     <div id="crewEdit"></div>
   </div>
   <div id="crewNotice" role="alert" hidden></div>
   <div class="stationHeading">Machine &amp; saw coverage <small>· select a station to assign</small></div>
   <div id="crewAssignment" hidden></div>
   <div id="crewStations"></div>
   ${started?'<details><summary>Use simple staffing</summary><p>Return to on/off assignment by station. This resets machinist names, skills and shared assignments. Department staff stay on the roster. Undo is available.</p><button type="button" id="simpleCrew">Switch to simple staffing</button></details>':''}
 </section>`;
 pop('Personnel',body,'Save team',()=>{
   if(!saveWorker())return false;
   assignCrew(p);
   return change(p,ctx.id)
 });
 $('modal').scrollTop=0;
 function error(msg){
   const el=$('crewNotice');el.textContent=msg||'';el.hidden=!msg;
   if(msg)el.scrollIntoView({block:'nearest'});
   return false
 }
 function saveWorker(){
   error('');
   const w=chosen();
   if(!w)return true;
   if(w.key){
     const name=$('workerName').value.trim(),wage=+$('workerRate').value;
     if(!name||/[\x00-\x1f<>]/.test(name)||name.length>36)return error('Enter a name of 1 to 36 characters.');
     if(all().some(v=>v.id!==id&&v.name.toLowerCase()===name.toLowerCase()))return error('That name is already on this shift.');
     if(!$('workerRate').checkValidity())return error('Enter a valid hourly rate.');
     const [,,owner,rate]=department(p,w);
     if(wage!==w.wage&&!Number.isInteger(wage))return error('Use a whole hourly rate.');
     w.name=name;owner[rate]=wage;syncShift(p);
     return true
   }
   const spec=fields();
   if(!spec.dedicated&&$('limitCrew').checked&&!spec.stations.length)
     return error('Pick a station for this floater or turn off the station limit.');
   try{editWorker(p,id,spec);return true}catch(e){return error(e.message)}
 }
 function fields(){
   const list=k=>Array.from($('crewEdit').querySelectorAll('input[name="'+k+'"]:checked')).map(el=>el.value);
   return {name:$('workerName').value.trim(),wage:+$('workerRate').value,
     skills:list('trade'),dedicated:$('dedicated').checked,home:stationKey($('workerHome').value),
     stations:$('limitCrew').checked?list('post').map(stationKey):[]}
 }
 function summary(){
   const team=all(),pay=team.reduce((n,w)=>n+w.wage,0);
   const needsStaff=t=>!t.auto||!s.support&&!barRobot(p.bays.find(m=>m.id===t.id));
   const gaps=slots.filter(t=>needsStaff(t)&&!r.workers.some(w=>eligible(w,t))).length+
     Number(s.truck==='staffed'&&!s.line.driver)+Number(manualStaging(s.shipping)&&!s.shipping.sorter.assigned)+
     (s.line.packer?0:packerCount(p))+p.bays.reduce((n,m)=>n+m.finishing.filter(f=>f?.staffed&&!f.assigned).length,0);
   $('crewTotal').innerHTML=[
     ['People per shift',team.length],['Floaters',r.workers.filter(w=>!w.dedicated).length],
     ['Team per day',money(pay*s.shiftHours*s.shifts)],['Uncovered posts',gaps]
   ].map(([k,v],i)=>`<div><small>${k}</small><b class="${i===3&&v?'needsCrew':''}">${v}</b></div>`).join('');
   $('crewStations').innerHTML=slots.map(t=>{
     const present=operatorAt(s,t.id),enRoute=r.workers.find(w=>w.to===t.id),worker=present||enRoute;
     const pool=r.workers.filter(w=>eligible(w,t));
     const title=worker?(enRoute?'Incoming · ':'')+worker.name:pool.length===1?pool[0].name+' · Shared':
       pool.length?pool.length+' qualified':needsStaff(t)?'Unassigned':barRobot(p.bays.find(m=>m.id===t.id))?'Automated':'Support crew';
     return `<button type="button" data-post="${t.id}" class="${!worker&&!pool.length&&needsStaff(t)?'openPost':''}" title="${location(t)}">
       <strong>${t.label}${t.auto?' · Loader':''}</strong><span>${text(title)}</span></button>`
   }).join('')||'<small>Install a staffed machine, bar feeder or saw to add a station.</small>';
   for(const el of $('crewStations').children)if(el.dataset.post)el.onclick=()=>{
     if(!saveWorker())return;
     const k=stationKey(el.dataset.post),w=r.workers.find(a=>a.home===k&&a.dedicated)||operatorAt(s,k)||r.workers.find(a=>a.to===k);
     if(w){id=w.id;render();$('crewEdit').scrollIntoView({block:'nearest'})}
     else assignTo(home(k))
   };
   $('newWorker').disabled=r.workers.length>=50;
   $('workers').innerHTML=team.map(w=>`<button type="button" data-person="${w.id}" aria-pressed="${w.id===id}">
     <i>${text(initials(w.name))}</i><span><b>${text(w.name)}</b><small>${text(w.key?department(p,w)[0]+(onShift(s)?'':' · Off shift'):trade(w)+' · '+status(w))}</small></span>
   </button>`).join('')||'<p>Hire your first machinist.</p>';
   for(const btn of $('workers').children)if(btn.dataset.person)btn.onclick=()=>{
     if(!saveWorker())return;
     id=team.find(w=>String(w.id)===btn.dataset.person).id;render()
   }
 }
 function assignTo(t){
   const el=$('crewAssignment');
   const trained=r.workers.filter(w=>w.skills.includes(t.skill));
   el.hidden=false;
   el.innerHTML='<b>'+location(t)+'</b><div>'+
     (trained.length?'<select id="assignPost" aria-label="Choose a qualified machinist">'+trained.map(w=>
       '<option value="'+w.id+'">'+text(w.name)+' · '+(w.dedicated?'Move from '+label(w.home):'Floater')+'</option>').join('')+
       '</select><button type="button" id="postHere">Dedicate</button>':'<span>No one trained yet</span>')+
     '<button type="button" id="hireHere">Hire here</button><button type="button" id="closePost" aria-label="Cancel station assignment">'+icon('X')+'</button></div>';
   $('hireHere').onclick=()=>{if(saveWorker())add(t)};
   $('closePost').onclick=()=>el.hidden=true;
   if(trained.length)$('postHere').onclick=()=>{
     if(!saveWorker())return;
     try{
       const worker=editWorker(p,+$('assignPost').value,{home:t.id,dedicated:true});
       id=worker.id;render()
     }catch(ex){error(ex.message)}
   };
   el.scrollIntoView({block:'nearest'})
 }
 function assignments(homeId,allowed){
   const data=fields(),posts=slots.filter(t=>data.skills.includes(t.skill));
   const available=posts.filter(t=>!data.dedicated||!r.workers.some(w=>w.id!==id&&w.dedicated&&w.home===t.id));
   const selected=available.find(t=>t.id===homeId)??(data.dedicated?available[0]:null);
   $('workerHome').innerHTML=(data.dedicated?available.length?'':'<option value="">No open qualified station</option>':'<option value="">No preference</option>')+
     available.map(t=>`<option value="${t.id}" ${t===selected?'selected':''}>${location(t)}</option>`).join('');
   $('homeTitle').textContent=data.dedicated?'Dedicated station':'Preferred station';
   $('workerNote').textContent=data.dedicated?'Stays at this post between cycles.':selected?
    'Returns here first. Helps at other eligible stations when idle.':'Covers calls between cycles. Travel takes time, and only one station can be covered at once.';
   $('crewLimits').hidden=data.dedicated||!posts.length;
   $('crewPosts').hidden=!$('limitCrew').checked;
   $('crewPosts').innerHTML=posts.map(t=>`<label title="${location(t)}"><input type="checkbox" name="post" value="${t.id}" ${allowed.includes(t.id)||selected===t?'checked':''} ${selected===t?'disabled':''}>${t.label}</label>`).join('')
 }
 function add(t){
   try{
     const w=hire(p,{name:suggestName(p),wage:28,skills:t?[t.skill]:Object.keys(skills),
       dedicated:!!t,home:t?.id??null,stations:[]});
     id=w.id;render();$('workerName').select()
   }catch(e){error(e.message)}
 }
 function render(){
   error('');$('crewAssignment').hidden=true;summary();
   const el=$('crewEdit'),w=chosen();
   el.onchange=null;
   if(w?.key){
     const [role,area,owner,rate,group]=department(p,w);
     const shared=group&&Object.values(s.postStaff).some(other=>other!==w&&department(p,other)[2]===owner);
     const travel=w.key==='pack'&&onShift(s)?(seatedPacker(p)?'At ':'Walking to ')+
       (packerPost(p)==='pack:outside'?'outside processing':'customer packing'):'';
     el.innerHTML=`<div class="crewFields">
       <div><label for="workerName">Name</label><input id="workerName" required maxlength="36" value="${text(w.name)}"></div>
       <div><label for="workerRate">Pay ($/hr)</label><input id="workerRate" type="number" min="${Math.min(min,w.wage)}" max="${Math.max(150,w.wage)}" step="any" required value="${w.wage}"></div>
       </div>
       <div class="departmentAssignment"><strong>${text(role)}</strong><p>${text(area)}</p>
       <small>${!onShift(s)?'Off shift':travel||'Dedicated to this department'}</small></div>
       <p>${shared?'The hourly rate applies to all '+group+' staff. ':''}Use Staff &amp; costs to change the number of people assigned.</p>
       <button id="managePosts" type="button" class="lightBtn">Save and open Staff &amp; costs ${icon('ChevronRight')}</button>`;
     el.onchange=()=>{if(saveWorker())summary()};
     $('managePosts').onclick=()=>{if(saveWorker()&&change(p,ctx.id))ctx.panel('crew')};
     return
   }
   if(!w){
     el.innerHTML='<div class="crewEmpty">'+icon('CircleUserRound')+'<b>No machinists on this shift</b><p>Hire a machinist or select an open post below. Automated mills can run without a dedicated operator.</p></div>';
     return
   }
   el.innerHTML=`<div class="crewFields">
     <div><label for="workerName">Name</label><input id="workerName" type="text" required maxlength="36" value="${text(w.name)}"></div>
     <div><label for="workerRate">Pay ($/hr)</label><input type="number" id="workerRate" required min="${min}" max="150" step="1" value="${w.wage}"></div>
   </div>
   <div class="crewHead"><strong>Skills</strong><button type="button" id="allTrades">Select all</button></div>
   <div class="skillPicks">${Object.entries(skills).map(([key,name])=>`<label><input type="checkbox" name="trade" value="${key}" ${w.skills.includes(key)?'checked':''}>${name}</label>`).join('')}</div>
   <div class="crewChoices">
     <label><input type="radio" name="duty" id="dedicated" ${w.dedicated?'checked':''}>Dedicated</label>
     <label><input type="radio" name="duty" id="floater" ${w.dedicated?'':'checked'}>Floater</label>
   </div>
   <label for="workerHome" id="homeTitle">Station</label><select id="workerHome"></select>
   <p id="workerNote"></p>
   <div id="crewLimits">
     <label class="check"><input id="limitCrew" type="checkbox" ${w.stations.length?'checked':''}>Limit to selected stations</label>
     <div class="skillPicks" id="crewPosts"></div>
   </div>
   <div class="crewHead"><small>${money(w.wage*s.shiftHours)} per shift</small>
     <button type="button" id="removeWorker">${icon('Trash2')} Remove</button></div>`;
   assignments(w.home,w.stations);
   el.onchange=e=>{
     if(e.target.name!=='post'&&!['workerName','workerRate'].includes(e.target.id)){
       const f=fields();
       assignments(f.home,f.stations)
     }
     if(saveWorker())summary()
   };
   $('allTrades').onclick=()=>{
     el.querySelectorAll('[name=trade]').forEach(c=>c.checked=true);
     $('workerHome').dispatchEvent(new Event('change',{bubbles:true}))
   };
   $('workerRate').oninput=()=>{
     el.querySelector('.crewHead small').textContent=money(+$('workerRate').value*s.shiftHours)+' per shift'
   };
   $('removeWorker').onclick=()=>{dismiss(p,id);id=all()[0]?.id;render()}
 }
 $('newWorker').onclick=()=>{if(saveWorker())add()};
 if(started)$('simpleCrew').onclick=()=>{
   disablePersonnel(p);if(change(p,ctx.id))$('modal').close()
 };
 render();
 if(selected&&!current)assignTo(selected)
}
