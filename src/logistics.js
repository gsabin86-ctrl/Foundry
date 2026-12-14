import {drawing,lengthYield,sawYield,stockFits} from './workpieces.mjs';
import {materialPrice,salePrice} from './career.mjs';
import {staged,sumLots,nextPack,packingCount} from './shipping.mjs';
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
   const benches=packingCount(p),lanes=p.bays.filter(m=>!m.outside).length;
   const limit=Math.ceil(lanes/4)>benches;
   pop('Packing & shipping',`<p>One bench handles up to four customer lanes. Additional benches share the outbound conveyor. ${limit?'Widen the shop for more benches.':!benches?'Add a customer lane to open packing.':'Each finished part uses one carton.'}</p>
    <div class="summary">${title('Packing benches',benches)+title('Packers per shift',l.packer?benches:0)+title('Bench status',!benches?'Inactive':!staffed(s,'packer')?'Operator needed':!l.cartons?'No cartons':nextPack(s)?'Packing':sumLots(s.shipping,'ready')?'Staging full':'Ready')}
    ${title('Waiting for packing',fmt(sumLots(s.shipping,'ready')))+title('In final QC or assembly',fmt(l.queue-sumLots(s.shipping,'ready')))}${title('Empty cartons',fmt(l.cartons))}${title('Staged or loading',fmt(staged(s.shipping)))+title('Shipped to customers',fmt(s.shipping.sent))}
    ${title('Sent for outside processing',fmt(s.vendor))}</div>
    ${benches?btn('viewBench','View packing bench'):''}
    ${check('packer','Assign one packer per bench on each shift',l.packer)}
    ${pair(ints('packSec','Seconds / carton per bench',l.packSec,3600,1)+ints('orderCartons','Receive cartons',0,1e6))}
    ${range('packWage','Hourly rate per packer',l.packWage)}
    <p>Unpacked pieces wait when the bench is unstaffed or cartons run out. Receive cartons to refill the supply. Shift hours come from Staff & costs.</p>`,'Apply packing',()=>{
     const n=structuredClone(p);
     Object.assign(n.shop.line,{packer:$('packer').checked,packSec:val('packSec'),packWage:val('packWage'),cartons:l.cartons+val('orderCartons')});
     if(!change(n,ctx.id))return false;toast('Packing updated')
   });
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
 const gate=m=>!stockFits(m)?'Incompatible stock · start a new lot in Work order':l.haul?.id===m.id&&!l.haul.placed?l.haul.source==='inbound'?'Unloading flatbed':'Delivering to machine':m.stock.ordered?'Vendor dispatched':l.sawId===m.id?'Saw cutting':m.stock.want?'Staging queued':freeStock(p,m)?'Ready to stage':'Awaiting material';
 const m=p.bays.find(q=>q.id===chosen)||p.bays[0];
 if(chosen!=null&&type==='stock'&&m){
   const a=m.stock,bar=roundStock(m),units=bar?'bars':'blanks',free=freeStock(p,m),max=limit(p,m,false),dest=bar?'Feeder crate':m.auto?'Robot pallet':'Operator cart';
   const inFlight=l.haul?.id===m.id&&l.haul.source!=='inbound'&&!l.haul.placed?l.haul.qty:0;
   const room=Math.max(0,Math.ceil((m.target-m.done-a.local)/(bar?perBar(m):1))-a.staged-a.want-inFlight);
   const ready=stockFits(m)&&free>0&&max>0&&room>0;
   const qty=Math.min(free,room);
   pop('Stage material · '+tag(m),row(m)+`
    <div class="summary">${title('Rack available',fmt(free)+' '+units)+title('Queued / in transit',fmt(a.want+inFlight))+title(dest,fmt(a.staged)+' '+units)}
    ${bar?title('Magazine',Math.ceil(a.local/perBar(m))+' / '+magazine(m)+' bars')+title('Ready to machine',fmt(a.local)+' pieces'):title('Loaded',a.local+' / '+batch+' blanks')}</div>
    <div class="chipNote">${gate(m)} · ${bar?'A shift worker tops up the magazine from the crate. Each bar yields '+perBar(m)+' pieces.':m.auto?'The robot draws from staged pallets.':'An assigned operator loads staged blanks.'}</div>
    ${ready?ints('stageQty','Stage how many '+units+'?',Math.min(qty,bar?4:batch),qty,1)+`<div class="stockLine"><button type="button" class="subtle" id="whole">All remaining · ${fmt(qty)}</button><span id="trips" class="smallText"></span></div>`:`<p>${!stockFits(m)?'Start a new lot at the machine before staging.':!room?'The remaining job is covered.':!max?'Check your forklift load limit.':a.ordered?'Wait for put-away. Vendor stock cannot be staged in transit.':a.square||l.sawId===m.id?'Wait for a cut batch. Check the bandsaw and operator in Receiving.':'No free stock for this lot. Order more at Receiving.'}</p>`}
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
 function sawPanel(){
   const running=p.bays.find(m=>m.id===l.sawId);
   pop('Shared CNC bandsaw',`${check('hasSaw','Install a shared CNC bandsaw',l.saw)}
    ${check('attendant','Assign one saw operator per shift',l.attendant)}
    <div class="summary">${title('Saw',!l.saw?'Off floor':!staffed(s,'attendant')?'Operator needed':running?tag(running)+' · '+Math.floor(l.cutTime/l.cutSec)+' / '+lengthYield(running):'Ready')+title('Blanks produced',fmt(l.cutCount))+title('Yield per 12 ft length',(running?lengthYield(running):sawYield)+' blanks')}</div>
    ${sawBay(p)>=0?btn('viewSaw','View CNC bandsaw'):''}
    ${pair(numField('sawCost','Saw price ($)',l.sawCost,1e8)+numField('sawAmps','Three-phase A',l.sawAmps,5000)+ints('cutSec','Seconds / cut',l.cutSec,3600,1)+numField('sawWage','Operator $/hr',l.sawWage,150))}
    <p id="sawMsg">Install the saw before ordering flat bar. The operator cuts stock in batches for the assigned work order.</p>`,'Save & return',()=>{
      const n=structuredClone(p),u=n.shop.line,saw=$('hasSaw').checked;
      if(!saw&&p.bays.some(v=>sawing(p,v)&&(v.stock.ordered||v.stock.square||v.stock.cut||l.sawId===v.id||l.haul?.id===v.id))){
        $('sawMsg').textContent='Finish pending saw work and stage all cut stock first.';return false
      }
      Object.assign(u,{saw,attendant:$('attendant').checked,sawCost:val('sawCost'),sawAmps:val('sawAmps'),cutSec:val('cutSec'),sawWage:val('sawWage')});
      u.cutTime=l.cutTime/l.cutSec*u.cutSec;
      if(!change(n,ctx.id))return false;intake(m?.id);return false
   });
   if($('viewSaw'))click('viewSaw',()=>zoom(()=>ctx.view.stockView()))
 }
 const archive=s.archive.length?`<details><summary>Closed lots · ${s.archive.length}</summary>${s.archive.map(q=>title(work(s,q)+' · '+metals[q.material].short,fmt(q.received-q.used)+' part equivalents')).join('')}<p>Surplus stays segregated from active work orders.</p></details>`:'';
 const sawLink=link('sawSetup','CNC bandsaw · '+(l.saw?l.sawId?'Cutting':staffed(s,'attendant')?'Ready':'Operator needed':'Install'));
 if(!m){
   pop('Receiving',`<p>Add a machine and select a work order before ordering material.</p>${sawLink}${archive}`,'Done');
   click('sawSetup',sawPanel);return
 }
 const a=m.stock,bar=roundStock(m),locked=!!(a.received||a.ordered),selected=p.bays.indexOf(m);
 pop('Receiving · vendor order',`
  ${opt('poJob','Work order · reserved shelf',p.bays.map((v,i)=>[v.id,'R'+(i+1)+'  /  '+label(v)]),m.id)}
  <div class="summary">${title(getJob(m)[0],fmt(m.target)+' pcs')+title('Required stock',drawing(m).stock)+title('On shelf R'+(selected+1),bar?a.round+' bars':a.method==='saw'?a.square+' lengths · '+a.cut+' cut':a.bought+' blanks')+title('Vendor balance',fmt(a.ordered)+' '+stockLabel(m))+title('Status',gate(m))}</div>
  ${bar?numField('diameter','12 ft round bar · diameter (in)',a.diameter,m.kind==='swiss'?1:4,.125,.001):opt('formChoice','Stock form',Object.entries(names),a.method)}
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
    const size=unitSize(q),count=Math.max(1,Math.ceil((m.target-m.done-(a.received-a.used))/size));
    if(match&&$('poQty'))$('poQty').value=count;
    const qty=a.ordered||val('poQty'),max=limit(p,q,true),needSaw=!bar&&q.stock.method==='saw'&&!l.saw;
    if($('poQty'))$('poQty').previousElementSibling.textContent='Order quantity · '+stockLabel(q);
    $('poInfo').textContent=!stockFits(m)?'Start a new lot at the machine before ordering the required bar.':needSaw?'Install the CNC bandsaw below to receive long stock.':!max?'Check vehicle limits. One unit exceeds capacity.':fmt(qty)+' '+(qty===1?stockLabel(q).slice(0,-1):stockLabel(q))+'  →  '+fmt(qty*size)+' pieces · '+(bar?magazine(q)+' bars per magazine · ':'')+Math.ceil(qty/max)+(Math.ceil(qty/max)===1?' flatbed trip. ':' flatbed trips. ')+(driveOK(s)?'One bundle per visit. Stock posts after put-away.':'Assign a forklift driver.');
    if(!a.ordered&&s.career?.mode!=='creative'&&s.career)$('poInfo').textContent+=' Order total '+money(materialPrice(q,qty))+(m.outside?' · Outside processing':' · Customer price '+money(salePrice(q))+' / piece');
    $('modalActions').querySelector('.primary').disabled=!a.ordered&&(!stockFits(m)||needSaw||!max)
 }
 field.oninput=()=>sync(!bar);
 if(!a.ordered){$('poQty').oninput=()=>sync();click('remaining',()=>sync(true))}
 else click('followVendor',()=>{$('modal').close();ctx.follow(m.id,true)});
 click('seeRack',()=>zoom(()=>ctx.view.stockView(selected)));
 click('toStage',()=>stage(m));if(!bar)click('sawSetup',sawPanel);sync(true)
}
