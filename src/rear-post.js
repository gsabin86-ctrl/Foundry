import * as T from 'three';
import {Parts,revolve,socket} from './turning-metal.js';

const oxide=0x17222b,ink=0x0b1319,slate=0x35424b,steel=0x82909b,
  bright=0xcdd6da,brass=0xd7a260,copper=0xb86e3d;

function bankLayout(stations){
 const travel=stations[0].y-stations.at(-1).y;
 return {center:(stations[0].z+stations.at(-1).z)/2,mid:stations[0].y-travel/2,opening:.093+travel/2}
}

// Continue the fixed wall around the Y2 opening, flush with its rim.
// The guide flange forms the fourth side, nearest the main spindle.
export function rearCasting(guide,q){
 const {center,opening}=bankLayout(q.backStations);
 const edge=opening+.023,outer=.42,front=center+.18,iron=0x485761;
 for(const side of [-1,1]){
   guide.fold(-.203,side*(edge+outer)/2,center,.076,outer-edge,.36,iron);
   for(const dz of [-.134,.134])socket(guide,-.165,side*(outer-.047),center+dz,.02)
 }
 guide.fold(-.203,0,front+.098,.076,outer*2,.196,iron);
 for(const y of [-.34,0,.34])socket(guide,-.165,y,front+.135,.02)
}

// The ways, ball screw and drive sit behind the sealed back of the
// pocket. The stationary wipers clear both ends of the bank's stroke.
function recess(b,center,opening){
 b.fold(-.228,0,center,.028,2*opening+.042,.357,slate);
 b.box(-.213,0,center,.005,2*opening,.346,ink);
 b.box(-.204,0,center,.013,2*opening,.336,oxide);
 for(const side of [-1,1]){
   const y=side*(opening+.011);
   b.fold(-.191,y,center,.052,.022,.357,slate);
   b.box(-.164,y,center,.004,.02,.352,steel);
   b.box(-.174,side*opening,center,.018,.004,.34,ink);
   for(const dz of [-.156,-.052,.052,.156])socket(b,-.162,y,center+dz,.009);
   b.box(-.191,0,center+side*.175,.052,2*opening,.008,slate);
   b.box(-.164,0,center+side*.175,.004,2*opening,.008,steel)
 }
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
 const {center,mid,opening}=bankLayout(stations);
 recess(base,center,opening);
 for(const side of [-1,1]){
   b.fold(-.165,mid+side*.081,center,.059,.009,.322,steel);
   for(const z of [center-.149,center,center+.149])
     socket(b,-.164,mid+side*.086,z,.009,'y',side)
 }
 b.fold(-.172,mid,center,.051,.162,.33,oxide);
 b.box(-.146,mid,center,.009,.159,.327,steel);
 // The operator sees the split end cap and oil gallery from the aisle.
 const front=center+.166;
 b.fold(-.153,mid,front,.022,.158,.007,slate);
 for(const level of [-.066,0,.066])socket(b,-.153,mid+level,front+.004,.009,'z');
 for(const level of [-.032,.032]){
   b.tube(-.153,mid+level,front+.005,.018,.004,ink,'z');
   b.tube(-.153,mid+level,front+.008,.014,.004,brass,'z');
   b.box(-.153,mid+level,front+.01,.01,.002,.001,oxide)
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
