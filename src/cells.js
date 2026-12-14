import {dry} from './fluids.mjs';
import * as T from 'three';
import {Parts} from './models.js';
import {catalog,mx,tag,center} from './shop.mjs';
import {active,finishBlocked} from './ops.mjs';
import {roundStock} from './drive.mjs';
import {fixture} from './robot-path.mjs';
import {buildTender} from './robot.js';
import {gateHold} from './handling.mjs';
import {source} from './transfer.mjs';

const black=0x14202b,iron=0x314050,zinc=0xa5bac6,paint=0xffb91c,bright=0xffcb29;
const pi=Math.PI,half=pi/2;
const smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
export const guardName=m=>roundStock(m)?'Bar feeder':'Robot tending';
export const gateLabel=m=>m.guard==='open'?'Close gate':m.guard==='reset'?'Restart':'Open gate';
export function cellState(s,m){
 if(m.guard==='open')return 'Gate open · paused';
 if(m.guard==='reset')return 'Gate closed · restart required';
 if(s.line.haul?.id===m.id)return 'Stock delivery';
 if(m.done>=m.target)return 'Lot complete';
 if(dry(m))return 'Coolant required';
 if(!m.stock.local)return 'Waiting for stock';
 if(finishBlocked(s,m))return 'Finishing awaits operator';
 return active(s,m)?'Running':'Standby'
}
export function bounds(m){
 const bar=roundStock(m);
 return {bar,left:bar?-6.682:-5.987,right:bar?mx-catalog[m.kind].w/2-.056:mx+catalog[m.kind].w/2+.73,d:bar?1.016:fixture.guardZ,h:bar?1.824:2.14}
}
// A repeating wire pattern stays readable close up and mipmaps away at floor scale.
function meshPanel(b,x,z,w,bottom,top,side=false){
 const c=document.createElement('canvas');c.width=c.height=128;
 const ctx=c.getContext('2d');
 ctx.fillStyle='#0c1721';ctx.fillRect(0,0,10,128);ctx.fillRect(0,0,128,9);
 const tex=new T.CanvasTexture(c);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(Math.max(1,Math.round(w/.065)),Math.max(1,Math.round((top-bottom)/.071)));tex.anisotropy=4;
 tex.colorSpace=T.SRGBColorSpace;
 const screen=new T.Mesh(new T.PlaneGeometry(w,top-bottom),new T.MeshBasicMaterial({map:tex,transparent:true,side:T.DoubleSide,depthWrite:false,opacity:.91}));
 screen.userData.own=true;screen.position.set(x+b.dx,(bottom+top)/2,z+b.dz);
 if(side)screen.rotation.y=half;
 b.root.add(screen)
}
function panel(b,x,z,w,bottom,top,side=false,c=paint){
 const beam=(a,y,span,height,depth,color,rz=0)=>{
   if(side)b.box(x,y,z+a,depth,height,span,color,-rz);
   else b.box(x+a,y,z,span,height,depth,color,0,0,rz)
 };
 for(const a of [-1,1])beam(a*(w/2-.023),(top+bottom)/2,.046,top-bottom,.054,c);
 beam(0,top-.027,w,.054,.062,c);beam(0,bottom+.039,w,.078,.06,c);
 meshPanel(b,x,z,w-.071,bottom+.063,top-.048,side);
 if(bottom<.22){
   beam(0,.124,w,.137,.069,black);
   const n=Math.floor((w-.06)/.183);
   for(let i=0;i<n;i++)beam((i-(n-1)/2)*.183,.123,.076,.127,.072,bright,-.52);
 }
}
function post(b,x,z,h){
 b.box(x,.044,z,.166,.088,.169,black);
 b.box(x,h/2,z,.075,h,.075,bright);b.box(x,h+.007,z,.084,.02,.084,black);
 for(const a of [-1,1])for(const t of [-1,1])b.tube(x+a*.058,.092,z+t*.06,.023,.024,zinc);
 for(const y of [.346,h-.29])b.box(x,y,z,.091,.069,.091,iron)
}
export function guarding(p,m,i,scene,add,moving,wall){
 const z=center(p,i),{left:L,right:R,d,h}=bounds(m),w=R-L,mid=(R+L)/2;
 const s=p.shop,width=catalog[m.kind].w;
 const arm=buildTender(width);
 arm.root.position.set(mx,0,z);
 scene.tenders.set(m.id,arm);add(arm.root);
 wall(mx+(fixture.railLeft+width/2+.65)/2,z+fixture.railZ,width/2+.65-fixture.railLeft,.879,.52,m.id);

 // Fence around the rail and both handoff points. The machine enclosure
 // closes the back of the cell. Only the belt passes through the right side.
 const front=new Parts().at(0,z),rear=new Parts().at(0,z);
 const n=Math.ceil(w/1.265),pitch=w/n;
 for(let j=0;j<n;j++){
   panel(front,L+(j+.5)*pitch,d,pitch-.021,.139,h-.014);
   post(front,L+j*pitch,d,h)
 }
 post(front,R,d,h);wall(mid,z+d,w,.081,h,m.id);
 front.sign('ROBOT CELL',L+pitch*.5,1.421,d+.042,Math.min(.936,pitch-.111),.211,'#14212e','#ffca2a');
 front.box(mid,.018,d+.076,w,.03,.034,bright);
 const rightBack=-.577,exit=1.074,exitMid=(rightBack+exit)/2;
 panel(front,R,exitMid,exit-rightBack-.022,1.542,h,true);
 panel(front,R,exitMid,exit-rightBack-.022,.132,.553,true);
 panel(front,R,(exit+d)/2,d-exit-.022,.132,h,true);
 post(front,R,exit,h);post(front,R,rightBack,h);
 wall(R,z+(d+rightBack)/2,.082,d-rightBack,h,m.id);
 panel(rear,(R+mx+width/2)/2,rightBack,R-mx-width/2,.132,h);
 wall((R+mx+width/2)/2,z+rightBack,R-mx-width/2,.084,h,m.id);

 // The forklift sets its load outside the rear screen. The upper slot
 // admits the shuttle and the lower one returns an empty wooden skid.
 const end=mx-width/2-.02,back=-.726,dock=mx+source[0],halfSlot=.618;
 rear.shadow(mid,.85,w*1.274,5.02);
 for(const [a,b] of [[L,dock-halfSlot],[dock+halfSlot,end]]){
   const n=Math.ceil((b-a)/1.26),step=(b-a)/n;
   for(let j=0;j<n;j++){
     panel(rear,a+(j+.5)*step,back,step-.018,.124,h);
     post(rear,a+j*step,back,h)
   }
 }
 post(rear,dock-halfSlot,back,h);
 panel(rear,dock,back,1.18,1.354,h);
 panel(rear,dock,back,1.18,.511,.764);
 rear.box(dock,.071,back,1.18,.142,.06,black);
 rear.box(dock,.148,back,1.18,.014,.06,bright);
 wall((L+end)/2,z+back,end-L,.083,h,m.id);

 // The personnel gate slides parallel to a fixed side screen.
 const inlet=-back,edge=1.862,gateW=edge-inlet,gateZ=(inlet+edge)/2;
 panel(front,L,(d+edge)/2,d-edge-.021,.132,h,true);
 panel(front,L,0,2*inlet-.022,.132,h,true);
 for(const stop of [inlet,edge])post(front,L,stop,h);
 wall(L,z+(back+inlet)/2,.083,inlet-back,h,m.id);
 wall(L,z+(edge+d)/2,.083,d-edge,h,m.id);
 if(m.guard!=='open')wall(L,z+gateZ,.083,gateW,h,m.id);
 front.box(L-.057,h+.042,gateZ-gateW/2,.121,.071,gateW*2+.085,black);
 front.box(L-.061,h+.082,gateZ-gateW/2,.13,.026,gateW*2+.093,bright);

 const gate=new Parts();
 panel(gate,0,0,gateW-.012,.1,h-.025,false,bright);
 gate.box(0,h-.218,.038,.812,.255,.071,black);
 gate.sign(tag(m),0,h-.216,.078,.728,.205,'white','#152634');
 for(const y of [.916,1.206])gate.box(.417,y,.071,.077,.034,.082,iron);
 gate.tube(.417,1.061,.116,.042,.331,black);
 gate.box(.417,1.064,.122,.041,.167,.041,bright);
 const gateObject=gate.done();gateObject.rotation.y=-half;
 gateObject.traverse(o=>{o.castShadow=false});arm.front.push(gateObject);
 const target=m.guard==='open'?1:0;
 let slide=scene.gateMotion===m.id?1-target:target;
 moving(gateObject,o=>{
   if(scene.delta>0)slide+=Math.sign(target-slide)*Math.min(Math.abs(target-slide),scene.delta*1.36);
   o.position.set(L-.089,0,z+gateZ-smooth(slide)*gateW)
 });
 front.box(L-.091,1.135,edge,.123,.346,.158,iron);
 front.glow(L-.156,1.204,edge,.018,.064,.099,gateHold(m)?0xff7348:0x65f0b5);
 front.tube(L-.169,1.087,edge,.085,.062,0xd74622,'x');
 front.tube(L,h+.169,edge,.041,.354,black);
 front.tube(L,h+.383,edge,.122,.246,black);
 [0xf9553e,0xffbc26,0x34efab].forEach((color,k)=>{
   const led=new Parts();led.glow(0,0,0,.128,.061,.128,color);
   const lamp=led.done();lamp.position.set(L,h+.463-.078*k,z+edge);
   arm.front.push(lamp);
   moving(lamp,o=>o.visible=k===(gateHold(m)?0:active(s,m)?2:1))
 });
 const shutter=new Parts();
 panel(shutter,0,0,1.14,.958,1.349);
 const hatch=shutter.done();
 hatch.traverse(o=>{o.castShadow=false});
 moving(hatch,o=>{
   const transfer=m.stock.transfer||0;
   const open=smooth(transfer/.12)-smooth((transfer-.85)/.15);
   o.position.set(dock,.376*open,z+back-.078)
 });
 const guard=front.done(),screen=rear.done();
 arm.front.push(guard);arm.dockGuards=[...arm.front,screen,hatch];
 add(guard);add(screen)
}
