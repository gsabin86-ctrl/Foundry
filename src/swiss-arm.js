import * as T from 'three';
import {Parts} from './models.js';
import {fixture} from './robot-path.mjs';
import {articulatedArm} from './robot.js';

const steel=0x8798a6,bright=0xc4cdd3,graphite=0x35434e,ink=0x182129,
 amber=0xffbd06,teal=0x39dfb6,blue=0x196eb2;
const scale=.792,shoulderY=1.20,mountZ=1.72;
const drop=.245;

function linearAxis(left,right,z){
 const mid=(left+right)/2,length=right-left+.76,b=new Parts().at(mid,z);
 b.shadow(0,0,length+.23,.88);
 b.fold(0,.117,0,length,.126,.419,graphite);
 b.fold(0,.18,0,length-.016,.017,.42,ink);
 b.box(0,.094,.266,length,.024,.113,steel);
 b.box(0,.113,.318,length,.034,.014,graphite);
 const feet=Math.ceil(length/.62),bolts=feet*4,teeth=Math.ceil(length/.035);
 for(let i=0;i<feet;i++){
   const x=length*((i+.5)/feet-.5);
   b.fold(x,.029,0,.219,.057,.534,ink);
   for(const side of [-1,1])for(const end of [-1,1]){
     b.tube(x+side*.078,.06,end*.237,.032,.012,steel);
     b.tube(x+side*.078,.072,end*.237,.018,.016,bright)
   }
 }
 for(const s of [-1,1]){
   b.box(0,.198,s*.147,length,.026,.069,steel);
   b.box(0,.214,s*.147,length,.016,.044,bright);
   for(let i=0;i<bolts;i++)b.tube(length*((i+.5)/bolts-.5),.222,s*.147,.012,.003,graphite);
   const x=s*(length/2-.027);
   b.fold(x,.242,0,.064,.136,.414,amber);
   b.fold(x,.313,0,.068,.011,.418,ink);
   for(const d of [-1,1]){
     b.tube(x,.323,d*.141,.018,.012,bright);
     b.tube(x-s*.044,.274,d*.141,.045,.024,ink,'x')
   }
 }
 b.box(0,.195,0,length,.024,.068,graphite);
 for(let i=0;i<teeth;i++)b.box(length*((i+.5)/teeth-.5),.211,0,.02,.01,.059,steel);
 return b.done()
}

// Drag chain from the rail midpoint to the drive. For each metre of
// carriage travel the return loop advances half a metre.
function cableChain(root,left,right,z){
 const anchor=(left+right)/2,r=.063,straight=(right-left)/2+.039;
 const length=straight+Math.PI*r,count=Math.ceil(length/.043),pitch=length/count;
 const links=new Parts();
 for(let i=0;i<count;i++){
   links.box(0,0,0,.96*pitch,.035,.069,ink);
   links.tube(0,0,0,.015,.08,i%5?steel:amber,'z')
 }
 const chain=links.done();chain.position.set(anchor,.187,z+.271);root.add(chain);
 const segments=chain.children.map(mesh=>{
   const shape=new T.Matrix4();mesh.getMatrixAt(0,shape);
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
   mesh.boundingSphere=new T.Sphere(new T.Vector3(),straight+.2);
   return {mesh,shape}
 });
 const turn=new T.Matrix4(),matrix=new T.Matrix4();
 return x=>{
   const bend=(x-anchor+straight)*.5;
   for(let i=0;i<count;i++){
     const s=(i+.5)*pitch-bend,a=T.MathUtils.clamp(s/r,0,Math.PI);
     const dx=s<0?s:s>Math.PI*r?Math.PI*r-s:r*Math.sin(a);
     turn.makeRotationZ(a).setPosition(bend+dx,-r*Math.cos(a),0);
     for(const {mesh,shape} of segments)mesh.setMatrixAt(i,matrix.multiplyMatrices(turn,shape))
   }
   for(const {mesh} of segments)mesh.instanceMatrix.needsUpdate=true
 }
}

