import * as T from 'three';
import {Parts,revolve,socket} from './turning-metal.js';

const oxide=0x17222b,ink=0x0b1319,slate=0x35424b,steel=0x82909b,
  bright=0xcdd6da,brass=0xd7a260,copper=0xb86e3d;
const pitch=.091;

// The post is on the operator side of the gang. Both driven banks
// travels vertically on Y2. The subspindle brings the part to the selected
// column and feeds it along Z2, toward the right-facing cutting edges.
function ways(b){
 // A cast foot and tie to the guide-side casting keep the Y2 rails
 // supported independently of the moving main gang and the door.
 b.fold(.036,-.297,-.488,.172,.279,.13,slate);
 b.fold(-.086,-.34,-.432,.338,.109,.181,oxide);
 b.box(-.087,-.281,-.432,.329,.012,.174,steel);
 for(const x of [-.199,-.112,.048])for(const z of [-.369,-.495])
   socket(b,x,-.273,z,.017,'y');
 b.fold(.04,.105,-.568,.151,.617,.044,slate);
 b.box(.04,.106,-.542,.139,.593,.011,ink);
 for(const x of [-.012,.092]){
   b.box(x,.103,-.523,.027,.564,.032,steel);
   b.box(x,.103,-.509,.018,.564,.009,bright);
   for(let j=0;j<10;j++)socket(b,x,-.151+j*.056,-.504,.008,'z')
 }
 b.tube(.04,.1,-.511,.026,.533,steel);
 for(const y of [-.166,.376]){
   b.box(.04,y,-.506,.136,.029,.077,oxide);
   for(const x of [-.012,.092])socket(b,x,y,-.467,.012,'z')
 }
 b.tube(.04,.407,-.513,.068,.046,slate);
 b.tube(.04,.429,-.513,.056,.007,steel)
}

function cartridge(b,y,z){
 b.fold(.055,y,z,.025,.088,.088,oxide);
 for(const d of [-1,1])for(const e of [-1,1])
   socket(b,.068,y+.033*d,z+.033*e,.009);
 for(const [x,d,w,c] of [
   [.07,.078,.009,ink],[.075,.074,.008,steel],[.082,.064,.011,slate],
   [.091,.05,.011,bright],[.098,.053,.004,ink],[.106,.057,.014,slate],
   [.113,.052,.004,steel],[.116,.039,.004,ink],[.118,.028,.003,bright]
 ])b.tube(x,y,z,d,w,c,'x');
 for(let k=0;k<6;k++){
   const a=k*Math.PI/3;
   b.box(.106,y+.028*Math.cos(a),z+.028*Math.sin(a),.011,.003,.008,ink,a)
 }
}

// Hard copper lines curve out of the feed manifold, then turn in towards
// the cutter. Each outlet clears its neighbour when the slide indexes.
function plumbing(b,z,side){
 const start=new T.Vector3(.043,.026,z+side*.043);
 const path=new T.CubicBezierCurve3(start,
   new T.Vector3(.063,.051,z+side*.048),
   new T.Vector3(.135,.053,z+side*.041),
   new T.Vector3(.146,.026,z+side*.024));
 const end=path.getPoint(1);
 const nozzle=new T.CylinderGeometry(.004,.006,.012,10);
 nozzle.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),path.getTangent(1)));
 nozzle.translate(end.x,end.y,end.z);
 for(const geometry of [new T.TubeGeometry(path,14,.0037,8,false),nozzle]){
   const pipes=new T.InstancedMesh(geometry,new T.MeshStandardMaterial({color:copper,metalness:.68,roughness:.27}),4);
   for(let i=0;i<4;i++)pipes.setMatrixAt(i,new T.Matrix4().makeTranslation(0,(i-1)*pitch,0));
   pipes.userData.own=true;b.root.add(pipes)
 }
}

function cutters(b,q,y,z,n){
 if(n===1){
   // Three ground lands on a 90° countersink. The cone apex is the same
   // Z reference used for the bore edge break in the bushing program.
   const tip=q.rearTip,r=.03;
   b.tube(.143,y,z,.026,.051,bright,'x');
   const face=revolve(b,0xeaba62,[[.167,.013],[.173,r],[tip-r,r],[tip,0]],10,3,.36);
   face.name='Rear countersink';face.position.set(0,y,z);
   const core=revolve(b,steel,[[.165,.012],[.176,.022],[tip-.031,.022],[tip-.005,0]],24);
   core.position.set(0,y,z);
   return
 }
 const r=[.007,0,.009,.006,.01,.008,.006,.009][n],end=.171-(n%4)*.004;
 b.tube(.129,y,z,r*1.95,.023,steel,'x');
 const reamer=n%3===0;
 const points=[[.137,r*.93],[.139,r]];
 if(reamer)points.push([end-.001,r],[end,r*.87]);
 else for(let i=1;i<=9;i++)points.push([.139+(end-r*.39-.139)*i/9,r]);
 points.push([end,0]);
 const tool=revolve(b,reamer?bright:n%2?0xc69955:steel,points,reamer?4:9,reamer?6:2,reamer?.29:.92);
 tool.position.set(0,y,z);
 if(!reamer){
   const a=tool.geometry.attributes;
   // Twist both cutting lips about their shank axis.
   for(const attr of [a.position,a.normal])for(let j=0;j<attr.count;j++){
     const t=(a.position.getX(j)-.137)*81,u=attr.getY(j),v=attr.getZ(j);
     attr.setY(j,u*Math.cos(t)-v*Math.sin(t));
     attr.setZ(j,u*Math.sin(t)+v*Math.cos(t))
   }
   b.tube((end+.136)/2,y,z,r*1.22,end-.14,slate,'x')
 }
}

export function rearPost(q){
 const base=new Parts(),b=new Parts(),center=-q.oppositeOffset-q.pitch/2;
 ways(base);
 for(const x of [-.012,.092])for(const y of [-.074,.185])
   b.fold(x,y,-.489,.047,.103,.04,slate);
 b.fold(.038,.046,-.442,.146,.39,.066,steel);
 b.box(.034,.046,-.408,.133,.372,.024,ink);
 b.fold(.012,.046,center,.09,.393,.18,oxide);
 b.box(.034,.046,center,.024,.372,.187,slate);
 for(const y of [-.144,.235]){
   b.box(.016,y,center,.094,.014,.179,steel);
   for(const x of [-.013,.045])socket(b,x,y,center+.09,.009,'z')
 }
 for(let column=0;column<2;column++){
   const z=-q.oppositeOffset-column*q.pitch,side=column?-1:1;
   plumbing(b,z,side);
   for(let row=0;row<4;row++){
     const y=(row-1)*pitch;
     cartridge(b,y,z);cutters(b,q,y,z,4*column+row);
     b.tube(.043,y+.026,z+side*.042,.016,.012,brass,'z');
     if(!column){
       b.fold(.005,y,z+.044,.068,.087,.007,slate);
       for(const x of [-.018,.027])for(const d of [-1,1])
         socket(b,x,y+.03*d,z+.048,.008,'z');
       b.box(.004,y,z+.048,.043,.013,.002,ink);
       b.box(.004,y,z+.049,.029,.003,.001,steel)
     }
   }
 }
 const slide=b.done(),root=base.done();root.add(slide);
 // Mirror the mount, ways and coolant manifold as a single unit to the
 // operator side (+Z), keeping the cutting edges facing the sub-spindle.
 root.scale.z=-1;
 root.name='Backworking post';slide.name='Y2 tool slide';
 return {root,update(a){slide.position.y=.045*(1-a.backLift)}}
}
