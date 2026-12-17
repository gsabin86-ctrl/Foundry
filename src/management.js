import {onePerson} from './task-catalog.mjs';
import {facilityLayout} from './facility-layout.mjs';
import {warehouseArea,warehouseSlots} from './warehouse-layout.mjs';
import {toolPlan} from './tooling.mjs';
import {climateReady,climateLabel,lab} from './climate.mjs';
import {startCareer,careerStatus,setupPrice,repay,machinePrice,salePrice} from './career.mjs';
import {hours,money,capacity} from './ops.mjs';
import {fmt,tag,unit,report,air} from './shop.mjs';
import {onShift} from './materials.mjs';
import {laneTypes,lotName,stagingPads,packingCount,outsourceActive,sumLots,occupied,manualStaging} from './shipping.mjs';
import {assigned,qcActive} from './qc.mjs';
import {floorPlan,sampleSeconds} from './quality-rounds.mjs';
import {workerFor,coversPost} from './presence.mjs';
import {inspectionQueue} from './inspection-tasks.mjs';
import {fleet,sackYard} from './freight.mjs';
const $=id=>document.getElementById(id);
const row=(name,value)=>`<div class="between reportLine"><span>${name}</span><strong>${value}</strong></div>`;
const action=(id,text)=>`<button type="button" class="lightBtn" id="${id}">${text}</button>`;
const amount=n=>Math.abs(n)<.005?'$0':(n<0?'−':'')+'$'+Math.abs(n).toLocaleString('en-US',{maximumFractionDigits:2});
const modes={
 creative:['Creative','Unlimited','Design and test a shop with unlimited funds.'],
 easy:['Easy','$10M / year','A billionaire bankrolls your shop with $10M now and another $10M every 365 days.'],
 medium:['Medium','$3M once','Start with $3M in cash. Customer shipments fund the next expansion.'],
 hard:['Hard','$750K loan','Build with borrowed money. Pay down the loan over 60 installments, with 6% annual interest on the remaining balance.']
};
export const modeOf=p=>p.shop.career?.mode||'creative';
export const isCareer=p=>modeOf(p)!=='creative';
export const modeName=p=>modes[modeOf(p)][0];
export function difficulty(){
 return `<div class="modeLabel">Game mode</div><div id="difficulty" role="group" aria-label="Game mode">
  ${Object.entries(modes).map(([id,[name,tip]])=>`<button type="button" data-mode="${id}" aria-pressed="false"><b>${name}</b><small>${tip}</small></button>`).join('')}
 </div><div class="modeNote" id="modeNote"></div>`
}
export function setupMode(p,mode){
 if(mode==='creative')return {ok:true};
 const s=p.shop;
 Object.assign(s,{shifts:1,shiftHours:8,support:0,truck:'staffed',transport:'cart'});
 Object.assign(s.line,{saw:false,driver:true,packer:true});
 onePerson(p);
 return startCareer(p,mode)
}
export function previewMode(mode,p){
 const career=mode!=='creative';
 document.querySelectorAll('#difficulty button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode));
 $('modeNote').textContent=modes[mode][2]+(career?' One employee covers all tasks, including cart trips from the cells to QC and packing.':'');
 $('startFloor').hidden=career;
 $('startWith').disabled=career;
 if(!career)return '';
 const budget=mode==='easy'?1e7:mode==='medium'?3e6:75e4;
 const cost=setupPrice(p);
 return row('Startup · floor, QC, lift & service',money(cost))+row('Cash after opening',amount(budget-cost))+(budget<cost?'<p class="budgetWarn">Reduce the footprint or service to fit this budget.</p>':'')
}
export function costsUI(p,root){
 if(!isCareer(p))return;
 for(const field of root.querySelectorAll('input')){
   if(['price','boxPrice','pressPrice','sawCost','autoPrice','manualPrice','sideCost','cycle','cutSec','packSec'].includes(field.id)){
     field.readOnly=true;field.title='Fixed in Career'
   }
   if(field.type==='range'&&/wage|rate|supervisor|driver/i.test(field.id))field.min='15'
 }
}
export function refreshLibrary(p){
 const career=isCareer(p);
 for(const b of document.querySelectorAll('[data-add]')){
  const kind=b.dataset.add,choice=$('size-'+kind),m=unit(kind,1,0,choice.value);
  choice.nextElementSibling.textContent=career?money(machinePrice(m,p)):air(m)+' SCFM'
 }
}
export function balance(p){
 const career=isCareer(p),btn=$('bank');
 btn.classList.toggle('funded',career);
 const q=career?careerStatus(p):null;
 btn.classList.toggle('distress',!!q?.distress);
 btn.title=career?'View accounts and operating profit':'Start a new career and keep this Creative shop';
 const label=career?q.won?'Goal reached':q.distress?'Shortfall':modeName(p)+' · Career':'Creative';
 const value=career?amount(Math.round(q.cash)):'Start career';
 if($('bankMode').textContent!==label)$('bankMode').textContent=label;
 if($('bankCash').textContent!==value)$('bankCash').textContent=value;
 if($('qcNum'))$('qcNum').textContent=!climateReady(p.shop)?'Climate hold':onShift(p.shop)?(p.shop.personnel?.flex?(workerFor(p,'qc:0')?'Staffed':coversPost(p.shop,'qc:0')?'On call':'Unassigned'):p.shop.qc.people+' staff')+' · '+fmt(inspectionQueue(p))+' queued':'Off shift';
 if($('shipNum')){
   const c=p.shop.shipping,hand=manualStaging(c);
   $('shipNum').textContent=hand&&!c.sorter.assigned?'No sorter':sumLots(c,'hold')?sumLots(c,'hold')+' on hold':
     occupied(c)+' / '+stagingPads(p)+(hand?' · manual':' cells')
 }
}
export function budgetNotice(text){
 const el=$('budgetNotice');
 if(el&&$('modal').open){
  el.textContent=text;el.hidden=false;el.scrollIntoView({block:'nearest'})
 }
}
export function finance(ctx){
 const {plan:p,pop,click,icon,change,toast}=ctx,s=p.shop;
 const b=careerStatus(p),r=capacity(p),hard=b.mode==='hard';
 const ratio=Math.max(0,Math.min(1,b.progress));
 const msg=b.won?'Goal reached · profitable and debt-free':b.distress?'Cash shortfall · Sell equipment or dispatch orders to recover.':!p.bays.length?'Buy a machine, then order stock at Receiving.':s.shipping.sent===0?'Stage the material and send your first customer flatbed.':'Keep shipping customer lots to grow your operating profit.';
 pop('Career · '+modeName(p),`<section class="bankHero">
    <div class="between"><span class="eyebrow">AVAILABLE CASH</span><span>Year ${b.year} · Day ${b.day}</span></div>
    <b class="bigCash ${b.distress?'budgetWarn':''}">${amount(b.cash)}</b>
    <div class="between"><b>${amount(b.net)} operating profit</b><span>${money(b.goal)}</span></div>
    <div class="goalMeter"><i style="width:${ratio*100}%"></i></div>
    <p>${msg}</p></section>
    <p>Earn ${money(b.goal)} in operating profit and clear any debt while keeping cash above zero. You can keep building after reaching the goal.</p>
    <div class="yardActions">${action('cashTime',icon('Timer')+' Advance time')+action('cashShip',icon('Truck')+' Shipping')}</div>
    ${hard?`<h3>Loan</h3>${row('Outstanding principal',amount(b.debt))}
       ${b.debt?row('Next payment in '+b.daysToPayment+' days',amount(b.payment))+`<p>6% annual interest. Every 30 days you pay down $12,500 plus interest. Early repayments reduce the balance.</p>
       <div class="between repayRow"><input aria-label="Extra principal" type="number" id="extraPrincipal" value="${Math.max(0,Math.floor(Math.min(b.debt,b.cash,12500)))}" min="0" max="${Math.max(0,Math.min(b.debt,b.cash))}" step=".01"><button type="button" id="payEarly" class="primary" ${b.cash<=0?'disabled':''}>Pay principal</button></div>`:'<p>Loan repaid.</p>'}`:''}
    <h3>Operating statement</h3>
    ${row('Customer shipments',amount(b.revenue))+row('Wages',amount(-b.labor))+row('Material & supplies',amount(-b.supplies))+row('Operating overhead',amount(-b.overhead))+row('Interest',amount(-b.interest))}
    <div class="summary">${row('Operating profit',amount(b.net))+row('Awaiting dispatch',amount(b.pending))}</div>
    <h3>Funding & equipment</h3>
    ${row(hard?'Loan proceeds':'Owner funding',amount(b.funding))+row('Startup & purchases',amount(-(b.investment-b.moving)))+row('Moves · '+b.moves,amount(-b.moving))+row('Equipment sold',amount(b.resale))+(hard?row('Principal paid',amount(-b.principal)):'')}
    <details><summary>How the budget works</summary>
    <p>${modes[b.mode][2]} The figures are game assumptions. You collect revenue when a customer truck leaves. Outside processing earns no sales revenue.</p>
    ${row('Scheduled payroll / day',amount(r.labor))+row('Overhead / day',amount(b.dailyOverhead))}
    <p>Startup includes fit-out at $6/ft², the QC kit and one staffed lift. Machinery sells for 60% of list. Purchases require available cash.</p>
    ${p.bays.map(m=>row(tag(m)+' · sale / part','$'+salePrice(m).toFixed(2))).join('')}</details>`,'Back to shop');
 click('cashTime',()=>ctx.panel('time'));click('cashShip',()=>ctx.panel('shipping'));
 if($('payEarly'))click('payEarly',()=>{
   const next=structuredClone(p);
   if(!repay(next,+$('extraPrincipal').value)){budgetNotice('Enter an amount within your available cash and loan balance.');return}
   if(change(next,ctx.id)===false)return;
   $('modal').close();toast('Loan payment recorded')
 })
}
export function qualityPanel(ctx,ui,chosen){
 const {plan:p,pop,click,icon,change}=ctx,s=p.shop,c=s.shipping,q=s.qc;
 const flex=s.personnel?.flex,covered=p.bays.filter(m=>flex?coversPost(s,'round:'+m.id):q.people>1);
 const atBench=covered.find(m=>workerFor(p,'round:'+m.id));
 const {opt,ints,pair}=ui,customers=p.bays.filter(m=>!m.outside);
 const lanes=customers.map(m=>`<div class="qcLane"><b>${tag(m)}</b><div>${opt('qcGate'+m.id,lotName(m),Object.entries(laneTypes),m.inspection)}</div><button class="previewFinal" type="button" data-final="${m.id}" title="Watch current final inspection" aria-label="Watch final QC for ${tag(m)}">${icon('CirclePlay')}</button></div>`).join('');
 const rows=q.history.slice(0,6).map(v=>{
   const label='WO-'+(6000+v.id)+' · L'+v.batch+' · #'+v.part;
   const when='D'+(1+Math.floor(v.minute/1440))+' · '+(v.fail?'Held':'Pass');
   return row(label,when)+(v.employee?`<small data-inspector="${v.employee}"></small>`:'')
 }).join('');
 const plans=p.bays.map(m=>floorPlan(p,m));
 const review=plans.filter(r=>r.findings>=r.review).length;
 const behind=plans.reduce((sum,r)=>sum+Math.max(0,r.due-r.checked),0);
 const summaries=p.bays.map((m,i)=>{
   const r=plans[i],missed=Math.max(0,r.due-r.checked);
   const sample=q.lanes.find(v=>v.id===m.id&&v.batch===m.batch)?.pending;
   const status=sample?'#'+fmt(sample.part)+' · '+Math.floor(sample.elapsed)+' / '+sampleSeconds+' s':
     missed?missed+' short':r.next?'Next #'+fmt(r.next):'Complete';
   const cover=!covered.includes(m)?'Unassigned':!onShift(s)?'Off shift':!flex?'On rounds':workerFor(p,'round:'+m.id)?'At bench':'On call';
   return `<div class="summary">${row(tag(m)+' · L'+m.batch,fmt(r.checked)+' / '+fmt(r.samples)+' checked')}
    ${row('In-process inspection',cover)}
    ${m.id===chosen&&covered.includes(m)?row('Assigned','<span id="benchStaff"></span>'):''}
    ${row('At '+fmt(3600/m.cycle)+' parts/h',fmt(r.perHour)+' checks/h')}
    ${row(fmt(m.done)+' / '+fmt(m.target)+' made',status)}
    ${row(fmt(r.findings)+' held',r.findings>=r.review?'Review lot':'Review at '+r.review)}</div>`
 });
 const selected=p.bays.findIndex(m=>m.id===chosen),bench=p.bays[selected];
 const focus=bench?`${summaries.splice(selected,1)[0]}
   <div class="yardActions">${action('qcBench',icon('Focus')+' View bench')+action('qcAssign',covered.includes(bench)?'Edit coverage':'Assign inspector')}</div>
   <h3>Final quality control</h3>`:'';
 const rounds=summaries.join('');
 pop(bench?'In-process inspection · '+tag(bench):'Final quality control',focus+`<section class="bankHero qcHero">
   <span class="eyebrow">PRODUCTION  →  FINAL QC  →  PACKING</span>
   <div class="qcCounts"><div><b>${fmt(inspectionQueue(p))}</b>In queue</div><div><b>${fmt(c.inspected)}</b>Checked</div><div><b>${fmt(q.samples)}</b>Floor samples</div></div>
   <div class="yardActions">${action('qcFocus',icon('Focus')+' Overview')+action('qcEnter',icon('Footprints')+' Enter lab')+action('qcTour','Rounds')}</div>
   </section>
   <section class="climatePanel">
    <div class="between"><strong>Metrology room</strong><b id="climateStatus"></b></div>
    <div class="climateRead"><b>${q.temperature.toFixed(1)} °C</b><span>${(q.temperature*1.8+32).toFixed(1)} °F</span><b>${q.humidity.toFixed(1)}% RH</b></div>
    <label class="check"><input type="checkbox" id="qcHvac" ${q.hvac?'checked':''}>Climate control · ${lab.amps} A / 3φ</label>
    <p>Release requires ${lab.stable} minutes at ${lab.temp} ± ${lab.spread} °C and ${lab.low}–${lab.high}% RH. Parts queue while the room recovers. These limits are simulation settings.</p>
   </section>
   ${flex?`<p>Assign final QC and each cell’s in-process checks in Personnel. Parts wait for someone at the lab. Floor samples take ${sampleSeconds} seconds at the cell, plus walking time.</p>`:
     `<p>One inspector per shift stays at final QC. Additional inspectors sample production across the bays. Off shift, parts wait for final release.</p>
     ${pair(ints('inspectors','QC staff per shift',q.people,1+p.bays.length,1)+ints('qcWage','Hourly rate ($)',q.wage,150,1))}`}
   <div class="summary" id="qcRoster"></div>
   ${plans.length?`<details ${review?'open':''}><summary>Floor sampling · AQL 1.0${review?' · '+review+' for review':''}${behind?' · '+behind+' short':''}</summary>
    <p>Each work order has a sample target based on lot size and general level II normal inspection. The first piece starts the checks. Later picks vary across the lot as parts finish. The hourly estimate assumes continuous production.</p>
    <p>These are simulation settings. A review flags the lot for attention. Only individual defects are held. Final QC still checks every customer part.</p>
    ${rounds}</details>`:''}
   <h3>Final check by customer lane</h3>
   <p>Choose calipers and micrometers at the granite table, the optical comparator or the bridge CMM. Changes apply to new pieces. The play button applies your choices and previews one part. Outside jobs use their separate exit.</p>
   ${lanes||'<p>Add a customer lane to bring in the comparator and CMM.</p>'}
   <details><summary>In-process inspection log · ${q.findings} held</summary>${rows||'<p>No samples yet.</p>'}</details>`,'Apply QC',()=>{
    const n=structuredClone(p);
    if(!flex)Object.assign(n.shop.qc,{people:+$('inspectors').value,wage:+$('qcWage').value});
    n.shop.qc.hvac=$('qcHvac').checked;
    if(!n.shop.qc.hvac)n.shop.qc.stable=0;
    for(const m of n.bays)if(!m.outside)m.inspection=$('qcGate'+m.id).value;
    if(n.shop.qc.hvac===q.hvac&&n.shop.qc.people===q.people&&n.shop.qc.wage===q.wage&&customers.every(m=>m.inspection===$('qcGate'+m.id).value))return true;
    return change(n,ctx.id)
   });
 const update=()=>{
  const condition={qc:{...q,hvac:$('qcHvac').checked}};
  $('climateStatus').textContent=(climateReady(condition)?'':'Hold · ')+climateLabel(condition);
  $('climateStatus').classList.toggle('off',!climateReady(condition));
  $('qcTour').disabled=!p.bays.length;
  $('qcTour').title=!p.bays.length?'Add a machine to see its inspection bench':atBench?'Follow the floor inspector':'View a sampling bench';
  if(flex){
   const worker=workerFor(p,'qc:0');
   $('qcRoster').innerHTML=row('Final QC','')+row('In-process coverage',covered.length+' / '+p.bays.length+' cells');
   $('qcRoster').querySelector('strong').textContent=worker?.name||(!onShift(s)?'Off shift':coversPost(s,'qc:0')?'Awaiting inspector':'Unassigned');
   return
  }
  const count=+$('inspectors').value;
  $('qcRoster').innerHTML=row(onShift(s)?'On shift':'Off shift','1 final · '+Math.max(0,count-1)+' on rounds')+row('Daily QC payroll',money(count*hours(s)*+$('qcWage').value))
 };
 if(bench&&covered.includes(bench)){
   const people=flex?s.personnel.workers.filter(w=>w.tasks.includes('round:'+bench.id)):
     Array.from({length:q.people-1},(_,i)=>s.postStaff?.['qc:'+(i+1)]).filter(Boolean);
   $('benchStaff').textContent=people.map(w=>w.name).join(', ')||'Floor inspectors'
 }
 $('form').oninput=update;update();
 for(const label of document.querySelectorAll('[data-inspector]')){
   const worker=s.personnel?.workers.find(w=>w.id===+label.dataset.inspector);
   label.textContent=worker?.name??'Former employee'
 }
 function applyThen(fn){
   if(!$('form').reportValidity())return;
   $('form').requestSubmit();
   if(!$('modal').open)fn()
 }
 for(const b of document.querySelectorAll('[data-final]'))b.onclick=()=>applyThen(()=>ctx.preview(+b.dataset.final,-4));
 click('qcEnter',()=>applyThen(ctx.enterLab));
 click('qcFocus',()=>applyThen(()=>ctx.quality()));
 click('qcTour',()=>applyThen(()=>{
   const plan=ctx.plan;
   const station=flex?plan.bays.find(m=>m.id===(atBench||covered[0])?.id):assigned(plan,0);
   ctx.quality(station||plan.bays[0])
 }));
 if(bench){
   click('qcBench',()=>applyThen(()=>ctx.quality(ctx.plan.bays.find(m=>m.id===bench.id),false)));
   click('qcAssign',()=>applyThen(()=>ctx.panel('personnel','round:'+bench.id)))
 }
}
export function departments(ctx){
 const {plan:p,pop,click}=ctx,s=p.shop,c=s.shipping,f=fleet(p),r=capacity(p);
 const qc=qcActive(p),tooling=toolPlan(p);
 const flex=s.personnel?.flex;
 const qcPeople=flex?s.personnel.workers.filter(w=>w.tasks.some(k=>k==='qc:0'||String(k).startsWith('round:'))).length:s.qc.people;
 const outside=!outsourceActive(p)?'Inactive':(flex?coversPost(s,'pack:outside'):s.line.packer)?'1 bench · Covered':'1 bench · Unassigned';
 pop('Shop departments',`<p>Each machine gets a shelf and a production lane. Active lots keep their staging space until pickup. Each customer lane has its own packing cart and a dedicated robot or seated packer.</p>
 <div class="summary">${row('Production',p.bays.length+' / '+report(p).slots+' bays')+row('Part transport',s.transport==='cart'?p.bays.length+(p.bays.length===1?' shop cart':' shop carts'):'Conveyors')+row('Receiving',p.bays.length+(p.bays.length===1?' shelf':' shelves')+(s.line.saw?' + bandsaw':''))+row('Blank reserve · '+warehouseArea(p)+' ft²',s.warehouse.length+' / '+warehouseSlots(p)+' positions')+row('Receiving · Tool crib',tooling.used+' / '+tooling.capacity+' bins')+row('Cell toolboxes',p.bays.length)+row('Holder carts',tooling.holders)+row('Cell inspection tables',tooling.tables)+row('In-line stations',p.bays.reduce((n,m)=>n+m.route.length,0))+row('Final QC',qc?'Table · CMM · comparator':'Gauge table')+row('QC coverage',qcPeople+' per shift')+row('Customer packing',packingCount(p))+row('Outside packing',outside)+row('Outbound staging',stagingPads(p)+(stagingPads(p)===1?' cell':' cells'))+row('Scrap bins',f.installed.length+' on site · '+f.retire.length+' to return')+row('Sack storage',sackYard(p)?s.freight.pads+' pads':'Inactive')+row('Private offices',facilityLayout(p).offices.length)+row('Restrooms',r.paired?'Men’s + women’s'+(r.wc>2?' + '+(r.wc-2)+' shared':''):r.wc+' shared')}</div>
 <p>Shipping allocates two cells per customer lane, up to six. ${manualStaging(c)?'Manual lot staging · '+(c.sorter.assigned?'one sorter per shift.':'sorter needed.'):'Automatic transfer heads place cartons on lot pallets.'} The chip yard shares one bin per active alloy across conventional hoppers. The scrap company collects any surplus.</p>
 <div class="yardActions">${action('depFloor','Resize floor')+action('depCrib','Tool crib')+action('depQC','Final QC')+action('depOffice','Office duties')+action('depScrap','Chip yard')+action('depShip','Shipping')}</div>`,'Done');
 click('depOffice',()=>ctx.panel('personnel','offices'));click('depCrib',()=>ctx.panel('crib'));click('depFloor',ctx.layout);click('depQC',()=>ctx.panel('qc'));click('depShip',()=>ctx.panel('shipping'));click('depScrap',()=>ctx.panel('reclaim'))
}
