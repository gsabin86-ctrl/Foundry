import {cartStatus,switchTransport} from './carts.mjs';
import {cartPrice,mainBeltPrice,branchPrice,transportCost} from './transport-cost.mjs';
import {bookChange,careerStatus} from './career.mjs';
import {money,work} from './ops.mjs';
import {tag,fmt} from './shop.mjs';
import {onShift,workerFor,coversPost} from './presence.mjs';

const $=id=>document.getElementById(id);
const escape=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const mode=p=>p.shop.transport==='cart'?'cart':'belt';
const task=m=>'cart:'+m.id;
const plural=(n,word)=>fmt(n)+' '+word+(n===1?'':'s');
function elapsed(seconds){
 const n=Math.round(seconds);
 return n<60?n+'s':n<3600?Math.floor(n/60)+'m '+n%60+'s':Math.floor(n/3600)+'h '+Math.floor(n%3600/60)+'m'
}
export function transportSummary(p){
 if(mode(p)==='belt')return 'Conveyors';
 const missing=p.bays.filter(m=>!coversPost(p.shop,task(m))).length;
 if(missing)return missing+' unassigned';
 const load=p.bays.reduce((n,m)=>n+cartStatus(p,m).waiting,0);
 return load?'Carts · '+fmt(load)+' waiting':'Shop carts'
}
export function cellTransfer(p,m){
 if(!coversPost(p.shop,task(m)))return 'Shop cart · Unassigned';
 const v=cartStatus(p,m);
 if(v.state==='Building batch')return 'Cart · '+fmt(v.qty)+' / '+fmt(v.target)+' loaded';
 return 'Cart · '+v.state+(v.qty?' · '+fmt(v.qty)+' pcs':v.waiting?' · '+fmt(v.waiting)+' waiting':'')
}
function handler(p,m){
 const key=task(m),s=p.shop,employee=workerFor(p,key);
 if(employee)return employee.name;
 const crew=s.personnel?.workers||[];
 const eligible=crew.filter(w=>w.tasks?.includes(key));
 if(!eligible.length)return 'Unassigned';
 const available=eligible.length===1?eligible[0].name:plural(eligible.length,'worker');
 if(!onShift(s))return available+' · Off shift';
 const walking=eligible.find(w=>w.to===key);
 return walking?walking.name+' · Walking over':available+' · On call'
}

// Both thumbnails use the same view and scale so the clear aisle and
// the continuous bank of rollers are easy to distinguish.
function diagram(kind){
 return `<svg class="transportArt" aria-hidden="true" viewBox="0 0 80 48" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="2">
  ${kind==='cart'?`<path d="M20 13v25h41V13M20 13H9V8h11v5M20 13h41M20 25h41M25 38v4m31-4v4"/>
  <path d="M20 14h41v3H20zM20 25h41v3H20zM20 36h41v3H20z" fill="currentColor" opacity=".36" stroke="none"/>
  <path d="M26 13V5h8v8m3 0V5h8v8m3 0V5h8v8"/>
  <circle cx="25" cy="43" r="3" fill="currentColor"/><circle cx="56" cy="43" r="3" fill="currentColor"/>`:
  `<path d="M14 32v10m52-10v10M10 42h8m44 0h8M23 24V10h15v14M23 10l7-4h15l-7 4m0 14 7-4V6M31 10v5M51 14h17m-5-5 5 5-5 5"/>
   <rect x="4" y="24" width="72" height="9" rx="4.5" fill="currentColor" fill-opacity=".14"/>
   ${Array.from({length:8},(_,i)=>'<circle cx="'+(9+8.8*i)+'" cy="28.5" r="1.6"/>').join('')}`}
 </svg>`
}
function option(kind,current){
 const cart=kind==='cart';
 return `<button type="button" data-transport="${kind}" aria-pressed="${kind===current}">
  <span>${diagram(kind)}${kind===current?'<small>Installed</small>':''}</span>
  <strong>${cart?'Shop carts':'Conveyors'}</strong>
  <span class="methodText">${cart?'An employee pushes each load. Aisles stay open for shortcuts.':'Parts move automatically. Workers walk around the fixed lines.'}</span>
  <b>${cart?money(cartPrice)+' / cell':money(mainBeltPrice)+' + '+money(branchPrice)+' / cell'}</b>
 </button>`
}

