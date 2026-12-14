import {drawing,lengthYield,sawYield,stockFits} from './workpieces.mjs';
import {sawCycle,sawDemand} from './saw.mjs';
import {materialPrice,salePrice} from './career.mjs';
import {staged,stagedBoxes,sumLots,nextPack,packingCount,packingIssue,perCarton,lotCapacity,lotName} from './shipping.mjs';
import {roundStock,sawing,sawBay} from './drive.mjs';
import {batch,perBar,sourceOf,staffed,unitSize,freeStock,limit,requestStock,orderMaterial,magazine,stockLabel,driveOK} from './materials.mjs';
import {tag,fmt} from './shop.mjs';
import {metals,money,work,getJob} from './ops.mjs';
const $=id=>document.getElementById(id),val=k=>+$(k).value;
export function logistics(ctx,type,widgets,chosen){
 const {icon,change,pop,click,toast}=ctx,{pair,title,ints,opt,check,numField,range}=widgets;
 const p=ctx.plan,s=p.shop,l=s.line;
 const zoom=f=>{document.getElementById('modal').close();ctx.select(null);ctx.view.following=false;f()};
 const btn=(id,label)=>`<button id="${id}" type="button" class="lightBtn">${icon('Focus')} ${label}</button>`;
 if(type==='pack'){
   const benches=packingCount(p),lanes=p.bays.filter(m=>!m.outside),c=s.shipping,box=c.carton;
   const ready=sumLots(c,'ready');
   const status=!benches?'Inactive':!staffed(s,'packer')?'Operator needed':!l.cartons?'No cartons':
     nextPack(s)?'Packing':packingIssue(s)||(ready?'Filling lot totes':'Ready');
   const settings=()=>({length:val('caseL'),width:val('caseW'),height:val('caseH'),net:val('caseLb'),pieces:val('caseMax')});
   const render=()=>{
     const preview={carton:settings()};
     const rows=c.lots.filter(v=>v.ready||v.hold||v.check).slice(0,60);
     const idle=lanes.filter(m=>!rows.some(v=>v.id===m.id&&v.batch===m.batch));
     $('cartonPreview').innerHTML=[...rows,...idle].map(v=>{
       const m=v.kind?v:lanes.find(m=>m.id===v.id&&m.batch===v.batch);
       const qty=v.ready||0,cap=v.kind?perCarton(preview,v):lotCapacity(preview,v);
       const label=m?tag(m)+' · '+drawing(m).code:lotName(v);
       const state=!cap?'Check size or weight':qty>=cap?Math.floor(qty/cap)+' full':
         qty&&(v.closed&&!v.check&&!v.hold||v.seal)?'Short pack':fmt(qty)+' / '+fmt(cap)+' ready';
       return `<div class="binCard">
        <div class="between"><strong>${label}</strong><strong>${cap?fmt(cap)+' pcs / carton':'No fit'}</strong></div>
        <div class="meter"><div style="width:${cap?Math.min(100,100*qty/cap):0}%"></div></div>
        <div class="between smallText"><span>Lot ${v.batch} · ${m?drawing(m).name:'Prior job'}</span><span>${state}</span></div>
       </div>`
     }).join('')||'<p>Route a work order to customer shipping for a packing estimate.</p>'
   };
   pop('Packing & shipping',`<div class="summary dockSummary">
    ${title('Empty cartons',fmt(l.cartons))+title('Packing benches',benches+' · '+status)}
    ${title('Released pieces',fmt(ready))+title('In QC or assembly',fmt(l.queue-ready))}
    ${title('Staged or loading',fmt(staged(c))+' pcs · '+stagedBoxes(c)+' cartons')+title('Customer pieces shipped',fmt(c.sent))}
   </div>
   ${benches?btn('viewBench','View packing bench'):''}
   <h3>Carton fill by lot</h3>
   <div id="cartonPreview"></div>
   <p>Released pieces collect in separate lot totes until a carton fills. The last carton closes when the lot clears QC and assembly.</p>
   ${ready?check('packEarly','Seal partial cartons for released pieces now',false):''}
   <details><summary>Carton size & limits</summary>
     <p>Usable space inside the carton after padding, with 6 mm separation per piece. The lowest of fit, net weight and quantity sets the batch size.</p>
     <div class="loadFields">${ints('caseL','Length · mm',box.length,540,1)+ints('caseW','Width · mm',box.width,370,1)+ints('caseH','Height · mm',box.height,430,1)+numField('caseLb','Net limit · lb',box.net,100000,.001,.001)+ints('caseMax','Max pieces',box.pieces,100000,1)}</div>
     <p>Changes apply to loose pieces. Sealed cartons keep their contents.</p>
   </details>
   <h3>Staff & supplies</h3>
   ${pair(ints('orderCartons','Receive cartons',0,1e6)+ints('packSec','Seconds per carton',l.packSec,3600,1))}
   ${check('packer','Assign one packer per bench on each shift',l.packer)}
   ${range('packWage','Hourly rate per packer',l.packWage)}
   <p>A bench serves up to four customer lanes. ${Math.ceil(lanes.length/4)>benches?'Widen the shop for more benches.':''} ${fmt(s.vendor)} pieces sent to outside processing bypassed packing.</p>`,'Apply packing',()=>{
     const n=structuredClone(p);
     Object.assign(n.shop.line,{packer:$('packer').checked,packSec:val('packSec'),packWage:val('packWage'),cartons:l.cartons+val('orderCartons')});
     n.shop.shipping.carton=settings();
     if($('packEarly')?.checked)for(const v of n.shop.shipping.lots)v.seal=v.ready;
     if(!change(n,ctx.id))return false;toast('Packing updated')
   });
   render();
   for(const id of ['caseL','caseW','caseH','caseLb','caseMax'])$(id).oninput=render;
   if(benches)click('viewBench',()=>zoom(()=>ctx.view.packView()));
   $('packWage').oninput=()=>$('packWageOut').textContent=money(val('packWage'))+'/hr';
   return
 }
 const names={buy:'Pre-cut blanks',saw:'124 × 40 mm flat bar · CNC saw',machined:'Pre-machined blanks'};
 const spec=m=>roundStock(m)?drawing(m).stock+' × 12 ft':drawing(m).size+' · '+names[m.stock.method];
 const label=m=>tag(m)+'  ·  '+work(s,m)+'  ·  '+metals[m.material].short;
 const link=(id,text)=>`<button class="lightBtn" type="button" id="${id}">${text} ${icon('ChevronRight')}</button>`;
 const stage=m=>logistics(ctx,'stock',widgets,m.id);
 const intake=id=>logistics(ctx,'intake',widgets,id);
 const row=m=>`<div class="order"><div class="kicker">${label(m)}</div><h3>${getJob(m)[0]}</h3><div class="smallText">${spec(m)} · ${fmt(m.target)} pieces ordered</div></div>`;
 const gate=m=>!stockFits(m)?'Incompatible stock · start a new lot in Work order':l.haul?.id===m.id&&!l.haul.placed?l.haul.source==='inbound'?'Unloading flatbed':'Delivering to machine':m.stock.ordered?'Vendor dispatched':l.sawId===m.id?(staffed(s,'attendant')?'Saw · '+Math.ceil(sawCycle(l,m)-l.cutTime)+' s left':'Saw paused'):m.stock.want?'Staging queued':freeStock(p,m)?'Ready to stage':sawing(p,m)&&(m.stock.square||m.stock.remnant)?(staffed(s,'attendant')?'In saw queue':'Saw needs staff'):'Awaiting material';
 const m=p.bays.find(q=>q.id===chosen)||p.bays[0];
 if(chosen!=null&&type==='stock'&&m){
   const a=m.stock,bar=roundStock(m),units=bar?'bars':'blanks',free=freeStock(p,m),max=limit(p,m,false),dest=bar?'Feeder crate':m.auto?'Robot pallet':'Operator cart';
   const inFlight=l.haul?.id===m.id&&l.haul.source!=='inbound'&&!l.haul.placed?l.haul.qty:0;
   const room=Math.max(0,Math.ceil((m.target-m.done-a.local)/(bar?perBar(m):1))-a.staged-a.want-inFlight);
   const ready=stockFits(m)&&free>0&&max>0&&room>0;
   const qty=Math.min(free,room);
   pop('Stage material · '+tag(m),row(m)+`
    <div class="summary">${title(a.method==='saw'?'Saw outfeed':'Rack available',fmt(free)+' '+units)+title('Queued / in transit',fmt(a.want+inFlight))+title(dest,fmt(a.staged)+' '+units)}
    ${bar?title('Magazine',Math.ceil(a.local/perBar(m))+' / '+magazine(m)+' bars')+title('Ready to machine',fmt(a.local)+' pieces'):title('Loaded',a.local+' / '+batch+' blanks')}</div>
    <div class="chipNote">${gate(m)} · ${bar?'A shift worker tops up the magazine from the crate. Each bar yields '+perBar(m)+' pieces.':m.auto?'The robot draws from staged pallets.':'An assigned operator loads staged blanks.'}</div>
    ${a.method==='saw'?sawReport(m):''}
    ${ready?ints('stageQty','Stage how many '+units+'?',Math.min(qty,bar?4:batch),qty,1)+`<div class="stockLine"><button type="button" class="subtle" id="whole">All remaining · ${fmt(qty)}</button><span id="trips" class="smallText"></span></div>`:`<p>${!stockFits(m)?'Start a new lot at the machine before staging.':!room?'The remaining job is covered.':!max?'Check your forklift load limit.':a.ordered?'Wait for put-away. Vendor stock cannot be staged in transit.':a.square||a.remnant?'Wait for the next blank. Check the bandsaw and operator in Receiving.':'No free stock for this lot. Order more at Receiving.'}</p>`}
    ${check('replenish','Auto-request when stock falls to 25%',a.autoStage)}
    ${link('toReceiving','Open Receiving')}`,ready?'Request staging':'Save preferences',()=>{
     const n=structuredClone(p),v=n.bays.find(q=>q.id===m.id);
     v.stock.autoStage=$('replenish').checked;
     if(ready)requestStock(n,v,val('stageQty'));
     change(n,m.id);
     if(ready){ctx.follow(m.id,false);toast(driveOK(s)?'Staging request sent to the forklift':'Queued · driver needed')}
   });
   if(ready){
     const sync=()=>$('trips').textContent='  '+Math.ceil(val('stageQty')/max)+(Math.ceil(val('stageQty')/max)===1?' forklift trip':' forklift trips');
     click('whole',()=>{$('stageQty').value=qty;sync()});$('stageQty').oninput=sync;sync()
   }
   click('toReceiving',()=>intake(m.id));
   return
 }
 function sawReport(v){
   const a=v.stock,{order}=sawDemand(p,v);
   return `<div class="summary">${title('12 ft lengths on rack',fmt(a.square))+title(l.sawId===v.id?'Uncut on saw':'Reserved remnant',fmt(a.remnant)+' blanks left')+title('More lengths to order',fmt(order))+title('Estimated time per blank',sawCycle(l,v)+' s')}</div>`
 }
 function sawPanel(){
   const running=p.bays.find(m=>m.id===l.sawId),requested=$('formChoice')?.value;
   pop('Shared CNC bandsaw',`${check('hasSaw','Install a shared CNC bandsaw',l.saw)}
    ${check('attendant','Assign one saw operator per shift',l.attendant)}
    <div class="summary">${title('Saw',!l.saw?'Off floor':!staffed(s,'attendant')?'Operator needed':running?tag(running)+' · '+metals[running.material].short:'Ready')+title('Blanks produced',fmt(l.cutCount))+title('Yield per 12 ft length',(running?lengthYield(running):sawYield)+' blanks')+(!running?'':title('Current length',lengthYield(running)-running.stock.remnant+' cut · '+running.stock.remnant+' left')+title('Current blank',Math.ceil(sawCycle(l,running)-l.cutTime)+' s left'))}</div>
    ${sawBay(p)>=0?btn('viewSaw','View CNC bandsaw'):''}
    ${pair(numField('sawCost','Saw price ($)',l.sawCost,1e8)+numField('sawAmps','Three-phase A',l.sawAmps,5000)+ints('cutSec','Min. cycle (s)',l.cutSec,3600,1)+numField('sawWage','Operator $/hr',l.sawWage,150))}
    <div id="sawTimes" class="summary"></div>
    <p id="sawMsg">Each 124 × 40 mm cut includes 18 seconds for indexing, clamping and handling. Estimated cycle time varies by alloy and cannot fall below the programmed minimum. One completed blank at a time becomes available for staging.</p>`,'Save & return',()=>{
      const n=structuredClone(p),u=n.shop.line,saw=$('hasSaw').checked;
      if(!saw&&p.bays.some(v=>sawing(p,v)&&(v.stock.ordered||v.stock.square||v.stock.remnant||v.stock.cut||l.sawId===v.id||l.haul?.id===v.id))){
        $('sawMsg').textContent='Finish pending saw work and stage cut stock. Close any lot with a reserved remnant before removing the saw.';return false
      }
      Object.assign(u,{saw,attendant:$('attendant').checked,sawCost:val('sawCost'),sawAmps:val('sawAmps'),cutSec:val('cutSec'),sawWage:val('sawWage')});
      // Preserve the form selected before opening the installation dialog.
      if(m&&requested&&!m.stock.received&&!m.stock.ordered){
        n.bays.find(v=>v.id===m.id).stock.method=!saw&&requested==='saw'?'buy':requested
      }
      if(running)u.cutTime=l.cutTime/sawCycle(l,running)*sawCycle(u,running);
      if(!change(n,ctx.id))return false;intake(m?.id);return false
   });
   const update=()=>$('sawTimes').innerHTML=metals.map(({short},material)=>{
     const seconds=sawCycle({cutSec:val('cutSec')},{kind:'mill',job:0,material});
     return title(short,seconds+' s / blank · '+fmt(Math.floor(3600/seconds))+' / h')
   }).join('');
   $('cutSec').oninput=update;update();
   if($('viewSaw'))click('viewSaw',()=>zoom(()=>ctx.view.stockView()))
 }
 const archive=s.archive.length?`<details><summary>Closed lots · ${s.archive.length}</summary>${s.archive.map(q=>title(work(s,q)+' · '+metals[q.material].short,fmt(q.received-q.used)+' part equivalents')).join('')}<p>Surplus stays segregated from active work orders.</p></details>`:'';
 const sawLink=link('sawSetup','CNC bandsaw · '+(!l.saw?'Install':!staffed(s,'attendant')?'Operator needed':l.sawId?'Cutting':'Ready'));
 if(!m){
   pop('Receiving',`<p>Add a machine and select a work order before ordering material.</p>${sawLink}${archive}`,'Done');
   click('sawSetup',sawPanel);return
 }
 const a=m.stock,bar=roundStock(m),locked=!!(a.received||a.ordered),selected=p.bays.indexOf(m);
 pop('Receiving · vendor order',`
  ${opt('poJob','Work order · reserved shelf',p.bays.map((v,i)=>[v.id,'R'+(i+1)+'  /  '+label(v)]),m.id)}
  <div class="summary">${title(getJob(m)[0],fmt(m.target)+' pcs')+title('Required stock',drawing(m).stock)+title(a.method==='saw'?'Saw outfeed':'On shelf R'+(selected+1),bar?a.round+' bars':(a.method==='saw'?a.cut:a.bought)+' blanks')+title('Vendor balance',fmt(a.ordered)+' '+stockLabel(m))+title('Status',gate(m))}</div>
  ${bar?numField('diameter','12 ft round bar · diameter (in)',a.diameter,m.kind==='swiss'?1:4,.125,.001):opt('formChoice','Stock form',Object.entries(names),a.method)}
  <div id="sawReport"></div>
  <div class="smallText" id="lockInfo">${locked?'This order’s grade and stock form are locked. Start a fresh lot to change them.':'The first purchase locks stock to this work order.'}</div>
  ${a.ordered?'':ints('poQty','Quantity',1,1e7,1)}
  <div class="chipNote" id="poInfo"></div>
  <div class="supplyActions">${!a.ordered?link('remaining','Match lot'):link('followVendor','Follow forklift')}${btn('seeRack','View shelf')}${link('toStage','Stage at '+tag(m))}</div>
  ${!bar?sawLink:''}${archive}`,a.ordered?'Done':'Order from vendor',()=>{
    if(a.ordered)return;
    const n=structuredClone(p),v=n.bays[selected];
    try{orderMaterial(n,v,val('poQty'),bar?'buy':$('formChoice').value,bar?val('diameter'):a.diameter)}
    catch(e){$('poInfo').textContent=e.message;return false}
    if(!change(n,ctx.id))return false;ctx.follow(m.id,true);toast('Vendor order sent · '+work(s,m)+' · shelf R'+(selected+1))
 });
 $('poJob').onchange=()=>intake(val('poJob'));
 const field=$(bar?'diameter':'formChoice');field.disabled=locked;if(bar)field.readOnly=true;
 function sync(match=false){
    const q={...m,stock:{...a,method:bar?'buy':field.value,diameter:bar?+field.value:a.diameter}};
    const size=unitSize(q),saw=q.stock.method==='saw',needed=saw?sawDemand(p,q).order:Math.ceil((m.target-m.done-(a.received-a.used))/size);
    const count=Math.max(1,needed);
    $('sawReport').innerHTML=saw?sawReport(q):'';
    if(match&&$('poQty'))$('poQty').value=count;
    const qty=a.ordered||val('poQty'),max=limit(p,q,true),needSaw=!bar&&q.stock.method==='saw'&&!l.saw;
    if($('poQty'))$('poQty').previousElementSibling.textContent='Order quantity · '+stockLabel(q);
    $('poInfo').textContent=!stockFits(m)?'Start a new lot at the machine before ordering the required bar.':needSaw?'Install the CNC bandsaw below to receive long stock.':!max?'Check vehicle limits. One unit exceeds capacity.':fmt(qty)+' '+(qty===1?stockLabel(q).slice(0,-1):stockLabel(q))+'  →  '+fmt(qty*size)+' pieces · '+(bar?magazine(q)+' bars per magazine · ':'')+Math.ceil(qty/max)+(Math.ceil(qty/max)===1?' flatbed trip. ':' flatbed trips. ')+(driveOK(s)?'One bundle per visit. Stock posts after put-away.':'Assign a forklift driver.');
    if(saw&&!needSaw&&!a.ordered&&max){
      if(!needed)$('poInfo').textContent+=' The lot is covered. This purchase adds surplus stock.';
      else if(qty<needed)$('poInfo').textContent+=' Order another '+fmt(needed-qty)+' length'+(needed-qty===1?'':'s')+' later to finish the lot.'
    }
    if(!a.ordered&&s.career?.mode!=='creative'&&s.career)$('poInfo').textContent+=' Order total '+money(materialPrice(q,qty))+(m.outside?' · Outside processing':' · Customer price '+money(salePrice(q))+' / piece');
    $('modalActions').querySelector('.primary').disabled=!a.ordered&&(!stockFits(m)||needSaw||!max)
 }
 field.oninput=()=>sync(!bar);
 if(!a.ordered){$('poQty').oninput=()=>sync();click('remaining',()=>sync(true))}
 else click('followVendor',()=>{$('modal').close();ctx.follow(m.id,true)});
 click('seeRack',()=>zoom(()=>ctx.view.stockView(selected)));
 click('toStage',()=>stage(m));if(!bar)click('sawSetup',sawPanel);sync(true)
}