function slide(){
 const b=new Parts(),top=shoulderY-(fixture.shoulder-fixture.base)*scale;
 b.fold(0,.278,0,.532,.058,.452,ink);
 b.fold(0,.315,0,.526,.021,.447,steel);
 b.fold(0,.284,.261,.094,.064,.11,graphite);
 b.box(0,.27,-.228,.498,.018,.006,amber);
 b.fold(0,(top+.298)/2,0,.332,top-.358,.335,graphite);
 b.fold(0,top-.058,0,.349,.064,.349,ink);
 b.fold(0,top-.016,0,.484,.032,.484,steel);
 for(const side of [-1,1]){
   for(const end of [-1,1]){
     b.fold(side*.169,.235,end*.147,.149,.04,.095,graphite);
     b.tube(side*.232,.327,end*.187,.028,.009,ink);
     b.tube(side*.232,.337,end*.187,.016,.011,bright)
   }
   b.beam([side*.237,.33,0],[side*.16,.547,0],.03,.072,steel);
   for(let i=0;i<6;i++)b.box(side*.166,.58+i*.019,0,.009,.007,.17,ink)
 }
 b.fold(0,.55,.169,.29,.398,.012,ink);
 b.fold(0,.55,.176,.28,.388,.011,graphite);
 b.soft(.108,.549,.188,.021,.105,.019,ink);
 b.fold(-.035,.673,.185,.143,.062,.009,ink);
 b.glow(-.044,.673,.191,.088,.006,.002,teal);
 b.tube(.067,.674,.186,.041,.016,amber,'z');
 b.tube(.067,.674,.201,.029,.02,0xe03723,'z');
 b.box(0,top-.053,.177,.299,.018,.005,amber);
 b.sign('R6    /    LINEAR AXIS',0,.43,.183,.227,.045,'#ecf4fa','#1f2a33');
 return b.done()
}

// The right-angle extension keeps the bulky wrist outside the sweep of
// the head. The parallel slide approaches the stock from above. The pads
// close on the OD, including on parts with a through bore. Plate tooling
// uses a longer cross-slide and two broad contact faces on each side.
function endEffector(plate,nose){
 const tool=new T.Group(),b=new Parts();
 const coupling=drop-.168*scale-.011;
 const half=plate?plate+.062:.1195;
 b.tube(0,coupling,0,.091,.022,graphite);
 b.tube(0,coupling-.012,0,.096,.009,steel);
 b.tube(0,coupling-.02,0,.085,.009,ink);
 b.fold(0,.086,0,.088,.037,.092,graphite);
 b.fold(0,.087,-nose/2,.053,.031,nose,steel);
 b.box(0,.105,-nose/2,.043,.005,nose,ink);
 b.fold(0,.092,-nose+.022,.092,.04,.104,graphite);
 b.fold(0,.091,-nose,2*half,.025,.047,ink);
 b.box(0,.106,-nose,2*half-.01,.006,.042,bright);
 b.box(0,.077,-nose,2*half-.007,.006,.023,steel);
 b.box(0,.073,-nose,2*half-.018,.004,.008,ink);
 for(const side of [-1,1]){
   const x=side*.033;
   b.tube(x,.095,-nose/2,.009,nose-.061,side<0?blue:ink,'z');
   for(const z of [-.04,-nose+.071]){
     b.tube(x,.095,z,.014,.025,bright,'z');
     b.tube(x,.105,z,.011,.018,steel)
   }
   for(const z of [-.111,-.275])b.tube(x,.107,z,.008,.004,bright);
   b.fold(side*(half-.0035),.091,-nose,.011,.029,.048,steel);
   b.tube(side*(half-.0165),.11,-nose,.011,.005,graphite)
 }
 for(const z of [-.111,-.275])b.fold(0,.093,z,.082,.024,.014,graphite);
 b.glow(0,.114,-nose+.039,.034,.004,.011,teal);
 const head=b.done(),pads=[];
 head.position.y=-drop/scale;head.scale.setScalar(1/scale);
 tool.add(head);
 for(const side of [-1,1]){
   const jaw=new Parts();
   if(plate){
     jaw.fold(.011*side,.064,0,.042,.018,.058,steel);
     jaw.fold(.008*side,.044,0,.013,.025,.086,bright);
     jaw.box(.006*side,.021,0,.008,.034,.099,graphite);
     for(const end of [-1,1]){
       jaw.fold(.006*side,0,end*.034,.008,.026,.027,steel);
       jaw.box(.001*side,0,end*.034,.002,.023,.024,ink);
       jaw.tube(.0105*side,.006,end*.034,.006,.001,ink,'x')
     }
   }else{
     // The narrow closing surfaces fit between 16 mm pitch wells.
     jaw.fold(.008*side,.066,0,.015,.016,.033,steel);
     jaw.box(.002*side,.033,0,.003,.059,.008,bright);
     jaw.box(.0015*side,.001,0,.002,.006,.005,steel);
     jaw.box(.00025*side,0,0,.0005,.004,.004,ink);
     jaw.tube(.009*side,.066,.017,.006,.003,ink,'z')
   }
   const pad=jaw.done();
   pad.name=(side<0?'Left':'Right')+(plate?' plate jaw':' OD pad');
   pad.position.z=-nose;head.add(pad);pads.push(pad)
 }
 return {tool,close(grip,radius){
   const gap=plate?plate+(1-grip)*.006:radius+(1-grip)*(.002+.005*T.MathUtils.smoothstep(radius,.021,.045));
   pads[0].position.x=-gap;pads[1].position.x=gap
 }}
}

