import {machineSize} from './sizes.mjs';
import {machineState} from './machine-state.mjs';
import * as T from 'three';
import {Parts} from './models.js';
import {mx,tag,center} from './shop.mjs';
import {roundStock} from './drive.mjs';
import {fixture} from './robot-path.mjs';
import {buildTender} from './robot.js';
import {gateHold,swissRobot,millRail,millTender,barRobot} from './handling.mjs';
import {routePlan} from './process-route.mjs';
import {directCart} from './carts.mjs';
import {source} from './transfer.mjs';

const black=0x14202b,iron=0x314050,zinc=0xa5bac6,paint=0xffb91c,bright=0xffcb29;
const pi=Math.PI,half=pi/2;
const smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
export const guardName=m=>swissRobot(m)?'Tray robot':barRobot(m)?'Bar loading gantry':roundStock(m)?'Bar feeder':
 millRail(m)?millTender(m)?'Tending + process robots':'Process robot':'Robot tending';
export const gateLabel=m=>m.guard==='open'?'Close gate':m.guard==='reset'?'Restart':'Open gate';
const tenderEdge=m=>mx+machineSize(m).w/2+.73;
const railFront=2.30,railHeight=2.14;
function railBounds(m,plan){
 const bar=roundStock(m),last=plan.times.findLast(v=>v.pass?.robot);
 // The operator side of the stations forms the back of the enclosure.
 // Leave the next staffed operation and the return belt outside it.
 const left=bar?mx+machineSize(m).w/2+.04:tenderEdge(m);
 const right=Math.max(last?last.x+.587:plan.rail.home+.475,
   plan.delivery?.rear?plan.exitX+.54:0);
 return {bar,left,right,d:railFront,h:railHeight}
}
export function bounds(m,plan){
 if(plan?.rail){
   const rail=railBounds(m,plan);
   return millTender(m)?{...rail,left:-5.987,d:fixture.guardZ}:rail
 }
 if(roundStock(m))return {bar:true,left:-6.682,right:mx-machineSize(m).w/2-.056,d:1.016,h:1.824};
 return {bar:false,left:-5.987,right:tenderEdge(m),d:fixture.guardZ,h:2.14}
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
 if(millTender(m))guardTender(p,m,i,scene,add,moving,wall);
 if(swissRobot(m)||millRail(m))guardRail(p,m,i,scene,add,moving,wall)
}
function guardTender(p,m,i,scene,add,moving,wall){
 const direct=directCart(p,m),extra=direct?1.25:0;
 const z=center(p,i),{left:L,right,d,h}=bounds(m),R=right+extra,w=R-L,mid=(R+L)/2;
 const width=machineSize(m).w;
 const arm=buildTender(width+2*extra);
 arm.root.position.set(mx,0,z);
 scene.tenders.set(m.id,arm);add(arm.root);
 wall(mx+(fixture.railLeft+width/2+extra+.65)/2,z+fixture.railZ,width/2+extra+.65-fixture.railLeft,.879,.52,m.id);

 // The rail tender needs room for its forearm above the cart deck.
 // The shorter rail uses a smaller opening for the regular outfeed.
 const front=new Parts().at(0,z),rear=new Parts().at(0,z);
 const n=Math.ceil(w/1.265),pitch=w/n;
 for(let j=0;j<n;j++){
   panel(front,L+(j+.5)*pitch,d,pitch-.021,.139,h-.014);
   post(front,L+j*pitch,d,h)
 }
 post(front,R,d,h);wall(mid,z+d,w,.081,h,m.id);
 front.sign('ROBOT CELL',L+pitch*.5,1.421,d+.042,Math.min(.936,pitch-.111),.211,'#14212e','#ffca2a');
 front.box(mid,.018,d+.076,w,.03,.034,bright);
 const rightBack=-.577,exit=direct?2.06:1.074,exitMid=(rightBack+exit)/2;
 if(direct){
   panel(front,R,.132,1.39,.132,h,true);
   front.box(R,h-.022,exitMid,.061,.044,exit-rightBack,paint)
 }else{
   panel(front,R,exitMid,exit-rightBack-.022,1.542,h,true);
   panel(front,R,exitMid,exit-rightBack-.022,.132,.553,true)
 }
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
 gateSignal(front,L,z,edge,h,p.shop,m,moving,arm.front);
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

function gateSignal(b,x,z,edge,h,s,m,moving,screens,face=false){
 const lensColor=gateHold(m)?0xff7348:0x65f0b5;
 if(face){
   b.box(x,1.135,edge+.091,.158,.346,.123,iron);
   b.glow(x,1.204,edge+.156,.099,.064,.018,lensColor);
   b.tube(x,1.087,edge+.169,.085,.062,0xd74622,'z')
 }else{
   b.box(x-.091,1.135,edge,.123,.346,.158,iron);
   b.glow(x-.156,1.204,edge,.018,.064,.099,lensColor);
   b.tube(x-.169,1.087,edge,.085,.062,0xd74622,'x')
 }
 b.tube(x,h+.169,edge,.041,.354,black);
 b.tube(x,h+.383,edge,.122,.246,black);
 const led=new Parts();
 led.glow(0,0,0,.128,.061,.128,0xffffff);
 const lamp=led.done(),lens=lamp.children[0];
 const levels={alarm:[.463,0xff3025],idle:[.385,0xffda0e],production:[.307,0x17ff66]};
 screens.push(lamp);
 let last;
 moving(lamp,o=>{
   const {state}=machineState(s,m);
   if(last===state)return;
   last=state;
   o.visible=state!=='off';
   if(!o.visible)return;
   const [height,color]=levels[state];
   o.position.set(x,h+height,z+edge);
   lens.setColorAt(0,new T.Color(color));lens.instanceColor.needsUpdate=true
 })
}

// Keep the side entrance on the machine side of the slide. The leaf
// retracts toward the aisle into a pocket parallel to the fixed mesh.
function railGate(b,L,z,h,d,bar,m,scene,moving,wall,screens){
 const from=.724,to=1.51,w=to-from,pocket=bar?L-.076:L,track=pocket+.076;
 const gate=new Parts();
 panel(gate,0,0,w-.009,.126,h-.017,false,bright);
 gate.box(0,h-.216,.033,.619,.231,.014,black);
 gate.sign(tag(m),0,h-.216,.041,.561,.156,'white','#152634');
 gate.box(-.159,1.062,.033,.097,.318,.014,black);
 gate.box(-.147,1.062,.042,.031,.238,.01,zinc);
 const leaf=gate.done();
 leaf.name='Process cell sliding gate';leaf.rotation.y=-half;
 leaf.traverse(o=>{o.castShadow=false});screens.push(leaf);
 const target=m.guard==='open'?1:0;
 let slide=scene.gateMotion===m.id?1-target:target;
 moving(leaf,o=>{
   if(scene.delta>0)slide+=Math.sign(target-slide)*Math.min(Math.abs(target-slide),scene.delta*1.36);
   o.position.set(track,0,z+from+(.5+smooth(slide))*w)
 });
 b.box(track,h+.034,to,.097,.067,w*2+.092,black);
 b.box(track,h+.074,to,.108,.024,w*2+.103,bright);
 panel(b,pocket,(to+d)/2,d-to-.018,.132,h,true);
 post(b,pocket,to,h);
 wall(pocket,z+(to+d)/2,.083,d-to,h,m.id);
 if(m.guard!=='open')wall(track,z+(from+to)/2,.083,w,h,m.id);
 // The Swiss casting closes the inlet. A hand-loaded mill instead
 // passes its part through the slot above the output rollers.
 if(bar){
   b.box(L,h/2,from,.062,h,.078,bright)
 }else beltWindow(b,L,z,from,h,m,wall,true)
}

function beltWindow(b,x,z,end,h,m,wall,inlet=false){
 const back=-.575,mid=(back+end)/2;
 for(const [bottom,top] of [[.132,.553],[1.542,h]])panel(b,x,mid,end-back-.018,bottom,top,true);
 // Keep the mill landing's support and the adjacent station clear.
 post(b,x+(inlet?.062:0),end,h);post(b,x,back,h);
 wall(x,z+mid,.082,end-back,h,m.id)
}

function guardRail(p,m,i,scene,add,moving,wall){
 const plan=routePlan(p,m,i),{z,times}=plan;
 if(!plan.rail)return;
 const {left:L,right:R,d,h,bar}=railBounds(m,plan),b=new Parts().at(0,z);
 const screens=[];
 scene.guardScreens.set(m.id,screens);
 const shared=millTender(m);
 if(!shared)railGate(b,L,z,h,d,bar,m,scene,moving,wall,screens);
 // A fully automated mill shares its existing partition and gate. The
 // robot loading a vise and the one serving the line have separate tracks.
 const loading=plan.delivery?.rear,front=bar?L-.076:L,width=R-front;
 const opening=loading?Math.max(front,plan.exitX-1.06):R,span=opening-front;
 const count=Math.ceil(span/1.265),pitch=span/(count||1);
 for(let j=0;j<count;j++){
   const x=front+j*pitch;
   panel(b,x+pitch/2,d,pitch-.018,.136,h);
   post(b,x,d,h)
 }
 if(loading){
   const mid=(opening+R)/2;
   post(b,opening,d,h);
   for(const [bottom,top] of [[.136,.805],[1.86,h]])panel(b,mid,d,R-opening-.018,bottom,top);
   b.sign('CART LOAD',mid,.645,d+.04,.818,.128,'#14212e','#ffca2a')
 }
 post(b,R,d,h);
 if(!shared)gateSignal(b,front,z,d,h,p.shop,m,moving,screens,true);
 b.sign(bar?'TRAY CELL':'PROCESS CELL',front+pitch/2,1.443,d+.041,
   Math.min(.93,pitch-.095),.205,'#14212e','#ffca2a');
 b.box((front+R)/2,.018,d+.076,width,.03,.034,bright);
 wall((front+R)/2,z+d,width,.081,h,m.id);

 // Behind the belt, close only the open span between the machine and
 // the first station. Leave access for staff and reject bins on the far side.
 const far=times[0]?Math.min(R,times[0].x-.578):R;
 const back=-.575;
 if(far-L>.092){
   const n=Math.ceil((far-L)/1.265),step=(far-L)/n;
   for(let j=0;j<n;j++){
     panel(b,L+(j+.5)*step,back,step-.018,.132,h);
     if(j)post(b,L+j*step,back,h)
   }
   wall((L+far)/2,z+back,far-L,.081,h,m.id)
 }
 const join=far<R;
 const edge=.751;
 if(!join)beltWindow(b,R,z,edge,h,m,wall);
 else post(b,R,edge,h);
 panel(b,R,(edge+d)/2,d-edge-.018,.132,h,true);
 wall(R,z+(edge+d)/2,.082,d-edge,h,m.id);
 const mesh=b.done();mesh.name='Process rail guard';
 add(mesh);screens.push(mesh)
}
