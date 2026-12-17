import {assignCrew,operatorAt,eligible,stations,crewNeeded} from './personnel.mjs';
import {money} from './ops.mjs';
import {onShift} from './materials.mjs';
import {isCareer} from './management.js';
import {tasksFor,taskRoster,newWorker,taskKey,timer} from './task-catalog.mjs';
import {taskDemand} from './task-dispatch.mjs';
import {crewStatus} from './crew-status.mjs';
import {isOffice,officeReport} from './office.mjs';

const $=id=>document.getElementById(id);
const text=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function initials(name){
 const words=name.trim().split(/\s+/);
 return (words[0][0]+(words.length>1?words.at(-1)[0]:'')).toUpperCase()
}

export function stationLabel(p,id){
 const s=p.shop,r=s.personnel;
 if(!r)return 'Assign an operator';
 if(!onShift(s))return 'Off shift';
 if(r.flex){
   const cell=tasksFor(p).filter(t=>t.cell===id);
   const k=cell.find(t=>t.key===id||t.key==='bar:'+id)?.key;
   if(k==null)return 'Cell responsibilities';
   const here=operatorAt(s,k),next=r.workers.find(w=>w.to===k);
   if(here)return here.name+' · '+(taskDemand(p,k)?'Working':'Ready');
   if(next)return next.name+' · '+Math.ceil(next.travel-next.walk)+' s away';
   const trained=r.workers.filter(w=>w.tasks.includes(k));
   return trained.length?trained.length+' assigned · '+(taskDemand(p,k)?'Waiting':'On call'):'Unassigned'
 }
 const worker=operatorAt(s,id),heading=r.workers.find(w=>w.to===id);
 if(worker)return worker.name+' · '+(worker.dedicated?'Dedicated':'Floater');
 if(heading)return heading.name+' · '+Math.ceil(heading.travel-heading.walk)+' s away';
 const station=stations(p).find(t=>t.id===id);
 if(!r.workers.some(w=>eligible(w,station)))return station?.auto&&s.support?'Support crew':'Unassigned';
 return crewNeeded(p,id)?'Waiting for shared operator':'On call'
}

function duration(n=0){
 n=Math.round(n);
 return n<60?n+'s':n<3600?Math.floor(n/60)+'m '+n%60+'s':Math.floor(n/3600)+'h '+Math.floor(n%3600/60)+'m'
}
function timeStrip(t){
 const total=t.work+t.walk+t.idle;
 return '<span class="timeStrip" aria-hidden="true">'+['work','walk','idle'].map(k=>'<span style="width:'+(total?100*t[k]/total:0)+'%"></span>').join('')+'</span>'
}
function timeCard(t){
 return '<div class="timeLine">'+['work','walk','idle'].map((k,i)=>
   '<div><small>'+['Working','Walking','Idle'][i]+'</small><b>'+duration(t[k])+'</b></div>').join('')+
   '</div>'+timeStrip(t)
}

