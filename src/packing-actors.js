import * as T from 'three';
import {Parts} from './models.js';
import {person} from './people.js';
import {articulatedArm} from './robot.js';
import {fixture as f} from './robot-path.mjs';

const steel=0x8598a6,chrome=0xb7c2ca,ink=0x18212b,dark=0x31404d,blue=0x196cb6,
 amber=0xffb20a,teal=0x14af9d,fabric=0x244755,clamp=T.MathUtils.clamp;
const waiting=[-.31,1.105,0];

// A short lateral slide lets the seated packer move between the infeed
// and the far slots without dragging a wheeled stool or stretching arms.
function seat(){
 const b=new Parts(),s=new Parts();
 for(const side of [-1,1]){
   const z=side*.122;
   b.fold(0,.038,z,1.036,.044,.064,dark);
   b.box(0,.067,z,1.003,.018,.033,steel);
   b.box(0,.078,z,1.003,.005,.018,chrome);
   b.fold(side*.506,.073,0,.037,.104,.328,ink);
   for(const d of [-1,1]){
     b.tube(d*.473,.084,z,.021,.012,chrome);
     s.fold(d*.129,.096,z,.097,.044,.068,dark)
   }
   s.beam([side*.16,.13,-.097],[side*.16,.199,-.422],.032,.042,dark);
   s.soft(side*.103,.224,-.492,.181,.01,.233,ink);
   for(let j=0;j<9;j++)s.box(side*.103,.23,-.582+.023*j,.155,.003,.005,steel)
 }
 s.fold(0,.208,-.492,.427,.026,.268,dark);
 s.fold(0,.13,0,.387,.037,.318,ink);
 s.tube(0,.239,0,.126,.198,dark);
 s.tube(0,.324,0,.133,.025,ink);
 s.tube(0,.416,0,.072,.184,chrome);
 s.tube(0,.492,0,.124,.029,ink);
 s.beam([.06,.478,0],[.24,.449,.025],.016,.012,steel);
 s.soft(.243,.45,.025,.064,.022,.048,amber);
 s.soft(0,.525,-.038,.415,.054,.383,dark);
 s.soft(0,.564,-.038,.431,.07,.4,fabric);
 s.fold(0,.529,.168,.082,.044,.119,dark);
 s.beam([0,.527,.207],[0,.907,.239],.074,.032,dark);
 s.soft(0,.884,.214,.376,.237,.055,dark,.086);
 s.soft(0,.886,.177,.373,.23,.056,fabric,.086);
 s.box(0,.947,.247,.164,.011,.009,teal,.086);
 const root=b.done(),slider=s.done();
 root.add(slider);root.position.z=.497;
 return {root,slider}
}

function operator(index){
 const {root,slider}=seat(),worker=person(index);
 root.name='Seated packing station';
 worker.root.position.y=.599;slider.add(worker.root);
 slider.traverse(o=>{o.castShadow=false});
 return {root,update({point,width,height,grip=0,time=0,active=false,employee}){
   worker.root.visible=active&&!!employee;
   if(worker.root.visible)worker.dress(employee);
   const [x,y,z]=active&&point?point:waiting;
   const small=width<.04;
   slider.position.x=clamp(.71*x-(small?.119:0),-.268,.246);
   if(!worker.root.visible)return;
   const dx=x-slider.position.x,dz=root.position.z-z,top=y+height/2;
   const bend=clamp(.14+(dz-.41)*1.06+.19*(1.1-y),.06,.49);
   const gap=.5*width+(1-grip)*(small?.012:.025);
   // Turn the wrists up on the carry stroke. Keep the contact anchored
   // on the stock as the fingers change angle and return to vertical.
   const aboveBox=T.MathUtils.smoothstep(x,-.31,-.12);
   const lift=T.MathUtils.smoothstep(top,1.13,1.47);
   const tilt=small?.82*lift:1.17*(lift-1);
   const edge=top-Math.min(.017+.024*lift,.45*height);
   const side=s=>[dx+s*(gap+.01),edge-.082*Math.sin(tilt)-worker.root.position.y,.082*Math.cos(tilt)-dz];
   // Rest the free palm on the knee during a precision pinch. For plates
   // the two hands approach from above and close on opposite edges.
   const left=small?[-.16,.208,-.237]:side(-1);
   const right=small?[dx,top-Math.min(.008,height*.46)-worker.root.position.y,-dz]:side(1);
   const elbow=clamp((1.092-top)*3-(1-aboveBox)*.86,-.88,.34);
   worker.pose({left,right,sitting:true,bend,time,
     turn:-Math.atan2(dx,dz),look:clamp(Math.atan2(1.345-y,dz)-bend*.17,-.48,.73),
     packing:{pinch:small?gap*2:0,tilt,elbow}})
 }}
}

const scale=.525,shoulderY=1.49,rear=.525;
function pedestal(){
 const b=new Parts(),h=shoulderY-(f.shoulder-f.base)*scale;
 b.fold(0,.048,0,.441,.069,.423,dark);
 b.fold(0,h/2+.026,0,.334,h-.073,.339,dark);
 b.fold(0,h-.029,0,.412,.058,.402,ink);
 b.box(0,h-.045,0,.413,.011,.403,amber);
 for(const s of [-1,1]){
   b.fold(s*.169,.671,0,.012,1.021,.291,steel);
   b.box(s*.177,1.056,0,.005,.067,.22,ink);
   for(let i=0;i<8;i++)b.box(s*.176,.274+i*.024,0,.013,.011,.203,ink);
   for(const t of [-1,1])b.tube(s*.194,.091,t*.183,.028,.025,chrome)
 }
 b.fold(0,.65,.175,.284,1.013,.017,ink);
 b.fold(0,.65,.187,.274,1.003,.016,dark);
 b.soft(.092,.708,.206,.028,.131,.026,ink);
 b.tube(-.063,1.016,.204,.065,.015,amber,'z');
 b.tube(-.063,1.016,.223,.041,.027,0xd03a20,'z');
 b.glow(.045,1.016,.197,.071,.012,.006,teal);
 for(let i=0;i<6;i++)b.box(0,.237+.022*i,.196,.177,.011,.008,ink);
 return b.done()
}

