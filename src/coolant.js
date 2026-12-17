import {coversPost} from './presence.mjs';
import {need,fill,availableWater,volume,concentration,level,low,dry,rates} from './fluids.mjs';
import {onShift} from './materials.mjs';
import {getJob,runHours} from './ops.mjs';
import {tag,fmt} from './shop.mjs';
const $=k=>document.getElementById(k),gal=v=>Number(v.toFixed(4)).toLocaleString('en-US',{maximumFractionDigits:4})+' gal';
export function coolant(ctx,ui,id){
 const {title,bar,opt,numField,ints,pair,check}=ui,{pop,change,click,toast}=ctx;
 const p=ctx.plan,s=p.shop,f=s.fluids;
 const tanks=p.bays.filter(m=>m.kind!=='jet');
 const m=p.bays.some(v=>v.kind==='jet'&&v.id===id)?null:tanks.find(m=>m.id===id)||tanks.find(low)||tanks[0];
 const link=(id,name)=>`<button type="button" class="lightBtn" id="${id}">${name}</button>`;
 const stock=`<div class="summary">${title('Straight oil',gal(f.oil))+title('Concentrate',gal(f.concentrate))+title('Water left today',gal(availableWater(s)))}</div>`;
 const reopen=()=>coolant(ctx,ui,m?.id);
 const locate=ctx.view.walk?'':link('findDrums','Show drum bay');
 function bindLocation(){
   if(locate)click('findDrums',()=>{$('modal').close();ctx.select(null);ctx.view.drumView()})
 }
 function supplies(){
   pop('Drums & water',stock+`
    ${pair(ints('addOil','Add oil drums',0,100)+ints('addMix','Add concentrate drums',0,100))}
    <p>Each drum adds 55 gallons. Oil and concentrate have separate pallets facing Receiving. Keep both marked approaches open for the forklift. The water line feeds the drum-mounted mixer, mop sink and waterjet pumps.</p>
    ${locate}
    ${check('water','Connect shop water',s.water)}
    ${numField('waterGal','Daily shop water (gal)',s.waterGal)}
    <div class="summary">${title('Oil dispensed',gal(f.oilUsed))+title('Concentrate dispensed',gal(f.concentrateUsed))+title('Water dispensed',gal(f.waterUsed))+title('Drained at changeover',gal(f.drained))}</div>`,'Update supply',()=>{
      const n=structuredClone(p),q=n.shop;
      q.water=$('water').checked;q.waterGal=+$('waterGal').value;
      q.fluids.oil+=55*+$('addOil').value;q.fluids.concentrate+=55*+$('addMix').value;
      n.bays.forEach(v=>{if((v.tank.auto&&low(v))||!volume(v.tank))fill(q,v)});
      if(!change(n,ctx.id))return false;
      if(!m)return true;
      reopen();return false
   });
   bindLocation()
 }
 if(!m){supplies();return}
 const t=m.tank,v=volume(t),d=need(s,m),r=rates(m,getJob(m)[4]);
 const flex=s.personnel?.flex,key='coolant:'+m.id;
 const person=flex?coversPost(s,key):onShift(s)&&(s.support>0||(!m.auto&&m.stock.operator));
 const reading=!flex&&!m.oil&&!!v,manual=!!v&&person,haveRoom=d.oil+d.water>1e-8;
 const rate=100*d.oil/(d.oil+d.water||1);
 pop('Coolant · '+tag(m),`
   ${opt('tankId','Machine tank',tanks.map(q=>[q.id,tag(q)+' · '+(q.oil?'Straight oil':'Water soluble')+' · '+fmt(level(q)*100)+'% full']),m.id)}
   <div class="summary">${title(dry(m)?'Stopped':low(m)?'Top-up due':'Available',gal(v)+' / '+t.size+' gal')+bar(v,t.size)}
    ${title('Run time',fmt(t.hours)+' h')+title('Carried out / residual',gal(t.lost))+(m.oil?'':title('Water evaporated',gal(t.evaporated)))+title('Press return to tank',gal(t.returned))+title('Top-ups',t.tops)}</div>
   ${check('sensor','Automatic level & concentration sensor · $350',t.auto)}
   <div class="chipNote" id="reading"></div>
   <div id="mixControls" class="supplyActions">${reading?link('readMix','Read refractometer'):''}${link('fillTank',v?'Top off':'Initial fill')}</div>
   ${stock}<div class="supplyActions">${link('supplies','Restock drums & set water supply')}${locate}</div>
   <details><summary>Loss assumptions & schedule</summary>
   <p>At ${runHours(s,m)} running hours per day, this setup loses ${gal(r.net*runHours(s,m))} per day. ${m.oil?'In addition to unrecovered drag-out, a running oil machine loses 5 gal per 8,760 hours.':'75% of the base loss is water evaporation. The mixer replaces the missing water and concentrate to restore 10%.'} Adjust rates in Setup and recovery in Chips.</p>
   <p>Automatic fill starts at 90%. At 75%, production pauses. Assign manual top-ups in Personnel. An assigned employee responds at 90% or when requested.</p></details>`,'Apply sensor',()=>{
    const n=structuredClone(p),v=n.bays.find(q=>q.id===m.id);
    v.tank.auto=$('sensor').checked;if(v.tank.auto&&low(v))fill(n.shop,v);
    if(!change(n,ctx.id))return false;toast(v.tank.auto?'Automatic top-up enabled':'Manual service enabled')
 });
 let measured=false;
 function sync(){
   const auto=$('sensor').checked,checked=!reading||measured||auto,can=auto||manual||!v;
   const note=auto?'Sensor · fills at 90%. ':flex?(s.personnel.service[key]!=null?'Service queued. ':!person?'Assign a top-up in Personnel. ':m.oil?'Manual oil service · 60 s. ':'Manual concentration check and fill · 90 s. '):!can?'Assign an operator or support worker on shift. ':reading&&!checked?'Check the concentration before dispensing. ':'';
   $('reading').textContent=note+(checked?(reading?'Tank '+concentration(m).toFixed(3)+'% · ':'')+(!haveRoom?'Tank full.':d.error||('Add '+gal(d.oil)+(m.oil?' oil.':' concentrate + '+gal(d.water)+' water ('+rate.toFixed(2)+'% mix).'))):'');
   if($('readMix')){$('readMix').hidden=auto;$('readMix').disabled=!person||measured}
   if(flex)$('fillTank').textContent=auto||!v?'Fill tank':'Request top-up';
   $('fillTank').disabled=flex&&!auto&&s.personnel.service[key]!=null||!checked||!can||!!d.error||!haveRoom;
 }
 if(reading)click('readMix',()=>{measured=true;sync()});
 click('fillTank',()=>{
   const n=structuredClone(p),q=n.bays.find(v=>v.id===m.id);
   q.tank.auto=$('sensor').checked;
   if(flex&&v&&!q.tank.auto){
     n.shop.personnel.service[key]=0;
     if(change(n,ctx.id)){$('modal').close();toast(tag(q)+' top-up queued')}
     return
   }
   if(fill(n.shop,q)){change(n,ctx.id);$('modal').close();toast(tag(q)+' filled · '+gal(d.oil+d.water))}
 });
 $('sensor').onchange=sync;$('tankId').onchange=()=>coolant(ctx,ui,+$('tankId').value);click('supplies',supplies);bindLocation();sync()
}
