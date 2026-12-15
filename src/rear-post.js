import * as T from 'three';
import {Parts,revolve,socket} from './turning-metal.js';

const oxide=0x17222b,ink=0x0b1319,slate=0x35424b,steel=0x82909b,
  bright=0xcdd6da,brass=0xd7a260,copper=0xb86e3d;

// Mount the vertical ways directly on the guide casting. Their two gibs
// sit behind the tool plate, leaving the view through the door clear.
function ways(b,center){
 b.fold(-.239,0,center,.013,.298,.31,slate);
 b.box(-.232,0,center,.005,.292,.296,ink);
 for(const side of [-1,1]){
   const z=center+.105*side;
   b.box(-.223,0,z,.017,.288,.033,steel);
   b.box(-.214,0,z,.005,.288,.024,bright);
   for(let j=-3;j<=3;j++)socket(b,-.212,j*.044,z,.008);
   for(const y of [-.134,.134])socket(b,-.232,y,center+side*.138,.012);
   b.box(-.215,side*.136,center,.037,.019,.097,slate);
   for(const dz of [-.032,.032])socket(b,-.196,side*.136,center+dz,.011)
 }
 b.tube(-.22,0,center,.024,.284,steel);
 for(let j=0;j<31;j++)b.tube(-.22,-.134+j*.009,center,.025,.003,slate)
}

function cartridge(b,y,z){
 b.fold(-.139,y,z,.015,.077,.077,steel);
 for(const d of [-1,1])for(const e of [-1,1])
   socket(b,-.131,y+.029*d,z+.029*e,.008);
 for(const [x,d,w,c] of [
   [-.13,.069,.006,ink],[-.125,.065,.007,steel],[-.117,.058,.01,slate],
   [-.108,.047,.009,bright],[-.102,.049,.004,ink],[-.094,.051,.013,slate],
   [-.086,.046,.004,steel],[-.083,.036,.004,ink],[-.08,.026,.003,bright]
 ])b.tube(x,y,z,d,w,c,'x');
 for(let k=0;k<6;k++){
   const a=k*Math.PI/3;
   b.box(-.094,y+.025*Math.cos(a),z+.025*Math.sin(a),.01,.003,.008,ink,a)
 }
}

// The coolant stream starts at this elbow on the selected cartridge.
export const rearOutlet={x:-.043,y:.026,z:-.024};
function plumbing(b,stations){
 const {x,y,z}=rearOutlet;
 const path=new T.CubicBezierCurve3(new T.Vector3(-.126,.019,-.035),
   new T.Vector3(-.092,.043,-.04),new T.Vector3(-.059,.041,-.032),
   new T.Vector3(x,y,z));
 const end=path.getPoint(1);
 const nozzle=new T.CylinderGeometry(.004,.006,.012,10);
 nozzle.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),path.getTangent(1)));
 nozzle.translate(end.x,end.y,end.z);
 for(const geometry of [new T.TubeGeometry(path,14,.0032,8,false),nozzle]){
   const pipes=new T.InstancedMesh(geometry,new T.MeshStandardMaterial({color:copper,metalness:.68,roughness:.27}),stations.length);
   stations.forEach(({y,z},i)=>pipes.setMatrixAt(i,new T.Matrix4().makeTranslation(0,y,z)));
   pipes.userData.own=true;b.root.add(pipes)
 }
}

function cutter(b,q,station,n){
 const {y,z}=station;
 if(station===q.rearTool){
   // Three ground lands on a 90° countersink. The cone apex is the same
   // Z reference used for the bore edge break in the bushing program.
   const tip=q.rearTip,r=.03;
   b.tube(-.054,y,z,.026,.052,bright,'x');
   const face=revolve(b,0xeaba62,[[-.029,.013],[-.02,r],[tip-r,r],[tip,0]],10,3,.36);
   face.name='Rear countersink';face.position.set(0,y,z);
   const core=revolve(b,steel,[[-.03,.012],[-.02,.022],[tip-.031,.022],[tip-.005,0]],24);
   core.position.set(0,y,z);
   return
 }
 const r=[.007,.011,.009,.006,.01,0,.006,.009][n],end=-.023-(n%4)*.004;
 b.tube(-.069,y,z,r*1.95,.023,steel,'x');
 const reamer=n%3===0;
 const points=[[-.06,r*.93],[-.058,r]];
 if(reamer)points.push([end-.001,r],[end,r*.87]);
 else for(let i=1;i<=9;i++)points.push([-.058+(end-r*.39+.058)*i/9,r]);
 points.push([end,0]);
 const tool=revolve(b,reamer?bright:n%2?0xc69955:steel,points,reamer?4:9,reamer?6:2,reamer?.29:.92);
 tool.name='Rear tool '+(n+1);tool.position.set(0,y,z);
 if(!reamer){
   const a=tool.geometry.attributes;
   // Twist both cutting lips about their shank axis.
   for(const attr of [a.position,a.normal])for(let j=0;j<attr.count;j++){
     const t=(a.position.getX(j)+.06)*81,u=attr.getY(j),v=attr.getZ(j);
     attr.setY(j,u*Math.cos(t)-v*Math.sin(t));
     attr.setZ(j,u*Math.sin(t)+v*Math.cos(t))
   }
   b.tube((end-.06)/2,y,z,r*1.22,end+.057,slate,'x')
 }
}

export function rearPost(q){
 const base=new Parts(),b=new Parts();
 const {backStations:stations}=q;
 const center=(stations[0].z+stations.at(-1).z)/2,mid=q.rearTool.y/2;
 ways(base,center);
 for(const side of [-1,1]){
   b.fold(-.203,mid,center+side*.105,.02,.125,.056,slate);
   b.fold(-.165,mid+side*.081,center,.059,.009,.322,steel);
   for(const z of [center-.149,center,center+.149])
     socket(b,-.164,mid+side*.086,z,.009,'y',side)
 }
 b.fold(-.17,mid,center,.049,.162,.33,oxide);
 b.box(-.146,mid,center,.009,.159,.327,steel);
 // The operator sees the split end cap and oil gallery from the aisle.
 const front=center+.166;
 b.fold(-.169,mid,front,.052,.158,.007,slate);
 for(const level of [-.062,0,.062])for(const x of [-.183,-.155])
   socket(b,x,mid+level,front+.004,.009,'z');
 for(const level of [-.032,.032]){
   b.tube(-.168,mid+level,front+.005,.024,.004,ink,'z');
   b.tube(-.168,mid+level,front+.008,.019,.004,brass,'z');
   b.box(-.168,mid+level,front+.01,.013,.003,.001,oxide)
 }
 stations.forEach((station,i)=>{
   const {y,z}=station;
   cartridge(b,y,z);cutter(b,q,station,i);
   b.tube(-.126,y+.019,z-.035,.012,.013,brass,'x')
 });
 plumbing(b,stations);
 const slide=b.done(),root=base.done();root.add(slide);
 root.name='Backworking post';slide.name='Y2 tool slide';
 return {root,update(a){slide.position.y=a.backY}}
}