function manifest(p,focus,installed,icon){
 const entries=p.bays.map(m=>({m,v:cartStatus(p,m)}));
 if(!entries.length)return '<p>Each machine you add gets a cart. Set batch sizes here once the first cell is in place.</p>';
 entries.sort((a,b)=>Number(b.m.id===focus)-Number(a.m.id===focus));
 const total=k=>entries.reduce((sum,{v})=>sum+v[k],0);
 const metric=(label,n)=>'<div><small>'+label+'</small><strong>'+n+'</strong></div>';
 const rows=entries.map(({m,v})=>{
   const swiss=m.kind==='swiss';
   const worker=handler(p,m),missing=!coversPost(p.shop,task(m));
   const destination=v.destination||(v.state==='At final QC'?'':m.outside?'Outside packing':'Final QC');
   const load=plural(v.qty,'part')+' on cart · '+fmt(v.waiting)+' waiting';
   const staff=`${icon('User')}<span>${installed&&missing?'Assign worker':escape(worker)}</span>`;
   return `<section class="cartRow" data-cart-status="${m.id}">
    <div class="cartProgress">
     <div><b>${tag(m)}</b><small>${work(p.shop,m)}</small></div>
     <strong>${escape(v.state)}${destination?' → '+escape(destination):''}</strong>
     <small>${load}</small>
     ${installed?`<button type="button" data-cart-crew="${m.id}" class="cartWorker${missing?' problem':''}" title="Edit assignment in Personnel">${staff}${icon('ChevronRight')}</button>`:
       `<span class="cartWorker${missing?' problem':''}">${staff}</span>`}
    </div>
    <div class="cartBatch">${swiss?`<small>Swiss load</small><b>1 tray</b><small>Up to ${m.tray?.size||1} pcs</small>`:
     `<label for="batch-${m.id}">Parts / trip</label>
     <input type="number" id="batch-${m.id}" data-cart-batch="${m.id}" min="1" max="${v.capacity}" step="1" value="${v.target}" required>
     <small>Max ${fmt(v.capacity)}</small>`}</div>
   </section>`
 }).join('');
 return `<div class="cartOverview">${metric('At pickup',fmt(total('waiting')))+metric('On carts',fmt(total('qty')))+metric('Deliveries',fmt(total('trips')))+metric('Crew time',elapsed(total('seconds')))}</div>
 <div id="cartManifest">${rows}</div>
 <p>Smaller batches leave sooner and take more trips. The last load leaves when the lot ends. ${installed?'Select a worker to save batches and edit coverage in Personnel.':'After switching, check each assignment in Personnel.'}</p>`
}

export function transportPanel(ctx,focus){
 const {plan:p,pop,change,toast,icon}=ctx,current=mode(p),career=careerStatus(p).mode!=='creative';
 const carts=structuredClone(p);
 if(current!=='cart')switchTransport(carts,'cart');
 const short=carts.bays.filter(m=>!coversPost(carts.shop,task(m))).length;
 let selected=current;
 const inputs=()=>[...$('cartPlan').querySelectorAll('[data-cart-batch]')];
 const edited=()=>inputs().filter(el=>el.value!==el.defaultValue);
 const apply=()=>{
   const changed=current!==selected;
   if(!changed&&(selected==='belt'||!edited().length))return true;
   const draft=structuredClone(p);
   if(changed)switchTransport(draft,selected);
   if(selected==='cart')for(const el of edited()){
     const m=draft.bays.find(m=>m.id===+el.dataset.cartBatch);
     m.cartBatch=+el.value
   }
   if(!change(draft,ctx.id))return false;
   toast(selected==='belt'?'Conveyors installed':short?'Shop carts · Check unassigned cells in Personnel':changed?'Shop carts installed':'Cart batches updated');
   return true
 };
 pop('Part transport',`<section id="transportPanel">
   <p>Choose how parts leave the last station in each cell for final QC and packing. Outside orders go straight to outside packing. In-cell transfers stay in place.</p>
   <div id="transportOptions" role="group" aria-label="Part transport system">${option('cart',current)+option('belt',current)}</div>
   <div id="transportQuote" class="summary" aria-live="polite"></div>
   <div id="cartPlan">
    <div class="between"><h3>Cart assignments</h3>${short?'<b class="problem">'+short+' unassigned</b>':''}</div>
    ${manifest(carts,focus,current==='cart',icon)}
   </div>
   <div id="beltPlan"><h3>Staffing with conveyors</h3><p>Conveyors replace cart trips. Staffed operations and final QC still need people. Shared workers may spend more time walking between stations. Compare walking and idle time in Personnel.</p></div>
 </section>`,'Done',apply);
 $('modal').scrollTop=0;
 const primary=$('modalActions').querySelector('.primary');
 const buttons=[...$('transportOptions').querySelectorAll('button')];
 function preview(){
   const cart=selected==='cart',changed=selected!==current;
   for(const btn of buttons)btn.setAttribute('aria-pressed',String(btn.dataset.transport===selected));
   $('cartPlan').hidden=!cart;$('beltPlan').hidden=cart;
   for(const el of inputs())el.disabled=!cart;
   primary.disabled=false;
   const count=p.bays.length,price=transportCost(p,selected);
   const line=(label,value)=>'<div class="between"><span>'+label+'</span><strong>'+value+'</strong></div>';
   let summary=line((cart?'Carts for ':'Conveyor system for ')+plural(count,'cell'),money(price));
   if(!changed){
     if(career&&!p.shop.transport)summary='<span>Existing conveyors · No resale credit</span>';
     primary.textContent=cart&&edited().length?'Save batches':'Done'
   }else{
     primary.textContent=cart?'Switch to carts':'Install conveyors';
     if(career){
       // Quote through the exact purchase path, on an isolated draft.
       const draft=structuredClone(p);
       switchTransport(draft,selected);
       const bill=bookChange(p,draft);
       const resale=price-bill.cost;
       if(resale)summary+=line('Equipment resale · 60%',money(resale));
       summary+=line(bill.cost<0?'Net credit':'Due today',money(Math.abs(bill.cost)));
       if(bill.ok)summary+=line('Cash after switch',money(bill.cash));
       else{
         summary+='<b class="budgetWarn">'+money(bill.shortfall)+' short. Earn more cash before upgrading.</b>';
         primary.disabled=true
       }
     }
   }
   if(!career)summary+=line('Creative mode','No charge');
   $('transportQuote').innerHTML=summary
 }
 for(const b of buttons)b.onclick=()=>{selected=b.dataset.transport;preview()};
 $('cartPlan').oninput=preview;
 for(const b of $('cartPlan').querySelectorAll('[data-cart-crew]'))b.onclick=()=>{
   if($('form').reportValidity()&&apply())ctx.panel('personnel',+b.dataset.cartCrew)
 };
 preview()
}
