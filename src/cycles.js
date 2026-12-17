import {millPanel} from './mill-panel.js';
import {machineSize,sizes,defaults} from './sizes.mjs';
import {catalog,tag,unit} from './shop.mjs';
import {cycleSecond} from './transfer.mjs';
import {jetProgram} from './jet-path.mjs';
import {getJob,metals,steps,isQC,finishStaffed} from './ops.mjs';
const el=id=>document.getElementById(id);
const orientation={
  jet:'X / Y cutting head   ·   Z nozzle height',
  mill:'X / Y table   ·   Z spindle',
  five:'X / Y slides   ·   Z spindle   ·   B / C trunnion',
  swiss:'Z1 headstock   ·   X2 / Z2 sub   ·   Y2 back tools',
  turn:'Fixed headstock   ·   X / Z turret'
};
const instruments={direct:'Hand gauges',optical:'Optical comparator',cmm:'Bridge CMM'};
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
   view.study.practice?.dispose();
   view.endStudy();document.body.classList.remove('studying','operating');
   overlay.classList.remove('immersive');overlay.hidden=true;view.resize();
   const back=source===el('simulator')&&!source.offsetWidth?el('moreTools'):source;
   back?.focus({preventScroll:true})
 }
 function draw(v,result){
   const r=result||{stage:v.phase>.5?'Release part':'Locate part'},g=el('cycleAction');
   if(g.textContent!==r.stage)g.textContent=r.stage;
   el('cycleDot').classList.toggle('on',!!r.contact);
   const jet=v.m.kind==='jet'&&r.jet!=null?jetProgram(v.m):null;
   const tool=el('cycleTool'),label=jet?jet.features.tools[0]:[r.tool||r.feature,
     r.rpm>0&&Math.round(r.rpm)+' rpm'].filter(Boolean).join(' · ');
   const cut=el('cycleCut'),info=el('cycleStock');
   const rate=jet?(r.kind==='pierce'?'Pierce · '+fmt(jet.pierce)+' s':
     (r.rapid?'Rapid ':'Feed ')+fmt(r.ipm)+' ipm · '+Math.round(r.feedRate)+' mm/min'):
     r.exchange!=null?'Tool change · '+fmt(r.exchange*r.changeSeconds)+' / '+fmt(r.changeSeconds)+' s':
     !r.rapidIPM?'':r.rapid?[
       (r.ipm>0||!r.rotaryDps)&&'Rapid '+(r.rapidAxis?r.rapidAxis+' · ':'')+Math.round(r.ipm)+' / '+Math.round(r.rapidIPM)+' ipm',
       r.rotaryDps>0&&'Index '+fmt(r.rotaryDps)+'°/s'
     ].filter(Boolean).join(' · '):r.feedRate>0?[
       r.turning&&r.ipr.toFixed(4)+' in/rev',
       (r.turning?'':'Feed ')+fmt(r.ipm)+' ipm',
       r.sfm>0&&Math.round(r.sfm)+' sfm',
       r.widthMM>0&&fmt(r.docMM)+' mm deep × '+r.widthMM+' mm wide',
       r.contact&&r.mrr>0&&'≈ '+fmt(r.mrr)+' in³/min'
     ].filter(Boolean).join(' · '):'Rapid limit '+Math.round(r.rapidIPM)+' ipm';
   const detail=[];
   if(jet)detail.push(jet.features.thickness+' mm plate',r.jet?'Jet on':'Jet off');
   if(r.pressure)detail.push(r.pressure==='through'?'Through-tool coolant':'High-pressure jet');
   if(r.magazine){
     const {pocket,indexing,incoming,outgoing}=r.magazine;
     const id=i=>'T0'+(1+i%2)+'-'+(i<2?'A':'B');
     detail.push('Pocket '+String(pocket).padStart(2,'0')+' / 30',
       r.exchange!=null?(r.exchange>.5?'Returning '+id(outgoing):'Loading '+id(incoming)):
       (indexing?'Indexing ':'Next ')+id(incoming))
   }
   if(r.section&&r.supportMM){
     detail.push(r.sections>1?'Section '+r.section+' of '+r.sections:'Single pass');
     detail.push('Guide support '+fmt(r.supportMM)+' mm')
   }
   if(r.turning&&r.docMM>0&&r.contact)detail.push('Radial cut '+fmt(r.docMM)+' mm');
   const text=detail.join(' · ');
   info.hidden=!text;
   if(info.textContent!==text)info.textContent=text;
   if(cut.textContent!==rate)cut.textContent=rate;
   cut.hidden=!rate;
   if(tool.textContent!==label)tool.textContent=label;
   tool.hidden=!label;
   const probe=r.point?('Point '+r.point+' of '+r.total):'';
   const action=jet&&r.kind==='pierce'?'Piercing':r.contact?'Cutting':'Positioning';
   el('cyclePass').textContent=jet?action:r.caption||(v.j>=0||v.robot||v.final?probe:action);
   const axes=r.axes||(Number.isFinite(result?.x)?{X:r.x*1000,Y:-r.z*1000,Z:r.y*1000}:{});
   const keys=Object.keys(axes);
   if(!el('cycleChapters').hidden){
     const t=v.duration*v.phase;
     for(const b of el('cycleChapters').children)b.setAttribute('aria-current',t>=+b.dataset.start&&t<+b.dataset.end)
   }
   if(last!==keys.join()){
     document.querySelector('.cycleReadout .measure').hidden=!keys.length||keys[0].startsWith('J');
     last=keys.join();
     el('cycleAxes').innerHTML=keys.map(k=>`<span>${k} <b id="axis${k}"></b></span>`).join('')
   }
   for(const k of keys)el('axis'+k).textContent=(k.startsWith('J')?axes[k].toFixed(1)+'°':fmt(axes[k])+('ABC'.includes(k)?'°':''));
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
     v.phase=old.phase;v.part=old.part;v.speed=old.speed;v.playing=old.playing
   }
   el('cycleOperate').hidden=false;
   el('cycleOperate').textContent=m.kind==='jet'?'Operate waterjet':m.kind==='mill'||m.kind==='five'?'Operate mill':'Operate lathe';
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
   const row=el('cycleChapters');row.replaceChildren();
   let chapters=v.machine||m.kind==='jet'&&v.enclosure?v.engine.cut.chapters:null;
   if(v.robot){
     chapters=[['Load',0,.45],['Cut',13.2,14.96],['Unload',22.83,23.7],[v.sample.direct?'Load cart':'Set down',30.39,31.42]]
       .map(([title,start,seek])=>[title,cycleSecond(m,start),cycleSecond(m,seek)]);
     if(m.route.length)chapters.push(['Route',v.sample.offset,v.sample.offset+v.sample.times[0].begin+.46]);
   }
   const station=v.sample.times[j];
   if(station?.arrival!=null){
     const start=station.begin-station.open,end=station.stop-station.open;
     chapters=[['Load station',0,station.arrival-station.open],[isQC(m.route[j])?'Inspect':'Process',start,start+station.duration*.48],
       ['Return part',end,station.pickup-station.open]]
   }
   row.hidden=!chapters;
   if(chapters){
     chapters.forEach(([title,start,seek],i)=>{
       const b=document.createElement('button');b.textContent=title;
       b.dataset.start=start;b.dataset.end=chapters[i+1]?.[1]??v.duration;
       b.onclick=()=>{v.phase=seek/v.duration};
       row.append(b)
     })
   }
   el('cycleSelect').value=idx;last=null;
   el('cycleInfo').textContent=v.final?'Final QC   ·   '+instruments[m.inspection]:v.robot?(m.auto?'Six-axis robot on linear rail':'Machine operator')+'   ·   '+machineSize(m).label:j<0?machineSize(m).label+'  ·  '+(machineSize(m).twin?'Upper X/Z · lower X2/Z2 · W sub-spindle':orientation[m.kind]):m.route[j]==='cmm'?'Bridge CMM   ·   Ruby stylus':m.route[j]==='optical'?'Optical camera   ·   Non-contact':steps[m.route[j]].name+'   ·   '+(finishStaffed(m,j)?'Staffed':'Automated');
   if(station?.arrival!=null)el('cycleInfo').textContent+=station.pass.robot?'   ·   Rail robot':'   ·   Hand transfer';
   el('cyclePart').textContent=job[1]+' · '+job[0]+'  /  '+metals[m.material].name;
   el('cycleRate').textContent=v.speed+'×';play(v,v.playing)
 }
 function operate(id){
   if(view.study?.practice)return;
   if(!view.study)source=document.activeElement;
   const choices=view.plan.bays.map(m=>({group:'Shop floor',floor:true,kind:m.kind,size:machineSize(m),m}));
   // Only instantiate a library machine when it is picked. These practice
   // jobs stay out of the shop plan, even in an empty career shop.
   for(const kind of Object.keys(catalog)){
     for(const size of sizes[kind])choices.push({group:'Library · '+catalog[kind].title,kind,size})
   }
   document.body.classList.add('studying','operating');
   overlay.hidden=false;overlay.classList.remove('immersive');
   function select(index,focus){
     view.study?.practice?.dispose();
     const choice=choices[index];
     const m=choice.m??=unit(choice.kind,-index-1,0,choice.size.id);
     const v=view.startPractice(m,(_,pose)=>v.practice.draw(pose));
     v.phase=0;v.playing=false;
     v.practice=millPanel(v,icon,close,{choices,index,select,focus});
     view.clock=null;view.resize()
   }
   const initial=view.plan.bays.length?view.plan.bays.findIndex(m=>m.id===id):
     choices.findIndex(a=>a.size.id===defaults.mill);
   select(Math.max(0,initial))
 }
 click('cycleOperate',()=>operate(view.study.m.id));
 function open(id,j){
   if(!view.plan.bays.length)return ctx.toast('Add a machine to watch its cycle');
   source=document.activeElement;
   list=[];
   for(const m of view.plan.bays){
     if(view.engines.get(m.id).attendant)list.push({m,j:-3,name:(m.auto?'Robot':'Operator')+' · Full cycle',label:'Full cycle'});
     list.push({m,j:-1,name:catalog[m.kind].title,label:m.kind==='jet'?'Nozzle':'Cutaway'});
     list.push({m,j:-2,name:catalog[m.kind].title+' exterior',label:m.kind==='jet'?'Machine':'Exterior'});
     m.route.forEach((k,n)=>{
       const label=isQC(k)?k==='cmm'?'CMM':'Optical':steps[k].abbr[0]+steps[k].abbr.slice(1).toLowerCase();
       list.push({m,j:n,name:steps[k].name,label:label+(m.route.filter(x=>x===k).length>1?' '+(n+1):'')})
     })
   }
   for(const m of view.plan.bays)if(!m.outside)list.push({m,j:-4,name:'Final QC · '+instruments[m.inspection],label:'Final QC'});
   el('cycleSelect').innerHTML=list.map(({m,j,name},n)=>`<option value="${n}">${tag(m)}   ·   ${name}${j>=0?'   /   '+(j+1):''}   ·   ${getJob(m)[0]}</option>`).join('');
   el('cycleNext').disabled=el('cyclePrev').disabled=list.length===1;
   document.body.classList.add('studying');el('cycleUI').hidden=false;
   view.resize();
   // Start an open waterjet at the nozzle. A staffed loading preview
   // stays available even when this shop has no operator assigned yet.
   const match=list.findIndex(item=>item.m.id===id&&(j==null?item.m.kind!=='jet'||item.j===-1:item.j===j));
   const favorite=list.findIndex(a=>a.m.kind==='five'&&a.j===-3);
   load(match>=0?match:favorite>=0?favorite:Math.max(0,list.findIndex(a=>a.m.kind==='mill')));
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
   if(view.study.practice){view.study.practice.key(e);return}
   if(e.code==='KeyH'&&!e.ctrlKey&&!e.metaKey){if(!e.repeat)hide()}
   else if(e.key==='Escape'&&overlay.classList.contains('immersive'))hide();
   else if(e.key==='Escape')close();
   else if(e.key===' '&&!['SELECT','BUTTON'].includes(e.target.tagName)){e.preventDefault();play(view.study,!view.study.playing)}
   else if(e.target.tagName!=='SELECT'&&e.target.tagName!=='INPUT'&&['ArrowLeft','ArrowRight'].includes(e.key)){
     e.preventDefault();load(idx+(e.key==='ArrowLeft'?-1:1))
   }
 },true);
 return {open,close,operate}
}
