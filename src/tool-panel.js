import {showTools} from './tool-stations.js';
import {drawing} from './workpieces.mjs';
import {toolPlan,cribName,toolKey,storageTypes,hasTable,hasHolders,moveSpare} from './tooling.mjs';
import {tag} from './shop.mjs';
import {money,capacity} from './ops.mjs';
import {isCareer} from './management.js';

const $=id=>document.getElementById(id);
export function inventory(ctx,chosen,cabinet){
 const {plan:p,icon,pop,change,toast}=ctx;
 const initial=p.shop.toolCrib,base=toolPlan(p),career=isCareer(p);
 let mode=initial,data=base;
 const requested=chosen??ctx.id??ctx.view.toolShot?.id;
 const inBank=base.entries.filter(t=>cabinet==null||t.unit===cabinet);
 const machine=(inBank.find(t=>t.m.id===requested)||inBank[0])?.m||p.bays[0];
 let id=machine?.id;
 const select=()=>p.bays.find(m=>m.id===id);
 const button=(key,glyph,label)=>`<button type="button" data-fixture="${key}">${icon(glyph)}${label}</button>`;
 function apply(entry){
   if(mode===initial&&!entry)return true;
   const q=structuredClone(p);
   q.shop.toolCrib=mode;
   if(entry)moveSpare(q.bays.find(m=>m.id===id),entry.index);
   return change(q,ctx.id)
 }
 function visit(type,unit,entry){
   if(!apply(entry))return;
   $('modal').close();
   if(!entry)ctx.tools(id,type,unit);
   else{
     const shot=ctx.view.toolShot;
     if(shot?.spot.type==='crib'&&shot.spot.unit===unit){
       // The drawer can move in the current view. Update the navigation
       // buttons too if the operator chose a different work order.
       if(shot.id!==id){showTools(ctx.view,id,'crib',unit,true);ctx.persist()}
       Object.assign(ctx.view.toolShot,{slot:entry.slot,time:0});
       shot.spot.root.userData.issue(0,entry.slot)
     }
   }
   if(entry)toast(`${entry.issued?'Returned':'Issued'} ${toolKey(entry.index)} · ${entry.issued?cribName(unit)+' '+entry.bin:tag(entry.m)+' toolbox'}`)
 }
 function render(){
   data=toolPlan(p,mode);
   const m=select(),spec=storageTypes[mode],dirty=initial!==mode;
   const difference=data.cost-base.cost;
   const changeCost=career&&difference<0?difference*.6:difference;
   const load=capacity({...p,shop:{...p.shop,toolCrib:mode}});
   const short=load.power.slice(1).some(([,n,max])=>n>max);
   for(const el of document.querySelectorAll('[data-crib]'))el.setAttribute('aria-pressed',el.dataset.crib===mode);
   $('cribCapacity').innerHTML=`<div class="between"><strong>${data.used} / ${data.capacity} bins assigned</strong><span>${data.types} tool types</span></div>
    <div class="meter"><div style="width:${100*data.used/data.capacity}%"></div></div>
    <div class="between smallText"><span>${data.used-data.out} in crib · ${data.out} at cells</span><span>${data.count} × ${data.size} bins</span></div>
    <div class="cribModules">${Array.from({length:data.count},(_,i)=>{
      const n=Math.min(data.size,data.used-i*data.size);
      const positions=Array.from({length:data.size},(_,j)=>{
        const t=data.entries[i*data.size+j];
        return `<i class="${!t?'':t.issued?'out':t.m.id===id?'chosen':'used'}"></i>`
      }).join('');
      return `<button type="button" data-module="${i}" aria-label="View ${cribName(i)} on floor">
       <span class="binMap" style="grid-template-columns:repeat(${spec.columns},1fr)">${positions}</span>
       <span><b>${cribName(i)}</b><small>${n} / ${data.size}</small></span></button>`
    }).join('')}</div>
    <div class="between smallText"><span>${data.drops?data.amps+' A · 1φ · '+data.drops+' drop'+(data.drops>1?'s':''):'Manual · no power'}</span>
    <b>${dirty&&changeCost?money(Math.abs(changeCost))+(changeCost>0?career?' purchase':' added':career?' resale':' removed'):data.cost?money(data.cost)+' installed':'Included in fit-out'}</b></div>
    ${short?'<div class="loadWarning">Check available single-phase service and drops in Power.</div>':''}`;
   $('seeCrib').innerHTML=icon('Focus')+(dirty?'Apply & view crib':'View crib in Receiving');
   const qty=(n,label)=>n+' '+label+(n===1?'':label==='toolbox'?'es':'s');
   $('seeCounter').onclick=()=>visit('receiving');
   $('toolCount').textContent=[qty(p.bays.length,'toolbox'),qty(data.holders,'holder cart'),qty(data.tables,'inspection table')].join(' · ');
   $('toolNotice').textContent=dirty?'Viewing a station or moving a spare will apply the storage change.':'';
   $('cribCapacity').querySelectorAll('[data-module]').forEach(el=>el.onclick=()=>visit('crib',+el.dataset.module));
   if(!m)return;
   const rows=data.entries.filter(t=>t.m===m);
   // The shop index groups identical tools but preserves the individual
   // locations so an operator can find the right machine's spare.
   const grouped=new Map();
   for(const t of data.entries){
     if(!grouped.has(t.name))grouped.set(t.name,[]);
     grouped.get(t.name).push(t)
   }
   $('cribIndex').innerHTML=[...grouped].sort(([a],[b])=>a.localeCompare(b)).map(([name,items])=>{
     const available=items.filter(t=>!t.issued).length;
     return `<div><div class="between"><b>${name}</b><small>${available} / ${items.length} in crib</small></div>
       ${items.map(t=>`<button type="button" data-bin="${t.unit*data.size+t.slot}" class="${t.issued?'atCell':''}">${tag(t.m)} · ${t.issued?'Toolbox':cribName(t.unit)+' '+t.bin}</button>`).join('')}</div>`
   }).join('');
   $('cribIndex').querySelectorAll('[data-bin]').forEach(el=>el.onclick=()=>{
     const t=data.entries[+el.dataset.bin];
     id=t.m.id;$('cribCell').value=id;$('toolDirectory').open=false;
     render();
     $('spareList').querySelector(`[data-spare="${t.index}"]`).focus()
   });
   $('fixtureButtons').innerHTML=button('box','Wrench','Toolbox')+(hasHolders(m)?button('cart','Grid2x2','Holder cart'):'')+(hasTable(m)?button('table','Ruler','Gauge table'):'');
   $('fixtureButtons').querySelectorAll('button').forEach(el=>el.onclick=()=>visit(el.dataset.fixture));
   $('spareList').innerHTML=rows.map(({name,index,unit,bin,issued})=>`<div class="spareRow">
     <b>${toolKey(index)}</b>
     <span>${name}<small>${cribName(unit)} · ${bin} &nbsp; / &nbsp; ${issued?tag(m)+' toolbox':'In crib'}</small></span>
     <button type="button" data-spare="${index}" class="${issued?'checkedOut':''}" aria-label="${issued?'Return':'Issue'} ${name}">${issued?'Return':'Issue'}</button>
    </div>`).join('');
   $('spareList').querySelectorAll('button').forEach(el=>el.onclick=()=>{
     const t=rows[+el.dataset.spare];
     visit('crib',t.unit,t)
   })
 }
 pop('Receiving · Tool crib',`<div id="cribModes" role="group" aria-label="Tool storage">
  <button type="button" data-crib="manual">${icon('Warehouse')}Manual cabinet</button>
  <button type="button" data-crib="vending">${icon('Grid2x2')}Automated vending</button>
 </div>
 <div id="cribCapacity" class="summary"></div>
 <div class="row receivingLinks"><button id="seeCrib" type="button" class="lightBtn"></button>
 <button id="seeCounter" type="button" class="lightBtn">${icon('Package')}Tool check-in</button></div>
 <div id="toolNotice" class="smallText"></div>
 <h3>Cell equipment</h3>
 <div class="smallText" id="toolCount"></div>
 ${machine?`<label for="cribCell">Machine and work order</label>
 <select id="cribCell">${p.bays.map(m=>`<option value="${m.id}" ${m===machine?'selected':''}>${tag(m)} · ${drawing(m).code} · ${drawing(m).name}</option>`).join('')}</select>
 <div id="fixtureButtons"></div>
 <h3>Spare tools</h3><div id="spareList"></div>
 <details id="toolDirectory"><summary>All tools by type</summary><div id="cribIndex"></div></details>
 <p>Issue a spare to this cell’s toolbox. The installed tool stays in the machine. Start a new lot to return all spares for this cell.</p>`:'<p>Add a machine to assign bins for its tools.</p>'}
 <details><summary>How storage scales</summary><p>Each tool on each work order reserves one bin. Matching cutters at different machines have separate spares. Teal marks the selected cell, amber marks checked-out tools. Cabinets expand along the receiving wall as the job mix changes. Four cabinets use narrower fronts to keep the forklift approach clear.</p>
 <p>Standard cabinets and cell furniture are included. Each automated unit costs ${money(storageTypes.vending.cost)} and takes ${storageTypes.vending.amps} A on one single-phase drop. Career credits 60% on resale.</p></details>`,'Apply storage',()=>apply());
 document.querySelectorAll('[data-crib]').forEach(el=>el.onclick=()=>{mode=el.dataset.crib;render()});
 $('seeCrib').onclick=()=>visit('crib',data.entries.find(t=>t.m.id===id)?.unit??0);
 if(machine)$('cribCell').onchange=()=>{id=+$('cribCell').value;render()};
 render()
}
