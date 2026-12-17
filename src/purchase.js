import {catalog,unit,tag,fmt,report,ft} from './shop.mjs';
import {feederSpan} from './swiss-workholding.mjs';
import {capacity,money,steps} from './ops.mjs';
import {robotPacking} from './shipping.mjs';
import {need} from './fluids.mjs';
import {roundStock} from './drive.mjs';
import {machineSize,sizes,envelopeLabel} from './sizes.mjs';
import {pressureKit,pressureUse} from './pump-layout.mjs';
import {drawing,cycleTimes} from './workpieces.mjs';
import {configureMachine,purchaseQuote} from './purchase.mjs';

const $=id=>document.getElementById(id);
const names={highPressure:pressureKit.name,automation:'Automated tending',packingRobot:'Packing robot',
 hopper:'Chip hopper',press:'Briquetting press',sensor:'Automatic coolant fill',cart:'Transfer cart',
 belt:'Conveyor branch',vending:'Extra tool vending capacity'};
const upgrades={automation:'Tending',packingRobot:'Packing robot',sensor:'Auto fill',press:'Briquetter','Bar loading gantry':'Gantry'};
const row=(name,value)=>`<div class="between"><span>${name}</span><b>${value}</b></div>`;
const box=(id,label,state)=>`<label class="check"><input type="checkbox" id="${id}" ${state?'checked':''}>${label}</label>`;
function choice(id,label,options,current){
 return `<div><label for="${id}">${label}</label><select id="${id}">${options.map(([key,name])=>
  `<option value="${key}" ${key===current?'selected':''}>${name}</option>`).join('')}</select></div>`
}

