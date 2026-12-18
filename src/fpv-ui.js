const svg=paths=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
const quad=svg('<circle cx="6.5" cy="6.5" r="4.5"/><circle cx="17.5" cy="6.5" r="4.5"/><circle cx="6.5" cy="17.5" r="4.5"/><circle cx="17.5" cy="17.5" r="4.5"/><path d="m6.5 6.5 11 11m0-11-11 11"/>');
const eye=svg('<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>');
const restart=svg('<path d="M4 5v6h6M4 11a8 8 0 1 1 2 7"/>');
const back=svg('<path d="m9 5-6 6 6 6M3 11h12a6 6 0 0 1 6 6v2"/>');
const arrow=svg('<path d="M12 3 20 21 12 17 4 21Z" fill="currentColor"/>');
const stick=(id,label)=>`<div class="fpvStick" id="${id}" aria-hidden="true"><span>${label}</span><i></i></div>`;
const clamp=n=>Math.min(1,Math.max(-1,n));
const keys=['KeyW','KeyA','KeyS','KeyD','Space','ShiftLeft','ShiftRight','KeyQ','KeyE','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyF','Escape','KeyR','KeyH'];

export function flightControls({exit,reset,mute}){
 const panel=document.createElement('div');
 panel.id='fpvUI';panel.tabIndex=-1;
 panel.setAttribute('role','region');
 panel.setAttribute('aria-label','Mini Whoop flight controls');
 panel.innerHTML=`
  <div class="fpvBar">
   <div class="fpvCard fpvName">${quad}Mini Whoop<b>FPV</b></div>
   <div class="fpvCard fpvInstruments">
    <span>Alt <b id="fpvHeight"></b> m</span>
    <span>Speed <b id="fpvSpeed"></b> m/s</span>
    <span>Desk <b id="fpvRange"></b> m ${arrow}</span>
   </div>
   <div class="fpvCard fpvActions">
    <button id="fpvReset" title="Relaunch from desk (R)" aria-label="Relaunch from desk" aria-keyshortcuts="R">${restart}</button>
    <button id="fpvMute" aria-label="Mute shop audio" aria-keyshortcuts="M"></button>
    <button id="fpvHide" title="Hide controls (H) · Tap the scene to restore" aria-label="Hide flight controls" aria-keyshortcuts="H">${eye}</button>
    <button id="fpvExit" title="Return to desk (Esc)" aria-label="Return to desk" aria-keyshortcuts="Escape">${back}Return<span> to desk</span></button>
   </div>
  </div>
  <div class="fpvAim" aria-hidden="true"><i></i></div>
  <span class="fpvCard" id="fpvStatus" role="status"></span>
  <div class="fpvCard fpvKeyboard">
   <span><kbd>WASD</kbd> Move</span><span><kbd>Space</kbd> Rise</span><span><kbd>Shift</kbd> Descend</span>
   <span><kbd>Q</kbd><kbd>E</kbd> Turn</span><span>Drag to look</span><span><kbd>F</kbd> Boost</span><span><kbd>Esc</kbd> Return</span>
  </div>
  <div class="fpvTouch">
   ${stick('fpvLeft','Turn · Lift')}${stick('fpvRight','Move')}
   <span class="fpvCard">Drag to look</span>
  </div>`;
 document.body.append(panel);
 panel.focus({preventScroll:true});
 const find=s=>panel.querySelector(s);
 const height=find('#fpvHeight'),speed=find('#fpvSpeed'),range=find('#fpvRange'),bearing=find('.fpvInstruments svg'),status=find('#fpvStatus');
 const held=new Set(),left={el:find('#fpvLeft')},right={el:find('#fpvRight')};
 const controller=new AbortController(),signal=controller.signal;
 let look=null,lookX=0,lookY=0,home=null,muted;
 const sound=find('#fpvMute');
 if(mute){
   // Share the shop speaker glyph, without opening the volume popover.
   sound.append(document.querySelector('#mode [data-sound] svg').cloneNode(true));
   sound.onclick=()=>mute()
 }else sound.hidden=true;
 function center(s){
   s.id=null;s.x=s.y=0;
   s.el.lastElementChild.style.transform='';
   s.el.classList.remove('held')
 }
 function clear(){
   held.clear();look=null;lookX=lookY=0;
   center(left);center(right)
 }
 clear();
 function relaunch(){clear();home=null;reset()}
 function toggle(){
   panel.classList.toggle('immersive');
   panel.focus({preventScroll:true})
 }
 find('#fpvExit').onclick=exit;
 find('#fpvReset').onclick=relaunch;
 find('#fpvHide').onclick=toggle;
 window.addEventListener('keydown',e=>{
   if(e.altKey||e.metaKey||e.ctrlKey||!keys.includes(e.code))return;
   e.preventDefault();e.stopImmediatePropagation();
   if(e.repeat)return;
   if(e.code==='Escape')exit();
   else if(e.code==='KeyR')relaunch();
   else if(e.code==='KeyH')toggle();
   else held.add(e.code)
 },{signal,capture:true});
 window.addEventListener('keyup',e=>held.delete(e.code),{signal,capture:true});
 window.addEventListener('blur',clear,{signal});
 window.addEventListener('resize',clear,{signal});
 document.addEventListener('visibilitychange',clear,{signal});

 // Mode 2 sticks. Each thumb owns its pointer until release, even outside its pad.
 function steer(s,e){
   const x=(e.clientX-s.cx)/s.radius,y=(s.cy-e.clientY)/s.radius;
   const dist=Math.hypot(x,y),scale=dist>.08?Math.min(1,(dist-.08)/.92)/dist:0;
   s.x=x*scale;s.y=y*scale;
   s.el.lastElementChild.style.transform=`translate(${s.x*s.radius}px,${-s.y*s.radius}px)`
 }
 panel.oncontextmenu=e=>e.preventDefault();
 panel.onpointerdown=e=>{
   if(e.target.closest('button')||e.button!==0)return;
   const s=left.el.contains(e.target)?left:right.el.contains(e.target)?right:null;
   if(s){
     if(s.id!==null)return;
     const r=s.el.getBoundingClientRect();
     s.cx=r.x+r.width/2;s.cy=r.y+r.height/2;s.radius=.36*r.width;
     s.id=e.pointerId;s.el.classList.add('held');steer(s,e)
   }else{
     if(look)return;
     look={id:e.pointerId,x:e.clientX,y:e.clientY,tap:true,scale:Math.PI/Math.max(360,Math.min(panel.clientWidth,panel.clientHeight))}
   }
   panel.setPointerCapture(e.pointerId);
   e.preventDefault()
 };
 panel.onpointermove=e=>{
   if(left.id===e.pointerId)steer(left,e);
   else if(right.id===e.pointerId)steer(right,e);
   else if(look?.id===e.pointerId){
     const dx=e.clientX-look.x,dy=e.clientY-look.y;
     if(look.tap&&Math.hypot(dx,dy)<4)return;
     look.tap=false;look.x=e.clientX;look.y=e.clientY;
     lookX+=dx*look.scale;lookY-=dy*look.scale
   }
 };
 panel.onpointerup=panel.onpointercancel=panel.onlostpointercapture=e=>{
   if(e.pointerId===left.id)center(left);
   if(e.pointerId===right.id)center(right);
   if(e.pointerId===look?.id){
     if(e.type==='pointerup'&&look.tap&&panel.classList.contains('immersive'))toggle();
     look=null
   }
 };
 const axis=(plus,minus)=>Number(held.has(plus))-Number(held.has(minus));
 function read(){
   const input={
     forward:clamp(right.y+axis('KeyW','KeyS')),right:clamp(right.x+axis('KeyD','KeyA')),
     up:clamp(left.y+Number(held.has('Space'))-Number(held.has('ShiftLeft')||held.has('ShiftRight'))),
     yaw:clamp(left.x+axis('KeyE','KeyQ')+axis('ArrowRight','ArrowLeft')),
     pitch:axis('ArrowUp','ArrowDown'),boost:held.has('KeyF'),lookX,lookY
   };
   lookX=lookY=0;
   return input
 }
 function set(el,text){if(el.textContent!==text)el.textContent=text}
 function update(flight){
   const {x,y,z,yaw}=flight;
   home??={x,z};
   if(panel.classList.contains('immersive'))return;
   const off=document.body.classList.contains('soundOff');
   if(off!==muted){
     muted=off;sound.setAttribute('aria-pressed',off);
     sound.title=off?'Unmute shop audio (M)':'Mute shop audio (M)';
     sound.setAttribute('aria-label',sound.title)
   }
   set(height,y.toFixed(1));set(speed,flight.speed.toFixed(1));set(range,flight.range.toFixed(1));
   const dx=home.x-x,dz=home.z-z;
   bearing.style.visibility=dx*dx+dz*dz<.25?'hidden':'visible';
   bearing.style.transform=`rotate(${Math.atan2(dx,-dz)-yaw}rad)`;
   const near=flight.bump>.2;
   panel.classList.toggle('contact',near);
   set(status,flight.launching?'Taking off':near?'Obstacle':'')
 }
 return {read,update,dispose(){controller.abort();panel.remove()}}
}
