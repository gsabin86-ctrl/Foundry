import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {machineSize} from './sizes.mjs';
import {pumpBounds,pumpDrop} from './pump-layout.mjs';

const black=0x141b21,iron=0x283039,steel=0x939ea5,chrome=0xc8cfd0,paint=0x8695ad,
 lip=0xa5b1c5,ivory=0xe3e3d9,gold=0xbc9149,amber=0xa08149,yellow=0xffc527,red=0xd4382a;
const tank=-.43,half=Math.PI/2;

// Brass unions, a pair of flush dial faces and two individual needles.
// The service side is the rear aisle, facing negative Z.
function dial(b,y,angle){
 b.tube(tank,y,-.121,.032,.063,gold,'z');
 b.tube(tank,y,-.15,.093,.033,steel,'z');
 b.tube(tank,y,-.166,.098,.012,chrome,'z');
 b.tube(tank,y,-.172,.088,.003,iron,'z');
 b.tube(tank,y,-.174,.084,.002,ivory,'z');
 for(let j=0;j<=24;j++){
   const a=(j-12)*Math.PI/16,long=j%4===0,r=long?.034:.036;
   b.box(tank+Math.sin(a)*r,y+Math.cos(a)*r,-.1756,long?.002:.001,long?.009:.005,.001,j<4?red:black,0,0,-a)
 }
 b.box(tank+.011*Math.sin(angle),y+.011*Math.cos(angle),-.177,.0025,.044,.0017,black,0,0,-angle);
 b.tube(tank,y,-.179,.01,.004,iron,'z');
 if(globalThis.document)b.sign('PSI',tank,y-.021,-.176,.022,.009,'#182025','',Math.PI)
}

function filter(b,tube){
 b.fold(tank,.09,.008,.348,.013,.335,black);
 b.tube(tank,.107,.008,.292,.029,iron);
 b.tube(tank,.59,.008,.253,.959,black);
 for(const [y,d,h,c] of [[.13,.266,.013,iron],[.811,.261,.012,iron],[.825,.267,.016,black],
   [.837,.259,.006,iron],[1.063,.265,.02,iron],[1.081,.333,.025,black],[1.095,.327,.005,iron]]){
   b.tube(tank,y,.008,d,h,c)
 }
 for(const sx of [-1,1])for(const sz of [-1,1]){
   b.tube(tank+sx*.147,.099,.008+sz*.143,.021,.009,steel);
   // Four clamping eyebolts seated on the removable lid.
   const x=tank+sx*.098,z=.008+sz*.098;
   b.tube(x,1.075,z,.016,.104,chrome);
   b.tube(x,1.108,z,.036,.021,steel);
   b.tube(x,1.12,z,.027,.012,chrome);
   const arc=Array.from({length:11},(_,j)=>{
     const t=j*Math.PI/5;
     return [x+.019*Math.sin(t),1.146-.027*Math.cos(t),z+.01*Math.sin(t)]
   });
   tube(arc,.006,chrome,20)
 }
 // Bleed fitting, short lever and small return line.
 b.tube(tank,1.118,.008,.038,.043,gold);
 b.tube(tank,1.165,.008,.021,.065,steel);
 b.box(tank-.036,1.192,.008,.105,.008,.017,black);
 b.tube(tank+.03,1.148,.008,.019,.056,gold,'x');
 b.tube(tank+.054,1.148,.008,.024,.013,chrome,'x');
 tube([[tank+.058,1.148,.008],[-.291,1.18,.05],[-.214,1.159,.114],[-.238,1.01,.166],
   [-.326,.86,.148],[-.36,.796,.119]],.004,0xe1ba6a);
 b.tube(-.36,.796,.121,.021,.036,gold,'z');
 dial(b,.895,.63);dial(b,.738,-.49);
 b.tube(tank-.143,.205,.008,.034,.077,gold,'x');
 b.tube(tank-.176,.205,.008,.046,.027,steel,'x');
 b.tube(tank-.17,.234,.008,.015,.04,gold);
 b.box(tank-.17,.253,-.02,.025,.008,.087,yellow,0,.42)
}

