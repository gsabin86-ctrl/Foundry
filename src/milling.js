import {groundMetal} from './finish.js';
import * as T from 'three';
import {Parts} from './models.js';
import {metals} from './ops.mjs';
import {millPose,trace,cutterRadius,channelDepth} from './mill-path.mjs';

const graphite=0x202c35,rail=0x65737e,steel=0x91a0aa,bright=0xccd3d5,ink=0x10181e;
const ivory=0xd6dcdd,blue=0x154285,orange=0xf08624,bronze=0xd6a654;
const tau=2*Math.PI,up=new T.Vector3(0,1,0);
function material(color,metalness=.71,roughness=.31){
 return new T.MeshStandardMaterial({color,roughness,metalness})
}
function mesh(group,geometry,mat){
 const o=new T.Mesh(geometry,mat);o.userData.own=true;o.castShadow=false;o.receiveShadow=true;group.add(o);return o
}
function socket(b,x,y,z,d=.024,axis='y'){
 const hole=d*.54;
 b.tube(x,y,z,d,.007,rail,axis);
 b.tube(x,y+(axis==='y'?.004:0),z+(axis==='z'?.004:0),hole,.002,ink,axis)
}
function mount(five){
 const b=new Parts();
 b.box(0,.624,0,1.37,.091,1.463,graphite);
 b.soft(0,1.53,-.755,.843,1.862,.272,rail);
 b.box(0,1.685,-.603,.678,1.606,.072,graphite);
 for(const s of [-1,1]){
   const x=s*.283;
   b.box(x,1.681,-.554,.061,1.525,.069,steel);
   b.box(x,1.681,-.516,.032,1.53,.008,bright);
   b.box(s*.306,.671,0,.109,.068,1.361,rail);
   b.box(s*.306,.712,0,.076,.016,1.35,bright);
   for(let i=0;i<12;i++)socket(b,s*.306,.719,-.59+.107*i,.014);
   b.box(.829*s,.647,0,.315,.13,1.435,rail,0,0,.37*s);
   for(let i=0;i<17;i++)b.box(.862*s,.68,-.624+.074*i,.19,.025,.023,graphite,0,0,.37*s);
   b.soft(.91*s,2.07,-.192,.135,.094,1.056,graphite,0,0,.54*s);
   b.glow(.89*s,2.02,-.192,.098,.017,.994,0xf0faff)
 }
 for(let j=0;j<34;j++)b.box(0,.974+j*.041,-.485,.434,.036,.074,j%2?rail:0x4d606b);
 // Cross saddle and ground table ways.
 const saddle=new Parts(),table=new Parts();
 saddle.soft(0,.773,0,1.286,.122,.52,rail);
 for(const k of [-1,1]){
   saddle.box(0,.843,k*.165,1.248,.029,.076,bright);
   saddle.box(.608*k,.84,0,.062,.102,.423,graphite);
   for(let i=0;i<3;i++){
     const v=.344+i*.098;
     saddle.box(0,.768-i*.014,k*v,.98,.039,.111,steel);
     saddle.box(0,.788-i*.014,k*(v+.046),.98,.008,.009,graphite)
   }
 }
 table.box(0,.891,0,1.064,.076,five?.781:.441,graphite);
 if(!five){
   // Five open T-slots milled into the table, anchored vise and hard jaws.
   table.box(0,.942,0,1.054,.05,.463,rail);
   for(let i=0;i<6;i++){
     const z=(i-2.5)*.077;
     table.box(0,.977,z,1.056,.034,.062,steel);
     table.box(0,.994,z-.03,1.056,.002,.002,bright);
     if(i<5)table.box(0,.969,z+.0385,1.053,.004,.018,ink)
   }
   table.soft(0,1.022,0,.506,.056,.414,0x29495b);
   for(const s of [-1,1]){
     table.box(.192*s,1.06,0,.079,.056,.417,rail);
     for(const t of [-1,1]){
       table.box(.263*s,1.006,.154*t,.094,.025,.043,0x40505e);
       table.tube(.285*s,1.033,.154*t,.043,.04,ink);
       socket(table,.285*s,1.053,.154*t,.03)
     }
   }
   table.tube(0,1.054,.198,.062,.166,steel,'z');
   table.tube(0,1.054,.274,.074,.027,graphite,'z');
   table.tube(0,1.054,.291,.062,.017,steel,'z');
   table.tube(0,1.054,.302,.041,.011,graphite,'z');
   table.tube(0,1.054,.311,.03,.024,bright,'z');
   for(let j=0;j<12;j++){
     const a=tau*j/12;
     table.tube(.029*Math.sin(a),1.054+.029*Math.cos(a),.301,.003,.003,ink,'z')
   }
 }else{
   for(const s of [-1,1]){
     table.soft(0,1.004,s*.339,.319,.39,.12,graphite);
     table.tube(0,1.112,s*.331,.265,.143,rail,'z');
     table.tube(0,1.112,s*.331,.21,.157,steel,'z');
     table.tube(0,1.112,s*.331,.168,.164,graphite,'z');
     for(let j=0;j<8;j++)socket(table,.099*Math.cos(tau*j/8),1.112+.099*Math.sin(tau*j/8),.411,.015,'z')
   }
 }
 return [b.done(),saddle.done(),table.done()]
}
function fixture(five){
 const b=new Parts();
 if(five){
   b.tube(0,-.028,0,.55,.064,graphite);b.tube(0,.008,0,.55,.024,steel);
   for(let i=0;i<24;i++)socket(b,.249*Math.cos(i*tau/24),.022,.249*Math.sin(i*tau/24),.016);
   b.soft(0,.05,0,.421,.058,.319,rail);
   for(const s of [-1,1])b.box(.193*s,.091,0,.029,.048,.276,graphite)
 }else{
   b.sign('PRECISION     /     160',0,.066,.214,.149,.024,'#d6e5ed','#182837');
   for(const s of [-1,1]){
     b.soft(0,.055,s*.167,.38,.104,.086,0x344e63);
     b.box(0,.108,s*.167,.378,.009,.086,rail);
     b.box(0,.115,s*.141,.378,.005,.006,bright);
     b.box(0,.065,s*.211,.164,.033,.004,graphite);
     for(const k of [-1,1]){
       b.tube(k*.136,.06,s*.213,.034,.01,graphite,'z');
       socket(b,k*.136,.06,.218,.024,'z')
     }
     b.box(0,.092,s*.132,.381,.049,.016,steel);
     for(const k of [-1,1])socket(b,k*.137,.114,s*.175,.031)
   }
 }
 return b.done()
}
// The outside shoulder and central island are permanent. The stock band
// between them is progressively removed as the tool sweeps the contour.
function billet(parent,color){
 const alloy=groundMetal(material(color,.74,.245)),count=360,depth=channelDepth*.001;
 const ring=(offset,path)=>{
   for(let j=0;j<=count;j++){
     const [x,y]=trace(j/count,offset);
     if(j===0)path.moveTo(x*.001,y*.001);else path.lineTo(x*.001,y*.001)
   }
   path.closePath();return path
 };
 const top=new T.Shape();
 top.moveTo(-.18,-.124);top.lineTo(.18,-.124);top.lineTo(.18,.124);top.lineTo(-.18,.124);top.closePath();
 top.holes.push(ring(cutterRadius,new T.Path()));
 const island=ring(-cutterRadius,new T.Shape());
 const base=mesh(parent,new T.BoxGeometry(.36,.08-depth,.248),alloy);
 base.position.y=-(.08+depth)/2;
 const cut=mesh(parent,new T.ExtrudeGeometry([top,island],{depth,bevelEnabled:false,curveSegments:12}),alloy);
 cut.rotation.x=-Math.PI/2;cut.position.y=-depth;
 const points=[];
 for(let j=0;j<count;j++){
   const v=(i,r)=>{const [x,y]=trace(i/count,r);return [x*.001,0,-y*.001]};
   const a=v(j,cutterRadius),b=v(j,-cutterRadius),c=v(j+1,cutterRadius),d=v(j+1,-cutterRadius);
   points.push(...a,...c,...b,...c,...d,...b);
 }
 function band(pts,mat){
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.computeVertexNormals();
   mat.side=T.DoubleSide;return mesh(parent,g,mat)
 }
 const stock=band(points,alloy);
 const finish=band(points,material(new T.Color(color).multiplyScalar(.31),.52,.22));finish.position.y=-depth+.00015;
 const tip=mesh(parent,new T.CylinderGeometry(.015,.015,depth,40,1,true),finish.material);
 tip.material.side=T.DoubleSide;
 return ({progress})=>{
   const next=Math.min(count,Math.floor(progress*count+.5));
   stock.geometry.setDrawRange(6*next,6*(count-next));finish.geometry.setDrawRange(0,6*next);
   const [x,y]=trace(progress);
   tip.visible=progress>0&&progress<.985;
   tip.position.set(x*.001,-depth/2,-y*.001);
 }
}
function spindle(){
 const b=new Parts(),tool=new T.Group();
 b.soft(0,.61,-.205,.538,.622,.623,rail);
 b.soft(0,.588,-.03,.438,.527,.449,ivory);
 b.box(0,.658,.196,.386,.303,.013,0x1f373f);
 b.box(0,.539,.204,.387,.015,.006,0x15bfac);
 b.sign('V  /  40',0,.66,.206,.289,.084,'#e4eef3','#1f373f');
 for(const s of [-1,1])for(let k=0;k<4;k++)socket(b,.193*s,.369+k*.142,.199,.016,'z');
 for(const [y,d,h,col] of [[.322,.348,.065,graphite],[.279,.285,.061,steel],[.241,.26,.019,bright],[.221,.207,.024,graphite],[.202,.137,.029,rail]])b.tube(0,y,0,d,h,col);
 for(let j=0;j<10;j++)b.tube(.119*Math.cos(j*tau/10),.231,.119*Math.sin(j*tau/10),.012,.013,ink);
 // A pair of segmented coolant hoses, fixed to the head.
 for(const s of [-1,1]){
   for(let j=0;j<=11;j++){
     const u=j/11;
     b.part('ball',s*(.148+.044*Math.sin(Math.PI*u)-.048*u*u),.31-.207*u,.06+.016*u,.039,.038,.039,j===11?orange:blue)
   }
   b.beam([s*.1,.105,.076],[s*.078,.084,.059],.028,.023,orange);
   b.part('ball',s*.078,.084,.059,.02,.018,.019,graphite)
 }
 const head=b.done();head.add(tool);
 const profile=[[0,.193],[.057,.193],[.057,.176],[.065,.176],[.065,.162],[.056,.158],[.056,.152],[.065,.148],[.065,.138],[.04,.122],[.031,.097],[.031,.069],[.026,.063],[0,.063]];
 const holder=mesh(tool,new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),48),material(0x9ba6af,.83,.211));
 holder.material.side=T.DoubleSide;
 const collet=new Parts();
 collet.tube(0,.087,0,.064,.018,graphite);collet.tube(0,.033,0,.021,.066,bronze);
 for(let j=0;j<6;j++){
   const t=tau*j/6;collet.box(.029*Math.sin(t),.08,.029*Math.cos(t),.004,.022,.006,ink,0,t)
 }
 tool.add(collet.done());
 for(let j=0;j<4;j++){
   const pts=[];
   for(let i=0;i<=17;i++){
     const t=tau*j/4+1.83*i/17;
     pts.push(new T.Vector3(.011*Math.sin(t),.004+.059*i/17,.011*Math.cos(t)))
   }
   mesh(tool,new T.TubeGeometry(new T.CatmullRomCurve3(pts),21,.004,6,false),material(0xe5be71,.78,.237))
 }
 return {head,tool}
}
function spray(root,color){
 const mist=new T.Group();root.add(mist);
 const water=new T.MeshPhysicalMaterial({color:0xb2e5f3,roughness:.13,metalness:.26,transparent:true,opacity:.46,depthWrite:false});
 for(const s of [-1,1]){
   const pts=[new T.Vector3(s*.079,.083,.058),new T.Vector3(s*.05,.061,.036),new T.Vector3(s*.006,0,.004)];
   mesh(mist,new T.TubeGeometry(new T.CatmullRomCurve3(pts),14,.0032,8,false),water)
 }
 const misting=new T.InstancedMesh(new T.SphereGeometry(1,5,4),water,130);
 const chipPath=[];
 for(let i=0;i<=13;i++)chipPath.push(new T.Vector3(Math.sin(i*.67)*.003,i*.0008,.003*Math.cos(i*.67)));
 const chips=new T.InstancedMesh(new T.TubeGeometry(new T.CatmullRomCurve3(chipPath),12,.00096,4,false),material(color,.75,.28),58);
 for(const obj of [misting,chips]){obj.frustumCulled=false;obj.userData.own=true;obj.userData.releaseGeometry=true;mist.add(obj)}
 const dummy=new T.Object3D(),direction=new T.Vector3();
 return (pose,t)=>{
   mist.visible=pose.contact;
   if(!mist.visible)return;
   mist.position.y=pose.tip;
   for(const [i,obj] of [misting,chips].entries()){
     for(let j=0;j<obj.count;j++){
       const f=(t*(2.3+(j%8)*.18)+j*.61371)%1;
       const yaw=j*2.39996+t*.62,speed=.092+(j%11)*.015;
       const h=.05+(j%7)*.021,dist=.016+speed*f;
       dummy.position.set(Math.cos(yaw)*dist,-pose.tip+4*h*f*(1-f),Math.sin(yaw)*dist);
       if(!i){
         direction.set(speed*Math.cos(yaw),4*h*(1-2*f),Math.sin(yaw)*speed);
         dummy.quaternion.setFromUnitVectors(up,direction.normalize());
         dummy.scale.set(.001,.0036,.001)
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
 const [frame,saddle,table]=mount(five);
 root.add(station);station.position.set(-.133,0,.024);station.add(frame,saddle);saddle.add(table);table.add(pivot);pivot.add(rotor);
 pivot.position.y=base;rotor.add(fixture(five));
 const blank=new T.Group();blank.position.y=.158;rotor.add(blank);
 const color=metals[m.material].metal,stock=billet(blank,color);
 const {head,tool}=spindle();station.add(head);
 const liquid=new T.Group();station.add(liquid);liquid.position.y=base+.158;
 const flood=spray(liquid,color);
 root.traverse(o=>{o.castShadow=false});
 return {root,update(phase,seconds,running){
   const pose=millPose(phase,five);
   saddle.position.z=pose.table[2];table.position.x=pose.table[0];
   pivot.rotation.z=pose.tilt;rotor.rotation.y=pose.rotate;
   head.position.y=base+.158+pose.tip;
   tool.rotation.y=seconds*39;stock(pose);
   flood({...pose,contact:pose.contact&&running},seconds);
   return pose
 }}
}
