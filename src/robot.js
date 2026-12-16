import * as T from 'three';
import {pickBox} from './picking.js';
import {Parts} from './models.js';
import {fixture as f,pose} from './robot-path.mjs';

const pi=Math.PI,tau=2*pi;
const yellow=0xffbf05,rim=0xffce24,ochre=0xd68b05,black=0x161d23,rubber=0x29303a,
 cast=0x39424c,alloy=0x8697a3,bright=0xc1cdd5,blue=0x1778a7;

// Foundry-specific castings. Profiles are in the joint plane so the
// radiused ribs, shoulders and draft lines follow their respective axes.
function casting(b,outline,z,depth,color=yellow,rad=.014){
 const path=new T.Shape(),n=outline.length;
 outline.forEach(([x,y],i)=>{
   const p=new T.Vector2(x,y);
   const toward=([u,v])=>{
     const q=new T.Vector2(u,v);
     return p.clone().lerp(q,Math.min(.46,rad*2.4/p.distanceTo(q)))
   };
   const a=toward(outline[(i+n-1)%n]),c=toward(outline[(i+1)%n]);
   if(i)path.lineTo(a.x,a.y);else path.moveTo(a.x,a.y);
   path.quadraticCurveTo(x,y,c.x,c.y)
 });
 const g=new T.ExtrudeGeometry(path,{curveSegments:4,depth:depth-2*rad,bevelSize:rad,bevelThickness:rad,bevelSegments:4});
 const m=new T.MeshPhysicalMaterial({color,roughness:.345,metalness:.17,clearcoat:.28,clearcoatRoughness:.23});
 const mesh=new T.Mesh(g,m);mesh.position.z=z-depth/2+rad;mesh.userData.own=true;
 mesh.receiveShadow=true;b.root.add(mesh)
}
function plate(b,x,y,z){
 const paper=document.createElement('canvas');paper.width=512;paper.height=240;
 const c=paper.getContext('2d');
 c.fillStyle='#172128';c.fillRect(0,0,512,240);
 c.fillStyle='#d9e0e4';c.fillRect(10,10,492,220);
 c.fillStyle='#ffbd00';c.fillRect(16,16,480,60);
 c.fillStyle='#151a20';c.font='bold 42px sans-serif';c.fillText('!   PINCH POINT',37,61);
 c.font='bold 27px sans-serif';c.fillText('AUTO MOTION    /    KEEP CLEAR',33,118);
 c.fillRect(26,137,460,4);c.font='bold 48px sans-serif';c.fillText('R6',32,201);
 for(let i=0;i<68;i++)c.fillRect(135+5*i,159,1+(i*7%4),48);
 const map=new T.CanvasTexture(paper);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
 const mesh=new T.Mesh(new T.PlaneGeometry(.148,.069),new T.MeshStandardMaterial({map,roughness:.48}));
 mesh.position.set(x,y,z);mesh.rotation.y=z<0?pi:0;mesh.rotation.z=-pi/2;
 mesh.userData.own=true;b.root.add(mesh)
}
function ring(b,x,y,z,r,n=8,d=.016){
 const s=Math.sign(z);
 for(let i=0;i<n;i++){
  const a=tau*(i+.5)/n,u=x+r*Math.cos(a),v=y+r*Math.sin(a);
  b.tube(u,v,z,d,.009,alloy,'z');b.tube(u,v,z+s*.005,d*.48,.002,black,'z')
 }
}
function drive(b,x,y,z,d,sign){
 const s=sign;
 b.tube(x,y,z,d,.054,yellow,'z');
 b.tube(x,y,z+s*.03,d*.92,.01,ochre,'z');
 b.tube(x,y,z+s*.038,d*.88,.016,rim,'z');
 b.tube(x,y,z+s*.049,d*.63,.012,yellow,'z');
 ring(b,x,y,z+s*.047,d*.374,10,d*.061);
 b.tube(x,y,z+s*.056,d*.405,.003,ochre,'z');
 b.tube(x,y,z+s*.058,d*.386,.005,yellow,'z');
 b.tube(x+d*.084,y+d*.23,z+s*.056,d*.063,.006,alloy,'z');
 b.tube(x+d*.084,y+d*.23,z+s*.06,d*.035,.004,black,'z')
}
function base(){
 const b=new Parts(),low=f.base;
 for(const [y,d,h,c] of [[.016,.594,.032,black],[.041,.558,.029,alloy],[.071,.454,.058,cast],
    [.105,.449,.052,yellow],[.151,.399,.056,yellow],[.183,.395,.016,ochre],[.197,.388,.014,black]])
   b.tube(0,low+y,0,d,h,c);
 for(let i=0;i<12;i++){
  const a=tau*i/12,x=.251*Math.cos(a),z=.251*Math.sin(a);
  b.tube(x,low+.057,z,.038,.006,cast);b.tube(x,low+.066,z,.029,.014,bright);b.tube(x,low+.074,z,.014,.003,black)
 }
 b.soft(-.198,.946,0,.122,.108,.211,black);
 for(const z of [-.061,0,.061]){
   b.tube(-.26,.945,z,.053,.03,alloy,'x');b.tube(-.278,.945,z,.042,.031,black,'x')
 }
 return b.done()
}
function waist(){
 const b=new Parts();
 b.tube(0,-.207,0,.396,.051,yellow);
 b.tube(0,-.181,0,.38,.023,ochre);
 b.tube(0,-.154,0,.377,.052,yellow);
 casting(b,[[-.175,-.144],[-.149,-.042],[-.038,.049],[.103,.126],[.211,.106],[.273,.016],[.21,-.128],[.159,-.16]],-.051,.21);
 b.tube(f.offset,0,-.063,.295,.205,yellow,'z');
 b.tube(f.offset,0,.053,.251,.029,cast,'z');
 drive(b,f.offset,0,-.172,.295,-1);
 b.soft(-.136,-.052,-.119,.113,.163,.16,cast);
 b.soft(-.145,-.048,-.201,.08,.096,.012,black);
 for(let i=0;i<5;i++)b.box(-.145,-.077+.014*i,-.21,.06,.005,.01,alloy);
 b.soft(-.105,-.048,.101,.156,.149,.107,yellow);
 b.tube(-.108,.034,.105,.073,.046,black);
 return b.done()
}
function shoulder(){
 const b=new Parts(),x=f.arm;
 // The inboard edge bows out to leave a pocket for the folded forearm.
 casting(b,[[-.022,.123],[.181,.165],[.35,.164],[.604,.128],[.84,.124],[.921,.093],
  [.931,-.092],[.796,-.097],[.61,-.059],[.32,-.034],[.199,-.056],[.075,-.131],[-.023,-.132]],.138,.152);
 b.tube(0,0,.14,.309,.164,yellow,'z');
 b.tube(x,0,.14,.282,.167,yellow,'z');
 drive(b,0,0,.222,.298,1);drive(b,x,0,.226,.267,1);
 b.tube(x,0,.053,.228,.022,cast,'z');
 for(const s of [-1,1]){
  casting(b,[[.163,.114],[.343,.132],[.607,.097],[.76,.09],[.79,.067],[.754,-.047],
   [.352,.005],[.219,-.013],[.166,.016]],.138+s*.074,.014,ochre,.006);
  casting(b,[[.182,.108],[.345,.122],[.747,.077],[.764,.059],[.749,-.035],
   [.361,.014],[.222,-.002],[.184,.025]],.138+s*.08,.013,yellow,.005);
  for(const x of [.208,.725])b.tube(x,.054,.138+s*.09,.022,.009,alloy,'z')
 }
 for(const s of [-1,1])plate(b,.46,.065,.138+s*.088);
 b.soft(.278,.107,.138,.121,.112,.169,rim);
 b.soft(.598,.105,.139,.066,.06,.169,rim);
 return b.done()
}
function elbow(){
 const b=new Parts();
 casting(b,[[-.236,.055],[-.159,.116],[.066,.123],[.185,.084],[.302,.073],
    [.302,-.073],[.124,-.089],[.036,-.118],[-.203,-.099],[-.236,-.049]],-.047,.182);
 b.tube(0,0,-.052,.277,.19,yellow,'z');
 drive(b,0,0,-.155,.269,-1);
 b.tube(-.212,-.009,-.041,.158,.14,cast,'x');
 b.tube(-.266,-.009,-.041,.166,.027,black,'x');
 b.soft(-.289,-.008,-.041,.045,.126,.123,rubber);
 b.soft(-.19,.089,-.044,.138,.058,.154,black);
 for(const z of [-.085,-.041,.003])b.tube(-.19,.122,z,.033,.021,alloy);
 for(const [x,d,l,c] of [[.223,.219,.144,yellow],[.302,.208,.031,ochre],[.321,.205,.013,cast],
   [.334,.207,.012,alloy],[.343,.205,.007,black]])b.tube(x,0,0,d,l,c,'x');
 b.soft(.169,.11,0,.101,.042,.119,yellow);
 b.soft(.17,.137,0,.078,.021,.119,cast);
 for(const s of [-1,1])b.tube(.169,.149,.041*s,.026,.017,alloy);
 b.soft(.202,.002,-.14,.12,.062,.005,cast);
 b.sign('J4   /   SERVO',.202,.01,-.144,.113,.033,'#ecf1f3','#2a343d',pi);
 for(let i=0;i<9;i++)b.box(.158+i*.011,-.014,-.144,.005,.011,.004,bright);
 return b.done()
}
function wrist(){
 const b=new Parts(),x=f.fore;
 for(const [u,d,l,c] of [[.367,.199,.045,yellow],[.499,.173,.233,yellow],[.606,.178,.013,ochre],[.661,.16,.108,yellow],
   [.732,.154,.047,rim],[.762,.15,.014,black],[.79,.154,.041,yellow]])b.tube(u,0,0,d,l,c,'x');
 b.soft(.499,0,0,.241,.118,.153,yellow);
 for(const s of [-1,1]){
  casting(b,[[.772,.054],[.904,.073],[.946,.069],[.98,.042],[.98,-.042],[.923,-.069],[.772,-.054]],
    s*.063,.041,yellow,.009);
  drive(b,x,0,s*.081,.142,s)
 }
 return b.done()
}
function endTool(){
 const b=new Parts();
 b.tube(0,0,0,.137,.095,cast,'z');
 for(const [y,d,h,c] of [[.069,.118,.067,yellow],[.104,.127,.015,black],[.117,.134,.016,bright],
     [.134,.121,.021,cast],[.148,.134,.009,alloy],[.16,.1,.017,black]])b.tube(0,-y,0,d,h,c);
 return b.done()
}
function clamp(){
 const b=new Parts();
 b.soft(0,-.193,0,.108,.059,.494,rubber);
 b.box(0,-.226,0,.098,.012,.485,alloy);
 b.box(0,-.233,0,.047,.013,.479,black);
 for(const s of [-1,1]){
  b.soft(0,-.195,.248*s,.116,.069,.016,alloy);
  for(const z of [-.213,.213]){
    b.tube(s*.053,-.192,z,.018,.012,bright,'x');
    b.tube(s*.06,-.192,z,.009,.005,black,'x')
  }
  b.tube(s*.048,-.174,.059,.024,.031,alloy,'x');
  b.tube(s*.065,-.164,.059,.017,.039,blue)
 }
 b.glow(0,-.194,.257,.042,.009,.004,0x3bd4d0);
 return b.done()
}
function jaw(side){
 const b=new Parts();
 b.box(0,-.242,0,.084,.016,.042,cast);
 b.box(0,-.288,side*.008,.078,.098,.009,bright);
 b.box(0,-.321,side*.002,.074,.032,.004,rubber);
 b.box(0,-.289,side*.015,.052,.071,.006,cast);
 for(const s of [-1,1])b.tube(s*.023,-.265,side*.013,.012,.004,cast,'z');
 return b.done()
}

