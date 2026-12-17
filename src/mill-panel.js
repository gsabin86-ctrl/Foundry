import {millControl} from './mill-control.mjs';
import {catalog,tag} from './shop.mjs';
import {getJob,metals} from './ops.mjs';
import {vf2} from './vf2.mjs';

const rotary=a=>a==='B'||a==='C';
const unit=a=>rotary(a)?'°':' mm';
const example={
 jet:'G21 G90\nG0 Z40\nG0 X-40 Y-25\nG0 Z15\nG1 X40 F1800\nY25\nX-40\nY-25\nG0 X0 Y0',
 mill:'G21 G90\nS1000 M3\nG0 Z30\nG1 X24 Y12 F900\nG1 X-24\nG28 Z\nM5',
 five:'G21 G90\nG28 Z\nG0 B20\nG1 C90 F1200\nG28 B C',
 swiss:'G21 G91\nS1200 M3\nG1 Z1=-4 F200\nX1=-2 Y1=3\nX2=-6 Y2=5 Z2=5\nM5',
 turn:'G21 G90\nS800 M3\nG0 Z30\nG1 X60 F480\nG1 Z15\nM5',
 twin:'G21 G90\nG0 Z30 W-20\nG1 X60 F480\nX2=240 Z2=-170\nG28 W'
};
const axisNames={
 jet:{X:'Cross travel',Y:'Cantilever travel',Z:'Nozzle height'},
 mill:{X:'Table X',Y:'Table Y',Z:'Spindle height',B:'Table tilt',C:'Table rotation'},
 turn:{X:'Upper turret',Z:'Upper turret travel',X2:'Lower turret',Z2:'Lower turret travel',W:'Sub-spindle'},
 swiss:{X1:'Gang cross slide',Y1:'Gang height',Z1:'Sliding headstock',X2:'Pickup slide',Y2:'Back tool row',Z2:'Sub-spindle'}
};
const mm=n=>(Math.abs(n)<.0005?0:n).toFixed(3);
const line=i=>'N'+String((i+1)*10).padStart(3,'0');
const time=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
const display=(node,value)=>{if(node.textContent!==String(value))node.textContent=value};

// The shop and the off-site practice machine have separate clocks and
// workpieces. Only the explicit online action creates a browsing context.
function openGuest(panel,icon,back,exit){
 const {hosted,project}=vf2;
 const guest=document.createElement('div');
 guest.id='vfGuest';
 guest.innerHTML=`
  <div class="vfBar">
   <button id="vfReturn">${icon('ArrowLeft')} Mill controls</button>
   <div class="vfName"><b>VF-2 simulator</b> <a href="${project}" target="_blank" rel="noopener noreferrer">by neka-nat</a></div>
   <span class="vfScope">Separate practice · Shop paused</span>
   <button id="vfHelp" aria-expanded="false" aria-controls="vfGuide">${icon('CircleHelp')} Guide</button>
   <a href="${vf2.page}" target="_blank" rel="noopener noreferrer" title="Open HaasSim in a new tab" aria-label="Open HaasSim in a new tab">${icon('ArrowUpRight')}</a>
   <button id="vfExit">Shop floor</button>
  </div>
  <section id="vfGuide" hidden>
   <b>VF-2 practice · by <a href="${project}" target="_blank" rel="noopener noreferrer">neka-nat</a></b>
   <p>This independent online simulator has Japanese menus and English control keys. Its practice stock and sample programs are separate from your Foundry job.</p>
   <p>Try <b>Cycle Start</b> to cut the sample, <b>Feed Hold</b> to pause and <b>Cycle Start</b> to resume. Use the keypad icon to open the full control. Look for <b>Handle Jog</b> for manual movement or <b>MDI</b> for individual commands.</p>
   <p>The arrow opens a new session in a separate tab. Leaving this view ends the current session. Only use practice data here. Simulation only.</p>
   <button id="vfOk">Got it</button>
  </section>
  <div id="vfLoading">Opening the online VF-2…</div>`;
 const get=id=>guest.querySelector('#'+id);
 const help=open=>{
   get('vfGuide').hidden=!open;
   get('vfHelp').setAttribute('aria-expanded',String(open));
   (open?get('vfOk'):get('vfHelp')).focus()
 };
 get('vfHelp').onclick=()=>help(get('vfGuide').hidden);
 get('vfOk').onclick=()=>help(false);
 get('vfReturn').onclick=back;
 get('vfExit').onclick=exit;
 const frame=document.createElement('iframe');
 frame.id='vfFrame';frame.title='Online VF-2 simulator by neka-nat';
 frame.sandbox='allow-scripts allow-same-origin allow-downloads';
 frame.referrerPolicy='no-referrer';
 frame.onload=()=>get('vfLoading').hidden=true;
 frame.src=hosted;
 guest.append(frame);
 panel.hidden=true;panel.after(guest);
 get('vfReturn').focus({preventScroll:true});
 return guest
}

