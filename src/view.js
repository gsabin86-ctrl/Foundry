import {pickBox,shopTargets,hoverDisplay,cardLabel} from './picking.js';
import {highPressure} from './high-pressure.js';
import {pumpBounds} from './pump-layout.mjs';
import {outfeedPockets} from './rail.mjs';
import {exchangeSeconds,pieceRoute} from './outfeed.mjs';
import {hallLighting} from './night.js';
import {warmupSeconds,warmRemaining} from './shift.mjs';
import {machineState,spindleStart} from './machine-state.mjs';
import {warehouseRack} from './warehouse-rack.js';
import {handCall} from './cell-pass.mjs';
import {warehouseColumns,warehouseSpot,rackPitch,rackCode} from './warehouse-layout.mjs';
import {storageTrip} from './warehouse.mjs';
import {cartCrew} from './materials.mjs';
import {frameBarTrip,updateBlanks,closeBlanks,watchBlanks} from './blank-watch.js';
import {placeTools,showTools,closeTools,toolMotion} from './tool-stations.js';
import {qcActive} from './qc.mjs';
import {gateZ} from './quality.js';
import {stagingPads,packingCount,outsourceActive,manualStaging} from './shipping.mjs';
import {fleet,sackYard} from './freight.mjs';
function footprint(p){
 const f=p.shop.freight;
 return [p.width,f.binSlots.join(','),f.pads,sackYard(p),qcActive(p),stagingPads(p),packingCount(p),outsourceActive(p),manualStaging(p.shop.shipping),p.bays.filter(swissRobot).map(m=>m.id).join(',')].join('|')
}
import {attendants} from './attend.js';
import {workerFor} from './shift-roster.mjs';
import {track,processShot,aisleShot} from './tracking.js';
import {finishStaffed,isQC,metals} from './ops.mjs';
import {closeFinish} from './finish.js';
import {shopReflections} from './studio.js';
import {milling} from './milling.js';
import {waterjet} from './waterjet.js';
import {turning} from './turning.js';
import {magazineBed} from './cabinetry.js';
import {swissFeeder} from './swiss-workholding.mjs';
import {productionBoard} from './board.js';
import {guarding,bounds} from './cells.js';
import {finalGate} from './dock.js';
import {available} from './shipping.mjs';
import {onDeck,countSacks,maxSacks,schedule} from './freight.mjs';
import {stations} from './stations.js';
import {packingSpot,packZ,deliveryRuns} from './pack-layout.mjs';
import {cellRollers,sampleX} from './cart-floor.mjs';
import {liftClear} from './lift-pose.mjs';
import {roundStation} from './crew-path.mjs';
import {servicePanel,servicePole} from './utility-layout.mjs';
import {roundStock,rackX,rackZ,sawBay,millDock} from './drive.mjs';
import {blankCartPosition} from './mill-dock.js';
import {palletLayout} from './transfer.mjs';
import {routePlan} from './process-route.mjs';
import {robotCell,handLoading,millTender,swissRobot} from './handling.mjs';
import {detailPass} from './detail.js';
import {apronBounds} from './apron.mjs';
import {stageX,waste,routeLine,vendor} from './routes.js';
import {services,airX,airZ,drums} from './amenities.js';
import {active,capacity,hours,advance} from './ops.mjs';
import * as T from 'three';
import {person} from './people.js';
import {retint,Parts,release,body,cell,clearLabels} from './models.js';
import {factory,slab,lines,walkRoof,bayMark} from './factory.js';
import {catalog,installed,tag,mx,ft,out,pitch,center,report} from './shop.mjs';
const V=T.Vector3,pi=Math.PI,clamp=T.MathUtils.clamp;
function touchPair(touches){
 const [a,b]=touches.values();
 return {x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2,
   gap:Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))}
}
const previewFit=(v,aspect)=>Math.max(1,(v.robot?1.365:v.machine?1.29:1.03)/aspect);
// Stay on the plate while cutting. A dry positioning move can cross the
// entire tank, so follow the nozzle in Jog and MDI unless in machine view.
function jetShot(v,pose,aspect){
 if(v.enclosure||v.jetWide){
   v.target.set(mx,v.practice?1.16:.98,v.z);
   return {height:Math.max(v.practice?4.25:5.45,5.92/aspect)/previewFit(v,aspect),
     tilt:.465-v.angleHome,yaw:.31-v.yawHome,wide:true}
 }
 const [x,y,z]=inside.jet;
 if(v.practice&&v.practice.control.mode!=='auto'){
   v.target.set(mx+x+pose.x*.001,y+pose.z*.001,v.z+z-pose.y*.001)
 }else v.target.set(mx+x,y,v.z+z);
 return {inside:true}
}
const noKey=e=>['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName);
// Lens presets share a focal point with the work envelope. Use the same
// framing on a phone by fitting the width when it is the limiting axis.
const inside={
 jet:[-.25,.988,.68,.34,.58,.47],
 swiss:[-.19,1.247,0,.934,.407,.414],
 turn:[-.16,1.238,0,1.02,.138,.305],
 mill:[-.133,1.087,.024,.54,.372,.34],
 five:[-.133,1.175,.024,.56,.421,.61]
};
function lens(m,j,z){
 const {d,h}=installed(m);
 if(m.kind==='jet'&&j===-2)return [mx,.98,z,5.45,.465,.31];
 if(j===-3)return [mx,1.25,z,2.465,0,0];
 if(j===-2)return [mx-.125,h*.483+.11,z+d*.162,(h+(roundStock(m)?.48:.61))*1.548,.166,-.325];
 if(j===-1){
   const [x,y,dz,...settings]=inside[m.kind];
   return [mx+x,y,z+dz,...settings]
 }
 if(!isQC(m.route[j]))return [stageX(j,m.route.length,m),1.261,z+(finishStaffed(m,j)?.62:.045),2.437,.307,finishStaffed(m,j)?.852:.353];
 return [stageX(j,m.route.length,m),1.358,z,1.49,.36,.235]
}
// The magazine and exchange view share the exact live pose. Fit between
// the readout and scrubber, with a lateral offset on wide screens.
function changerShot(v,width,height,aspect){
 const {enclosure:side,handoff,engine}=v,short=height<=590;
 const beside=short||width>945&&aspect>1.29;
 const edge=v.practice?0:short?Math.min(328,width*.4):beside?462:0;
 const reserved=v.practice?34:short?194:beside?282:476;
 const viewport=Math.max(short?145:210,height-reserved),fit=previewFit(v,aspect);
 const [span,rise,minimum,x,y]=side?[1.63,1.48,1.82,-installed(v.m).w/2+.19,.407]:
    handoff?[1.075,.52,.73,-.492,.089]:[1.48,1.19,1.57,-.54,.363];
 const frame=Math.max(minimum,span*height/(width-edge)/fit,rise*height/viewport/fit);
 v.target.set(mx+x,engine.cut.changerY+y,v.z+.024);
 return {inside:!side,height:frame,offsetX:-.47*edge,offsetY:v.practice?0:short?30:beside?61:-46,
   lamp:side?[-.72,.43,-.34]:handoff?[-.036,-.28,.57]:[-.652,.41,.578]}
}
export class View{
 constructor(el,onSelect,onDrop,leave,feedback){
  this.el=el;this.onSelect=onSelect;this.onDrop=onDrop;this.feedback=feedback;
  this.scene=new T.Scene();this.buildCamera=new T.OrthographicCamera(-1,1,1,-1,.1,470);
  this.player=new T.PerspectiveCamera(68,1,.105,310);
  this.renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance',preserveDrawingBuffer:true});
  this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.75));this.renderer.outputColorSpace=T.SRGBColorSpace;
  this.renderer.toneMapping=T.NeutralToneMapping;this.renderer.toneMappingExposure=1.075;
  this.finish=closeFinish(this.renderer);
  this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap;this.renderer.shadowMap.autoUpdate=false;
  this.canvas=this.renderer.domElement;this.canvas.setAttribute('aria-label','Interactive 3D shop floor');this.canvas.tabIndex=0;
  el.prepend(this.canvas);
  this.hover=hoverDisplay(this.scene,el);
  this.scene.environment=shopReflections(this.renderer);
  this.closeCamera=new T.PerspectiveCamera(37,1,.04,10);
  const task=this.taskLight=new T.PointLight(0xe5f6ff,0,3.5,1.55);
  this.scene.add(task);
  this.scene.add(this.sky=new T.HemisphereLight(0xf6fbff,0xd6e2f5,1.85));
  const sun=this.sun=new T.DirectionalLight(0xfff3df,2.025);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
  sun.shadow.bias=-.00038;sun.shadow.normalBias=.025;
  this.scene.add(sun);
  const fill=this.fill=new T.DirectionalLight(0xb4d8ff,.76);fill.position.set(6,4,-7);this.scene.add(fill);
  this.layers={flow:false,chips:true,access:false,air:false};this.time=1;this.speed=1;this.yaw=.267;this.angle=.682;this.target=new V(0,.48,0);this.scale=1;
  this.look=.05;this.dip=-.117;this.held={};this.armPhases=new Map();this.sim=[];this.ray=new T.Raycaster();
  this.clock=null;this.walk=false;this.touchPan=false;
  const touches=new Map(),tapRadius=5;
  let pair=null;
  // Measure both contacts from a fixed starting pose. Pointer events arrive
  // one finger at a time, including when both fingers move in parallel.
  const beginPair=()=>{
    this.drag=null;pair=null;
    if(touches.size!==2)return;
    const start=touchPair(touches);
    if(this.study){
      const {zoom,panX,panY}=this.study;
      pair={...start,study:this.study,zoom,panX,panY}
    }else{
      this.camera();
      pair={...start,scale:this.scale,span:this.span,anchor:this.floorPoint(start.x,start.y)}
    }
  };
  const release=e=>{
    if(this.drag?.id===e.pointerId)this.drag=null;
    if(touches.delete(e.pointerId)){
      pair=null;
      // Lifting one finger must never turn the remaining finger into
      // a tap or an orbit. A third contact can leave a fresh pair.
      if(touches.size===2&&!this.walk&&!this.cinema)beginPair()
    }
  };
  const cancelGesture=()=>{touches.clear();pair=null;this.drag=null};
  this.canvas.addEventListener('pointerdown',e=>{
    if(this.fpv||this.cinema||e.button>2)return;
    this.highlight(null);
    const touch=e.pointerType==='touch';
    if(!this.study){
      this.trayFollow=null;this.rounds=false;this.following=false;
      this.canvas.focus({preventScroll:true})
    }
    this.canvas.setPointerCapture(e.pointerId);
    if(touch&&!this.walk){
      touches.set(e.pointerId,e);
      if(touches.size>1){beginPair();return}
    }
    const pan=e.shiftKey||e.button>0||(touch&&this.touchPan&&!this.study&&!this.walk);
    // Keep the person or load that was under the pointer at press time.
    // A drag or multi-touch gesture cancels selection on release.
    const pick=!this.cleanUI&&!this.study&&(touch||!pan);
    const choice=pick?this.pick(e.clientX,e.clientY,touch)?.target.id:null;
    this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,pan,dist:0,study:this.study,choice}
  });
  this.canvas.addEventListener('pointermove',e=>{
    if(this.fpv||this.cinema)return;
    if(touches.has(e.pointerId)){
      touches.set(e.pointerId,e);
      if(touches.size>1){
        if(!pair||this.walk)return;
        const {x,y,gap}=touchPair(touches);
        const factor=gap/pair.gap;
        if(this.study&&this.study===pair.study){
          const v=this.study,r=this.canvas.getBoundingClientRect(),k=previewFit(v,this.width/this.height)/this.height;
          const cx=r.left+r.width/2,cy=r.top+r.height/2;
          v.zoom=clamp(pair.zoom*factor,.65,3.1);
          v.panX=clamp(pair.panX+k*((pair.x-cx)/pair.zoom-(x-cx)/v.zoom),-.56,.56);
          v.panY=clamp(pair.panY-k*((pair.y-cy)/pair.zoom-(y-cy)/v.zoom),-.46,.46)
        }else if(!this.study&&!pair.study)this.zoom(factor,x,y,pair);
        return
      }
    }
    const d=this.drag;
    if(!d){
      if(!this.study&&!this.cleanUI&&e.pointerType!=='touch')this.highlight({x:e.clientX,y:e.clientY,time:-Infinity});
      return
    }
    if(d.id!==e.pointerId||d.study!==this.study)return;
    const dx=e.clientX-d.x,dy=e.clientY-d.y;
    const distance=Math.hypot(dx,dy);
    // Keep the original press point until a Build drag actually begins.
    // A slightly unsteady tap must not both move the view and select a bay.
    if(!this.study&&!d.dist&&distance<=tapRadius)return;
    d.x=e.clientX;d.y=e.clientY;d.dist+=distance;
    if(this.study){
      const v=this.study;
      if(d.pan){
        const k=1/(this.height*v.zoom);
        v.panX=clamp(v.panX-dx*k,-.56,.56);v.panY=clamp(v.panY+dy*k,-.46,.46)
      }else{
        const magazine=v.service&&v.engine.cut.findChange;
        v.yaw=clamp(v.yaw-dx*.006,magazine?-2.45:-.95,.95);
        v.angle=clamp(v.angle+dy*.005,magazine||v.gang?-.38:v.robot?-.32:.035,1.21)
      }
    }else if(this.walk){this.look-=dx*.0053;this.dip=clamp(this.dip-dy*.0053,-1.25,1.24)}
    else if(d.pan){
      const a=this.yaw,k=this.span/this.width;
      this.target.x-=k*(dx*Math.cos(a)+dy*Math.sin(a)/Math.sin(this.angle));
      this.target.z+=k*(dx*Math.sin(a)-dy*Math.cos(a)/Math.sin(this.angle));
      this.confine()
    }else{this.yaw-=dx*.006;this.angle=clamp(this.angle+dy*.005,.207,1.569)}
  });
  this.canvas.addEventListener('pointerup',e=>{
   const d=this.drag;release(e);
   if(this.fpv||this.cinema||this.cleanUI||this.study||!d||d.study||d.id!==e.pointerId||d.dist>tapRadius||(d.pan&&e.pointerType!=='touch'))return;
   if(d.choice?.door!=null){this.onHead(d.choice.door);return}
   if(d.choice!=null||!this.walk)this.onSelect(d.choice??null)
  });
  this.canvas.addEventListener('pointercancel',release);
  this.canvas.addEventListener('lostpointercapture',release);
  // Don't charge the next visible frame for time hidden, or resume stale gestures.
  document.addEventListener('visibilitychange',()=>{this.clock=null;cancelGesture()});
  this.canvas.addEventListener('pointerleave',()=>this.highlight(null));
  this.canvas.addEventListener('contextmenu',e=>e.preventDefault());
  this.canvas.addEventListener('wheel',e=>{e.preventDefault();if(this.fpv||this.cinema)return;if(this.study){this.study.zoom=clamp(this.study.zoom*Math.exp(-e.deltaY*.0016),.65,3.1);return}if(!this.walk)this.zoom(Math.exp(-clamp(e.deltaY,-150,150)*.00172),e.clientX,e.clientY)},{passive:false});
  addEventListener('keydown',e=>{
    if(this.fpv||noKey(e)||document.querySelector('dialog[open]'))return;
    if(e.code==='Escape'&&this.walk){e.stopImmediatePropagation();leave();return}
    if(this.walk&&['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','ShiftLeft','ShiftRight'].includes(e.code)){
     e.preventDefault();this.held[e.code]=true
    }
  });
  addEventListener('keyup',e=>delete this.held[e.code]);addEventListener('blur',()=>{this.held={};cancelGesture()});
  new ResizeObserver(()=>this.resize()).observe(el);
  this.lighting=hallLighting(this);
  this.resize();this.thumbnails();this.theme();
  this.roof=null;
  requestAnimationFrame(t=>this.render(t))
 }
 theme(){
  this.dark=document.documentElement.dataset.theme==='dark';
  if(this.plan){retint(this.world,this.dark);this.surface();this.renderer.shadowMap.needsUpdate=true}
  this.lighting.update(true)
 }
 thumbnails(){
   const obj=new T.Group();this.scene.add(obj);
   const cam=new T.OrthographicCamera(-2.76,2.76,1.91,-1.91,.1,40);
   this.sun.position.set(-7,13,7);this.renderer.shadowMap.enabled=false;
   this.renderer.setSize(260,180,false);
   for(const kind in catalog){
    const b=new Parts(),d=catalog[kind];
    const m=kind==='jet'?waterjet({kind,job:0,material:1,id:0,auto:false}).root:(body(b,{kind}),b.done());obj.add(m);
    cam.zoom=3.42/(d.h*.83+d.d*.371+.55);cam.updateProjectionMatrix();cam.position.set(4.64,4.89,8.93);cam.lookAt(0,d.h*.521,0);
    this.renderer.render(this.scene,cam);
    d.image=this.canvas.toDataURL();release(m)
   }
   const pump=new Parts(),machine={kind:'swiss'},skid=pumpBounds(machine);
   highPressure(pump.at(-skid.x,-skid.z),machine);
   const model=pump.done();obj.add(model);
   cam.zoom=2.6;cam.updateProjectionMatrix();cam.position.set(-3.6,4.7,-8);cam.lookAt(0,.61,0);
   this.renderer.render(this.scene,cam);this.pumpImage=this.canvas.toDataURL();release(model);
   obj.removeFromParent();
   this.renderer.shadowMap.enabled=true;this.resize()
 }
 resize(){
  this.width=Math.max(1,this.el.clientWidth);this.height=Math.max(1,this.el.clientHeight);
  this.renderer.setSize(this.width,this.height,false);
  this.player.aspect=this.width/this.height;this.player.updateProjectionMatrix()
 }
 confine(){
  const a=this.site;
  this.target.x=clamp(this.target.x,a.west,a.east);
  this.target.z=clamp(this.target.z,a.north,a.south)
 }
 fit(top=false){
  closeBlanks(this);closeTools(this);
  this.trayFollow=null;this.rounds=false;this.following=false;this.target.set(0,.5,(this.site.north+this.site.south)/2);this.yaw=top?0:this.width/this.height<.78&&this.D<this.W+20?1.419:.308;this.angle=top?1.569:.792;this.scale=1
 }
 zoom(k,x,y,start=this){
   this.trayFollow=null;this.rounds=false;this.following=false;
   // Keep the same point on the floor beneath the moving midpoint.
   const before=start.anchor??(x!=null?this.floorPoint(x,y):null);
   this.scale=clamp(start.scale*k,Math.min(.64,start.scale),Math.max(3.6,this.D/6,start.scale*start.span/1.06));
   if(before){
     this.camera();
     const after=this.floorPoint(x,y);
     if(after)this.target.add(before.clone().sub(after));
     this.confine()
   }
 }
 floorSpan(){
  const s=Math.abs(Math.sin(this.yaw)),co=Math.abs(Math.cos(this.yaw));
  const a=this.site,bound=a.south-a.north,width=a.east-a.west;
  const w=co*width+s*bound,d=(bound*co+width*s)*Math.sin(this.angle)+4*Math.cos(this.angle);
  return Math.max(w*1.057,d*this.width/this.height/Math.max(.52,1-145/this.height))/this.scale
 }
 camera(){
  if(this.walk){
   this.player.rotation.order='YXZ';this.player.rotation.set(this.dip,this.look,0);
   this.player.updateMatrixWorld();return this.player
  }
  const c=this.buildCamera,q=this.width/this.height;
  this.span=this.floorSpan();
  // A close view from the infeed side looks through the north wall.
  // Cut away foreground structure at the edge of the station.
  // Reserve depth for the site and arriving trucks, keeping tiny layers
  // of detail apart. The explicit close-ups below can cut further in.
  // Use a stable span throughout a pan, including at the edges of the site.
  const range=Math.hypot(this.site.east-this.site.west,this.site.south-this.site.north+24);
  const reach=range*Math.cos(this.angle)+16;
  c.near=Math.max(.1,188-reach);c.far=188+reach;this.taskLight.intensity=0;
  // Keep the chip yard and its door out of the close-up along the rack.
  if(this.plan&&!this.following&&this.scale>1.4){
    const panel=servicePanel(this.plan);
    if(this.span<Math.max(7,5.2*q)&&Math.hypot(this.target.x-panel.x,this.target.z-panel.z)<.95){
      // Cut away the near side of the QC room when reading the breakers.
      c.near=185.21;
      this.taskLight.position.set(panel.x+.4,2.08,panel.z+.89);this.taskLight.intensity=.83
    }
    const {x,z}=warehouseSpot(this.plan,0),mid=x-(warehouseColumns(this.plan)-1)*rackPitch/2;
    if(Math.abs(this.target.z-z-.1)<.32&&Math.abs(this.target.x-mid)<.35){
      c.near=188-3.85;this.taskLight.position.set(mid,2.18,z+1.1);this.taskLight.intensity=.62
    }
  }
  if(this.plan&&this.span<=Math.max(6,3.9*q)){
    for(let i=outsourceActive(this.plan)?-1:0;i<packingCount(this.plan);i++){
      const {x,z}=packingSpot(this.plan,i);
      if(Math.hypot(x-this.target.x,z-this.target.z)<1.22){
        c.near=186.86;this.taskLight.position.set(x,2.05,z-.22);this.taskLight.intensity=1.02;break
      }
    }
  }
  if(this.blankShot){
    const {x,z,mill,bar}=this.blankShot;
    c.near=188-(this.blankShot.infeed?this.blankShot.vise?1.398:5.12:bar?4.17:mill?3.36:3.28);
    this.taskLight.position.set(x+(mill?-.9:.96),2.14,z+.2);this.taskLight.intensity=1.26
  }
  if(this.toolShot&&this.span<Math.max(7,4.3*q)){
   const {x,z,yaw,type}=this.toolShot.spot;
   const crib=type==='crib';
   c.near=188-(crib?2.94:1.16);
   this.taskLight.position.set(x+Math.sin(yaw)*.67,crib?2.45:1.96,z+Math.cos(yaw)*.67);
   this.taskLight.intensity=crib?1.27:.91
  }
  // Look over the new screens during a close-up of a moving Swiss tray.
  if(this.trayFollow)c.near=186.6;
  this.taskLight.intensity*=1-this.scene.userData.night;
  c.left=-this.span/2;c.right=this.span/2;
  const offset=.019*clamp((1.56-this.angle)/.12,0,1)*clamp((this.span/this.width-.033)/.02,0,1);
  c.top=this.span*(.5+offset)/q;c.bottom=this.span*(offset-.5)/q;c.updateProjectionMatrix();
  c.position.copy(this.target).add(new V(Math.sin(this.yaw)*Math.cos(this.angle),Math.sin(this.angle),Math.cos(this.yaw)*Math.cos(this.angle)).multiplyScalar(188));
  c.lookAt(this.target);c.updateMatrixWorld();return c
 }
 screen(x,y,camera=this.buildCamera){
   const r=this.canvas.getBoundingClientRect();
   this.ray.setFromCamera(new T.Vector2(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height),camera);
   return this.ray.ray
 }
 floorPoint(x,y){return this.screen(x,y).intersectPlane(new T.Plane(new V(0,1,0),0),new V())}
 index(x,y){
   const hit=this.floorPoint(x,y);
   if(!hit)return this.plan.bays.length;
   return clamp(Math.round((hit.z+this.D/2-pitch)/pitch),0,this.plan.bays.length)
 }
 pick(x,y,touch=false){
   const camera=this.walk?this.player:this.buildCamera,ray=this.screen(x,y,camera);
   if(!this.walk&&camera.near>1)ray.recast(camera.near);
   const reach=this.walk?.015:Math.min(touch?.16:.065,(touch?6:2)*this.span/this.width);
   const hit=this.targets.hit(ray,reach,this.walk);
   if(this.walk&&!hit?.target.worker){
     const engine=this.nearHead(),hinge=engine?.cover.hatch.hinge;
     if(hinge&&(!hit||hit.target.id===engine.m.id)&&this.ray.intersectObject(hinge,true).length){
       const box=new T.Box3().setFromObject(hinge);
       return {target:{box,id:{door:engine.m.id},label:tag(engine.m)+' · Headstock door'}}
     }
   }
   return hit
 }
 highlight(pointer){
   this.pointer=pointer;
   if(!pointer){
     this.hover.hide();this.canvas.style.cursor='';
     if(this.hoverBox)this.hoverBox.visible=false
   }
 }
 hoverAt(t){
   if(!this.pointer)return;
   if(this.cinema||this.cleanUI||this.study||this.drag||document.querySelector('dialog[open]')){this.highlight(null);return}
   if(t-this.pointer.time<33)return;
   this.pointer.time=t;
   const {x,y}=this.pointer,hit=this.pick(x,y);
   this.canvas.style.cursor=hit?'pointer':'grab';
   this.hoverBox.visible=false;
   if(!hit){this.hover.hide();return}
   const {id,label}=hit.target;
   const i=typeof id==='number'?this.plan.bays.findIndex(m=>m.id===id):-1;
   if(i!==-1&&id!==this.selection&&!this.walk){
     this.hoverBox.position.set(-.64,.033,center(this.plan,i));this.hoverBox.visible=true
   }
   const m=this.plan.bays[i];
   const name=typeof label==='function'?label():label;
   const title=name||(m?tag(m)+' · '+catalog[m.kind].title:cardLabel(id));
   const r=this.canvas.getBoundingClientRect();
   this.hover.show(hit,title,x-r.left,y-r.top)
 }
 syncPipes(){
   const inside=this.walk||!!this.fpv||!!this.cinema?.pose?.interior;
   this.pipes.visible=!this.study&&(inside||this.layers.air);
   for(const [key,group] of Object.entries(this.pipes.networks)){
     group.visible=!this.layers.air||!this.layers.trace||this.layers.trace===key;
     if(group.hangers)group.hangers.visible=inside
   }
 }
 serviceView(exterior=false){
   const {x,z}=servicePanel(this.plan);
   if(exterior)this.frameArea(x+2.369,2.835,z-4.082,Math.max(9.054,9.482*this.width/this.height),.169,Math.PI+.668);
   else this.frameArea(x+.292,1.57,z+.026,Math.max(3.8,4.075*this.width/this.height),.236,.31)
 }
 dropView(drop){
   if(drop.reserved)return this.serviceView();
   this.frameArea(drop.x,Math.max(2.59,drop.y+.5),drop.z,Math.max(6.84,5.91*this.width/this.height),.518,-.69)
 }
 setLayers(layers){
  this.layers=layers;this.yard.visible=true;this.surface();this.syncPipes();
  for(const hit of this.hits)if(hit.pad)hit.box=layers.flow?hit.pad:hit.labelBox;
  this.delta=0;this.shifts.forEach(o=>o.visible=layers.flow);this.sim.forEach(f=>f(this.time));
  this.renderer.shadowMap.needsUpdate=true
 }
 surface(){
  this.lighting.invalidate();
  if(this.floor)release(this.floor);
  this.floor=slab(this.plan,this.layers,this.cinema||this.fpv?null:this.selection);this.world.add(this.floor)
 }
 select(id){
  if(id!=null){closeTools(this);closeBlanks(this)}
  if(id===this.selection)return;
  this.selection=id;this.highlight(null);this.surface()
 }
 // Use the same roller runs for rendering and first-person collision.
 reset(p,selected,fit=false,delta=0){
   const blanks=!fit&&selected==null&&this.blankShot;
   closeBlanks(this);
   const shot=!fit&&selected==null&&this.toolShot;
   closeTools(this);
   if(this.plan!==p)this.trayFollow=null;
   this.modules=footprint(p);this.plan=p;this.selection=selected;this.samples={};this.doors=[];this.engines=new Map();this.tenders=new Map();this.guardScreens=new Map();this.delta=delta;
   this.highlight(null);this.hits=[];this.walls=[];this.flightWalls=[];this.sim=[];this.conveyors=null;this.shifts=[];
   this.lighting.restore();
   if(this.world)release(this.world);
   this.floor=null;clearLabels();this.world=new T.Group();this.scene.add(this.world);
   const W=p.width*ft,D=p.depth*ft,back=-D/2+pitch/2,over=report(p).left<0;
   const resized=!fit&&this.D&&(D!==this.D||W!==this.W);
   // Bays are measured from Receiving. Keep that origin and the world
   // distance per pixel stable when the far end of the building changes.
   const span=resized&&this.floorSpan();
   if(resized)this.target.z+=(this.D-D)/2;
   this.W=W;this.D=D;
   this.site=apronBounds(p);this.site.south=Math.max(this.site.south,D/2);
   if(fit)this.fit();
   if(resized){this.scale*=this.floorSpan()/span;this.confine()}
   this.sun.position.set(-D*.53,D*1.36,D*.72);
   const lim=Math.max(D,W)*.77+4;
   Object.assign(this.sun.shadow.camera,{left:-lim,right:lim,top:lim,bottom:-lim,far:4*lim,near:1});
   this.sun.shadow.camera.updateProjectionMatrix();
   this.renderer.shadowMap.needsUpdate=true;
   const add=o=>{this.world.add(o);return o};
   const moving=(o,fn,flow=false)=>{
    add(o);this.sim.push(t=>fn(o,t));
    if(flow){o.visible=this.layers.flow;this.shifts.push(o)}
    return o
   };
   const wall=(x,z,w,d,h,id,label,base=0)=>{
     wall.above(x,z,w,d,h,base);
     this.walls.push([x-w/2-.254,x+w/2+.254,z-d/2-.254,z+d/2+.254]);
     if(id!=null)pickBox(this.world,id,label,x,base+h/2,z,w,h,d)
   };
   // Elevated obstacles leave the walking floor and selection targets clear.
   wall.above=(x,z,w,d,h,base=0)=>this.flightWalls.push({x,z,w,d,h,base});
   this.surface();add(factory(p,over));productionBoard(p,add,moving);this.pipes=add(lines(p));this.syncPipes();
   this.hoverBox=new T.Mesh(new T.PlaneGeometry(12.46,5.653),new T.MeshBasicMaterial({color:0x0064fe,transparent:true,opacity:.106,depthWrite:false}));
   this.hoverBox.rotation.x=-pi/2;this.hoverBox.visible=false;this.hoverBox.userData.own=true;add(this.hoverBox);
   const guide=new Parts();
   guide.box(0,.041,0,12.65,.036,.143,0x0069ff);for(const x of [-6.18,6.18])guide.tube(x,.066,0,.467,.092,0x0069ff);
   this.guide=add(guide.done());this.guide.visible=false;
   wall(airX+.03,-D/2+airZ,4.294,1.659,2.33,'air','Air compressor · '+p.hp+' HP');
   const board=servicePanel(p);
   wall.above(0,-D/2+.46,6.84,.29,2.12,4.02);
   pickBox(this.world,'time','Production board',0,5.08,-D/2+.46,6.84,2.12,.29);
   pickBox(this.world,'power','Incoming service',board.x+servicePole.x,2.8,-D/2+servicePole.z,.44,5.6,.44);
   add(services(p,wall,moving));waste(p,this,add,moving,wall);
   if(p.shop.transport!=='cart'){
     const end=p.bays.length?center(p,p.bays.length-1)+.466:back+3.993;
     wall(out,(back+end)/2,.932,end-back,.95,'transport','Shop conveyor')
   }
   for(const [left,right,z] of deliveryRuns(p))wall((left+right)/2,z,right-left,.894,.95,'shipping','Shipping conveyor');
   this.flags?.forEach(v=>v.el.remove());this.flags=[];
   const flag=(x,y,z,label,id,missing)=>{
      const el=document.createElement('button');el.className='stationAlert';el.hidden=true;
      el.textContent='!   '+label+' needed';el.onclick=()=>onClick(id);
      this.el.parentElement.appendChild(el);this.flags.push({x,y,z,el,missing,truck:label==='Driver'})
   };
   const onClick=id=>this.onSelect(id);
   warehouseRack(p,add,moving,wall);
   stations(p,this,add,moving,wall,flag);finalGate(p,this,add,moving,wall);
   // The first conveyor callback poses every mill, including later bays.
   // Set the whole floor's power and warm-up state before that callback.
   this.sim.push(()=>{
     for(const engine of this.engines.values()){
       const signal=machineState(p.shop,engine.m);
       engine.cover.signal.set(signal.state);
       engine.poweredDown=signal.state==='off';
       engine.warmElapsed=signal===spindleStart?warmupSeconds-warmRemaining(p.shop,engine.m):null
     }
   });
   const b=new Parts();
   p.bays.forEach((m,i)=>{
    const z=center(p,i),spec=installed(m),hw=spec.w/2;
    b.at(mx,z);
    const cover=cell(b,m,p),cut=m.kind==='jet'?waterjet(m):roundStock(m)?turning(m):milling(m);
    cut.root.position.set(mx,0,z);add(cut.root);
    cut.root.traverse(o=>o.castShadow=false);
    const engine={cover,cut,m};
    if(cover.hatch){
      engine.doorX=mx+cover.hatch.hinge.position.x;
      engine.doorZ=z+cover.hatch.hinge.position.z;
      engine.opening=Number(m.headDoor==='open');
      this.doors.push(engine);
      this.poseDoor(engine,engine.opening)
    }
    this.engines.set(m.id,engine);
    if(roundStock(m))this.sim.push(()=>{
      if(this.study)return;
      const run=active(p.shop,m);
      // Always follow the live spindle clock. Distant, unselected interiors
      // can sample it less often, but never stay parked on the last cutoff.
      const close=this.walk||this.scale>1.65||this.selection===m.id||this.cinema?.subject===m.id;
      const warm=engine.warmElapsed!==null;
      if(!engine.drawn||run!==engine.live||warm!==engine.warming||(run||warm)&&(close||this.time-engine.lastPoseTime>=.1)){
        engine.lastPoseTime=this.time;
        engine.turnPose=cut.update(m.seconds/m.cycle,m.seconds,run,engine.warmElapsed);
        engine.warming=warm;
        engine.drawn=true;engine.live=run
      }
    });
    wall(mx,z,spec.w+.076,spec.d+.377,spec.h+.22,m.id);
    if(m.highPressure){
      const skid=pumpBounds(m);
      wall(mx+skid.x,z+skid.z,skid.w,skid.d,skid.h,'setup:'+m.id,tag(m)+' · High-pressure coolant pump')
    }
    if(m.kind!=='jet'){
      wall(mx+.584,z-1.53,.917,2.671);
      pickBox(this.world,'chips:'+m.id,tag(m)+' · Chip conveyor',mx+.584,.769,z-1.08,.917,1.538,1.77);
    }
    if(m.press){
      wall(mx-.93,z-2.356,1.838,1.153);
      pickBox(this.world,'chips:'+m.id,tag(m)+' · Briquetting press',mx-.34,.9,z-2.356,.8,1.8,1.153)
    }
    const [lo,hi]=cellRollers(p,m);
    wall((lo+hi)/2,z,hi-lo,.916,.953,'route:'+m.id,tag(m)+' · Parts outfeed');
    if(roundStock(m)){
      const end=magazineBed(m).x-swissFeeder.width/2;
      wall(mx+(end-hw)/2,z,-hw-end,1.139,1.494,'feeder:'+m.id,tag(m)+' · Bar feeder')
    }
    else{
      const extension=m.auto?palletLayout.robot-palletLayout.shuttle:0;
      wall(mx-3.683,z+extension/2,1.859,1.332+extension,1.238,'feeder:'+m.id,tag(m)+' · Staged blanks');
      wall(millDock.x,z+millDock.z,1.24,.986,1.42,'feeder:'+m.id,tag(m)+' · Blank pallet');
      if(m.auto===false){
        const cart=blankCartPosition(m),right=cart.x+.5;
        wall((millDock.x+right)/2,z+cart.crossZ,right-millDock.x,.88,1.14,'feeder:'+m.id,tag(m)+' · Blank staging');
        wall(cart.x,z+cart.z,1,.93,1.14,'feeder:'+m.id,tag(m)+' · Blank cart')
      }
      wall(mx+hw+.36,z+.66,.71,.493,1.044,m.id);
    }
    if(robotCell(m))guarding(p,m,i,this,add,moving,wall);
    if(!roundStock(m))attendants(m,z,engine,this,add);
    else if(!m.auto&&(!m.tray||m.tray.size===1&&!m.tray.loads.some(a=>a.size>1))){
      const X=mx+hw-.46,Z=z+spec.d/2+.902;
      const operator=person(m.id);
      engine.worker=moving(operator.root,(o,t)=>{
        const worker=workerFor(p,m.id);
        o.visible=!!worker&&!handCall(m)&&(p.shop.personnel?.flex||!handLoading(m)&&cartCrew(p.shop,m)!=='operator');
        if(!o.visible)return;
        operator.dress(worker);
        o.position.set(X,0,Z);
        operator.pose({time:t,turn:.36+.04*Math.sin(t*.65),look:.20})
      });
    }
    routeLine(p,m,i,b,this,moving,add,wall,flag);
    // In a clean shop the printed tag is the only floor target. Don't
    // let an invisible full-bay overlay catch a click on an empty mat.
    const pad=new T.Box3(new V(-6.81,-.04,z-2.862),new V(5.579,.005,z+2.862));
    const mark=bayMark(m),label=new T.Box3(new V(mark-.77,-.04,z+1.89),new V(mark+.77,.005,z+2.28));
    this.hits.push({box:this.layers.flow?pad:label,pad,labelBox:label,id:m.id,floor:true});
   });
   for(let i=p.bays.length;i<report(p).slots;i++){
     const z=center(p,i);
     const area=new T.Box3(new V(-3.221,-.05,z-.126),new V(2.12,.045,z+1.288));
     this.hits.push({box:area,id:'removeBay',label:'Remove open bay',floor:true})
   }
   add(b.done());
   this.tooling=placeTools(p,add,wall);
   // Rebind surviving close-ups to the rebuilt meshes without framing them again.
   if(blanks&&p.bays.some(m=>m.id===blanks.m.id))watchBlanks(this,blanks.m.id,blanks.infeed?blanks.vise?'vise':'infeed':blanks.mill?'mill':'rack',blanks.open,true);
   if(shot)showTools(this,shot.id,shot.spot.type,shot.spot.unit,true);
   this.roof=add(walkRoof(p));this.roof.visible=this.walk;
   this.roof.traverse(o=>{o.castShadow=false});
   this.pins=[['chipdoor',-W/2,3.415,back+4.67],['inbound',-W/2+.631,4.13,back+.16],['outbound',W/2-.317,4.12,back],['vendor',W/2-.481,3.47,back+vendor+1.294]];
   this.binFills.forEach(f=>f());this.sim.forEach(f=>f(this.time));
   this.targets=shopTargets(this.world,this.hits);
   this.scene.onBeforeRender=detailPass(this.world);
   this.fpv?.refresh();
   this.lighting.update(true)
 }
 trackPose(dt,x,y,z,width,angle,yaw){
   // Follow is opt-in. Ease the view even when consecutive loads change
   // the desired angle, the vehicle or the pickup end of the shop.
   const k=1-Math.exp(-Math.min(dt,.05)*8),span=this.floorSpan();
   this.target.x+=(x-this.target.x)*k;
   this.target.y+=(y-this.target.y)*k;
   this.target.z+=(z-this.target.z)*k;
   const turn=yaw-this.yaw;
   this.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*k;
   this.angle+=(angle-this.angle)*k;
   this.scale*=this.floorSpan()/(span+(width-span)*k)
 }
 frameArea(x,y,z,width,angle=.64,yaw=.25){
   this.fit();this.angle=angle;this.yaw=yaw;this.camera();
   const side=this.width>700&&this.selection?330:0;
   this.scale=Math.max(1,this.span/(width*this.width/(this.width-side)));this.camera();
   const shift=side*this.span/this.width*.5;
   this.target.set(x+Math.cos(yaw)*shift,y,z-Math.sin(yaw)*shift)
 }
 stockView(i=sawBay(this.plan)){
   if(i<0)i=0;
   const saw=i===sawBay(this.plan);
   this.frameArea(rackX(this.plan)+.85,1,rackZ(this.plan,i)-.26,Math.max(8.6,this.width/this.height*(saw?6.59:5.99)),.614,1.031)
 }
 warehouseView(){
   const {x,z}=warehouseSpot(this.plan,0),n=warehouseColumns(this.plan);
   this.frameArea(x-(n-1)*rackPitch/2,1.3,z+.1,Math.max(n*rackPitch+1.1,4.27*this.width/this.height),.28,-.12)
 }
 receivingView(){
   const west=-this.W/2,east=drums.x+1.51;
   this.frameArea((west+east)/2,.98,-this.D/2+3.055,Math.max((east-west)*1.16,9.48*this.width/this.height),.779,.236)
 }
 drumView(){this.frameArea(drums.x-.72,1.049,-this.D/2+pitch/2,Math.max(5.88,4.93*this.width/this.height),.616,-1.019)}
 dockView(rows=stagingPads(this.plan)){
   if(manualStaging(this.plan.shop.shipping)){
     const span=1.96*(rows-1);
     this.frameArea(this.W/2+2.35,.8,-this.D/2+6.734+span/2-2.1,
       Math.max(5.85+.66*span,(4.2+.93*span)*this.width/this.height),.73,.95)
   }else this.frameArea(this.W/2+5.786,1.03,-this.D/2+8.39,Math.max(18.986,15.85*this.width/this.height),.73,.486)
 }
 qualityView(){
   const full=qcActive(this.plan);
   this.frameArea(full?3.53:4.89,1.33,packZ(this.plan)+gateZ+.36,Math.max(full?7.56:4.75,4.89*this.width/this.height),.888,0)
 }
 enterLab(){
   const full=qcActive(this.plan);
   this.player.position.set(full?1.08:3.94,1.675,packZ(this.plan)+gateZ+1.295);
   this.look=full?-.506:-.41;this.dip=-.153;
   this.gateQC.room.step(0)
 }
 roundView(m,follow=true){
   // A cell tender may use the granite plate beside the machine.
   // A direct request for the IPQC bench still frames that specific bench.
   const post=follow&&workerFor(this.plan,'round:'+m.id);
   if(post){
     const station=roundStation(this.plan,this.plan.bays.indexOf(m),post);
     const {x,z,yaw}=station;
     this.frameArea(x+.25*Math.sin(yaw),1.04,z+.25*Math.cos(yaw),
       Math.max(2.21,2.56*this.width/this.height),.605,yaw+.94);
     return
   }
   // Look across the right corner to keep the height gauge in view.
   // A cart-shop inspector stands 704 mm down the bay from the sample.
   const p=this.plan,carts=p.shop.transport==='cart',aim=.25,offset=carts?.704-aim:0;
   const worker=follow&&this.gateQC.walkers.find(o=>o.visible);
   const z=worker?worker.position.z-offset:center(p,p.bays.indexOf(m))+(carts?aim:0);
   this.frameArea(sampleX(p)+(carts?0:aim),.918,z,
     Math.max(2.21,2.56*this.width/this.height),.605,(carts?0:Math.PI/2)+.94);
   this.rounds=follow?{offset}:null
 }
 runwayView(){this.frameArea(7.04,1.12,-this.D/2+4.584,Math.max(9.88,7.27*this.width/this.height),.697,.257)}
 packView(i=0){
   const {x,z,yaw}=packingSpot(this.plan,i);
   this.frameArea(x,1.17,z,Math.max(2.68,2.22*this.width/this.height),.684,yaw+Math.PI+.389)
 }
 yardView(){this.frameArea(-this.W/2-11.6,.8,-this.D/2+7.54,Math.max(33,25.4*this.width/this.height),.678,.72)}
 storageView(){this.frameArea(-this.W/2-9.41,1.31,-this.D/2+15.34+(this.plan.shop.freight.pads-1)*.74,Math.max(13,10.71*this.width/this.height),.544,1.094)}
 chipView(m){this.frameArea(mx+(m.press?-.227:1.09),.828,center(this.plan,this.plan.bays.indexOf(m))-2.268,6.172,.759,Math.PI+.38)}
 watchTray(m){
   const i=this.plan.bays.indexOf(m);
   const bin=!m.auto&&m.tray.size>1;
   this.frameArea(mx+installed(m).w/2+.44,1.05,center(this.plan,i)+(bin?.65:.05),bin?2.65:2.23,bin?.92:1.05,bin?1.18:1.1);
   this.trayFollow={id:m.id,n:(pieceRoute(m)?m.tray.picks[0]?.n:null)??m.tray.loads.at(-1)?.n??null}
 }
 followTray(dt){
   const f=this.trayFollow,s=this.samples[f.id],m=this.plan.bays.find(v=>v.id===f.id);
   if(!s||!m?.tray||this.walk||this.following){this.trayFollow=null;return}
   const cutoff=pieceRoute(m)?m.tray.picks[0]:null;
   f.n??=cutoff?.n??m.tray.loads[0]?.n??null;
   if(f.n==null){if(m.done===m.target)this.trayFollow=null;return}
   const load=cutoff?.n===f.n?cutoff:m.tray.loads.find(a=>a.n===f.n);
   if(!load){this.trayFollow=null;return}
   const tray=s.pallets.find(o=>o.serial===f.n);
   if(!tray?.visible||load.waiting)return;
   const side=this.width>700&&this.selection?330:0;
   const loose=load===cutoff;
   const span=Math.max(loose?1.98:3.17,(loose?1.4:2.42)*this.width/this.height)*this.width/(this.width-side);
   const shift=side*span/this.width*.5;
   const x=tray.position.x+tray.payload.position.x,z=tray.position.z+tray.payload.position.z;
   // Stay on this serial through every station and stop at the handoff.
   const hand=load.bin&&load.t<exchangeSeconds;
   const yaw=hand?1.13:loose?.31:-.27;
   this.trackPose(dt,x+Math.cos(yaw)*shift,1.19,z-Math.sin(yaw)*shift,span,hand?.81:.57,yaw)
 }
 watch(m,j){
   const i=this.plan.bays.indexOf(m);
   this.frameArea(stageX(j,m.route.length,m),1.477,center(this.plan,i),4.176,.237,.054)
 }
 boardView(){this.frameArea(0,5.08,-this.D/2+.433,Math.max(8.781,4.913*this.width/this.height),.181,.169)}
 cellView(m){
   const i=this.plan.bays.indexOf(m),plan=routePlan(this.plan,m,i);
   const {bar,left,right}=bounds(m,plan);
   if(plan.rail){
     const west=millTender(m)?left:Math.min(left,mx-installed(m).w/2);
     const width=right-west;
     this.frameArea((west+right)/2,1.02,plan.z+.525,Math.max(width+3.35,(5.7+.135*width)*this.width/this.height),.688,-.391);
     return
   }
   this.frameArea((left+right)/2+.569,1.236,center(this.plan,i)+.205,Math.max(bar?8.782:7.858,(bar?5.79:5.72)*this.width/this.height),.481,-.569)
 }
 focusCell(i){
   this.fit();this.yaw=.28;this.angle=.54;
   const right=this.width>670?320:0,width=this.width-right;
   this.camera();
   this.scale=Math.max(1,this.span/(16.65*this.width/width));
   this.camera();
   const shift=right*this.span/this.width*.5;
   this.target.set(-.68+Math.cos(this.yaw)*shift,.77,center(this.plan,i)-Math.sin(this.yaw)*shift)
 }
 mode(walk,id){
   if(walk)closeTools(this);
   this.walk=walk;this.held={};this.syncPipes();
  if(this.selection!==null){const saved=this.selection;this.selection=walk?null:saved;this.surface();this.selection=saved}
  this.roof.visible=walk;this.highlight(null);this.guide.visible=false;
   this.scene.background=walk?new T.Color(this.dark?0x101923:0xd1e1ed):null;this.lighting.invalidate();
   if(walk){
    const index=this.plan.bays.findIndex(m=>m.id===id);
    const z=center(this.plan,index<0?Math.min(1,Math.max(0,this.plan.bays.length-1)):index);
    const guarded=index>=0&&millTender(this.plan.bays[index]);
    this.player.position.set(guarded?-6.56:-4.709,1.675,z+(guarded?2.666:2.56));this.dip=-.217;this.look=guarded?-.818:-.853;
    if(this.plan.bays[index]?.kind==='swiss'){
      this.player.position.set(mx+.011,1.675,z+1.79);this.dip=-.17;this.look=0
    }
    this.canvas.focus({preventScroll:true})
   }
 }
 nearHead(){
   const {x,z}=this.player.position;
   return this.doors.find(e=>z>e.doorZ&&Math.hypot(x-e.doorX-e.cover.hatch.reach/2,z-e.doorZ)<2.05)
 }
 doorClear(e,x,z){
   // Keep the player clear of the swinging leaf, including its handle.
   const h=e.cover.hatch,dx=x-e.doorX,dz=z-e.doorZ;
   if(dz<-.18)return true;
   if(e.opening>0&&e.opening<1)return Math.hypot(dx,dz)>h.reach+.21;
   const s=Math.sin(-h.hinge.rotation.y),c=Math.cos(h.hinge.rotation.y);
   const along=clamp(dx*c+dz*s,0,h.reach);
   return Math.hypot(dx-c*along,dz-s*along)>.21
 }
 poseDoor(e,u){
   e.cover.hatch.set(u);
   e.cut.partition.cover.visible=u===0;
   this.renderer.shadowMap.needsUpdate=true
 }
 moveDoor(e,u,dt,goal){
   if(u===goal)return u;
   u+=clamp(goal-u,-dt/1.05,dt/1.05);
   this.poseDoor(e,u);
   return u
 }
 move(dt){
  const k=this.held,axis=(a,b)=>Number(!!k[a])-Number(!!k[b]);
  this.look+=axis('ArrowLeft','ArrowRight')*dt*1.94;
  const a=axis('KeyD','KeyA'),b=clamp(axis('KeyW','KeyS')+axis('ArrowUp','ArrowDown'),-1,1);
  const g=dt*(k.ShiftLeft||k.ShiftRight?5.4:2.56)/Math.max(1,Math.hypot(a,b));
  const dx=g*(a*Math.cos(this.look)-b*Math.sin(this.look)),dz=-g*(a*Math.sin(this.look)+b*Math.cos(this.look));
  const d=-this.D/2+6.734,edge=-this.W/2;
  const p=this.player.position,free=(x,z)=>((Math.abs(x)<this.W/2-.361&&Math.abs(z)<this.D/2-.399)||(x>-edge+.19&&x<this.site.east-.35&&z-d>-14.425&&z-d<20.22)||(x>edge-15&&x<-edge+5&&z-d<-8.114&&z-d>-11.8)||(x<edge-1&&x>edge-10&&z-d<-7.891&&z-d>-10)||(x<=edge+.38&&x>=edge-.74&&Math.abs(z-d)<1.112)||(x<edge-.732&&x>this.site.west+.35&&z-d<20.22&&z-d>(x<edge-11.2?-14.71:-8.16)))&&this.doors.every(e=>!e.opening||this.doorClear(e,x,z))&&!this.walls.some(r=>x>r[0]&&x<r[1]&&z>r[2]&&z<r[3]);
  // Allow an exit if a moving truck entered the player's position.
  const clear=(x,z)=>liftClear(this.truckPose,x,z),inside=!clear(p.x,p.z);
  if(free(p.x+dx,p.z)&&(inside||clear(p.x+dx,p.z)))p.x+=dx;
  if(free(p.x,p.z+dz)&&(inside||clear(p.x,p.z+dz)))p.z+=dz;
  this.feedback(p.x,p.z,this.look)
 }
 startPractice(m,frame){
  if(this.plan.bays.includes(m))return this.startStudy(m,-1,frame);
  // Catalog machines need only the cabinet and the cutting mechanism.
  // Keep the complete assembly outside the floor, its ID maps and its clock.
  const shell=new Parts(),cover=body(shell,{...m,id:0});
  const cut=m.kind==='jet'?waterjet(m):roundStock(m)?turning(m):milling(m),root=shell.done();
  root.add(cut.root);root.position.x=mx;
  return this.startStudy(m,-1,frame,{m,cover,cut,root})
 }
 startStudy(m,j,frame,standalone=null){
  this.endStudy();this.lighting.studio();
  const machine=j===-1,enclosure=j===-2,robot=j===-3;
  const engine=standalone||this.engines.get(m.id),sample=standalone?null:this.samples[m.id];
  const tender=standalone?null:this.tenders.get(m.id),z=standalone?0:center(this.plan,this.plan.bays.indexOf(m));
  const final=j===-4;
  const [x,y,cz,frameHeight,angle,yaw]=final?[out,m.inspection==='optical'?1.52:1.275,packZ(this.plan)+gateZ+.125,m.inspection==='direct'?1.72:2.14,.563,m.inspection==='optical'?-.72:-.88]:lens(m,j,z);
  const target=new V(x,y,cz);
  const v=this.study={m,j,z,final,machine,enclosure,robot,tender,frame,engine,sample,target,frameHeight,yawHome:yaw,angleHome:angle,phase:robot||machine&&m.kind==='swiss'?0:.035,speed:1,playing:true,
    duration:robot||final||j>=0?sample.duration(j):(engine.cut.duration||14),saved:{...sample},layers:this.layers};
  const changer=(machine||enclosure)&&!!engine.cut.findChange;
  v.home=()=>{
    if(changer&&!v.service)target.set(x,y,cz);
    Object.assign(v,{angle,yaw,zoom:1,panX:0,panY:0});
    if(changer&&v.service)Object.assign(v,enclosure?{angle:-.125,yaw:-1.414}:
      v.handoff?{angle:-.213,yaw:.102}:{angle:-.106,yaw:-.562});
    if(v.gang)Object.assign(v,m.kind==='turn'?{angle:0,yaw:0}:{angle:-.21,yaw:.43})
  };
  v.home();
  if(standalone){
    v.standalone=standalone.root;
    v.worldVisible=this.world.visible;
    this.world.visible=false;
    engine.cover.visible=false;
    this.scene.add(v.standalone)
  }else this.stageStudy(v,changer);
  const {d}=installed(m),bar=roundStock(m);
  const sun=this.sun,cam=sun.shadow.camera;
  v.lighting={pos:sun.position.clone(),dir:sun.target.position.clone(),bounds:[cam.left,cam.top,cam.near,cam.far],bias:sun.shadow.bias,normal:sun.shadow.normalBias,
    background:this.scene.background,fog:this.scene.fog};
  const scale=final?1.67:enclosure||machine&&m.kind==='jet'?2.25:robot?1.87:j>=0&&!isQC(m.route[j])?1.54:1;
  sun.position.copy(target).add(new V(-1.375,2.155,1.234).multiplyScalar(scale));
  sun.target.position.copy(target);sun.target.updateMatrixWorld(true);
  Object.assign(cam,{left:-1.73*scale,right:1.73*scale,top:1.73*scale,bottom:-1.73*scale,near:.3,far:4.65*scale});cam.updateProjectionMatrix();
  sun.shadow.normalBias=.001;sun.shadow.bias=-.00014;
  this.renderer.shadowMap.needsUpdate=true;
  this.delta=0;this.taskLight.intensity=enclosure?2.55:robot?1.91:machine?1.38:1.14;
  this.sky.intensity=.36;this.fill.intensity=.54;this.sun.intensity=1.72;this.scene.environmentIntensity=machine?.72:.62;
  this.scene.background=new T.Color(0x243240);this.scene.fog=new T.Fog(0x253645,2,3);
  v.casters=final?sample.inspection(-4):robot?[engine.attendant.root,engine.cut.root,...sample.inspection(j)]:j<0?[engine.cut.root]:sample.inspection(j);
  for(const root of v.casters)root.traverse(o=>{if(o.isMesh&&!o.material.transparent){o.receiveShadow=true;o.castShadow=true}});
  this.taskLight.position.copy(target).add(enclosure?new V(.55,bar?.314:.584,d*.24):robot?new V(-.56,1.06,1.24):new V(.424,.596,.54));
  return v
 }
 stageStudy(v,changer){
  const {m,j,final,machine,enclosure,robot,tender,engine,target}=v,{d}=installed(m);
  const access=document.getElementById('cycleHead');
  const gang=document.getElementById('cycleGang');
  const toolView=m.kind==='turn'?installed(m).twin?'View turrets':'View turret':'View gang';
  gang.hidden=!machine||!['swiss','turn'].includes(m.kind);
  gang.textContent=toolView;
  // A preview can inspect a running slide. Its cover position never
  // changes the live service hold or the floor's hinge position.
  const showDoor=enclosure&&engine.cover.hatch;
  access.hidden=!robot&&!changer&&!((machine||enclosure)&&engine.cut.partition);
  if(engine.cover.hatch&&(machine||enclosure)){
    v.opening=0;
    this.poseDoor(engine,0)
  }
  const alternate=robot?m.auto?'Watch robot':'Watch operator':showDoor?'Open headstock door':changer?enclosure?'View magazine':'Watch changer':'View headstock';
  const changeView=()=>{
    const cutaway=machine&&v.service&&!v.handoff;
    engine.cover.sideWall.visible=engine.cut.magazineCover.visible=!cutaway;
    gang.hidden=enclosure||!v.service;
    gang.textContent=v.handoff?'View carousel':'View handoff';
    v.home();v.frameKey=null;this.renderer.shadowMap.needsUpdate=true;
    if(!v.service){
      this.taskLight.position.copy(target).add(enclosure?new V(.55,.584,d*.24):new V(.424,.596,.54));
      this.sun.position.copy(target).add(new V(-1.375,2.155,1.234).multiplyScalar(enclosure?2.25:1));
      this.sun.target.position.copy(target);this.sun.target.updateMatrixWorld(true)
    }
  };
  gang.onclick=()=>{
    if(changer){
      v.handoff=!v.handoff;
      changeView();
      return
    }
    v.gang=!v.gang;v.service=false;
    if(engine.cut.partition)engine.cut.partition.cover.visible=true;
    gang.textContent=v.gang?'Back to cutting area':toolView;
    access.textContent=alternate;
    v.home();v.frameKey=null;this.renderer.shadowMap.needsUpdate=true
  };
  access.textContent=alternate;
  access.onclick=()=>{
    v.gang=false;gang.textContent='View gang';
    v.service=!v.service;
    if(showDoor){
      access.textContent=v.service?'Close headstock door':alternate;
      v.frameKey=null;return
    }
    if(changer){
      // A deliberate request can find the change in a long program. If
      // already studying one, retain its exact pose, including on pause.
      if(v.service)v.phase=engine.cut.findChange(v.phase);
      v.handoff=false;
      access.textContent=v.service?enclosure?'Front view':'Back to cutting area':alternate;
      changeView();
      return
    }else if(!robot)engine.cut.partition.cover.visible=!v.service;
    access.textContent=v.service?robot?'Follow part':'Back to cutting area':alternate;
    v.home();v.frameKey=null;this.renderer.shadowMap.needsUpdate=true
  };
  if(machine)engine.cover.visible=false;
  this.roof.visible=enclosure||robot||final||j>=0;this.syncPipes();
  if(final){
    v.hidden=Object.values(this.samples).flatMap(s=>s.pallets).filter(o=>o?.visible);
    for(const o of v.hidden)o.visible=false
  }
  this.roof.endWall.visible=false;
  if(machine||enclosure){
    engine.cover.open(0);
    if(engine.attendant)engine.attendant.root.visible=false
  }
  if(!final){
    const front=tender&&(robot||machine||enclosure)?tender.front:[];
    v.hidden=[...new Set([...front,...(this.guardScreens.get(m.id)||[])])].filter(o=>o.visible);
    for(const o of v.hidden)o.visible=false
  }
  if(engine.worker)engine.worker.visible=false;
  this.layers={...this.layers,flow:true};
 }
 endStudy(){
  const v=this.study;if(!v)return;
  this.study=null;this.clock=null;
  document.getElementById('cycleHead').onclick=null;
  document.getElementById('cycleGang').onclick=null;
  this.delta=0;this.taskLight.intensity=0;this.taskLight.color.set(0xe5f6ff);
  const sun=this.sun,cam=sun.shadow.camera,{pos,dir,bounds:[l,t,n,f],bias,normal}=v.lighting;
  sun.position.copy(pos);sun.target.position.copy(dir);sun.target.updateMatrixWorld(true);
  Object.assign(cam,{left:l,right:-l,top:t,bottom:-t,near:n,far:f});cam.updateProjectionMatrix();
  sun.shadow.normalBias=normal;sun.shadow.bias=bias;
  this.scene.background=v.lighting.background;this.scene.fog=v.lighting.fog;
  this.renderer.shadowMap.needsUpdate=true;
  if(v.standalone){
    release(v.standalone);
    this.world.visible=v.worldVisible;
    this.lighting.update(true);
    return
  }
  this.roof.visible=this.walk;this.roof.endWall.visible=true;
  if(v.engine.cover.hatch)this.poseDoor(v.engine,v.engine.opening);
  v.engine.cover.visible=true;
  if(v.engine.cut.magazineCover)v.engine.cover.sideWall.visible=v.engine.cut.magazineCover.visible=true;
  for(const o of v.hidden||[])o.visible=true;
  Object.assign(v.sample,v.saved);
  this.layers=v.layers;this.syncPipes();
  for(const root of v.casters)root.traverse(o=>{if(o.isMesh)o.castShadow=false});
  this.theme();
  if(v.final)this.gateQC.pose();
  v.engine.drawn=false;this.sim.forEach(fn=>fn(this.time))
 }
 renderStudy(dt){
  const v=this.study,c=this.closeCamera;
  // Practice owns a separate controller. The shop clock and its active
  // workpiece remain frozen, just as they do during cycle previews.
  if(v.practice?.online)return;
  const practicePose=v.practice?.tick(dt);
  v.soundPose=practicePose;
  if(v.playing){
    const next=v.phase+dt*v.speed/v.duration;
    v.part=(v.part||0)+Math.floor(next);
    v.phase=next%1
  }
  const {target,angle,yaw,zoom,engine,machine,phase}=v;
  if(v.enclosure&&engine.cover.hatch)v.opening=this.moveDoor(engine,v.opening,dt,Number(!!v.service));
  const frameKey=[phase,v.playing,practicePose?.spin,practicePose?.jet,...(practicePose?Object.values(practicePose.axes):[]),v.opening,yaw,angle,zoom,v.panX,v.panY,this.width,this.height].join('/');
  if(!v.playing&&v.frameKey===frameKey)return;
  v.frameKey=frameKey;
  let result;
  if(practicePose){
    if(practicePose.turning)engine.cut.update(phase,v.practice.seconds,true,null,practicePose);
    else engine.cut.update(phase,v.practice.seconds,true,null,null,0,practicePose);
    result=practicePose
  }
  else if(machine||v.enclosure)result=engine.cut.findChange?
    engine.cut.update(phase,phase*v.duration,true,null,null,v.part||0):
    engine.cut.update(phase,phase*v.duration,true);
  else{
    v.sample.preview(v.j,phase);
    result=v.sample.probe;
    if(v.final&&result){
      target.x=out+result.dx;
      this.sun.position.copy(target).add(new V(-2.29,3.57,1.88));
      this.sun.target.position.copy(target);this.sun.target.updateMatrixWorld(true);
      this.taskLight.position.copy(target).add(new V(-.632,.847,.513))
    }
    if(v.robot){
      const time=phase*v.duration;
      if(time<v.sample.offset)result=v.sample.tending;
      else if(!result)result={stage:'Transfer part',axes:{}};
      for(const o of v.hidden||[])o.visible=false
    }
  }
  if(!v.standalone)this.gateQC?.room?.step(dt);
  v.frame(v,result);
  c.aspect=this.width/this.height;
  const swiss=machine&&v.service&&engine.cut.partition?{inside:true,x:-.753,z:0,tilt:-.197,yaw:-.462,height:.84}:
    machine?engine.cut.camera?.(phase,v.gang):null;
  if(swiss)target.set(mx+swiss.x,swiss.y??1.247,v.z+swiss.z);
  const changer=(machine||v.enclosure)&&v.service&&engine.cut.findChange?
    changerShot(v,this.width,this.height,c.aspect):null;
  if(changer)c.setViewOffset(this.width,this.height,changer.offsetX,changer.offsetY,this.width,this.height);
  else if(c.view?.enabled)c.clearViewOffset();
  // A steady aisle view keeps the operator in frame while the spindle cuts.
  const aisle=v.robot&&v.service;
  let transfer;
  if(v.j>=0&&v.sample.times[v.j].pass?.robot!=null){
    const [y,d,height,tilt,az]=processShot(v.m,v.sample,v.j,v.sample.time);
    target.set(v.sample.times[v.j].x,y,v.z+d);
    transfer={height,tilt:tilt-v.angleHome,yaw:az-v.yawHome}
  }
  const jet=(machine||v.enclosure)&&v.m.kind==='jet'?jetShot(v,result,c.aspect):null;
  const shot=jet||(aisle?aisleShot(v,c.aspect):
    v.robot?track(v,phase*v.duration,c.aspect):transfer||changer||swiss),inside=machine&&!jet?.wide||shot?.inside;
  const height=shot?.height??v.frameHeight,az=yaw+(shot?.yaw||0),el=clamp(angle+(shot?.tilt||0),changer||v.gang?-.38:.032,1.43);
  if(shot){
    engine.cover.visible=!inside&&!shot.cross;
    this.taskLight.color.set(shot.reverse?0xffeedc:0xe5f6ff);
    this.taskLight.intensity=inside?1.38:2.05;
    this.taskLight.position.copy(target).add(changer?new V(...changer.lamp):shot.reverse?new V(.583,.68,-.826):inside?new V(.424,.596,.54):new V(-.467,1.07,1.233));
    this.sun.position.copy(target).add(new V(-2.57,4.03,2.31));
    this.sun.target.position.copy(target);this.sun.target.updateMatrixWorld(true)
  }
  const range=height*previewFit(v,c.aspect)/(2*Math.tan(c.fov*Math.PI/360)*zoom);
  // In a Swiss cutaway keep the same slice around the tool on wide
  // and portrait screens. The latter backs the camera into the spindle.
  const cutaway=machine&&engine.cut.partition&&!v.service;
  const depth=jet?.wide?3.15:cutaway?(v.gang?.146:.105):changer&&v.enclosure?.53:shot?.reverse?.49:
    shot?.cross?.898:shot?.pickup?2.8:v.enclosure?2.14:inside?1.14:v.robot?1.42:1.36;
  c.near=Math.max(.018,range-depth);c.far=range+(inside?2.51:18);
  this.scene.fog.near=range+(v.enclosure?1.28:v.robot&&!inside?1.19:.47);this.scene.fog.far=range+(v.enclosure?18:inside?2.43:v.robot?12.26:10.82);
  c.position.copy(target).add(new V(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)).multiplyScalar(range));
  c.lookAt(target);c.translateX(v.panX*height);c.translateY(v.panY*height);c.updateProjectionMatrix();
  if(v.m.kind==='jet'&&(jet||v.robot)){
    engine.cover.signal.set((v.practice?v.practice.control.state==='Running':v.playing)?'production':'idle');
    // The tank is open. Neighbouring towers in view must also lose the
    // large glow used for visibility on the floor's orthographic map.
    if(v.standalone)engine.cover.signal.frame(c,0);
    else for(const {cover} of this.engines.values())cover.signal.frame(c,0)
  }
  this.renderer.shadowMap.needsUpdate||=v.playing||!!v.practice||v.prevPhase!==phase;v.prevPhase=phase;
  this.finish(this.scene,c,v.enclosure,range,v.enclosure||jet?.wide?2.565:inside?.48:v.robot?1.372:.876)
 }
 render(t){
  // Camera motion can be capped on a slow frame. Production and live
  // animation both consume the full interval at the player's chosen rate.
  const elapsed=this.clock==null||document.hidden?0:Math.max(0,t-this.clock)/1000;
  this.clock=t;
  const dt=Math.min(elapsed,.087);
  if(!this.world)return;
  if(this.study){if(this.pointer)this.highlight(null);this.renderStudy(elapsed);this.sound?.frame(this,this.closeCamera,elapsed);requestAnimationFrame(time=>this.render(time));return}
  for(const e of this.doors)e.opening=this.moveDoor(e,e.opening,elapsed,Number(e.m.headDoor==='open'));
  this.packSample?.(dt);
  if(!this.fpv){
    toolMotion(this,dt);
    if(this.walk){this.taskLight.intensity=0;this.move(dt)}
    if(!this.cinema)this.gateQC?.room?.step(dt)
  }
  this.delta=elapsed*this.speed;
  if(this.delta){
    this.time+=this.delta;
    const changed=advance(this.plan,this.delta/60);
    const resized=footprint(this.plan)!==this.modules;
    if(resized)this.reset(this.plan,this.selection,false,this.delta);
    else{this.binFills.forEach(f=>f());this.sim.forEach(f=>f(this.time))}
    this.update?.(t,changed||resized)
  }
  this.lighting.update();
  if(this.fpv||this.cinema){
    if(this.fpv)this.fpv.render(Math.min(.25,elapsed));
    else this.cinema.render(elapsed);
    requestAnimationFrame(time=>this.render(time));return
  }
  updateBlanks(this);
  if(this.trayFollow)this.followTray(dt);
  const cargo=this.plan.shop.freight,rig=cargo.rig;
  const pose=this.truckPose||this.haulerPose,follow=this.following&&pose&&!this.walk;
  const h=this.plan.shop.line.haul,source=h&&this.plan.bays.find(m=>m.id===h.id);
  const round=source&&roundStock(source);
  if(follow&&!pose.parked&&rig){
   const route=schedule(rig),wide=rig.time<route.entry||rig.time>route.departure;
   const ship=rig.kind==='customer',commute=!wide&&(rig.time<route.arrive||rig.time>=route.leave);
   const ratio=this.width/this.height;
   this.trackPose(dt,commute?pose.x:ship?this.W/2+7.21:-this.W/2-14.11,1.17,
    wide?-this.D/2+5.07:pose.z+Math.sin(pose.a)*.769,
    wide?Math.max(32,16*ratio):commute?Math.max(11,7.34*ratio):Math.max(16.4,10.61*ratio),
    commute?(pose.z<-this.D/2?1.157:.818):wide?.53:.753,commute?.19:wide?1.09:.369)
  }else if(follow&&!pose.parked&&round){
   frameBarTrip(this,h,pose,dt)
  }else if(follow&&!pose.parked&&h?.source==='inbound'&&!h.picked){
   this.trackPose(dt,-this.W/2-2.22,.91,-this.D/2+1.02,Math.max(15.6,12.9*this.width/this.height),.862,-.39)
  }else if(follow){
   const yard=1-Math.min(1,Math.max(0,(pose.x+this.W/2+2)/4));
   const compact=1-Math.min(1,Math.max(0,(pose.x+this.W/2+5.47)/1.41));
   this.trackPose(dt,pose.x+.762*Math.cos(pose.a),.79+.316*pose.l,pose.z+.762*Math.sin(pose.a),
    Math.max(8.06-compact*.96,this.width/this.height*(5.71+pose.l*.21)),.892-.147*compact,-.24+.54*yard)
  }
  if(this.rounds){
   const walker=this.gateQC.walkers?.find(o=>o.visible);
   if(!walker?.visible||this.walk||this.following)this.rounds=false;
   else this.target.z=walker.position.z-this.rounds.offset
  }
  const cam=this.camera(),hud=document.getElementById('liftHUD');
  const width=this.walk?0:Math.min(this.span,this.span*this.height/this.width);
  this.sound?.frame(this,cam,this.delta,this.walk?null:this.target,width);
  this.hoverAt(t);
  hud.classList.toggle('tracking',!!follow||!!this.trayFollow);hud.classList.toggle('out',!!(rig||cargo.move||this.plan.shop.run||this.plan.shop.line.haul));
  const label=this.following||this.trayFollow?'End follow':this.barTrip?'Follow delivery':'Follow forklift',button=document.getElementById('followText');
  if(button.textContent!==label)button.textContent=label;
  if(this.trayFollow){
   const m=this.plan.bays.find(m=>m.id===this.trayFollow.id),a=m.tray.loads.find(a=>a.n===this.trayFollow.n);
   const {seated,behind}=outfeedPockets(m,a?.waiting?a:null);
   const label=a&&!a.waiting?a.qty+(a.size===1?' in transit':a.bin?' in bin':' on tray'):
     seated+' / '+(a?.size??m.tray.size)+(pieceRoute(m)&&behind?' · Part '+m.tray.picks[0].n:behind?' · '+behind+' at pickup':' at cell');
   document.getElementById('tripState').textContent=tag(m)+' · '+label
  }else if(pose){
   const r=this.plan.shop.run,chipJob=r&&this.plan.bays.find(m=>m.id===r.id);
   let status=pose.label;
   if(cargo.move)status+=' · '+(cargo.move.placed?'Empty':cargo.move.kg+' kg');
   else if(r)status+=' · '+(chipJob?tag(chipJob):'Staged')+' · '+(r.dumped?'Empty':Number(r.kg.toFixed(2))+' kg');
   else if(storageTrip(h))status+=' · '+tag(source)+' · '+rackCode(h.slot)+' · '+(h.placed?'Empty':h.qty+' blanks');
   else if(round&&follow){
     const where=h.placed?(h.source==='round'?'on cart':'received'):h.picked?'on forks':h.source==='round'?'at pickup':'on flatbed';
     const qty=h.qty+(h.qty===1?' bar ':' bars ')+where;
     status=tag(source)+' · '+metals[source.material].short+' · Ø'+source.stock.diameter+'″ × 12 ft\n'+pose.label+' · '+qty
   }else if(h)status+=' · '+tag(source)+' · '+(h.placed?'Empty':(h.picked?'':'Awaiting ')+h.qty+(round?' bars':h.source==='feed'?' length':h.source==='inbound'&&source.stock.method==='saw'?' lengths':' blanks'));
   const el=document.getElementById('tripState');if(el.textContent!==status)el.textContent=status
  }
  const yardInfo=document.getElementById('yardReadout');
  yardInfo.hidden=this.walk||!this.layers.chips||this.width<760||this.selection!=null||!cargo;
  const bins=fleet(this.plan).installed.length;
  const message=rig?'On deck · '+onDeck(rig).toLocaleString('en-US',{maximumFractionDigits:2})+' / '+available(rig.limits).toLocaleString('en-US',{maximumFractionDigits:2})+' lb':sackYard(this.plan)?countSacks(cargo)+' / '+maxSacks(cargo)+' sacks':bins+(bins===1?' yard bin':' yard bins');
  if(yardInfo.textContent!==message)yardInfo.textContent=message;
  for(const {x,y,z,el,missing,truck} of this.flags){
    const v=(truck&&this.truckPose?new V(this.truckPose.x,this.truckPose.l+2.56,this.truckPose.z):new V(x,y,z)).project(cam),left=(v.x+1)*this.width/2,top=(1-v.y)*this.height/2;
    el.hidden=!missing(el)||v.z>1||v.z< -1||left<0||left>this.width||top<49||top>this.height-38;
    if(!el.hidden)el.style.transform='translate('+clamp(left,71,this.width-71)+'px,'+top+'px) translate(-50%,-105%)'
  }
  for(const [id,x,y,z] of this.pins){
    const el=document.getElementById(id),pos=new V(x,y,z).project(cam),left=(pos.x+1)*this.width/2,top=(1-pos.y)*this.height/2;
    el.hidden=this.walk||(id==='chipdoor'&&!this.layers.chips)||!this.layers.flow||this.scale>1.39||top<93||top>this.height-70||left<0||left>this.width||this.width<540;
    if(!el.hidden)el.style.transform='translate('+clamp(left,65,this.width-65)+'px,'+top+'px) translate(-50%,-116%)'
  }
  for(const {cover} of this.engines.values())cover.signal.frame(cam,this.walk?0:this.span/this.width);
  const spot=this.toolShot?.spot;
  if(this.walk)this.finish(this.scene,cam,true);
  else if(spot?.type==='pump'&&spot.press&&Math.cos(this.yaw)<-.25&&this.span<Math.max(7,4.3*this.width/this.height)){
    // Cut away the foreground sack stand at the rear edge of the skid.
    // Keep the whole pump in view, including the lid and the controls.
    this.renderer.clippingPlanes=this.toolShot.planes??=[new T.Plane(new V(0,0,1),-spot.z+spot.d/2+.035)];
    this.renderer.render(this.scene,cam);
    this.renderer.clippingPlanes=[]
  }else this.renderer.render(this.scene,cam);
  requestAnimationFrame(time=>this.render(time))
 }
}
