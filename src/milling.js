import {machineSize} from './sizes.mjs';
import {sites,tableDatum} from './transfer.mjs';
import {chapters} from './cut-time.mjs';
import {groundMetal} from './finish.js';
import * as T from 'three';
import {Parts} from './models.js';
import {metals} from './ops.mjs';
import {millPose,millProgram,millFeatures,millScale,pocketCount,jobPockets,millLayout} from './mill-path.mjs';
import {flutes} from './mill-rates.mjs';
import {millStock} from './mill-stock.js';
import {warmSpindle} from './spindle-warmup.mjs';

const graphite=0x202c35,rail=0x65737e,steel=0x91a0aa,bright=0xccd3d5,ink=0x10181e;
const ivory=0xd6dcdd,blue=0x154285,orange=0xf08624,bronze=0xd6a654;
const tau=2*Math.PI,up=new T.Vector3(0,1,0);
function material(color,metalness=.71,roughness=.31){
 return new T.MeshStandardMaterial({color,roughness,metalness})
}
function mesh(group,geometry,mat){
 const o=new T.Mesh(geometry,mat);o.userData.own=true;o.castShadow=false;o.receiveShadow=true;group.add(o);return o
}
// Axial sections in millimetres. Duplicate the corners of a turned section
// so that faces are flat and only the circumference interpolates normals.
function turned(group,section,color=steel,rough=.24,segments=64,metalness=.84){
 const points=[];
 for(let j=1;j<section.length;j++){
   for(const [radius,h] of section.slice(j-1,j+1))points.push(new T.Vector2(radius*.001,h*.001))
 }
 const g=new T.LatheGeometry(points,segments);
 const normals=g.attributes.normal;
 for(let i=0;i<=segments;i++){
   const a=i*tau/segments;
   for(let j=0;j<points.length;j+=2){
     const line=points[j+1].clone().sub(points[j]).normalize();
     for(let k=0;k<2;k++)normals.setXYZ(i*points.length+j+k,Math.sin(a)*line.y,-line.x,Math.cos(a)*line.y)
   }
 }
 // Feed marks in the axial direction on the turned surfaces.
 g.rotateZ(-Math.PI/2);
 const finish=material(color,metalness,rough);
 const o=mesh(group,g,metalness>.5?groundMetal(finish,true):finish);
 o.rotation.z=Math.PI/2;
 return o
}
function socket(b,x,y,z,d=.024,axis='y'){
 const front=axis==='z';
 const step=(h,width,length,col)=>b.tube(x,y+(front?0:h),z+(front?h:0),width,length,col,axis);
 step(.0003,d,.0015,ink);
 step(.0015,d*.77,.0026,rail);
 step(.0029,d*.42,.0008,ink)
}
// Short curled chips caught in the coolant film. Use a single draw for
// all stationary chips and keep the moving spray separate.
function swarf(b,five,color){
 const strip=[];
 for(let i=0;i<=12;i++)strip.push(new T.Vector3(Math.sin(i*.59)*.0027,i*.00053,.0027*Math.cos(i*.59)));
 const geom=new T.TubeGeometry(new T.CatmullRomCurve3(strip),12,.00086,4,false);
 const o=new T.InstancedMesh(geom,material(color,.88,.24),five?137:226);
 const v=new T.Object3D();
 let n=421;
 const rand=()=>((n=n*16807%2147483647)/2147483647);
 for(let i=0;i<o.count;i++){
   const x=(i%2?1:-1)*(.238+rand()*(five?.26:.206));
   const z=five?(rand()-.5)*.66:(i%3-1)*.125+(rand()-.5)*.053;
   v.position.set(x,(five?.929:Math.abs(z-Math.round(z/.125)*.125)<.008?.972:.994)+.002,z);
   v.rotation.set(rand()*.79+1,rand()*tau,rand()*.5);
   v.scale.setScalar(rand()*.9+.3);v.updateMatrix();o.setMatrixAt(i,v.matrix)
 }
 o.userData.own=true;b.root.add(o)
}
function mount(five,color,columnTop){
 const b=new Parts();
 b.box(0,.624,0,1.37,.091,1.463,graphite);
 b.soft(0,(columnTop+.599)/2,-.755,.843,columnTop-.599,.272,rail);
 b.box(0,(columnTop+.882)/2,-.603,.728,columnTop-.882,.072,graphite);
 // Fit the ways to the enclosure. Fourteen overlapping leaves cover the
 // complete Z stroke, even at the high change position on the VF-6.
 const shutters=new Parts(),last=13;
 for(let i=0;i<=last;i++){
   const y=.889+i*(columnTop-.14-.889)/last,z=-.567+i*.005;
   shutters.box(0,y,z,.563,.278,.005,i%2?0x98a4ad:0xa1adb4);
   shutters.box(0,y-.137,z+.003,.562,.008,.005,graphite);
   shutters.box(0,y-.13,z+.006,.558,.007,.003,bright)
 }
 const cover=shutters.done().children[0];b.root.add(cover);
 // All three details on each plate move together. Covers telescope over
 // their neighbours, extending below the spindle as it retracts.
 const heights=cover.instanceMatrix.array.slice();
 cover.frustumCulled=false;
 function extend(z){
   const a=cover.instanceMatrix;
   for(let j=0;j<cover.count;j++){
     const i=Math.floor(j/3),idx=j*16+13;
     a.array[idx]=heights[idx]+z*Math.min(i/7,(last-i)/6)
   }
   a.needsUpdate=true
 }
 for(const s of [-1,1]){
   const x=s*.304,y=(columnTop+.76)/2,height=columnTop-.76;
   b.box(x,y,-.55,.062,height,.133,rail);
   b.box(x,y,-.478,.04,height,.014,steel);
   b.box(x-s*.018,y,-.469,.007,height,.006,bright);
   for(let j=0;j<14;j++)socket(b,x,.88+(height-.24)*j/13,-.471,.014,'z');
   b.box(s*.523,1.56,-.637,.376,1.62,.026,0xb4bfc4,0,s*.64);
   b.box(s*.68,1.56,-.754,.023,1.62,.033,graphite,0,s*.64);
   b.box(s*.861,1.56,-.861,.391,1.62,.026,0xc9cfd1,0,s*.49);
   for(let j=0;j<7;j++)socket(b,s*.64,.868+.237*j,-.703,.016,'z');
   b.box(s*.306,.671,0,.109,.068,1.361,rail);
   b.box(s*.306,.712,0,.076,.016,1.35,bright);
   for(let i=0;i<12;i++)socket(b,s*.306,.719,-.59+.107*i,.014);
   b.box(.829*s,.647,0,.315,.13,1.435,rail,0,0,.37*s);
   for(let i=0;i<17;i++)b.box(.862*s,.68,-.624+.074*i,.19,.025,.023,graphite,0,0,.37*s);
   // The left wall is occupied by the magazine and its viewing tunnel.
   if(s>0){
     b.soft(.91,2.07,-.192,.135,.094,1.056,graphite,0,0,.54);
     b.glow(.89,2.02,-.192,.098,.017,.994,0xf0faff)
   }
 }
 // The Y saddle carries both X ways and the table.
 const saddle=new Parts(),table=new Parts();
 saddle.soft(0,.773,0,1.286,.122,.52,rail);
 for(const k of [-1,1]){
   saddle.box(0,.843,k*.165,1.248,.029,.076,bright);
   saddle.box(.608*k,.84,0,.062,.102,.423,graphite);
   for(let i=0;i<3;i++){
     const v=.316+i*.098;
     saddle.box(0,.768-i*.014,k*v,.98,.039,.111,steel);
     saddle.box(0,.788-i*.014,k*(v+.046),.98,.008,.009,graphite)
   }
 }
 if(!five){
   table.box(0,.891,0,.914,.076,.374,graphite);
   // T-slot lips over the wider keyway underneath each slot.
   table.box(0,.95,0,.914,.043,.356,rail);
   for(const s of [-1,1]){
     for(const [center,width] of [[.0625,.125],[.1555,.061]]){
       const z=center*s;
       table.box(0,.977,z,.914,.011,width-.028,rail);
       table.box(0,.9885,z,.914,.011,width-.016,steel);
       for(const k of [-1,1])table.box(0,.9939,z+k*(width-.017)/2,.914,.001,.001,bright)
     }
   }
   for(let j=-1;j<=1;j++)table.box(0,.972,j*.125,.913,.001,.028,ink)
 }else{
   // Relieve the center under the trunnion. The cradle sweeps a radius
   // of 221 mm around the B journals at 1.112 m. Leave the full-height
   // casting under both bearing pedestals and at the sides.
   table.box(0,.8665,0,.452,.027,.432,graphite);
   for(const s of [-1,1]){
     table.box(s*.379,.891,0,.306,.076,.746,graphite);
     table.box(0,.891,s*.2945,.452,.076,.157,graphite);
     table.soft(0,.971,s*.296,.334,.094,.145,0x455361);
     table.soft(0,1.026,s*.286,.237,.154,.119,graphite);
     for(const k of [-1,1])socket(table,.141*k,1.018,s*.291,.027);
     table.tube(0,1.112,s*.293,.224,.129,graphite,'z');
     table.tube(0,1.112,s*.291,.207,.142,rail,'z');
     table.tube(0,1.112,s*.291,.173,.149,graphite,'z');
     table.tube(0,1.112,s*.291,.156,.152,steel,'z');
     table.tube(0,1.112,s*.291,.125,.156,graphite,'z');
     table.tube(0,1.112,s*.291,.116,.158,rail,'z');
     table.tube(0,1.112,s*.291,.074,.161,ink,'z');
   }
   for(let j=0;j<12;j++)socket(table,.094*Math.cos(tau*j/12),1.112+.094*Math.sin(tau*j/12),.362,.014,'z');
   for(let j=0;j<36;j++){
     const t=j*tau/36;
     table.box(.068*Math.sin(t),1.112+.068*Math.cos(t),.3675,.0015,j%3?.004:.011,.001,ink,0,0,-t)
   }
 }
 swarf(table,five,color);
 return [b.done(),saddle.done(),table.done(),extend]
}
// B pivots around the two opposed journals. Only the circular table above it
// turns on C. The yoke, bearing, index marks and journal shafts stay with B.
function cradle(){
 const b=new Parts();
 b.soft(0,-.036,0,.266,.067,.412,graphite);
 b.tube(0,-.043,0,.421,.046,rail);
 b.tube(0,-.022,0,.416,.015,ink);
 b.tube(0,-.012,0,.408,.009,bright);
 for(const s of [-1,1]){
   b.tube(0,0,s*.212,.094,.044,steel,'z');
   b.tube(0,0,s*.206,.121,.016,graphite,'z');
   for(const k of [-1,1])socket(b,k*.115,-.002,s*.187,.019)
 }
 return b.done()
}
// Fixed hardware was modelled at twice the drawing dimensions. Convert
// it once, independently of the workpiece and the machine's travel.
const hardware=.5;
function fixture(five){
 let b=new Parts(),platter;
 const jaws=[new Parts(),new Parts()];
 if(five){
   turned(b.root,[[0,-16],[198,-16],[200,-12],[200,4],[199,5],[199,6],[200,7],[200,12],[199,13],[0,13]]);
   // Exposed platter lands, clipped to a 400 mm circular face.
   const lands=[];
   for(let j=-3;j<=2;j++){
     const lo=Math.max(-.199,j*.063+.008),hi=Math.min(.199,(j+1)*.063-.008);
     const a=Math.asin(lo/.2),da=(Math.asin(hi/.2)-a)/22;
     const sh=new T.Shape();
     for(const s of [1,-1])for(let i=0;i<=22;i++){
       const t=a+(s===1?i:22-i)*da;
       sh[!i&&s===1?'moveTo':'lineTo'](s*.2*Math.cos(t),.2*Math.sin(t))
     }
     sh.closePath();lands.push(sh)
   }
   const face=mesh(b.root,new T.ExtrudeGeometry(lands,{depth:.011,bevelEnabled:false}),groundMetal(material(0xb7c3c9)));
   face.rotation.x=-Math.PI/2;face.position.y=.013;
   for(let j=-2;j<=2;j++)b.box(0,.013,j*.063,2*Math.sqrt(.2**2-(Math.abs(j)*.063+.008)**2),.001,.016,ink);
   for(let i=0;i<120;i++){
     const t=tau*i/120;
     b.box(.2*Math.sin(t),i%5?.014:.012,.2*Math.cos(t),.0013,i%5?.006:.013,.001,graphite,0,t)
   }
   platter=b.done();platter.scale.set(1/hardware,1,1/hardware);
   b=new Parts();
   for(const s of [-1,1]){
     b.soft(s*.084,.046,0,.1,.044,.291,graphite);
     b.soft(s*.084,.073,0,.091,.01,.289,steel);
     for(const k of [-1,1]){
       const jaw=jaws[k>0?1:0];
       jaw.box(s*.084,.092,k*.135,.096,.048,.022,rail);
       jaw.box(s*.084,.115,k*.135,.096,.003,.022,steel);
       jaw.box(s*.084,.114,k*.125,.095,.007,.002,ink);
       for(let j=0;j<15;j++)jaw.box(s*.084+(j-7)*.006,.117,k*.126,.003,.003,.004,bright);
       for(const x of [-1,1])socket(jaw,s*.084+x*.031,.098,k*.146,.014,'z')
     }
     b.tube(s*.084,.05,.15,.046,.036,rail,'z');
     b.tube(s*.084,.05,.165,.038,.015,bright,'z');
     b.tube(s*.084,.05,.174,.024,.005,ink,'z')
   }
 }else{
   // Self-centring vise with wide replaceable jaws, parallels and toe clamps.
   b.soft(0,.019,0,.426,.038,.4,0x203951);
   for(const s of [-1,1]){
     b.box(s*.147,.049,0,.077,.022,.288,rail);
     b.box(s*.147,.062,0,.073,.005,.288,steel);
     b.box(0,.071,s*.093,.33,.014,.029,bright);
     for(const k of [-1,1]){
       b.soft(.215*s,.014,.125*k,.093,.026,.046,rail);
       b.tube(.233*s,.031,.125*k,.039,.008,steel);
       b.tube(.233*s,.04,.125*k,.029,.014,graphite);
       socket(b,.233*s,.047,.125*k,.02)
     }
     const jaw=jaws[s>0?1:0];
     jaw.soft(0,.072,s*.168,.382,.071,.053,0x253d55);
     jaw.box(0,.108,s*.168,.381,.005,.051,rail);
     jaw.box(0,.091,s*.133,.38,.043,.018,steel);
     jaw.box(0,.113,s*.13,.38,.001,.011,bright);
     for(const k of [-1,1]){
       jaw.tube(k*.142,.073,s*.195,.031,.008,graphite,'z');
       socket(jaw,k*.142,.073,s*.198,.021,'z');
       socket(jaw,k*.135,.11,s*.169,.022)
     }
     for(let j=0;j<50;j++)jaw.box((j-24.5)*.0074,.111,s*.126,.002,.005,.004,rail)
   }
   const screw=turned(b.root,[[0,188],[38,188],[38,203],[36,205],[27,205],[27,211],[31,212],[31,218],[28,221],[0,221]]);
   screw.rotation.x=Math.PI/2;screw.position.y=.045;
   b.tube(0,.045,.223,.04,.006,graphite,'z');
   const hex=mesh(b.root,new T.CylinderGeometry(.016,.016,.034,6),material(0x96a4b1));
   hex.rotation.x=Math.PI/2;hex.position.set(0,.045,.24);
   b.sign('0    10    20    30    40',-.087,.055,.195,.075,.013,'#d1d9df','#253d55');
   for(let j=0;j<21;j++)b.box(-.12+j*.00325,.065,.195,.0007,j%5?.003:.007,.001,bright)
 }
 const assembly=b.done(),halves=jaws.map(j=>j.done());
 assembly.add(...halves);
 if(platter)assembly.add(platter);
 assembly.scale.setScalar(hardware);
 assembly.clamp=value=>halves.forEach((o,i)=>o.position.z=(i?1:-1)*.024*(1-value));
 return assembly
}
// Cross section of one tooth: cutting land, relieved flank and curved gullet.
// The end mill carries three or four teeth. Drills use two deeper
// flutes, and only the top-entry twist drill has a conical point.
function cuttingEdges(diameter,drill,point,teeth){
 const radius=diameter*.5*millScale,pointY=point*millScale;
 const pitchScale=drill?1:4/teeth,helix=drill?.56:teeth===3?1:.68;
 const edge=drill?[[0,15],[.10,15],[.68,14.15],[.92,12.4],[1.19,8.5],[1.71,4.3],[2.04,4.15],[2.43,5.27],[2.91,9.56],[Math.PI,15]]:[[0,15],[.075,15],[.25,14.3],[.42,13.2],[.65,11.1],[.84,9.5],[1.04,8.9],[1.26,9],[1.45,10.3],[1.54,12.6],[Math.PI/2,15]];
 const points=[],index=[];
 for(let tooth=0;tooth<teeth;tooth++)for(let i=1;i<edge.length;i++){
   for(let j=0;j<=30;j++){
     const h=j*(drill?.031:.0265)/30;
     for(const [a,r] of [edge[i-1],edge[i]]){
       const angle=a*pitchScale+tooth*tau/teeth+h*helix/radius;
       const rr=radius*(r+(15-r)*Math.max(0,(j-26)/4))/15;
       const y=h+pointY*rr/radius*(1-j/30);
       points.push(Math.sin(angle)*rr,y,Math.cos(angle)*rr)
     }
     const n=points.length/3-2;
     if(j<30)index.push(n,n+1,n+2,n+2,n+1,n+3)
   }
   const a=points.length/3-62;
   index.push(a,a+1,points.length/3);
   points.push(0,0,0)
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setIndex(index);geo.computeVertexNormals();
 return geo
}
function hoses(b){
 // Different taper at the two ends of each snap-fit socket. The segment
 // joint follows the actual tangent of the line down to the nozzle.
 const count=12;
 const section=[[7,-.5],[9,1],[12,6],[12,10],[11,12],[9,14],[7,15],[7,20],[6,21]];
 const geometry=new T.LatheGeometry(section.map(([x,y])=>new T.Vector2(x*.001,y*.001)),24);
 const hose=new T.InstancedMesh(geometry,material(blue,.13,.28),count*2);
 hose.userData.own=true;b.root.add(hose);
 const segment=new T.Object3D();
 for(const s of [-1,1]){
   const plug=turned(b.root,[[0,249],[10,249],[10,255],[15,256],[15,272],[13,273],[13,281],[0,281]],0xb39058);
   plug.position.set(s*.132,0,.073);
   const nut=mesh(b.root,new T.CylinderGeometry(.018,.018,.012,6),material(0xc09a5a));
   nut.position.set(s*.132,.267,.073);
   const line=new T.CatmullRomCurve3([
     new T.Vector3(s*.132,.255,.073),new T.Vector3(s*.151,.202,.087),
     new T.Vector3(s*.153,.161,.101),new T.Vector3(s*.135,.124,.104),new T.Vector3(s*.096,.11,.077)
   ]);
   const pts=line.getSpacedPoints(count);
   for(let j=0;j<count;j++){
     const direction=pts[j+1].clone().sub(pts[j]);
     segment.position.copy(pts[j]);segment.scale.y=direction.length()/.0175;
     segment.quaternion.setFromUnitVectors(up,direction.normalize());segment.updateMatrix();
     hose.setMatrixAt((s===1?count:0)+j,segment.matrix)
   }
   const tip=turned(b.root,[[8,0],[13,6],[13,12],[11,15],[7,19],[5.3,31],[6,32],[6,35],[3,35],[3,28]],orange,.32,32,.085);
   const angle=new T.Quaternion().setFromUnitVectors(up,new T.Vector3(-s*.096,-.101,-.077).normalize());
   tip.position.copy(pts[count]);tip.quaternion.premultiply(angle)
 }
}
function spindle(five){
 let b=new Parts();
 b.soft(0,.571,-.332,.521,.56,.401,rail);
 b.soft(0,.552,-.079,.381,.532,.421,graphite);
 // Folded sheet-metal nose cover. The lower lip returns under the casting.
 const jacket=new T.Shape();
 jacket.moveTo(-.201,.265);jacket.lineTo(.201,.265);jacket.lineTo(.201,-.098);
 jacket.lineTo(.141,-.171);jacket.lineTo(-.141,-.171);jacket.lineTo(-.201,-.098);jacket.closePath();
 const hood=mesh(b.root,new T.ExtrudeGeometry(jacket,{depth:.514,bevelSegments:3,bevelSize:.005,bevelThickness:.005}),material(five?0x354650:ivory,.18,.344));
 hood.rotation.x=-Math.PI/2;hood.position.y=.307;
 b.soft(0,.293,-.057,.373,.026,.414,graphite);
 b.box(0,.478,.177,.237,.212,.004,graphite);
 b.box(0,.478,.18,.223,.197,.006,five?0x344653:ivory);
 for(let j=0;j<7;j++){
   b.box(0,.4+j*.017,.184,.167,.007,.003,ink);
   b.box(0,.403+j*.017,.187,.167,.006,.009,five?rail:0xb4bfc6,-.28)
 }
 // Lower return seam, service ID plate and the two panel catches.
 b.box(0,.349,.176,.265,.002,.002,graphite);
 b.box(0,.347,.177,.265,.001,.002,steel);
 b.box(-.058,.327,.177,.103,.027,.003,graphite);
 b.box(-.096,.327,.179,.021,.019,.002,0xffb334);
 b.sign(five?'5  AXIS    /    HS':'VERTICAL    /    VM',-.047,.327,.179,.065,.015,'#f5f6f8','#202c35');
 for(const s of [-1,1]){
   b.box(s*.174,.432,.139,.023,.048,.008,rail,0,s*.884);
   b.box(s*.178,.432,.142,.013,.031,.007,ink,0,s*.884)
 }
 b.sign(five?'B T   4 0    /    H S':'C T   4 0    /    V',0,.548,.184,.145,.023,'#eaf2f8','#263845');
 for(const s of [-1,1]){
   b.box(s*.17,.323,.142,.083,.006,.003,0x068a81,0,s*.885);
   for(const h of [.322,.367,.613,.777])socket(b,s*.123,h,.177,.012,'z');
   b.box(s*.224,.521,-.404,.076,.439,.093,graphite);
   for(let j=0;j<6;j++)socket(b,s*.226,.336+j*.073,-.357,.014,'z');
   b.soft(s*.213,.354,-.113,.04,.116,.164,0x445466);
   b.box(s*.213,.298,-.113,.036,.012,.145,ink);
   b.glow(s*.213,.291,-.113,.029,.003,.138,0xf8fbff)
 }
 // Retain the full casting on its ways. The stepped sleeve connects
 // the casting to the cartridge and its tool at the gauge line.
 b.tube(0,.211,0,.163,.146,rail);
 b.tube(0,.25,0,.204,.065,graphite);
 const hoodAssembly=b.done();
 b=new Parts();
 // Ground spindle cartridge and oil seals terminate at the gauge line.
 turned(b.root,[[29,182],[66,182],[66,189],[71,189],[74,192],[74,196],[73,197],[73,199],[84,199],
   [87,202],[87,232],[93,233],[93,241],[118,241],[120,243],[120,247],
   [119,248],[120,249],[120,259],[118,260],[117,260],[117,279],[0,279],
   [0,273],[23,273],[23,240],[29,182]],0xb3bdc4,.265);
 b.tube(0,.282,0,.324,.021,graphite);
 b.tube(0,.267,0,.24,.011,graphite);
 b.tube(0,.23,0,.175,.007,ink);
 b.tube(0,.208,0,.175,.004,graphite);
 for(let j=0;j<16;j++){
   const t=j*tau/16;
   b.tube(.106*Math.sin(t),.24,.106*Math.cos(t),.013,.006,graphite);
   b.tube(.106*Math.sin(t),.237,.106*Math.cos(t),.007,.002,ink);
   const x=.0868*Math.sin(t),z=.0868*Math.cos(t);
   b.box(x,.219,z,.002,.009,.002,graphite,0,t)
 }
 // The coolant ring clears the gripper path before the arm swings in.
 const manifold=new Parts();
 turned(manifold.root,[[121,262],[161,262],[164,265],[164,271],[121,271],[121,262]],graphite);
 hoses(manifold);
 const head=new T.Group(),cartridge=b.done();
 head.manifold=manifold.done();cartridge.add(head.manifold);
 cartridge.scale.setScalar(hardware);
 head.add(hoodAssembly,cartridge);
 return head
}
function holder(profile,teeth){
 const tool=new T.Group();
 const drill=profile.type==='hole',d=profile.diameter*millScale/hardware;
 // Drive dogs and tool flange turn with the spindle. Hold the cutter by
 // the shank above the flutes, leaving clearance over the billet.
 turned(tool,[[0,158],[49,158],[52,161],[52,169],[55,170],[55,178],[53,179],[53,182],
   [26,182],[18,238],[10,238],[10,246],[14,249],[14,256],[12,258],[0,258]],bright);
 turned(tool,[[0,65],[19,65],[22,68],[22,77],[24,79],[24,89],[23,90],[23,95],[25,96],
   [26,124],[29,131],[32,133],[32,135],[28,137],[28,146],[32,148],[32,155],[31,156],[30,156],[30,159],[0,159]],0xacb7c0,.206);
 const collet=new Parts();
 for(const s of [-1,1])collet.box(s*.041,.152,0,.013,.011,.015,rail);
 collet.tube(0,.087,0,.051,.019,graphite);
 collet.tube(0,.069,0,d,.035,drill?0x929eaa:bronze);
 collet.tube(0,.068,0,Math.max(.035,d+.004),.008,steel);
 for(let j=0;j<6;j++){
   const t=tau*j/6;collet.box(.025*Math.sin(t),.087,.025*Math.cos(t),.005,.016,.003,ink,0,t)
 }
 tool.add(collet.done());
 const cutter=material(drill?0x90b6cb:0xe6b05e,.8,.215);
 cutter.side=T.DoubleSide;
 const edges=mesh(tool,cuttingEdges(profile.diameter,drill,profile.point||0,teeth),cutter);
 edges.scale.setScalar(1/hardware);
 return tool
}
// The carousel faces the left service window. The selected pot at
// six o'clock tips down about its tangential pin to meet the double arm.
const rotorRadius=.338,rotorPitch=tau/pocketCount;
let dial;
function numberRing(){
 if(!dial){
   const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;
   const g=canvas.getContext('2d');
   g.translate(512,512);g.scale(1024/.6,1024/.6);
   g.fillStyle='#192735';g.beginPath();g.arc(0,0,.299,0,tau);g.fill();
   for(let i=0;i<pocketCount;i++){
     g.save();g.rotate(-i*rotorPitch);
     g.fillStyle=jobPockets.includes(i)?'#fdb24d':'#dde8eb';
     g.fillRect(-.006,.291,.012,.006);
     g.textAlign='center';g.textBaseline='middle';
     // Draw at native resolution to keep the type legible at an angle.
     g.translate(0,.275);g.scale(.001,.001);g.font='bold 22px Arial';
     g.fillText(String(i+1).padStart(2,'0'),0,0);g.restore()
   }
   const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
   dial=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false})
 }
 const ring=new T.Mesh(new T.PlaneGeometry(.6,.6),dial);
 ring.position.z=-.015;return ring
}
function carousel(){
 const drum=new Parts(),drive=new Parts();
 drum.tube(0,0,-.055,.748,.046,graphite,'z');
 drum.tube(0,0,-.036,.74,.019,rail,'z');
 drum.tube(0,0,-.024,.605,.014,steel,'z');
 drum.tube(0,0,-.01,.507,.022,graphite,'z');
 drum.tube(0,0,.002,.487,.014,rail,'z');
 drum.tube(0,0,.011,.456,.012,0x344553,'z');
 for(let j=0;j<pocketCount;j++){
   const a=rotorPitch*j,s=Math.sin(a),c=-Math.cos(a),x=rotorRadius*s,y=rotorRadius*c;
   drum.tube(.235*s,.235*c,.011,.012,.006,ink,'z');
   if(j%3===0){
     drum.fold(s*.174,c*.174,.019,.049,.105,.011,graphite,0,0,a);
     drum.box(s*.174,c*.174,.025,.036,.093,.003,ink,0,0,a)
   }
   // Saddle, hinge pin and front retainer. The three working sockets
   // are separate animated objects. Spares batch into the disc.
   drum.box(x,y,-.016,.06,.055,.029,graphite,0,0,a);
   drum.tube(x,y,-.005,.052,.022,steel,'z');
   if(jobPockets.includes(j))continue;
   drum.tube(x,y,.026,.057,.05,0x566875,'z');
   drum.tube(x,y,.051,.064,.012,rail,'z');
   drum.tube(x,y,.059,.055,.006,ink,'z');
   drum.tube(x,y,.068,.055,.011,bright,'z');
   drum.tube(x,y,.079,.032,.015,steel,'z');
   drum.tube(x,y,.091,.029,.012,graphite,'z');
   drum.tube(x,y,.104,.024,.019,steel,'z');
   const len=.028+.009*(j%4),d=.006+.003*(j%5);
   drum.tube(x,y,.113+len/2,d,len,j%3?bronze:bright,'z');
   drum.box(x,y,.116+len/2,d*.33,d+.001,len*.89,rail,0,0,a)
 }
 // Fixed servo and center bearing, supported from the back casting.
 drive.box(0,0,-.17,.219,.243,.095,graphite);
 drive.tube(0,0,-.119,.312,.045,rail,'z');
 drive.tube(0,0,-.078,.193,.069,ink,'z');
 drive.tube(0,0,.016,.246,.028,steel,'z');
 drive.tube(0,0,.034,.212,.021,graphite,'z');
 drive.tube(0,0,.046,.176,.009,0x244a66,'z');
 for(let i=0;i<12;i++){
   const a=i*tau/12;
   drive.tube(.114*Math.sin(a),.114*Math.cos(a),.032,.011,.008,ink,'z')
 }
 if(globalThis.CanvasRenderingContext2D)drum.root.add(numberRing());
 if(globalThis.document){
   drive.sign('F O U N D R Y',0,.018,.051,.135,.027,'#d8eff2','#244a66');
   drive.sign('30 + 1',0,-.019,.051,.088,.026,'#90e2dc','#132b3b')
 }
 const wheel=drum.done();wheel.name='30-pocket carousel';
 return {wheel,drive:drive.done()}
}
function socketPot(pivot){
 const cup=new Parts();
 cup.tube(0,0,0,.067,.132,steel,'x');
 turned(cup.root,[[0,279],[25,279],[25,234],[29,182],[62,182],[65,185],
   [65,196],[57,198],[57,261],[49,269],[49,299],[0,299]],rail).position.y=-pivot;
 cup.tube(0,.275-pivot,0,.093,.014,graphite);
 cup.tube(0,.289-pivot,0,.093,.009,orange);
 const pot=cup.done();pot.scale.setScalar(hardware);return pot
}
// The dry tool compartment is above a slotted divider. The outer sill
// slopes down toward the left viewing window, including on wider mills.
function magazineBay(m,level){
 const {wallX,windowBottom,changeY}=millLayout(m);
 const deck=new Parts(),door=new Parts(),casework=new Parts(),skin=new Parts();
 const left=-.846,right=-.407,wall=wallX+.064,span=right-wall,mid=(right+wall)/2;
 const lower=windowBottom-changeY;
 const floor=(x0,x1,z0,z1)=>deck.box((x0+x1)/2,.107,(z0+z1)/2,x1-x0,.008,z1-z0,rail);
 // This opening follows the *arc* of a pivoting cutter as well as its
 // final vertical axis. Fixed lands on both sides support the slide.
 floor(left,right,-.426,-.047);floor(left,right,.047,.426);
 floor(left,-.806,-.047,.047);floor(-.577,right,-.047,.047);
 // Folded deck edges stop short of the slide and transfer arm.
 deck.box((left+right)/2,.099,.426,right-left,.021,.006,graphite);
 deck.box(left,.099,0,.005,.021,.853,rail);
 deck.box((left+right)/2,.11,.427,right-left,.003,.007,bright);
 for(let i=0;i<5;i++)socket(deck,left+.026+i*.096,.099,.43,.008,'z');
 for(const sign of [-1,1]){
   deck.box(-.6915,.112,sign*.052,.239,.002,.008,bright);
   deck.box(-.6915,.102,sign*.052,.24,.002,.008,graphite);
   const x=sign<0?-.82:-.563;
   deck.box(x,.098,.058,.014,.011,.244,graphite);
   deck.box(x,.091,.058,.023,.004,.244,bright);
   for(const z of [-.041,.157])deck.tube(x,.088,z,.008,.003,ink)
 }
 door.box(0,0,0,.241,.008,.106,steel);
 door.box(0,-.0046,-.048,.232,.001,.007,orange);
 door.box(0,-.0046,.048,.232,.001,.007,graphite);
 const shutter=door.done(),divider=deck.done();
 divider.name='Magazine divider';divider.position.y=level;
 shutter.name='Magazine shutter';shutter.position.set(-.6915,level+.098,0);
 // Inner bulkhead, roof, rear return and inboard servo support.
 skin.box(right,.493,0,.015,.781,.871,0x4e6372);
 skin.box(mid,.884,0,span,.012,.88,graphite);
 casework.box((left+right)/2,.492,-.432,right-left,.78,.014,0x334653);
 skin.box((left+wall)/2,.492,-.432,left-wall,.78,.014,0x334653);
 casework.box(-.433,.492,-.256,.04,.165,.548,rail);
 casework.box(-.433,.492,-.399,.045,.764,.048,graphite);
 for(const s of [-1,1]){
   casework.box(-.445,.491+s*.134,0,.047,.026,.269,graphite);
   for(const z of [-.38,.38])skin.tube(-.417,.491+s*.306,z,.022,.008,steel,'x')
 }
 // These skins come away only for the internal changer study. Keep
 // the floor and functioning port in both the overview and close-up.
 const run=left-wall;
 skin.box((left+wall)/2,(.107+lower)/2,0,Math.hypot(run,.107-lower),.009,.86,0x667681,0,0,Math.atan2(.107-lower,run));
 skin.fold(mid,.492,.431,span,.777,.016,ivory);
 skin.box(mid,.132,.441,span,.043,.006,blue);
 skin.box(mid,.492,-.416,span,.76,.011,0x546575);
 for(const s of [-1,1]){
   skin.box((left+wall)/2,.484,s*.429,run,.8,.009,graphite);
   skin.box(wall+.016,.369,s*.424,.04,1.03,.011,rail);
   // Close the triangular sides of the flared sill.
   const shape=new T.Shape();
   shape.moveTo(wall,lower);shape.lineTo(left,.107);shape.lineTo(wall,.107);shape.closePath();
   const side=mesh(skin.root,new T.ShapeGeometry(shape),material(rail,.38,.32));
   side.material.side=T.DoubleSide;side.position.z=s*.427;
   skin.box(-.84,.849,s*.37,.022,.031,.067,ink);
   skin.glow(-.84,.832,s*.37,.018,.004,.057,0xccf5ff);
   for(const y of [.181,.81])socket(skin,mid+s*(span/2-.028),y,.442,.015,'z')
 }
 if(globalThis.document)skin.sign('ATC    /    30 + 1',right-.174,.203,.442,.228,.04,'#f8fafb','#273441');
 const panel=skin.done(),housing=casework.done();
 panel.name='Magazine covers';housing.name='Magazine compartment';
 panel.position.y=housing.position.y=level;
 return {shutter,divider,panel,housing}
}
// Both holders are gripped at the flange, lowered clear of the gauge
// line, interchanged and reseated. Tool lengths share the same offset.
export function tooling(station,m,top){
 const spec=millFeatures(m);
 // Keep the changer axis clear of the full-width spindle casting.
 const home=millProgram(m).exchangeZ*millScale,reach=.312/hardware,pivot=.306;
 const bay=new Parts(),arm=new Parts();
 for(const d of [-1,1]){
   arm.fold(d*(reach/2-.017),0,0,reach-.044,.019,.054,0x355169);
   arm.box(d*(reach/2-.004),.011,0,reach-.093,.004,.037,rail);
   arm.box(d*(reach/2-.008),-.011,0,reach-.08,.004,.04,graphite);
   for(const j of [.074,reach*.5,reach-.098])socket(arm,d*j,.012,0,.016);
   for(let i=0;i<16;i++){
     const a=Math.PI*(i+.5)/16;
     arm.box(d*(reach+.035*Math.cos(a)),0,-d*.035*Math.sin(a),.011,.006,.008,bright,0,d===1?a:a+Math.PI)
   }
   arm.box(d*(reach-.039),0,0,.015,.006,.026,steel);
   arm.box(d*(reach-.066),.013,0,.021,.004,.006,orange);
 }
 bay.soft(-reach,.372,0,.135,.197,.182,graphite);
 bay.box(-reach,.468,0,.148,.017,.2,steel);
 bay.box(-reach,.246,0,.088,.108,.087,steel);
 bay.tube(-reach,.189,0,.079,.015,graphite);
 bay.box(-reach,.396,-.562,.113,.126,1.03,rail);
 arm.tube(0,.109,0,.051,.217,bright);
 arm.tube(0,0,0,.103,.044,graphite);arm.tube(0,-.022,0,.082,.007,steel);
 for(let j=0;j<8;j++)arm.tube(.032*Math.sin(j*tau/8),-.026,.032*Math.cos(j*tau/8),.011,.005,ink);
 const housing=bay.done(),swing=arm.done();
 swing.name='Transfer arm';
 const tools=[0,1,2,3].map(i=>{
   const tool=i%2?holder(spec.holes[0],2):holder(spec.paths[0],flutes(m));
   tool.name='Holder '+i;return tool
 });
 for(const part of [housing,swing,...tools])part.scale.setScalar(hardware);
 housing.position.y=top+home;
 const radius=reach*hardware,hinge=pivot*hardware;
 const {wheel,drive}=carousel(),axis=new T.Group();
 axis.name='Magazine axis';
 axis.rotation.y=-Math.PI/2;
 axis.position.set(-2*radius,top+home+hinge+rotorRadius,0);
 axis.add(wheel,drive);
 const chamber=magazineBay(m,top+home);
 const pots=jobPockets.map(i=>{
   const a=i*rotorPitch,pot=socketPot(pivot);
   pot.name='Pocket '+(i+1);
   pot.position.set(rotorRadius*Math.sin(a),-rotorRadius*Math.cos(a),0);
   wheel.add(pot);return pot
 });
 station.add(axis,housing,swing,...tools,chamber.divider,chamber.shutter,chamber.housing,chamber.panel);
 return pose=>{
   const {change:c,magazine:mag}=pose;
   wheel.rotation.z=mag.angle;
   chamber.shutter.position.z=.116*(c?.shutter??0);
   swing.position.set(-radius,top+home+.1415*hardware-(c?.drop||0),0);
   swing.rotation.y=(mag.outgoing%2)*Math.PI+(c?c.arm:Math.PI/2);
   const active=tools[mag.spindle];
   active.position.set(0,top+pose.tip,0);
   active.rotation.set(0,pose.spin,0);
   pots.forEach((pot,i)=>{
     const a=jobPockets[i]*rotorPitch;
     const away=c&&mag.slot===i?c.pocket:-Math.PI/2;
     pot.rotation.set(away,0,a,'ZXY');
     const tool=tools[mag.slots[i]];
     // Express the hinge and its tool in the station frame. During the
     // swing the arm takes over at precisely the same seated pose.
     tool.quaternion.copy(axis.quaternion).multiply(wheel.quaternion);
     tool.position.copy(pot.position).applyQuaternion(tool.quaternion).add(axis.position);
     tool.quaternion.multiply(pot.quaternion);
     tool.rotateY(-Math.PI/2); // Seat the keys opposite the oriented spindle.
     tool.translateY(-hinge)
   });
   if(c?.drop>0){
     for(const k of [1,-1]){
       const tool=tools[k===1?mag.outgoing:mag.incoming];
       tool.rotation.set(0,(k===1?0:Math.PI)+c.flip,0);
       tool.position.set(radius*(k*Math.cos(c.flip)-1),top+home-c.drop,-k*radius*Math.sin(c.flip))
     }
   }
 }
}
function spray(root,color,cuts){
 const mist=new T.Group();root.add(mist);
 const water=new T.MeshPhysicalMaterial({color:0xc6ebfb,roughness:.145,metalness:.1,transparent:true,opacity:.59,depthWrite:false});
 const jets=[];
 for(const s of [-1,1]){
   const path=new T.QuadraticBezierCurve3(new T.Vector3(s*.075,.088,.060),new T.Vector3(s*.046,.059,.037),new T.Vector3(s*.008,.009,.006));
   mesh(mist,new T.TubeGeometry(path,12,.0024,8,false),water);
   jets.push(path)
 }
 const misting=new T.InstancedMesh(new T.SphereGeometry(1,5,4),water,374);
 const chipPath=[];
 for(let i=0;i<=12;i++)chipPath.push(new T.Vector3(Math.sin(i*.67)*.0026,i*.00067,.0026*Math.cos(i*.67)));
 const chips=new T.InstancedMesh(new T.TubeGeometry(new T.CatmullRomCurve3(chipPath),12,.00089,4,false),material(color,.83,.256),84);
 for(const obj of [misting,chips]){obj.frustumCulled=false;obj.userData.own=true;mist.add(obj)}
 const dummy=new T.Object3D(),direction=new T.Vector3();
 return (pose,t)=>{
   mist.visible=pose.contact;
   if(!mist.visible)return;
   mist.position.y=pose.tip;
   // Through-spindle flow returns up the flutes at the mouth of the
   // drilled hole, alongside the regular external wash. Reuse the mist
   // budget and follow the face angle on the trunnion.
   const lip=pose.pressure==='through'?cuts[pose.op].diameter*millScale/(2*hardware):0;
   const slope=lip?Math.tan(pose.tilt):0;
   // Keep the coolant running through the skim, with fewer chips leaving
   // the cutter as the remaining section of stock gets smaller.
   chips.count=Math.min(84,Math.round(22*Math.sqrt(pose.mrr)));
   for(const [i,obj] of [misting,chips].entries()){
     for(let j=0;j<obj.count;j++){
       const f=(t*(2.3+(j%8)*.18)+j*.61371)%1;
       const yaw=j*2.39996+t*.62,speed=.072+(j%13)*.012;
       const h=.014+(j%9)**2*.00165,dist=.013+speed*f;
       dummy.position.set(Math.cos(yaw)*dist,pose.surface-pose.tip+4*h*f*(1-f),Math.sin(yaw)*dist);
       if(!i){
         if(j<130){
           const path=jets[j%2];
           path.getPoint(f,dummy.position);path.getTangent(f,direction);
           dummy.position.x+=Math.sin(yaw)*(.0012+f*.006);
           dummy.position.z+=Math.cos(yaw)*(.001+f*.004)
         }else if(lip&&j<226){
           const u=(t*8.5+j*.61371)%1,dx=Math.cos(yaw),dz=Math.sin(yaw);
           const spread=.032+.004*(j%8),r=lip+spread*u;
           const face=Math.max(0,pose.surface-pose.tip+lip*dx*slope);
           dummy.position.set(dx*r,face+u*(.18-.15*u),dz*r);
           direction.set(dx*spread,.18-.30*u,dz*spread)
         }else direction.set(speed*Math.cos(yaw),4*h*(1-2*f),Math.sin(yaw)*speed);
         dummy.quaternion.setFromUnitVectors(up,direction.normalize());
         dummy.scale.set(.0014,.0046,.0014).multiplyScalar(.59+(j%11)*.091)
       }else{dummy.rotation.set(j+f*11,j*1.72+f*9,j*.52+f*5);dummy.scale.setScalar(.58+(j%6)*.112)}
       dummy.updateMatrix();obj.setMatrixAt(j,dummy.matrix)
     }
     obj.instanceMatrix.needsUpdate=true
   }
 }
}
export function milling(m){
 const five=m.kind==='five',base=five?1.112:.994;
 const root=new T.Group(),station=new T.Group(),pivot=new T.Group(),rotor=new T.Group();
 const color=metals[m.material].metal;
 const [frame,saddle,table,extend]=mount(five,color,machineSize(m).h-.28);
 root.add(station);station.position.set(-.133,0,tableDatum);station.add(frame,saddle);saddle.add(table);table.add(pivot);pivot.add(rotor);
 const vise=fixture(five),dock=sites(m).vise;
 pivot.position.y=base;rotor.add(vise);
 const top=79*millScale,halfHeight=millFeatures(m).thickness*millScale/2;
 const blank=new T.Group();blank.name='Mill workpiece';blank.position.y=top;rotor.add(blank);
 if(five)pivot.add(cradle());
 const stock=millStock(blank,m,color);
 const head=spindle(five),tools=tooling(station,m,base+top);station.add(head);
 const liquid=new T.Group();station.add(liquid);liquid.position.y=base+top;
 liquid.scale.setScalar(hardware);
 const flood=spray(liquid,color,millFeatures(m).cuts);
 root.traverse(o=>{o.castShadow=false});
 const {blocks,duration,first,last,exchangeZ}=millProgram(m);
 const park=millPose(0,m);
 const findChange=u=>[first,last].some(b=>u*duration>b.retract&&u*duration<=b.end)?u:(first.retract-1.3)/duration;
 const magazineCover=station.getObjectByName('Magazine covers');
 return {root,duration,findChange,magazineCover,changerY:base+top+exchangeZ*millScale,chapters:chapters(blocks,duration),update(phase,seconds,running,a=null,warmElapsed=null,part=m.done??0,pose=millPose(phase,m,part)){
   if(warmElapsed!=null||a?.poweredDown){
     // Lift the spindle and stow the changer. Leave the saved sweep,
     // fixture orientation and held tool intact for the interrupted cut.
     const warm=warmSpindle(warmElapsed??0);
     pose.stage=a?.poweredDown?'Powered down':'Spindle warm-up';
     pose.tip=park.tip;pose.axes.Z=park.axes.Z;pose.spin-=warm.angle;
     pose.change=pose.exchange=null;pose.contact=pose.rapid=false;
     pose.feedRate=pose.ipm=pose.rotaryDps=pose.mrr=pose.docMM=pose.widthMM=0;
     pose.rpm=Math.round(warm.rpm)
   }
   // Use the same swept solid in the gripper, on the parallels and
   // during cutting. Change parent only at coincident docking poses.
   const inVise=!a||a.loaded;
   const parent=inVise?rotor:root;
   if(blank.parent!==parent)parent.add(blank);
   if(inVise)blank.position.set(0,top,0);
   else{
     const [x,y,z]=a.placed||a.tcp;
     blank.position.set(x,y+halfHeight,z)
   }
   blank.visible=inVise||a.held||!!a.placed;
   blank.rotation.y=inVise?0:a.placed?.[3]??a.yaw??0;
   vise.clamp(a?a.clamped:1);
   saddle.position.z=pose.table[2]+(a?a.table*(dock[2]-tableDatum):0);table.position.x=pose.table[0];
   pivot.rotation.z=pose.tilt;rotor.rotation.y=pose.rotate;
   head.position.y=base+top+pose.tip;extend(pose.tip);
   head.manifold.rotation.y=pose.change?.manifold||0;
   tools(pose);stock(pose);
   if(!running||!pose.contact)pose.pressure=null;
   flood({...pose,tip:pose.tip/hardware,surface:pose.surface/hardware,contact:pose.contact&&running},seconds);
   return pose
 }}
}
