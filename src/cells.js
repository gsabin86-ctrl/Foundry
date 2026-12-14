import {dry} from './fluids.mjs';
import * as T from 'three';
import {Parts} from './models.js';
import {catalog,mx,tag,center} from './shop.mjs';
import {active,metals} from './ops.mjs';
import {roundStock} from './drive.mjs';
import {buildTender} from './robot.js';
import {gateHold} from './handling.mjs';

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
 return active(s,m)?'Running':'Standby'
}
export function bounds(m){
 const bar=roundStock(m);
 return {bar,left:bar?-6.682:-5.987,right:mx-catalog[m.kind].w/2-.056,d:bar?1.016:1.362,h:bar?1.824:2.14}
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
function tender(p,m,z,moving,scene,wallX){
 const x=mx-2.226;
 const arm=buildTender(x,z,wallX-x,metals[m.material].metal,scene.trays.get(m.id));
 let phase=scene.armPhases.get(m.id)??.14,pocketCount=m.stock.local;
 arm.restore=()=>arm.update(phase,m.stock.local>0,m.stock.local,pocketCount);
 scene.tenders.set(m.id,arm);
 moving(arm.root,()=>{
   if(scene.study)return;
   if(active(p.shop,m))phase=(phase+scene.delta/9)%1;
   // Switch targets while facing the mill, never halfway through a pick.
   if(!pocketCount||!m.stock.local||(phase>.502&&phase<.708))pocketCount=m.stock.local;
   scene.armPhases.set(m.id,phase);
   arm.restore()
 });
 return arm
}
export function guarding(p,m,i,scene,add,moving,wall){
 const z=center(p,i),{left:L,right:R,d,h}=bounds(m),w=R-L,mid=(R+L)/2;
 const s=p.shop,arm=tender(p,m,z,moving,scene,R+.056);
 let b=new Parts().at(0,z);
 // Fixed panels meet the machine casting. The operator face remains clear.
 const gateW=1.071,edge=R-gateW-.051;
 const n=Math.ceil((edge-L)/1.42),pitch=(edge-L)/n;
 for(let j=0;j<n;j++){
  panel(b,L+(j+.5)*pitch,d,pitch-.018,.139,h-.014);
  post(b,L+j*pitch,d,h)
 }
 post(b,edge,d,h);post(b,R,d,h);
 b.box((R+edge)/2,h+.046,d,gateW+.198,.076,.082,black);
 b.box((R+edge)/2,h+.086,d,gateW+.191,.033,.084,bright);
 wall((edge+L)/2,z+d,edge-L,.085,h,m.id);
 if(m.guard!=='open')wall((edge+R)/2,z+d,R-edge,.083,h,m.id);
 // Number plate, latch, floor guides and indicator column.
 const gate=new Parts();
 panel(gate,0,0,gateW,.1,h-.025,false,bright);
 gate.box(0,h-.218,.038,.812,.255,.071,black);
 gate.sign(tag(m),0,h-.216,.078,.728,.205,'white','#152634');
 for(const y of [.916,1.206])gate.box(.404,y,.071,.077,.034,.082,iron);
 gate.tube(.404,1.061,.116,.042,.331,black);
 gate.box(.404,1.064,.122,.041,.167,.041,bright);
 const gateObject=gate.done();gateObject.traverse(o=>{o.castShadow=false});
 arm.front.push(gateObject);
 const end=m.guard==='open'?1:0;
 let slide=scene.gateMotion===m.id?1-end:end;
 moving(gateObject,o=>{
   if(scene.delta>0)slide+=Math.sign(end-slide)*Math.min(Math.abs(end-slide),scene.delta*1.36);
   o.position.set((R+edge)/2-smooth(slide)*1.067,0,z+d+.078)
 });
 b.box(R,1.135,d+.091,.158,.346,.123,iron);
 b.glow(R,1.204,d+.156,.099,.064,.018,gateHold(m)?0xff7348:0x65f0b5);
 b.tube(R,1.087,d+.169,.085,.062,0xd74622,'z');
 b.tube(R,h+.169,d,.041,.354,black);
 b.tube(R,h+.383,d,.122,.246,black);
 [0xf9553e,0xffbc26,0x34efab].forEach((color,k)=>{
   const led=new Parts();led.glow(0,0,0,.128,.061,.128,color);
   const lamp=led.done();lamp.position.set(R,h+.463-.078*k,z+d);
   arm.front.push(lamp);
   moving(lamp,o=>o.visible=k===(gateHold(m)?0:active(s,m)?2:1))
 });
 b.sign('ROBOT CELL',L+pitch*.5,1.421,d+.042,Math.min(.936,pitch-.111),.211,'#14212e','#ffca2a');
 const front=b.done();arm.front.push(front);add(front);
 b=new Parts().at(0,z);
 b.shadow(mid,0,w*1.279,2*d+.605);
 for(const x of [L,R])post(b,x,-d,h);
 {
   for(let j=0;j<2;j++)panel(b,mid+(j-.5)*w/2,-d,w/2,.124,h);
   post(b,mid,-d,h);wall(mid,z-d,w,.081,h,m.id);
   // Mill pallet transfer opens on the stock lane.
   for(const a of [-1,1]){
     panel(b,L,a*(d+.696)/2,d-.696,.132,h,true);
     post(b,L,a*.698,h)
   }
   wall(L,z,.083,2*d,h,m.id);
 }
 const shutter=new Parts(),count=1,len=1.39;
 for(let j=0;j<count;j++)panel(shutter,((j+.5)/count-.5)*len,0,len/count,.083,h-.078);
 const hatch=shutter.done();hatch.rotation.y=half;
 hatch.traverse(o=>o.castShadow=false);
 moving(hatch,o=>{
   const loading=s.line.haul?.id===m.id&&s.line.haul.source!=='inbound';
   const open=loading?smooth(s.line.haul.time/.157):0;
   o.scale.y=1-.94*open;o.position.set(L,2.487*open,z)
 });

 // A small floor sill visually separates the access lane from the chip route.
 b.box(mid,.018,d+.15,w,.03,.034,bright);
 add(b.done())
}