// Keep control points bolted to the casting that carries each strain relief.
// Only vertex data changes as joints move. The same indexed tube is reused.
function loom(rotor,path,radius,color){
 const nodes=path.map(([parent,x,y,z])=>({parent,point:new T.Vector3(x,y,z)}));
 const curve=new T.CatmullRomCurve3(nodes.map(n=>n.point.clone()));
 const slices=8,count=path.length*6;
 const section=Array.from({length:slices},(_,i)=>[Math.cos(tau*i/slices),Math.sin(tau*i/slices)]);
 const centers=Array.from({length:count+1},()=>new T.Vector3());
 const g=new T.BufferGeometry(),indices=[];
 for(let i=0;i<count;i++)for(let j=0;j<slices;j++){
   const a=i*slices+j,b=i*slices+(j+1)%slices;
   indices.push(a,b,a+slices,b,b+slices,a+slices)
 }
 const attribute=()=>new T.BufferAttribute(new Float32Array((count+1)*slices*3),3).setUsage(T.DynamicDrawUsage);
 const pos=attribute(),normal=attribute();
 g.setAttribute('position',pos);g.setAttribute('normal',normal);g.setIndex(indices);
 g.boundingSphere=new T.Sphere(new T.Vector3(0,.4,0),2.17);
 const sleeve=new T.Mesh(g,new T.MeshStandardMaterial({color,roughness:.38,metalness:.08}));
 sleeve.userData.own=true;sleeve.receiveShadow=true;rotor.add(sleeve);
 const dir=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3(),n=new T.Vector3();
 return ()=>{
   nodes.forEach(({parent,point},k)=>{
      const local=curve.points[k].copy(point);
      for(let node=parent;node!==rotor;node=node.parent)local.applyMatrix4(node.matrix)
   });
   for(let i=0;i<=count;i++)curve.getPoint(i/count,centers[i]);
   u.set(0,0,1);
   for(let i=0;i<=count;i++){
     dir.subVectors(centers[Math.min(count,i+1)],centers[Math.max(0,i-1)]).normalize();
     v.crossVectors(dir,u).normalize();u.crossVectors(v,dir).normalize();
     const p=centers[i];
     for(let j=0;j<slices;j++){
       const k=i*slices+j;
       n.copy(u).multiplyScalar(section[j][0]).addScaledVector(v,section[j][1]);
       normal.setXYZ(k,n.x,n.y,n.z);
       pos.setXYZ(k,p.x+n.x*radius,p.y+n.y*radius,p.z+n.z*radius)
     }
   }
   pos.needsUpdate=normal.needsUpdate=true
 }
}
function dress(waist,arm,elbow,fore,grip){
 const clips=new Parts();
 for(const x of [.298,.601]){
    clips.soft(x,.182,.102,.041,.101,.145,black);
    for(const side of [-1,1])clips.tube(x,.236,.106+.046*side,.012,.012,bright)
 }
 arm.add(clips.done());
 const ties=new Parts();
 for(const x of [.483,.714])ties.tube(x,0,0,x>.5?.17:.186,.023,rubber,'x');
 fore.add(ties.done());
 return [
  ...[0,1].map(i=>loom(waist,[
    [waist,-.108,.034,.105-i*.037],[waist,-.148,.163,.105-i*.037],
    [arm,.152,.243,.128-i*.053],[arm,.298,.201,.128-i*.053],[arm,.601,.201,.128-i*.053],
    [arm,.784,.213,.128-i*.053],[elbow,-.197,.285,.061-i*.063],[elbow,-.21,.201,.003-i*.044],
    [elbow,-.19,.126,.003-i*.044]
  ],i?.016:.026,i?rubber:black)),
  ...[-1,1].map(s=>loom(waist,[
    [elbow,.167,.106,.041*s],[elbow,.217,.162,.078*s],[fore,.384,.114,.066*s],
    [fore,.483,.082,.065*s],[fore,.714,.07,.064*s],[fore,.831,.074,.132*s],
    [fore,.973,.016,.163*s],[grip,.103*s,-.104,.065],[grip,.065*s,-.145,.059]
  ],.0085,s<0?black:blue))
 ]
}