function cabinet(b,tube,drop){
 // Rubber feet, bent skid lip and separate removable motor cover.
 for(const side of [-1,1]){
   for(const x of [-.59,.56]){
     b.tube(x,.016,side*.137,.053,.032,black);
     b.tube(x,.033,side*.137,.038,.016,steel)
   }
   b.box(0,.048,side*.175,1.3,.021,.012,iron);
   b.box(0,.065,side*.182,1.313,.037,.009,paint)
 }
 b.fold(0,.06,0,1.321,.047,.363,paint);
 b.fold(.238,.265,0,.795,.374,.338,paint);
 b.box(.238,.453,0,.799,.006,.342,lip);
 b.box(.238,.265,-.17,.782,.343,.005,0x78869f);
 for(const side of [-1,1]){
   const x=.238+side*.398;
   for(const row of [-1,0,1])for(let j=0;j<7;j++){
     const y=.162+j*.022,z=row*.084;
     b.box(x,y,z,.003,.011,.073,iron);
     b.box(x+side*.004,y+.005,z,.009,.008,.075,lip,0,0,.37*side)
   }
   for(const k of [-1,1])b.tube(side*.629,.088,k*.151,.019,.008,steel)
 }
 for(const x of [-.127,.05,.238,.426,.603])for(const y of [.113,.417]){
   b.tube(x,y,-.174,.013,.005,steel,'z');b.tube(x,y,-.177,.005,.002,iron,'z')
 }
 // The control box overlaps its gasket and has a separate flanged lid.
 b.fold(.329,.468,0,.34,.022,.278,iron);
 b.fold(.329,.539,0,.362,.136,.294,ivory);
 b.box(.329,.604,0,.371,.007,.3,iron);
 b.fold(.329,.611,0,.381,.012,.311,ivory);
 for(const x of [.151,.507])for(const z of [-.144,.144])b.tube(x,.62,z,.011,.006,steel);
 const [x,y,z]=drop;
 b.tube(x,y-.026,z,.04,.019,steel);b.tube(x,y-.011,z,.026,.022,iron);
 b.fold(.324,.544,-.149,.255,.086,.013,0x364453);
 for(const [x,c] of [[.233,red],[.281,0x18a883]]){
   b.tube(x,.545,-.161,.033,.017,black,'z');b.tube(x,.545,-.172,.022,.009,c,'z')
 }
 b.box(.376,.546,-.157,.104,.031,.004,black);
 if(globalThis.document)b.sign('HPC',.376,.546,-.16,.072,.019,'#e1eff1','',Math.PI);
 // Red header and yellow electrical hazard triangle on the enclosure.
 b.box(.329,.6178,0,.08,.001,.119,ivory);
 b.box(.329,.6186,.044,.08,.001,.026,red);
 if(globalThis.document)b.sign('DANGER',.329,.6194,.044,.076,.018,'white','',Math.PI,true);
 for(let i=0;i<12;i++)b.box(.329,.6187,.023-i*.0046,(i+1)*.0056,.001,.0047,yellow);
 b.beam([.325,.6198,.008],[.334,.6198,-.009],.005,.0015,black);
 b.beam([.334,.6198,-.009],[.325,.6198,-.009],.005,.0015,black);
 b.beam([.325,.6198,-.009],[.333,.6198,-.023],.005,.0015,black);
 for(let i=0;i<3;i++)b.box(.329,.6186,-.038-.006*i,.065-.009*i,.001,.003,black);
 // Strain reliefs and flexible conduits return to the motor housing.
 b.tube(.531,.525,-.027,.046,.045,steel,'x');
 b.tube(.643,.13,-.053,.048,.023,iron,'x');
 tube([[.546,.525,-.027],[.604,.505,-.023],[.656,.425,-.024],[.662,.27,-.038],[.651,.13,-.053]],.011,steel,28);
 b.tube(.117,.535,0,.052,.072,iron,'x');
 b.tube(.078,.535,0,.042,.017,chrome,'x');
 b.tube(-.055,.465,.053,.037,.025,black);
 tube([[.075,.535,0],[.009,.541,.016],[-.046,.518,.05],[-.055,.47,.053]],.011,black)
}