// The rail starts at the outfeed and ends at the last automated station.
// All carriage positions and tool-center targets are world coordinates.
export function swissArm(start,z,add,endX=start,id){
 return transferArm(start+.31,endX,z,add,0,id)
}
export function transferArm(left,endX,z,add,plate=0,id){
 const right=Math.max(left,endX),axisZ=z+mountZ;
 const root=linearAxis(left,right,axisZ),chain=cableChain(root,left,right,axisZ);
 // The plate gripper also has to reach the mill's guarded landing.
 const nose=plate?.495:.416;
 const carriage=slide(),base=new T.Group(),{tool,close}=endEffector(plate,nose);
 const {platform,rotor,setJoints}=articulatedArm(tool,id,plate?'Mill transfer robot':'Swiss transfer robot');
 const {arm,fore,offset,shoulder}=fixture;
 const name=plate?'Mill post-process':'Swiss tray transfer';
 root.name=name+' rail';
 carriage.name=name+' arm';
 base.add(platform,rotor);base.scale.setScalar(scale);
 base.position.y=shoulderY-shoulder*scale;
 rotor.traverse(o=>{o.castShadow=false});
 carriage.add(base);root.add(carriage);add(root);
 const park=new T.Vector3(left,1.30,z+.83);
 const previous=new T.Vector3(Infinity,0,0);
 let position,previousTurn;
 function move(x){
   x=T.MathUtils.clamp(x,left,right);
   if(x===position)return;
   position=x;
   carriage.position.set(x,0,axisZ);
   chain(x);park.x=x
 }
 // J5 cancels forearm pitch and J6 keeps the jaws parallel with machine X.
 function pose(target,grip=0,radius=.03,turn=0){
   const p=target??park;
   // Retain the same grip while turning the work to fit a cart slot.
   // Offset the wrist by the rotated extension before solving the arm.
   const dx=p.x-position+nose*Math.sin(turn),dz=axisZ-p.z-nose*Math.cos(turn);
   close(target?grip:0,radius);
   // On a rail move in the folded position only the cable chain flexes.
   if(previous.x===dx&&previous.y===p.y&&previous.z===dz&&previousTurn===turn)return;
   previous.set(dx,p.y,dz);previousTurn=turn;
   const yaw=Math.atan2(dz,dx),reach=Math.hypot(dx,dz)/scale-offset;
   const dy=(p.y+drop-shoulderY)/scale;
   const cosine=(reach*reach+dy*dy-arm*arm-fore*fore)/(2*arm*fore);
   const bend=Math.acos(T.MathUtils.clamp(cosine,-1,1));
   const lift=Math.atan2(dy,reach)+Math.atan2(fore*Math.sin(bend),arm+fore*Math.cos(bend));
   setJoints({yaw,lift,bend,roll:0,pitch:bend-lift-Math.PI/2,twist:turn-yaw})
 }
 move(left);pose(null);
 return {root,pose,move,carriage}
}
