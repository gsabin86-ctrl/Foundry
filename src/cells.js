import {dry} from './fluids.mjs';
import * as T from 'three';
import {Parts} from './models.js';
import {catalog,mx,tag,center} from './shop.mjs';
import {active,metals} from './ops.mjs';
import {roundStock} from './drive.mjs';
import {gateHold} from './handling.mjs';

const black=0x14202b,iron=0x314050,zinc=0xa5bac6,paint=0xffb91c,bright=0xffcb29,shade=0xe28a06;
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
// A two-link arm with a vertical gripper and a rotary base. The wrist visits
// the exposed row of blanks, clears the tray rim, then turns to the mill port.
function tender(p,m,z,moving,scene){
 const base=new T.Group(),fixed=new Parts(),x=mx-2.226;
 fixed.tube(0,.121,0,.52,.237,black);fixed.tube(0,.253,0,.47,.187,paint);
 fixed.tube(0,.341,0,.402,.071,shade);
 for(let j=0;j<8;j++)fixed.tube(.215*Math.cos(j*pi/4),.241,.215*Math.sin(j*pi/4),.027,.042,zinc);
 base.add(fixed.done());
 const rotary=new T.Group();base.add(rotary);
 function link(len,w,first){
   const b=new Parts(),h=w*.91;
   b.soft(len*.48,0,0,len,w,h,paint);
   for(const side of [-1,1]){
     b.soft(len*.52,0,side*h*.504,len*.665,w*.63,.033,first?shade:bright);
     b.tube(0,0,side*(h*.55),w*1.24,.111,black,'z');
     b.tube(0,0,side*(h*.55+.061),w*.73,.024,iron,'z');
     for(let j=0;j<4;j++)b.tube(Math.cos(half*j)*w*.263,Math.sin(half*j)*w*.263,side*(h*.55+.075),.021,.013,zinc,'z')
   }
   b.tube(len,0,0,w*1.08,h,paint,'z');
   b.tube(len*.49,w*.489,0,.041,len*.818,black,'x');
   if(!first)b.sign('R  /  '+String(m.id).padStart(2,'0'),len*.55,0,h*.51+.021,len*.51,w*.425,'#e4f0f9','#142432');
   return b.done()
 }
 const a=.803,b=.762,upper=link(a,.232,true),lower=link(b,.177,false);
 rotary.add(upper,lower);
 const head=new Parts();
 head.tube(0,0,0,.193,.235,iron,'z');head.tube(0,0,0,.132,.26,bright,'z');
 head.tube(0,-.094,0,.122,.167,zinc);
 head.soft(0,-.201,0,.162,.086,.253,black);
 const grip=head.done(),fingers=[];
 for(const d of [-1,1]){
  const f=new Parts();f.box(0,-.297,0,.102,.126,.034,zinc);f.box(0,-.352,-d*.014,.102,.025,.053,iron);
  const finger=f.done();fingers.push(finger);grip.add(finger)
 }
 const part=new Parts();part.soft(0,-.371,0,.185,.253,.192,metals[m.material].metal);
 const payload=part.done();grip.add(payload);rotary.add(grip);
 base.traverse(o=>{o.castShadow=false});base.position.set(x,.808,z);
 let phase=scene.armPhases.get(m.id)??.14;
 moving(base,()=>{
   if(active(p.shop,m))phase=(phase+scene.delta/6.8)%1;
   scene.armPhases.set(m.id,phase);
   const turn=smooth((phase-.228)/.21)-smooth((phase-.691)/.234);
   const reach=smooth((phase-.022)/.084)-smooth((phase-.138)/.091);
   const drop=smooth((phase-.436)/.105)-smooth((phase-.59)/.1);
   const t=Math.max(0,Math.min(1,turn));
   const r=1.022+.126*reach-.411*t+.174*drop;
   const y=1.164-.508*reach-.414*drop;
   const elbow=Math.acos(Math.max(-1,Math.min(1,(r*r+y*y-a*a-b*b)/(2*a*b))));
   const angle=Math.atan2(y,r)+Math.atan2(b*Math.sin(elbow),a+b*Math.cos(elbow));
   rotary.rotation.y=pi*(1-t);
   upper.position.y=.375;upper.rotation.z=angle;
   lower.position.set(a*Math.cos(angle),.375+a*Math.sin(angle),0);lower.rotation.z=angle-elbow;
   grip.position.set(r,.375+y,0);
   payload.visible=phase>.13&&phase<.562&&m.stock.local>0;
   fingers.forEach((f,i)=>f.position.z=(i?1:-1)*(payload.visible?.114:.151))
 })
}
export function guarding(p,m,i,scene,add,moving,wall){
 const z=center(p,i),{bar,left:L,right:R,d,h}=bounds(m),w=R-L,mid=(R+L)/2;
 const s=p.shop,b=new Parts().at(0,z);
 tender(p,m,z,moving,scene);
 // Fixed panels meet the machine casting. The operator face remains clear.
 b.shadow(mid,0,w*1.279,2*d+.605);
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
   moving(lamp,o=>o.visible=k===(gateHold(m)?0:active(s,m)?2:1))
 });
 b.sign('ROBOT CELL',L+pitch*.5,1.421,d+.042,Math.min(.936,pitch-.111),.211,'#14212e','#ffca2a');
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
   const port=new Parts();
   port.box(0,1.605,0,.059,1.385,.925,black);
   port.box(-.063,1.539,0,.066,.813,.791,0x29485b);
   for(const t of [-1,1])port.box(-.075,1.605,t*.435,.086,1.335,.069,zinc);
   port.sign('AUTO PORT',-.095,2.099,0,.754,.128,'white','#13253a',-half);
   const o=port.done();o.position.set(R+.058,0,z);add(o)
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
