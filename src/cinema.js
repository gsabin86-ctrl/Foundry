import {filmRecorder} from './film-recorder.js';
import {Color,OrthographicCamera,PerspectiveCamera} from 'three';
import {advanceShot,cinemaPose,itinerary,featuredWorker} from './cinema-path.mjs';
import {crewPose} from './crew-path.mjs';
import {onShift} from './materials.mjs';
import {catalog,tag} from './shop.mjs';

const $=id=>document.getElementById(id);
const two=n=>String(Math.floor(n)).padStart(2,'0');
const stamp=t=>Math.floor(t/60)+':'+two(t%60);

export function cinema({view,icon,exit,hide}){
 const panel=document.createElement('section');
 panel.id='cinemaUI';panel.hidden=true;panel.setAttribute('aria-label','Cinema controls');
 panel.innerHTML=`
 <div class="filmControls">
   <div class="filmTransport">
     <button id="cinemaPrev" aria-label="Previous shot" title="Previous shot (←)">${icon('ArrowLeft')}</button>
     <button id="cinemaPlay"></button>
     <button id="cinemaNext" aria-label="Next shot" title="Next shot (→)">${icon('ArrowRight')}</button>
   </div>
   <label class="filmSelect"><span id="cinemaCount"></span><select id="cinemaShot" aria-label="Camera shot"></select>${icon('ChevronDown')}</label>
   <label class="filmSelect"><span>Production line</span><select id="cinemaLine" aria-label="Production line"></select>${icon('ChevronDown')}</label>
   <div class="filmOptions">
     <button id="cinemaTour">${icon('Waypoints')}Auto tour</button>
     <button id="cinemaRate"></button>
     <button id="cinemaHide" title="Hide controls (H) · Tap the scene to restore" aria-label="Hide cinema controls">${icon('Eye')}</button>
   </div>
 </div>
 <div class="filmTime">
   <button id="cinemaShop"><i></i><span></span></button>
   <input type="range" id="cinemaTime" min="0" max="1000" value="0" aria-label="Shot position">
   <small id="cinemaStamp"></small>
   <button id="cinemaRecord"><i></i><span>Record</span></button>
 </div>
 <small id="cinemaStatus" role="status" hidden></small>`;
 $('stage').append(panel);
 const shot=$('cinemaShot'),machine=$('cinemaLine'),tour=$('cinemaTour'),rate=$('cinemaRate');
 const play=$('cinemaPlay'),time=$('cinemaTime'),shop=$('cinemaShop');
 const camera=new PerspectiveCamera(40,1,.055,450);
 const overhead=new OrthographicCamera(-1,1,1,-1,164,192);
 const background=new Color(0x101922);
 const fade=document.createElement('canvas');
 fade.id='cinemaDissolve';fade.setAttribute('aria-hidden','true');
 let shots,index,line,t,speed,playing,auto,previous,lastShopSpeed,target,transition,worker,pinned;
 const recording=filmRecorder(view,fade,$('cinemaRecord'),$('cinemaStatus'));
 const film={start,stop,render,get active(){return view.cinema===film}};
 function label(button,text){
   button.title=text;button.setAttribute('aria-label',text)
 }
 function setPlay(state){
   playing=state;
   play.innerHTML=icon(playing?'Pause':'Play');
   label(play,(playing?'Pause':'Play')+' camera (Space)')
 }
 function setAuto(state){
   auto=state;tour.setAttribute('aria-pressed',state);
   tour.title=state?'Playing every shot · Click to loop just this shot':'Looping this shot · Click to tour all shots'
 }
 function setRate(n){
   speed=n;rate.textContent=n+'×';
   label(rate,'Camera speed '+n+'× · Change camera speed')
 }
 function syncShot(){
   const s=shots[index];
   line=s.line??line;
   target=null;
   film.subject=view.plan.bays[line]?.id;
   shot.value=s.key;
   const p=view.plan,crew=p.shop.personnel?.workers;
   if(s.key==='machinist'){
     worker=pinned??featuredWorker(p);
     machine.replaceChildren(...crew.map(w=>new Option(w.name,w.id)));
     machine.value=String(worker.id);
     machine.setAttribute('aria-label','Machinist')
   }else{
     worker=null;
     machine.replaceChildren(...p.bays.map((m,i)=>new Option(tag(m)+' · '+catalog[m.kind].title,i)));
     machine.value=String(line);
     machine.setAttribute('aria-label','Production line');
     machine.previousElementSibling.textContent='Production line'
   }
   machine.parentElement.hidden=!machine.length;
   $('cinemaCount').textContent='Shot '+two(index+1)+' / '+two(shots.length)
 }
 function start(id){
   if(film.active)return;
   const p=view.plan;
   shots=itinerary(p);t=0;
   const selected=p.bays.findIndex(m=>m.id===id);
   line=Math.max(0,selected);index=selected<0?0:shots.findIndex(s=>s.line===line);
   shot.replaceChildren(...[...new Map(shots.map(s=>[s.key,s.label]))].map(([k,v])=>new Option(v,k)));
   lastShopSpeed=null;pinned=null;
   setPlay(true);setRate(1);setAuto(true);syncShot();
   // The shot camera never writes Build's yaw, target, zoom or saved layers.
   previous={layers:view.layers,background:view.scene.background};
   view.cinema=film;view.drag=null;view.canvas.style.cursor='';
   view.highlight(null);
   document.body.classList.add('cinematic');panel.hidden=false;
   view.setLayers({filming:true,flow:false,chips:true,air:false,access:false})
   for(const [o,visible] of view.blankShot?.guards||[])o.visible=visible;
   view.scene.background=background;view.taskLight.intensity=0;
   view.resize();view.canvas.focus({preventScroll:true})
 }
 function stop(){
   if(!film.active)return;
   recording.stop();
   transition?.cancel();fade.remove();fade.width=fade.height=1;
   view.cinema=null;film.pose=null;
   document.body.classList.remove('cinematic');panel.hidden=true;
   view.scene.background=previous.background;
   view.roof.visible=false;view.syncPipes();
   if(view.layers!==previous.layers)view.setLayers(previous.layers);
   view.renderer.shadowMap.needsUpdate=true;view.resize()
 }
 function dissolve(){
   if(!film.pose)return;
   // Reuse the last live frame for a short cross dissolve. This needs
   // only one 3D render per frame, even when the two shots are far apart.
   const c=view.canvas;
   fade.width=c.width;fade.height=c.height;
   fade.getContext('2d').drawImage(c,0,0);
   view.el.append(fade);
   transition?.cancel();
   transition=fade.animate([{opacity:1},{opacity:0}],{duration:520,easing:'ease-in-out'});
   transition.onfinish=()=>fade.remove()
 }
 function jump(to){
   dissolve();t=0;index=(to+shots.length)%shots.length;
   syncShot();view.canvas.focus({preventScroll:true})
 }
 function find(key){
   return shots.findIndex(s=>s.key===key&&(s.line===null||s.line===line))
 }
 shot.onchange=()=>{setAuto(false);jump(find(shot.value))};
 machine.onchange=()=>{
   if(worker){
     pinned=view.plan.shop.personnel.workers.find(w=>w.id===+machine.value);
     jump(index);return
   }
   line=+machine.value;
   jump(find(['packing','cell'].includes(shot.value)?shot.value:'line'))
 };
 $('cinemaPrev').onclick=()=>jump(index-1);
 $('cinemaNext').onclick=()=>jump(index+1);
 play.onclick=()=>setPlay(!playing);
 tour.onclick=()=>setAuto(!auto);
 rate.onclick=()=>setRate(speed===1?.5:speed===.5?2:1);
 $('cinemaHide').onclick=hide;
 shop.onclick=()=>$('toggle').click();
 time.oninput=()=>{if(playing)setPlay(false);t=shots[index].seconds*time.value/1000};
 time.onchange=()=>view.canvas.focus({preventScroll:true});
 addEventListener('keydown',e=>{
   if(!film.active||e.ctrlKey||e.metaKey||e.altKey)return;
   if(e.code==='Escape'){exit();return}
   if(e.target.tagName==='SELECT'||e.target===time)return;
   if(e.code==='Space'){if(!e.repeat)setPlay(!playing)}
   else if(e.code==='ArrowLeft'||e.code==='ArrowRight')jump(index+(e.code==='ArrowLeft'?-1:1));
   else return;
   e.preventDefault()
 });
 function updatePanel(){
   if(worker){
     const status=onShift(view.plan.shop)?worker.to!=null?'Walking':worker.dedicated?'Dedicated':'Floater':'Off shift';
     const caption=machine.previousElementSibling;
     if(caption.textContent!==status)caption.textContent=status
   }
   if(view.speed!==lastShopSpeed){
     lastShopSpeed=view.speed;shop.classList.toggle('running',!!view.speed);
     shop.querySelector('span').textContent=view.speed?'Shop '+view.speed+'×':'Shop paused';
     label(shop,view.speed?'Pause shop clock':'Resume shop clock')
   }
   const duration=shots[index].seconds,pos=Math.round(t*1000/duration);
   time.value=pos;time.style.setProperty('--progress',pos/10+'%');
   $('cinemaStamp').textContent=stamp(t)+' / '+stamp(duration)
 }
 function render(dt){
   if(playing){
     const next=advanceShot(shots,index,t,dt*speed,auto);
     if(next.index!==index||next.t<t){dissolve();index=next.index;syncShot()}
     t=next.t
   }
   if(!view.cleanUI)updatePanel();
   const aspect=view.width/view.height;
   if(playing||!target){
     if(worker){
       // During a manual mill cycle the actor moves from the skid to the
       // vise and controls. Follow the actor until the next aisle walk.
       const engine=worker.to==null&&view.engines.get(worker.at);
       const actor=engine&&!engine.m.auto&&(engine.passer?.visible?engine.passer:engine.worker||engine.attendant?.root);
       const spot=actor?.visible?actor.position:crewPose(view.plan,worker);
       if(!target)target={x:spot.x,z:spot.z};
       const k=1-Math.exp(-dt*9);
       target.x+=(spot.x-target.x)*k;
       target.z+=(spot.z-target.z)*k
     }else target=view.truckPose
   }
   const pose=film.pose=cinemaPose(view.plan,shots[index],t,aspect,target,line);
   const {x,y,z,yaw,angle,distance,fov,height,interior=false}=pose;
   const cam=height?overhead:camera;
   if(height){
     cam.top=height/2;cam.bottom=-cam.top;cam.right=cam.top*aspect;cam.left=-cam.right;
     cam.position.set(x,y+distance,z);cam.rotation.set(-Math.PI/2,0,pose.roll)
   }else{
     cam.fov=fov;cam.aspect=aspect;
     const r=distance*Math.cos(angle);
     cam.position.set(x+r*Math.sin(yaw),y+distance*Math.sin(angle),z+r*Math.cos(yaw));
     // The sweep can be tens of metres above a roofless shop. Empty
     // air in front of the lens used to consume most of the depth buffer.
     // Preserve intentional cuts at the pack benches and clear interior views.
     cam.near=pose.foreground?Math.max(.12,distance-pose.foreground):Math.max(.12,cam.position.y-9);
     cam.lookAt(x,y,z)
   }
   cam.updateProjectionMatrix();cam.updateMatrixWorld();
   if(view.roof.visible!==interior){
     view.roof.visible=interior;view.syncPipes();view.renderer.shadowMap.needsUpdate=true
   }
   view.gateQC?.room?.step(Math.min(.087,dt));
   const pixel=(height||2*distance*Math.tan(fov*Math.PI/360))/view.height;
   for(const {cover} of view.engines.values())cover.signal.frame(cam,pixel);
   if(height)view.renderer.render(view.scene,cam);
   else view.finish(view.scene,cam,true,distance,Math.max(1.25,distance*.45));
   view.sound?.frame(view,cam,view.delta,height?pose:null,height||0);
   recording.frame()
 }
 return film
}