export function purchase({plan,kind,index,size,source,pumpImage,pop,change,toast,icon}){
 const seed=source||unit(kind,plan.next,plan.bays.filter(m=>m.kind===kind).length,size);
 const {title,image,family}=catalog[kind],bars=roundStock(seed),jet=kind==='jet';
 const noun=kind==='swiss'?title:title.toLowerCase(),heading='Configure '+noun;
 let review=false,quote;
 pop(heading,`
 <div id="purchase">
  <div class="offer">
   <img alt="" src="${image}">
   <div><small>Bay ${index+1} · ${family}${source?' · Copy of '+tag(source):''}</small>
    <strong id="purchaseModel"></strong><span id="purchaseSpec"></span>
    <div id="purchaseFootprint"></div>
   </div>
  </div>
  <div id="purchaseConfig">
   <div class="pair">
    ${choice('purchaseSize','Machine size',sizes[kind].map(s=>[s.id,s.label]),seed.size)}
    ${choice('purchaseTending','Machine tending',jet?[['manual','Operator · plate cart']]:[['manual','Operator'],['auto','Automated']],seed.auto?'auto':'manual')}
   </div>
   ${jet?`<div class="summary">
     ${row('Slat table','3,200 × 1,650 mm')}${row('Height','3.05 m')}${row('Operating weight','9,592 kg')}
     ${row('Pump & controls','380–480 V · 3φ')}${row('Garnet included','100 lb')}
    </div><p>Load one precut plate per part. The head pierces the inner holes first and releases the profile last. Allow 1 gal of water and 0.75 lb of garnet per minute of jet time in this simulation.</p>`:`<label class="pumpChoice">
    <input type="checkbox" id="purchasePump" ${seed.highPressure?'checked':''}>
    <span><b>${pressureKit.name}</b><small>+${money(pressureKit.cost)} · ${pressureKit.amps} A · 3φ</small>${pressureUse(seed)}</span>
    <img src="${pumpImage}" alt="">
   </label>`}
   <div class="pair">
    ${jet?'':choice('purchaseChips','Chip handling',[['hopper','Hopper'],['press','Briquetter']],seed.press?'press':'hopper')}
    ${seed.outside?'':choice('purchasePack','Packing',[['follow','Match tending'],['person','Operator'],['robot','Robot']],seed.packMode)}
    ${jet?'':choice('purchaseFluid','Coolant',[['mix','90/10 mix'],['oil','Cutting oil']],seed.oil?'oil':'mix')}
    ${jet?'':choice('purchaseFill','Coolant top-up',[['hand','Manual'],['sensor','Automatic']],seed.tank?.auto?'sensor':'hand')}
    ${bars?choice('purchaseLoader','Bar loading',[['hand','Hand load'],['robot','Gantry']],seed.barRobot?'robot':'hand'):''}
    <div id="purchaseLightsRow">${box('purchaseLights','Allow lights-out production',seed.lights)}</div>
   </div>
   <p id="purchaseExtras"></p>
  </div>
  <div id="purchaseReview" hidden>
   <p id="purchaseSummary"></p>
   <div id="purchaseItems"></div>
   <button type="button" id="purchaseEdit" class="subtle">${icon('ArrowLeft')} Edit options</button>
  </div>
  <div id="purchaseQuote" role="status"></div>
 </div>`,'Review purchase',()=>{
   if(!quote?.ok)return false;
   if(!review){step(true);return false}
   const {added,next}=quote;
   if(!change(next,added.id))return false;
   toast(tag(added)+' · '+machineSize(added).label+' added to '+family+' · Choose a job, then order stock at Receiving');
   return true
 });
 const submit=$('modalActions').querySelector('.primary'),headingEl=$('form').querySelector('h2');
 function step(final){
   review=final;
   $('purchaseConfig').hidden=final;$('purchaseReview').hidden=!final;
   headingEl.textContent=final?'Buy this '+noun+'?':heading;
   submit.textContent=final?'Confirm purchase':'Review purchase';
   $('modal').scrollTop=0;
   headingEl.tabIndex=-1;headingEl.focus({preventScroll:true})
 }
 function update(){
   const q=configureMachine(seed,{
     size:$('purchaseSize').value,auto:$('purchaseTending').value==='auto',
     lights:$('purchaseLights').checked,highPressure:!!$('purchasePump')?.checked,
     barRobot:$('purchaseLoader')?.value==='robot',press:$('purchaseChips')?.value==='press',
     oil:$('purchaseFluid')?.value==='oil',packMode:$('purchasePack')?.value??seed.packMode,autoFill:$('purchaseFill')?.value==='sensor'
   },!!source);
   const spec=machineSize(q);
   $('purchaseModel').textContent=title+' · '+spec.label;
   $('purchaseSpec').textContent=envelopeLabel(spec);
   $('purchaseFootprint').textContent='Body '+fmt(spec.w/ft)+' × '+fmt(spec.d/ft)+' ft · '+fmt(spec.w*spec.d/ft**2)+' ft²'+
     (q.kind==='swiss'?'\n'+fmt(feederSpan(spec)/ft)+' ft wide with bar feeder':'');
   $('purchaseLightsRow').hidden=!q.auto;
   quote=purchaseQuote(plan,q,index);
   submit.disabled=!quote.ok;
   $('purchaseExtras').textContent=(quote.items||[]).filter(line=>upgrades[line.key])
     .map(({key,cost})=>upgrades[key]+' '+money(cost)).join(' · ');
   const out=$('purchaseQuote');
   if(quote.error){out.innerHTML=`<p class="purchaseWarn">${quote.error}</p>`;return}
   const {next,added:m,items,total,bill}=quote;
   const air=report(next),power=capacity(next).power,career=Number.isFinite(bill.cash);
   const fill=need(next.shop,m).error;
   const labels=[m.auto?m.lights?'Automated, lights out enabled':'Automated, staffed hours':'Operator attended',
    bars&&(m.barRobot?'Gantry loading':'Hand-loaded bars'),jet?'Abrasive cutting head':m.highPressure?'High-pressure coolant':'Standard coolant',
    m.outside?'Outside processing':robotPacking(m)?'Robot packing':'Manual packing',jet?'Pump included':m.tank.auto?'Auto fill':'Manual fill',
    jet?'100 lb garnet':fill?'Initial fill pending':fmt(m.tank.size)+' gal '+(m.oil?'cutting oil':'90/10 mix')];
   $('purchaseSummary').textContent=labels.filter(Boolean).join(' · ');
   $('purchaseItems').innerHTML=items.map(({key,cost})=>row(key===spec.id?spec.label+' base machine':
    names[key]||steps[key]?.name||key,money(cost))).join('');
   const warning=[!bill.ok&&money(bill.shortfall)+' short',fill,
     ...power.filter(([,load,limit])=>load>limit).map(([label,load,limit,u])=>label+' over by '+fmt(load-limit)+' '+u),
     air.left<0&&'Air short by '+fmt(-air.left)+' SCFM'].filter(Boolean);
   const standard=cycleTimes({...m,highPressure:false}).cycle;
   const saving=standard-m.cycle;
   out.innerHTML=`
    <div class="quoteLine between"><b>Purchase total</b><strong id="purchaseTotal">${money(total)}</strong></div>
    <div class="quoteNote">${career?bill.ok?'Cash after purchase · '+money(bill.cash):'Insufficient funds':'Creative · No funds deducted'}${next.depth!==plan.depth?' · Floor expands to '+next.depth+' ft':''}</div>
    <div class="quoteNote">In-process inspection table included · Assign coverage in Personnel</div>
    <div class="demand" aria-label="Shop demand after installation">
     <span>${icon('Zap')} ${fmt(power[0][1])} / ${fmt(power[0][2])} A · 3φ</span>
     <span>${icon('Wind')} ${fmt(air.load)} / ${fmt(next.supply)} SCFM</span>
    </div>
    <div class="quoteNote">${drawing(m).code} estimate · ${m.cycle.toFixed(1)} s per part${saving>.05?' · Pump saves '+saving.toFixed(1)+' s':''}</div>
    ${warning.length?`<p class="purchaseWarn">${warning.join(' · ')}</p>`:''}`
 }
 $('purchaseConfig').onchange=update;
 $('purchaseEdit').onclick=()=>step(false);
 update()
}
