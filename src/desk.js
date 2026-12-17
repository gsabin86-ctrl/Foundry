import {pressureKit,pressureUse} from './pump-layout.mjs';
import {retimeSetup} from './purchase.mjs';
import {showSupply,openSupply} from './material-ui.js';
import {canCover,crewNeeded} from './personnel.mjs';
import {warehousePanel} from './warehouse-panel.js';
import {fromLot} from './warehouse.mjs';
import {handBar,seatedBar} from './bar-stage.js';
import {inventory} from './tool-panel.js';
import {cribLoad} from './tooling.mjs';
import {printView} from './drawing.js';
import {warmupSeconds,warmWindow,warmRemaining,lightsOut} from './shift.mjs';
import {machineState,spindleStart} from './machine-state.mjs';
import {sizes,machineSize,envelopeLabel,fitsMachine} from './sizes.mjs';
import {swissWorkholding,feederSpan} from './swiss-workholding.mjs';
import {roundStock} from './drive.mjs';
import {moveDuties} from './task-catalog.mjs';
import {roster,stationLabel} from './roster.js';
import {liveShift} from './crew-live.js';
import {drawing,lengthYield,cycleTimes,retime} from './workpieces.mjs';
import {outfeedPockets} from './rail.mjs';
import {routeCounts} from './conveyor.mjs';
import {trayLayout} from './tray-layout.mjs';
import {exchangeSeconds,pieceRoute} from './outfeed.mjs';
import {sawCycle,sawDemand} from './saw.mjs';
import {lab} from './climate.mjs';
import {transportPanel,transportSummary,cellTransfer} from './transport-panel.js';
import {finance,balance,qualityPanel,departments,isCareer,costsUI} from './management.js';
import {machinePrice,salePrice,stationPrices} from './career.mjs';
import {coolant} from './coolant.js';
import {jetProgram} from './jet-path.mjs';
import {maxStages} from './floor.mjs';
import {garnetCapacity,garnetPrice,jetStop,garnetLpm,waterGpm} from './jet-service.mjs';
import {availableWater,dry,volume,rates,commission} from './fluids.mjs';
import {rapidLimit} from './mill-rates.mjs';
import {turnLimits} from './turn-rates.mjs';
import {inCycle} from './transfer.mjs';
import {archiveLot,busyLot,freeStock,magazine,perBar} from './materials.mjs';
import {dockPanel} from './dock-panel.js';
import {outsourceLot,outsourceActive,parts,perCarton,lotCapacity,manualCount,robotPacking,packRobotAmps,packingCount,sackSize,available,laneTypes,sumLots} from './shipping.mjs';
import {countSacks,maxSacks,threshold,schedule,fleet,sackYard} from './freight.mjs';
import {robotCell,millRail,barRobot,extraKit,guardHold,pendingBag} from './handling.mjs';
import {logistics} from './logistics.js';
import {showAirDemo} from './air-demo.js';
import {driveOK,switchLot,onShift,sourceOf,staffed} from './materials.mjs';
import {callDue,roomFor,tagged,changeover,sealBag,conveyorPaused,bagTotal,yardBalance} from './handling.mjs';
import {capacity,clock,metals,steps,runHours,isQC,finishDefaults,finishReady,baseCell,getJob,jobs,freshJob,quote,serviceRecommendation,work,hours,money,active,advance,round} from './ops.mjs';
import {catalog,installed,tag,fmt,air,report,center,ft} from './shop.mjs';
const $=id=>document.getElementById(id),all=s=>[...document.querySelectorAll(s)];
const field=id=>+$(id).value;
const bar=(load,max)=>`<div class="meter"><div style="width:${load>max?100:100*load/(max||1)}%;background:${load>max?'#d95536':load===max?'#eb9b20':'#2668e7'}"></div></div>`;
const pair=s=>`<div class="pair">${s}</div>`;
const title=(a,b)=>`<div class="between"><span>${a}</span><strong>${b}</strong></div>`;
const itm=(a,b)=>`<div class="utilityLine"><span>${a}</span><b>${b}</b></div>`;
const check=(id,label,v)=>`<label class="check"><input id="${id}" type="checkbox" ${v?'checked':''}>${label}</label>`;
const opt=(id,label,vals,current)=>`<label for="${id}">${label}</label><select id="${id}">${vals.map(([v,text])=>`<option value="${v}" ${v==current?'selected':''}>${text}</option>`).join('')}</select>`;
const range=(id,label,n)=>`<label class="between" for="${id}">${label}<strong id="${id}Out">${money(n)}/hr</strong></label><input type="range" id="${id}" min="0" max="150" step="1" value="${n}">`;
// Program durations come from the same motion blocks as the machine.
// Round only for display. Show tending separately from tool engagement.
const seconds=t=>t.toFixed(2)+' s';
function timeReport(m){
 const {cycle,program,cutting,handling}=cycleTimes(m);
 return title('Part to part',seconds(cycle))+
   `<div class="timeSplit"><span>Cutting<b>${seconds(cutting)}</b></span><span>Other moves<b>${seconds(program-cutting)}</b></span>${handling?`<span>Handling<b>${seconds(handling)}</b></span>`:''}</div>`
}
function chipWeight(kg){
 return kg>0&&kg<1?fmt(kg*1000)+' g':fmt(kg)+' kg'
}
const chipState=(s,m)=>conveyorPaused(s,m)?'Paused':m.chipBuffer>0?'Catching up':active(s,m)?'Running':'Idle';
const hasQC=m=>m.route.some(isQC)||!m.outside;
const materials=metals.map((m,i)=>[i,m.name]);
const choices=Object.entries(steps).map(([k,d])=>[k,d.name]);
function trayButton(m,icon){
 const next=steps[m.route[0]]?.name||(m.outside?'Outside packing':'Final QC');
 return `<button type="button" id="watchTray">
   <span id="trayPockets" aria-hidden="true"></span>
   <span class="trayInfo">
     <span class="between"><span id="trayHeading"></span><strong id="trayCount"></strong></span>
     <span class="trayNext">${icon('ArrowRight')}${next}</span>
     <span class="between"><span id="trayStatus"></span><span class="trayWatch">${icon('Eye')}<span id="trayAction"></span></span></span>
   </span>
 </button>
 <button type="button" id="trayTending" title="Change Swiss cell tending in Setup">
   ${icon(m.auto?'Bot':'User')}<span id="trayCrew"></span><b>Setup ${icon('ChevronRight')}</b>
 </button>`
}
const atOutfeed=(m,load)=>load.waiting||!m.auto&&load.size>1&&load.t<exchangeSeconds;
function showTray(p,m){
 const crew=$('trayCrew');
 const statusText=m.auto?(m.tray.size>1?'Robot · Linear rail':'Automated'):
   p.shop.personnel?stationLabel(p,m.id):!onShift(p.shop)?'Off shift':m.stock.operator?'Operator on shift':'Operator needed';
 if(crew.textContent!==statusText){
   crew.textContent=statusText;crew.title=statusText;
 }
 crew.classList.toggle('short',!m.auto&&!m.stock.operator&&onShift(p.shop)&&(!p.shop.personnel||crewNeeded(p,m.id)))
 const {last,lastHeld,loads}=m.tray,waiting=loads.find(a=>atOutfeed(m,a));
 // A closed load still owns the outfeed until the transfer clears it.
 const {seated:count,behind}=outfeedPockets(m,waiting);
 const buffered=m.tray.buffer??[],checking=buffered.some(a=>a.sampled);
 const size=waiting?.size??m.tray.size,held=waiting?.bad??m.tray.held;
 const routed=pieceRoute(m),rejects=m.tray.rejects||0;
 const pockets=$('trayPockets'),mark=[m.done,size,count,held,behind,buffered.length,checking,rejects,loads.length,waiting?.n,waiting?.waiting].join('/');
 if(pockets.dataset.mark===mark)return;
 pockets.dataset.mark=mark;
 const single=size===1,bin=!single&&(waiting?!!waiting.bin:!m.auto);
 const {capacity,side}=trayLayout({...m,auto:!bin});
 const cells=single?1:capacity;
 if(pockets.childElementCount!==cells){
   pockets.className=single?'single':bin?'molded':'';
   pockets.style.setProperty('--tray-side',side);
   pockets.innerHTML='<i></i>'.repeat(cells);
   $('trayHeading').textContent=single?'Single part':bin?'Molded parts bin':routed?'Good tray':'Outfeed tray';
   $('trayAction').textContent=single?'Watch part':bin?'Watch bin':'Watch tray'
 }
 for(const [i,dot] of [...pockets.children].entries())dot.className=i<count?'filled':i<size?'':'unused';
 const partial=count+behind+buffered.length+m.target-m.done;
 $('trayCount').textContent=size===1?'1 part':count+' / '+size;
 const status=$('trayStatus');
 status.classList.toggle('flagged',held>0||rejects>0);
 const sent=last+(last===1?' part':' parts');
 status.textContent=checking?'In-process check · #'+buffered.find(a=>a.sampled).n:routed&&(behind||rejects)?[behind?'1 in cell':'',behind>1?(behind-1)+' queued':'',rejects?rejects+' held':''].filter(Boolean).join(' · '):behind?m.tray.picks.length+' at pickup':waiting?(waiting.waiting?'At outfeed':'Placing bin'):held?held+' flagged':partial===0?(last?'Final sent · '+sent:'Lot complete'):
   size===1?'Each cutoff':partial<size?'Sends at '+partial:loads.length?fmt(loads.length)+' in transit':
   last&&!count?'Last sent · '+sent:(size-count)+' to go';
 status.title=routed?'Seated · '+count+'   /   In cell · '+behind+'   /   Hold trays · '+rejects:waiting?'At outfeed · '+count+' total · '+held+' held':last?'Last transfer · '+last+' total · '+lastHeld+' held':''
}
const two=n=>String(n).padStart(2,'0');
function countdown(seconds){
  const left=Math.ceil(seconds-1e-7);
  return two(Math.floor(left/60))+':'+two(left%60)
}
function shiftNote(s){
  if(hours(s)===24)return 'The floor stays lit across shifts. Continuous operation skips morning warm-up.';
  return 'Staffed from 00:00 to '+two(hours(s))+':00. Only automated cells with lights-out enabled and fully automated routes can run overnight. Other spindles warm up from 00:00 to 00:15 after shutdown.'
}
function clockStep(s,choice){
  if(choice>0)return choice;
  const now=s.minutes%1440;
  if(choice===-1)return hours(s)*60-now;
  if(choice===-2)return 1440-now;
  return (warmWindow(s)?0:1440)+warmupSeconds/60-now
}
function indicator(m){
   const state=m.state;
   const label=state==='off'?m.reason:m===spindleStart?'Warming up':state==='production'?'In production':state==='idle'?'Idle':'Alarm';
   return '<span id="machineSignal" data-status="'+state+'" title="'+m.reason+'">'+label+'</span>'
}
function finishControls(m,j,icon,flex){
 const f=m.finishing[j];
 if(!f)return '';
 const modes=[['auto','Bot','Automated'],['staffed','User','Staffed']];
 return `<div class="finishControls">
    <div class="finishModes" role="group" aria-label="Step ${j+1} tending">${modes.map(([key,glyph,name])=>`<button data-finish-mode="${j}" value="${key}" aria-pressed="${(key==='staffed')===f.staffed}">${icon(glyph)}${name}</button>`).join('')}</div>
    ${f.staffed?`<div ${flex?'hidden':''}>${check('finishAssign'+j,'Operator on each shift',f.assigned)}
       ${range('finishRate'+j,'Hourly rate',f.wage)}</div>
       <div class="finishState" id="finishState${j}"></div>`:''}
   </div>`
}
export function controls(ctx){
 const {icon,num,pop,change,click,toast}=ctx;
 const shift=liveShift(ctx);
 ctx.showShift=shift.open;
 let tab='job',lastCell,last=0,autosaved=0;
 const numField=(id,label,v,hi=10000000,lo=0,step=.01)=>num(id,label,v,hi,lo,step);
 const ints=(id,label,v,hi,lo=0)=>numField(id,label,v,hi,lo,1);
 function showTime(force=false){
  const {shop:s,bays}=ctx.plan,label=clock(s,true),el=$('shopClock');
  if(el.textContent!==label)el.textContent=label;
  else if(!force)return;
  shiftBadge(s,bays)
 }
 function shiftBadge(s,bays){
  const badge=$('shiftStatus'),left=(hours(s)*60-s.minutes%1440)*60;
  const warm=warmWindow(s)&&bays.find(m=>machineState(s,m)===spindleStart);
  badge.hidden=hours(s)===24||left>300&&!warm;
  if(badge.hidden)return;
  const text=warm?'Warm-up · '+countdown(warmRemaining(s,warm)):onShift(s)?'Closing · '+countdown(left):'Lights out';
  badge.classList.toggle('warming',!!warm);
  if(badge.textContent!==text)badge.innerHTML=icon(warm?'Sun':'Moon')+'<span>'+text+'</span>';
  badge.title=text+' · Production clock';
  badge.setAttribute('aria-label',badge.title)
 }
 function live(){
  const p=ctx.plan,s=p.shop,m=p.bays.find(o=>o.id===ctx.id);
  showTime(true);
  shift.update();
  if($('cellWorker')&&m)$('cellWorker').textContent=stationLabel(p,m.id);
  const counts=p.bays.map((v,i)=>routeCounts(p,v,i));
  const pending=counts.reduce((n,a)=>n+a.pending,0);
  $('partCount').textContent=fmt(s.line.queue+s.line.packed+s.vendor)+' good';
  $('partCount').title=fmt(pending)+' on route across all cells';
  const bins=fleet(p).installed.length;
  $('wasteNum').textContent=bins?bins+(bins===1?' bin':' bins')+' · '+fmt(s.bins.reduce((sum,b)=>sum+b.kg,0))+' kg':sackYard(p)?countSacks(s.freight)+' sacks':'Empty';
  const L=s.line,sackLimit=sackSize(s);
  balance(p);
  if($('transportNum'))$('transportNum').textContent=transportSummary(p);
  if($('cellTransfer')&&m)$('cellTransfer').textContent=cellTransfer(p,m);
  if($('loadsNum'))$('loadsNum').textContent=s.freight.rig?(s.freight.rig.kind==='customer'?'Shipping':'Scrap')+' · '+Math.floor(s.freight.rig.time/schedule(s.freight.rig).duration*100)+'%':fmt(available(s.shipping.limits))+' lb';
  const incoming=p.bays.filter(v=>v.stock.ordered).length;
  if($('stockNum')){
    const job=p.bays.find(v=>v.id===L.sawId);
    const missing=L.saw&&onShift(s)&&!L.attendant&&crewNeeded(p,'saw')&&!canCover(s,'saw');
    const pending=incoming?incoming+' on order':'Orders';
    $('stockNum').textContent=missing?'Saw needs staff':L.haul?.source==='inbound'?'Unloading':!L.saw?pending:!onShift(s)?'Off shift':
      !L.attendant?job?'Saw waiting':incoming?pending:'Saw on call':job?'Saw '+(lengthYield(job)-job.stock.remnant+1)+'/'+lengthYield(job)+' · '+Math.ceil(sawCycle(L,job)-L.cutTime)+'s':incoming?pending:'Saw ready'
  }
  if($('fluidNum'))$('fluidNum').textContent=fmt(s.fluids.oil)+' oil · '+fmt(s.fluids.concentrate)+' mix';
  if($('packNum')){
    const c=s.shipping,tote=c.lots.find(v=>v.ready)||outsourceLot(c);
    $('packNum').textContent=!packingCount(p)&&!outsourceActive(p)?'Inactive':!staffed(s,'packer')&&manualCount(p)?(onShift(s)?'No packer':'Off shift'):!L.cartons&&!tote?.open?'No cartons':
      tote?fmt(tote.filled||0)+' / '+fmt(lotCapacity(c,tote,c.outsource.lots.includes(tote)?tote:p.bays.find(m=>m.id===tote.id)))+' pcs':fmt(L.cartons)+' cartons'
  }
  if(m&&$('stockSummary')){
    const a=m.stock,k=sourceOf(p,m);
    const bar=k==='round',qty=freeStock(p,m);
    const picked=bar?0:inCycle(m);
    $('stockSummary').innerHTML=title(bar?'Bar magazine':m.jet?'Plate cart':'Working tray',bar?(Math.ceil(a.local/perBar(m))+Number(seatedBar(m)))+' / '+magazine(m)+' bars':(a.local-picked)+' / 12'+(picked?' · 1 in cycle':''))+itm(bar?'Waist rack':a.transfer?'Indexing pallet':'Receiving dock',fmt(a.staged-Number(bar&&(handBar(m,p)||seatedBar(m))))+(bar?' bars'+(handBar(m,p)?barRobot(m)?' · 1 gripped':' · 1 in hand':''):' blanks'))+itm(k==='cut'?'Free at saw':'Available on shelf',fmt(qty)+(bar?' bars':' blanks'))+(a.ordered?itm('Vendor balance',fmt(a.ordered)):'')+(L.haul?.id===m.id&&!L.haul.placed?itm('Forklift',L.haul.source==='inbound'?'Receiving':L.haul.picked?'In transit':'Dispatched'):'');
    if(!bar&&fromLot(p,m))$('stockSummary').innerHTML+=itm('In blank reserve',fmt(fromLot(p,m))+' blanks');
    if(k==='cut'){
      const {order}=sawDemand(p,m);
      $('stockSummary').innerHTML+=itm('Flat bar on rack',fmt(a.square)+' lengths')+(order?itm('Order at Receiving',fmt(order)+' more length'+(order===1?'':'s')):'')
    }
    $('matFocus').innerHTML=icon('Warehouse')+' '+(qty?'Stage material':a.ordered?'Track delivery':'Material supply')+' '+icon('ChevronRight');
    $('tankFocus').innerHTML=m.jet?icon('Fan')+' Garnet · '+fmt(m.jet.garnet)+' lb '+icon('ChevronRight'):icon('Fan')+' '+(dry(m)?'Fill tank':m.oil?'Oil':'Coolant')+' · '+fmt(volume(m.tank))+' / '+m.tank.size+' gal '+icon('ChevronRight')
  }
  if(m?.jet&&$('jetLevels')){
    const j=m.jet,amount=garnetCapacity-j.garnet;
    $('jetLevels').innerHTML=title('Garnet',fmt(j.garnet)+' / '+garnetCapacity+' lb')+bar(j.garnet,garnetCapacity)+
      title('Shop water left today',fmt(availableWater(s))+' gal')+title('Water used',fmt(j.water)+' gal')+
      title('Spent garnet',fmt(j.used)+' lb')+title('Plate scrap',fmt(j.offcuts)+' kg');
    $('jetFill').disabled=amount<.01;
    $('jetFill').textContent='Refill garnet'+(isCareer(p)?' · '+money(garnetPrice*amount):'');
    $('jetAlert').textContent=jetStop(s,m)
  }
  if(m&&$('liveChip')){
    const b=s.bins[m.material],r=s.run,going=tagged(s,m);
    const status=going?ctx.view.truckPose?.label||'Dispatched':!roomFor(p,m)?'Bin space needed':callDue(p,m)?'Pickup queued':'Filling at machine';
    $('liveChip').innerHTML=m.press?title(pendingBag(s,m)?'Awaiting forklift':'Super sack',fmt(m.sack)+' / '+fmt(sackLimit)+' kg')+bar(m.sack,sackLimit)+title('Sealed · this grade',fmt(b.sealed)+' kg')+title(m.oil?'Recovered oil':'Recovered mix',fmt(m.oil?b.oilL:b.mixL)+' L')+itm('Recovery totals','All cells on this alloy'):
       title(status,'')+title('Local hopper',fmt(m.hopper)+' / '+fmt(m.boxLimit)+' kg')+bar(m.hopper,m.boxLimit)+
       title('On forklift',fmt(going&&r.picked&&!r.dumped?r.kg:0)+' kg')+title('Outdoor bin',fmt(b.kg)+' / '+fmt(b.cap)+' kg')+title('Trips · this alloy',b.trips);
    $('liveChip').insertAdjacentHTML('afterbegin',title('Chip conveyor',chipState(s,m))+title('Inside machine',chipWeight(m.chipBuffer)));
    if($('closeBag'))$('closeBag').disabled=pendingBag(s,m)||m.sack<=0;
    if($('sendHopper')){
      $('sendHopper').disabled=!going&&m.hopper<=0;
      $('sendHopper').dataset.action=going||m.waiting?'follow':'send';
      $('sendHopper').textContent=going||m.waiting?'Follow forklift':'Send hopper'
    }
  }
  if(m&&$('inspect').querySelector('.finishState'))m.finishing.forEach((f,j)=>{
    const out=$('finishState'+j);
    if(!out||!f?.staffed)return;
    out.classList.toggle('short',!finishReady(s,m,j));
    out.textContent=s.personnel?.flex?(!f.assigned?'Assign in Personnel':finishReady(s,m,j)?'Operator present':'Parts queue here until an operator arrives'):!f.assigned?'Line paused · Assign an operator':!onShift(s)?'Line paused · Off shift':hours(s)+' h/day · '+money(f.wage*hours(s))+' labor/day'
  });
  if(m&&$('machineSignal')){
    const signal=machineState(s,m);
    if($('machineSignal').title!==signal.reason)$('machineSignal').outerHTML=indicator(signal)
  }
  if(m&&$('liveJob')){
    if(m.tray&&$('watchTray'))showTray(p,m);
    const supply=showSupply($('jobSupply'),ctx,m);
    const signal=machineState(s,m),status=signal.state==='idle'&&!m.stock.local&&m.done<m.target&&
      (/stock|tray|bar loading/i.test(signal.reason)||signal.reason==='Operator needed'&&canCover(s,m))?supply.title:signal.reason;
    const turning=!machineSize(m).travel;
    const v=turning?ctx.view.engines.get(m.id)?.turnPose:ctx.view.samples[m.id]?.tending;
    const rate=active(s,m)&&v?.rapidIPM?v:null;
    const limit=turning?turnLimits(m).rapidIPM:machineSize(m).rapid??rapidLimit(m);
    const left=warmRemaining(s,m);
    const paused=!m.jet&&conveyorPaused(s,m),note=$('chipNoteLive');
    note.hidden=!paused&&!m.chipBuffer;
    if(!note.hidden)note.textContent='Chip conveyor '+chipState(s,m).toLowerCase()+' · '+chipWeight(m.chipBuffer)+' inside';
    const stage=signal.state==='production'?v?.stage||'Machining':status;
    $('cycleStage').textContent=stage;
    $('cycleElapsed').textContent=m.seconds.toFixed(1)+' / '+m.cycle.toFixed(1)+' s';
    $('cycleProgress').style.width=(100*m.seconds/m.cycle)+'%';
    $('machineMotion').innerHTML=signal.state==='off'?title('Next shift','00:00'):
      signal===spindleStart?title('Warm-up · '+fmt(v?.rpm||0)+' rpm',countdown(left))+bar(warmupSeconds-left,warmupSeconds):
      m.jet&&active(s,m)&&v?.jet?title(v.kind==='pierce'?'Piercing':'Abrasive feed',v.ipm.toFixed(1)+' ipm'):
      rate?.exchange!=null?title(rate.stage,rate.changeSeconds.toFixed(2)+' s change'):
      rate?.rapid?title('Rapid '+(rate.rapidAxis||'travel'),Math.round(rate.ipm)+' / '+Math.round(rate.rapidIPM)+' ipm'):
      rate?.feedRate?title(rate.contact?'Cutting feed':'Entry feed',(turning?rate.ipr.toFixed(4)+' in/rev':rate.ipm.toFixed(1)+' ipm')+' · '+rate.rpm+' rpm'):
      title('Rapid limit',Math.round(limit)+' ipm');
    const {pending,held,released}=counts[p.bays.indexOf(m)];
    const check=s.qc.lanes.find(a=>a.id===m.id&&a.batch===m.batch)?.pending;
    $('liveJob').innerHTML=title(status,fmt(m.done)+' / '+fmt(m.target))+bar(m.done,m.target)+title(fmt(pending)+' on route',fmt(held)+' held')+title(m.outside?'To outside packing':m.assembly?'To assembly':'To packing',fmt(released))+`<div class="smallText">${check?'In-process check · part #'+fmt(check.part):hasQC(m)?'Route includes inspection.':'No inline or final inspection.'} ${m.force?'Next piece flagged.':''}</div>`;
  }
 }
 function update(t,changed){
   if(changed)ctx.stats();
   if(changed||t-last>370){last=t;live()}else showTime()
   if(t-autosaved>5000){autosaved=t;ctx.persist()}
 }
 function cards(){
   const p=ctx.plan,s=p.shop,r=capacity(p);
   const crib=cribLoad(p);
   const rows=[['transport','Waypoints','Part transport',''],['stock','Warehouse','Receiving',''],['crib','Wrench','Tool crib',crib.used+' / '+crib.capacity+' bins'],['qc','Ruler','Final QC',''],['pack','Package','Packing',''],['shipping','Route','Shipping',''],['loads','Truck','Truck loads',''],['power','Zap','Power',fmt(r.power[0][1])+' / '+fmt(s.phase3)+' A'],['fluid','Fan','Coolant',fmt(s.fluids.oil)+' gal oil'],['personnel','CircleUserRound','Personnel',r.crew+(r.crew===1?' person':' people')],['crew','User','Staff & costs',r.crew+' per shift'],['reclaim','Boxes','Chip yard',''],['areas','LayoutGrid','Departments',p.bays.length+(p.bays.length===1?' lane':' lanes')]];
   $('systems').innerHTML=rows.map(([id,ic,label,v])=>`<button data-system="${id}" class="${r.alerts.some(q=>q[0]===id||id==='stock'&&q[0]==='intake')?'problem':''}"><span>${icon(ic)}${label}</span><small ${id==='transport'?'id="transportNum"':id==='qc'?'id="qcNum"':id==='shipping'?'id="shipNum"':id==='loads'?'id="loadsNum"':id==='reclaim'?'id="wasteNum"':id==='stock'?'id="stockNum"':id==='pack'?'id="packNum"':id==='fluid'?'id="fluidNum"':''}>${v}</small></button>`).join('');
   all('[data-system]').forEach(el=>el.onclick=()=>panel(el.dataset.system));live()
 }
 function set(k,v){
   const p=structuredClone(ctx.plan),m=p.bays.find(m=>m.id===ctx.id);m[k]=v;
   if(!hasQC(m))m.force=false;
   change(p,m.id)
 }
 function inspect(openTab){
   const el=$('inspect'),p=ctx.plan,m=p.bays.find(m=>m.id===ctx.id);
   el.hidden=!m;if(!m){lastCell=null;el.innerHTML='';return}
   if(m.id!==lastCell){tab='job';el.scrollTop=0;lastCell=m.id}
   if(typeof openTab==='string')tab=openTab;
   const j=getJob(m),c=installed(m),i=p.bays.indexOf(m),s=p.shop;
   const team=(s.personnel?.flex||!m.auto||roundStock(m))?'<button type="button" class="lightBtn" id="cellStaff">'+icon('User')+'<span id="cellWorker"></span>'+icon('ChevronRight')+'</button>':'';
   let content='';
   const pumpView=`<button type="button" class="lightBtn" id="viewPump">${icon('Eye')} View pump</button>`;
   if(tab==='job'){
     content=`<div class="order">
       <div class="kicker">${work(s,m)} &nbsp; / &nbsp; ${j[1]}</div><h3>${j[0]}</h3>
       <div class="row sub"><b class="alloy" style="background:${metals[m.material].color}"></b>${metals[m.material].name} · ${seconds(cycleTimes(m).cutting)} cutting</div></div>
       <div id="jobSupply" class="supplyCue"></div>
       <button id="cellWait" aria-controls="shiftOverview" hidden></button>
       ${printView(m)}
       <div class="cycleReadback">
        <div class="between"><b id="cycleStage"></b><span id="cycleElapsed"></span></div>
        <div class="meter"><div id="cycleProgress"></div></div>
        <details><summary>Machine timing</summary>${timeReport(m)}</details>
        <div id="chipNoteLive" hidden></div>
       </div>
       <div class="summary" id="liveJob"></div>
       ${s.transport==='cart'?`<button type="button" class="lightBtn" id="cartInfo">${icon('Waypoints')}<span id="cellTransfer"></span>${icon('ChevronRight')}</button>`:''}
       ${m.kind==='swiss'?trayButton(m,icon):''}
       <div id="machineMotion" class="mini"></div>
       ${robotCell(m)?`<div class="gateTools"><button id="seeGuard">${icon('ScanLine')} View cell</button><button id="changeGate" class="${guardHold(m)?'hold':''}">${m.guard==='open'?'Close gate':m.guard==='reset'?'Restart':'Open gate'}</button></div>`:''}
       ${barRobot(m)?`<button class="lightBtn" id="watchLoader">${icon('Eye')} Watch bar loader</button>`:''}
       ${m.kind==='swiss'?`<button class="lightBtn" id="serviceDoor">${icon('Wrench')} ${ctx.doorLabel(m)}</button>`:''}
       <button class="primary wide" id="operateMill">${icon('Gauge')} Operate ${m.jet?'waterjet':m.kind==='mill'||m.kind==='five'?'mill':'lathe'}</button>
       <button class="lightBtn" id="showProcess">${icon('CirclePlay')} Watch cycle</button>
       <button class="lightBtn" id="editJob">${icon('ClipboardList')} Edit or start work order</button>
       <div class="chipReadout" id="stockSummary"></div><button class="lightBtn" id="matFocus">${icon('Warehouse')} Material supply ${icon('ChevronRight')}</button>
       <button class="lightBtn" id="tankFocus"></button>
       ${m.highPressure?pumpView:''}
       <div class="tableRows">${isCareer(p)?itm('Sale per part',m.outside?'Outside processing':money(salePrice(m)))+itm('Sell equipment',money(.6*machinePrice(m,p))):''}${itm('Power / air',fmt(m.amps+(m.press?m.pressAmps:0))+' A · '+m.phase+'φ · '+fmt(air(m))+' SCFM')}${extraKit(m)?itm(extraKit(m).name,extraKit(m).amps+' A · 3φ'):''}${m.highPressure?itm('Coolant pump',pressureKit.amps+' A · 3φ'):''}${itm('Tending',m.auto?'Automated':'Operator attended')}${itm('Schedule',runHours(s,m)+' h/day'+(m.finishing.some(f=>f?.staffed)?' · staffed route':m.auto&&m.lights?' · lights out':''))}${itm('Destination',m.outside?'Outside processing':'Customer shipping')}${itm('Inspection',[...m.route.filter(isQC).map(k=>steps[k].abbr),...(!m.outside?['Final · '+laneTypes[m.inspection]]:[])].join(' + ')||'None')+itm('Part weight',(m.unitLb||parts(m)).toFixed(3)+' lb')+itm('Pieces per carton',perCarton(s.shipping,m)?fmt(perCarton(s.shipping,m)):'Check fit')}</div>
       ${s.personnel?team:''}
       <button class="lightBtn" id="toolStorage">${icon('Wrench')} Tool storage ${icon('ChevronRight')}</button>
       <h4>Tool list</h4><div class="toolsList">${j[2].split('|').map((v,i)=>`<div><b>T0${i+1}</b> ${v}</div>`).join('')}</div>
       `
   }else if(m.jet&&tab==='chips'){
     const jet=jetProgram(m);
     content=`<h3>Cutting supply</h3><p class="mini" id="jetAlert" role="status"></p>
       <div class="summary" id="jetLevels"></div>
       <button id="jetFill" class="primary wide"></button>
       <button id="jetSupply" class="lightBtn">Shop water supply ${icon('ChevronRight')}</button>
       <h4>Per part · ${j[1]}</h4>
       <div class="summary">${title('Jet on',seconds(jet.cutting))+title('Process water',fmt(jet.cutting*waterGpm/60)+' gal')+
         title('Garnet',fmt(jet.cutting*garnetLpm/60)+' lb')+title('Plate scrap',fmt(j[4])+' kg')}</div>
       <p class="mini">The pump draws water and garnet only during piercing and cutting. Plate remnants and spent abrasive are tracked separately from the shop’s metal chips.</p>`
   }else if(tab==='chips'){
     content=`<div class="order"><h3><b class="alloy" style="background:${metals[m.material].color}"></b> ${metals[m.material].name}</h3>
      <p class="mini">${m.press?'Rear conveyor → press → super sack':'Rear conveyor → tipping hopper → outdoor bin'}</p></div>
      <div id="liveChip" class="chipReadout"></div>
      <div class="chipButtons"><button id="chipFocus" class="lightBtn">${icon('Focus')} View discharge</button>
      ${m.press?'<button class="primary" id="closeBag">Seal sack</button>':'<button class="primary" id="sendHopper">Send hopper</button>'}</div>
      <form id="batchConfig">
      ${opt('handling','Chip handling',[[0,'Forklift & tipping hopper'],[1,'Briquetting press & super sack']],+m.press)}
      <div id="hopperFields">${pair(numField('boxLimit','Hopper (kg)',m.boxLimit,10000,1)+numField('boxPrice','Hopper price ($)',m.boxPrice,1e7))}
      <p class="chipNote">Pickup at 85% full, at lot end, or on the chip yard schedule. During exchange, chips collect inside the machine. The conveyor clears them when the hopper returns.</p></div>
      <div id="pressFields">${pair(numField('pressPrice','Press price ($)',m.pressPrice,1e8)+numField('pressAmps','3-phase amps',m.pressAmps,5000))}
      ${numField('rate','Maximum recovery (L / kg of chips)',m.rate,5)}
      <p class="chipNote">A local press squeezes out ${m.oil?'cutting oil':'coolant'} and drops briquettes into a ${fmt(s.shipping.limits.fill)} lb super sack. While the forklift swaps sacks, cutting continues and loose chips collect inside the machine.</p></div>
      <div class="chipReadout" id="chipCost"></div>
      <button class="primary wide" id="applyChips">Apply chip handling</button></form>`
   }else if(tab==='route'){
    const first=m.route.findIndex(isQC),post=m.route.findIndex(k=>!isQC(k));
    const handling=millRail(m)?'A rail robot serves each automatic station. Staffed stations keep their operators.':m.tray?.size>1?m.auto?'One robot travels on a rail between the Swiss outfeed, inspection and automated finishing. Cutoffs wait in separate pickup pockets until it returns.':'The operator moves each cutoff through its checks and finishing steps, then seats it in a separate pocket.':!roundStock(m)&&m.route.length?'An operator carries each part between stations and loads the finished parts for transport.':'Stations run in order.';
    content=`<button type="button" class="lightBtn" id="cellTransport">${icon('Waypoints')} Part transport · ${s.transport==='cart'?'Shop cart':'Conveyors'} ${icon('ChevronRight')}</button><p class="mini">${handling} ${s.personnel?.flex?'Assign staffed steps in Personnel. Parts wait at each step until someone arrives.':'A staffed finishing step pauses the line when its operator is absent.'}</p>
     <div class="routeList">${m.route.map((k,i)=>`<section class="routeStep"><div class="stageLine">
      <b style="background:${steps[k].color}">${i+1}</b>
      <button data-watch="${i}" title="Watch this station">${steps[k].name}${icon('Eye')}</button>
      <button data-up="${i}" aria-label="Move step up" ${i===0?'disabled':''}>${icon('ArrowUp')}</button>
      <button data-down="${i}" aria-label="Move step down" ${i===m.route.length-1?'disabled':''}>${icon('ArrowDown')}</button>
      <button data-delete="${i}" aria-label="Remove step">${icon('X')}</button>
     </div>${finishControls(m,i,icon,s.personnel?.flex)}</section>`).join('')||'<p>No in-cell processes.</p>'}</div>
     <p class="mini">${s.transport==='cart'?'After the last cell operation, an employee pushes the cart to ':'The shop conveyor takes finished parts to '}${m.outside?'outside packing.':'final QC, then packing.'}</p>
     <div class="addStep">${opt('step','Add a station',isCareer(p)?choices.map(([k,name])=>[k,name+' · '+money(stationPrices[k])]):choices,first<0?'optical':'blast')}<button class="primary" id="addStep" ${m.route.length>=maxStages(m)?'disabled':''}>${icon('Plus')} Add</button></div>
     <p class="mini">${m.route.length} of ${maxStages(m)} stations · ${first<0?'No in-line inspection':post<0?'Inspection only':first>post?'Finishing starts before QC':'QC before finishing'}</p>
     ${opt('destination','Outbound door',[[0,'Customer shipping'],[1,'Outside processing']],+m.outside)}
     ${m.outside?`<button class="lightBtn" id="editOutsource">${icon('Package')} Outside packing · ${perCarton(s.shipping,m)||'Check'} pcs / box</button>`:`<button class="lightBtn" id="editRunway">${icon('Route')} Shipping · ${m.assembly?'Assembly':laneTypes[m.inspection]}</button>`}
     ${hasQC(m)?`<button class="lightBtn" id="fail" ${m.done>=m.target||m.force?'disabled':''}>${icon('Scan')} ${m.force?'Next piece flagged':'Fail next inspection'}</button>
     <p class="mini">A failed piece goes to the red hold tray at the first check. ${m.every?'Every '+m.every+'th piece fails in this scenario.':'Automatic defects are off.'}</p>`:''}`;
   }else if(m.jet){
     content=`<h3>OMAX 55100</h3>
      <div class="summary">${title('Footprint',c.w.toFixed(2)+' × '+c.d+' m')+title('Height',c.h+' m')+
      title('Operating weight',fmt(c.operatingKg)+' kg')+title('Table',c.table.join(' × ')+' mm')+
      title('X / Y travel',c.travel.slice(0,2).join(' × ')+' mm')+title('Motorized Z',c.travel[2]+' mm')+
      title('Rapid limit',c.rapid+' ipm')+title('Power','380–480 V · 3φ')}</div>
      <h4>Operator & utilities</h4>${team}
      <p class="mini">The operator loads a plate from the cart and clamps it to the slats. The head moves over the plate. Assign the operator in Personnel.</p>
      <div class="summary">${title('Machine load',fmt(m.amps)+' A · '+fmt(m.flow)+' SCFM')+title('Water',waterGpm+' gal/min')+title('Garnet',garnetLpm+' lb/min')}</div>
      <p class="mini">Loads, cost and consumption are simulation estimates. This bay fits four downstream stations.</p>`
   }else{
     const tending=m.kind==='swiss'?opt('tending','Swiss cell tending',[[1,'Automated'],[0,'Operator attended']],+m.auto)+'<p id="tendingNote" class="mini"></p>':'';
     content=`<form id="cellForm">
      ${tending}
      ${opt('machineSize','Machine size',sizes[m.kind].map(v=>[v.id,v.label]),c.id)}
      <div class="summary" id="sizeInfo"></div>
      ${c.chuck?pair(numField('jawMin','Min. bar Ø (mm)',m.jawMin??0,c.bar)+numField('jawMax','Max. bar Ø (mm)',m.jawMax??c.bar,c.bar)):''}
      <p class="mini" id="sizeWarning" role="status"></p>
      ${tending?'':opt('tending','Machine tending',[[1,'Automated'],[0,'Operator attended']],+m.auto)}
      ${roundStock(m)?opt('barLoader','Bar magazine loading',[[0,'Hand load from rack'],[1,'Robot gantry from rack']],+barRobot(m)):
        opt('postHandling','Post-process handling',[['match','Match machine tending'],['robot','Rail robot'],['pallet','Hand transfer']],m.postRobot==null?'match':m.postRobot?'robot':'pallet')}
      <p class="mini" id="automationNote"></p>
      <p class="mini" id="guardsNote">Opening the robot gate holds this cell until you close the gate and restart.</p>
      <div class="retrofit">
       ${check('highPressure',pressureKit.name,!!m.highPressure)}
       <p class="mini">${pressureUse(m)} ${pressureKit.amps} A · 3φ · ${m.highPressure?'Installed':money(pressureKit.cost)}</p>
       ${m.highPressure?pumpView:''}
      </div>
      <div id="lightsRow" ${m.auto?'':'hidden'}>${check('lights','Allow lights-out production',m.lights)}</div>
      ${team}
      <div id="wageRow" ${m.auto?'hidden':''}>${check('machineOperator','Operator on each shift',m.stock.operator)}${range('wage','Operator rate',m.wage)}</div>
      <p class="mini" id="kit">${m.auto?c.kit:c.manual} · Rear chip conveyor</p>
      ${pair(num('flow','Machine SCFM',m.flow)+num('extra','Automation SCFM',m.extra)+num('finish','Each finish SCFM',m.finish)+numField('amps','Machine amps',m.amps,5000))}
      ${pair('<div>'+opt('phase','Supply',[[3,'3-phase'],[1,'1-phase']],m.phase)+'</div>'+numField('price','Machine price ($)',m.price,1e8))}
      ${opt('oil','Coolant',[[1,'100% cutting oil'],[0,'90% water / 10% concentrate']],+m.oil)}
      ${numField('fluid','Base fluid loss before recovery (gal/h)',m.fluid,5,0,.001)}
      <div class="summary" id="cellPreview"></div>
      <p class="mini">Allow 1.2 m in front and 1 m behind for service in this layout. Dimensions and utility ratings are game estimates.</p>
      <button type="submit" class="primary wide" id="cellSave">Apply setup</button>
     </form>`
   }
   el.innerHTML=`<div class="panelTop"><div class="between"><div class="row"><h2>${c.title}</h2><span class="percent">${tag(m)}</span></div><button aria-label="Close inspector" id="closeInspect">${icon('X')}</button></div><div class="between sub"><span>Bay ${i+1} · ${c.label}</span>${indicator(machineState(s,m))}</div>
    <div class="tabs">${[['job','Work order'],['route','Route'],['chips',m.jet?'Supply':'Chips'],['setup','Setup']].map(([k,t])=>`<button data-tab="${k}" class="${k===tab?'on':''}">${t}</button>`).join('')}</div></div>
    <div class="scrollBody">${content}</div>
    <div class="actions"><button id="focusCell" title="Focus on bay">${icon('Focus')}</button><button id="remove" class="danger" title="Remove machine">${icon('Trash2')}</button><button id="copy" title="Duplicate machine">${icon('Copy')}</button><button id="visit" class="primary">${icon('Footprints')} Walk here</button></div>`;
   costsUI(p,el);
   all('[data-tab]').forEach(el=>el.onclick=()=>{tab=el.dataset.tab;inspect()});
   if($('cellStaff')){
     $('cellWorker').textContent=stationLabel(p,m.id);
     click('cellStaff',()=>roster(ctx,m.id))
   }
   click('closeInspect',()=>ctx.select(null));click('visit',()=>ctx.walk());
   click('focusCell',()=>ctx.view.focusCell(i));
   click('copy',()=>ctx.duplicate(m,i+1));
   click('remove',()=>{if(busyLot(p,m)){toast('Finish pending material moves before removing this cell');return}const next=structuredClone(ctx.plan);try{archiveLot(next,next.bays[i])}catch(error){toast(error.message);return}if(!m.jet)next.shop.fluids.drained+=volume(m.tank);changeover(next.shop,next.bays[i]);next.bays.splice(i,1);change(next);toast(tag(m)+' removed'+(isCareer(p)?' · '+money(.6*machinePrice(m,p))+' returned':'')+(next.depth!==p.depth?' · Floor resized':' · Click Remove bay to close the gap'))});
   if($('serviceDoor'))click('serviceDoor',()=>ctx.door(m.id));
   if($('watchTray'))click('watchTray',()=>ctx.watchTray(m));
   if($('trayTending'))click('trayTending',()=>{tab='setup';inspect();$('tending').focus()});
   if($('operateMill'))click('operateMill',()=>ctx.operate(m.id));
   if($('watchLoader'))click('watchLoader',()=>ctx.blanks(m.id,'mill'));
   if($('seeGuard')){
     click('seeGuard',()=>ctx.cell(m.id));click('changeGate',()=>ctx.gate(m.id))
   }
   for(const id of ['cartInfo','cellTransport'])if($(id))click(id,()=>panel('transport',m.id));
   if(tab==='job'){live();click('toolStorage',()=>panel('crib',m.id));click('showProcess',()=>ctx.preview(m.id));click('matFocus',()=>panel(m.stock.ordered&&!freeStock(p,m)?'intake':'stock',m.id));click('tankFocus',()=>{if(m.jet){tab='chips';inspect()}else panel('fluid',m.id)});click('editJob',()=>editJob(m,i))}
   if(tab==='chips'&&m.jet){
     live();
     click('jetFill',()=>{
       const next=structuredClone(ctx.plan);
       next.bays[i].jet.garnet=garnetCapacity;
       if(change(next,m.id))toast('Garnet refilled · '+garnetCapacity+' lb')
     });
     click('jetSupply',()=>panel('fluid',m.id))
   }
   if(tab==='chips'&&!m.jet){
     const render=()=>{
      const press=!!field('handling');$('pressFields').hidden=!press;$('hopperFields').hidden=press;
      const cost=press?field('pressPrice'):field('boxPrice'),old=m.press?m.pressPrice:m.boxPrice;
      $('chipCost').innerHTML=title('Installed equipment',money(cost))+(isCareer(p)?title('Cost after resale',money(press===m.press?0:cost-.6*old)):title('Project change',(cost>=old?'+':'')+money(cost-old)))+
       (m.press===press?'':'<div class="chipNote">Changeover seals the previous sack or stages remaining loose chips for pickup.</div>')
     };
     $('batchConfig').oninput=render;render();live();
     click('chipFocus',()=>ctx.chipFocus(m));
     if(m.press)click('closeBag',()=>{
       if(m.sack<=0){toast('Sack is still empty.');return}
       const n=structuredClone(ctx.plan);sealBag(n.shop,n.bays[i]);change(n,m.id);toast('Sack sealed · Forklift requested')
     });
     else click('sendHopper',()=>{
       if($('sendHopper').dataset.action==='follow'){ctx.follow();return}
       if(!tagged(s,m)&&!roomFor(p,m)){panel('reclaim');return}
       if(!tagged(s,m)&&!m.waiting)set('waiting',true);
       toast(tagged(ctx.plan.shop,m)?'Hopper pickup requested':'Queued for the next available forklift.')
     });
     $('batchConfig').onsubmit=e=>{
      e.preventDefault();
      const next=structuredClone(ctx.plan),q=next.bays[i];
      const swap=q.press!==!!field('handling');
      if(swap)changeover(next.shop,q);
      Object.assign(q,{press:!!field('handling'),boxLimit:field('boxLimit'),boxPrice:field('boxPrice'),pressPrice:field('pressPrice'),pressAmps:field('pressAmps'),rate:field('rate')});
      if(change(next,m.id))toast('Chip handling applied')
     }
   }
   if(tab==='route'){
    // Keep mode, assignment and pay attached to each occurrence of a step.
    const rows=m.route.map((k,j)=>({k,oldIndex:j,f:m.finishing[j]&&{...m.finishing[j]}}));
    function applyRoute(focus){
      const scroll=el.querySelector('.scrollBody').scrollTop;
      const next=structuredClone(ctx.plan),q=next.bays[i];
      moveDuties(next.shop,q.id,rows.map(row=>row.oldIndex));
      q.route=rows.map(row=>row.k);q.finishing=rows.map(row=>row.f);
      if(!hasQC(q))q.force=false;
      if(!change(next,q.id)){inspect();return false}
      el.querySelector('.scrollBody').scrollTop=scroll;
      if(focus)$(focus)?.focus({preventScroll:true})
    }
    click('addStep',()=>{
      const k=$('step').value;
      rows.push({k,f:finishDefaults(k)});if(applyRoute()===false)return;
      el.querySelector('.routeStep:last-child').scrollIntoView({block:'nearest'})
    });
    all('[data-finish-mode]').forEach(button=>button.onclick=()=>{
      const idx=+button.dataset.finishMode,f=rows[idx].f,staffed=button.value==='staffed';
      if(f.staffed===staffed)return;
      f.staffed=staffed;applyRoute();
      el.querySelector(`[data-finish-mode="${idx}"][aria-pressed=true]`).focus({preventScroll:true});
      el.querySelectorAll('.routeStep')[idx].scrollIntoView({block:'nearest'})
    });
    rows.forEach(({f},j)=>{
      if(!f?.staffed)return;
      const assign='finishAssign'+j,rate='finishRate'+j;
      $(assign).onchange=()=>{f.assigned=$(assign).checked;applyRoute(assign)};
      $(rate).oninput=()=>{$(rate+'Out').textContent=money(field(rate))+'/hr'};
      $(rate).onchange=()=>{f.wage=field(rate);applyRoute(rate)}
    });
    live();
    if($('editOutsource'))click('editOutsource',()=>panel('pack'));
    if($('editRunway'))click('editRunway',()=>panel('shipping'));
    $('destination').onchange=()=>set('outside',!!field('destination'));
    for(const k of ['up','down','delete','watch'])all('[data-'+k+']').forEach(el=>el.onclick=()=>{
      const idx=+el.dataset[k];
      if(k==='watch'){ctx.watch(m,idx);return}
      if(k==='delete')rows.splice(idx,1);else{const to=idx+(k==='up'?-1:1);[rows[to],rows[idx]]=[rows[idx],rows[to]]}
      applyRoute()
    });
    if($('fail'))click('fail',()=>{set('force',true);toast(active(s,m)?'Next piece will divert at the first QC station.':'Queued for the next shift.')})
   }
   if($('viewPump'))click('viewPump',()=>ctx.tools(m.id,'pump'));
   if(tab==='setup'&&!m.jet){
    const read=()=>({...m,...(roundStock(m)?{barRobot:!!field('barLoader')}:{postRobot:$('postHandling').value==='match'?undefined:$('postHandling').value==='robot'}),highPressure:$('highPressure').checked,size:$('machineSize').value,...(c.chuck?{jawMin:field('jawMin'),jawMax:field('jawMax')}:{}),amps:field('amps'),phase:field('phase'),price:field('price'),auto:!!field('tending'),stock:{...m.stock,operator:$('machineOperator').checked},lights:$('lights').checked,oil:!!field('oil'),wage:field('wage'),flow:field('flow'),extra:field('extra'),finish:field('finish'),fluid:field('fluid')});
    function preview(){
      const q=read(),size=machineSize(q),fit=fitsMachine(q,drawing(q));
      const trade=isCareer(p)&&size.id!==c.id;
      const kitSize=swissWorkholding[size.id];
      $('sizeInfo').innerHTML='<b>'+envelopeLabel(size)+'</b>'+title('Enclosure',fmt(size.w/ft)+' × '+fmt(size.d/ft)+' ft')+
        title('Enclosure area',fmt(size.w*size.d/ft**2)+' ft²')+
        (kitSize?title('Width with feeder',fmt(feederSpan(size)/ft)+' ft')+
          title('Collets / guide',kitSize.collet.name+' / '+kitSize.guide.name):'')+
        title(size.travel?'XYZ rapid limit':'Z rapid limit',fmt(Math.round(size.travel?rapidLimit(q):turnLimits(q).rapidIPM))+' ipm')+title('Part to part',seconds(cycleTimes(q).cycle))+(trade?title('After 60% resale',money(size.price-c.price*.6)):'');
      $('sizeWarning').hidden=fit;
      $('sizeWarning').textContent=fit?'':'The current lot needs '+drawing(m).stock+'. Choose a compatible order or a larger capacity.';
      $('cellSave').disabled=!fit;
      const kit=extraKit(q),prior=extraKit(m);
      $('automationNote').textContent=roundStock(q)?barRobot(q)?
        'The gantry loads one staged bar at a time. Lights-out cells can reload between shifts.':
        'A machinist or support worker moves each bar from the waist rack into the magazine.':
        millRail(q)?'One rail robot serves all automatic steps on this line. Staffed steps still need an operator.':
        (q.postRobot??q.auto)?'Add an automatic process or an inline check to install the rail robot.':'An operator moves loose parts between stations. Assign in-cell handling in Personnel.';
      $('guardsNote').hidden=!robotCell(q);$('lightsRow').hidden=!q.auto;$('wageRow').hidden=q.auto||!!s.personnel;$('wageOut').textContent=money(q.wage)+'/hr';
      if($('tendingNote')){
        const {capacity,side}=trayLayout(q);
        const fit=side+' × '+side+' pockets · '+capacity+' parts maximum. ';
        $('tendingNote').textContent=fit+(q.tray.size===1?'One part travels at a time. Set a larger batch in the work order to use '+(q.auto?'trays.':'molded bins.'):
          q.auto?'One rail-mounted robot serves the tray, inline checks and automated finishing.':'An operator is required each shift. A molded bin keeps each part in a separate pocket.');
        if(!q.auto&&s.personnel&&q.auto!==m.auto)$('tendingNote').textContent+=' Apply setup, then check coverage in Personnel.'
      }
      $('kit').textContent=(q.auto?c.kit:c.manual)+' · Rear chip conveyor';
      $('cellPreview').innerHTML=title('Cell air',fmt(air(q))+' SCFM')+
        (q.highPressure?title('Coolant pump',pressureKit.amps+' A · 3φ'):'')+
        (isCareer(p)&&m.highPressure!==q.highPressure?title(q.highPressure?'Pump cost':'Pump resale',money(pressureKit.cost*(q.highPressure?1:.6))):'')+
        (kit?title(kit.name,kit.amps+' A · 3φ · '+money(kit.cost)):'')+
        (isCareer(p)&&prior!==kit?title('Handling change',money((kit?.cost||0)-.6*(prior?.cost||0))):'')+title('Daily coolant',fmt(runHours(s,q)*rates(q,j[4]).net)+' gal')+(s.personnel?title('Operator pay','In team payroll'):title('Daily machine labor',money(!q.auto&&q.stock.operator?q.wage*hours(s):0)))+(s.personnel?.flex?'':title('Daily finishing labor',money(q.finishing.reduce((sum,f)=>sum+(f?.staffed&&f.assigned?f.wage*hours(s):0),0))))+title('Line schedule',runHours(s,q)+' h/day')+(isCareer(p)&&m.auto!==q.auto?title(q.auto?'Automation cost':'Automation resale',money(q.auto?28000:16800)):'')
    }
    $('machineSize').onchange=()=>{
      const size=machineSize(read()),original=size.id===c.id;
      for(const k of ['amps','flow','price'])$(k).value=original?m[k]:size[k];
      if(c.chuck){
        $('jawMin').max=$('jawMax').max=size.bar;
        $('jawMin').value=original?m.jawMin??0:0;
        $('jawMax').value=original?m.jawMax??size.bar:size.bar
      }
      preview()
    };
    $('cellForm').oninput=preview;preview();
    $('cellForm').onsubmit=e=>{e.preventDefault();const n=structuredClone(ctx.plan),q=n.bays[i]=structuredClone(read());if(!fitsMachine(q,drawing(q)))return;
     if(barRobot(q)!==barRobot(m)&&q.stock.transfer){
       // A change of equipment returns any in-flight bar to its original
       // rack slot. It is still included in staged inventory until refill.
       q.stock.transfer=0
     }
     if(q.size!==m.size&&q.spares)q.spares=q.spares.filter(j=>j<drawing(q).tools.length);
     retimeSetup(m,q);
     if(q.oil!==m.oil){n.shop.fluids.drained+=volume(m.tank);commission(n.shop,q)}if(change(n,m.id))toast('Cell setup applied')}
   }
 }
 function editJob(m,i){
   const swiss=m.kind==='swiss';
   const container=m.auto?'tray':'bin';
   const trayLabel=max=>'Pieces per '+container+' (1–'+max+')';
   const max=swiss?trayLayout(m).capacity:0;
   const weight=numField('unitLb','Finished weight per part (lb)',m.unitLb||parts(m),100000,.001,.001);
   pop('Work order · '+tag(m),`<p>Each lot reserves a single grade and stock form. A new lot closes the previous one. Changeover puts unused blanks in the Receiving warehouse by lot.</p>
    ${opt('part','Workpiece',jobs[m.kind].map(([n,c],i)=>[i,c+' · '+n]).filter(([job])=>fitsMachine(m,drawing({...m,job}))),m.job)}
    ${opt('metal','Material and chip destination',materials,m.material)}
    <div id="jobPrint"></div>
    <div class="summary" id="orderTiming"></div>
    ${ints('target','Lot quantity',m.target,1e7,1)}
    ${swiss?pair(weight+ints('traySize',trayLabel(max),m.tray.size,max,1))+'<p id="trayFit"></p><p class="mini" id="trayNote"></p>':weight}
    ${ints('every','Fail every Nth part at first QC (0 turns off)',m.every,1e6)}
    ${check('restart','Start a new lot and reset part counts',false)}
    <div class="summary" id="orderPreview"></div><p>${m.jet?'Each drawing uses one precut plate per part. Order matching blanks at Receiving.':'Changing alloy stages loose chips for pickup under the old grade or seals the old sack. The new container starts empty.'}</p>`,'Apply work order',()=>{
      const n=structuredClone(ctx.plan),v=n.bays[i];
      if(($('restart').checked||field('part')!==m.job||field('metal')!==m.material)&&busyLot(n,v)){
        $('orderPreview').textContent='Finish pending deliveries or saw work before starting a new lot.';return false
      }
      try{switchLot(n,v,field('metal'),field('part'),$('restart').checked)}
      catch(e){$('orderPreview').textContent=e.message;return false}
      if($('restart').checked||field('part')!==m.job||field('metal')!==m.material)freshJob(v);
      if(field('metal')!==m.material)changeover(n.shop,v);
      if(swiss)v.tray.size=field('traySize');
      v.material=field('metal');v.job=field('part');v.unitLb=field('unitLb')===parts(v)?0:field('unitLb');v.target=field('target');v.every=field('every');
      retime(v);return change(n,m.id)
   });
   const preview=()=>{
    const next={...m,job:field('part'),material:field('metal')},job=getJob(next),fresh=field('part')!==m.job||field('metal')!==m.material;
    const od=m.kind==='swiss'?drawing(next).geometry.passes[0]:null;
    const strategy=m.jet?'Pierce · Holes · Profile':od?od.sections===1&&od.direct?'Single-pass OD':'OD in '+od.sections+' supported sections':'Roughing and finishing';
    $('orderTiming').innerHTML=`<div class="kicker">${machineSize(m).label} · ${strategy}</div>${timeReport(next)}`;
    if($('jobPrint').dataset.job!==job[1]){
      $('jobPrint').innerHTML=printView(next);$('jobPrint').dataset.job=job[1]
    }
    $('target').min=fresh||$('restart').checked?1:Math.max(1,m.done);
    if(swiss){
      const {side,capacity,diameter,clearance,width}=trayLayout(next),input=$('traySize');
      if(+input.max!==capacity){
        // Follow a full insert across drawings, retaining custom batches that fit.
        if(+input.value===+input.max||+input.value>capacity)input.value=capacity;
        input.max=capacity;input.labels[0].textContent=trayLabel(capacity)
      }
      $('trayFit').textContent=side+' × '+side+' pockets · Ø'+fmt(diameter)+' mm parts'+
        (next.auto?' · '+fmt(width)+' mm square insert · '+fmt(clearance)+' mm gripper clearance':' · Molded bin');
      const size=field('traySize'),changed=size!==m.tray.size&&m.tray.count;
      const pending=m.tray.picks.filter(a=>a.h===false).length+(m.tray.buffer?.filter(a=>!a.h).length??0);
      const count=fresh||$('restart').checked?field('target'):field('target')-m.done+pending+(changed?0:m.tray.count);
      const extra=count%size;
      $('trayNote').textContent=!input.checkValidity()?'Choose a whole number from 1 to '+capacity+'.':
        (changed?'Changing the size sends the current '+container+' first. ':'')+
        (size===1?'Each part travels separately.':extra>0?'The final '+container+' leaves with '+extra+(extra===1?' part.':' parts.'):'Each '+container+' moves down the line when full.')+
        ' Shipping cartons fill separately.'
    }
    const pack=perCarton(ctx.plan.shop.shipping,{...next,unitLb:field('unitLb')});
    $('orderPreview').innerHTML=title(m.outside?'Outside packing':'Customer packing',pack?fmt(pack)+' pcs / carton · '+fmt(Math.ceil(field('target')/pack))+' cartons at full yield':'Check carton limits')+(isCareer(ctx.plan)&&!m.outside?title('Customer price',money(salePrice(next))+' / piece'):'')+title('Calculated weight',drawing(next).weight.toFixed(3)+' lb')+title(m.jet?'Plate scrap':'Chip yield',job[4]+' kg / piece')+title('At planned hours',fmt(Math.floor(runHours(ctx.plan.shop,m)*3600/cycleTimes(next).cycle))+' pieces/day')+'<p>'+job[2].split('|').join(' · ')+'</p>'
   };
   const weigh=()=>{$('unitLb').value=parts({...m,job:field('part'),material:field('metal')});preview()};
   $('metal').onchange=weigh;
   $('part').onchange=()=>{const j=jobs[m.kind][field('part')];$('metal').value=j[5];$('metal').onchange()};
   $('form').oninput=preview;preview()
 }
 function stagePanel(name,source,html,preview,apply,btn='Apply changes'){
   pop(name,html+'<div class="summary" id="result"></div>',btn,()=>apply(source()));
   const refresh=()=>{$('result').innerHTML=preview(source())};
   $('form').oninput=refresh;refresh()
 }
 function panel(type,chosen,unit){
  if(type==='airDemo')return showAirDemo(ctx,ctx.plan.bays.find(m=>m.id===chosen&&roundStock(m)));
  if(type==='material'){
    const m=ctx.plan.bays.find(q=>q.id===chosen);
    if(m)return openSupply(panel,ctx.plan,m);
    return panel('intake')
  }
  if(type==='personnel')return roster(ctx,chosen);
  if(type==='transport')return transportPanel(ctx,chosen);
  if(type==='warehouse')return warehousePanel(ctx,chosen??ctx.id);
  if(type==='crib')return inventory(ctx,chosen,unit);
  if(type==='career')return finance(ctx);
  if(type==='qc')return qualityPanel(ctx,{opt,ints,pair},chosen);
  if(type==='areas')return departments(ctx);
  if(type==='shipping'||type==='loads')return dockPanel(ctx,type,{pair,title,ints,opt,check,numField,bar,panel});
  if(type==='stock'||type==='intake'||type==='saw'||type==='pack')return logistics(ctx,type,{pair,title,ints,opt,check,numField,range},chosen);
  const p=ctx.plan,s=p.shop,r=capacity(p);
  const apply=q=>change({...p,shop:q},ctx.id);
  const from=(keys,other={})=>Object.assign({...s},Object.fromEntries(keys.map(k=>[k,field(k)])),other);
  const resources=rows=>rows.map(([label,load,max,unit])=>`<div class="${load>max?'problem':''}">${title(label,fmt(load)+' / '+fmt(max)+' '+unit)}${bar(load,max)}${load>max?'<b>Short by '+fmt(load-max)+' '+unit+'</b>':''}</div>`).join('');
  if(type==='power'){
    const crib=cribLoad(p);
    const loads=['base3','base1'],keys=['phase3','phase1','drops',...loads];
    let recommended=serviceRecommendation(r.power);
    const advice=()=>{
      const box=$('powerAdvice');
      box.hidden=!recommended.needs.length;
      box.innerHTML='<strong>Electrician’s recommendation</strong>'+recommended.needs.map(({label,short,unit,installed,target,add})=>{
        const amount=n=>fmt(n)+' '+(unit==='drops'&&n===1?'drop':unit);
        return itm(label+'<br><span class="problem">Short by '+amount(short)+'</span>',fmt(installed)+' → '+amount(target)+' (+'+fmt(add)+')')
      }).join('')
    };
    stagePanel('Electrical service',()=>from(keys),
     `<div class="summary" id="powerAdvice" aria-live="polite"></div>
     ${pair(numField('phase3','Three-phase service (A)',recommended.targets.phase3)+numField('phase1','Single-phase service (A)',recommended.targets.phase1)+ints('drops','Single-phase drops',recommended.targets.drops,500)+
       `<div><label for="airAmps">Compressor · 3-phase</label><output id="airAmps">${fmt(p.hp)} HP · ${fmt(s.airAmps)} A</output></div>`+numField('base3','Other 3-phase (A)',s.base3)+numField('base1','Other 1-phase (A)',s.base1))}
     <button type="button" class="lightBtn" id="viewService">${icon('Focus')} View wall panel and utility lines</button>
     <details><summary>Loads by machine and station</summary>${crib.drops?itm('Tool vending',crib.amps+' A · 1φ · '+crib.drops+' drop'+(crib.drops>1?'s':'')):''}${itm('QC room · climate control',lab.amps+' A · 3φ')}${p.bays.some(m=>!m.outside)||sumLots(s.shipping,'check')?itm('Final QC · comparator & CMM','8 A · 1φ · 2 drops'):''}${s.line.saw?itm('CNC bandsaw',s.line.sawAmps+' A · 3φ'):''}${p.bays.map(m=>`<div class="bill">${itm(tag(m),m.amps+' A · '+m.phase+'φ')}${extraKit(m)?itm(extraKit(m).name,extraKit(m).amps+' A · 3φ'):''}${m.highPressure?itm('Coolant pump',pressureKit.amps+' A · 3φ'):''}${robotPacking(m)?itm('Packing robot',packRobotAmps+' A · 3φ'):''}${m.press?itm('Briquetting press',m.pressAmps+' A · 3φ'):''}${m.route.map(k=>itm(steps[k].name,steps[k].amps+' A · '+(steps[k].one?1:3)+'φ')).join('')}</div>`).join('')}</details>
     <p>For this simulation, the electrician charges $65 per added three-phase amp, $34 per single-phase amp and $325 per new drop. Apply to book the work.</p>`,
     q=>'<strong>Demand / proposed service</strong>'+resources(capacity({...p,shop:q}).power)+title('Electrician quote',money(quote(s,q)))+title('Previously booked',money(s.upgrade)),
     q=>{const v=quote(s,q);q.upgrade+=v;if(!apply(q))return false;if(v)toast('Service expanded · '+money(v)+' added to project cost')},'Apply service & book upgrades');
    advice();
    // Update the proposed service before the form computes the live
    // quote. Leave any manually chosen service targets alone.
    for(const load of loads)$(load).oninput=()=>{
      const next=serviceRecommendation(capacity({...p,shop:from(loads)}).power);
      for(const [key,target] of Object.entries(next.targets)){
        if($(key).valueAsNumber===recommended.targets[key])$(key).value=target
      }
      recommended=next;advice()
    };
    click('viewService',()=>ctx.utilities())
  }else if(type==='fluid'){
   return coolant(ctx,{title,bar,opt,numField,ints,pair,check},chosen)
  }else if(type==='crew'){
    const rooms=capacity(p);
    const staffing=()=>{
     const next=from(['support','supervisor','driver','autoPrice','manualPrice','wc','staffLimit'],{autoWC:$('autoWC').checked,truck:$('truck').value,shifts:+$('shift').value.split('x')[0],shiftHours:+$('shift').value.split('x')[1]});
     next.qc={...s.qc,people:field('rosterQC'),wage:field('rosterRate')};
     next.line={...s.line,side:!!field('fourWay'),sideCost:field('sideCost'),driver:$('driverHere').checked,packer:$('packHere').checked,sharedPacker:$('packShared').checked,attendant:$('sawHere').checked};
     if($('sortHere'))next.shipping={...s.shipping,sorter:{...s.shipping.sorter,assigned:$('sortHere').checked}};
     return next
    };
    const assign=q=>({...p,shop:q,bays:p.bays.map(m=>({
      ...m,
      stock:m.auto||s.personnel?m.stock:{...m.stock,operator:$('staff'+m.id).checked},
      finishing:m.finishing.map((f,j)=>f?.staffed?{...f,assigned:$('staffFinish'+m.id+'_'+j).checked}:f)
    }))});
    stagePanel('Shifts, staffing & costs',staffing,
     `<button type="button" id="manageTeam" class="lightBtn">${icon('CircleUserRound')} Manage personnel ${icon('ChevronRight')}</button>
     <p>${s.personnel?.flex?'Set responsibilities and hourly rates in Personnel. Each employee is paid once per shift.':'Staffed roles appear in Personnel. Switch off a role here to remove its assignment and pay.'}</p>
     <p>After the last shift the lights go out and staffed cells power down. They spend the first 15 minutes of the next day warming up. A 24-hour schedule keeps the floor running through shift changes.</p>
     ${pair('<div>'+opt('shift','Schedule',[[ '1x8','1 × 8 hours'],['1x12','1 × 12 hours'],['2x8','2 × 8 hours'],['2x12','2 × 12 hours'],['3x8','3 × 8 hours']],s.shifts+'x'+s.shiftHours)+'</div><div>'+opt('truck','Forklift',[['auto','Autonomous'],['staffed','With driver']],s.truck)+'</div>')}
     ${opt('fourWay','Steering',[[0,'Conventional · forward and reverse'],[1,'Four-way · side travel for mill loads']],+s.line.side)}
     <div id="sideFields">${numField('sideCost','Four-way option ($)',s.line.sideCost,1e8)}</div>
     <section class="stockRow" ${s.personnel?.flex?'hidden':''}>
     <h3>Assign operators</h3>
     ${pair(ints('rosterQC','QC staff / shift',s.qc.people,p.bays.length+1,1)+ints('rosterRate','QC rate ($/hr)',s.qc.wage,150,1))}
     <p>One person stays in final QC. Additional inspectors walk the production lanes.</p>
     ${check('packHere','Staff manual packing stations',s.line.packer)}
     <div id="packStaffing">${check('packShared','Share one packer across manual benches',!!s.line.sharedPacker)}</div>
     ${s.shipping.sorter.manual?check('sortHere','Lot staging · '+money(s.shipping.sorter.wage)+'/hr',s.shipping.sorter.assigned):''}
     <div ${s.line.saw&&!s.personnel?'':'hidden'}>${check('sawHere','CNC bandsaw',s.line.attendant)}</div>
     <div id="staffFork">${check('driverHere','Forklift driver',s.line.driver)}</div>
     ${p.bays.map(m=>(m.auto||s.personnel?'':check('staff'+m.id,tag(m)+' · '+catalog[m.kind].title,m.stock.operator))+
       m.finishing.map((f,j)=>f?.staffed?check('staffFinish'+m.id+'_'+j,tag(m)+' · '+(j+1)+' '+steps[m.route[j]].name+' · '+money(f.wage)+'/hr',f.assigned):'').join('')).join('')}
     <p>Set machine tending in Setup. Choose Automated or Staffed and the hourly rate for each finishing step in Route.</p>
     </section>
     ${pair('<div '+(s.personnel?.flex?'hidden':'')+'>'+ints('support','Support crew / shift',s.support,100)+'</div>'+ints('staffLimit','People per restroom',s.staffLimit,100,1))}
     ${check('autoWC','Scale restrooms with peak headcount',s.autoWC)}
     <div id="manualRoom">${ints('wc','Restrooms installed',Math.min(rooms.maxRooms,Math.max(s.wc,rooms.paired?2:1)),rooms.maxRooms,rooms.paired?2:1)}</div>
     <div ${s.personnel?.flex?'hidden':''}>${range('supervisor','Support staff rate',s.supervisor)}<div id="driverRate">${range('driver','Forklift driver rate',s.driver)}</div></div>
     ${pair(numField('autoPrice','Autonomous truck ($)',s.autoPrice,1e8)+numField('manualPrice','Staffed truck ($)',s.manualPrice,1e8))}
     <details><summary>Cost assumptions</summary><p>Set pay and responsibilities in Personnel. In a shared shift an employee can cover several finishing steps. Machine prices, chip handling, $28,000 per automatic tending package, inline stations, part transport, tool vending and one shared forklift form the equipment total. Labor is straight-time. Career overhead appears in the cash statement. Room ratios are gameplay settings.</p></details>`,
     q=>{
      const c=capacity(assign(q));
      $('packStaffing').hidden=!q.line.packer;$('staffFork').hidden=q.truck==='auto';$('sideFields').hidden=!q.line.side;
      $('manualRoom').hidden=q.autoWC;$('driverRate').hidden=q.truck==='auto';
      for(const id of ['driver','supervisor'])$(id+'Out').textContent=money(q[id])+'/hr';
      return title('On shift / daily positions',c.crew+' / '+c.roster)+title('Staffed coverage',hours(q)+' h/day')+title('Restrooms built / needed',c.wc+' / '+c.wcNeed)+
      '<p>'+(c.paired?'Separate men’s and women’s rooms. Extra rooms are shared.':'Shared single restrooms.')+' Space for '+c.maxRooms+(c.maxRooms===1?' room.':' rooms.')+'</p>'+
      (c.wc<c.wcNeed?'<div class="problem">Crew complaint · Restroom queue. Add capacity or expand the floor.</div>':'')+
      title('Labor per shift',money(c.shiftCost))+title('Daily labor',money(c.labor))+title('Labor so far',money(q.laborSpent))+title('Equipment',money(c.equipment))+title('Electrical upgrades',money(q.upgrade))+title('Project cost',money(c.investment))
     },q=>change(assign(q),ctx.id))
     click('manageTeam',()=>roster(ctx))
  }else if(type==='reclaim'){
    const f=s.freight,taken=countSacks(f),total=maxSacks(f),yard=fleet(p),sacks=sackYard(p);
    const reserved=Math.max(1,...f.stacks.map((a,i)=>a.length?i+1:0),f.move?f.move.pad+1:0,f.rig?f.pads:0);
    const enabled=!!(taken||f.jobs.length||f.move||s.bins.some(q=>q.kg)||yard.retire.length);
    const label=f.rig?.kind==='customer'?(f.request?'Queued after shipping':'Lift at shipping'):f.rig?schedule(f.rig).at(f.rig.time).label:f.request?'Pickup requested':f.move?f.move.placed?'Returning empty':f.move.picked?'Sack in transit':'Approaching sack':f.jobs.length?'Waiting for shop forklift':'Ready';
    pop('Chip yard & dispatch',`<div class="summary">
    ${title('Outdoor bins',yard.installed.length+' assigned · '+yard.required.length+' needed')}
    ${yard.retire.length?title('Returning to supplier',yard.retire.map(i=>metals[i].short).join(', ')):''}
    ${f.returned?title('Bins returned',f.returned):''}
    <section ${sacks?'':'hidden'}>
    ${title('Super sack storage',taken+' / '+total+' sacks')+bar(taken,total)}
    <div class="palletSummary">${f.stacks.slice(0,f.pads).map((a,i)=>'<div class="stackBlock">S'+(i+1)+[2,1,0].map(k=>'<i style="background:'+(a[k]?metals[a[k].grade].color:'#d7e1ef')+'"></i>').join('')+'<div>'+(a.length?metals[a[0].grade].short:'Open')+'</div></div>').join('')}</div>
    </section>
    ${title('Dispatch',!driveOK(s)&&yard.retire.length?(onShift(s)?'Driver needed':'Off shift'):label)}${sacks?title('Sealed at cells or staged',f.jobs.length+(f.jobs.length===1?' sack':' sacks')):''}
    ${title('Completed visits',f.visits)}${f.visits?title('Last load',f.lastKg?fmt(f.lastKg)+' kg'+(f.lastBags?' · '+f.lastBags+' sacks':''):'Empty bin return'):''}</div>
    <div class="yardActions">
    <button id="stacks" ${sacks?'':'hidden'} class="lightBtn" type="button">${icon('Boxes')} View stacks</button>
    <button id="callRig" class="primary" type="button" ${f.rig?.kind==='scrap'||f.request||!enabled?'disabled':''}>${icon('Truck')} Call flatbed</button>
    </div>
    <button id="yardWeights" class="subtle" type="button">${icon("Truck")} Review truck weights and limits</button>
    <div class="chipButtons" style="margin:12px 0 4px"><button type="button" class="lightBtn" id="zoomYard">${icon('Focus')} View yard</button><button type="button" class="primary" id="trackLift">${icon('Truck')} Follow forklift</button></div>
    <p>Machines cutting the same alloy share a bin. The scrap company collects unused bins after the last hopper is tipped. Active bins are exchanged at 90% full.</p>
    <section ${sacks?'':'hidden'}>
    ${check('autoPads','Scale pallet spots with briquetting presses',f.autoPads)}
    ${pair(ints('padCount','Pallet spots (1–6)',f.pads,6,reserved)+ints('trigger','Pickup at % full',f.trigger,100,50))}
    <p id="pickupRule"></p>
    <p>Stack up to three sacks of one alloy per spot. A full storage area calls the flatbed. Excess weight waits for another trip.</p>
    </section>
    ${ints('dispatch','Timed pickup interval in minutes (0 turns off)',s.dispatch,1440)}
    <p>Fullness and lot-end pickups stay active. ${s.truck==='staffed'?'New trips start during staffed shifts.':''} Change a machine’s equipment in its Chips tab.</p>
    ${s.bins.map((bin,i)=>{
       const q=yardBalance(p,i),outside=yard.installed.includes(i),press=p.bays.some(m=>m.press&&m.material===i);
       if(!outside&&!press&&!q.sacks&&!bin.shipped&&!bin.bagSales&&!bin.oilL&&!bin.mixL)return '';
       const status=yard.retire.includes(i)?'Return pickup':outside?'In service':press||q.sacks?'Sacks only':'Collected';
       return `<div class="binCard"><div class="between"><span><b class="alloy" style="background:${metals[i].color}"></b> ${metals[i].name}</span><strong>${status}</strong></div>
       ${outside?bar(bin.kg,bin.cap)+`<div class="smallText">${fmt(bin.kg)} kg outside · ${fmt(q.local)} kg at cells or staged · ${fmt(q.lifted)} kg on forks · ${bin.trips} tips</div>`+numField('cap'+i,'Outdoor bin (kg)',bin.cap,1e7,1):''}
       ${f.rig&&f.rig.loaded[i]?itm('Loose chips in transit',fmt(f.rig.loaded[i])+' kg'):''}
       ${q.sacks||bin.bagSales||p.bays.some(m=>m.press&&m.material===i)?`<div class="smallText">Sacks ${fmt(q.sacks)} kg · Oil ${fmt(bin.oilL)} L · Coolant ${fmt(bin.mixL)} L recovered</div>`:''}
       <div class="smallText">Collected · ${fmt(bin.shipped)} kg loose · ${fmt(bin.bagSales)} kg in sacks</div></div>`
    }).join('')}`,'Apply settings',()=>{
      const n=structuredClone(p);n.shop.dispatch=field('dispatch');n.shop.freight.pads=field('padCount');n.shop.freight.trigger=field('trigger');
      n.shop.freight.autoPads=$('autoPads').checked;
      n.shop.bins.forEach((b,i)=>{
       if($('cap'+i))b.cap=field('cap'+i);
      });
      for(const [i,b] of n.shop.bins.entries()){
        const r=s.run,need=b.kg+(r?.grade===i&&!r.dumped?r.kg:0);
        if(b.cap+1e-7<need){
          const el=$('cap'+i);
          el.setCustomValidity('Allow at least '+fmt(Math.ceil(need*100)/100)+' kg for chips already in the bin and any incoming load.');
          el.reportValidity();el.setCustomValidity('');return false
        }
      }
      change(n,ctx.id)
    });
    const explain=()=>{
      $('padCount').disabled=$('autoPads').checked;
      const pads=field('padCount'),trigger=field('trigger');
      $('pickupRule').textContent=$('autoPads').checked?'One spot per press, up to six. Retain occupied spots until collection.':'Call at '+threshold({pads,trigger})+' of '+pads*3+' stored sacks. '+(reserved>1?'Occupied spots are reserved until collection.':'')
    };
    $('form').oninput=explain;explain();
    click('yardWeights',()=>panel('loads'));
    click('stacks',()=>{$('modal').close();ctx.storage()});
    click('callRig',()=>{
      const n=structuredClone(p);n.shop.freight.request=true;
      if(!change(n,ctx.id))return;
      $('modal').close();toast('Flatbed pickup requested')
    });
    click('trackLift',()=>{$('modal').close();ctx.follow()});
    click('zoomYard',()=>{$('modal').close();ctx.yard()})
  }else if(type==='time'){
    const counts=p.bays.map((m,i)=>routeCounts(p,m,i));
    const pending=counts.reduce((n,a)=>n+a.pending,0);
    const held=s.hold-p.bays.reduce((n,m,i)=>n+m.held-counts[i].held,0);
    const trays=p.bays.filter(m=>m.tray);
    let atCell=0,onLine=0;
    for(const m of trays){
      const t=m.tray;
      atCell+=t.count+t.picks.filter(a=>a.h!=null).length+(t.buffer?.length??0);
      for(const load of t.loads)if(atOutfeed(m,load))atCell+=load.qty;else onLine+=load.qty
    }
    const jumps=[];
    if(hours(s)<24){
      if(onShift(s))jumps.push([-1,'End of staffed hours · '+two(hours(s))+':00']);
      else jumps.push([-2,'Next shift · 00:00']);
      if((!onShift(s)||warmWindow(s))&&p.bays.some(m=>!lightsOut(m)))jumps.push([-3,'End of spindle warm-up · 00:15'])
    }
    pop('Production clock',`<div class="summary">${title(clock(s,true),hours(s)+' staffed hours/day')}${title('Completed cycles',fmt(s.processed))}${title('On route · all cells',fmt(pending))}${trays.length?title('At Swiss machines',fmt(atCell))+title('In Swiss transfers',fmt(onLine)):''}${title('Packed for customers',fmt(s.line.packed))+title('Staged or loading',fmt(s.line.packed-s.shipping.sent))+title('Shipped',fmt(s.shipping.sent))+title('Awaiting QC, assembly or packing',fmt(s.line.queue))+title('Saw-cut blanks',fmt(s.line.cutCount))}${title('At outside packing',fmt(s.shipping.outsource.queue))+title('Sent for outside processing',fmt(s.vendor-s.shipping.outsource.queue))}${title('Held',fmt(held))}${title('Labor accrued',money(s.laborSpent))}</div>
    <p>${shiftNote(s)}</p>
    <p>At 1×, one shop second takes one real second. Advance time skips the selected interval once.</p>
    ${p.bays.map((m,i)=>itm(tag(m)+' · '+getJob(m)[0],fmt(counts[i].pending)+' on route · '+fmt(counts[i].released)+' released')).join('')}
    ${opt('skip','Advance simulation',[[60,'1 hour'],[s.shiftHours*60,'1 shift'],[1440,'24 hours'],...jumps,...(isCareer(p)?[[10080,'7 days'],[43200,'30 days']]:[])],60)}
    `,'Advance time',()=>{const n=structuredClone(p);advance(n,clockStep(n.shop,field('skip')));change(n,ctx.id);toast(clock(n.shop)+' · Production updated')})
  }
 }
 return {inspect,update,cards,panel,live,shift}
}
