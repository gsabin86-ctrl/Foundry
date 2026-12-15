import {occupied,staged,boxCount,stagedBoxes,sumLots,cellName,lotName,payload,available,grossPallet,planLoad,pounds,release,laneTypes,kg,manualStaging,sendAt} from './shipping.mjs';
import {sortRoute} from './sort-motion.mjs';
import {inspectionQueue} from './inspection-tasks.mjs';
import {setSorting} from './pack-layout.mjs';
import {schedule,onDeck,dueOrders,dueScrap,fleet} from './freight.mjs';
import {driveOK,wantsStock,onShift} from './materials.mjs';
import {coversPost,workerFor} from './shift-roster.mjs';
import {callDue} from './handling.mjs';
import {roundStock} from './drive.mjs';
import {fmt,tag} from './shop.mjs';
import {getJob,metals,hours,money} from './ops.mjs';

const $=id=>document.getElementById(id),value=id=>+$(id).value;
const lb=v=>fmt(v)+' lb',int=n=>Math.round(n).toLocaleString('en-US');
const name=r=>r.kind==='customer'?'Customer':'Scrap';
const button=(id,text,primary=false,disabled=false)=>`<button type="button" class="${primary?'primary':'lightBtn'}" id="${id}" ${disabled?'disabled':''}>${text}</button>`;
export function dockPanel(ctx,type,ui){
 const {pop,click,change,icon,toast,plan:p}=ctx;
 const {pair,title,ints,opt,check,numField,bar,panel}=ui;
 const s=p.shop,c=s.shipping,l=c.limits,f=s.freight,r=f.rig;
 const flex=s.personnel?.flex,driverCovered=flex&&coversPost(s,'driver');
 const open=id=>panel(id);
 const view=gate=>{$('modal').close();ctx.dock(gate)};
 const request=kind=>{
   const n=structuredClone(p);
   (kind==='customer'?n.shop.shipping:n.shop.freight).request=true;
   if(!change(n,ctx.id))return;
   $('modal').close();
   toast(!driveOK(s)?!onShift(s)?'Pickup queued · driver off shift':driverCovered?'Pickup queued for the driver':'Pickup queued · assign a driver':r||s.line.haul||s.run||f.move?'Pickup queued for the shop forklift':'Flatbed requested')
 };
 if(type==='shipping'){
   const customer=p.bays.filter(m=>!m.outside),held=c.lots.filter((v,i,a)=>v.hold&&a.findIndex(x=>x.hold&&x.id===v.id&&x.batch===v.batch)===i);
   const pick=planLoad(s,'customer');
   const loaded=r?.kind==='customer';
   const busy=loaded||c.request||!pick.any;
   const q=c.sorter,t=q.trip,inHand=t&&t.time<sortRoute(t).place;
   const waiting=c.lots.filter(v=>v.close===sendAt&&v.pad>=0).length-Number(!!inHand);
   const sorter=workerFor(p,'sort');
   const activity=!t?'Waiting for cartons':t.time>=t.belt&&flex&&!sorter?'Waiting for sorter':!inHand?'Returning to belt':(t.time<t.belt?'On belt':'Sorting')+' → '+cellName(t.pad);
   function apply(){
     const n=structuredClone(p),a=n.shop.shipping;
     a.trigger=value('shipTrigger');a.auto=$('autoPick').checked;
     setSorting(a,$('stageMode').value==='manual',flex?coversPost(s,'sort'):$('stageAssigned').checked,flex?q.wage:value('stageWage'));
     for(const m of n.bays)if(!m.outside){m.inspection=$('gate'+m.id).value;m.assembly=$('asm'+m.id).checked}
     held.forEach((v,i)=>{if($('release'+i).dataset.ok)release(a,v.id,v.batch)});
     if(!change(n,ctx.id))return false;
     toast(a.sorter.manual!==manualStaging(a)?'Staging changes after the current transfer':'Shipping routes applied');
     return true
   }
   pop('Shipping & staging',`<div class="summary dockSummary">
   ${title('Pickup cells',occupied(c)+' / '+(c.pads??6)+' occupied')}
   <div class="cellGrid">${c.slots.slice(0,c.pads??6).map((a,i)=>{
     const incoming=c.lots.find(v=>v.pad===i);
     const locked=r?.pallets.some(v=>v.index===i),it=locked&&schedule(r).items.find(v=>v.index===i);
     return `<div class="shippingSlot ${a?'filled':''}"><b>${cellName(i)}</b><em>${locked?(r.time>=it.place?'On deck':r.time>=it.pick?'On forks':'Reserved'):incoming?'Incoming':a?boxCount(a)+'/12':'Open'}</em>
     ${a?`<strong>${lotName(a)}</strong><span>${fmt(a.count)} pcs · ${lb(grossPallet(a,r?.pallets.some(v=>v.index===i)?r.limits:l))}</span>`:incoming?`<strong>${lotName(incoming)}</strong><span>${fmt(incoming.filled)} pcs inbound</span>`:'<strong>Available</strong><span>12 cartons</span>'}</div>`
   }).join('')}</div>
   ${title(fmt(staged(c))+' pcs in '+stagedBoxes(c)+' cartons · '+fmt(c.sent)+' pcs shipped',c.visits+' pickups')}
   ${pick.blocked&&!loaded?`<p class="loadWarning">${pick.blocked}. See Truck loads.</p>`:''}</div>
   <div class="yardActions">${button('viewDock',icon('Focus')+' View staging')+button('callOrders',icon('Truck')+(loaded?' Loading':c.request?' Queued':' Call flatbed'),true,busy)}</div>
   <section class="binCard">
    ${opt('stageMode','Lot staging',[['auto','Automatic · transfer heads'],['manual',flex?'Manual · Personnel':'Manual · one sorter']],q.manual?'manual':'auto')}
    <div id="stageManual">
     ${flex?'':pair(check('stageAssigned','Assign each shift',q.assigned)+ints('stageWage','Sorter rate ($/hr)',q.wage,150,1))}
     <div class="smallText" id="stagePay"></div>
     ${flex?button('stageRoster','Open Personnel'):''}
     <p>One sorter takes sealed cartons from the conveyor to the matching lot pallet. Other cartons wait at their packing stations.</p>
    </div>
    <div class="smallText" id="stageStatus"></div>
   </section>
   <div class="between">${check('autoPick','Auto pickup',c.auto)}<button type="button" class="subtle" id="goWeights">Truck loads ${icon('ChevronRight')}</button></div>
   ${ints('shipTrigger','Preferred pickup threshold (1–6 cells)',c.trigger,6,1)}
   <p>Two cells per customer lane, up to six. Auto pickup also calls when all cells are occupied or a lot finishes packing.</p>
   <div class="between"><h3>Shipping runway</h3><button type="button" class="subtle" id="viewGate">${icon('Focus')} View line</button></div>
   <div class="runwaySteps">${inspectionQueue(p)} in QC &nbsp; → &nbsp; ${sumLots(c,'hold')} in assembly &nbsp; → &nbsp; ${sumLots(c,'ready')} in packing</div>
   ${held.map((v,i)=>`<div class="between binCard"><b>${lotName(v)} · ${c.lots.filter(x=>x.id===v.id&&x.batch===v.batch).reduce((n,x)=>n+x.hold,0)} held</b>${button('release'+i,'Release to pack')}</div>`).join('')}
   <p>Set the final check for new parts. Assembly holds the lot until you release it here. Outside processing uses its own door.</p>
   ${customer.map(m=>`<div class="binCard">
    <div class="between"><strong>${tag(m)} · ${getJob(m)[0]}</strong><span>${lotName(m)}</span></div>
    ${pair('<div>'+opt('gate'+m.id,'Final inspection',Object.entries(laneTypes),m.inspection)+'</div>'+check('asm'+m.id,'Divert to assembly',m.assembly))}
   </div>`).join('')||'<p>Add a machine with a customer route to edit this runway.</p>'}
   <p>${fmt(c.inspected)} final checks · ${fmt(c.released)} released from assembly. Each pallet holds one work order and lot. A reserved cell reopens after departure.</p>`,'Apply shipping',apply);
   let dirty=false;
   function preview(){
     const manual=$('stageMode').value==='manual';
     $('stageManual').hidden=!manual;
     if(flex){
       $('stageRoster').textContent=dirty?'Apply & open Personnel':'Open Personnel';
       $('stagePay').textContent=!coversPost(s,'sort')?'Assign lot staging in Personnel. Cartons wait for a sorter.':
         !onShift(s)?'Sorter off shift':sorter?sorter.name+' · at staging':'Sorter on call';
     }else{
       if(!manual&&!$('stageWage').validity.valid)$('stageWage').value=q.wage;
       $('stagePay').textContent=$('stageAssigned').checked?(onShift(s)?'On shift':'Off shift')+' · '+money(value('stageWage')*hours(s))+' labor/day':'No sorter assigned · cartons wait';
     }
     const changing=manual!==manualStaging(c)&&(t&&t.time>t.belt||c.lots.some(v=>v.close>sendAt));
     $('stageStatus').textContent=changing?'Current transfer finishes before the switch.':manual?activity+' · '+waiting+' queued':'Transfer heads place cartons directly on lot pallets.';
     if(dirty)$('viewDock').innerHTML=icon('Focus')+' Apply &amp; view'
   }
   preview();$('form').oninput=()=>{dirty=true;preview()};
   if(flex)click('stageRoster',()=>{if(!dirty||$('form').reportValidity()&&apply())panel('personnel','sort')});
   click('viewDock',()=>{if(!dirty||$('form').reportValidity()&&apply())view(false)});click('viewGate',()=>view(true));click('goWeights',()=>open('loads'));
   click('callOrders',()=>request('customer'));
   held.forEach((v,i)=>click('release'+i,()=>{
    const el=$('release'+i);el.dataset.ok=el.dataset.ok?'':'1';el.textContent=el.dataset.ok?'✓ Release on apply':'Release to pack';
    dirty=true;preview()
   }));return
 }
 const pending=[],retire=fleet(p).retire;
 const stock=p.bays.filter(m=>m.id!==s.line.haul?.id&&(wantsStock(p,m)||m.stock.ordered));
 if(stock.length)pending.push('stock × '+stock.length);
 const bins=s.parked.length+p.bays.filter(m=>m.id!==s.run?.id&&callDue(p,m)).length;
 if(bins)pending.push('hopper × '+bins);
 const sealed=f.jobs.length-Number(!!f.move&&!f.move.picked);
 if(sealed)pending.push('sack × '+sealed);
 if(c.request||r?.kind!=='customer'&&dueOrders(c))pending.push('shipping');
 if(f.request||r?.kind!=='scrap'&&dueScrap(p))pending.push('scrap');
 const names={gross:'Gross limit',deck:'Trailer payload',tractor:'Tractor tare',trailer:'Trailer tare',fill:'New sack fill',bag:'Sack + skid tare',bin:'Empty yard bin',forks:'Lift limit per item',carton:'Empty carton',pallet:'Shipping pallet'};
 const label=driveOK(s)?r?schedule(r).at(r.time).label:f.move?'Sealed sack':s.run?'Chip hopper':s.line.haul?'Material delivery':'Available':!onShift(s)?'Driver off shift':driverCovered?'Driver on call':'Driver needed';
 function manifest(trip,ratings){
   const a=payload(trip,ratings),limit=available(ratings);
   const left=trip.kind==='customer'?occupied(c)-trip.pallets.length:f.stacks.flat().length+schedule(trip).items.filter(it=>it.type==='bag'&&trip.time>=it.pick).length-trip.bags.length+s.bins.filter((b,i)=>(b.kg||retire.includes(i))&&!trip.grades.includes(i)).length;
   return `<div class="summary dockSummary">${title(name(trip)+' · planned payload',lb(a.load)+' / '+lb(limit))}
   ${bar(a.peak,limit)}
   ${title('On deck now',lb(onDeck(trip)))}
   ${title('Net cargo',lb(a.net))+title('Containers & pallets',lb(a.tare))}
   ${a.peak>a.load?title('Peak during bin exchange',lb(a.peak)):''}
   ${title('Departure gross',lb(a.gross)+' / '+lb(ratings.gross))}
   ${left>0?`<div class="loadWarning">${left} ${trip.kind==='customer'?'pallets':'containers'} left for another trip</div>`:''}
   <details><summary>Load manifest</summary>
   ${trip.pallets.map(a=>title(cellName(a.index)+' · '+lotName(a)+' · '+fmt(a.count)+' pcs / '+boxCount(a)+' ctn',lb(grossPallet(a,ratings)))).join('')}
   ${trip.grades.map(i=>title(metals[i].short+(trip.returns.includes(i)?' · return':' · exchange'),lb(pounds(trip.weights[i])+ratings.bin))).join('')}
   ${trip.bags.map(a=>title(metals[a.grade].short+' · sack '+(a.col+1)+' / tier '+(a.tier+1),lb(pounds(a.kg)+ratings.bag))).join('')}
   </details></div>`
 }
 pop('Truck loads',`<div class="summary">${title('Shop forklift · 01',label)}
 ${title(s.truck==='staffed'?flex?'Staffed forklift':'One driver per shift':'Autonomous',c.clock?int(100*c.busy/c.clock)+'% busy':'Starting shift')}
 ${pending.length?`<div class="smallText">Waiting · ${pending.join(' · ')}</div>`:''}</div>
 ${r?manifest(r,r.limits):''}
 <div class="yardActions">${button('goShip',icon('Package')+' Shipping')+button('goYard',icon('Boxes')+' Chip yard')}</div>
 ${c.last?`<div class="smallText">Last trip · ${name(c.last)} · ${lb(c.last.load)} carried · ${lb(c.last.gross)} gross</div>`:''}
 <h3>Next dispatch · lb</h3>
 <div id="capacityPreview" class="summary"></div>
 <div class="loadFields">${Object.entries(names).map(([k,text])=>numField('wt_'+k,text,l[k],1e6,k==='fill'?1:0,.001)).join('')}</div>
 <p>Payload is the lower of trailer capacity and gross limit less tractor and trailer tare. Exchanges include incoming empties. Returned bins leave without replacements. Remaining freight waits for the next trip.</p>
 <p>Settings apply to future trips. Sealed sacks retain their net weight. Edit finished weight on a machine’s work order. All ratings are illustrative. Axle loads, balance and securement are outside this simulation.</p>`,'Apply weights',()=>{
    const n=structuredClone(p),limits=n.shop.shipping.limits;
    for(const k in names)limits[k]=value('wt_'+k);
    const warn=(k,msg)=>{const el=$('wt_'+k);el.setCustomValidity(msg);el.reportValidity();el.setCustomValidity('');return false};
    if(available(limits)<=0)return warn('gross','Allow a positive payload after truck and trailer tare.');
    if(n.bays.some(m=>m.sack>=kg(limits.fill)))return warn('fill','Seal the current sack in Chips before lowering the fill below its contents.');
    change(n,ctx.id);toast('Dispatch weights updated')
 });
 const preview=()=>{
   const input=Object.fromEntries(Object.keys(names).map(k=>[k,value('wt_'+k)])),cap=available(input),full=input.fill+input.bag;
   const count=full>input.forks||full<=0?0:Math.max(0,Math.floor(cap/full));
   const demo={...s,shipping:{...c,limits:input}};
   $('capacityPreview').innerHTML=title('Usable payload',lb(cap))+title('Full sack with skid',lb(full))+title('Sacks by weight alone',count)+
    ['scrap','customer'].filter(k=>k!==r?.kind).map(k=>{
      const {r:trip,left,blocked}=planLoad(demo,k,retire),n=k==='scrap'?trip.bags.length+' sacks + '+trip.grades.length+' bins':trip.pallets.length+' pallets';
      return title(name(trip)+' · '+n,lb(payload(trip,input).load))+(blocked?`<div class="loadWarning">${left} deferred · ${blocked}</div>`:'')
    }).join('')+(full>input.forks?'<div class="loadWarning">Full sack exceeds lift rating</div>':'')
 };
 $('form').oninput=preview;preview();
 click('goShip',()=>open('shipping'));click('goYard',()=>open('reclaim'))
}