// The compact parallel gripper uses narrow pads for the 6 mm gaps
// between parts. It takes the OD, including on sleeves with a through bore.
function gripper(){
 const b=new Parts();
 b.tube(0,-.193,0,.148,.062,dark);
 b.tube(0,-.23,0,.146,.019,steel);
 b.tube(0,-.248,0,.139,.017,ink);
 for(const side of [-1,1]){
   b.tube(.065*side,-.162,.059,.029,.044,blue);
   b.tube(.065*side,-.188,.059,.039,.015,chrome);
   b.tube(.047*side,-.194,.059,.028,.046,dark,'x')
 }
 const tool=b.done(),beam=new Parts(),pads=[];
 const barrels=[.045,.036,.027].map(d=>{
   const stage=new Parts();
   stage.tube(0,.5,0,d,1,chrome);
   stage.tube(0,.03,0,d+.004,.06,dark);
   const tube=stage.done();
   tube.scale.x=tube.scale.z=1/scale;
   tool.add(tube);
   return tube
 });
 beam.fold(0,.046,0,1,.023,.042,dark);
 beam.box(0,.036,.021,1,.005,.003,chrome);
 beam.box(0,.034,0,.95,.007,.009,steel);
 const guide=beam.done(),slide=new T.Group();
 const block=new Parts();
 block.tube(0,.065,0,.046,.018,ink);
 block.tube(0,.074,0,.045,.005,amber);
 block.glow(0,.048,.022,.015,.006,.002,teal);
 for(const s of [-1,1]){
   const a=new Parts();
   a.soft(s*.005,.028,0,.013,.015,.026,steel);
   a.box(s*.002,.011,0,.003,.024,.013,chrome);
   a.box(s*.001,.004,0,.002,.009,.013,ink);
   const pad=a.done();pads.push(pad);slide.add(pad)
 }
 slide.add(guide,block.done());
 // Scale the robot castings only. Tooling here is sized in station metres.
 slide.scale.setScalar(1/scale);tool.add(slide);
 return {tool,place(width,extension,gap){
   slide.position.y=-extension/scale;
   const stroke=((extension-.065)/scale-.25)/barrels.length;
   barrels.forEach((tube,i)=>{
     tube.scale.y=stroke;
     tube.position.y=-.25-(i+1)*stroke
   });
   guide.scale.x=Math.max(.063,width+.052);
   pads[1].position.x=width/2+gap;
   pads[0].position.x=-pads[1].position.x
 }}
}

function automatic(lane){
 const root=pedestal(),base=new T.Group(),{tool,place}=gripper();
 const {platform,rotor,setJoints}=articulatedArm(tool,'pack:'+lane,'Packing robot');
 root.name='Automatic carton packing robot';
 base.add(platform,rotor);base.scale.setScalar(scale);
 // Shop shadows are cached. Only the stationary pedestal casts one.
 rotor.traverse(o=>{o.castShadow=false});
 base.position.y=shoulderY-f.shoulder*scale;
 root.add(base);root.position.z=rear;
 let previous;
 return {root,update({point,width,height,grip=0,active=true,rim=1.346}){
   const [x,y,z]=active&&point?point:waiting;
   const contact=y+height/2-Math.min(.014,height*.48);
   // Raise the wrist clear of high carton walls. The quill handles the
   // final vertical stroke, including deep slots in the first layer.
   const aboveBox=T.MathUtils.smoothstep(x,-.31,-.165);
   const wrist=Math.max(contact+.221,1.175+aboveBox*(rim+.15-1.175));
   const opening=.011-.009*aboveBox*(1-T.MathUtils.smoothstep(contact,rim,rim+.03));
   place(width,wrist-contact,(1-grip)*opening);
   if(previous&&x===previous.x&&z===previous.z&&wrist===previous.wrist)return;
   previous={x,z,wrist};
   const yaw=Math.atan2(rear-z,x),span=Math.hypot(x,rear-z)/scale-f.offset;
   const h=(wrist-shoulderY)/scale;
   const cosine=(span*span+h*h-f.arm*f.arm-f.fore*f.fore)/(2*f.arm*f.fore);
   const bend=Math.acos(clamp(cosine,-1,1));
   const lift=Math.atan2(h,span)+Math.atan2(f.fore*Math.sin(bend),f.arm+f.fore*Math.cos(bend));
   setJoints({yaw,lift,bend,roll:0,pitch:bend-lift-Math.PI/2,twist:-yaw})
 }}
}

// Station coordinates in metres. The operator and robot both approach
// from +Z. Point is the part centre, width is along X and height along Y.
// Grip goes from 0 (open) to 1 (holding). An idle station faces the line.
// Leave room for X [-.72, .80], Z [-.29, .82], Y [0, 2.18], and keep
// the underside of the bench clear to .845 m for the seated operator.
export function packingActor(robot,lane){
 const actor=robot?automatic(lane):operator(lane+2);
 // Keep the tool and idle hands set for the lot between successive picks.
 let width=.024,height=.024;
 function update(sample={}){
   width=sample.width??width;height=sample.height??height;
   actor.update({...sample,width,height})
 }
 update();
 return {root:actor.root,update}
}