// Personnel is a single undoable draft. The simulation pauses while the dialog is open.
export function roster(ctx,focus){
 const {icon,pop,change}=ctx,p=structuredClone(ctx.plan),s=p.shop;
 // Older department posts have string IDs. Resolve the person on the draft
 // as those posts acquire numeric roster IDs, without changing the shop.
 const converted=new Map(),r=taskRoster(p,converted),jobs=tasksFor(p),min=isCareer(p)?15:1;
 const resolve=key=>converted.get(key)??key;
 const person=focus?.workerId!=null?r.workers.find(w=>w.id===resolve(focus.workerId)):null;
 if(focus?.workerId!=null&&!person)return;
 const groups=new Map();
 for(const job of jobs){
   if(!groups.has(job.group))groups.set(job.group,[]);
   groups.get(job.group).push(job)
 }
 const station=k=>jobs.find(t=>t.key===k)?.title||'';
 const first=jobs.find(t=>focus!=null&&(t.cell===focus||t.key===focus));
 const officeFocus=focus==='offices'||isOffice(focus);
 const areaKey=t=>isOffice(t.key)?'offices':t.cell??'shop';
 let area=officeFocus?'offices':first?.cell!=null?String(first.cell):'';
 let id=(person||r.workers.find(w=>focus==='offices'?w.tasks.some(isOffice):w.tasks.includes(first?.key))||r.workers[0])?.id;
 const chosen=()=>r.workers.find(w=>w.id===id);
 const staff=k=>r.workers.filter(w=>w.tasks.includes(k));
 // A draft is a clone and does not own the current transfer. Read the
 // live handoff once on opening, before any edits to the paused shift.
 const live=new Map(crewStatus(ctx.plan).workers.map(w=>[resolve(w.id),w]));
 function status(w){
   const now=live.get(w.id);
   if(now)return (now.watching?'Available · ':'')+now.activity+(now.eta?' · '+now.eta+' s':'');
   return !onShift(s)?'Off shift':w.to!=null?'Walking to '+station(w.to)+' · '+Math.ceil(w.travel-w.walk)+'s':
     w.at==null?'Available':(taskDemand(p,w.at)?'Working · ':'Idle · ')+station(w.at)
 }
 const count=w=>w.tasks.length+(w.tasks.length===1?' task':' tasks');
 const body=`<section id="roster" class="${person?'personCard':''}">
   ${person?`<div id="workerOverview">
     <i>${text(initials(person.name))}</i>
     <div><strong>${text(person.name)}</strong><small>${text(status(person))}</small></div>
     <button type="button" id="showRoster">All staff</button>
   </div>`:''}
   <div class="rosterIntro">Select a person and check the tasks they can cover. They finish one job and walk to the next. Each person earns one hourly rate across all tasks.${ctx.plan.shop.personnel?.flex?'':' Save team to start tracking time on this layout.'}</div>
   <div id="crewTotal"></div>
   <details id="officeLoad" ${officeFocus?'open':''}>
     <summary></summary>
     <div id="officeRows"></div>
     <small>Open jobs, routing steps, purchase orders and shipping lots generate paperwork each staffed hour. Cross-trained staff wait for a full idle minute before leaving the floor. Unfinished paperwork carries over between shifts.</small>
   </details>
   <div class="rosterGrid">
     <div class="rosterRail">
       <div class="between"><b>Shift roster</b><button type="button" class="lightBtn" id="newWorker">${icon('Plus')} Hire</button></div>
       <div id="workers"></div>
       <details id="teamTools"><summary>Shift options</summary>
        <p>Keep only the selected person and assign them every task. Save team to apply.</p>
        <button type="button" class="lightBtn" id="soloCrew">One-person shift</button>
        <p>Start a fresh comparison for everyone. Pay and production totals stay intact.</p>
        <button type="button" class="lightBtn" id="resetCrewTime">Reset time records</button>
       </details>
     </div>
     <div id="crewEdit"></div>
   </div>
   <div id="crewNotice" role="alert" hidden></div>
   <small>Times cover staffed hours (${s.shifts} × ${s.shiftHours} h). Watching counts as idle time.<span class="teamGuide"> Operators can handle parts and other assigned tasks during a cut. Wait tracks how long a task went unattended. Switch automated stations to manual to assign them.</span>${person&&!ctx.plan.shop.personnel?.flex?' Save to start tracking time on this layout.':''}</small>
 </section>`;
 pop('Personnel',body,person?'Save changes':'Save team',()=>{
   if(!saveWorker())return false;
   assignCrew(p);
   return change(p,ctx.id)
 });
 if(person)$('showRoster').onclick=()=>{
   if(!saveWorker())return;
   $('roster').classList.remove('personCard');
   $('modalActions').querySelector('.primary').textContent='Save team';
   render();
   const selected=$('workers').querySelector('[aria-pressed=true]');
   selected.focus({preventScroll:true});
   selected.scrollIntoView({block:'nearest'})
 };
 // Viewing a shift is read-only, including in older shops. Once the player
 // edits the draft, leave through the same validated save as "Save team".
 const shift=document.createElement('button');
 shift.id='showShift';shift.type='button';
 shift.innerHTML=icon('CircleUserRound')+'<span>Live shift</span>';
 $('closeModal').before(shift);
 let edited=false;
 function dirty(){
   edited=true;
   shift.lastElementChild.textContent='Save & view shift'
 }
 $('roster').addEventListener('input',e=>{if(e.target.id!=='crewArea')dirty()});
 $('roster').addEventListener('click',e=>{
   if(e.target.closest('#newWorker,#resetCrewTime,#soloCrew,#removeWorker,#clearTasks,.taskGroup button'))dirty()
 });
 shift.onclick=()=>{
   if(edited)$('form').requestSubmit();
   else $('modal').close();
   if(!$('modal').open)ctx.showShift()
 };
 function error(msg){
   const el=$('crewNotice');el.textContent=msg||'';el.hidden=!msg;
   if(msg)el.scrollIntoView({block:'nearest'});
   return false
 }
 function saveWorker(){
   const w=chosen();error();
   if(!w)return true;
   const name=$('workerName').value.trim(),wage=+$('workerRate').value;
   if(!name||name.length>36||/[\x00-\x1f<>]/.test(name))return error('Enter a name of 1 to 36 characters.');
   if(r.workers.some(other=>other!==w&&other.name.toLowerCase()===name.toLowerCase()))return error('That name is already on this shift.');
   if(wage!==w.wage&&(!Number.isInteger(wage)||wage<min||wage>150))return error('Use a whole hourly rate from $'+min+' to $150.');
   Object.assign(w,{name,wage});
   return true
 }
 function officeTotals(){
   const {desks,rows,demand,pending,overload}=officeReport(p);
   const minutes=v=>v<1e-6?'0m':duration(60*v);
   const load=$('officeLoad');
   const warning=!desks?'No desk space':overload?'Short '+minutes(overload)+'/h':pending>demand+1e-6?'Backlog':'';
   load.classList.toggle('needsCrew',!!warning);
   load.querySelector('summary').textContent='Office · '+desks+(desks===1?' desk':' desks')+' · '+minutes(demand)+'/h · '+minutes(pending)+' left'+(warning?' · '+warning:'');
   $('officeRows').innerHTML='<b>Assignments</b><b>Per hour</b><b>Queue</b>'+rows.map(row=>{
     const names=row.staff.map(w=>w.name).join(', ');
     return '<span>'+row.label+'<small>'+text(names||'Unassigned')+'</small></span><span>'+minutes(row.demand)+'</span><span>'+minutes(row.pending)+'</span>'
   }).join('');
 }
 function totals(){
   const missing=jobs.filter(t=>!t.optional&&!staff(t.key).length).length;
   const pay=r.workers.reduce((n,v)=>n+(v===chosen()&&$('workerRate')?+$('workerRate').value:v.wage),0);
   $('crewTotal').innerHTML=[['People per shift',r.workers.length],['Hourly pay',money(pay)],['Daily labor',money(pay*s.shifts*s.shiftHours)],['Uncovered',missing]].map(([label,n],i)=>
     '<div><small>'+label+'</small><b'+(i===3&&missing?' class="needsCrew"':'')+'>'+n+'</b></div>').join('');
   $('soloCrew').disabled=!chosen();
   officeTotals();
   const w=chosen();
   if(!w)return;
   const active=$('workers').querySelector('[aria-pressed=true]');
   active.querySelector('small').textContent=count(w)+' · '+status(w);
   $('allTasks').checked=w.all;
   $('taskCount').textContent=count(w);
   for(const heading of $('duties').querySelectorAll('.taskGroup')){
     const rows=groups.get(heading.dataset.group);
     const full=rows.every(t=>w.tasks.includes(t.key));
     const toggle=heading.querySelector('button');
     toggle.textContent=full?'Clear':'Assign all';
     toggle.setAttribute('aria-label',toggle.textContent+' · '+heading.dataset.group)
   }
   for(const box of $('duties').querySelectorAll('input')){
     const key=taskKey(box.value),people=staff(key),row=box.closest('label');
     box.checked=w.tasks.includes(key);
     const hint=row.querySelector('small');
     const wait=r.delay[key]||0;
     hint.textContent=(people.length?(people.length===1?(people[0]===w?'Assigned':people[0].name):people.length+' people'):
       box.dataset.optional?'Optional':'Uncovered')+(wait>=.5?' · '+duration(wait)+' wait':'');
     hint.title=people.map(v=>v.name).join(', ');
     row.classList.toggle('openPost',!people.length&&!box.dataset.optional)
   }
 }
 function render(){
   error();
   const w=chosen();
   $('workers').innerHTML=r.workers.map(v=>`<button type="button" data-person="${v.id}" aria-pressed="${v===w}">
    <i>${text(initials(v.name))}</i><span><b>${text(v.name)}</b><small title="${text(status(v))}">${count(v)} · ${text(status(v))}</small>${timeStrip(v.time)}</span></button>`).join('');
   for(const b of $('workers').querySelectorAll('button'))b.onclick=()=>{
     if(saveWorker()){id=+b.dataset.person;render()}
   };
   if(!w){
     $('crewEdit').innerHTML='<div class="crewEmpty">Hire someone to cover the shift. Manual work will wait until an employee is assigned.</div>';
     totals();return
   }
   $('crewEdit').innerHTML=`<div class="crewFields">
     <label>Name<input type="text" id="workerName" maxlength="36" value="${text(w.name)}"></label>
     <label>Rate ($/hr)<input type="number" id="workerRate" value="${w.wage}"></label></div>
     ${timeCard(w.time)}
     <div class="crewHead"><b>Responsibilities <small id="taskCount"></small></b>
       <button type="button" id="clearTasks">Clear all</button></div>
     <div class="dutyFilters"><label class="check"><input type="checkbox" id="allTasks">All tasks, including future cells</label>
        <select id="crewArea" aria-label="Filter responsibilities by area">
          <option value="">All areas</option>
          ${[...groups].map(([group,list])=>`<option value="${areaKey(list[0])}">${group}</option>`).join('')}
        </select></div>
     <div id="duties">${[...groups].map(([group,list])=>`<section>
        <div class="taskGroup" data-group="${group}" data-cell="${areaKey(list[0])}"><strong>${group}</strong><button type="button"></button><small>Work time</small></div>
        ${list.map(({key,label,optional})=>`<label><input type="checkbox" name="task" value="${key}" data-optional="${optional?'1':''}" aria-label="${text(group+' · '+label)}">
           <span>${label}<small></small></span><b>${duration(w.time.by[key])}</b></label>`).join('')}
       </section>`).join('')}</div>
     <div class="crewHead"><small>${text(status(w))}</small><button type="button" id="removeWorker">Remove</button></div>`;
   $('workerRate').oninput=totals;
   if(person===w)$('workerName').oninput=()=>{
     const name=$('workerName').value.trim()||w.name;
     $('workerOverview').querySelector('strong').textContent=name;
     $('workerOverview').querySelector('i').textContent=initials(name)
   };
   $('allTasks').onchange=()=>{w.all=$('allTasks').checked;w.tasks=w.all?jobs.map(t=>t.key):[];totals()};
   $('clearTasks').onclick=()=>{w.all=false;w.tasks=[];totals()};
   $('duties').onchange=e=>{
     const k=taskKey(e.target.value);w.all=false;
     w.tasks=e.target.checked?[...w.tasks,k]:w.tasks.filter(v=>v!==k);
     if(e.target.checked&&typeof k==='number'&&s.transport==='cart'&&!staff('cart:'+k).length)
       w.tasks.push('cart:'+k);
     totals()
   };
   $('removeWorker').onclick=()=>{
     r.workers.splice(r.workers.indexOf(w),1);id=r.workers[0]?.id;render()
   };
   totals();
   const sections=[...$('duties').querySelectorAll('.taskGroup')];
   const selected=$('workers').querySelector('[aria-pressed=true]');
   if(officeFocus)$('workers').scrollTop=selected.offsetTop-selected.parentElement.offsetTop;
   for(const h of sections)h.querySelector('button').onclick=()=>{
     const subset=groups.get(h.dataset.group).map(t=>t.key);
     w.all=false;
     w.tasks=subset.every(k=>w.tasks.includes(k))?w.tasks.filter(k=>!subset.includes(k)):[...new Set([...w.tasks,...subset])];
     totals()
   };
   function filter(){
     for(const h of sections)h.parentElement.hidden=!!area&&h.dataset.cell!==area;
     $('duties').scrollTop=0
   }
   $('crewArea').value=area;
   $('crewArea').onchange=()=>{area=$('crewArea').value;if(area==='offices')$('officeLoad').open=true;filter()};
   filter();
   const key=first?.key??(person===w?live.get(w.id)?.key:null);
   if(key!=null){
     const duty=$('duties').querySelector('input[value="'+key+'"]')?.closest('label');
     if(duty){
       duty.classList.add('focusDuty');
       $('duties').scrollTop=Math.max(0,duty.offsetTop-50);
       // A shop-floor request should reveal both the worker and the duty,
       // even with two scroll areas and a sticky Save bar on a phone.
       if(first&&duty.offsetHeight){
         const list=$('workers'),active=list.querySelector('[aria-pressed=true]');
         const row=active.getBoundingClientRect(),box=list.getBoundingClientRect();
         if(row.top<box.top)list.scrollTop-=box.top-row.top;
         else if(row.bottom>box.bottom)list.scrollTop+=row.bottom-box.bottom;
         const clipped=duty.getBoundingClientRect().bottom-$('modalActions').getBoundingClientRect().top;
         if(clipped>-5)$('modal').scrollTop+=clipped+6
       }
     }
   }
 }
 $('newWorker').onclick=()=>{
   if(!saveWorker())return;
   try{id=newWorker(p).id}catch(e){return error(e.message)}
   render();$('workers').scrollTop=$('workers').scrollHeight;$('workerName').select()
 };
 $('soloCrew').onclick=()=>{
   if(!saveWorker())return;
   const w=chosen();r.workers=[w];w.all=true;w.tasks=jobs.map(t=>t.key);
   $('teamTools').open=false;render()
 };
 $('resetCrewTime').onclick=()=>{
   if(!saveWorker())return;
   r.delay={};for(const w of r.workers)w.time=timer();
   $('teamTools').open=false;render()
 };
 $('modal').scrollTop=0;render()
}
