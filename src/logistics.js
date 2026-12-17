import {materialStatus} from './material-status.mjs';
import {showSupply} from './material-ui.js';
import {canCover} from './personnel.mjs';
import {workerFor,coversPost} from './shift-roster.mjs';
import {barRobot} from './handling.mjs';
import {handBar,seatedBar} from './bar-stage.js';
import {inCycle} from './transfer.mjs';
import {cribLoad} from './tooling.mjs';
import {warehouseSlots} from './warehouse-layout.mjs';
import {stored,availableReturn} from './warehouse.mjs';
import {packingPreview} from './packing-preview.js';
import {drawing,lengthYield,sawYield,stockFits} from './workpieces.mjs';
import {sawCycle,sawDemand,sawCapacity,blankFlow,setupSeconds} from './saw.mjs';
import {materialPrice,salePrice} from './career.mjs';
import {outsourceActive,outsourceLot,staged,stagedBoxes,sumLots,packLanes,robotPacking,packRobotPrice,packRobotAmps,sendAt,cartonFor,stationLot,envelope,perCarton,lotCapacity,lotName} from './shipping.mjs';
import {tightBarRoute,roundStock,sawing,sawBay} from './drive.mjs';
import {batch,perBar,staffed,unitSize,onShift,freeStock,limit,requestStock,orderMaterial,magazine,stockLabel,driveOK} from './materials.mjs';
import {tag,fmt} from './shop.mjs';
import {metals,money,work,getJob} from './ops.mjs';
const $=id=>document.getElementById(id),val=k=>+$(k).value;
export function logistics(ctx,type,widgets,chosen){
 const {icon,change,pop,click,toast}=ctx,{pair,title,ints,opt,check,numField,range}=widgets;
 const p=ctx.plan,s=p.shop,l=s.line;
 const zoom=f=>{document.getElementById('modal').close();ctx.select(null);ctx.view.following=false;f()};
 const btn=(id,label)=>`<button id="${id}" type="button" class="lightBtn">${icon('Focus')} ${label}</button>`;
 if(type==='pack'){
   const flex=s.personnel?.flex;
   const covered=k=>flex?coversPost(s,k):$('packer').checked;
   const lanes=packLanes(p),c=s.shipping,box=c.carton,ready=sumLots(c,'ready');
   const outside=outsourceActive(p),o=c.outsource,vendorLines=p.bays.filter(m=>m.outside);
   const sizes=[['shop','Shop size'],['compact','Compact'],['large','Large']];
   const outsourceCard=outside?`<section class="binCard packCard vendorPack">
     <div class="between"><strong>Outside processing</strong>${btn('viewOutside','Watch live')}</div>
     <div class="smallText">Vendor cartons · manual bench</div>
     <div id="outsideFill" aria-live="polite"></div>
     <details><summary>Cartons by work order</summary>${vendorLines.map(m=>`<div class="order">${opt('vendorSize'+m.id,tag(m)+' · '+drawing(m).name,sizes,m.packSize)}<div class="smallText" id="vendorLot${m.id}"></div></div>`).join('')}<div id="vendorLots"></div></details>
   </section>`:'';
   const settings=()=>({length:val('caseL'),width:val('caseW'),height:val('caseH'),net:val('caseLb'),pieces:val('caseMax')});
   const mode=(m,i)=>m&&{...m,packMode:$('packMode'+i).value,packSize:$('packSize'+i).value};
   let sample=-1,dispose;
   const render=()=>{
     if(!$('form').checkValidity())return;
     const preview={carton:settings()};
     let robots=0;
     lanes.forEach((m,i)=>{
       const next=mode(m,i),v=stationLot(c,lanes,i),robot=robotPacking(next);
       robots+=Number(robot);
       const qty=(v?.filled||0)+Number(v?.pick>=.76),loose=(v?.ready||0)-qty;
       const cap=v?lotCapacity(preview,{...v,open:null},next):perCarton(preview,next);
       const active=v?.open?lotCapacity(c,v,m):cap;
       const status=!robot&&!covered('pack:'+(m?.id||0))?'No packer':!robot&&!onShift(s)?'Off shift':!active?'No fit':v?.close?
         (v.close>=sendAt?v.pad>=0?'To staging':'Waiting for pickup':'Sealing'):v?.pick?'Packing':
         !v?.open&&!l.cartons&&!val('orderCartons')?'No cartons':loose?'Ready':qty?'Filling':v?.hold?'Assembly':v?.check?'Final QC':'Waiting for cart';
       const dims=v?.dims||(next?envelope(next):null),a=cartonFor(preview,next);
       const fit=cap?fmt(cap)+' pcs / carton':'No fit';
       const watch=$(i?'viewBench'+i:'viewBench');
       if(dirty)watch.innerHTML=icon('Focus')+' Apply &amp; watch';
       const demo=$('tryPack'+i);
       if(demo){
         const vacant=!robot&&(!$('packer').checked||!workerFor(p,l.sharedPacker?'pack':'pack:'+m.id));
         demo.disabled=vacant||!perCarton(preview,next);
         demo.title=vacant?'Assign a packer and start a staffed shift to preview this bench':'';
         demo.textContent=sample===i?'Hide preview':'Preview';
         if(sample===i){
           dispose?.();
           const frame=$('demoPack'+i);
           frame.hidden=demo.disabled;
           if(!frame.hidden)dispose=packingPreview(ctx.view,next,preview.carton,frame.querySelector('canvas'),i,val('packSec'))
         }
       }
       $('fill'+i).innerHTML=`<div class="between"><span>${v?lotName(v):'Lot '+m.batch} · ${status}</span><strong>${qty} / ${fmt(active)} packed</strong></div>
       <div class="meter"><div style="width:${active?100*qty/active:0}%"></div></div>
       <div class="between smallText"><span>Part · ${dims?dims.join(' × ')+' mm':'Legacy work'} · ${(v?.unitLb||next.unitLb||drawing(next).weight).toFixed(3)} lb</span><span>${fmt(loose)} on cart</span></div>
       <div class="between smallText"><span>Box · ${a.length} × ${a.width} × ${a.height} mm${v?.open?' next':''}</span><strong>${fit}</strong></div>`
     });
     if(outside){
       const v=outsourceLot(c),size=v&&$('vendorSize'+v.id);
       const cap=v?lotCapacity(preview,v,size?{packSize:size.value}:v):0;
       const qty=(v?.filled||0)+Number(v?.pick>=.76);
       const status=v?.close>=sendAt?'To vendor':!covered('pack:outside')?'No packer':!onShift(s)?'Off shift':!v?'Waiting for cart':
         !cap?'No fit':v.close?'Sealing':v.pick?'Packing':!v.open&&!l.cartons&&!val('orderCartons')?'No cartons':qty?'Filling':'Ready';
       const detail=v?`<div class="between"><span>${lotName(v)}</span><strong>${qty} / ${fmt(cap)} packed</strong></div>
         <div class="meter"><div style="width:${cap?100*qty/cap:0}%"></div></div>
         <div class="between smallText"><span>${(qty*v.unitLb).toFixed(2)} / ${v.open?.net??preview.carton.net} lb net</span><span>${fmt(v.ready-qty)} on cart</span></div>`:'';
       $('outsideFill').innerHTML=`<div class="between"><strong>${status}</strong><span>${fmt(o.queue)} pcs at station</span></div>${detail}
         <div class="smallText">${fmt(s.vendor-o.queue)} pcs sent · ${fmt(o.boxes)} cartons dispatched</div>
         ${o.last?'<div class="smallText">Last box · '+lotName(o.last)+' · '+o.last.qty+' pcs · '+(o.last.qty*o.last.unitLb).toFixed(2)+' lb net</div>':''}`;
       vendorLines.forEach(m=>{
         const fit=perCarton(preview,{...m,packSize:$('vendorSize'+m.id).value}),q=o.lots.find(t=>t.id===m.id&&t.batch===m.batch);
         const count=(q?.filled||0)+Number(q?.pick>=.76);
         $('vendorLot'+m.id).innerHTML=title(work(s,m),fit?fmt(fit)+' pcs / next carton':'Check fit')+
           title('On cart / in box',fmt((q?.ready||0)-count)+' / '+fmt(count))
       });
       $('vendorLots').innerHTML=o.lots.filter(v=>!vendorLines.some(m=>m.id===v.id&&m.batch===v.batch)).map(v=>title(lotName(v),v.ready+' pending')).join('')
     }
     if(dirty&&outside)$('viewOutside').innerHTML=icon('Focus')+' Apply &amp; watch';
     const manual=lanes.length-robots+Number(outside);
     const count=flex?s.personnel.workers.filter(w=>w.tasks.some(k=>String(k).startsWith('pack:'))).length:$('packer').checked?Math.min(manual,$('sharedPacker').checked?1:manual):0;
     $('staffPlan').textContent=robots+' robotic · '+manual+' manual · '+count+(count===1?' packer':' packers');
   };
   const cards=lanes.map((m,i)=>`<section class="binCard packCard">
     <div class="between"><strong>${m?tag(m)+' · '+drawing(m).name:'Previous orders'}</strong><div class="row">${m?`<button id="tryPack${i}" class="subtle" type="button">Preview</button>`:''}${btn(i?'viewBench'+i:'viewBench','Watch live')}</div></div>
     <div id="fill${i}"></div>
     <div hidden id="demoPack${i}"><canvas width="800" height="520" aria-label="Preview the last picks and carton closure"></canvas><div class="smallText">Sample cycle · no stock used</div></div>
     ${m?pair('<div>'+opt('packMode'+i,'Station '+String(i+1).padStart(2,'0'),[['follow',m.auto?'Match · Robot':'Match · Seated'],['person','Seated packer'],['robot','Packing robot']],m.packMode)+'</div><div>'+opt('packSize'+i,'Carton',sizes,m.packSize)+'</div>'):''}
   </section>`).join('');
   const apply=()=>{
     const n=structuredClone(p);
     Object.assign(n.shop.line,{packer:$('packer').checked,sharedPacker:$('sharedPacker').checked,packSec:val('packSec'),packWage:val('packWage'),cartons:l.cartons+val('orderCartons')});
     n.shop.shipping.carton=settings();
     for(const m of n.bays)if(m.outside)m.packSize=$('vendorSize'+m.id).value;
     lanes.forEach((m,i)=>{
       if(m){const {packMode,packSize}=mode(m,i);Object.assign(n.bays.find(k=>k.id===m.id),{packMode,packSize})}
     });
     if($('packEarly')?.checked)for(const v of [...n.shop.shipping.lots,...n.shop.shipping.outsource.lots])v.seal=v.ready;
     if(!change(n,ctx.id))return false;toast('Packing updated')
   };
   pop('Packing & shipping',`<div class="summary dockSummary">
    ${title('Empty cartons',fmt(l.cartons))+title('Open or in transit',[...c.lots,...o.lots].filter(v=>v.open).length)}
    ${title('Released for customers',fmt(ready))+title('In QC or assembly',fmt(l.queue-ready))}
    ${title('Staged or loading',fmt(staged(c))+' pcs · '+stagedBoxes(c)+' cartons')+title('Customer pieces shipped',fmt(c.sent))}
   </div>
   <div class="between"><h3>Line stations</h3><span id="staffPlan" class="smallText"></span></div>
   <div id="cartonPreview">${outsourceCard+cards||'<p>Add a machine to open a packing station.</p>'}</div>
   <p>Each carton holds one work order and lot. The outside bench sends sealed boxes through the purple door. Customer cartons go to staging after final QC and any assembly. Watch live applies changes and opens the station.</p>
   ${ready||o.queue?check('packEarly','Seal partial cartons for released pieces now',false):''}
   <details><summary>Carton size & limits</summary>
     <p>Shop size is editable. Compact and large cartons use fixed dimensions. All sizes draw from the same empty stock. The fit allows 6 mm of spacing per piece and checks all six orientations.</p>
     <div class="loadFields">${ints('caseL','Length · mm',box.length,540,1)+ints('caseW','Width · mm',box.width,370,1)+ints('caseH','Height · mm',box.height,430,1)+numField('caseLb','Net limit · lb',box.net,100000,.001,.001)+ints('caseMax','Max pieces',box.pieces,100000,1)}</div>
     <p>Weight and count limits apply to every size. Changes take effect with the next box.</p>
   </details>
   <h3>Staff & supplies</h3>
   ${pair(ints('orderCartons','Receive cartons',0,1e6)+ints('packSec','Single-piece box · s',l.packSec,3600,1))}
   ${flex?'<p>Assign customer packing by cell and outside packing in Personnel. A manual bench waits until a packer arrives.</p>':''}
   <div ${flex?'hidden':''}>${check('packer','Staff manual packing stations',l.packer)}
   ${check('sharedPacker','Share one packer across manual benches',!!l.sharedPacker)}
   <p>A shared packer walks between customer and outside orders. Other manual benches wait until the packer arrives.</p>
   ${range('packWage','Hourly rate per packer',l.packWage)}</div>
   <p>Match follows machine automation. Each robot adds ${money(packRobotPrice)} and ${packRobotAmps} A of three-phase load. Robots can finish released work off shift. Each extra piece takes up to 2.8 seconds by robot or 4 seconds by hand.</p>`,'Apply packing',apply);
   if(outside)click('viewOutside',()=>{if(!$('form').reportValidity()||dirty&&apply()===false)return;zoom(()=>ctx.watchPacking(-1))});
   let dirty=false;
   render();
   // A station click opens its card first, retaining the same underlying
   // lane indices for previews, packing changes and the Watch live action.
   if(Number.isInteger(chosen)){
     const card=$(chosen<0?'outsideFill':'fill'+chosen)?.closest('.packCard');
     if(card){
       card.insertAdjacentHTML('afterbegin','<div class="kicker">Selected station</div>');
       $('cartonPreview').prepend(card)
     }
   }
   $('modal').addEventListener('close',()=>dispose?.(),{once:true});
   lanes.forEach((m,i)=>{
     if(m)click('tryPack'+i,()=>{
       if(!$('form').reportValidity())return;
       dispose?.();dispose=null;
       if(sample>=0)$('demoPack'+sample).hidden=true;
       sample=i===sample?-1:i;
       render();
       if(sample>=0)$('demoPack'+sample).closest('section').scrollIntoView({block:'center'})
     })
   });
   $('form').addEventListener('input',()=>{dirty=true;render()});
   lanes.forEach((m,i)=>click(i?'viewBench'+i:'viewBench',()=>{
     if(!$('form').reportValidity())return;
     if(dirty){
       if(apply()===false)return
     }
     zoom(()=>ctx.watchPacking(i))
   }));
   $('packWage').oninput=()=>$('packWageOut').textContent=money(val('packWage'))+'/hr';
   return
 }
 const names={buy:'Pre-cut blanks',saw:'124 × 40 mm flat bar · CNC saw',machined:'Pre-machined blanks'};
 const spec=m=>roundStock(m)?drawing(m).stock+' × 12 ft':m.jet?drawing(m).stock:drawing(m).size+' · '+names[m.stock.method];
 const sawWait=canCover(s,'saw')?l.sawId?'Waiting for shared operator':'Operator on call':'Operator needed';
 const label=m=>tag(m)+'  ·  '+work(s,m)+'  ·  '+metals[m.material].short;
 const link=(id,text)=>`<button class="lightBtn" type="button" id="${id}">${text} ${icon('ChevronRight')}</button>`;
 const stage=m=>logistics(ctx,'stock',widgets,m.id);
 const intake=id=>logistics(ctx,'intake',widgets,id);
 const row=m=>`<div class="order"><div class="kicker">${label(m)}</div><h3>${getJob(m)[0]}</h3><div class="smallText">${spec(m)} · ${fmt(m.target)} pieces ordered</div></div>`;
 const m=p.bays.find(q=>q.id===chosen)||p.bays.find(q=>q.done<q.target&&!q.stock.local&&!q.stock.staged)||p.bays[0];
 if(chosen!=null&&type==='stock'&&m){
   const a=m.stock,bar=roundStock(m),units=bar?'bars':'blanks',free=freeStock(p,m),max=limit(p,m,false),dest=bar?'Waist rack':'Receiving dock';
   const inFlight=(a.pull?.qty||0)+(l.haul?.id===m.id&&!['inbound','putaway','feed'].includes(l.haul.source)&&!l.haul.placed?l.haul.qty:0);
   const room=Math.max(0,Math.ceil((m.target-m.done-a.local)/(bar?perBar(m):1))-a.staged-a.want-inFlight);
   const ready=stockFits(m)&&free>0&&max>0&&room>0;
   const qty=Math.min(free,room),maxLoad=bar?max:Math.min(batch,max);
   const picked=bar?0:inCycle(m);
   pop('Stage material · '+tag(m),row(m)+`
    <div id="stageSupply" class="supplyCue"></div>
    <div class="summary">${title(a.method==='saw'?'Free at saw':'Rack available',fmt(free)+' '+units)+title('Queued / in transit',fmt(a.want+inFlight))+title(dest,fmt(a.staged-Number(bar&&(handBar(m,p)||seatedBar(m))))+' '+units+(bar&&handBar(m,p)?barRobot(m)?' · 1 gripped':' · 1 in hand':''))}
    ${bar?title('Magazine',(Math.ceil(a.local/perBar(m))+Number(seatedBar(m)))+' / '+magazine(m)+' bars')+title('Ready to machine',fmt(a.local)+' pieces'):title(m.jet?'Plate cart':'Working tray',(a.local-picked)+' / '+batch+' blanks'+(picked?' · 1 in cycle':''))}</div>
    <div class="chipNote">${bar?(barRobot(m)?'The gantry loads one bar from the waist rack at a time. ':'A worker hand-loads the magazine from the waist rack. ')+'Each bar yields '+perBar(m)+' pieces.':m.auto?'The robot draws from staged pallets.':'An assigned operator loads staged blanks.'}</div>
    ${a.method==='saw'?sawReport(m):''}
    ${ready?ints('stageQty','Stage how many '+units+'?',Math.min(qty,bar?4:batch),qty,1)+`<div class="stockLine"><button type="button" class="subtle" id="whole">All remaining · ${fmt(qty)}</button><span id="trips" class="smallText"></span></div>`:''}
    ${check('replenish','Auto-request when stock falls to 25%',a.autoStage)}
    ${bar?`<div class="feederTools">${btn('seeFeeder','View bar feeder')}<button type="button" class="lightBtn" id="airKnifeDemo" aria-haspopup="dialog">${icon('Wind')}Air knife demo</button></div>
    <p>Up to ${maxLoad} bars per trip. Additional bundles wait in Receiving until the waist rack is empty. ${barRobot(m)?'The gantry loads the magazine.':'A worker loads the magazine by hand.'}</p>`:btn('seeMillDock',m.jet?'View plate dock':'View mill dock')+`<p>Up to ${maxLoad} blanks per trip. The next load waits for an empty receiving dock. The pallet advances when the tray clears.</p>`}
    ${link('toReceiving','Open Receiving')}`,ready?'Request staging':'Save preferences',()=>{
     const n=structuredClone(p),v=n.bays.find(q=>q.id===m.id);
     v.stock.autoStage=$('replenish').checked;
     if(ready)requestStock(n,v,val('stageQty'));
     if(!change(n,ctx.id))return false;
     if(ready)toast(a.staged?(bar?'Queued · waiting for the waist rack':'Queued · waiting for the receiving dock'):
         driveOK(s)?'Staging request sent to the forklift':!onShift(s)?'Queued · driver off shift':coversPost(s,'driver')?'Queued · waiting for assigned driver':'Queued · driver needed')
   });
   showSupply($('stageSupply'),ctx,m,'stock');
   if(ready){
     const sync=()=>$('trips').textContent='  '+Math.ceil(val('stageQty')/maxLoad)+(Math.ceil(val('stageQty')/maxLoad)===1?' forklift trip':' forklift trips');
     click('whole',()=>{$('stageQty').value=qty;sync()});$('stageQty').oninput=sync;sync()
   }
   click(bar?'seeFeeder':'seeMillDock',()=>zoom(()=>ctx.blanks(m.id,'mill')));
   if(bar)click('airKnifeDemo',()=>ctx.panel('airDemo',m.id));
   click('toReceiving',()=>intake(m.id));
   return
 }
 function sawReport(v){
   const a=v.stock,{order}=sawDemand(p,v);
   return `<div class="summary">${title('12 ft lengths on rack',fmt(a.square))+title(l.sawId===v.id?'Uncut on saw':'Reserved remnant',fmt(a.remnant)+' blanks left')+title('More lengths to order',fmt(order))+title('Estimated time per blank',sawCycle({...l,sawLoad:false},v)+' s')}</div>`
 }
 function sawPanel(){
   const running=p.bays.find(m=>m.id===l.sawId),requested=$('formChoice')?.value;
   pop('Shared CNC bandsaw',`${check('hasSaw','Install a shared CNC bandsaw',l.saw)}
    <div ${s.personnel?'hidden':''}>${check('attendant','Assign one saw operator per shift',l.attendant)}</div>
    ${s.personnel&&l.saw?'<button type="button" class="lightBtn" id="sawStaff">'+icon('User')+' Assign saw operator '+icon('ChevronRight')+'</button>':''}
    <div class="summary">${title('Saw',!l.saw?'Off floor':!onShift(s)?'Off shift':!staffed(s,'attendant')?sawWait:running?tag(running)+' · '+metals[running.material].short:'Ready')+title('Blanks produced',fmt(l.cutCount))+title('Yield per 12 ft length',(running?lengthYield(running):sawYield)+' blanks')+(!running?'':title('Current length',lengthYield(running)-running.stock.remnant+' cut · '+running.stock.remnant+' left')+title('Current blank',Math.ceil(sawCycle(l,running)-l.cutTime)+' s left'))}</div>
    ${sawBay(p)>=0?btn('viewSaw','View CNC bandsaw')+`<h3>Staging by work order</h3>
    ${p.bays.filter(v=>sawing(p,v)).map(v=>{
      const f=blankFlow(p,v);
      return `<section class="binCard"><div class="between"><strong>${tag(v)} · ${work(s,v)}</strong><b>${metals[v.material].short}</b></div>
        <div class="smallText">${drawing(v).size} · ${f.ready} / ${sawCapacity} at saw${f.ready>=sawCapacity?' · Full':''}</div>
        <div class="row receivingLinks">${btn('stack'+v.id,'Pallets')+btn('dock'+v.id,'Mill dock')+link('move'+v.id,'Stage')}</div></section>`
    }).join('')}
    <p>Each lot has its own stack. The bottom shelf holds the next pickup. Full stacks wait until the forklift collects a load.</p>`:''}
    ${pair(numField('sawCost','Saw price ($)',l.sawCost,1e8)+numField('sawAmps','Three-phase A',l.sawAmps,5000)+ints('cutSec','Min. cycle (s)',l.cutSec,3600,1)+numField('sawWage','Operator $/hr',l.sawWage,150))}
    <div id="sawTimes" class="summary"></div>
    <p id="sawMsg">Allow ${setupSeconds} seconds to move each new 12 ft length from the rear rack onto the rollers and up to the vise. Each 124 × 40 mm cut includes 18 seconds for indexing, clamping and handling. Estimated cycle time varies by alloy and cannot fall below the programmed minimum. One completed blank at a time becomes available for staging.</p>`,'Save & return',()=>{
      const n=structuredClone(p),u=n.shop.line,saw=$('hasSaw').checked;
      if(!saw&&p.bays.some(v=>sawing(p,v)&&(v.stock.ordered||v.stock.square||v.stock.remnant||v.stock.cut||l.sawId===v.id||l.haul?.id===v.id))){
        $('sawMsg').textContent='Finish pending saw work and stage cut stock. Close any lot with a reserved remnant before removing the saw.';return false
      }
      Object.assign(u,{saw,attendant:$('attendant').checked,sawCost:val('sawCost'),sawAmps:val('sawAmps'),cutSec:val('cutSec'),sawWage:val('sawWage')});
      // Preserve the form selected before opening the installation dialog.
      if(m&&requested&&!m.stock.received&&!m.stock.ordered){
        n.bays.find(v=>v.id===m.id).stock.method=!saw&&requested==='saw'?'buy':requested
      }
      if(running){
        const load=l.sawLoad?setupSeconds:0;
        if(l.cutTime>=load)u.cutTime=load+(l.cutTime-load)/(sawCycle(l,running)-load)*(sawCycle(u,running)-load)
      }
      if(!change(n,ctx.id))return false;intake(m?.id);return false
   });
   if($('sawStaff'))click('sawStaff',()=>ctx.panel('personnel','saw'));
   if(s.personnel)$('sawWage').parentElement.hidden=true;
   const update=()=>$('sawTimes').innerHTML=metals.map(({short},material)=>{
     const seconds=sawCycle({cutSec:val('cutSec')},{kind:'mill',job:0,material});
     return title(short,seconds+' s / blank · '+fmt(Math.floor(3600/seconds))+' / h')
   }).join('');
   $('cutSec').oninput=update;update();
   if($('viewSaw'))click('viewSaw',()=>zoom(()=>ctx.blanks(running?.id??p.bays[sawBay(p)].id,'infeed')));
   for(const v of p.bays.filter(v=>sawing(p,v))){
     click('stack'+v.id,()=>zoom(()=>ctx.blanks(v.id,'rack')));
     click('dock'+v.id,()=>zoom(()=>ctx.blanks(v.id,'mill')));
     click('move'+v.id,()=>stage(v))
   }
 }
 if(type==='saw')return sawPanel();
 const archive=s.archive.length?`<details><summary>Closed lots · ${s.archive.length}</summary>${s.archive.map(q=>title(work(s,q)+' · '+metals[q.material].short,fmt(q.received-q.used)+' part equivalents')).join('')}<p>Surplus stays segregated from active work orders.</p></details>`:'';
 const crib=cribLoad(p);
 const matching=m&&stored(p).some(r=>availableReturn(p,m,r));
 const bay=`<div class="row receivingLinks">${link('receivingCrib','Tool crib · '+crib.used+' / '+crib.capacity+' bins')}${btn('seeReceiving','View bay')}</div>
 <button type="button" id="reserveBlanks" class="reserveLink">${icon('Warehouse')}<span>Blank reserve <small>${matching?'Matching blanks in stock':stored(p).reduce((n,r)=>n+r.qty,0)+' stored · '+stored(p).length+' / '+warehouseSlots(p)+' positions'}</small></span>${icon('ChevronRight')}</button>`;
 function receivingLinks(){
   click('reserveBlanks',()=>ctx.panel('warehouse',m?.id));
   click('receivingCrib',()=>ctx.panel('crib',m?.id));
   click('seeReceiving',()=>zoom(ctx.receiving))
 }
 const sawLink=link('sawSetup','CNC bandsaw · '+(!l.saw?'Install':!onShift(s)?'Off shift':!staffed(s,'attendant')?sawWait:l.sawId?'Cutting':'Ready'));
 if(!m){
   pop('Receiving',`${bay}<p>Add a machine and select a work order before ordering material.</p>${sawLink}${archive}`,'Done');
   receivingLinks();click('sawSetup',sawPanel);return
 }
 const a=m.stock,bar=roundStock(m),locked=!!(a.received||a.ordered),selected=p.bays.indexOf(m);
 pop('Receiving',`
  ${bay}
  <h3>Material order</h3>
  ${tightBarRoute(p,m)?'<p class="chipNote">The 12 ft bar path passes too close to the saw area in this layout. Try a wider floor or place the lathe bays before the saw. The animation may overlap the saw.</p>':''}
  ${opt('poJob','Work order · reserved shelf',p.bays.map((v,i)=>[v.id,'R'+(i+1)+'  /  '+label(v)+' · '+materialStatus(p,v).title]),m.id)}
  <div id="receivingSupply" class="supplyCue"></div>
  <div class="summary">${title(getJob(m)[0],fmt(m.target)+' pcs')+title('Required stock',drawing(m).stock)+title(a.method==='saw'?'Saw outfeed':'On shelf R'+(selected+1),bar?a.round+' bars':(a.method==='saw'?a.cut:a.bought)+' blanks')+title('Vendor balance',fmt(a.ordered)+' '+stockLabel(m))}</div>
  ${bar?numField('diameter','12 ft round bar · diameter (in)',a.diameter,m.kind==='swiss'?1:4,.125,.001):opt('formChoice','Stock form',m.kind==='jet'?[['buy','Precut plate blanks']]:Object.entries(names),a.method)}
  <div id="sawReport"></div>
  <div class="smallText" id="lockInfo">${locked?'This order’s grade and stock form are locked. Start a fresh lot to change them.':'The first purchase locks stock to this work order.'}</div>
  ${a.ordered?'':ints('poQty','Quantity',1,1e7,1)}
  <div class="chipNote" id="poInfo"></div>
  <div class="supplyActions">${!a.ordered?link('remaining','Match lot'):link('followVendor','Follow forklift')}${btn('seeRack','View shelf')}${link('toStage','Stage at '+tag(m))}</div>
  ${sawLink}${archive}`,a.ordered?'Done':'Order from vendor',()=>{
    if(a.ordered)return;
    const n=structuredClone(p),v=n.bays[selected];
    try{orderMaterial(n,v,val('poQty'),bar?'buy':$('formChoice').value,bar?val('diameter'):a.diameter)}
    catch(e){$('poInfo').textContent=e.message;return false}
    if(!change(n,ctx.id))return false;toast('Vendor order sent · '+work(s,m)+' · shelf R'+(selected+1))
 });
 receivingLinks();
 showSupply($('receivingSupply'),ctx,m,'intake');
 $('poJob').onchange=()=>intake(val('poJob'));
 const field=$(bar?'diameter':'formChoice');field.disabled=locked;if(bar)field.readOnly=true;
 function sync(match=false){
    const q={...m,stock:{...a,method:bar?'buy':field.value,diameter:bar?+field.value:a.diameter}};
    const size=unitSize(q),saw=q.stock.method==='saw',needed=saw?sawDemand(p,q).order:Math.ceil((m.target-m.done-(a.received-a.used-(a.returned||0)))/size);
    const count=Math.max(1,needed);
    $('sawReport').innerHTML=saw?sawReport(q):'';
    if(match&&$('poQty'))$('poQty').value=count;
    const qty=a.ordered||val('poQty'),max=limit(p,q,true),needSaw=!bar&&q.stock.method==='saw'&&!l.saw;
    if($('poQty'))$('poQty').previousElementSibling.textContent='Order quantity · '+stockLabel(q);
    $('poInfo').textContent=!stockFits(m)?'Start a new lot at the machine before ordering the required bar.':needSaw?'Install the CNC bandsaw below to receive long stock.':!max?'Check vehicle limits. One unit exceeds capacity.':fmt(qty)+' '+(qty===1?stockLabel(q).slice(0,-1):stockLabel(q))+'  →  '+fmt(qty*size)+' pieces · '+(bar?magazine(q)+' bars per magazine · ':'')+Math.ceil(qty/max)+(Math.ceil(qty/max)===1?' flatbed trip. ':' flatbed trips. ')+(driveOK(s)?'One bundle per visit. Stock posts after put-away.':!onShift(s)?'Unloading starts next shift.':coversPost(s,'driver')?'Unloading waits for the assigned driver.':'Assign a forklift driver.');
    if(saw&&!needSaw&&!a.ordered&&max){
      if(!needed)$('poInfo').textContent+=' The lot is covered. This purchase adds surplus stock.';
      else if(qty<needed)$('poInfo').textContent+=' Order another '+fmt(needed-qty)+' length'+(needed-qty===1?'':'s')+' later to finish the lot.'
    }
    if(!a.ordered&&s.career?.mode!=='creative'&&s.career)$('poInfo').textContent+=' Order total '+money(materialPrice(q,qty))+(m.outside?' · Outside processing':' · Customer price '+money(salePrice(q))+' / piece');
    $('modalActions').querySelector('.primary').disabled=!a.ordered&&(!stockFits(m)||needSaw||!max)
 }
 field.oninput=()=>sync(!bar);
 if(!a.ordered){$('poQty').oninput=()=>sync();click('remaining',()=>sync(true))}
 else click('followVendor',()=>{$('modal').close();ctx.follow()});
 click('seeRack',()=>zoom(()=>bar?ctx.blanks(m.id,'rack'):ctx.view.stockView(selected)));
 click('toStage',()=>stage(m));click('sawSetup',sawPanel);sync(true)
}
