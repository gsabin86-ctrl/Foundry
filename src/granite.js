import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

const enamel=0x938b7c,edge=0xb6ae9d,steel=0x82898d,bright=0xc9d2d5,dark=0x394044,
 black=0x15181e,iron=0x272b30,sole=0x25292d;
const pi=Math.PI;
let stone,foot,display;
function mesh(b,geo,mat,x,y,z,name){
 const o=new T.Mesh(geo,mat);
 o.name=name;o.castShadow=o.receiveShadow=true;
 o.position.set(b.dx+x,y,b.dz+z);b.root.add(o);
 return o
}

// One seamless texture at a fixed physical grain size. Larger patches of
// feldspar, translucent quartz and small dark flecks survive at different
// mip levels as the camera moves from the aisle to the surface plate.
function pinkGranite(){
 const n=512,rgba=new Uint8ClampedArray(n*n*4);
 let seed=5309;
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
 function field(size){
   const values=Float32Array.from({length:size*size},random);
   return (x,y)=>{
     const u=x*size/n,v=y*size/n,i=u|0,j=v|0,t=u-i,a=v-j;
     const next=(i+1)%size,y0=j*size,y1=(j+1)%size*size;
     return (values[y0+i]*(1-t)+values[y0+next]*t)*(1-a)+(values[y1+i]*(1-t)+values[y1+next]*t)*a
   }
 }
 const patch=field(13),crystal=field(72),grit=field(154),dust=field(235);
 for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++){
   const p=patch(x,y)-.5,q=crystal(x,y)-.5,s=grit(x,y),fine=dust(x,y);
   const v=s*.52+fine*.32+random()*.16;
   const fleck=v<.285?-90:v<.366?-37:v>.675?37:0;
   const tone=32*p+52*q+24*(v-.5)+fleck+49*(random()-.5);
   rgba[i++]=188+tone+16*q;
   rgba[i++]=149+tone-9*p;
   rgba[i++]=119+tone-18*q-10*p;
   rgba[i++]=255
 }
 const map=new T.DataTexture(new Uint8Array(rgba.buffer),n,n);
 map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;
 map.generateMipmaps=true;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
 map.anisotropy=4;map.needsUpdate=true;
 return new T.MeshStandardMaterial({map,metalness:.035,roughness:.46})
}
function plate(b,w,d,y,h){
 const geo=new RoundedBoxGeometry(w,h,d,2,.003);
 // Each face has unit UVs. Scale also the narrow sides so the inclusions
 // on the sawn edges have the same size as those on the lapped face.
 const uv=geo.attributes.uv;
 for(let i=0;i<uv.count;i++){
   const face=Math.floor(i*6/uv.count);
   uv.setXY(i,uv.getX(i)*(face<2?d:w)/.356,uv.getY(i)*(face===2||face===3?d:h)/.356)
 }
 mesh(b,geo,stone??=pinkGranite(),0,y-h/2,0,'Granite surface plate')
}

// Swivelling rubber wheel and fork alongside a threaded leveling foot.
// A parked cart bears on its feet, with the wheels just off the floor.
function corner(b,x,z,floor,s,t){
 const y=floor+.049,contact=x-s*.079;
 b.fold(x,floor+.128,z,.08,.009,.083,edge);
 for(const u of [-1,1])for(const v of [-1,1])b.tube(x+u*.031,floor+.135,z+v*.032,.01,.005,steel);
 b.tube(x,floor+.118,z,.068,.013,dark);
 b.tube(x,floor+.109,z,.057,.006,bright);
 const a=(t>0?pi:0)+(s===t?.39:-.76),c=Math.cos(a),r=Math.sin(a);
 const wx=x+r*.024,wz=z+c*.024;
 const wheel=(d,length,paint)=>b.part('cyl',wx,y,wz,d,length,d,paint,0,a,pi/2);
 wheel(.092,.034,black);wheel(.062,.037,dark);wheel(.045,.042,steel);wheel(.016,.06,bright);
 for(const k of [-1,1])b.beam([wx+k*c*.023,y,wz-k*r*.023],
   [x+k*c*.023,floor+.108,z-k*r*.023],.007,.026,steel);
 b.fold(wx+.033*r,y+.041,wz+.033*c,.047,.007,.037,dark,.22,a);
 b.box((x+contact)/2,floor+.142,z,.136,.019,.055,enamel);
 b.tube(contact,floor+.008,z,.059,.016,sole);
 b.tube(contact,floor+.019,z,.05,.009,steel);
 b.tube(contact,floor+.102,z,.015,.158,bright);
 for(const j of [.03,.123,.158])b.tube(contact,floor+j,z,.027,.011,dark)
}

