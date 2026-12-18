import {shopAudio} from './shop-audio.js';
import {purchase} from './purchase.js';
import {editTrays} from './trays.mjs';
import {workspace} from './workspace.js';
import {flyWhoop} from './fpv.js';
import {cinema} from './cinema.js';
import {watchBlanks} from './blank-watch.js';
import {showTools} from './tool-stations.js';
import {difficulty,setupMode,previewMode,refreshLibrary,modeName,isCareer,costsUI,budgetNotice} from './management.js';
import {warehouseSlots,warehouseArea} from './warehouse-layout.mjs';
import {fitsWarehouse,nextWidth} from './warehouse.mjs';
import {moveQuote,bookChange} from './career.mjs';
import {cartPrice} from './transport-cost.mjs';
import {cycles} from './cycles.js';
import {vf2} from './vf2.mjs';
import {machineState} from './machine-state.mjs';
import {cartStop} from './cart-path.mjs';
import {guardName,gateLabel} from './cells.js';
import {roundStock} from './drive.mjs';
import {Shops,cameraState,defaultDemo,emptyFloor,cartFloor,plateFloor,automationFloor,nightShiftFloor,packingFloor,sortingFloor,sharedCrewFloor,swissTrayFloor,waterjetFloor,workpieceFloor,sawLoadingFloor,sawPickupFloor,barDeliveryFloor,warehouseFloor} from './shops.mjs';
import {clock,money} from './ops.mjs';
import {dispatch} from './materials.mjs';
import {robotCell,cellArms} from './handling.mjs';
import {controls} from './desk.js';
import {capacity} from './ops.mjs';
import icons from './icons.json';
import {View} from './view.js';
import {utilityPlan,airX,airZ} from './utility-layout.mjs';
import {sizes,defaults,machineSize,envelopeLabel} from './sizes.mjs';
import {taskRoster,onePerson} from './task-catalog.mjs';
import {removeBay,catalog,ft,pitch,raw,out,mx,center,where,canInsert,initial,report,unit,tag,air,fmt,packages,withCompressor,readPlan,rnd,utilityReport} from './shop.mjs';

const $=id=>document.getElementById(id),all=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const icon=(name)=>`<svg class="icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name].map(([tag,attrs])=>`<${tag} ${Object.entries(attrs).map(([key,value])=>key+'="'+value+'"').join(' ')}/>`).join('')}</svg>`;
all('[data-i]').forEach(i=>i.outerHTML=icon(i.dataset.i));
const click=(id,fn)=>$(id).onclick=fn;
const clone=structuredClone;