// The fixed and moving ends of the cable carrier share one constant length.
// Its return bend advances half as far as the carriage, including on rewind.
function carrier(root,left,right){
 const b=new Parts(),r=.082,anchor=(left+right)/2,length=(right-left)/2-.261;
 const chainLength=length+pi*r,n=Math.ceil(chainLength/.062),step=chainLength/n;
 for(let i=0;i<n;i++){
   b.box(0,0,0,step*.971,.053,.096,rubber);
   b.tube(0,0,.048,.021,.011,i%6?alloy:yellow,'z')
 }
 const links=b.done();root.add(links);links.position.z=f.railZ+.374;
 const segments=links.children.map(mesh=>{
   const shape=new T.Matrix4();mesh.getMatrixAt(0,shape);
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
   mesh.boundingSphere=new T.Sphere(new T.Vector3(anchor,.2,0),right-left);
   return {mesh,shape}
 });
 const transform=new T.Matrix4(),matrix=new T.Matrix4();
 return rail=>{
   const bend=(anchor+rail+length)*.5,flat=bend-anchor;
   for(let i=0;i<n;i++){
     const s=(i+.5)*step-flat;
     const a=Math.max(0,Math.min(pi,s/r));
     const x=s<0?bend+s:s>pi*r?bend+pi*r-s:bend+r*Math.sin(a);
     transform.makeRotationZ(a).setPosition(x,.194-r*Math.cos(a),0);
     for(const {mesh,shape} of segments)mesh.setMatrixAt(i,matrix.multiplyMatrices(transform,shape))
   }
   for(const {mesh} of segments)mesh.instanceMatrix.needsUpdate=true
 }
}
function track(right){
 const left=f.railLeft,len=right-left,mid=(right+left)/2,b=new Parts().at(0,f.railZ);
 b.shadow(mid,0,len+1.4,1.53);
 b.fold(mid,.133,0,len,.145,.568,cast);
 b.box(mid,.072,.371,len,.024,.159,black);
 b.box(mid,.149,.451,len,.031,.023,alloy);
 b.box(mid,.166,.285,len,.061,.018,black);
 const mounts=Math.ceil(len/.606);
 for(let j=0;j<mounts;j++){
   const x=left+(j+.5)*len/mounts;
   b.fold(x,.04,0,.263,.06,.723,black);
   for(const s of [-1,1])for(const t of [-1,1]){
     b.tube(x+s*.092,.076,t*.322,.032,.025,alloy);
     b.tube(x+s*.092,.093,t*.322,.015,.009,black)
   }
 }
 for(const s of [-1,1]){
   b.box(mid,.218,s*.209,len,.035,.094,black);
   b.box(mid,.244,s*.209,len,.029,.058,alloy);
   b.box(mid,.257,s*.209,len,.006,.031,bright);
   for(let j=0;j<mounts*3;j++)b.tube(left+(j+.5)*len/(mounts*3),.261,s*.209,.015,.004,cast);
   const x=s<0?left+.044:right-.044;
   b.fold(x,.293,0,.088,.174,.601,yellow);
   b.box(x,.383,0,.088,.017,.602,black);
   for(const z of [-.102,.102]){
     b.tube(x-s*.054,.313,z,.058,.036,rubber,'x');b.tube(x,.392,z,.023,.015,alloy)
   }
 }
 b.box(mid,.218,-.016,len,.029,.103,black);
 for(let j=0;j<mounts*12;j++)b.box(left+(j+.5)*len/(mounts*12),.235,-.016,.036,.014,.089,alloy);
 return b.done()
}
function carriage(){
 const b=new Parts();
 b.fold(0,.343,0,.647,.091,.626,cast);
 b.box(0,.396,0,.634,.017,.616,alloy);
 b.fold(0,.569,0,.488,.329,.489,rubber);
 b.fold(0,.747,0,.56,.049,.56,cast);
 b.tube(0,.799,0,.633,.048,alloy);
 b.tube(0,.771,0,.641,.014,black);
 b.soft(0,.308,.357,.149,.082,.126,black);
 for(const s of [-1,1]){
   b.box(0,.344,s*.314,.592,.036,.007,yellow);
   b.fold(s*.245,.561,0,.019,.237,.385,cast);
   b.soft(s*.263,.543,0,.028,.114,.243,black);
   for(const t of [-1,1]){
     b.fold(s*.208,.277,t*.209,.163,.059,.12,rubber);
     b.box(s*.208,.287,t*.267,.145,.036,.013,alloy);
     b.tube(s*.274,.408,t*.258,.023,.015,bright);
     b.tube(s*.274,.417,t*.258,.012,.003,black)
   }
 }
 b.box(0,.564,.246,.365,.221,.019,cast);
 b.sign('R6   /   LINEAR AXIS',0,.621,.258,.325,.073,'white','#23303c');
 for(let i=0;i<4;i++)b.box(0,.487+i*.021,.258,.266,.009,.014,black);
 return b.done()
}