// A welded stand with open sides, corner gussets and three pads supporting
// the slab. The QC bench leaves its central transfer path unobstructed.
export function surfaceCart(b,w,d,y,h,floor=0){
 const x=w/2-.057,z=d/2-.056,rail=y-h-.021,base=floor+.132;
 plate(b,w-.034,d-.034,y,h);
 const triangle=new T.Shape();
 triangle.moveTo(0,-.189);triangle.lineTo(.167,0);triangle.lineTo(0,0);triangle.closePath();
 const geometry=new T.ExtrudeGeometry(triangle,{depth:.009,bevelEnabled:false});
 geometry.translate(0,0,-.0045);
 const gusset=new T.InstancedMesh(geometry,new T.MeshStandardMaterial({color:enamel,roughness:.57}),8);
 gusset.position.set(b.dx,0,b.dz);gusset.name='Corner gussets';
 gusset.userData.own=true;gusset.castShadow=gusset.receiveShadow=true;b.root.add(gusset);
 let index=0;
 const transform=new T.Matrix4();
 for(const [u,v] of [[-1,1],[1,1],[0,-1]]){
   b.tube(u*(x-.11),rail+.003,v*z,.073,.021,sole);
   b.tube(u*(x-.11),rail+.017,v*z,.061,.008,steel)
 }
 for(const s of [-1,1]){
   b.fold(0,rail-.029,s*z,2*x+.056,.058,.056,enamel);
   b.fold(s*x,rail-.029,0,.056,.058,2*z-.056,enamel);
   for(const t of [-1,1]){
     const a=x*s,c=z*t;
     b.fold(a,(base+rail-.058)/2,c,.056,rail-.058-base,.056,enamel);
     b.box(a,base+.027,c,.059,.018,.059,edge);
     corner(b,a,c,floor,s,t);
     // Return lips guard the lower corners without touching the granite.
     b.fold((w/2-.055)*s,rail-.01,(d/2-.008)*t,.096,.094,.005,edge);
     b.fold((w/2-.008)*s,rail-.01,(d/2-.055)*t,.005,.094,.096,edge);
     for(const i of [0,1]){
       const p=i?s*(w/2-.018):a,q=i?c:t*(d/2-.018);
       b.tube(p,rail-.034,q,.012,.032,steel,i?'x':'z');
       gusset.setMatrixAt(index++,transform.makeRotationY(i?t*pi/2:s<0?0:pi).setPosition(a,rail-.058,c))
     }
   }
 }
}

function gaugeFoot(){
 const s=new T.Shape();
 s.moveTo(-.051,-.034);s.lineTo(-.051,.032);s.lineTo(-.034,.049);
 s.lineTo(.091,.071);s.quadraticCurveTo(.112,.073,.121,.05);
 s.bezierCurveTo(.135,.021,.135,-.028,.125,-.051);
 s.quadraticCurveTo(.123,-.056,.115,-.056);s.lineTo(.036,-.047);
 s.lineTo(.005,-.059);s.lineTo(-.046,-.04);s.closePath();
 const g=new T.ExtrudeGeometry(s,{depth:.027,bevelThickness:.003,bevelSize:.002,bevelSegments:2,curveSegments:6});
 g.rotateX(-pi/2);g.translate(0,.003,0);return g
}
function lcd(){
 const c=document.createElement('canvas');c.width=384;c.height=192;
 const g=c.getContext('2d');
 g.fillStyle='#a4b3a5';g.fillRect(0,0,384,192);
 g.fillStyle='#132425';g.font='bold 29px Arial';g.fillText('ABS',20,38);g.fillText('mm',311,38);
 // Seven-segment display of the one-inch reference block.
 const bars=[[7,0,38,8],[44,7,8,43],[43,58,8,43],[6,100,38,8],[0,58,8,43],[1,7,8,43],[6,50,38,8]];
 for(const [i,digit] of [0x5b,0x6d,0x66,0x3f,0x3f].entries()){
   for(const [k,[x,y,w,h]] of bars.entries())if(digit&(1<<k))g.fillRect(25+65*i+(i>1?17:0)+x,58+y,w,h)
 }
 g.fillRect(148,157,10,10);
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 return new T.MeshBasicMaterial({map,toneMapped:false})
}