// Draw flexible lines as one mesh. Alternating rings on the two suction
// hoses show the embedded reinforcement without hundreds of separate parts.
function lines(b){
 const parts=[];
 function tube(points,radius,color,steps=24,ribs=false){
   const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
   const n=ribs?2*Math.ceil(path.getLength()/.012):steps;
   const g=new T.TubeGeometry(path,n,radius,8,false),pos=g.getAttribute('position');
   const rgb=new T.Color(color),shade=rgb.clone().multiplyScalar(.51),colors=new Float32Array(pos.count*3);
   for(let i=0;i<pos.count;i++)(ribs&&Math.floor(i/9)%2?shade:rgb).toArray(colors,i*3);
   g.setAttribute('color',new T.BufferAttribute(colors,3));parts.push(g)
 }
 function finish(){
   const geo=mergeGeometries(parts);
   const obj=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,metalness:.42,roughness:.38}));
   obj.name='Coolant hoses and filter clamps';
   obj.userData.own=true;obj.position.set(b.dx,0,b.dz);
   obj.castShadow=obj.receiveShadow=true;b.root.add(obj)
 }
 return {tube,finish}
}

function hookups(b,tube,m,skid){
 const size=machineSize(m);
 // Both hose ends land on actual bosses in the machine's lower tank.
 const edge=-size.d/2-skid.z,port=Math.max(-size.w/2+.125,skid.x-.161)-skid.x;
 for(const [x,y] of [[port,.328],[port+.18,.447]]){
   b.tube(x,y,edge-.008,.075,.023,iron,'z');
   b.tube(x,y,edge-.027,.053,.022,gold,'z');
   b.tube(x,y,edge-.043,.044,.015,chrome,'z')
 }
 for(const [x,y,z,side] of [[-.61,.938,.04,-1],[-.235,.675,-.038,1]]){
   b.tube(x-.035*side,y,z,.035,.078,gold,'x');
   b.tube(x-.052*side,y,z,.044,.014,chrome,'x');
   b.soft(x,y,z,.037,.04,.039,gold);
   b.tube(x,y-.028,z,.038,.04,gold);
   b.tube(x,y-.05,z,.045,.017,chrome)
 }
 b.tube(-.179,.361,-.043,.044,.046,steel,'x');
 tube([[-.235,.63,-.038],[-.241,.49,-.081],[-.248,.395,-.061],[-.226,.364,-.046],[-.199,.361,-.043]],.015,amber,0,true);
 tube([[-.61,.89,.04],[-.623,.578,.097],[-.601,.309,.174],[-.503,.232,.214],
   [port-.092,.279,.214],[port-.024,.318,.224],[port,.328,edge-.045]],.016,amber,0,true);
 b.tube(.046,.319,.19,.047,.049,gold,'z');
 tube([[.046,.319,.212],[.045,.346,.234],[.103,.422,.236],
   [port+.186,.448,edge-.095],[port+.18,.447,edge-.043]],.012,black);
 // Small sensor cable, clipped to the top seam of the removable panel.
 b.tube(-.175,.365,-.126,.019,.042,iron,'x');
 tube([[-.193,.365,-.126],[-.195,.421,-.144],[-.091,.446,-.176],[.314,.445,-.176],
   [.539,.45,-.173],[.563,.476,-.122],[.528,.531,-.063],[.508,.531,-.063]],.004,0xe5792d,40);
 for(const x of [.005,.392])b.box(x,.445,-.176,.012,.013,.018,steel)
}

export function highPressure(b,m){
 const skid=pumpBounds(m),[x,y,z]=pumpDrop(m),{dx,dz}=b;
 b.at(dx+skid.x,dz+skid.z);
 if(globalThis.document)b.shadow(0,0,1.9,.627);
 const {tube,finish}=lines(b);
 cabinet(b,tube,[x-skid.x,y,z-skid.z]);
 filter(b,tube);hookups(b,tube,m,skid);
 finish();
 b.at(dx,dz)
}
