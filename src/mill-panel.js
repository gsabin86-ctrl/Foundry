import {millControl} from './mill-control.mjs';
import {machineSize} from './sizes.mjs';
import {tag} from './shop.mjs';
import {getJob,metals} from './ops.mjs';

const hosted='https://haasvf2-web.vercel.app/';
const project='https://github.com/neka-nat/haasvf2-web';
const axes=['X','Y','Z'];
const mm=n=>(Math.abs(n)<.0005?0:n).toFixed(3);
const line=i=>'N'+String((i+1)*10).padStart(3,'0');
const time=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
const display=(node,value)=>{if(node.textContent!==String(value))node.textContent=value};

// The shop and the off-site practice machine have separate clocks and
// workpieces. Only the explicit online action creates a browsing context.
function openGuest(panel,icon,back,exit){
 const guest=document.createElement('div');
 guest.id='vfGuest';
 guest.innerHTML=`
  <div class="vfBar">
   <button id="vfReturn">${icon('ArrowLeft')} Mill controls</button>
   <div class="vfName"><b>VF-2 simulator</b> <a href="${project}" target="_blank" rel="noopener noreferrer">by neka-nat</a></div>
   <span class="vfScope">Separate practice · Shop paused</span>
   <button id="vfHelp" aria-expanded="false" aria-controls="vfGuide">${icon('CircleHelp')} Guide</button>
   <a href="${hosted}" target="_blank" rel="noopener noreferrer" title="Open simulator in a new tab" aria-label="Open simulator in a new tab">${icon('ArrowUpRight')}</a>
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

export function millPanel(v,icon,exit){
 const {m}=v,c=millControl(m),{blocks,duration}=c.program;
 const panel=document.createElement('section');
 panel.id='millPanel';panel.setAttribute('aria-label','Vertical mill practice');
 const button=(id,text,tip='')=>`<button id="${id}"${tip?' title="'+tip+'"':''}>${text}</button>`;
 const choice=(key,values)=>values.map(value=>`<button data-${key}="${value}">${value}</button>`).join('');
 panel.innerHTML=`
  <div class="millBar">
    ${button('millExit',icon('ArrowLeft')+'<span>Shop floor</span>','Return to shop (Esc)')}
    <strong>${tag(m)} <span>·</span> ${machineSize(m).label}</strong>
    <span class="millScope">${icon('Pause')} Shop paused</span>
    ${button('vfLaunch','<b>Online VF-2</b><span>by neka-nat</span>'+icon('ArrowUpRight'),'Open the external practice simulator inside Foundry · Internet required')}
  </div>
  <div class="millView" role="group" aria-label="Practice camera">
   ${button('millCut',icon('Focus')+' Tool')}${button('millWide',icon('Expand')+' Machine')}${button('millChange',icon('Rotate3d')+' Changer')}
  </div>
  <section class="millDesk" aria-label="Practice controls">
   <div class="millTitle">
    <div><span>Practice · mm</span><b id="millState" role="status"></b></div>
    <small id="millJob"></small>
   </div>
   <div class="millScreen">
    <div class="millCoords" aria-label="Work position in millimetres">${axes.map(a=>`<div><span>${a}</span><b id="mill${a}"></b></div>`).join('')}</div>
    <div class="millMeters">
     <div>Spindle<b><span id="millRPM"></span> rpm</b></div>
     <div>Feed<b><span id="millFeed"></span> mm/min</b></div>
    </div>
    <div id="millTool"></div>
   </div>
   <div class="millModes" role="group" aria-label="Operation mode">
    ${button('millAuto',icon('ClipboardList')+' Program')}${button('millManual',icon('Hand')+' Handle jog')}
   </div>
   <div id="millProgram">
    <div class="millSequence">
     <div class="millBlockTitle"><b id="millStage"></b><span id="millTime" title="Position in the program at the original feed rate"></span></div>
     <progress id="millProgress" aria-label="Program progress" max="${duration}" value="0"></progress>
     <div id="millLines">${[-1,0,1].map(n=>`<div ${n===0?'class="current"':''}><span></span><b></b><small></small></div>`).join('')}</div>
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
     <div role="group" aria-label="Jog increment in millimetres">${choice('step',[.01,.1,1,10])}</div>
    </div>
    <div class="millHand">
      ${button('millMinus',icon('Minus'),'Jog negative (left arrow)')}
      <div id="millWheel" role="slider" tabindex="0" aria-label="Jog handwheel">
        <div></div><b></b>
      </div>
      ${button('millPlus',icon('Plus'),'Jog positive (right arrow)')}
    </div>
    <div class="millJogKeys">${button('millSpin','Spindle on')}${button('millPark',icon('LocateFixed')+' Return to start')}</div>
   </div>
   <p id="millGuide"></p>
  </section>`;
 document.getElementById('cycleUI').append(panel);
 const get=id=>panel.querySelector('#'+id);
 const listen=(id,fn)=>get(id).onclick=fn;
 const pressed=(el,on)=>el.setAttribute('aria-pressed',String(on));
 const job=getJob(m);
 get('millJob').textContent=job[1]+' · '+job[0]+' · '+metals[m.material].name;
 const wheel=get('millWheel'),lines=[...get('millLines').children];
 let guest=null,seconds=0,axis='X',step=1,rotation=0,drag=null;
 let statusKey='',prevIndex=-1;
 const refresh=()=>{v.frameKey=null;statusKey=''};
 const camera=key=>{
   v.service=key==='millChange';v.handoff=false;
   v.engine.cover.sideWall.visible=v.engine.cut.magazineCover.visible=!v.service;
   v.home();
   if(key==='millWide'){v.zoom=.68;v.panY=.26;v.angle=.2;v.yaw=-.15}
   for(const name of ['millCut','millWide','millChange'])pressed(get(name),key===name);
   refresh()
 };
 for(const name of ['millCut','millWide','millChange'])listen(name,()=>camera(name));
 camera('millCut');
 listen('millExit',exit);
 function back(){
   guest.remove();guest=null;panel.hidden=false;refresh();
   get('vfLaunch').focus({preventScroll:true})
 }
 listen('vfLaunch',()=>{
   c.hold();
   if(c.spindleOn&&c.mode==='jog')c.spindle();
   guest=openGuest(panel,icon,back,exit)
 });
 const action=fn=>()=>{fn();refresh()};
 listen('millAuto',action(()=>c.setMode('auto')));
 listen('millManual',action(()=>c.setMode('jog')));
 listen('millRun',action(()=>c.start()));
 listen('millHold',action(()=>c.hold()));
 listen('millReset',action(()=>{seconds=0;c.reset()}));
 listen('millSingle',action(()=>c.single=!c.single));
 get('millRate').oninput=e=>{c.override=+e.target.value/100;refresh()};
 listen('millSpin',action(()=>c.spindle()));
 listen('millPark',action(()=>{rotation=0;c.park()}));
 for(const b of panel.querySelectorAll('[data-axis]'))b.onclick=action(()=>axis=b.dataset.axis);
 for(const b of panel.querySelectorAll('[data-step]'))b.onclick=action(()=>step=+b.dataset.step);
 function jog(ticks){
   if(c.jog(axis,step*ticks)){rotation+=ticks*10;refresh()}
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
   const manual=c.mode==='jog',running=c.state==='Running',done=c.state==='Complete';
   get('millProgram').hidden=manual;get('millJog').hidden=!manual;
   pressed(get('millAuto'),!manual);pressed(get('millManual'),manual);
   get('millManual').disabled=!manual&&c.state!=='Ready';
   get('millRun').disabled=running||done;
   get('millHold').disabled=!running;
   pressed(get('millSingle'),c.single);
   display(get('millPercent'),Math.round(c.override*100)+'%');
   display(get('millState'),manual?(c.spindleOn?'Spindle on':'Manual'):c.state);
   get('millState').classList.toggle('active',running||manual&&c.spindleOn);
   display(get('millGuide'),manual?'Dry jog above stock. Drag the wheel or use − and +.':
     done?'Practice complete. Reset loads a fresh blank. Your shop totals are unchanged.':
     c.state==='Ready'?'Cycle start runs this job on a practice blank. Your live order and stock stay untouched.':
     'Space starts or holds motion. Reset loads a fresh practice blank and enables Handle jog.');
   if(manual){
     for(const b of panel.querySelectorAll('[data-axis]'))pressed(b,b.dataset.axis===axis);
     for(const b of panel.querySelectorAll('[data-step]'))pressed(b,+b.dataset.step===step);
     display(get('millSpin'),c.spindleOn?'Spindle off':'Spindle on');
     pressed(get('millSpin'),c.spindleOn);
     wheel.firstElementChild.style.transform='rotate('+rotation+'deg)';
     display(wheel.lastElementChild,axis+' · '+step+' mm');
     const [lo,hi]=c.limits[axis];
     wheel.setAttribute('aria-valuemin',lo);wheel.setAttribute('aria-valuemax',hi);
     wheel.setAttribute('aria-label',axis+' jog in millimetres')
   }
 }
 function draw(pose){
   const key=[c.state,c.mode,c.spindleOn].join('/');
   if(statusKey!==key){options();statusKey=key}
   for(const a of axes)display(get('mill'+a),mm(pose.axes[a]));
   display(get('millRPM'),Math.round(pose.rpm));
   display(get('millFeed'),Math.round(pose.ipm*25.4));
   display(get('millTool'),pose.tool);
   if(c.mode==='jog'){
     const pos=pose.axes[axis],[lo,hi]=c.limits[axis];
     wheel.setAttribute('aria-valuenow',mm(pos));
     get('millPlus').disabled=pos>=hi-.0001;
     get('millMinus').disabled=pos<=lo+.0001;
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
   if(e.key==='Escape'){exit();return}
   if(e.altKey||e.ctrlKey||e.metaKey)return;
   if(c.mode==='jog'){
     if(axes.includes(e.key.toUpperCase())){axis=e.key.toUpperCase();refresh()}
     else if(['ArrowRight','ArrowUp','ArrowLeft','ArrowDown'].includes(e.key)){
       e.preventDefault();jog(['ArrowRight','ArrowUp'].includes(e.key)?1:-1)
     }
   }else if(e.code==='Space'&&!e.repeat){
     e.preventDefault();
     if(c.state==='Running')c.hold();else c.start();
     refresh()
   }
 }
 get('millExit').setAttribute('aria-label','Return to shop');
 get('millExit').focus({preventScroll:true});
 return {key,draw,
   get online(){return !!guest},
   get seconds(){return seconds},
   tick(dt){
     seconds+=dt;
     const pose=c.tick(dt);
     v.phase=c.elapsed/duration;
     return pose
   },
   dispose(){
     guest?.remove();panel.remove();
     document.body.classList.remove('operating')
   }
 }
}
