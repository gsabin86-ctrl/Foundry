import * as T from 'three';
import {Parts} from './models.js';
import {fixture as f,pocket,pose} from './robot-path.mjs';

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
 b.soft(0,-.193,0,.108,.059,.308,rubber);
 b.box(0,-.226,0,.098,.012,.305,alloy);
 b.box(0,-.233,0,.047,.013,.305,black);
 for(const s of [-1,1]){
  b.soft(0,-.195,.155*s,.116,.069,.016,alloy);
  for(const z of [-.119,.119]){
    b.tube(s*.053,-.192,z,.018,.012,bright,'x');
    b.tube(s*.06,-.192,z,.009,.005,black,'x')
  }
  b.tube(s*.048,-.174,.059,.024,.031,alloy,'x');
  b.tube(s*.065,-.164,.059,.017,.039,blue)
 }
 b.glow(0,-.194,.164,.042,.009,.004,0x3bd4d0);
 return b.done()
}
function jaw(side){
 const b=new Parts();
 b.box(0,-.242,0,.084,.016,.042,cast);
 b.box(0,-.288,side*.008,.078,.098,.009,bright);
 b.box(0,-.321,side*.002,.074,.032,.004,rubber);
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

function transfer(port,drop,metal){
 const b=new Parts(),slides=new Parts(),door=new Parts();
 const y=f.tableY-f.height/2;
 for(const s of [-1,1]){
   const z=.436*s;
   b.soft(port-.054,1.716,z,.117,1.417,.081,cast);
   b.box(port-.113,1.716,z,.012,1.385,.044,alloy);
   for(let i=0;i<7;i++)b.tube(port-.119,1.089+.201*i,z,.022,.009,black,'x');
   b.box(port-.027,1.494,z*.9,.051,.944,.036,black);
   b.box(port-.057,.578,s*.292,.184,1.053,.112,cast);
   b.box(port-.057,.04,s*.292,.254,.063,.196,black);
   b.beam([port-.099,.875,s*.292],[port-.37,1.151,s*.176],.054,.061,cast);
   b.box(port-.113,y-.12,s*.176,.628,.086,.05,cast);
   b.tube(port-.113,y-.07,s*.176,.035,.612,bright,'x');
   b.tube(port-.433,y-.12,s*.176,.025,.016,alloy,'x');
   slides.soft(0,-.056,s*.176,.242,.052,.054,black);
   slides.box(0,-.013,s*.149,.261,.024,.033,alloy);
   for(const a of [-1,1])slides.tube(a*.129,.002,s*.149,.016,.005,black)
 }
 b.soft(port-.094,2.211,0,.041,.494,.844,rubber);
 for(let j=0;j<6;j++)b.box(port-.12,2.086+.042*j,0,.018,.025,.62,cast);
 b.soft(port-.068,1.945,0,.142,.136,.938,cast);
 b.sign('AUTO   /   LOAD',port-.141,1.945,0,.64,.104,'#eff5fb','#29333d',-pi/2);
 b.box(port-.052,1.099,0,.098,.151,.818,cast);
 b.box(port-.032,1.138,0,.114,.039,.831,rubber);
 door.box(0,0,0,.034,.576,.814,alloy);
 door.box(-.019,0,0,.009,.519,.746,cast);
 door.box(-.026,0,0,.01,.476,.709,0x193442);
 door.box(-.033,-.258,0,.018,.041,.807,yellow);
 slides.soft(0,-.029,0,.322,.04,.396,cast);
 slides.box(0,-.006,0,.273,.012,.253,bright);
 const part=blank(metal),sled=slides.done(),cover=door.done(),root=b.done();
 sled.add(part);part.position.y=f.height/2;part.rotation.y=pi/2;
 root.add(sled,cover);
 return {root,update(a,live){
   sled.position.set(drop+(port+.173-drop)*(1-a.shuttle),y,0);
   part.visible=live&&a.loaded;
   cover.position.set(port-.031,1.607+.555*a.door,0)
 }}
}
function blank(color){
 const b=new Parts();b.soft(0,0,0,f.width,f.height,f.depth,color);return b.done()
}

export function buildTender(x,z,port,metal,tray){
 const drop=port-.302;
 const root=base(),rotor=waist(),arm=shoulder(),link=elbow(),roll=wrist(),hand=endTool(),tool=clamp();
 root.name='Machine tending robot';
 root.position.set(x,0,z);
 root.add(rotor);rotor.position.y=f.shoulder;
 rotor.add(arm);arm.position.x=f.offset;
 arm.add(link);link.position.x=f.arm;
 link.add(roll);roll.add(hand);hand.position.x=f.fore;hand.add(tool);
 const fingers=[jaw(-1),jaw(1)],part=blank(metal);
 part.position.y=-f.tool;tool.add(...fingers,part);
 const hoses=dress(rotor,arm,link,roll,tool);
 const dock=transfer(port,drop,metal);root.add(dock.root);
 root.traverse(o=>{o.castShadow=false});
 const source=Array.from({length:12},(_,k)=>{const p=pocket(k);p.x-=x;return p});
 let previous=-1,lastSlot=-1;
 function update(phase,live,count=12,pocketCount=count){
   const k=Math.min(source.length,pocketCount||source.length)-1;
   const a=pose(phase,source[k],drop);
   if(phase!==previous||k!==lastSlot){
     rotor.rotation.y=a.yaw;arm.rotation.z=a.lift;link.rotation.z=-a.bend;
     // Wrist pitch is measured from the forearm. The tool is modelled down.
     roll.rotation.x=a.roll;hand.rotation.z=a.pitch+pi/2;tool.rotation.y=a.twist;
     fingers[0].position.z=-a.gap;fingers[1].position.z=a.gap;
     for(const joint of [arm,link,roll,hand,tool])joint.updateMatrix();
     for(const flex of hoses)flex();
     previous=phase;lastSlot=k
   }
   dock.update(a,live);part.visible=live&&a.held;
   if(tray){
     tray.pallet.visible=live;
     tray.blanks.forEach((o,i)=>{
       // If production advanced during the approach, reserve this pocket.
       const reserved=k>=count&&!a.removed;
       o.visible=live&&(i===k?!a.removed:i<count-Number(reserved))
     })
   }
   return {stage:a.stage,axes:a.axes,contact:part.visible}
 }
 return {root,front:[],update}
}
