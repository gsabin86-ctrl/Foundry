import {catalog,tag} from './shop.mjs';
import {getJob,metals,steps,isQC} from './ops.mjs';
const el=id=>document.getElementById(id);
const orientation={
  mill:'X / Y table   ·   Z spindle',
  five:'X / Y slides   ·   Z spindle   ·   B / C trunnion',
  swiss:'Sliding headstock   ·   Guide bushing',
  turn:'Fixed headstock   ·   X / Z turret'
};
const fmt=n=>(Math.abs(n)<.005?0:n).toFixed(2);
export function cycles(ctx){
 const {icon,click,view}=ctx;
 let list=[],idx=0,last,source;
 // When presenting, leave the whole viewport to the model. A tap
 // restores the overlay. Orbiting and zooming keep it hidden.
 const overlay=el('cycleUI');
 const hide=()=>overlay.classList.toggle('immersive');
 let down;
 view.canvas.addEventListener('pointerdown',e=>{
   down=overlay.classList.contains('immersive')&&e.isPrimary?[e.clientX,e.clientY]:null
 });
 view.canvas.addEventListener('pointerup',e=>{
   if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])<4)overlay.classList.remove('immersive');
   down=null
 });
 click('cycleHide',hide);
 function close(){
   if(!view.study)return;
   view.endStudy();document.body.classList.remove('studying');
   overlay.classList.remove('immersive');overlay.hidden=true;view.resize();source?.focus({preventScroll:true})
 }
 function draw(v,result){
   const r=result||{stage:v.phase>.5?'Release pallet':'Locate pallet'},g=el('cycleAction');
   if(g.textContent!==r.stage)g.textContent=r.stage;
   el('cycleDot').classList.toggle('on',!!r.contact);
   const probe=r.point?('Point '+r.point+' of '+r.total):'';
   el('cyclePass').textContent=v.robot?(r.contact?'Gripping':''):v.j<0?(r.contact?'Cutting':'Positioning'):probe;
   const axes=r.axes||(result?{X:r.x*1000,Y:-r.z*1000,Z:r.y*1000}:{});
   const keys=Object.keys(axes);
   if(last!==keys.join()){
     last=keys.join();
     el('cycleAxes').innerHTML=keys.map(k=>`<span>${k} <b id="axis${k}"></b></span>`).join('')
   }
   for(const k of keys)el('axis'+k).textContent=(v.robot?axes[k].toFixed(1)+'°':fmt(axes[k])+('ABC'.includes(k)?'°':''));
   const p=Math.round(v.phase*1000);
   el('cycleTime').value=p;
   el('cycleTime').style.setProperty('--done',p/10+'%');
   el('cycleStamp').textContent=(v.phase*v.duration).toFixed(1)+' / '+v.duration.toFixed(1)+' s'
 }
 function play(v,value){
   v.playing=value;el('cyclePlay').innerHTML=icon(value?'Pause':'Play');
   el('cyclePlay').setAttribute('aria-label',value?'Pause cycle':'Play cycle')
 }
 function load(i){
   idx=(i+list.length)%list.length;
   const {m,j}=list[idx],job=getJob(m);
   const old=view.study;
   const v=view.startStudy(m,j,draw);
   if(old?.m===m&&j>=-2&&j<0&&old.j>=-2&&old.j<0){
     v.phase=old.phase;v.speed=old.speed;v.playing=old.playing
   }
   const modes=el('cycleModes');
   modes.replaceChildren();
   list.forEach((item,n)=>{
     if(item.m!==m)return;
     const button=document.createElement('button');
     button.textContent=item.label;
     button.setAttribute('aria-pressed',n===idx);
     button.onclick=()=>{if(n!==idx)load(n)};
     modes.append(button)
   });
   document.querySelector('.cycleReadout .measure').hidden=v.robot;
   el('cycleSelect').value=idx;last=null;
   el('cycleInfo').textContent=v.robot?'Six-axis robot   ·   Machine tending':j<0?orientation[m.kind]:m.route[j]==='cmm'?'Bridge CMM   ·   Ruby stylus':'Optical camera   ·   Non-contact';
   el('cyclePart').textContent=job[0]+'  /  '+metals[m.material].name;
   el('cycleRate').textContent=v.speed+'×';play(v,v.playing)
 }
 function open(id,j=-1){
   if(!view.plan.bays.length)return ctx.toast('Add a machine to watch its cycle');
   source=document.activeElement;
   list=[];
   for(const m of view.plan.bays){
     list.push({m,j:-1,name:catalog[m.kind].title,label:'Cutaway'});
     m.route.forEach((k,n)=>{if(isQC(k))list.push({m,j:n,name:steps[k].name,label:(k==='cmm'?'CMM':'Optical')+(m.route.filter(x=>x===k).length>1?' '+(n+1):'')})});
     list.push({m,j:-2,name:catalog[m.kind].title+' exterior',label:'Exterior'});
     if(view.tenders.has(m.id))list.push({m,j:-3,name:'Tending robot',label:'Robot'})
   }
   el('cycleSelect').innerHTML=list.map(({m,j,name},n)=>`<option value="${n}">${tag(m)}   ·   ${name}${j>=0?'   /   '+(j+1):''}</option>`).join('');
   el('cycleNext').disabled=el('cyclePrev').disabled=list.length===1;
   document.body.classList.add('studying');el('cycleUI').hidden=false;
   view.resize();
   const match=list.findIndex(item=>item.m.id===id&&item.j===j);
   load(match<0?Math.max(0,list.findIndex(a=>a.m.kind==='mill')):match);
   el('cycleSelect').focus({preventScroll:true})
 }
 click('cycleClose',close);click('cycleNext',()=>load(idx+1));click('cyclePrev',()=>load(idx-1));
 click('cyclePlay',()=>play(view.study,!view.study.playing));
 click('cycleRate',()=>{
   const v=view.study;
   v.speed=v.speed===1?.5:v.speed===.5?.25:1;
   el('cycleRate').textContent=v.speed+'×'
 });
 click('cycleHome',()=>view.study.home());
 click('cycleNear',()=>view.study.zoom=Math.min(3.1,view.study.zoom*1.26));
 click('cycleFar',()=>view.study.zoom=Math.max(.65,view.study.zoom/1.26));
 el('cycleTime').oninput=e=>{const v=view.study;play(v,false);v.phase=Math.min(.99999,+e.target.value/1000)};
 el('cycleSelect').onchange=e=>load(+e.target.value);
 addEventListener('keydown',e=>{
   if(!view.study)return;
   e.stopImmediatePropagation();
   if(e.code==='KeyH'&&!e.ctrlKey&&!e.metaKey){if(!e.repeat)hide()}
   else if(e.key==='Escape'&&overlay.classList.contains('immersive'))hide();
   else if(e.key==='Escape')close();
   else if(e.key===' '&&!['SELECT','BUTTON'].includes(e.target.tagName)){e.preventDefault();play(view.study,!view.study.playing)}
   else if(e.target.tagName!=='SELECT'&&e.target.tagName!=='INPUT'&&['ArrowLeft','ArrowRight'].includes(e.key)){
     e.preventDefault();load(idx+(e.key==='ArrowLeft'?-1:1))
   }
 },true);
 return {open,close}
}