// The carbide point lands on a 25.4 mm reference block. All dimensions
// below are relative to the plate, including the slide and its readout.
const footPaint=new T.MeshStandardMaterial({color:black,roughness:.51,metalness:.16});
const screen=new T.PlaneGeometry(.064,.032);
export function heightGauge(b,x,y,z){
 const base=mesh(b,foot??=gaugeFoot(),footPaint,x,y,z,'Height gauge foot');
 base.userData.sharedGeometry=true;
 b.soft(x,y+.035,z,.057,.016,.052,iron);
 b.fold(x,y+.283,z,.048,.499,.029,iron);
 b.fold(x,y+.282,z-.014,.039,.492,.012,black);
 for(const s of [-1,1]){
   b.box(x+s*.015,y+.281,z+.015,.015,.49,.003,steel);
   b.box(x+s*.024,y+.28,z,.002,.49,.022,bright)
 }
 b.box(x,y+.286,z+.015,.014,.495,.004,black);
 b.soft(x,y+.536,z,.057,.02,.038,black);
 // Sliding read head, rear clamp, lock screw and fine adjustment wheel.
 b.soft(x,y+.132,z,.076,.13,.071,black);
 b.soft(x,y+.133,z+.029,.086,.119,.041,iron);
 b.soft(x,y+.134,z+.044,.079,.11,.015,black);
 b.fold(x,y+.16,z+.051,.069,.037,.006,dark);
 const face=mesh(b,screen,display??=lcd(),x,y+.16,z+.0542,'Height gauge LCD');
 face.userData.sharedGeometry=true;
 for(const [u,v,r] of [[.041,.196,.014],[.047,.143,.023],[.041,.093,.017]]){
   b.tube(x+u-.012,y+v,z,.01,.032,bright,'x');
   b.tube(x+u,y+v,z,r,.014,iron,'x');
   for(let i=0;i<12;i++){
     const a=i*pi/6;
     b.box(x+u,y+v+.5*r*Math.sin(a),z+.5*r*Math.cos(a),.011,.002,.002,dark,-a)
   }
 }
 for(const s of [-1,1])for(let i=0;i<3;i++){
   b.soft(x+s*.021,y+.121-i*.015,z+.052,.019,.009,.005,i===2&&s===1?0x92392c:dark);
   b.box(x+s*.021,y+.121-i*.015,z+.055,.009,.001,.0005,bright)
 }
 // Clamped scriber, a ground bevel and the projecting contact point.
 b.fold(x-.045,y+.13,z+.01,.021,.03,.027,steel);
 b.box(x-.059,y+.09,z+.01,.012,.105,.019,bright);
 b.fold(x-.093,y+.039,z+.01,.085,.015,.015,steel);
 b.fold(x-.087,y+.041,z+.01,.016,.021,.022,bright);
 b.tube(x-.087,y+.054,z+.01,.012,.009,black);
 b.beam([x-.133,y+.039,z+.01],[x-.15,y+.029,z+.01],.007,.009,bright);
 b.box(x-.151,y+.0269,z+.01,.009,.003,.009,dark);
 b.fold(x-.16,y+.0127,z+.01,.041,.0254,.031,steel);
 b.box(x-.16,y+.013,z+.026,.023,.008,.001,iron)
}
