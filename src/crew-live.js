import {crewStatus} from './crew-status.mjs';
import {taskKey} from './task-catalog.mjs';

const $=id=>document.getElementById(id);
const labels={working:'Working',walking:'Walking',idle:'Idle',off:'Off shift'};
const elapsed=t=>Math.floor(t/60)?Math.floor(t/60)+'m '+Math.floor(t%60)+'s':Math.floor(t)+'s';
const activity=w=>w.activity+(w.eta?' · '+w.eta+' s':'');
const initials=name=>name.trim().split(/\s+/).filter((_,i,a)=>!i||i===a.length-1).map(s=>s[0]).join('').toUpperCase();

// Keep each wait button mounted while its timer changes, including during a
// tap. Only update the rows whose content changed on this shop clock tick.
function rows(list,items,draw,kind){
 const nodes=new Map([...list.children].map(n=>[n.dataset.key,n]));
 items.forEach((item,i)=>{
   const key=String(item.id??item.key);
   const el=nodes.get(key)||document.createElement('button');
   nodes.delete(key);
   el.type='button';
   el.dataset.key=key;
   el.dataset.state=item.state;
   el.className=kind;
   const html=draw(item);
   if(el.lastDraw!==html){el.innerHTML=html;el.lastDraw=html}
   if(el!==list.children[i])list.insertBefore(el,list.children[i]||null)
 });
 for(const old of nodes.values())old.remove()
}

export function liveShift(ctx){
 const {icon,esc}=ctx,panel=$('shiftOverview'),toggle=$('crewLive');
 let current=[];
 function close(){
   if(panel.hidden)return;
   const focus=panel.contains(document.activeElement);
   panel.hidden=true;toggle.setAttribute('aria-expanded','false');
   if(focus)toggle.focus({preventScroll:true})
 }
 function open(){
   document.body.classList.remove('drawer');
   panel.hidden=false;toggle.setAttribute('aria-expanded','true');
   update();
   $('shiftScroll').scrollTop=0;
   $('closeShift').focus({preventScroll:true})
 }
 toggle.onclick=()=>panel.hidden?open():close();
 $('closeShift').onclick=close;
 $('editTeam').onclick=()=>ctx.panel('personnel');
 $('shiftWorkers').onclick=e=>{
   const row=e.target.closest('.shiftWorker');
   if(row)ctx.panel('personnel',{workerId:taskKey(row.dataset.key)})
 };
 $('shiftWaits').onclick=e=>{
   const row=e.target.closest('.shiftWait');
   const wait=current.find(w=>String(w.key)===row?.dataset.key);
   if(!wait)return;
   if(wait.action==='personnel')ctx.panel('personnel',wait.key);
   else ctx.panel(wait.action==='stage'?'stock':'intake',wait.cell)
 };

 function worker(w){
   return '<i>'+esc(initials(w.name))+'</i><span><b>'+esc(w.name)+'</b><small>'+esc(activity(w))+
     '</small></span><strong>'+(w.watching?'Available':labels[w.state])+'</strong>'
 }
 function reasons(w){
   if(w.state==='walking'||w.state==='off'||!w.people.length)return '<small>'+esc(w.detail)+'</small>';
   const summary=w.state==='busy'?'':'<small>'+esc(w.detail)+'</small>';
   return summary+w.people.map(p=>
     '<small class="shiftDuty"><b>'+esc(p.name)+'</b> · '+esc(activity(p))+'</small>').join('')
 }
 function waitRow(w){
   return '<span><span class="shiftJob"><b>'+esc(w.title)+'</b>'+
     (w.seconds>=1?'<em>'+elapsed(w.seconds)+'</em>':'')+'</span>'+reasons(w)+'</span>'+icon('ChevronRight')
 }
 function update(){
   const {workers,waits}=crewStatus(ctx.plan);
   const counts={working:0,walking:0,idle:0,off:0};
   for(const w of workers)counts[w.state]++;
   const here=workers.length-counts.off;
   $('shiftCount').textContent=here;
   $('idleCount').textContent=here?' · '+counts.idle+' idle':'';
   toggle.title='Live shift · '+here+' on shift · '+counts.working+' working · '+counts.walking+' walking · '+counts.idle+' idle · '+waits.length+' waiting';
   toggle.setAttribute('aria-label',toggle.title);
   toggle.classList.toggle('hasWait',waits.some(w=>w.state!=='walking'&&w.state!=='off'));

   // Material-only waits already have a dedicated action in the work order.
   const cue=$('cellWait');
   if(cue){
     const calls=waits.filter(w=>w.action==='personnel'&&w.cells.includes(ctx.id));
     cue.hidden=!calls.length;
     if(calls.length){
       cue.innerHTML='<span>'+calls.map(w=>'<span class="cellCall"><b>'+esc(w.title)+'</b>'+reasons(w)+'</span>').join('')+
         '<span class="shiftLink">View live shift '+icon('ChevronRight')+'</span></span>';
       cue.onclick=open
     }
   }
   if(panel.hidden)return;
   current=waits;
   $('shiftCounts').innerHTML=Object.entries(counts).filter(([k,n])=>k!=='off'||n).map(([k,n])=>
     '<span data-state="'+k+'"><b>'+n+'</b>'+labels[k]+'</span>').join('');
   $('shiftQueue').hidden=!waits.length;
   $('waitTotal').textContent=waits.length;
   $('shiftTotal').textContent=workers.length;
   rows($('shiftWaits'),waits,waitRow,'shiftWait');
   rows($('shiftWorkers'),workers,worker,'shiftWorker')
 }
 return {open,close,update}
}
