import {registerDetail} from './detail.js';
import {highPressure} from './high-pressure.js';
import {machineSize} from './sizes.mjs';
import * as T from 'three';
import {person} from './people.js';
import {cabinet,magazine,tower} from './cabinetry.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mx} from './shop.mjs';
import {cellRollers} from './cart-floor.mjs';

const ink=0x192e43,nav=0x253e58,rubber=0x1f2b35,alu=0x9eb0bd,snow=0xf3f6f6,steel=0x5e7587,dark=0x30475a,blue=0x176adb,orange=0xff9324,gold=0xffbf2a,mint=0x11bf9f,aqua=0x34edcb;
const shapes={box:new T.BoxGeometry(),round:new RoundedBoxGeometry(1,1,1,2,.067),fold:new RoundedBoxGeometry(1,1,1,1,.016),cyl:new T.CylinderGeometry(.5,.5,1,28),disc:new T.CylinderGeometry(.5,.5,1,48),ball:new T.SphereGeometry(.5,14,10)};
const half=Math.PI/2,pi=Math.PI;
const mat=new T.MeshStandardMaterial({roughness:.49,metalness:.16});
// Instance colors share a draw call. Separate bare steel from painted panels
// with a neutral midtone mask, keeping lamps and signs independent of it.
mat.onBeforeCompile=shader=>{
 shader.vertexShader='varying vec3 finishPos;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n finishPos=position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));');
 shader.fragmentShader='varying vec3 finishPos;\n'+shader.fragmentShader.replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
 float highV = max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b);
 float lowV = min(min(diffuseColor.r,diffuseColor.g),diffuseColor.b);
 float steelMask = (1.0 - smoothstep(.15,.47,(highV-lowV)/max(.01, highV))) * smoothstep(.09,.29,highV) * (1.0 - smoothstep(.63,.775,highV));
 metalnessFactor = mix(metalnessFactor,.77,steelMask);
 roughnessFactor = mix(.378,.259,steelMask);
 // Fine paint stipple and a coarser directional grain on uncoated stock.
 float grainFreq=dot(finishPos,vec3(67.,1013.,61.));
 float falloff=1.-smoothstep(.8,3.6,fwidth(grainFreq));
 float brush=(sin(grainFreq)+.68*sin(1.63*grainFreq))*falloff;
 vec3 p=fract(floor(finishPos*1354.)*.1099);
 p+=dot(p,p.yxz+32.31);
 float speck=fract((p.x+p.z)*p.y)-.5;
 float footprint=length(fwidth(finishPos));
 float glaze=1.-smoothstep(.0004,.002,footprint);
 // Broaden pinprick highlights once the brushed finish is subpixel.
 roughnessFactor+=.13*steelMask*smoothstep(.003,.035,footprint);
 roughnessFactor+=.024*brush*steelMask+.08*speck*glaze;
 diffuseColor.rgb*=1.+.032*brush*steelMask+.059*speck*glaze;`)
};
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
   labels.set(key,new T.MeshBasicMaterial({map:tex,transparent:!bg,side:T.DoubleSide,depthWrite:!!bg,polygonOffset:true,polygonOffsetUnits:-2}));
 }
 const plane=new T.Mesh(new T.PlaneGeometry(w,h),labels.get(key));return plane
}
export function clearLabels(){labels.forEach(m=>{m.map.dispose();m.dispose()});labels.clear()}
let ao;
function floorShadow(){
 if(ao)return ao;
 const cc=document.createElement('canvas');cc.width=cc.height=128;
 const gc=cc.getContext('2d'),grad=gc.createRadialGradient(64,64,5,64,64,64);
 grad.addColorStop(0,'rgba(22,36,53,.56)');grad.addColorStop(.68,'rgba(22,36,53,.24)');grad.addColorStop(1,'rgba(22,36,53,0)');gc.fillStyle=grad;gc.fillRect(0,0,128,128);
 ao=new T.MeshBasicMaterial({map:new T.CanvasTexture(cc),transparent:true,depthWrite:false});
 return ao
}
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
 fold(...args){this.part('fold',...args)}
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
 shadow(x,z,w,d,y=.018){
  const m=new T.Mesh(planeGeo,floorShadow());m.scale.set(w,d,1);m.position.set(x+this.dx,y,z+this.dz);m.rotation.x=-half;this.root.add(m)
 }
 done(){
  for(const [key,items] of this.groups){
   const lit=!key.endsWith('!'),m=new T.InstancedMesh(shapes[key.replace('!','')],lit?mat:paint,items.length);
   const dark=globalThis.document?.documentElement.dataset.theme==='dark';
   items.forEach(([matrix,col],i)=>{
     m.setMatrixAt(i,matrix);
     if(finishes.has(col)){
       (m.userData.finishes??=[]).push([i,col]);if(dark)col=finishes.get(col)
     }
     m.setColorAt(i,new T.Color(col))
   });
   registerDetail(m,key.replace('!',''),items);
   m.castShadow=m.receiveShadow=lit;this.root.add(m)
  }
  this.groups.clear();return this.root
 }
}
export function release(root){
 root.traverse(o=>{if(o.isInstancedMesh)o.dispose();
  if(o.userData.releaseGeometry||o.isInstancedMesh&&o.userData.own||o.isMesh&&!o.isInstancedMesh&&!o.userData.sharedGeometry&&o.geometry!==planeGeo)o.geometry.dispose();
  if(o.userData.own){o.material.map?.dispose();o.material.dispose()}
 });root.removeFromParent()
}

export function body(b,m){
 if(m.kind!=='jet')return cabinet(b,m,Parts);
 const {dx,dz}=b;
 const signal=tower(b.at(dx-1.71,dz+.03),.57,1.76,.54);
 b.at(dx,dz);
 return {visible:true,signal,open(){}}
}
function chips(b,m){
 const start=machineSize(m).d/2;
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
  b.box(x,.852,z+s*.402,w-.008,.103,.052,alu);
  b.box(x,.735,z+s*.425,w-.014,.066,.044,mint);
  for(let i=0;i<Math.ceil(w/1.72);i++)b.box(x1+(i+.5)*w/Math.ceil(w/1.72),.333,z+.308*s,.124,.671,.088,steel)
 }
}
export function worker(variant=0){return person(variant).root}
export function cell(b,m,p){
 const {w}=machineSize(m),cover=body(b,m);
 if(m.kind!=='jet')chips(b,m);
 if(m.highPressure)highPressure(b,m);
 if(m.kind==='swiss'||m.kind==='turn')magazine(b,m);
 else{
  // The stock shuttle and return lift are built in mill-dock.js.
  const landing=w/2+.36;
  b.fold(landing,.76,.651,.704,.165,.553,dark);
  for(let i=0;i<5;i++)b.tube(landing,.853,.47+i*.093,.094,.648,steel,'x');
  for(const s of [-1,1]){
    b.box(landing+s*.333,.835,.66,.029,.098,.51,alu);
    b.box(landing+s*.297,.373,.83,.073,.74,.073,steel)
  }
 }
 const [,end]=cellRollers(p,m);
 belt(b,w/2,end-mx,0);
 if(p?.shop?.transport==='cart'){
   b.fold(end-mx-.016,.881,0,.036,.163,.797,gold);
   for(const sign of [-1,1])b.box(end-mx-.016,.965,sign*.288,.034,.011,.133,dark)
 }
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
     b.tube(x,d/2,side*.618,d*.152,.024,ink,'z');
     b.tube(x,d/2,side*.588,d*.497,.043,alu,'z');
     for(let i=0;i<6;i++){
       const a=pi*i/3;
       b.tube(x+d*.213*Math.cos(a),d/2+d*.213*Math.sin(a),side*.612,.024,.016,rubber,'z')
     }
     for(const k of [-1,0,1])b.tube(x,d/2,side*.502+.057*k,d+.006,.039,0x182229,'z')
   }
   b.fold(-.262,.397,side*.531,.48,.056,.147,0x25333c);
   for(let j=0;j<6;j++)b.box(-.425+j*.066,.429,side*.563,.029,.007,.079,steel);
   b.box(-.254,.61,side*.517,.437,.016,.02,0x354351);
   for(let j=0;j<5;j++)b.box(-.944,.547+j*.031,side*.535,.168,.012,.01,0x2a333c);
   b.soft(-1.21,.907,side*.398,.048,.147,.152,rubber);
   b.glow(-1.235,.907,side*.398,.028,.072,.12,0xff5644);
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
   b.soft(-.459,1.286,0,.104,.599,.499,rubber,0,0,.081);
   b.soft(-.186,1.018,0,.484,.112,.517,rubber);
   for(const a of [-1,1])b.tube(.213,1.116,.311*a,.028,.356,steel);
   b.tube(.213,1.303,.311,.051,.073,rubber);
   b.tube(.213,1.303,-.311,.051,.073,rubber);
   b.box(.349,1.137,0,.079,.575,.097,nav,0,0,.178);
   // An open wheel at the driver's grip height, visible with the cab empty.
   const rim=t=>[.304+.138*Math.cos(t),1.405+.056*Math.cos(t),.016+.153*Math.sin(t)];
   for(let i=0;i<28;i++)b.beam(rim(i*pi/14),rim((i+1)*pi/14),.023,.023,rubber);
   for(const a of [pi/2,pi,-pi/2])b.beam([.304,1.405,.016],rim(a),.022,.027,steel);
   b.soft(.304,1.406,.016,.086,.041,.087,rubber,0,0,.39);
   b.tube(.393,1.473,-.099,.039,.046,rubber);
 }
 return b.done()
}
