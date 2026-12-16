import {nextWidth,stored,availableReturn,pendingReturns,requestReturn,compatible,storageTrip} from './warehouse.mjs';
import {warehouseArea,warehouseSlots,rackCode} from './warehouse-layout.mjs';
import {fmt,tag} from './shop.mjs';
import {metals,work} from './ops.mjs';
import {roundStock} from './drive.mjs';
import {drawing} from './workpieces.mjs';
import {driveOK,limit} from './materials.mjs';

const $=id=>document.getElementById(id);
const form={saw:'Saw cut',buy:'Pre-cut',machined:'Pre-machined'};
export function warehousePanel(ctx,chosen){
 const {plan:p,pop,click,change,icon,toast}=ctx,s=p.shop,rows=stored(p).slice().sort((a,b)=>a.slot-b.slot);
 const cells=p.bays.filter(m=>!roundStock(m)),slots=warehouseSlots(p);
 const slot=chosen?.slot,selected=rows.find(r=>r.slot===slot);
 if(selected)rows.unshift(...rows.splice(rows.indexOf(selected),1));
 const target=cells.find(m=>m.id===(chosen?.cell??chosen))||
   selected&&(cells.find(m=>availableReturn(p,m,selected))||cells.find(m=>compatible(m,selected)))||
   cells.find(m=>rows.some(r=>availableReturn(p,m,r)))||cells[0];
 const total=rows.reduce((n,q)=>n+q.qty,0),h=s.line.haul,queue=pendingReturns(p);
 const pending=cells.filter(m=>m.stock.pull),full=queue.some(v=>v.full);
 const width=nextWidth(p);
 const inMotion=storageTrip(h)&&!h.placed;
 const task=inMotion?(h.source==='putaway'?'To '+rackCode(h.slot):'From '+rackCode(h.slot))+' · '+h.qty+' blanks · '+(h.picked?'on forks':'pickup assigned'):'';
 const queued=queue.map(v=>tag(v.m)+' · '+v.qty+' to return'+(v.full?' · no open position':''))
   .concat(pending.map(m=>rackCode(m.stock.pull.slot)+' → '+tag(m)+' · '+m.stock.pull.qty+' requested'));
 pop('Receiving · Blank reserve'+(slot!=null?' · '+rackCode(slot):''),`
   ${slot!=null&&!selected?'<p>'+rackCode(slot)+' is empty.</p>':''}
   <div class="summary warehouseTotal"><div class="between"><b>${fmt(total)} stored blanks</b><span>${rows.length} / ${slots} positions</span></div>
   <div class="meter"><div style="width:${100*rows.length/slots}%"></div></div>
   <div class="between smallText"><span>${warehouseArea(p)} ft² with access</span><span>3 tiers · 120 per position</span></div></div>
   <div class="row receivingLinks"><button type="button" class="lightBtn" id="rackFocus">${icon('Focus')}View rack</button>
   <button type="button" class="lightBtn" id="rackLayout">${icon('Scaling')}${s.career?.mode&&s.career.mode!=='creative'?'Move shop':'Shop layout'}</button></div>
   ${task||queued.length?'<div class="chipNote">'+[task,...queued,driveOK(s)?'':'Waiting for a driver'].filter(Boolean).join('<br>')+'</div>':''}
   ${full?'<p class="loadWarning">Returns are on hold. Reuse blanks'+(width?' or choose a building at least '+width+' ft wide for another three positions.':'. This is the widest building.')+'</p>':''}
   ${!rows.length?'<p>Excess blanks leave the saw and mill docks on the shop forklift. Each position holds one work order and lot. Long stock stays on its material rack.</p>':''}
   ${cells.length&&rows.length?`<label for="warehouseJob">Issue to work order</label>
     <select id="warehouseJob">${cells.map(m=>'<option value="'+m.id+'" '+(m===target?'selected':'')+'>'+tag(m)+' · '+work(s,m)+' · '+drawing(m).code+' · '+metals[m.material].short+'</option>').join('')}</select>
     <p>Only matching drawings and alloys can be issued. Choose a position to send blanks to the machine dock without a new purchase.</p>`:''}
   <div id="reserveList">${rows.map(r=>{
      const qty=target&&availableReturn(p,target,r),room=qty&&limit(p,target,false);
      const reason=!target?'No mill installed':!compatible(target,r)?'Different stock':!qty?'Covered or reserved':!room?'Check forklift limit':'';
      return `<div class="reserveItem">${r===selected?'<div class="kicker">Selected position</div>':''}
       <div class="between"><span class="binRef">${rackCode(r.slot)}</span><b>${drawing(r).code} · ${metals[r.material].short}</b><strong>${r.qty} pcs</strong></div>
       <div class="between smallText"><span>${work(s,r)} · ${form[r.method]}</span><span>${reason||'Available'}</span></div>
       ${reason?'':`<div class="row issueRow"><input id="issueQty${r.slot}" type="number" min="1" max="${qty}" step="1" aria-label="Blank count from ${rackCode(r.slot)}" value="${qty}"><button class="lightBtn" type="button" data-issue="${r.slot}">Stage at ${tag(target)} ${icon('ArrowRight')}</button></div>`}
       </div>`
    }).join('')}</div>
   <button id="backReceiving" type="button" class="subtle">Back to Receiving</button>`,'Done');
 click('backReceiving',()=>ctx.panel('intake',target?.id));
 click('rackFocus',()=>{$('modal').close();ctx.warehouse()});
 click('rackLayout',()=>ctx.layout('storage'));
 if($('warehouseJob'))$('warehouseJob').onchange=()=>warehousePanel(ctx,{cell:+$('warehouseJob').value,slot});
 for(const b of document.querySelectorAll('[data-issue]'))b.onclick=()=>{
   const slot=+b.dataset.issue,input=$('issueQty'+slot),qty=input.valueAsNumber;
   if(!input.reportValidity()||!Number.isInteger(qty))return;
   const n=structuredClone(p),m=n.bays.find(v=>v.id===target.id);
   requestReturn(n,m,slot,qty);
   if(!change(n,ctx.id))return;
   $('modal').close();toast(qty+' blanks requested from '+rackCode(slot)+' · '+tag(m))
 }
}