// The rail tender and the compact packing arm use the same castings and
// joint frames. The mounting structure, tooling and paths are independent.
export function articulatedArm(tool,id,label){
 const platform=base(),rotor=waist(),arm=shoulder();
 const link=elbow(),roll=wrist(),hand=endTool();
 rotor.position.y=f.shoulder;
 rotor.add(arm);arm.position.x=f.offset;
 arm.add(link);link.position.x=f.arm;
 link.add(roll);roll.add(hand);hand.position.x=f.fore;hand.add(tool);
 if(id!=null){
   pickBox(platform,id,label,0,(f.shoulder+f.base)/2,0,.54,f.shoulder-f.base,.54);
   pickBox(arm,id,label,f.arm/2,0,0,f.arm+.27,.32,.39);
   pickBox(roll,id,label,f.fore/2,0,0,f.fore+.22,.245,.255);
   pickBox(hand,id,label,0,0,0,.23,.24,.23)
 }
 const hoses=dress(rotor,arm,link,roll,tool);
 function setJoints(a){
   rotor.rotation.y=a.yaw;arm.rotation.z=a.lift;link.rotation.z=-a.bend;
   // Wrist pitch is measured from the forearm. The tool is modelled down.
   roll.rotation.x=a.roll;hand.rotation.z=a.pitch+pi/2;tool.rotation.y=a.twist;
   for(const joint of [arm,link,roll,hand,tool])joint.updateMatrix();
   for(const flex of hoses)flex()
 }
 return {platform,rotor,setJoints}
}
export function buildTender(width,id){
 const right=width/2+.65;
 const root=track(right),cart=carriage(),tool=clamp();
 const {platform,rotor,setJoints}=articulatedArm(tool,id,'Machine tending robot');
 root.name='Rail mounted machine tending robot';
 const chain=carrier(root,f.railLeft,right);
 root.add(cart);cart.add(platform,rotor);
 const fingers=[jaw(-1),jaw(1)];tool.add(...fingers);
 root.traverse(o=>{o.castShadow=false});
 let previous;
 function update(sample){
   const a=pose(sample);
   if(previous?.rail!==a.rail){cart.position.set(a.rail,0,f.railZ);chain(a.rail)}
   fingers[0].position.z=-a.gap;fingers[1].position.z=a.gap;
   if(previous?.lift!==a.lift||previous.bend!==a.bend||previous.twist!==a.twist)setJoints(a);
   previous=a;
   return a.axes
 }
 return {root,front:[],update}
}