export function millPanel(v,icon,exit,{choices,index,select,focus}){
 const {m}=v,entry=choices[index];
 const c=entry.control??=millControl(m),{blocks,duration}=c.program;
 const {axes}=c,swiss=m.kind==='swiss',turning=swiss||m.kind==='turn',five=m.kind==='five';
 const twin=!!entry.size.twin,jet=m.kind==='jet';
 const names=jet?axisNames.jet:swiss?axisNames.swiss:turning?axisNames.turn:axisNames.mill;
 const description=a=>names[a]+(c.diameterAxes.includes(a)?' · Ø':'');
 const panel=document.createElement('section');
 panel.id='millPanel';panel.setAttribute('aria-label','Machine practice');
 panel.dataset.kind=m.kind;panel.classList.toggle('manyAxes',axes.length>3);
 const button=(id,text,tip='')=>`<button id="${id}"${tip?' title="'+tip+'"':''}>${text}</button>`;
 const choice=(key,values)=>values.map(value=>`<button data-${key}="${value}">${value}</button>`).join('');
 panel.innerHTML=`
  <div class="millBar">
    ${button('millExit',icon('ArrowLeft')+'<span>Shop floor</span>','Return to shop (Esc)')}
    <div class="simPicker" role="group" aria-label="Machine simulator">
     ${button('simPrev',icon('ChevronRight'),'Previous machine')}
     <label class="simChoice">
      <strong aria-hidden="true"><span class="simOrigin">${entry.floor?tag(m):'<span>Library</span><b>'+catalog[m.kind].family+'</b>'}</span><span class="simType">${catalog[m.kind].title} · </span>${entry.size.label}</strong>
      ${icon('ChevronDown')}
      <select id="simMachine" aria-label="Choose machine"></select>
     </label>
     ${button('simNext',icon('ChevronRight'),'Next machine')}
    </div>
    <button type="button" data-sound aria-controls="soundSettings" aria-label="Shop volume" aria-expanded="false" aria-keyshortcuts="M"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h4l5-4v14l-5-4H3z"/><path class="waves" d="M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/><path class="muted" d="m16 9 6 6m0-6-6 6"/></svg></button>
    <span class="millScope">${icon('Pause')} Shop paused</span>
    ${m.kind==='mill'?button('vfLaunch','<b><i>Online </i>VF-2</b><span>by neka-nat</span>'+icon('ArrowUpRight'),'Open the external practice simulator inside Foundry · Internet required'):''}
  </div>
  <div class="millView" role="group" aria-label="Practice camera">
   ${button('millCut',icon('Focus')+(jet?' Nozzle':' Tool'))}${button('millWide',icon('Expand')+' '+(swiss?'Gang':turning?(twin?'Turrets':'Turret'):'Machine'))}${!jet&&(!turning||swiss)?button('millChange',icon('Rotate3d')+(swiss?' Headstock':' Changer')):''}
  </div>
  <section class="millDesk" aria-label="Practice controls">
   <div class="millTitle">
    <div><span>Practice · mm${five?' / °':''}</span><b id="millState" role="status"></b></div>
    <small id="millJob"></small>
   </div>
   <div class="millScreen">
    <div class="millCoords" aria-label="Work position">${axes.map(a=>`<div title="${description(a)}"><span>${a}</span><b id="mill${a}"></b></div>`).join('')}</div>
    <div class="millMeters">
     ${jet?'<div>Jet<b><span id="jetState"></span></b></div>':'<div>Spindle<b><span id="millRPM"></span> rpm</b></div>'}
     <div>Feed<b><span id="millFeed"></span> <span id="rateUnits">mm/min</span></b></div>
    </div>
    <div id="millTool"></div>
   </div>
   <div class="millModes" role="group" aria-label="Operation mode">
    ${button('millAuto',icon('ClipboardList')+' Program')}${button('millManual',icon('Hand')+' Jog')}${button('millMDI',icon('Keyboard')+' MDI','Manual data input')}
   </div>
   <div id="millProgram">
    <div class="millSequence">
     <div class="millBlockTitle"><b id="millStage"></b><span id="millTime" title="Position in the program at the original feed rate"></span></div>
     <progress id="millProgress" aria-label="Program progress" max="${duration}" value="0"></progress>
     <div id="millLines">${[-1,0,1].map(n=>`<div ${n===0?'class="current"':''}><span></span><b></b><small></small></div>`).join('')}</div>
    </div>
    <div id="mdiBox" hidden>
     <div class="mdiTools"><label for="mdiCode">MDI · Dry run</label>
      ${button('mdiExample','Example')}${button('mdiCheck','Check')}</div>
     <textarea id="mdiCode" rows="5" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-describedby="mdiMessage" placeholder="Enter one block per line"></textarea>
     <div id="mdiMessage" role="status"></div>
    </div>
    <div class="millOptions">
      ${button('millSingle','Single block','Stop at the end of each programmed move')}
      <div><label for="millRate">Feed override <output id="millPercent" for="millRate">100%</output></label>
        <input type="range" id="millRate" min="10" max="150" step="5" value="100"></div>
    </div>
    <div class="millKeys">
     ${button('millRun',icon('Play')+' Cycle start','Run or resume (Space)')}
     ${button('millHold',icon('Pause')+' Feed hold','Hold motion (Space)')}
     ${button('millReset',icon('RotateCcw')+' Reset','Start over with a fresh practice blank')}
    </div>
   </div>
   <div id="millJog" hidden>
    <div class="millChoices">
     <div role="group" aria-label="Jog axis">${choice('axis',axes)}</div>
     <div role="group" aria-label="Jog increment">${choice('step',[.01,.1,1,10])}</div>
    </div>
    <div id="jogDetails"></div>
    <div class="millHand">
      ${button('millMinus',icon('Minus'),'Jog negative (left arrow)')}
      <div id="millWheel" role="slider" tabindex="0" aria-label="Jog handwheel">
        <div></div><b></b>
      </div>
      ${button('millPlus',icon('Plus'),'Jog positive (right arrow)')}
    </div>
    <div class="homeKeys" role="group" aria-label="Home one axis or all axes"><b>Home</b>
     ${axes.map(a=>`<button data-home="${a}" title="Home ${a} to ${+c.home[a].toFixed(3)}${unit(a)}" aria-label="Home ${a}">${a}</button>`).join('')}
     <button data-home="" aria-label="Home all axes">All</button>
    </div>
    <div class="millJogKeys">${jet?'':button('millSpin','Spindle on')}${button('millPark',icon('LocateFixed')+' Return to start')}</div>
   </div>
   <p id="millGuide" role="status"></p>
   <details id="mdiHelp" hidden><summary>Commands & travel limits</summary>
    <p>One block per line. Start in mm, absolute, rapid. Use G0 / G1 for movement, G90 / G91 for absolute or relative positions, G20 / G21 for inches or mm, G28 for home. G28 with a bare axis name returns just that axis.</p>
    <p>F sets feed per minute. ${jet?'X0 Y0 is the centre of the plate. Z measures height above it. The jet stays off in Jog and MDI.':'Pure rotary moves use degrees. S sets rpm. M3 / M4 start the spindle, M5 stops it.'} M0 pauses and M2 / M30 end the program.</p>
    ${swiss||twin?'<p>Use = for a numbered slide, such as '+(swiss?'Z2=5':'Z2=-170')+'. Plain Z targets the primary slide. Ø means diameter.</p>':''}
    ${axes.map(a=>`<div><b>${a} · ${description(a)}</b><span>${c.limits[a].map(n=>+n.toFixed(3)).join(' … ')}${unit(a)}</span></div>`).join('')}
   </details>
  </section>`;
 document.getElementById('cycleUI').append(panel);
 const get=id=>panel.querySelector('#'+id);
 const listen=(id,fn)=>get(id).onclick=fn;
 const picker=get('simMachine');
 let group;
 for(const item of choices){
   if(group?.label!==item.group){
     group=document.createElement('optgroup');
     group.label=item.group;picker.append(group)
   }
   const name=catalog[item.kind].title+' · '+item.size.label;
   const label=item.floor?tag(item.m)+' · '+name+' · '+getJob(item.m)[1]:name;
   group.append(new Option(label,item.floor?'cell-'+item.m.id:item.size.id))
 }
 picker.selectedIndex=index;
 picker.title=picker.selectedOptions[0].text;
 picker.onchange=()=>{if(picker.selectedIndex!==index)select(picker.selectedIndex,picker.id)};
 for(const [id,delta] of [['simPrev',-1],['simNext',1]]){
   get(id).setAttribute('aria-label',get(id).title);
   listen(id,()=>select((index+delta+choices.length)%choices.length,id))
 }
 get('millRate').value=c.override*100;
 get('mdiCode').value=entry.code??'';
 const pressed=(el,on)=>el.setAttribute('aria-pressed',String(on));
 const job=getJob(m);
 get('millJob').textContent=job[1]+' · '+job[0]+' · '+metals[m.material].name;
 const wheel=get('millWheel'),lines=[...get('millLines').children];
 let guest=null,drag=null;
 let {seconds=0,axis=axes[0],step=1,rotation=0}=entry;
 let statusKey='',prevIndex=-1,notice='';
 const refresh=()=>{v.frameKey=null;statusKey=''};
 const camera=key=>{
   v.service=key==='millChange';v.handoff=false;
   v.gang=turning&&key==='millWide';
   if(jet)v.jetWide=key==='millWide';
   else if(!turning)v.engine.cover.sideWall.visible=v.engine.cut.magazineCover.visible=!v.service;
   if(swiss)v.engine.cut.partition.cover.visible=!v.service;
   v.home();
   if(!jet&&!turning&&key==='millWide'){v.zoom=.68;v.panY=.26;v.angle=.2;v.yaw=-.15}
   for(const name of ['millCut','millWide','millChange'])if(get(name))pressed(get(name),key===name);
   refresh()
 };
 for(const name of ['millCut','millWide','millChange'])if(get(name))listen(name,()=>camera(name));
 camera(turning?'millWide':'millCut');
 listen('millExit',exit);
 function back(){
   guest.remove();guest=null;panel.hidden=false;refresh();
   get('vfLaunch').focus({preventScroll:true})
 }
 if(get('vfLaunch'))listen('vfLaunch',()=>{
   c.hold();
   if(c.spindleOn&&c.mode==='jog')c.spindle();
   guest=openGuest(panel,icon,back,exit)
 });
 const code=get('mdiCode'),message=get('mdiMessage');
 const action=fn=>()=>{notice='';fn();refresh()};
 const modes={millAuto:'auto',millManual:'jog',millMDI:'mdi'};
 for(const [id,mode] of Object.entries(modes))listen(id,action(()=>{
   if(c.setMode(mode)){prevIndex=-1;rotation=0}
 }));
 function report(){
   if(!c.errorLine)return;
   const start=code.value.split('\n').slice(0,c.errorLine-1).reduce((n,s)=>n+s.length+1,0);
   const end=code.value.indexOf('\n',start);
   code.focus();code.setSelectionRange(start,end<0?code.value.length:end)
 }
 const run=action(()=>{
   if(!c.start(code.value))report();
   else if(c.mode==='mdi'){
     prevIndex=-1;
     get('millHold').focus({preventScroll:true})
   }
 });
 listen('millRun',run);
 listen('millHold',action(()=>c.hold()));
 listen('millReset',action(()=>{seconds=0;c.reset();rotation=0;prevIndex=-1}));
 listen('millSingle',action(()=>c.single=!c.single));
 get('millRate').oninput=e=>{c.override=+e.target.value/100;refresh()};
 listen('mdiExample',action(()=>{
   code.value=example[twin?'twin':m.kind];
   code.dispatchEvent(new Event('input'));
 }));
 code.oninput=()=>{c.edit();notice='';refresh()};
 listen('mdiCheck',action(()=>{
   const steps=c.prepare(code.value);
   if(steps)notice='Checked · '+steps.length+' block'+(steps.length===1?'':'s')+' · Ready to run';
   else report()
 }));
 if(!jet)listen('millSpin',action(()=>c.spindle()));
 listen('millPark',action(()=>{rotation=0;c.park()}));
 function selectAxis(a){
   if(c.state!=='Ready')return;
   axis=a;c.edit();notice='';refresh()
 }
 for(const b of panel.querySelectorAll('[data-axis]'))b.onclick=()=>selectAxis(b.dataset.axis);
 for(const b of panel.querySelectorAll('[data-step]'))b.onclick=action(()=>step=+b.dataset.step);
 for(const b of panel.querySelectorAll('[data-home]'))b.onclick=action(()=>{
   const k=b.dataset.home;
   if(c.reference(k)){
     rotation=0;notice=k?k+' home · '+mm(c.home[k])+unit(k):'All axes at reference'
   }
 });
 function jog(ticks){
   notice='';
   if(c.jog(axis,step*ticks))rotation+=ticks*10;
   refresh()
 }
 listen('millPlus',()=>jog(1));listen('millMinus',()=>jog(-1));
 const angle=e=>Math.atan2(e.clientY-drag.y,e.clientX-drag.x);
 wheel.onpointerdown=e=>{
   if(!e.isPrimary||e.button!==0)return;
   const r=wheel.getBoundingClientRect();
   drag={id:e.pointerId,x:r.x+r.width/2,y:r.y+r.height/2,ticks:0};
   drag.angle=angle(e);
   wheel.setPointerCapture(e.pointerId);wheel.focus({preventScroll:true})
 };
 wheel.onpointermove=e=>{
   if(!drag||drag.id!==e.pointerId)return;
   const now=angle(e),d=now-drag.angle;drag.angle=now;
   drag.ticks+=Math.atan2(Math.sin(d),Math.cos(d))*18/Math.PI;
   const n=Math.trunc(drag.ticks);drag.ticks-=n;
   if(n)jog(n)
 };
 wheel.onlostpointercapture=()=>drag=null;
 wheel.onwheel=e=>{e.preventDefault();if(e.deltaY)jog(-Math.sign(e.deltaY))};
 function options(){
   const manual=c.mode==='jog',mdi=c.mode==='mdi',auto=c.mode==='auto',homing=c.state==='Homing';
   const running=c.state==='Running',done=c.state==='Complete',ready=c.state==='Ready';
   const busy=!ready&&!(mdi&&done);
   panel.dataset.mode=c.mode;
   get('millProgram').hidden=manual;get('millJog').hidden=!manual;
   panel.querySelector('.millSequence').hidden=!auto;
   get('mdiBox').hidden=get('mdiHelp').hidden=!mdi;
   for(const [id,mode] of Object.entries(modes)){
     pressed(get(id),mode===c.mode);
     get(id).disabled=mode!==c.mode&&busy
   }
   code.readOnly=busy;
   get('mdiExample').disabled=!!code.value.trim()||busy;
   get('mdiCheck').disabled=busy;
   get('millRun').disabled=running||auto&&done;
   get('millHold').disabled=!running;
   get('millReset').title=mdi?'Stop and clear the queue at this position':'Start over with a fresh practice blank';
   pressed(get('millSingle'),c.single);
   display(get('millPercent'),Math.round(c.override*100)+'%');
   display(get('millState'),manual&&!homing?(c.spindleOn?'Spindle on':'Manual'):c.state);
   get('millState').classList.toggle('active',running||homing||manual&&c.spindleOn);
   const guide=get('millGuide');
   display(guide,manual?((homing?'Returning to reference…':notice)||'Dry jog · Drag the wheel or use − and +. Home returns one axis or all.'):
     mdi?'Ctrl + Enter runs a dry move. Reset stops in place.':
     done?'Practice complete. Reset loads a fresh blank. Your shop totals are unchanged.':
     ready?'Run the job on a practice blank or choose Jog or MDI for manual control. Your shop stays paused.':
     'Space starts or holds motion. Reset loads a fresh practice blank and enables Jog and MDI.');
   if(manual){
     for(const b of panel.querySelectorAll('#millJog button'))b.disabled=homing;
     for(const b of panel.querySelectorAll('[data-axis]'))pressed(b,b.dataset.axis===axis);
     for(const b of panel.querySelectorAll('[data-step]'))pressed(b,+b.dataset.step===step);
     if(!jet){
       display(get('millSpin'),c.spindleOn?'Spindle off':'Spindle on');
       pressed(get('millSpin'),c.spindleOn)
     }
     wheel.firstElementChild.style.transform='rotate('+rotation+'deg)';
     display(wheel.lastElementChild,axis+' · '+step+unit(axis));
     const [lo,hi]=c.limits[axis];
     get('jogDetails').classList.toggle('problem',!!c.error);
     display(get('jogDetails'),c.error||axis+' · '+description(axis)+'   /   '+(+lo.toFixed(3))+' … '+(+hi.toFixed(3))+unit(axis));
     wheel.setAttribute('aria-valuemin',lo);wheel.setAttribute('aria-valuemax',hi);
     wheel.setAttribute('aria-label',axis+' jog in '+(rotary(axis)?'degrees':'millimetres'))
   }
 }
 function draw(pose){
   const key=[c.state,c.mode,c.spindleOn].join('/');
   if(statusKey!==key){options();statusKey=key}
   for(const a of axes){
     display(get('mill'+a),mm(pose.axes[a])+(rotary(a)?'°':''));
     get('mill'+a).parentElement.classList.toggle('selectedAxis',c.mode==='jog'&&(c.active?.axis||axis)===a)
   }
   if(jet)display(get('jetState'),pose.jet?pose.kind==='pierce'?'Piercing':'Cutting':'Off');
   else display(get('millRPM'),Math.round(pose.rpm));
   const indexing=pose.rotaryDps>0&&!pose.ipm;
   display(get('millFeed'),Math.round(indexing?pose.rotaryDps*60:pose.ipm*25.4));
   display(get('rateUnits'),indexing?'°/min':'mm/min');
   display(get('millTool'),jet?c.program.features.tools[0]:pose.tool);
   if(c.mode==='jog'){
     const pos=pose.axes[axis],[lo,hi]=c.limits[axis];
     wheel.setAttribute('aria-valuenow',mm(pos));
     get('millPlus').disabled=c.state==='Homing'||pos>=hi-.0001;
     get('millMinus').disabled=c.state==='Homing'||pos<=lo+.0001;
     return
   }
   if(c.mode==='mdi'){
     const b=c.active;
     const running=b&&c.state!=='Complete';
     const msg=c.error||notice||(running?'Line '+b.line+' · '+b.stage+'  /  '+b.source:
       c.state==='Complete'?'Complete · Positions retained. Cycle start runs the input again.':
       'Enter a block or try Example. Check validates every line.');
     display(message,msg);
     message.classList.toggle('problem',!!c.error);
     if(running&&prevIndex!==c.index){
       const lineHeight=parseFloat(getComputedStyle(code).lineHeight);
       code.scrollTop=Math.max(0,(b.line-2)*lineHeight);
     }
     prevIndex=c.index;
     return
   }
   display(get('millStage'),c.state==='Complete'?'Program complete':pose.stage);
   display(get('millTime'),time(c.elapsed)+' / '+time(duration));
   get('millProgress').value=c.elapsed;
   if(prevIndex!==c.index){
     prevIndex=c.index;
     lines.forEach((row,j)=>{
       const i=c.index+j-1,b=blocks[i];
       row.style.visibility=b?'visible':'hidden';
       if(!b)return;
       display(row.children[0],line(i));display(row.children[1],b.stage);
       display(row.children[2],b.motion?'RAPID':b.rate?'F'+Math.round(b.rate):b.exchange?'ATC':'')
     })
   }
 }
 function key(e){
   if(guest){if(e.key==='Escape')back();return}
   if(c.mode==='mdi'&&(e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();if(!e.repeat)run();return}
   if(e.target===code&&e.key!=='Escape')return;
   if(e.key==='Escape'){exit();return}
   if(e.altKey||e.ctrlKey||e.metaKey||e.target===picker)return;
   if(e.code==='Space'&&e.target.closest('.simPicker'))return;
   if(c.mode==='jog'){
     if(axes.includes(e.key.toUpperCase()))selectAxis(e.key.toUpperCase());
     else if(['ArrowRight','ArrowUp','ArrowLeft','ArrowDown'].includes(e.key)){
       e.preventDefault();jog(['ArrowRight','ArrowUp'].includes(e.key)?1:-1)
     }
   }else if(e.code==='Space'&&!e.repeat){
     e.preventDefault();
     if(c.state==='Running'){c.hold();refresh()}else run()
   }
 }
 get('millExit').setAttribute('aria-label','Return to shop');
 get(focus||'millExit').focus({preventScroll:true});
 return {key,draw,
   get online(){return !!guest},
   get control(){return c},
   get seconds(){return seconds},
   tick(dt){
     seconds+=dt;
     const pose=c.tick(dt);
     v.phase=c.mode==='auto'?c.elapsed/duration:0;
     if(c.state!==statusKey.split('/')[0]||c.mode!=='jog'&&prevIndex!==c.index)v.frameKey=null;
     return pose
   },
   dispose(){
     // Preserve only the practice registers and inputs while browsing.
     // Returning to a running program requires an explicit Cycle start.
     c.hold();
     Object.assign(entry,{code:code.value,seconds,axis,step,rotation});
     guest?.remove();panel.remove();
     if(swiss)v.engine.cut.partition.cover.visible=true;
   }
 }
}