if(location.protocol==='file:')$('database').href='https://cnctoolbase.com/database/';
const night=()=>document.documentElement.dataset.theme==='dark';
function themeButton(){
 const btn=$('appearance'),label=night()?'Switch to light mode':'Switch to dark mode';
 btn.title=label;btn.setAttribute('aria-label',label);btn.innerHTML=icon(night()?'Sun':'Moon')
}
const book=new Shops({getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)});
// Start timing the standard demo immediately. Custom and imported legacy
// shifts keep their existing rules until the player saves Personnel.
for(const {plan:p} of book.rows){
 const s=p.shop,r=s.personnel;
 if(!r?.flex&&p.name==='Main workshop'&&r?.next===3&&r.workers.length===2&&
    r.workers[0].name==='Maya Chen'&&r.workers[1].name==='Luis Ruiz'&&
    s.postStaff?.pack?.name==='Renee Brooks'&&s.postStaff?.driver?.name==='Kai Patel'&&
    s.postStaff?.['qc:0']?.name==='Jordan Reed'&&Object.keys(s.postStaff).length===3){
   taskRoster(p);dispatch(p)
 }
}
let plan=book.current.plan,view,selected=null,tour=null,dragKind=null,running=true,speed=1,timer;
let history=book.current.history,future=book.current.future,saveOK=true;
const modal=$('modal');
function snapshot(){
 const shot=view.toolShot,stock=view.blankShot;
 const fixture=stock?{id:stock.m.id,type:stock.infeed?stock.vise?'vise':'infeed':stock.mill?'dock':'pallets'}:shot?{id:shot.id,type:shot.spot.type,unit:shot.spot.unit}:null;
 return {fixture,barTrip:view.barTrip,target:view.target.toArray(),yaw:view.yaw,angle:view.angle,scale:view.scale,
  layers:{...layers},running,speed,tour,phases:[...view.armPhases].filter(([id])=>plan.bays.some(m=>m.id===id))}
}
function persist(){
 if(!view||restoring)return;
 const ok=book.save(plan,snapshot());
 if(!ok&&saveOK)toast('Local storage unavailable · Save each shop to keep a copy');
 saveOK=ok;$('project').classList.toggle('memoryOnly',!ok)
}
addEventListener('pagehide',persist);
document.addEventListener('visibilitychange',()=>{if(document.hidden)persist()});
let viewer,film;
const sound=shopAudio();
const desk=controls({airAudio:sound.airAudio,icon,esc,num,pop,change,click,toast,get plan(){return plan},get view(){return view},get id(){return selected},persist,stats,
  select,door,doorLabel,preview:(id,j)=>viewer.open(id,j),operate:id=>viewer.operate(id),cell:id=>showCell(id),gate:id=>gate(id),duplicate:(m,i)=>add(m.kind,i,m),walk:()=>mode(true),
  follow:()=>follow(true),
  chipFocus:m=>{layers.chips=true;layersUI();view.setLayers(layers);view.chipView(m);if(innerWidth<750)select(null)},
  storage:()=>{select(null);layers.chips=true;view.setLayers(layers);layersUI();view.storageView()},
  blanks:(id,shot)=>{document.body.classList.remove('drawer');endTour();select(null);if(view.walk)mode(false);
    watchBlanks(view,id,shot,desk.panel)},
  receiving:()=>{document.body.classList.remove('drawer');endTour();select(null);if(view.walk)mode(false);
    view.receivingView()},
  tools:(...args)=>{document.body.classList.remove('drawer');endTour();select(null);if(view.walk)mode(false);
    showTools(view,...args)},
  utilities:traceUtilities,
  watchTray:m=>{
    document.body.classList.remove('drawer');endTour();if(view.walk)mode(false);
    view.watchTray(m);
    if(innerWidth<750)select(null)
  },
  watchPacking:i=>{document.body.classList.remove('drawer');endTour();select(null);if(view.walk)mode(false);
    view.packView(i)},
  dock:gate=>{select(null);gate?view.runwayView():view.dockView()},
  yard:()=>{select(null);layers.chips=true;view.setLayers(layers);layersUI();view.yardView()},
  warehouse:()=>{document.body.classList.remove('drawer');select(null);if(view.walk)mode(false);view.warehouseView()},
  layout:dimension,panel:(...args)=>desk.panel(...args),
  enterLab:()=>{document.body.classList.remove('drawer');select(null);mode(true);view.enterLab()},
  quality:(m,follow=true)=>{
    document.body.classList.remove('drawer');select(null);
    if(view.walk)mode(false);
    if(m)view.roundView(m,follow);else view.qualityView()
  },
  watch:(m,i)=>viewer.open(m.id,i)
});
modal.addEventListener('close',()=>{if(view)playback()});
const layers={flow:false,chips:true,access:false,air:false};
function toast(msg){
 clearTimeout(timer);$('toast').textContent=msg;$('toast').hidden=false;
 timer=setTimeout(()=>$('toast').hidden=true,2850)
}
function status(r,unit='SCFM'){
 return r.left<0?fmt(-r.left)+' '+esc(unit)+' over capacity':r.left===0?'At capacity':fmt(r.left)+' '+esc(unit)+' available'
}
function state(r){return r.left<0?'over':r.left===0||r.ratio>=.9?'warn':''}
function meter(r,unit='SCFM'){
 return `<div class="meter"><div style="width:${Math.min(100,100*r.ratio)}%"></div></div><div class="status">${icon(state(r)?'TriangleAlert':'CircleCheck')}${status(r,unit)}</div>`
}
function stats(){
 const r=report(plan);
 $('shopName').textContent=plan.name;
 $('stats').innerHTML=`<span class="dot"></span><span class="creative" id="partCount">Creative</span><i class="rule"></i>${icon('Factory')} ${plan.bays.length} ${plan.bays.length===1?'machine':'machines'}`;
 $('airCard').className=state(r);
 $('airCard').innerHTML=`<div class="row">${icon('Wind')}Compressed air ${icon('ChevronRight')}</div>
 <div class="flowfig"><strong>${fmt(r.load)}</strong> / ${fmt(plan.supply)} SCFM<span class="percent">${plan.supply?Math.round(r.ratio*100)+'%':'Offline'}</span></div>${meter(r)}`;
 $('airCard').title='Choose compressor · '+plan.hp+' HP at 100 psi';
 $('trimOne').hidden=r.slots<=plan.bays.length;
 $('floor').innerHTML=`<span class="swatch">${icon('Scaling')}</span><span>${fmt(r.area)} ft² shop<span class="sub">${plan.width} × ${plan.depth} ft · ${isCareer(plan)?'Fixed · Move shop':plan.grow?'Auto-size':'Fixed size'}</span></span>${icon('Settings2')}`;
 const tracked=plan.utilities.map(u=>utilityReport(plan,u));
 $('services').innerHTML=tracked.map((report,i)=>{
   const u=plan.utilities[i];
   return `<button class="serviceCard ${state(report)}" data-service="${i}"><span class="between">${esc(u.name)}${icon('ChevronRight')}</span><span class="sub">${fmt(report.load)} / ${fmt(u.max)} ${esc(u.unit)}</span>${meter(report,u.unit)}</button>`
 }).join('');
 all('[data-service]').forEach(btn=>btn.onclick=()=>utility(+btn.dataset.service));
 $('addUtility').disabled=tracked.length>=20;
 const ops=capacity(plan).alerts;refreshLibrary(plan);desk.cards();
 const first=tracked.findIndex(o=>o.left<0),count=tracked.filter(o=>o.left<0).length+Number(r.left<0)+ops.length;
 $('alert').hidden=!count;
 if(count){
  const u=plan.utilities[first],msg=r.left<0?'Air demand exceeds supply by '+fmt(-r.left)+' SCFM':u?esc(u.name)+' · '+status(tracked[first],u.unit):ops[0][1];
  $('alert').innerHTML=`<button id="remedy">${icon('TriangleAlert')} ${msg}${count>1?' (+'+(count-1)+' more)':''} ${icon('ChevronRight')}</button>`;
  click('remedy',r.left<0?supply:u?()=>utility(first):()=>desk.panel(ops[0][0],ops[0][2]))
 }else $('alert').innerHTML='';
 $('undo').disabled=!history.length;$('redo').disabled=!future.length;
}
function refresh(id,fit=false){
 if(tour!==null&&(fit||id!==null||!plan.bays.some(m=>m.id===tour&&automated(m))))endTour();
 selected=id;view.reset(plan,id,fit);stats();layersUI();inspector();
 if(tour!==null){const m=plan.bays.find(m=>m.id===tour);$('tourGate').textContent=gateLabel(m);liveTour()}
 if(!restoring)persist()
}
function change(next,id=null,fit=false,relocate=false){
 if(next.grow&&next.bays.length<plan.bays.length&&next.depth===plan.depth&&next.minDepth){
   next.depth=Math.max(next.minDepth,(next.bays.length+1)*20);
   next.retired=Math.min(next.retired,Math.max(0,Math.floor(next.depth/20)-1-next.bays.length))
 }
 if(!fit)editTrays(plan,next);
 const verified=readPlan(next),bill=bookChange(plan,verified,{relocate});
 if(!bill.ok){
   const msg=bill.reason==='move'?'Career buildings are fixed. Use Move shop.':money(bill.shortfall)+' short · '+money(bill.cost)+' required. Check the career budget.';
   if(modal.open)budgetNotice(msg);else toast(msg);
   return false
 }
 dispatch(verified);history.push(plan);if(history.length>60)history.shift();
 future.length=0;plan=verified;refresh(id,fit);return true
}
function recall(from,to){
 if(!from.length||view.walk)return;
 to.push(plan);plan=from.pop();refresh(null)
}
function add(kind,target,source){
 if(!canInsert(plan)){
  if(isCareer(plan)){document.body.classList.remove('drawer');dimension('full');return}
  toast(plan.depth>=420?'Maximum of 20 bays reached.':'No open bay. Increase depth or enable auto-expand.');
  return
 }
 document.body.classList.remove('drawer');
 purchase({plan,kind,pumpImage:view.pumpImage,index:where(plan,kind,target),size:$('size-'+kind).value,source,pop,change,toast,icon})
}
function library(){
 $('machines').innerHTML=Object.entries(catalog).map(([kind,k])=>`<div class="machineRow">
 <button draggable="true" data-add="${kind}" class="machine" aria-label="Configure ${k.title}">
 <img src="${k.image}" alt="" draggable="false"><span>${k.title}</span>${icon('Plus')}</button>
 <div class="modelLine"><select id="size-${kind}" aria-label="${k.title} size">${sizes[kind].map(s=>`<option value="${s.id}"${defaults[kind]===s.id?' selected':''}>${s.label}</option>`).join('')}</select><small></small><span class="sizeSummary"></span></div></div>`).join('');
 all('[data-add]').forEach(button=>{
  const kind=button.dataset.add,choice=$('size-'+kind);
  const summarize=()=>{
    const m=unit(kind,1,0,choice.value),s=machineSize(m);
    refreshLibrary(plan);
    const summary=s.label+' · '+envelopeLabel(s)+' · '+fmt(s.w/ft)+' × '+fmt(s.d/ft)+' ft · '+m.amps+' A · '+(m.auto?'Automated':'Staffed');
    choice.parentElement.querySelector('.sizeSummary').textContent='· '+s.label;
    button.title='Configure '+catalog[kind].title+' · '+summary;choice.title=summary
  };
  choice.onchange=summarize;summarize();
  button.onclick=()=>add(button.dataset.add);
  button.ondragstart=e=>{
   dragKind=button.dataset.add;e.dataTransfer.setData('text/plain',dragKind);e.dataTransfer.effectAllowed='copy';
   document.body.classList.remove('drawer');select(null)
  };
  button.ondragend=endDrag
 });
 const stage=$('stage');
 stage.ondragover=e=>{
   if(!dragKind||view.walk)return;
   e.preventDefault();e.dataTransfer.dropEffect='copy';
   const i=where(plan,dragKind,view.index(e.clientX,e.clientY));
   view.guide.visible=true;view.guide.position.set(-.64,0,center(plan,i)-pitch/2);
   $('dragTip').hidden=false;$('dragTip').textContent=catalog[dragKind].family+' · Insert at bay '+(i+1)+(plan.bays.length===report(plan).slots?(plan.grow&&plan.depth<420?' · Extend floor 20 ft':' · No open bay'):'')
 };
 stage.ondrop=e=>{if(!dragKind)return;e.preventDefault();const kind=dragKind;endDrag();add(kind,view.index(e.clientX,e.clientY))};
}
function endDrag(){dragKind=null;view.guide.visible=false;$('dragTip').hidden=true}
function clearBays(all=false){
 const next=clone(plan),n=removeBay(next,all);
 if(!n)return;
 change(next);
 toast(n+' open '+(n===1?'bay':'bays')+' removed · '+fmt(next.depth)+' ft deep · Undo to restore')
}
function select(id,tab){
 if(id==='whoop'){flyWhoop(view);return}
 if(tour!==null)endTour();
 if(id?.workerId!=null){desk.panel('personnel',id);return}
 if(id==='offices'||typeof id==='string'&&id.startsWith('office:')){desk.panel('personnel',id);return}
 if(id==='removeBay'){clearBays();return}
 if(id==='air'){supply();return}
 if(typeof id==='string'){
   // A cart click opens its order in place. View bar feeder is the
   // explicit close-up action inside the staging panel.
   if(id.startsWith('feeder:'))desk.panel('stock',+id.slice(7));
   else if(id.startsWith('transport:'))desk.panel('transport',+id.slice(10));
   else if(id.startsWith('warehouse:'))desk.panel('warehouse',{slot:+id.slice(10)});
   else if(id.startsWith('pack:'))desk.panel('pack',+id.slice(5));
   else if(id.startsWith('sample:'))desk.panel('qc',+id.slice(7));
   else if(id.startsWith('route:')||id.startsWith('chips:')||id.startsWith('setup:')){
     const [tab,cell]=id.split(':');select(+cell,tab)
   }
   else if(id.startsWith('tools:'))desk.panel('crib',+id.slice(6));
   else if(id.startsWith('crib:'))desk.panel('crib',view.toolShot?.id??selected,+id.slice(5));
   else if(id.startsWith('material:'))desk.panel('material',+id.slice(9));
   else if(id.startsWith('rack:'))desk.panel('intake',+id.slice(5));
   else desk.panel(id);
   return
 }
 if(id!=null)desk.shift.close();
 document.body.classList.remove('drawer');selected=id;view.select(id);desk.inspect(tab)
}
function num(id,label,val,max=999,min=0,step='.01'){
 return `<div><label for="${id}">${label}</label><input required type="number" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}"></div>`
}
function inspector(){desk.inspect()}
function pop(title,html,ok,save){
 view.highlight(null);
 view.speed=0;
 modal.innerHTML=`<form id="form"><div class="between"><h2>${title}</h2><button type="button" id="closeModal" aria-label="Close">${icon('X')}</button></div>${html}<div class="budgetWarn" id="budgetNotice" role="alert" hidden></div><div class="actions" id="modalActions">${save?'<button type="button" id="cancel">Cancel</button>':''}<button class="primary" type="submit">${ok}</button></div></form>`;
 click('closeModal',()=>modal.close());if(save)click('cancel',()=>modal.close());
 $('form').onsubmit=e=>{e.preventDefault();$('budgetNotice').hidden=true;if(!save||save()!==false&&$('budgetNotice').hidden)modal.close()};
 costsUI(plan,modal);modal.showModal()
}
function supply(){
 const current=report(plan);
 const installed=packages.findIndex(([hp,flow,amps])=>hp===plan.hp&&flow===plan.supply&&amps===plan.shop.airAmps);
 const label=([hp,flow])=>fmt(hp)+' HP · '+fmt(flow)+' SCFM';
 const list=packages.map((unit,i)=>{
   const hint=i===installed?' · Installed':current.left<0&&current.fit===unit?' · Recommended':'';
   return `<option value="${i}">${label(unit)}${hint}</option>`
 }).join('');
 // Keep non-catalog units from older saves until the player replaces them.
 const legacy=installed<0?`<option value="-1">${label([plan.hp,plan.supply])} · Saved unit</option>`:'';
 const details=plan.bays.map(m=>`<div class="between"><span>${tag(m)} · ${catalog[m.kind].title}</span><strong>${fmt(air(m))} SCFM</strong></div>`).join('');
 const choice=()=>withCompressor(plan,+$('preset').value);
 pop('Compressed air',`<p>Choose a compressor that can supply all running cells at 100 psi.</p>
 <label for="preset">Compressor</label><select id="preset">${legacy}${list}</select>
 <div class="airRatings">
   <div><label for="hp">Motor</label><output id="hp"></output> HP</div>
   <div><label for="supply">Delivery</label><output id="supply"></output> SCFM</div>
   <div><label for="airDraw">Three-phase</label><output id="airDraw"></output> A</div>
 </div>
 <div class="summary" id="prediction" aria-live="polite"></div>
 <details><summary>Air demand by machine</summary><div class="summary">${details||'No machines yet.'}<hr>
   <div class="between"><span>All cells</span><strong>${fmt(current.cells)} SCFM</strong></div>
   <div class="between"><span>Other demand and reserve</span><strong><output id="other">${fmt(plan.other)}</output> SCFM</strong></div>
 </div></details>
 <button class="lightBtn" type="button" id="airTrace">${icon('Focus')} Trace compressor and air lines</button>`,'Apply compressor',()=>{
   if(+$('preset').value===installed)return true;
   return change(choice(),selected)
 });
 const render=()=>{
   const next=choice(),r=report(next),same=+$('preset').value===installed;
   $('hp').value=fmt(next.hp);$('supply').value=fmt(next.supply);$('airDraw').value=fmt(next.shop.airAmps);
   $('budgetNotice').hidden=true;
   const [,load,limit]=capacity(next).power[0];
   const cost=!same&&isCareer(plan)?bookChange(plan,{...next,shop:{...next.shop}}).cost:0;
   const match=r.left>=0?'':r.fit?`<button type="button" class="subtle" id="match">Select ${label(r.fit)} ${icon('ArrowRight')}</button>`:
     '<p>No listed compressor covers this load. Reduce air demand in the shop.</p>';
   $('prediction').className='summary '+state(r);
   $('prediction').innerHTML=`<div class="between"><b>Air demand</b><b>${fmt(r.load)} / ${fmt(next.supply)} SCFM</b></div>
    ${meter(r)}${match}
    <div class="between airPower"><span>Shop three-phase load</span><b>${fmt(load)} / ${fmt(limit)} A</b></div>
    ${load>limit?`<div class="loadWarning">Short by ${fmt(load-limit)} A. Open Power to review the upgrade.</div>`:''}
    ${cost?`<div class="between"><span>${cost>0?'Upgrade cost':'Trade-in credit'}</span><b>${money(Math.abs(cost))}</b></div>`:''}`;
   if($('match'))click('match',()=>{$('preset').value=packages.indexOf(r.fit);render()})
 };
 click('airTrace',()=>traceUtilities('air',{x:airX,y:2.21,z:-view.D/2+airZ}));
 $('preset').value=installed;$('preset').onchange=render;
 render()
}
function utility(index){
 const u=plan.utilities[index]||{name:'',unit:'',max:0,base:0,loads:{}};
 const keys=Object.keys(catalog);
 function values(){
   return {name:$('utilityName').value.trim(),unit:$('unit').value.trim(),max:+$('capacity').value,base:+$('base').value,loads:Object.fromEntries(keys.map(k=>[k,+$('load_'+k).value]))}
 }
 pop(u.name?'Edit utility':'Track a utility',`<p>Track a shared resource such as a mist collector. Use the same units for capacity and demand. Leave machines that use none at zero.</p>
  <div class="pair" style="grid-template-columns:2fr 1fr"><div><label for="utilityName">Equipment or system</label><input id="utilityName" value="${esc(u.name)}" required maxlength="34" placeholder="Mist collector"></div>
  <div><label for="unit">Unit</label><input id="unit" value="${esc(u.unit)}" required maxlength="10" placeholder="CFM"></div></div>
  <div class="pair">${num('capacity','Rated capacity',u.max,1e7)}${num('base','Other demand',u.base,1e7)}</div>
  <h3>Demand per machine</h3>
  <div class="pair">${keys.map(k=>num('load_'+k,catalog[k].title+' × '+plan.bays.filter(m=>m.kind===k).length,u.loads[k]||0,1e7)).join('')}</div>
  <div id="previewUtility" aria-live="polite"></div>
  <p>Each added machine includes its type’s full demand. Editing a value here updates all machines of that type.</p>`,u.name?'Apply changes':'Add utility',()=>{
   const next=clone(plan),v=values();if(!v.name||!v.unit){$(v.name?'unit':'utilityName').focus();return false}
   if(u.name)next.utilities[index]=v;else next.utilities.push(v);
   change(next,selected)
 });
 if(u.name){
  $('modalActions').insertAdjacentHTML('afterbegin',`<button class="danger" type="button" id="removeUtility" aria-label="Remove utility">${icon('Trash2')}</button>`);
  click('removeUtility',()=>{const next=clone(plan);next.utilities.splice(index,1);change(next,selected);modal.close();toast('Utility removed · Undo to restore')})
 }
 const preview=()=>{
  const v=values(),r=utilityReport(plan,v);$('previewUtility').className='summary '+state(r);
  $('previewUtility').innerHTML=`<div class="between"><b>Total load</b><b>${fmt(r.load)} / ${fmt(v.max)} ${esc(v.unit)}</b></div>${meter(r,v.unit||'units')}`
 };
 $('form').oninput=preview;preview()
}
let restoring=false;
function restoreShop(){
 desk.shift.close();
 const record=book.current,c=cameraState(record.state);
 plan=record.plan;history=record.history;future=record.future;
 running=c.running;speed=c.speed;view.clock=null;
 Object.assign(layers,c.layers);view.layers=layers;
 view.armPhases=new Map(c.phases);view.held={};view.drag=null;view.gateMotion=null;
 view.truckPose=null;view.haulerPose=null;view.following=false;
 dispatch(plan);restoring=true;
 try{
  refresh(null,true);
  if(c.tour&&plan.bays.some(m=>m.id===c.tour&&automated(m)))showCell(c.tour);
  if(c.fixture&&!c.tour){
    const {id,type,unit}=c.fixture;
    if(type==='infeed'||type==='vise')watchBlanks(view,id,type,desk.panel);
    else if(type==='pallets'||type==='dock')watchBlanks(view,id,type==='dock'?'mill':'rack',desk.panel);
    else showTools(view,id,type,unit)
  }
  // A saved close-up can point to a cabinet from a previous floor plan.
  const spot=view.toolShot?.spot||view.blankShot;
  if(c.target&&(!spot||Math.hypot(c.target[0]-spot.x,c.target[2]-spot.z)<=(view.blankShot?1.62:1.18))){
    view.target.fromArray(c.target);view.angle=c.angle;view.yaw=c.yaw;view.scale=c.scale;view.confine()
  }
  // Keep the saved framing. A previous forklift request never opts into tracking.
  view.barTrip=c.barTrip&&plan.bays.some(m=>m.id===c.barTrip&&roundStock(m))?c.barTrip:null;
 }finally{restoring=false}
 playback();persist()
}
function leaveShop(){
 if(modal.open)modal.close();
 if(view.walk||film?.active)mode(false);
 persist();endTour();document.body.classList.remove('drawer')
}
function switchShop(idx){
 if(!book.rows[idx]||idx===book.active)return;
 leaveShop();
 book.active=idx;restoreShop();toast(plan.name+' · '+(saveOK?'Active shop':'Session only'))
}
function confirmDemoReset(){
 const demo=book.demo,start=defaultDemo(),s=start.shop;
 const staged=s.shipping.slots.reduce((n,lot)=>n+(lot?.count||0),0);
 pop(demo?'Reset demo?':'Open the default demo?',`
  <p class="demoTarget">${demo?`This replaces the layout, hires and production progress in <strong>${esc(demo.plan.name)}</strong> with the original demo.`:'Foundry will open a fresh demo in a separate shop.'} Your other shops stay as they are.</p>
  <div class="summary"><strong>${start.bays.length} machines · ${s.personnel.workers.length} people · ${staged} parts staged for shipping</strong><br>Day 1 · 00:00:00 · Paused at 1×</div>
  ${demo?'<p>Use Undo before reloading to recover the previous demo.</p>':''}`,demo?'Reset demo':'Open demo',()=>{
    // Save the outgoing floor before replacing the demo, even if already active.
    leaveShop();
    book.resetDemo(start);restoreShop();
    toast(saveOK?'Demo ready · Press Play to start':'Demo ready · Session only')
  })
}
function shopList(){
 persist();
 pop('My shops',`<div class="shopOptions">
  <button class="primary" id="newShop" type="button">${icon('Plus')} New shop</button>
  <button class="lightBtn" id="copyShop" type="button">${icon('Copy')} Duplicate</button>
  <button class="lightBtn" id="resetDemo" type="button">${icon('RotateCcw')} ${book.demo?'Reset demo':'Open demo'}</button></div>
  <p>${saveOK?'Switch shops to resume where you left off. Only the active shop runs.':'Session only. Use Save shop for each layout before leaving.'}</p>
  <div id="shopList">${book.rows.map(({plan:q},i)=>{
   const here=book.active===i;
   const total=q.bays.length,robots=q.bays.reduce((n,m)=>n+cellArms(m),0);
   return `<button class="shopItem ${here?'here':''}" type="button" data-shop="${i}" ${here?'aria-current="true"':''}>
    <span class="shopGlyph">${icon('Factory')}</span>
    <span class="shopMeta"><b>${esc(q.name)}</b><small>${fmt(q.depth*q.width)} ft² · ${total} machine${total===1?'':'s'} · ${robots} cell robot${robots===1?'':'s'}</small><small>${book.rows[i]===book.demo?'Demo':modeName(q)} · ${clock(q.shop)} · ${fmt(q.shop.processed-q.shop.hold)} good</small></span>
    ${here?'<span class="percent">Active</span>':icon('ChevronRight')}</button>`
  }).join('')}</div>
  <div class="shopButtons"><button type="button" id="editFloor" class="subtle">${icon('Settings2')} Rename or resize</button>
  <button type="button" id="saveAll" class="subtle">${icon('Download')} Save all shops</button></div>
  <p>${saveOK?'Saved in this browser. ':''}Save shop exports the active layout. Opening a file adds a separate shop.</p>`,'Done');
 click('newShop',()=>createShop(false));click('copyShop',()=>createShop(true));
 click('resetDemo',confirmDemoReset);
 click('editFloor',dimension);
 click('saveAll',()=>{persist();download(book.exportData(),'Foundry shops');modal.close();toast('Exported '+book.rows.length+' shops')});
 all('[data-shop]').forEach(el=>el.onclick=()=>{const idx=Number(el.dataset.shop);if(idx===book.active)modal.close();else switchShop(idx)})
}
function validateShopName(el,except=-1){
 const name=el.value.trim();el.setCustomValidity(!name?'Enter a name.':book.has(name,except)?'Choose a different shop name.':'');
 if(!el.reportValidity()){el.oninput=()=>el.setCustomValidity('');return ''}
 return name
}
function createShop(copy,mode='creative'){
 const name=book.unique(copy?plan.name.slice(0,33)+' copy':'Workshop');
 const presets={jet:waterjetFloor,hand:plateFloor,arm:()=>plateFloor(true),carts:cartFloor,robots:automationFloor,night:nightShiftFloor,trays:swissTrayFloor,sleeves:()=>swissTrayFloor(true,0),bins:()=>swissTrayFloor(false),crew:sharedCrewFloor,packing:packingFloor,sorting:sortingFloor,loading:sawLoadingFloor,pickup:sawPickupFloor,bars:barDeliveryFloor,reserve:warehouseFloor,library:workpieceFloor};
 const drafts={};
 const make=()=>{
   const floor=mode==='creative'?$('startWith').value:'empty';
   const next=presets[floor]?clone(drafts[floor]??=presets[floor]()):floor==='example'?defaultDemo():initial();
   if(floor==='empty'){
     emptyFloor(next);next.shop.transport='cart';
     if(mode==='creative')onePerson(next)
   }
   next.width=+$('newWidth').value;next.depth=+$('newDepth').value;next.grow=$('newGrow').checked;
   next.minDepth=next.depth;
   Object.assign(next.shop,{phase3:+$('newAmps').value,phase1:+$('newSingle').value,drops:+$('newDrops').value,truck:'staffed'});
   return next
 };
 pop(copy?'Duplicate shop':'New shop',`<label for="newName">Shop name</label>
  <input id="newName" required maxlength="40" value="${esc(name)}">
  ${copy?`<p>Copy the current floor, inventory, accounts and production progress into an independent shop.</p>`:`
  ${difficulty()}
  <div id="startFloor"><label for="startWith">Starting floor</label><select id="startWith"><option value="empty">Empty shop</option><option value="jet">Waterjet · 55100 index wheel</option><option value="hand">Mill cart · operator · 11 of 12 plates</option><option value="arm">Mill cart · robot · 11 of 12 plates</option><option value="carts">Shop carts · mill to final QC</option><option value="example">Example production line</option><option value="robots">Mixed automation · Swiss &amp; mills</option><option value="night">Lights out · 6 seconds to closing</option><option value="trays">Swiss trays · robot · 24 of 25 pins</option><option value="sleeves">Swiss sleeves · robot · 15 of 16 sleeves</option><option value="bins">Swiss bins · operator · 24 of 25 pins</option><option value="crew">Shared crew · mill, Swiss &amp; bandsaw</option><option value="bars">Swiss bar delivery · 2 lathes</option><option value="reserve">Blank reserve · 2 mills</option><option value="packing">Outside packing · 25 lb cartons</option><option value="sorting">Hand sorting · 2 lots</option><option value="loading">Saw loading · 12 ft stock</option><option value="pickup">Saw pickup · 2 mills</option><option value="library">Mill & lathe library · 12 jobs</option></select></div>
  <div class="pair">${num('newWidth','Width (ft)',100,200,80,1)}${num('newDepth','Depth (ft)',100,420,40,1)}</div>
  <div class="pair">${num('newAmps','Three-phase service (A)','',10000,1,1)}${num('newSingle','Single-phase service (A)',65,10000,0,1)}</div>
  <div class="pair">${num('newDrops','Single-phase drops',12,500,0,1)}<label class="check"><input type="checkbox" id="newGrow" checked>Auto-size floor</label></div>
  <div id="newSize" class="summary"></div>`}
  <button class="subtle" type="button" id="backToShops">${icon('ArrowLeft')} All shops</button>`,copy?'Open copy':'Create shop',()=>{
    const name=validateShopName($('newName'));if(!name)return false;
    const next=copy?clone(plan):make();
    if(!copy){
      const estimate=setupMode(next,mode);
      if(!estimate.ok){budgetNotice(money(estimate.shortfall)+' short. Reduce the floor or service to fit your budget.');return false}
    }
    next.name=name;
    const floor=!copy&&mode==='creative'?$('startWith').value:'';
    const state=copy?snapshot():{running:!isCareer(next)&&!['jet','hand','arm','carts','robots','night','trays','sleeves','bins','crew','bars','reserve','loading','pickup','packing','sorting'].includes(floor)};
    if(floor==='bars')state.barTrip=next.bays[0].id;
    if(floor==='loading'||floor==='pickup')state.fixture={type:floor==='loading'?'infeed':'pallets',id:next.bays[0].id};
    switchShop(book.create(next,state));
    if(floor==='jet'){
      view.frameArea(-1.37,1.11,center(plan,0),Math.max(6.85,4.25*view.width/view.height),.48,.33);
      persist();toast('Press Play for the last teeth and pickup. Select Waterjet → Watch cycle for a close-up.')
    }
    if(floor==='bars')toast('Choose Follow delivery to ride along. Press Play when ready.');
    if(floor==='sorting'){view.dockView(2);persist();toast('Press Play to watch one sorter place four cartons on two lot pallets.')}
    if(floor==='packing'){view.packView(-1);persist();toast('Press Play to see eight parts leave in three cartons.')}
    if(floor==='reserve')toast('Open Receiving → Blank reserve to issue 14 blanks or watch the next return.');
    if(floor==='loading')toast('Press Play to watch the forklift load three 12 ft bars onto the rear rack.');
    if(floor==='pickup')toast('Paused at the saw · Press Play to watch the pickup, then select Mill dock.');
    if(['trays','bins','sleeves'].includes(floor)){
      select(plan.bays[0].id);
      if(innerWidth<750)select(null);
      view.watchTray(plan.bays[0]);persist();
      toast(floor==='sleeves'?'Press Play to follow the 16th sleeve through the CMM and deburring.':
        'Press Play to follow the 25th pin through inspection and washing.')
    }
    if(floor==='hand'||floor==='arm'){
      const m=plan.bays[0],{x,z}=cartStop(plan,m,-1);
      const mid=(z+center(plan,0))/2,robot=floor==='arm';
      view.frameArea(x,1.12,mid,Math.max(3.38,(robot?3.62:2.81)*view.width/view.height),robot?.95:.82,robot?-1.06:-1.1);
      persist();toast('Press Play to watch the '+(robot?'robot':'operator')+' load plate 12 and the cart leave for final QC.')
    }
    if(floor==='carts'){
      view.frameArea(5.98,.99,center(plan,2)+1.48,Math.max(5.2,4.48*view.width/view.height),.43,.456);persist();
      toast('Press Play to see Maya take three plates to final QC. Follow her in Cinema → Machinist.')
    }
    if(floor==='robots'){
      view.frameArea(-.6,1,-.1524*plan.depth+16.05,Math.max(20,17.8*view.width/view.height),.775,-.252);persist();
      toast('Press Play to see the magazine load and the first mill part arrive. Choose Cells for a closer look.')
    }
    if(floor==='night'){
      view.frameArea(-2.9,1,2.45,Math.max(24,22*view.width/view.height),.78,.51);persist();
      toast('Press Play for lights out. Open the clock to jump to the next shift.')
    }
    if(floor==='crew')toast('Open Cinema → Machinist, then resume the shop to follow Taylor from the saw to the mill.');
    if(floor==='library')toast('Open Cycles to compare all 12 drawings and their tools.');
    if(!copy&&isCareer(next))toast(modeName(next)+' · Clock paused. Buy a machine and order stock at Receiving.')
  });
 click('backToShops',shopList);
 if(!copy){
  const update=()=>{
    const floor=mode==='creative'?$('startWith').value:'empty';
    const min=floor==='robots'?80:floor==='library'?260:['example','night','carts'].includes(floor)?100:['crew','pickup','bars','reserve','packing','sorting'].includes(floor)?60:40;
    $('newDepth').min=min;
    if(min>40&&+$('newDepth').value<min)$('newDepth').value=min;
    $('newAmps').placeholder=floor==='library'?'Try 800':['robots','example','night','carts'].includes(floor)?'Try 350':presets[floor]?'Try 200':'';
    $('newGrow').parentElement.hidden=mode!=='creative';
    const draft=make(),d=draft.depth;
    $('newSize').textContent=fmt(draft.width*d)+' ft² · '+draft.bays.length+' / '+Math.max(0,Math.floor(d/20)-1)+' bays occupied'+(+$('newAmps').value?' · '+$('newAmps').value+' A 3φ':' · Enter service amps');
    if(floor==='empty')$('newSize').insertAdjacentHTML('beforeend','<div>One shop cart per machine'+(mode==='creative'?'':' · '+money(cartPrice)+' included in each cell price')+' · Conveyor upgrade available</div>');
    $('newSize').insertAdjacentHTML('beforeend','<div>'+warehouseSlots(draft)+' reserve positions · '+warehouseArea(draft)+' ft² with forklift access</div>'+(mode!=='creative'?'<p>Fixed building. A larger floor requires a paid move.</p>':'')+previewMode(mode,draft));
    $('budgetNotice').hidden=true;
    $('modalActions').querySelector('.primary').textContent=mode==='creative'?'Create shop':'Start career'
  };
  $('form').oninput=update;
  for(const b of all('#difficulty button'))b.onclick=()=>{mode=b.dataset.mode;update()};
  update()
 }
 $('newName').select()
}
function careerBuilding(reason){
 const {width,depth,bays,shop}=plan,slots=Math.floor(depth/20)-1;
 const current=`<div class="summary"><div class="between"><strong>${width} × ${depth} ft</strong><b>${fmt(width*depth)} ft²</b></div>
 <div class="between"><span>${bays.length} / ${slots} bays in use</span><span>${shop.warehouse.length} / ${warehouseSlots(plan)} reserve positions</span></div>
 <div class="between"><span>${capacity(plan).crew} people per shift</span><span>${shop.phase3} A service</span></div></div>`;
 if(!['full','storage','move'].includes(reason)){
   pop('Career · Building',current+`<p>The building has a fixed footprint. Move to a deeper shop for more machines or a wider one for more blank storage.</p>
   <button id="moveShop" type="button" class="lightBtn">${icon('Truck')} Price a move</button>
   <label for="name">Shop name</label><input id="name" maxlength="40" required value="${esc(plan.name)}">`,'Save name',()=>{
     const name=validateShopName($('name'),book.active);
     return !!name&&(name===plan.name||change({...plan,name},selected))
   });
   click('moveShop',()=>careerBuilding('move'));return
 }
 const needBay=reason==='full',wider=reason==='storage'||depth>=420;
 const w=wider?(nextWidth(plan)??200):width,d=wider?depth:Math.min(420,(slots+2)*20);
 const min=Math.max(40,(bays.length+Number(needBay)+1)*20);
 const note=needBay?'No free bay. Choose a larger building, then add the machine after the move.':
   reason==='storage'?'Width determines the number of reserve positions along the Receiving wall.':'Your equipment, service, crew, inventory and open orders move with you.';
 const proposed=()=>({width:+$('moveWidth').value,depth:+$('moveDepth').value});
 pop('Move shop',current+`<p>${note}</p><h3>New building</h3>
   <div class="pair">${num('moveWidth','Width (ft)',w,200,80,1)}${num('moveDepth','Depth (ft)',d,420,Math.min(min,420),1)}</div>
   <div id="movePreview" class="summary"></div><div id="moveWarning" class="loadWarning"></div>
   <p>One-time game costs include transport, rigging for each installed CNC and fitting out the entire new floor. Your old fit-out has no resale value. The move takes no shop time.</p>`,'Move shop',()=>{
     if(!preview())return false;
     const next=clone(plan);
     Object.assign(next,proposed(),{retired:0,grow:false});
     next.minDepth=next.depth;
     if(!change(next,selected,false,true))return false;
     toast('Moved to '+fmt(next.width*next.depth)+' ft² · '+report(next).slots+' bays · '+warehouseSlots(next)+' reserve positions')
   });
 function preview(){
   const {width:w,depth:d}=proposed(),bill=moveQuote(plan,w,d);
   const count=Math.max(0,Math.floor(d/20)-1),positions=warehouseSlots({width:w});
   const reasonText=min>420?'The largest building holds 20 machines. Sell a machine to free a bay.':
     bill.reason?'Choose a larger floor between 80–200 ft wide and 40–420 ft deep.':
     d<min?'Choose at least '+min+' ft of depth for the machine bays.':
     !fitsWarehouse(plan,w)?'An occupied rack would be lost. Choose a wider building.':
     bill.shortfall?money(bill.shortfall)+' short. Choose a lower cost move or raise more cash.':'';
   const line=(label,n)=>'<div class="between"><span>'+label+'</span><b>'+money(n)+'</b></div>';
   $('movePreview').innerHTML=`<div class="between"><strong>${fmt(w*d)} ft²</strong><span>${count} bays · ${positions} positions</span></div>
     <hr>${line('Transport',bill.base)+line('Rigging · '+bays.length+(bays.length===1?' CNC':' CNCs'),bill.rigging)+line('Fit-out · $6 / ft²',bill.fit)}
     <hr>${line('Moving cost',bill.cost)+line('Cash after move',bill.cash)}`;
   $('moveWarning').textContent=reasonText;
   const submit=$('modalActions').querySelector('.primary');
   submit.disabled=!!reasonText;submit.textContent='Move shop · '+money(bill.cost);
   return !reasonText
 }
 $('form').oninput=preview;preview()
}
function dimension(reason){
 if(isCareer(plan))return careerBuilding(reason);
 const min=Math.max(40,(plan.bays.length+1)*20);
 pop('Shop layout',`<label for="name">Shop name</label><input id="name" maxlength="40" required value="${esc(plan.name)}">
 <div class="pair">${num('width','Width (ft)',plan.width,200,80,1)}${num('depth','Depth (ft)',plan.depth,420,40,1)}</div>
 <label class="check"><input type="checkbox" id="grow" ${plan.grow?'checked':''}>Auto-size for machines and blank storage</label>
 <p>Auto-size widens Receiving for extra pallets. It adds 20 ft per machine bay and returns to your chosen depth when those bays are removed.</p>
 <div class="summary" id="sizePreview"></div>
 <p>Remove an open bay on the floor. Auto-expand trims 20 ft per removal down to 40 ft. Fixed footprints keep the free space unmarked. Each bay reserves 20 ft of depth, plus a 20 ft strip for utilities and shipping. Width changes space outside the two main routes. Choose 80–200 ft wide and 40–420 ft deep.</p>
 <label class="check"><input type="checkbox" id="empty">Start empty with these dimensions</label>
 ${report(plan).slots>plan.bays.length?'<button type="button" class="lightBtn" id="trimBays">− Remove all open bays</button>':''}
 <button type="button" id="demo" class="subtle">${icon('RotateCcw')} ${book.demo?'Reset demo':'Open demo'}</button>`,'Apply layout',()=>{
   const name=validateShopName($('name'),book.active);if(!name)return false
   const next={...plan,name,width:+$('width').value,depth:+$('depth').value,grow:$('grow').checked};
   if(next.depth!==plan.depth||next.grow!==plan.grow){next.retired=0;next.minDepth=next.depth}
   if($('empty').checked){next.shop=clone(plan.shop);emptyFloor(next);next.shop.transport='cart';onePerson(next)}
   if(!fitsWarehouse(next,next.width)){budgetNotice('This width would remove an occupied rack position. Use a wider floor.');return false}
   if(!change(next))return false;document.body.classList.remove('drawer')
 });
 const update=()=>{
   const w=+$('width').value,d=+$('depth').value,n=$('empty').checked?0:plan.bays.length;
   $('depth').min=$('empty').checked?40:min;
   $('sizePreview').innerHTML=`<div class="between"><strong>${fmt(w*d)} ft²</strong><b>${n} / ${Math.max(0,Math.floor(d/20)-1-(d===plan.depth&&!$('empty').checked?plan.retired:0))} bays used</b></div>${d<+$('depth').min?'<p>Allow at least '+$('depth').min+' ft for this layout.</p>':''}`
   $('sizePreview').insertAdjacentHTML('beforeend','<div>'+warehouseSlots({width:w})+' reserve positions · '+warehouseArea({width:w})+' ft² with access</div>');

 };
 for(const id of ['width','depth','empty'])$(id).oninput=update;
 if($('trimBays'))click('trimBays',()=>{modal.close();clearBays(true)});
 update();click('demo',confirmDemoReset)
}
function help(){
 pop('Foundry · About &amp; help',`
 <section id="vfCredit" aria-labelledby="vfCreditTitle">
   <h3 id="vfCreditTitle">Haas VF-2 simulator</h3>
   <p>Created by <a href="${vf2.author}" target="_blank" rel="noopener noreferrer">neka-nat</a> · <a href="${vf2.project}" target="_blank" rel="noopener noreferrer">GitHub project</a></p>
   <div>
     <a class="primary" href="${vf2.page}" target="_blank" rel="noopener noreferrer">Open HaasSim ${icon('ArrowUpRight')}</a>
     <a href="${vf2.hosted}" target="_blank" rel="noopener noreferrer">Original simulator ${icon('ArrowUpRight')}</a>
   </div>
 </section>
 ${view.world.getObjectByName('Mini Whoop')?`<h3>Mini Whoop · FPV</h3><p>Click the drone beside the coffee on the production planner’s desk to fly it. Move with WASD, climb with Space, descend with Shift and drag to look around. On a phone, use the two sticks. Esc returns you to the shop.</p>
 <button class="lightBtn" type="button" id="flyWhoop">Fly Mini Whoop</button>`:''}
 <h3>Creative and Career</h3><p>Choose New shop from the shop menu. Creative lets you plan without a budget. In a career, click your cash balance to review earnings, upcoming payments and the goal. Time starts paused. Select a machine, order material and stage stock. Dispatch pallets to collect payment.</p><h3>Build a shop</h3><p>Click Remove bay on any open row or use Remove all open bays in Shop layout. Undo restores the previous floor. Click a machine to configure it, or drag it onto the floor to choose an insertion point. Similar machines stay together. An amber route brings stock to each cell.</p>
 <h3>Part transport</h3><p>New empty shops start with one cart per machine. Carts pick up after the last operation in a cell. Employees take parts to final QC and then packing, or straight to outside packing for outsourced jobs. In Personnel, assign a worker to each cart or give one worker all tasks. Shop utilities → Part transport shows the cart load, the next stop and the assigned worker. Set a batch size for individual parts. Swiss machines send a tray at a time. The last partial load leaves when the order ends.</p>
 <p>Upgrade to Conveyors to move parts from the cell exit to QC and packing automatically. Workers walk around the fixed lines, which can slow down shared staff. Short machine outfeeds and packing equipment stay in place with either choice. Switch modes in Creative to compare travel and staffing without spending cash.</p>
 <p>Select a cell for Work order, Route and Setup. Add up to five stations in processing order. Set each finishing step to Automated or Staffed. A staffed step needs one assigned operator on each shift. Production in that line pauses outside staffed hours or if a position is empty. The eye button previews the selected operation. The first inspection diverts defects. Outside work goes to a shared packer at the purple door. Click Outsourcing to follow a carton. Choose the shop name to create, duplicate or switch shops. Alt+1 through Alt+9 switches by list position. Choose the floor area to resize the active shop. Save shop downloads an editable JSON layout. Open it with the folder button.</p>
 <h3>Blank reserve and buildings</h3><p>Open Receiving → Blank reserve. The forklift returns excess blanks from mill pallets and the saw. Select a matching work order to issue them from their numbered position. A full rack holds up returns. With auto-size on, Creative widens Receiving as needed. Career buildings stay fixed. Open the floor area and choose Price a move to compare the cost, spaces and cash left.</p>
 <h3>Machine sizes</h3><p>Choose a size under the machine name before adding or dragging it. Open Setup to see its stock limit or axis travels and service space. A different size changes the enclosure, air, power and price. Work orders are limited to drawings that fit. The smallest Swiss models start with the quarter-inch pin.</p>
 <h3>Shop clock</h3><p>At 1× the shop runs in real time. Click the multiplier at the lower left to select 2× or 4× and again to return to 1×. Click the clock to skip ahead once. Returning from a hidden tab resumes where you left off.</p>
 <h3>Shop sounds</h3><p>Use the speaker to adjust volume, or press M to mute. Cinema records the machine sounds on supported browsers. Mute before recording for a silent video. Move closer to hear each machine. The air knife runs only as the bar advances. Click a bar feeder and choose Air knife demo to try it.</p>
 <h3>Machine lights and camera</h3><p>Green means production, yellow means idle, and red means an alarm. Select a machine to see the reason. Pause freezes the current indication. Material orders, staging and pickups keep your view. Use Follow forklift for a moving view. End follow, Esc, dragging or zooming stops tracking in place. Press F to see the floor.</p>
 <h3>Materials and staffing</h3><p>Pick a work order at the machine. In Receiving select its shelf, choose a stock form and send the vendor order. The shared forklift unloads through the receiving door. When the shelf is stocked, select the machine and choose Stage material. Use View shelf or View bar feeder to track round stock. The forklift retrieves the assigned bundle and deposits it on a waist-high cart. For a hand-fed magazine, assign a loader in Personnel even if machine tending is automatic. Automated mills draw from staged pallets. Each new 12 ft flat bar yields 19 blanks at 180 mm. Turned parts use the round bar on the drawing.</p>
 <p>Open Receiving → CNC bandsaw → View CNC bandsaw to watch the forklift set 12 ft stock on the rear rack. Once the forks clear, the rollers feed a bar into the jaws. The vise clamps the bar before the blade descends.</p>
 <p>Open Receiving → CNC bandsaw → Pallets to follow a work order. Each finished cut adds one blank. Stage a quantity and watch the lower pickup shelf. The forklift takes up to 12 blanks per trip. Switch to Mill dock to see the next pallet wait until the working tray clears. Queued blanks are still on the rack.</p>
 <p>Each customer line gets its own cart dock and packing station. One seated packer per shift handles outside work by lot. The outside bench uses the same weight, fit and piece limits. Every pick follows the shop clock at any zoom level. Open Shipping to choose automatic lot staging or assign a worker to sort boxes onto lot pallets. Open Packing to watch a line, assign a robot or seated packer, and choose a carton. Parts go into the box as final QC releases them. A new carton uses one empty from stock. Open boxes retain their original size and limits. Carton dimensions, part weight and the quantity limit determine how many fit. The last carton can ship partially filled. To pack a short batch early, open Packing and select Seal partial cartons. Parts wait for staff and supplies. Red markers identify uncovered positions or missing material. Assign operators in Personnel. Four-way steering allows sideways mill deliveries at an extra cost. Follow forklift shows both stock and chip jobs.</p>
 <h3>Machine purchases</h3><p>Click or drag a machine, or duplicate an existing cell. Configure the options, review the total and confirm the purchase. Creative shows the same prices with unlimited funds. You can retrofit a high-pressure pump in Setup and choose View pump to inspect it from the rear aisle.</p>
 <h3>Coolant</h3><p>Placing a machine draws the first charge from shop inventory. Open Coolant to add drums, read the refractometer and top up a mix, or install a sensor. Press recovery returns fluid to that tank. Evaporation removes water. A low tank stops production at 75%.</p>
 <h3>Tool storage</h3><p>Each production cell has a toolbox. Both vertical-spindle mills get a spare holder cart. Operator-attended machines have a rolling granite inspection table with a digital height gauge, calipers and micrometers. Open Receiving → Tool crib to choose a shared cabinet or automated vending, or click a toolbox to see that cell’s tools. Issue a spare to move it to the cell. Open a cabinet view to see the drawer move, or choose Toolbox to see the spare at the machine. Return it from the same inventory. Starting a fresh lot checks the spares back in.</p>
 <h3>Outbound dispatch</h3><p>Final QC routes each customer lane through a gauge bench, comparator or CMM before assembly and packing. Enter the metrology room to see the inspection stations. Final checks pause if climate control is off or the room is stabilizing. Check In-process inspection in Personnel for each cell that needs sampling. Choose Final QC → Rounds to see the granite sampling tables and follow an inspector during a check. The AQL-based target is a planning estimate. Shipping edits the assembly diversion on each customer lane. Release an assembly lot there when ready. A shipping cell holds up to 12 cartons of one work order and lot. Call early or choose a pickup threshold. The Truck loads panel accounts for parts, scrap, containers and the tractor and trailer. Adjust the examples to see what stays behind for a later trip.</p>
 <h3>Live production</h3><p>Select a machine in Build to see its current operation and elapsed time. Machine timing shows tool contact, other machine motion and, on mills, tending. Those durations come from the actual simulated program for the selected part, machine and alloy. A pickup leaves the machine cutting. Open Chips to see the stored weight and conveyor status.</p>
 <h3>Cycle preview</h3><p>Choose Cycles or Watch cycle to look inside a machine. Select Cutaway or Exterior, a mill tending cycle, or any station in the route. Drag to orbit. Pan with two fingers or a right-drag. Pinch or scroll to zoom. Drag the timeline to study tool contact. On a staffed mill, choose Full cycle and Watch operator for a fixed view. On a Swiss machine, Exterior lets you swing the headstock door open during the preview. Cutaway → View headstock follows the separate Z1 slide. On the live floor, use the work order panel or approach the door in Walk. Opening the door holds that machine. Close it and choose Restart after service to continue. Chapter buttons jump to roughing, finishing and handoffs. Use H to hide controls for a presentation. Tap the scene or press H again to restore them. The shop clock pauses during this representative cycle. Mill Cutaway → Watch changer frames the arm during the tool swap. The mill readout shows travel and cutting speeds in inches per minute, cut depth, engaged width and estimated removal rate. Turning cycles show feed per revolution, spindle speed and travel in inches per minute. Swiss OD cuts show how much full-diameter stock remains in the guide. Choose View gang, then Rough OD and Finish OD, to see the Y1 slide index the tools. Heavier profiles finish one section before advancing. Short moves can end before an axis reaches full rapid. Axis positions are relative to the example part, in millimetres or degrees.</p>
 <h3>Swiss outfeed</h3><p>In Swiss trays, Swiss sleeves or Swiss bins, press Play to follow the next cutoff. Each loose part travels through the local stations with a robot or operator. Passing parts fill the tray at the end of the cell. The first inline check diverts failed parts to a separate red tray. A full pickup rack pauses cutting until the handler clears a slot. Watch tray or Watch bin follows the current part and the load it completes.</p>
 <p>In Edit work order, the drawing determines how many upright parts fit. The automated insert has 80 mm of usable width and allows 8 mm between diameters for the gripper. Select a smaller batch or set 1 for individual transfers. The last load leaves even when short. Shipping cartons fill across transfers within a lot.</p>
 <p><b>On route</b> counts completed pieces still at the cell, on a cart or conveyor, or in inspection. Open the production clock for all cells. Flow adds route arrows and labels to the yellow safety markings. Workpieces stay visible.</p>
 <h3>Automation cells</h3><p>Choose Cells to inspect automated bays. Fences follow the robots along the Swiss outfeed and mill stations. The bar feeder stays outside the fence. In Setup you can choose hand loading or a robot gantry for the bar magazine. On mills you can use a downstream rail robot even with a human at the vise. Use the arrows to visit each cell. Opening a service gate holds the bay until you close the gate and press Restart. Material transfers have a separate opening. Change tending in Setup. The geometry and gate logic illustrate layout and workflow only.</p>
 <h3>Lights out</h3><p>Set the schedule in Staff &amp; costs. After the final shift, staff leave and the room goes dark. A green lamp means the cell is running. Amber means it is powered and waiting. An unlit tower means the machine is off. Enable lights-out work on an automated cell with an automated route to keep cutting while supplies last. After an overnight stop the first 15 minutes of the next shift are for spindle warm-up. Open the clock to advance to closing, reopening or the end of warm-up.</p>
 <h3>Personnel</h3><p>Select a name and check any combination of shop and cell tasks. Give one person all tasks to cover new cells automatically. Under Shift options you can start a one-person shift or reset time records. Compare work, walking and idle time with waits at each task. Staff &amp; costs sets the schedule. For an older layout, save the team once to start tracking task time.</p>
 <h3>Front office</h3><p>Select a desk to assign planning, purchasing or shipping and accounts in Personnel. Office work accumulates by staffed hour. As orders and routes grow, compare the estimated workload with the staff and desks available. Pending paperwork carries over.</p>
 <h3>Present the shop</h3><p>Use the sidebar button or Ctrl+B to fold the library away. Cinema tours the live shop with planning overlays hidden. Choose Front office to follow the office row. Select a machine first to follow its line. Press H or use the eye button in Build, Walk or Cinema to hide all controls. Click the scene or press H or Esc to bring them back.</p>
 <h3>Abrasive waterjet</h3><p>Select Waterjet in the library. At Receiving, order precut plate blanks for the job. Assign an operator in Personnel, then stage the plates. In the Waterjet card, Supply shows garnet, water and plate remnants. The program pierces the holes before it releases the outside profile.</p>
 <h3>Operate a machine</h3><p>Open Machine simulator next to Tool database, or find it under Shop actions on small screens. Use the arrows or the machine list to switch between shop machines and library models. Switching pauses the current run. Your practice settings and MDI text last until you return to the shop floor.</p>
 <p>You can also select a machine and choose Operate mill, Operate lathe or Operate waterjet. The shop pauses while you practice. Program runs the job on a fresh blank. Feed hold pauses motion, Single block steps one move at a time and Reset lets you switch modes again.</p>
 <p>Jog moves one axis at a time with the wheel or − and +. Use the Home row to return one axis or all. On the five-axis mill, B tilts and C rotates the table. Home Z first for more clearance.</p>
 <p>In MDI, try Example, Check and Cycle start, or enter one block per line. Open Commands &amp; travel limits for the supported codes. Jog and MDI share position and leave the blank intact. Reset in MDI stops in place. Vertical mills also offer the separate Online VF-2 by neka-nat.</p>
 <h3>Explore the floor</h3><p>Hover over a person, rack or machine to see its name. Click or tap to open the card. Select the granite table at the end of a line to check inspection coverage or assign an inspector.</p><p>Drag to orbit. On touchscreens, drag with two fingers to pan and pinch to zoom. Tap Pan by the zoom controls to pan with one finger. Tap it again to orbit. With a mouse, right-drag or Shift-drag to pan and scroll to zoom. F fits the floor. Walk here starts by a selected machine. Move with WASD, drag to look, use Shift to run and Esc to exit.</p>
 <p>Under Shop utilities, add your own capacity checks. Each system tracks total demand by machine type. One forklift handles material, scrap and customer pickups. Choose Follow forklift to ride along or Chip yard to request a collection. Select a cell and open Chips to request a pickup or fit a local briquetting press. Chip yard tracks alloy bins, recovered liquid and super sacks. Select Utilities above the floor to show power and air lines. Choose one color to isolate it, or open Drops to locate a connection. Compressed air lists complete compressors by their delivered SCFM at 100 psi. Selecting a unit also changes its electrical load. If a service is short, Power suggests the new total and quotes the upgrade before you apply it. Staff & costs controls shifts, truck type and restroom ratios. Click the day clock to advance production.</p>
 <h3>Project</h3><p><a href="https://cnctoolbase.com/database/" target="_blank" rel="noopener noreferrer">CNC tool database</a> · <a href="https://github.com/gsabin86-ctrl/Foundry" target="_blank" rel="noopener noreferrer">Foundry on GitHub</a>. Shops are stored locally in this browser. Export your shops before changing devices.</p>
 <h3>Planning assumptions</h3><p>This is a creative layout study. Movement illustrates routes. The order ledger assumes deterministic cycles, scheduled hours and first-check defects. Animations are representative. When a hopper or sack is away, the conveyor pauses. Chips collect inside the machine until the empty container arrives. Power and air warnings leave production running. This is a game scenario, unsuitable for sizing services or installing equipment. Clearances, handling accessories and compressor packages are examples. Air totals assume simultaneous demand with no hidden reserve.</p>
 <details><summary>Initial air data and model references</summary>
 <p>Base air inputs of 4 SCFM at 100 psi use the <a href="https://www.haascnc.com/nl/owners/pre-install-guide/mills-pre-install/VF-2.html" target="_blank" rel="noreferrer">Haas VF-2</a>, <a href="https://legacy-aem.haascnc.com/owners/pre-install-guide/Pre-install-Guide-Template-Lathe/ST-20.html" target="_blank" rel="noreferrer">ST-20</a> and <a href="https://www.haascnc.com/machines/vertical-mills/universal-machine/models/umc-500.html" target="_blank" rel="noreferrer">UMC-500</a> as examples. Swiss base air is assumed at 6 SCFM. Automation adds 1 SCFM and each post-processing station adds 2 SCFM unless edited. Enclosures are stylized and generic.</p></details>`,'Got it');
 if($('flyWhoop'))click('flyWhoop',()=>{modal.close();flyWhoop(view)})
}
function download(data,name){
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download=(name.replace(/[^a-z0-9_-]+/gi,'-')||'shop')+'.foundry.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);
}
function save(){
 download({...plan,phases:snapshot().phases},plan.name);toast('Layout exported · Open the JSON to resume')
}
async function load(){
 const input=$('file'),file=input.files[0];if(!file)return;
 try{
  if(file.size>20000000)throw Error();
  const data=JSON.parse(await file.text());switchShop(book.importData(data))
 }catch{toast('Cannot open layout. Choose a valid Foundry JSON file.')}
 input.value=''
}
const networks={three:['Three-phase','3φ','#ffa628'],single:['Single-phase','1φ','#c48aff'],air:['Compressed air','Air','#21baff']};
function traceUtilities(key=null,drop=null,exterior=false){
 modal.close();document.body.classList.remove('drawer');endTour();select(null);
 if(view.walk)mode(false);
 layers.air=true;layers.trace=key;view.setLayers(layers);layersUI();
 if(drop)view.dropView(drop);else view.serviceView(exterior)
}
function connections(){
 const map=utilityPlan(plan),power=capacity(plan).power,air=report(plan);
 const rows=Object.entries(networks).map(([k,[name,,color]],i)=>{
   const [load,limit,unit]=i===2?[air.load,plan.supply,'SCFM']:power[i].slice(1);
   const base=i===2?plan.other:i?plan.shop.base1:plan.shop.base3;
   const list=map[k].map(({name,load,reserved},j)=>`<button class="between" type="button" data-net="${k}" data-drop="${j}">
     <span>${icon(reserved?'Settings2':'Focus')}${esc(name)}</span><strong>${fmt(load)} ${unit}</strong></button>`).join('');
   return `<details class="dropList" ${!layers.trace||k===layers.trace?'open':''}><summary><b style="background:${color}"></b>${name} · ${fmt(load)} / ${fmt(limit)} ${unit}</summary>
     ${list||'<p>No connected equipment.</p>'}${base?'<p>Other demand · '+fmt(base)+' '+unit+'</p>':''}</details>`
 }).join('');
 pop('Utility drops',`<p>Choose a connection to find it on the floor. Ratings are simulated demand at full production.</p>
 <div class="pair"><button class="lightBtn" type="button" id="goPanel">${icon('Focus')} Wall panel</button><button class="lightBtn" type="button" id="goService">${icon('Focus')} Service entrance</button></div>${rows}`,'Done');
 click('goPanel',()=>traceUtilities());
 click('goService',()=>traceUtilities(null,null,true));
 all('[data-net]').forEach(el=>el.onclick=()=>{const {net,drop}=el.dataset;traceUtilities(net,map[net][+drop])})
}
function layersUI(){
 all('[data-layer]').forEach(el=>{const on=layers[el.dataset.layer];el.classList.toggle('active',on);el.setAttribute('aria-pressed',on)});
 const leg=$('legend');leg.hidden=!layers.air&&!layers.access;
 const filters=Object.entries(networks).map(([k,[label,short,color]])=>
   `<button data-trace="${k}" title="Isolate ${label.toLowerCase()}" aria-label="${label}" aria-pressed="${layers.trace===k}"><b style="background:${color}"></b>${short}</button>`).join('');
 leg.innerHTML=(layers.access?'<span><b style="background:#e0a327"></b>Operator</span><span><b style="background:#336ac2"></b>Service</span>':'')+(layers.air?`
   <div class="utilityFilter" role="group" aria-label="Utility lines">
    <button data-trace="" aria-pressed="${!layers.trace}">All</button>${filters}
    <button id="panelView" title="View wall panel">Panel</button><button id="entryView" title="View the incoming service line">Service</button><button id="utilityDrops">Drops ${icon('ChevronRight')}</button>
   </div>`:'');
 if(layers.air){
   click('panelView',()=>traceUtilities(layers.trace));
   click('entryView',()=>traceUtilities(layers.trace,null,true));
   click('utilityDrops',connections);
   all('[data-trace]').forEach(btn=>btn.onclick=()=>{
     const key=btn.dataset.trace;
     layers.trace=key&&key!==layers.trace?key:null;view.syncPipes();view.renderer.shadowMap.needsUpdate=true;
     all('[data-trace]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.trace===(layers.trace||'')));
     persist()
   })
 }
}
function doorLabel(m){
 return m.headDoor==='open'?'Close headstock door':m.headDoor==='reset'?'Restart after service':'Open headstock door'
}
function door(id){
 const e=view.engines.get(id);
 if(!e?.cover.hatch||view.study)return;
 const m=e.m,player=view.player.position;
 if(m.headDoor==='reset'&&e.opening>0){toast('Wait for the door to close');return}
 if(view.walk&&m.headDoor!=='reset'&&Math.hypot(player.x-e.doorX,player.z-e.doorZ)<e.cover.hatch.reach+.21){
   toast('Step back to let the door swing');return
 }
 // A live service hold belongs to this cell alone. Leave the camera and
 // scene intact so a reversible swing also works when shop time is paused.
 if(m.headDoor==='reset')delete m.headDoor;
 else m.headDoor=m.headDoor==='open'?'reset':'open';
 e.drawn=false;
 e.cover.signal.set(machineState(plan.shop,m).state);
 e.cut.update(m.seconds/m.cycle,m.seconds,false);
 if(!view.walk)inspector();
 liveTour();persist();
 toast(tag(m)+' · '+(m.headDoor==='open'?'Cycle held for headstock access':m.headDoor?'Door closing · Restart when ready':machineState(plan.shop,m).reason))
}
function map(x,z,look){
 const nearby=view.nearHead(),access=$('walkDoor');
 access.hidden=!nearby;
 if(nearby){
   const label=tag(nearby.m)+' · '+doorLabel(nearby.m);
   if(access.textContent!==label)access.textContent=label
 }
 const c=$('map').getContext('2d'),k=260/Math.max(view.W,view.D);
 c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,300,300);c.fillStyle='#132638de';c.fillRect(0,0,300,300);
 c.translate(150,150);c.scale(k,k);
 c.fillStyle='#50697b';c.fillRect(-view.W/2,-view.D/2,view.W,view.D);
 for(const [X,col] of [[raw,'#f5b125'],[out,'#2bceac']]){c.fillStyle=col;c.fillRect(X-.182,-view.D/2,.364,view.D)}
 c.fillStyle='#a6b9cf';view.walls.forEach(([a,b,d,e])=>c.fillRect(a,d,b-a,e-d));
 c.translate(x,z);c.scale(1/k,1/k);c.rotate(-look);c.beginPath();c.moveTo(0,-18);c.lineTo(12,12);c.lineTo(0,8);c.lineTo(-12,12);c.closePath();c.lineWidth=4;c.strokeStyle='#1056e1';c.stroke();c.fillStyle='white';c.fill()
}
function watchStock(){
 // The guided Swiss demo ends at the magazine.
 if(!view.barTrip||film?.active)return;
 const m=plan.bays.find(v=>v.id===view.barTrip);
 if(m&&(plan.shop.line.haul?.id===m.id||(!m.stock.staged&&!m.stock.local&&(m.stock.ordered||m.stock.want||m.stock.round))))return;
 view.barTrip=null;
 if(!m||!view.following||modal.open||tour!==null||selected!=null||view.walk)return;
 view.following=false;
 watchBlanks(view,m.id,'mill',desk.panel,true)
}
function follow(on){
 view.trayFollow=null;view.following=on;
 if(on){
   select(null);layers.chips=true;layersUI();view.setLayers(layers);
   if(!running)toast('Tracking forklift · Press Play to resume the shop.')
 }
}
function highlightMode(id){
 for(const key of ['build','walk','cinema']){
   $(key).classList.toggle('active',key===id);
   $(key).setAttribute('aria-pressed',key===id)
 }
}
function startCinema(){
 if(film.active)return;
 const id=selected??tour;
 if(view.walk)mode(false);
 endTour();document.body.classList.remove('drawer');
 $('toast').hidden=true;
 view.trayFollow=null;film.start(id);highlightMode('cinema')
}
function mode(walk){
 if(walk)desk.shift.close();
 if(film?.active){film.stop();highlightMode('build')}
 if(view.walk===walk)return;
 if(tour!==null){const id=tour;endTour();if(walk)select(id)}
 view.trayFollow=null;view.following=false;
 document.body.classList.remove('drawer');document.body.classList.toggle('walking',walk);
 highlightMode(walk?'walk':'build');
 $('walking').hidden=!walk;$('toast').hidden=true;
 view.mode(walk,selected);if(!walk)inspector();$('inspect').hidden=walk||!selected;
}
function playback(){
 if(!view.speed&&running)view.clock=null;
 view.speed=running?speed:0;$('toggle').innerHTML=icon(running?'Pause':'Play');
 $('toggle').title=running?'Pause motion':'Resume motion';$('toggle').setAttribute('aria-label',$('toggle').title);$('speed').textContent=speed+'×';
 $('speed').title='Shop speed '+speed+'× · Switch to '+(speed===4?1:speed*2)+'×'
}
const automated=m=>m.auto||cellArms(m)>0;
function autoBays(){
 return plan.bays.filter(automated).sort((a,b)=>Number(roundStock(a))-Number(roundStock(b)))
}
function endTour(){
 tour=null;$('cells').classList.remove('active');$('cellTour').hidden=true
}
function liveTour(){
 if(tour===null)return;
 const m=plan.bays.find(m=>m.id===tour),s=plan.shop;
 if(!m||!automated(m)){endTour();return}
 const {state,reason}=machineState(s,m);
 if($('tourState').textContent!==reason){
  $('tourState').textContent=reason;
  $('cellTour').dataset.status=state
 }
 $('tourGate').hidden=!robotCell(m);$('cellTour').querySelector('.rule').hidden=!robotCell(m);
 $('tourGate').disabled=s.line.haul?.id===m.id;
 $('tourGate').title=$('tourGate').disabled?'Stock transfer in progress':gateLabel(m)
}
function showCell(id){
 const all=autoBays(),m=all.find(v=>v.id===id)||all[0];
 if(!m){toast('Add an automated machine or change tending in Setup');return}
 select(null);tour=m.id;
 $('cells').classList.add('active');$('cellTour').hidden=false;
 $('prevCell').disabled=$('nextCell').disabled=all.length<2;
 $('tourName').textContent=tag(m)+' · '+guardName(m);
 $('tourGate').textContent=gateLabel(m);
 liveTour();view.cellView(m)
}
function stepCell(k){
 const list=autoBays();if(list.length)showCell(list[(list.findIndex(m=>m.id===tour)+list.length+k)%list.length].id)
}
function gate(id){
 const next=clone(plan),m=next.bays.find(m=>m.id===id);
 if(!m||!robotCell(m))return;
 if(next.shop.line.haul?.id===id){toast('Waiting for the stock transfer to finish');return}
 const old=m.guard;
 m.guard=old==='open'?'reset':old==='reset'?'run':'open';
 view.gateMotion=running&&old!=='reset'?id:null;
 change(next,selected);view.gateMotion=null;
 if(tour!==null){$('tourGate').textContent=gateLabel(m);liveTour()}
 else toast(tag(m)+' · '+machineState(plan.shop,m).reason)
}
function init(){
 click('cells',()=>{if(tour!==null){endTour();view.fit()}else showCell(selected)});
 click('prevCell',()=>stepCell(-1));click('nextCell',()=>stepCell(1));
 click('tourClose',()=>{endTour();view.fit()});
 click('tourGate',()=>gate(tour));click('cellDetail',()=>select(tour));

 click('bank',()=>{document.body.classList.remove('drawer');if(isCareer(plan))desk.panel('career');else createShop(false,'medium')});
 click('stats',()=>{select(null);view.boardView()});
 themeButton();
 click('toolClose',()=>view.fit());click('toolDetails',()=>{
   const shot=view.toolShot;
   if(shot?.spot.type==='pump')select(shot.id);
   else desk.panel('crib',shot?.id)
 });
 click('appearance',()=>{
   document.documentElement.dataset.theme=night()?'light':'dark';
   try{localStorage.setItem('foundry-appearance',document.documentElement.dataset.theme)}catch{}
   themeButton();view.theme();
 });
 view=new View($('scene'),select,add,()=>mode(false),map);
 view.onHead=door;view.sound=sound;
 const hide=workspace(view,()=>film?.active);
 film=cinema({view,icon,exit:()=>mode(false),hide});
 click('cinema',startCinema);
 click('walkDoor',()=>door(view.nearHead()?.m.id));
 click('outbound',()=>desk.panel('shipping'));click('chipdoor',()=>desk.panel('reclaim'));
 viewer=cycles({view,click,icon,toast});click('cycles',()=>viewer.open(selected??tour));
 click('simulator',()=>viewer.operate(selected??tour));
 library();restoreShop();click('inbound',()=>desk.panel('stock'));click('vendor',()=>desk.panel('pack'));view.update=(t,changed)=>{desk.update(t,changed);liveTour();watchStock()};click('shopClock',()=>desk.panel('time'));click('shiftStatus',()=>desk.panel('time'));click('followLift',()=>follow(!view.trayFollow&&!view.following));click('yardReadout',()=>desk.panel(plan.shop.freight.rig?'loads':'reclaim'));
 click('addUtility',()=>utility(-1));click('settings',supply);click('airCard',supply);click('project',shopList);click('floor',dimension);click('trimOne',()=>clearBays());
 click('undo',()=>recall(history,future));click('redo',()=>recall(future,history));click('help',help);
 click('save',save);click('open',()=>$('file').click());$('file').onchange=load;
 click('drawer',()=>{select(null);document.body.classList.toggle('drawer')});click('closePanel',()=>document.body.classList.remove('drawer'));
 click('walk',()=>mode(true));click('build',()=>mode(false));click('exit',()=>mode(false));
 all('[data-key]').forEach(el=>{
  el.onpointerdown=e=>{e.preventDefault();el.setPointerCapture(e.pointerId);view.held[el.dataset.key]=true};
  el.onlostpointercapture=()=>delete view.held[el.dataset.key]
 });
 all('[data-layer]').forEach(el=>el.onclick=()=>{const l=el.dataset.layer;layers[l]=!layers[l];if(l==='air')layers.trace=null;layersUI();view.setLayers(layers)});
 click('pan',()=>{
   view.touchPan=!view.touchPan;
   const button=$('pan');
   button.classList.toggle('active',view.touchPan);
   button.setAttribute('aria-pressed',String(view.touchPan));
   if($('inspect').hidden)toast(view.touchPan?'Drag with one finger to pan':'One finger orbits · Two fingers pan')
 });
 click('plus',()=>view.zoom(1.22));click('minus',()=>view.zoom(1/1.22));click('fit',()=>{endTour();view.fit()});
 click('top',()=>{endTour();view.fit(view.angle<1.56)});click('toggle',()=>{running=!running;playback()});
 click('speed',()=>{speed=speed>=4?1:speed*2;running=true;playback()});
 addEventListener('keydown',e=>{
   if(film.active||view.fpv||view.cleanUI)return;
   if(e.altKey&&/^Digit[1-9]$/.test(e.code)&&!modal.open&&!view.walk){e.preventDefault();switchShop(Number(e.code.slice(-1))-1);return}
   if(!modal.open&&e.key==='Escape'&&!$('shiftOverview').hidden){desk.shift.close();return}
   if(modal.open||view.walk||['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return;
   const cmd=e.ctrlKey||e.metaKey;
   if(cmd&&['KeyZ','KeyY','KeyS'].includes(e.code)){
    e.preventDefault();if(e.code==='KeyS')save();else if(e.code==='KeyY'||e.shiftKey)recall(future,history);else recall(history,future)
   }else if(!cmd&&e.code==='KeyF'){endTour();view.fit()}
   else if(tour!==null&&e.code==='Escape'){endTour();view.fit()}
   else if(tour!==null&&e.code==='ArrowLeft')stepCell(-1);
   else if(tour!==null&&e.code==='ArrowRight')stepCell(1);
   else if(e.key==='Escape'&&(view.following||view.trayFollow))follow(false);
   else if(e.key==='Escape')select(null)
 });
}
try{init()}catch(err){$('error').hidden=false;$('error').textContent='Could not start the 3D view. Open this file in a WebGL 2 browser with hardware acceleration. '+err.message;console.error(err)}
