import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {catalog,tag,mx,ft,out,raw,pitch,center} from './shop.mjs';

const ink=0x192e43,nav=0x253e58,rubber=0x1f2b35,alu=0x9eb0bd,snow=0xf3f6f6,steel=0x5e7587,dark=0x30475a,glass=0x163b51,blue=0x176adb,orange=0xff9324,gold=0xffbf2a,mint=0x11bf9f,aqua=0x34edcb;
const shapes={box:new T.BoxGeometry(),round:new RoundedBoxGeometry(1,1,1,1,.07),cyl:new T.CylinderGeometry(.5,.5,1,28),disc:new T.CylinderGeometry(.5,.5,1,48),ball:new T.SphereGeometry(.5,14,10)};
const half=Math.PI/2,pi=Math.PI;
const mat=new T.MeshStandardMaterial({roughness:.49,metalness:.16});
// Instance colors share a draw call. Separate bare steel from painted panels
// with a neutral midtone mask, keeping lamps and signs independent of it.
mat.onBeforeCompile=shader=>{
 shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
 float highV = max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b);
 float lowV = min(min(diffuseColor.r,diffuseColor.g),diffuseColor.b);
 float steelMask = (1.0 - smoothstep(.15,.47,(highV-lowV)/max(.01, highV))) * smoothstep(.09,.29,highV) * (1.0 - smoothstep(.63,.775,highV));
 metalnessFactor = mix(metalnessFactor,.77,steelMask);
 roughnessFactor = mix(roughnessFactor,.271,steelMask);`)
};
const windowMat=new T.MeshPhysicalMaterial({color:0x4e8190,metalness:.29,roughness:.16,clearcoat:.84,clearcoatRoughness:.15,transparent:true,opacity:.245,depthWrite:false,side:T.DoubleSide});
const paint=new T.MeshBasicMaterial();
const labels=new Map();
export function textPlane(str,w,h,fg='#fff',bg='',size=55){
 const key=[str,fg,bg,size].join('|');
 if(!labels.has(key)){
   const c=document.createElement('canvas');c.width=512;c.height=96;
   const g=c.getContext('2d');if(bg){g.fillStyle=bg;g.fillRect(0,0,512,96)}
   g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';
   g.font='bold '+size+'px "Segoe UI",sans-serif';g.fillText(str,256,47,482);
   const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
   labels.set(key,new T.MeshBasicMaterial({map:tex,transparent:!bg,side:T.DoubleSide,depthWrite:!!bg}));
 }
 const plane=new T.Mesh(new T.PlaneGeometry(w,h),labels.get(key));return plane
}
export function clearLabels(){labels.forEach(m=>{m.map.dispose();m.dispose()});labels.clear()}
const cc=document.createElement('canvas');cc.width=cc.height=128;
const gc=cc.getContext('2d'),grad=gc.createRadialGradient(64,64,5,64,64,64);
grad.addColorStop(0,'rgba(22,36,53,.56)');grad.addColorStop(.68,'rgba(22,36,53,.24)');grad.addColorStop(1,'rgba(22,36,53,0)');gc.fillStyle=grad;gc.fillRect(0,0,128,128);
const ao=new T.MeshBasicMaterial({map:new T.CanvasTexture(cc),transparent:true,depthWrite:false});
const planeGeo=new T.PlaneGeometry();
// Neutral finishes change with the room lighting. Routes and machine colors
// keep their own fixed hues so operators can recognize them in either mode.
const finishes=new Map([
 [0x8c9da8,0x485766],[0x8598a6,0x475868],[0x92a4af,0x495c69],[0x586d7f,0x354554],
 [0x536a7b,0x364956],[0x687d8f,0x364852],[0xd0dbe1,0x718795],[0x83b1c5,0x466479],
 [0xdce6e7,0x677b89],[0xd7e0e4,0x70818e],[0xe4ebed,0x728492],[0xe6eef0,0x677a8a]
]);
export function retint(root,dark){
 root.traverse(mesh=>{
   if(!mesh.userData.finishes)return;
   for(const [i,c] of mesh.userData.finishes)mesh.setColorAt(i,new T.Color(dark?finishes.get(c):c));
   mesh.instanceColor.needsUpdate=true
 })
}
export class Parts{
 constructor(){this.root=new T.Group();this.groups=new Map();this.dx=0;this.dz=0}
 at(x,z){this.dx=x;this.dz=z;return this}
 part(k,x,y,z,w,h,d,c,rx=0,ry=0,rz=0,lit=true){
  const key=k+(lit?'':'!');if(!this.groups.has(key))this.groups.set(key,[]);
  const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz)).scale(new T.Vector3(w,h,d)).setPosition(this.dx+x,y,this.dz+z);
  this.groups.get(key).push([m,c]);
 }
 box(...args){this.part('box',...args)}
 soft(...args){this.part('round',...args)}
 tube(x,y,z,diam,len,c,axis='y'){this.part(diam>.4?'disc':'cyl',x,y,z,diam,len,diam,c,axis==='z'?half:0,0,axis==='x'?half:0)}
 beam(a,b,w,d,c){
  const A=new T.Vector3(...a),B=new T.Vector3(...b),P=A.clone().lerp(B,.5),v=B.sub(A),rot=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.clone().normalize()));
  this.box(P.x,P.y,P.z,w,v.length(),d,c,rot.x,rot.y,rot.z)
 }
 glow(x,y,z,w,h,d,c){this.box(x,y,z,w,h,d,c,0,0,0,false)}
 sign(str,x,y,z,w,h,fg,bg,turn=0,flat=false){
   const mesh=textPlane(str,w,h,fg,bg,65);mesh.position.set(x+this.dx,y,z+this.dz);mesh.rotation.set(flat?-half:0,turn,0,flat?'YXZ':'XYZ');this.root.add(mesh)
 }
 shadow(x,z,w,d){
  const m=new T.Mesh(planeGeo,ao);m.scale.set(w,d,1);m.position.set(x+this.dx,.018,z+this.dz);m.rotation.x=-half;this.root.add(m)
 }
 done(){
  for(const [key,items] of this.groups){
   const lit=!key.endsWith('!'),m=new T.InstancedMesh(shapes[key.replace('!','')],lit?mat:paint,items.length);
   const dark=document.documentElement.dataset.theme==='dark';
   items.forEach(([matrix,col],i)=>{
     m.setMatrixAt(i,matrix);
     if(finishes.has(col)){
       (m.userData.finishes??=[]).push([i,col]);if(dark)col=finishes.get(col)
     }
     m.setColorAt(i,new T.Color(col))
   });
   m.castShadow=m.receiveShadow=lit;this.root.add(m)
  }
  this.groups.clear();return this.root
 }
}
export function release(root){
 root.traverse(o=>{if(o.isInstancedMesh)o.dispose();
  if(o.userData.releaseGeometry||o.isInstancedMesh&&o.userData.own||o.isMesh&&!o.isInstancedMesh&&o.geometry!==planeGeo)o.geometry.dispose();
  if(o.userData.own){o.material.map?.dispose();o.material.dispose()}
 });root.removeFromParent()
}

function vents(b,x,y,z,w,n){for(let i=0;i<n;i++)b.box(x,y+i*.054,z,w,.023,.023,dark)}
function panel(b,x,y,z){
 b.soft(x,y,z,.405,.73,.123,ink);b.box(x,y+.129,z+.064,.342,.287,.011,glass);
 b.glow(x,y+.229,z+.071,.307,.021,.012,aqua);
 for(let i=0;i<4;i++)for(let j=0;j<3;j++)b.glow(x-.104+j*.104,y+.182-i*.042,z+.073,.046+.018*((i+j)%2),.014,.01,j===1?mint:0xafd5ff);
 for(let i=0;i<4;i++)for(let j=0;j<5;j++)b.box(x-.135+j*.067,y-.066-i*.047,z+.072,.039,.026,.019,j===4?alu:snow);
 b.tube(x+.098,y-.282,z+.082,.09,.043,gold,'z');b.tube(x+.098,y-.282,z+.11,.061,.033,0xde372a,'z');b.tube(x-.106,y-.281,z+.08,.08,.041,steel,'z')
}
function stack(b,x,y,z){
 b.tube(x,y+.114,z,.049,.25,ink);
 [0xff4341,0xf4af2b,0x26e79d].forEach((c,i)=>b.tube(x,y+.226+i*.077,z,.114,.071,c));
 b.tube(x,y+.437,z,.117,.025,dark)
}
export function body(b,m){
 const spec=catalog[m.kind],{w,d,h}=spec,c=spec.color;
 const swiss=m.kind==='swiss',mill=spec.family==='Milling',f=d/2,left=-w/2,right=w/2;
 const inside=0x7f9099;
 b.shadow(0,0,w*1.72,d*1.83);
 b.soft(0,.18,0,w*.961,.28,d*.945,rubber);
 b.soft(0,.414,0,w,.32,d,ink);
 b.box(0,.526,f+.018,w*.987,.059,.026,c);
 b.box(0,.568,0,w-.05,.021,d-.06,steel);
 for(let j=0;j<4;j++){
   const x=left+(j+.5)*w/4;
   b.box(x,.378,f,w/4-.018,.202,.026,nav);
   if(j===3)vents(b,x,.305,f+.012,w/4-.18,3);
   for(const a of [-1,1])b.tube(x+a*(w/8-.04),.444,f+.016,.017,.01,alu,'z')
 }
 for(const x of [left+.21,right-.21])for(const z of [-f+.15,f-.15]){
   b.tube(x,.048,z,.18,.076,rubber);b.tube(x,.095,z,.104,.049,steel)
 }
 // Folded enclosure with independent operator doors and top for cutaway viewing.
 const high=h-.578,cy=.578+high/2;
 b.box(0,cy,-f+.027,w,high,.059,snow);
 b.box(0,cy,-f+.067,w-.09,high-.03,.019,inside);
 for(let i=0;i<3;i++){
   const x=left+w*(i+.5)/3;
   b.box(x,h*.54,-f-.039,w/3-.022,h*.727,.072,0xc5d2db);
   b.box(x+w*.125,h*.56,-f-.086,.036,.19,.047,dark);
   for(let k=0;k<8;k++)b.box(x,.696+k*.04,-f-.081,w/5,.011,.013,nav)
 }
 for(const s of [-1,1]){
   const x=s*(right-.038);
   b.box(x,cy,0,.077,high,d,0xdbe3e6);
   b.box(x-s*.044,cy,0,.014,high-.026,d-.07,inside);
   for(let j=0;j<3;j++){
     const z=d*((j+.5)/3-.5);
     b.box(x+s*.043,cy,z,.024,high-.023,d/3-.011,j===0?0xc1cdd0:snow);
     for(const t of [-1,1])b.tube(x+s*.059,h-.063,z+t*(d/6-.049),.02,.012,steel,'x')
   }
   for(let i=0;i<10;i++)b.box(x+s*.06,.698+i*.034,-f*.56,.021,.014,d*.225,dark);
   b.box(x+s*.055,h-.268,0,.021,.064,d*.992,c);
   b.box(x-s*.063,cy,-f+.115,.071,high-.022,.066,steel)
 }
 const front=new Parts(),winW=w-.728,mid=-.167;
 front.box(0,h-.127,0,w,.251,d,snow);
 front.box(0,h-.02,0,w-.071,.061,d-.085,steel);
 front.box(0,h-.116,f+.034,w-.016,.218,.058,ink);
 front.sign(mill?(m.kind==='five'?'MT  /  5 AXIS':'VM  /  VERTICAL'):swiss?'SL  /  SWISS':'TC  /  TURN',left+.622,h-.113,f+.069,1.166,.142,'#f6fafb','#192e43');
 front.box(right-.219,h-.117,f+.068,.319,.061,.011,c);
 front.box(0,h-.267,f+.042,w,.052,.094,c);
 front.box(0,h-.263,-.04,w*.73,.022,.345,0xe8f8ff);
 front.box(0,.61,f+.043,w,.092,.137,steel);
 front.box(0,.665,f+.036,w,.019,.093,ink);
 const slidH=h-.965,num=swiss?1:2;
 const base=.673,wy=base+slidH*.53,wh=slidH*.757;
 for(let i=0;i<num;i++){
   const x=mid-winW/2+winW*(i+.5)/num,ww=winW/num-.011,glassW=ww-.116;
   const door=m.kind==='five'||swiss?0x314451:0xdde5e9;
   const low=wy-wh/2-base,top=base+slidH-wy-wh/2;
   front.box(x,base+.5*low,f+.049,ww,low,.09,door);
   front.box(x,base+slidH-.5*top,f+.049,ww,top,.09,door);
   for(const t of [-1,1]){
     front.box(x+t*(ww/2-.029),wy,f+.049,.058,wh,.09,door);
     front.box(x+t*glassW*.5,wy,f+.09,.034,wh,.03,ink);
     front.box(x,wy+t*wh*.5,f+.09,glassW+.033,.034,.03,ink);
     front.box(x+t*(ww/2-.004),wy,f+.095,.008,slidH,.011,steel)
   }
   const pane=new T.Mesh(new T.PlaneGeometry(glassW,wh),windowMat);
   pane.position.set(x,wy,f+.074);front.root.add(pane);
   const pull=x+(i===0?1:-1)*(ww*.5-.044);
   for(const t of [-1,1])front.box(pull,wy-.034+t*.197,f+.141,.042,.047,.117,nav);
   front.tube(pull,wy-.034,f+.192,.033,.424,alu);
   front.tube(pull,wy-.034,f+.192,.038,.325,rubber);
   front.box(x,base+.04,f+.097,ww*.74,.019,.009,steel)
 }
 for(const [x,size] of [[left+.096,.188],[right-.263,.522]])front.box(x,base+slidH/2,f+.027,size,slidH,.078,0xcbd5db);
 panel(front,right-.266,mill?1.413:1.24,f+.154);
 vents(front,left+.091,.727,f+.065,.133,5);
 for(let i=0;i<3;i++)front.box(left+.093,h-.366-i*.045,f+.077,.108,.024,.011,i===0?gold:i===1?orange:ink);
 front.box(-.16,h+.056,0,w*.597,.071,d*.81,0xe1e8eb);
 for(let i=0;i<6;i++)front.box(right-.263-i*.056,h+.056,-.116,.03,.033,d*.493,steel);
 if(mill){
  front.soft(-.16,h+.156,-.259,w*.48,.301,d*.557,0xcedae0);
  front.soft(-.16,h+.34,-.36,.66,.18,.65,ink);
  front.tube(-.16,h+.458,-.36,.407,.09,alu);
  front.tube(-.16,h+.507,-.36,.296,.024,dark);
  for(let j=0;j<4;j++)front.box(-.16,h+.528,-.36,.3,.018,.018,alu,0,pi*j/4);
 }else{
  front.soft(.116,h+.142,-.11,.77,.203,.51,snow);
  for(let i=0;i<6;i++)front.box(-.12+i*.094,h+.25,-.11,.043,.022,.333,steel);
 }
 stack(front,right-.149,h,-f+.196);
 const cover=front.done();cover.position.set(b.dx,0,b.dz);b.root.add(cover);
 return cover
}
function feeder(b,m){
 b.shadow(-3.175,0,5.62,1.53);
 for(const x of [-1.57,-3.12,-4.811]){
  b.soft(x,.102,0,.42,.144,.927,ink);b.box(x,.57,0,.274,.84,.489,steel);
 }
 b.soft(-3.12,1.049,0,3.92,.373,.86,ink);
 b.tube(-1.148,1.247,0,.258,.585,alu,'x');
 b.soft(-3.191,1.18,.431,3.879,.52,.176,snow);
 b.box(-3.191,1.033,.525,3.78,.102,.041,blue);b.box(-3.15,1.331,-.403,3.915,.356,.121,snow);
 for(const x of [-4.816,-3.165,-1.577])b.box(x,1.359,0,.071,.082,.76,steel);
 b.sign('BAR FEEDER',-3.154,1.278,.53,1.07,.187,'white','#1a3046')
}
function chips(b,m){
 const start=catalog[m.kind].d/2;
 b.beam([.574,.235,-start+.093],[.574,1.37,-2.114],.601,.29,nav);
 for(const x of [.275,.872])b.beam([x,.296,-start+.06],[x,1.483,-2.153],.067,.306,blue);
 b.box(.574,1.39,-2.22,.684,.205,.41,nav);
 b.box(.574,1.275,-2.38,.482,.162,.143,steel);
}
export function belt(b,x1,x2,z){
 const w=x2-x1,x=(x1+x2)/2;
 b.shadow(x,z,w*1.44,1.067);
 b.box(x,.756,z,w,.165,.833,dark);
 const r=Math.ceil(w/.177);
 for(let i=0;i<r;i++)b.tube(x1+(i+.5)*w/r,.843,z,.117,.761,0x879aaa,'z');
 for(const s of [-1,1]){
  b.box(x,.852,z+s*.402,w,.103,.052,alu);
  b.box(x,.735,z+s*.425,w,.066,.044,mint);
  for(let i=0;i<Math.ceil(w/1.72);i++)b.box(x1+(i+.5)*w/Math.ceil(w/1.72),.333,z+.308*s,.124,.671,.088,steel)
 }
}
export function arm(){
 const b=new Parts();
 b.tube(0,.156,0,.562,.298,ink);b.tube(0,.312,0,.493,.208,gold);
 b.beam([0,.388,0],[-.219,1.234,0],.257,.289,orange);
 b.tube(-.219,1.234,0,.382,.37,gold,'z');
 b.tube(-.219,1.234,0,.241,.385,ink,'z');
 b.beam([-.177,1.241,0],[.651,1.45,0],.193,.235,gold);b.tube(.652,1.45,0,.277,.28,orange,'z');
 b.tube(.675,1.267,0,.177,.29,ink);for(const z of [-.109,.109])b.box(.675,1.056,z,.069,.155,.037,steel);
 return b.done()
}
export function worker(){
 const b=new Parts();b.shadow(0,0,1,.827);
 for(const x of [-.124,.124]){
  b.soft(x,.434,0,.176,.693,.191,nav);b.soft(x,.086,-.035,.189,.151,.282,rubber);
  b.soft(x*2.14,1.099,-.048,.13,.419,.157,nav,-.273);
  b.beam([x*2.14,.951,-.104],[x*2.11,1.199,-.295],.121,.121,0xc98e66)
 }
 b.soft(0,1.044,0,.416,.614,.314,nav);b.soft(0,1.113,0,.43,.453,.326,orange);
 b.box(0,1.007,0,.435,.064,.33,0xffeb72);
 for(const x of [-.116,.116])b.box(x,1.195,.163,.046,.282,.019,0xffeb72);
 b.part('ball',0,1.5,0,.32,.393,.339,0xd69264);b.tube(0,1.618,0,.363,.146,gold);b.tube(0,1.583,-.047,.406,.036,gold);
 return b.done()
}
export function cell(b,m){
 const {w}=catalog[m.kind],cover=body(b,m);chips(b,m);
 if(m.kind==='swiss'||m.kind==='turn')feeder(b,m);
 else{
  b.shadow(-3.438,0,3.511,1.864);
  b.soft(-3.69,.421,0,1.624,.812,1.203,nav);b.box(-3.69,.866,0,1.703,.081,1.273,alu);
  if(m.auto){b.tube(-2.226,.403,0,.721,.768,dark);b.tube(-2.226,.785,0,.757,.076,orange)}
 }
 belt(b,w/2,out-mx-.383,0);
 b.sign(tag(m),-w/2+.407,.385,catalog[m.kind].d/2+.038,.718,.161,'white','#172b40');
 return cover
}
export function crate(b,x,y,z,s=.64){
 b.soft(x,y+s*.406,z,s,s*.807,s*.811,0xd99952);
 b.box(x,y+s*.41,z,s*.153,s*.819,s*.822,0xf3c990);b.box(x+s*.243,y+s*.47,z+s*.411,s*.227,s*.187,.015,snow)
}
export function carrier(cargo){
 const b=new Parts();b.soft(0,.092,0,.678,.183,.657,cargo?orange:0x008f85);
 b.box(0,.185,0,.59,.045,.58,nav);
 if(!cargo)for(const x of [-.139,.139])for(const z of [-.139,.139]){b.tube(x,.281,z,.198,.148,alu);b.tube(x,.357,z,.118,.021,ink)}
 else crate(b,0,.219,0,.496);
 return b.done()
}
export function forklift(manual=false,sideways=false){
 const b=new Parts();b.shadow(-.307,0,3.253,2.191);
 b.soft(-.334,.309,0,1.756,.381,.921,ink);
 b.soft(-.337,.611,0,1.715,.37,1.037,orange);
 b.soft(-.9,.772,0,.628,.593,1.064,orange);
 b.soft(-.893,1.052,0,.57,.087,.989,ink);
 b.soft(-1.19,.357,0,.13,.201,1.012,nav);
 for(const side of [-1,1]){
   if(!sideways)for(const x of [-.87,.275]){
     const d=x>0?.508:.433;
     b.tube(x,d/2,side*.494,d,.182,rubber,'z');
     b.tube(x,d/2,side*.577,d*.585,.042,steel,'z');
     b.tube(x,d/2,side*.603,d*.357,.02,gold,'z');
     b.tube(x,d/2,side*.618,d*.152,.024,ink,'z')
   }
   b.glow(-1.219,.907,side*.398,.028,.072,.12,0xff5644);
   b.box(-.268,.47,side*.518,.498,.124,.061,ink);
   b.sign(sideways?'4-WAY':'FL-01',-.807,.816,side*.537,.516,.158,'white','#1c3347',side>0?0:pi);
   b.box(.467,1.936,side*.382,.147,.127,.172,nav);
   b.glow(.547,1.938,side*.4,.027,.075,.108,snow)
 }
 for(let k=0;k<5;k++)b.box(-.893,1.099,k*.13-.26,.351,.023,.054,steel);
 b.glow(-1.221,.69,0,.032,.056,.517,aqua);
 if(!manual){
   b.soft(-.245,.975,0,.62,.428,.723,nav);
   b.soft(-.245,1.183,0,.499,.083,.638,steel);
   b.tube(-.27,1.286,0,.178,.168,ink);b.tube(-.27,1.399,0,.249,.072,orange);
   b.tube(-.27,1.473,0,.21,.082,aqua);b.tube(-.27,1.535,0,.235,.062,ink);
   for(const side of [-1,1])b.glow(-.25,1.039,side*.366,.42,.049,.021,aqua)
 }else{
   b.box(.349,1.137,0,.079,.575,.097,nav,0,0,.178);
   b.tube(.304,1.399,0,.368,.042,rubber);
 }
 return b.done()
}
