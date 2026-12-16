import * as T from 'three';
import {Parts,revolve,socket} from './turning-metal.js';
import {groundMetal} from './finish.js';
import {turretReach,partingLift} from './turning-path.mjs';
import {noseRadius} from './roller-offset.mjs';

// Turning center workholding and tooling at full size, in metres. The
// cutting mechanism places these by its programmed points, so a tool
// point, a bar axis or the jaw face is the origin each part is built on.
const steel=0x8b9ba5,alloy=0xc8d1d6,iron=0x485761,slate=0x313e48,carbon=0x15222c,
 white=0xe3e9e9,oxide=0x23292e,brass=0xd6a664,gold=0xf0b23c,coat=0x3b4652;
const tau=2*Math.PI,mm=v=>v/1000;

// Millimetres. See README for the body, through-hole and turret
// references. Mounts and tool projection are illustrative.
const eight={chuck:210,body:91,bore:66,jaw:[25,50],nose:170,housing:280,turret:320,thick:118,station:210,shank:25};
export const latheGeometry={
 tc6:{chuck:169,body:81,bore:45,jaw:[20,40],nose:133,housing:230,turret:286,thick:108,station:186,shank:20},
 tc8:eight,
 tc10:{...eight,chuck:254,body:100,bore:81,jaw:[28,62],nose:220,housing:330},
 tcTwin:{...eight,twin:true}
};

// A cylinder on a radial line at turret angle a.
function radial(b,x,y,z,diam,len,c,a){b.part('cyl',x,y,z,diam,len,diam,c,a,0,0)}
function mesh(g,c,metalness=.6,roughness=.3){
 const o=new T.Mesh(g,groundMetal(new T.MeshStandardMaterial({color:c,metalness,roughness}),true));
 o.userData.own=true;return o
}
// XY is the rake face. Draw the shank, pocket, shim, chipbreaker and
// retaining screw from the programmed edge, in mm. Batch the small ground
// surfaces into one mesh at each station, including the socket recesses.
function toolHead(b,x,y){
 const xyz=[],colors=[];
 function add(points,c){
   const {r,g,b}=new T.Color(c);
   for(const [u,v,w] of points){xyz.push(mm(u),mm(v),mm(w));colors.push(r,g,b)}
 }
 function plate(points,lo,hi,c,chamfer=.15){
   const shape=new T.Shape(points.map(p=>new T.Vector2(...p)));
   const g=new T.ExtrudeGeometry(shape,{depth:hi-lo-2*chamfer,bevelEnabled:chamfer>0,
     bevelSize:chamfer,bevelThickness:chamfer,bevelSegments:1});
   const pos=g.attributes.position;
   for(let j=0;j<pos.count;j++)xyz.push(mm(pos.getX(j)),mm(pos.getY(j)),mm(pos.getZ(j)+lo+chamfer));
   const {r,g:green,b}=new T.Color(c);
   for(let j=0;j<pos.count;j++)colors.push(r,green,b);
   g.dispose()
 }
 function screw(u,v,z,r){
   const circle=(k,l=k)=>Array.from({length:12},(_,i)=>{
     const a=i*tau/12,d=(i%2?l:k)*r;
     return [u+d*Math.cos(a),v+d*Math.sin(a)]
   });
   plate(circle(1.08),z-.13,z+.02,0x0b1116,0);
   plate(circle(.89),z+.015,z+.26,iron,.085);
   plate(circle(.55,.34),z+.26,z+.29,0x080c10,0)
 }
 // Keep the cutting edge on the datum. Relieve the heel into the seat,
 // then cut a shallow chipbreaker behind the bright perimeter land.
 function carbide(points,t,bolt,relief=.95,setback=0){
   const u=points.reduce((s,p)=>s+p[0],0)/points.length;
   const v=points.reduce((s,p)=>s+p[1],0)/points.length;
   const ring=(scale,z)=>points.map(([a,b])=>[u+scale*(a-u),v+scale*(b-v),z]);
   let prev=ring(relief,-t);
   for(const p of prev)p[0]+=setback;
   for(let i=2;i<prev.length;i++)add([prev[0],prev[i],prev[i-1]],brass);
   for(const [scale,z,c] of [[1,0,gold],[.923,0,0xffdd82],[.77,-.38,0xb5751e],
     [.69,-.38,0x945616],[.57,-.04,0xe69d2f]]){
     const next=ring(scale,z);
     for(let i=0;i<points.length;i++){
       const j=(i+1)%points.length;
       add([prev[i],prev[j],next[j],prev[i],next[j],next[i]],c)
     }
     prev=next
   }
   for(let i=2;i<prev.length;i++)add([prev[0],prev[i-1],prev[i]],0xffc352);
   if(bolt)screw(u,v,-.04,bolt)
 }
 return {plate,screw,carbide,done(name){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
   g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
   g.computeVertexNormals();
   const o=mesh(g,0xffffff,.59,.285);
   o.material.vertexColors=true;o.name=name;o.position.set(x,y,0);b.root.add(o);return o
 }}
}

// Leading and trailing edges of D, V and C type inserts. The two
// unworn back edges register against the machined walls of the pocket.
const tips={
 turn:[[13.1,8.2],[13.9,23.7],[.8,15.5]],
 finish:[[9.7,12.7],[10.4,28.7],[.7,16]],
 rough:[[12.85,1.1],[13.95,13.95],[1.1,12.85]]
};
function turningHolder(b,x,y,s,kind,end){
 const h=toolHead(b,x,y),left=-x*1000-s,right=-x*1000-.4;
 const shank=[[right,40],[right,end-2],[right-2,end],[left+2,end],[left+.3,end-2],[left+.3,40]];
 if(kind==='round'){
   // The narrow neck clears both walls of the cable groove. Support
   // the full-radius carbide along its heel and behind the front lip.
   const r=noseRadius,w=r-.36;
   const shoulder=[[w,12],[right,32],...shank,[left+.3,33],[-w,14]];
   h.plate([[w,1.4],...shoulder,[-w,1.4]],-s,-2.2,slate,.12);
   h.plate([[w,9.1],...shoulder,[-w,9.1]],-2.2,.15,coat,.12);
   const arc=Array.from({length:33},(_,i)=>[-r*Math.cos(i*Math.PI/32),r*(1-Math.sin(i*Math.PI/32))]);
   h.plate([...arc,[1.28,4],[1.28,9],[-1.28,9],[-1.28,4]],-2.2,0,gold,0);
   h.plate([[-1,1.8],[0,.65],[1,1.8],[.78,8.55],[-.78,8.55]],0,.04,0xba7520,0);
   h.screw(0,5.4,.04,.91)
 }else if(kind==='thread'){
   const shoulder=[[5.25,10],[right,32],...shank,[left+.3,33],[-5.25,16]];
   h.plate([[1.05,2.25],...shoulder,[-4.8,8],[-1.05,2.25]],-s,-3.18,slate,.25);
   h.plate([[5.25,8.15],...shoulder,[-5.25,8.15]],-3.18,.24,coat,.1);
   h.carbide([[0,0],[5,8],[-5,8]],3.18,1.3,.86)
 }else{
   const [[bx,by],[cx,cy],[dx,dy]]=tips[kind],t=kind==='turn'?6.35:4.76;
   const shoulder=[[bx+3,by+3],[right,by+11],...shank,[left+.3,34],[dx-.3,dy+5]];
   // Leave the working point and the lower cutting edge proud of the
   // relieved steel nose. A replaceable shim spans the flat pocket floor.
   h.plate([[1.6,3.2],[bx-.9,by+1.1],...shoulder,[dx+.6,dy-1.2]],-s,-t-1.65,slate,.37);
   h.plate([[1.32,2.46],[bx-.55,by+.63],[cx-.8,cy-1.1],[dx+.5,dy-.5]],-t-1.65,-t,steel,.13);
   h.plate([[bx+.36,by+1.45],...shoulder,[dx+.35,dy+.55],[cx+.27,cy+.52]],-t-1.65,.35,coat,.21);
   h.carbide([[0,0],...tips[kind]],t,kind==='turn'?0:kind==='rough'?2.42:1.94);
   if(kind==='turn'){
     // The top clamp bears on the centre hole and anchors behind the
     // relieved cheek. Its heel and toe reach down to their own seats.
     h.plate([[5,11],[8,10],[10,14],[7,15]],-.04,1.25,iron);
     h.plate([[12.8,26],[20.2,25],[20.2,31],[13.5,32]],.35,2,iron);
     h.plate([[5.5,11.3],[8,10.7],[19.9,22],[20.6,30],[18,32],[13,31],[6.2,16]],1.11,5.75,slate,.45);
     h.screw(15.4,25.7,5.75,3.8)
   }
 }
 h.done(kind+' · seated insert')
}

// A two-insert drill has flats under the cutting edges. Mill both
// pockets into the web and start the helix behind the screw heads.
function drillWeb(r,depth){
 const d=Math.min(depth,r*.76),start=Math.acos(.055),end=Math.PI-Math.atan2(d,Math.sqrt(r*r-d*d));
 const lip=[[Math.sqrt(r*r-d*d),-d],[.42*r,-d],[.32*r,-d*.92],[.20*r,-d*.57],
   [.105*r,.07*r],[.055*r,.26*r],[.055*r,.45*r]];
 for(let i=0;i<11;i++){
   const a=start+(end-start)*i/11;lip.push([r*Math.cos(a),r*Math.sin(a)])
 }
 return lip
}

// Fluted tool from the leading point along +X. Preserve full diameter
// at the cutting lips and grind relief behind them. A countersink has a
// 45 degree half angle. A reamer has a flat, short lead.
function fluted(radius,span,helix,tint,flutes=2,lead=.31*radius,indexable=false){
 const axial=44,radial=flutes*18,points=[],idx=[],colors=[];
 const edge=new T.Color(tint),bright=new T.Color(alloy),inside=new T.Color(0x5c6870);
 const cone=lead===radius;
 for(let i=0;i<=axial;i++){
   const x=i<=8?lead*i/8:lead+(span-lead)*(i-8)/(axial-8);
   const edgeR=Math.min(1,i/8)*radius;
   const web=indexable?drillWeb(edgeR,.002):null;
   const angle=helix*(indexable?Math.max(0,x/radius-.91):x/radius);
   for(let j=0;j<radial;j++){
     const phi=tau*j/radial-angle,u=(j%18)/18;
     const rel=u<.55?Math.sqrt(Math.sin(Math.PI*u/.55)):0;
     const r=edgeR*(1-.4*rel);
     if(web){
       const [y,z]=web[j%18],side=j<18?1:-1;
       points.push(x,side*(y*Math.cos(angle)+z*Math.sin(angle)),side*(z*Math.cos(angle)-y*Math.sin(angle)))
     }else points.push(x,r*Math.cos(phi),r*Math.sin(phi));
     const c=u===0||u>.9||i<2?edge:rel>.2?inside:cone?bright:edge;
     colors.push(c.r,c.g,c.b);
     if(i){
       const a=(i-1)*radial+j,b=(i-1)*radial+(j+1)%radial;
       idx.push(a,b,a+radial,b,b+radial,a+radial)
     }
   }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(idx);g.computeVertexNormals();
 const o=mesh(g,0xffffff,.7,.26);o.material.vertexColors=true;return o
}

// Origin at the bored gripping land. Rotating the entire assembly by π
// about Y makes a right-hand chuck. Its extended fingers reach past the
// shoulder so the cutoff blade can pass between the two sets of jaws.
export function latheChuck(g,grip,pickup=false){
 const b=new Parts(),R=mm(g.chuck/2),L=mm(g.body),hole=mm(g.bore/2);
 const extra=pickup?.044:0,face=-.026-extra,back=face-L;
 const shell=revolve(b,steel,[[back,hole],[back,R-.006],[back+.005,R],[face-.007,R],
   [face-.004,R-.001],[face,R-.005],[face,hole+.009],[face-.003,hole+.006],
   [face-.003,hole+.001],[face-.004,hole],[back,hole]],96);
 shell.name='Chuck body';
 for(const r of [R-.009,R-.023,hole+.014]){
   revolve(b,iron,[[face+.0002,r],[face+.0002,r+.0008]],96)
 }
 for(const d of [.009,.014,L-.013])revolve(b,iron,[[face-d,R+.0001],[face-d-.001,R+.0001]],96);
 revolve(b,carbon,[[face-.003,hole],[face-.010,hole-.002],[face-.010,grip+.003],[back,grip+.003]],64);
 const jaws=[];
 for(let i=0;i<3;i++){
   const a=tau*i/3,c=Math.cos(a),s=Math.sin(a),span=R-hole-.006,mid=(R+hole)/2;
   const p=new Parts(),[W,H]=g.jaw.map(mm);
   b.box(face+.0004,mid*c,mid*s,.001,span,W+.007,carbon,a);
   for(const offset of [.67,1.42]){
     const angle=a+offset,r=R*.735;
     socket(b,face-.001,r*Math.cos(angle),r*Math.sin(angle),.0105,'x')
   }
   // Master jaw, serrations and a stepped soft top with a bored arc.
   const top=grip+H,foot=pickup?grip+.01:grip;
   p.fold(face+.004,(R-.009+hole)/2,0,.008,R-.009-hole,W+.002,slate);
   for(let r=top+.003;r<R-.011;r+=.004)p.box(face+.0081,r,0,.0005,.0017,W,alloy);
   const blank=(from,to,outer,half,rad)=>{
     const path=new T.Shape(),step=.002;
     path.moveTo(-half,outer-step);path.lineTo(-half+step,outer);
     path.lineTo(half-step,outer);path.lineTo(half,outer-step);
     for(let k=0;k<=24;k++){
       const z=half*(1-k/12);
       path.lineTo(z,Math.sqrt(rad*rad-z*z))
     }
     path.closePath();
     const geo=new T.ExtrudeGeometry(path,{depth:to-from-.0006,bevelSize:.0003,bevelThickness:.0003,bevelSegments:2});
     geo.rotateY(Math.PI/2);geo.translate(from+.0003,0,0);
     const o=mesh(geo,alloy,.68,.285);o.name='Bored jaw';p.root.add(o)
   };
   blank(face,-extra,top,W/2,foot);
   if(pickup){
     blank(-extra,0,grip+.008,.008,grip);
     p.fold(-extra-.001,grip+.011,0,.008,.012,W*.78,steel)
   }
   for(const ratio of [.4,.79]){
     const r=grip+H*ratio;
     p.tube(-extra+.0002,r,0,.014,.0006,carbon,'x');
     socket(p,-extra-.0029,r,0,.0085,'x')
   }
   for(let j=1;j<6;j++)p.box(-extra-.004-j*.003,top+.0001,0,.00045,.00032,W-.005,steel);
   const jaw=p.done();jaw.rotation.x=a;jaw.name='Soft jaw';
   jaws.push({jaw,dy:c,dz:s})
 }
 const root=b.done();root.name=pickup?'Pickup chuck':'Chuck';
 for(const {jaw} of jaws)root.add(jaw);
 return {root,jaws,back}
}

// The A2 spindle nose and the bearing housing between the chuck and the
// headstock casting. Built along +X ending at the back of the chuck.
export function spindleNose(b,g,back,wall){
 const flange=mm(g.nose/2),house=mm(g.housing/2),depth=.028;
 revolve(b,steel,[[back-depth,flange],[back-.003,flange],[back,flange-.003],[back,mm(g.bore/2)+.01]],64);
 for(let i=0;i<6;i++){
   const a=tau*(i+.5)/6;
   socket(b,back-.004,flange*.82*Math.cos(a),flange*.82*Math.sin(a),.008,'x')
 }
 revolve(b,white,[[wall,house],[back-depth-.012,house],[back-depth-.004,house-.008],[back-depth-.004,flange+.006]],64);
 revolve(b,slate,[[back-depth-.004,flange+.006],[back-depth-.004,flange+.002]],64)
}

// The parting insert seats in a narrow spring tongue in the blade.
// Build its side profile in YZ. Only the projecting lip spans the kerf.
function bladeHolder(b,x,y,kerf,end){
 const w=mm(kerf),h=toolHead(b,x,y);
 h.plate([[1,-4.2],[9,-4.2],[10,.7],[13,1.4],[end,1.4],[end,-24],[11,-24],[2,-12]],-kerf*.415,kerf*.415,steel,.17);
 h.plate([[0,0],[1.4,0],[2,-.55],[4.9,-.55],[6,.1],[8,.1],[9,-4.2],[.68,-4.2]],
   -kerf*.5,kerf*.5,gold,0);
 h.plate([[4.8,-.2],[6,.15],[7.9,.15],[9,-3.2],[10,-1],[10.8,1.8],[6,1.8]],-kerf*.38,kerf*.38,iron,.06);
 h.done('Insert seat · parting blade').rotation.set(Math.PI/2,Math.PI/2,0);
 b.box(x,y+.0024,-.00042,w*.48,.0012,.00039,0xb47419);
 // Thirty millimetres of blade are clear for parting between the two
 // chucks. The dovetail clamp bolts to the face on the turret side.
 const wide=-x-w/2,stop=Math.min(mm(end),-y-.11),mid=y+(.03+stop)/2;
 b.fold(-wide/2,mid,-.008,wide,stop-.03,.034,oxide);
 for(const z of [.005,-.024])b.fold(x+w/2+.003,mid,z,.009,stop-.034,.007,iron);
 for(const v of [.04,stop-.01])socket(b,x+w/2+.004,y+v,.008,.007,'z')
}

// Split sleeve with a narrow key slot adjacent to the clamp screws.
function sleeve(b,front,y,r,bore,len){
 const lip=revolve(b,steel,[[front,r],[front-len+.001,r],[front-len,r-.001],[front-len,bore],
   [front,bore]],36,1,.065);
 lip.position.y=y;lip.rotation.x=.38
}

function boringHolder(b,x,y,front,size){
 const r=size/2,bar=r<=11?8:10,tip=y+mm(r);
 sleeve(b,front,y,.019,mm(bar),.007);
 b.tube((front+x+.01)/2,y,0,mm(2*bar),front-x-.01,steel,'x');
 // Machine an open pocket in the projecting end. Relieve the small
 // positive insert towards the axis so its flank clears the finished ID.
 const h=toolHead(b,x,tip),heel=-r-1;
 h.plate([[1,-3.3],[5,-1.45],[10,-r+5],[14,-r+5],[14,heel],[4,heel],[1.2,-7.7]],-5,-3.18,steel,.14);
 h.plate([[1.2,-6.9],[6.95,-7.26],[6.7,-1.36],[10,-r+5],[14,-r+5],[14,heel],[3,heel],[1,-8]],
   -3.18,1,coat,.14);
 h.carbide([[0,0],[.56,-6.35],[6.91,-6.91],[6.35,-.56]],3.18,1.49,.82);
 h.done('Boring bar · relieved ID seat')
}

function axialHolder(b,x,y,front,op){
 const r=mm(op.size/2),indexable=op.type==='drill'&&op.size>12;
 if(indexable){
   const collar=r+.007,shank=front-.01;
   sleeve(b,front,y,.02,collar,.006);
   b.tube(front-.005,y,0,2*collar,.01,iron,'x');
   const drill=fluted(r-.0003,shank-x-.0008,.32,iron,2,.31*r,true);
   drill.position.set(x+.0008,y,0);b.root.add(drill);
   // The centre and peripheral cutters share a conical leading edge.
   // Reverse the second pocket to follow its opposing flute.
   const R=op.size/2;
   for(const side of [0,1]){
     const a=side?0:.46*R,d=side?.55*R:R,w=.51*R;
     const h=toolHead(b,x,y);
     h.carbide([[.31*a,a],[.31*a+w,a],[.31*d+w,d],[.31*d,d]],2,.12*R,.8,.75);
     h.done('Core drill · '+(side?'centre':'outer')+' cutter').rotation.x=side*Math.PI
   }
 }else{
   // ER nose, spanner notches and the segmented face of the collet.
   const ream=op.type==='ream',chamfer=op.type==='chamfer',nut=front-.038;
   const shank=chamfer?Math.min(r,.006):r;
   b.tube(front-.01,y,0,.037,.02,iron,'x');
   const collar=revolve(b,steel,[[nut+.018,.02],[nut+.017,.021],[nut+.005,.021],
     [nut,.017],[nut,.012],[nut+.003,.012]],40);
   collar.position.y=y;
   const collet=revolve(b,iron,[[nut+.004,.012],[nut+.001,.011],[nut+.001,shank]],5,12,.066);
   collet.position.y=y;
   for(let k=0;k<6;k++){
     const a=tau*k/6;
     b.fold(nut+.011,y+.021*Math.cos(a),.021*Math.sin(a),.01,.001,.004,carbon,a)
   }
   const span=chamfer?r+.004:(nut-x)*.8;
   const tool=fluted(r,span,chamfer?.045:ream?.02:.5,chamfer?gold:ream?alloy:op.type==='pilot'?0xabbdcb:0xe7a844,
     chamfer?3:ream?6:2,chamfer?r:ream?.00039:.31*r);
   tool.position.set(x,y,0);b.root.add(tool);
   b.tube((x+span+nut+.002)/2,y,0,2*shank,nut+.002-x-span,alloy,'x');
   if(chamfer||ream)b.tube(x+span+.0005,y,0,r*2,.001,iron,'x')
 }
}

// The station datum is the cutting point for OD tools, the axis for
// drills and the finished ID minus the bar offset for a boring tool.
function station(q,g,op,size){
 const b=new Parts(),S=mm(g.station),A=mm(g.turret/2),s=mm(g.shank);
 if(!op)return b.done();
 // Keep the back of the shank outside the station number ring. Wedge,
 // clamp screws and coolant fittings all stay inside one 30° sector.
 const x=-mm(op.reach??turretReach(op)),end=g.station-g.turret*.34;
 if(op.type==='od'&&op.insert!=='groove'){
   turningHolder(b,x,-S,g.shank,q.roller&&!op.spare?'round':op.insert??'turn',end);
   // Wedge bears on the full-width shank behind the head. Leave the
   // top clamp and insert exposed when looking down the spindle.
   b.fold(-s/2+.002,-A*.84,.012,s+.004,.29*A,.023,oxide);
   b.box(-s-.0005,-A*.84,.012,.001,.26*A,.018,iron);
   for(const y of [-A*.76,-A*.92])socket(b,-s-.001,y,.012,.0095,'x',-1);
   b.box(-.012,-(S-.046),-s-.0045,.02,.022,.009,slate);
   b.tube(-.017,-(S-.032),-s-.0045,.005,.026,brass,'y')
 }else if(op.type==='cutoff'||op.insert==='groove'){
   bladeHolder(b,x,-S,op.size||3,end)
 }else{
   const front=-.015,top=S+.034,half=A*.25;
   b.fold(.0175,-(A+top)/2,0,.065,top-A,2*half,oxide);
   for(const x of [-.002,.035])socket(b,x,-top,0,.011,'y',-1);
   b.tube(front-.0005,-S,0,.042,.001,carbon,'x');
   for(const z of [-half+.007,half-.007]){
     b.tube(front-.004,-(S+.024),z,.007,.008,brass,'x');
     b.tube(front-.009,-(S+.024),z,.004,.004,carbon,'x')
   }
   if(op.type==='bore')boringHolder(b,x,-S,front,size);
   else axialHolder(b,x,-S,front,op)
 }
 return b.done()
}

// The 12-sided drum with its curvic coupling, index housing and X slide.
// Origin on the turret axis at the front face. +X runs into the turret.
export function latheTurret(q,g,lower=false){
 const A=mm(g.turret/2),D=mm(g.thick),vertex=A/Math.cos(Math.PI/12);
 const body=new Parts(),disk=new Parts();
 const shape=new T.Shape(Array.from({length:12},(_,k)=>{
   const a=-Math.PI/2+tau*(k+.5)/12;
   return new T.Vector2(vertex*Math.cos(a),vertex*Math.sin(a))
 }));
 const drum=mesh(new T.ExtrudeGeometry(shape,{depth:D,bevelOffset:-.003,bevelSize:.003,bevelThickness:.003,bevelSegments:1}),steel,.55,.34);
 // Extrude runs along +Z. Turn it to run along +X with a flat facing -Y.
 drum.geometry.rotateY(Math.PI/2);
 disk.root.add(drum);
 // A round face plate over the drum, with a dark index plate that
 // carries the station numbers and the centre hub.
 revolve(disk,alloy,[[-.003,A-.002],[-.0052,A-.004],[-.0052,A*.68],[-.0062,A*.665]],96);
 disk.root.add(indexPlate(A*.665));
 revolve(disk,iron,[[-.0063,.06],[-.012,.056],[-.012,.05],[-.006,.044],[-.0063,.044]],48);
 revolve(disk,steel,[[-.0125,.05],[-.0125,0]],48);
 for(let k=0;k<8;k++){
   const a=tau*(k+.5)/8;
   socket(disk,-.013,.03*Math.cos(a),.03*Math.sin(a),.007,'x',-1)
 }
 for(let j=0;j<12;j++){
   const a=tau*j/12,c=Math.cos(a),s=Math.sin(a);
   const at=(y,z)=>[c*y-s*z,s*y+c*z];
   // The 60 x 45 mm bolt pattern and coolant port on each flat.
   for(const x of [D*.5-.0225,D*.5+.0225])for(const z of [-.03,.03]){
     const [y,w]=at(-A,z);socketOn(disk,x,y,w,a)
   }
   // Recess the station port in a blackened flat, with a brass union
   // and two plug screws at the rear of each live-tool socket.
   const [py,pz]=at(-A-.0004,0);
   disk.box(D*.72,py,pz,.044,.002,.035,iron,a);
   const [uy,uz]=at(-A-.002,0);
   radial(disk,D*.72,uy,uz,.019,.004,slate,a);
   radial(disk,D*.72,uy*1.012,uz*1.012,.011,.005,brass,a);
   radial(disk,D*.72,uy*1.028,uz*1.028,.006,.002,carbon,a);
   radial(disk,D*.48,py,pz,.008,.0012,brass,a)
 }
 const turning=disk.done();turning.name=lower?'Lower disk':'Turret disk';
 const tools=new T.Group();tools.name=lower?'Lower tooling':'Turret tooling';turning.add(tools);
 // Station j points down -Y after the disk turns by -2*pi*j/12.
 const loads=lower?new Map([[2,q.cutoff+1]]):new Map([[0,q.axials],[10,q.cutoff]]);
 if(!lower)for(let i=0;i<q.axials;i++)loads.set(2*(q.axials-i),i);
 // Sister OD tools go between the stations in
 // use. Spare drills sit only 60 degrees or more from a working station,
 // so a long tool never swings over the chuck beside the active one.
 const spares=new Map([[1,{type:'od',insert:'rough',label:'CNMG roughing'}],[3,{type:'od',insert:'thread',label:'60° threading'}],
   [5,{type:'od',insert:'groove',label:'3 mm grooving'}],[7,{type:'od',insert:'finish',label:'VNMG finishing'}],
   [9,{type:'od',insert:'rough',label:'CNMG roughing'}],[11,{type:'od',insert:'turn',label:'DNMG sister'}],
   [8,{type:'drill',size:12,reach:86,label:'Ø12 spot drill'}],[6,{type:'drill',size:16,reach:78,label:'Ø16 indexable drill'}]]);
 for(let j=0;j<12;j++){
   const i=loads.get(j),spare=i==null?spares.get(j):null,op=i==null?spare&&{...spare,spare:true,reach:spare.reach??26}:q.ops[i];
   // The cutoff module on the twin stands above the flat to leave
   // the rotating right chuck clear throughout the radial plunge.
   const holder=station(q,g,op,op?.size??0);
   if(g.twin&&op?.type==='cutoff'){
     const lift=mm(partingLift),bridge=new Parts();
     holder.position.set(0,-lift*Math.cos(tau*j/12),-lift*Math.sin(tau*j/12));
     // Neck the inboard side over the extended pickup fingers.
     bridge.fold(.002,-A+.04,0,.011,.085,.068,iron);
     bridge.fold(.021,-A+.102,0,.048,.044,.071,slate);
     for(const y of [.091,.112])for(const z of [-.021,.021])socket(bridge,.046,-A+y,z,.009);
     holder.add(bridge.done())
   }
   holder.rotation.x=tau*j/12;holder.name='Station '+(j+1)+(i!=null?' · '+q.tools[i]:spare?' · Spare · '+spare.label:'');
   holder.userData.tool=i??null;tools.add(holder)
 }
 // Curvic coupling ring and the index housing on the X slide.
 revolve(body,white,[[D,A*.74],[D+.03,A*.74],[D+.03,A*.6]],48);
 revolve(body,slate,[[D+.001,A*.76],[D+.001,A*.74]],48);
 const half=g.twin?.118:.137;
 body.soft(D+.157,.006,-.031,.255,half*2,.299,slate);
 body.fold(D+.161,.006,.122,.236,half*1.84,.012,steel);
 body.fold(D+.161,.006,.13,.208,half*1.6,.005,iron);
 for(let k=0;k<6;k++)body.box(D+.161,-.06+k*.026,.134,.159,.009,.004,carbon);
 for(const x of [D+.06,D+.26])for(const y of [-.08,.09])socket(body,x,y,.13,.009,'z');
 body.fold(D+.16,.016,-.205,.281,.232,.056,iron);
 body.fold(D+.16,.016,-.244,.295,.244,.025,alloy);
 const root=body.done();root.name=lower?'Lower turret':'Turret';root.add(turning);
 return {root,disk:turning}
}
// Station numbers 1 to 12 around the index plate, each beside its own
// station. Without a canvas (Node) the plate is plain.
function indexPlate(r){
 let material;
 const c=globalThis.document?.createElement?.('canvas'),g=c?.getContext?.('2d');
 if(g&&g.arc){
   c.width=c.height=512;
   g.fillStyle='#1b2127';g.beginPath();g.arc(256,256,256,0,tau);g.fill();
   g.strokeStyle='#4f5a62';g.lineWidth=4;g.beginPath();g.arc(256,256,226,0,tau);g.stroke();
   g.beginPath();g.arc(256,256,150,0,tau);g.stroke();
   g.fillStyle='#e9eef1';g.font='600 27px Segoe UI, Arial, sans-serif';g.textAlign='center';g.textBaseline='middle';
   for(let j=0;j<12;j++){
     const a=tau*j/12,X=256*(1-.805*Math.sin(a)),Y=256*(1+.805*Math.cos(a));
     g.save();g.translate(X,Y);g.rotate(a+Math.PI);g.fillText(String(j+1),0,0);g.restore();
     const t=a+tau/24;
     g.fillRect(256*(1-.88*Math.sin(t))-2,256*(1+.88*Math.cos(t))-2,4,4)
   }
   const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
   material=new T.MeshStandardMaterial({map,metalness:.35,roughness:.48})
 }else material=new T.MeshStandardMaterial({color:0x1b2127,metalness:.35,roughness:.48});
 const plate=new T.Mesh(new T.CircleGeometry(r,72).rotateY(-Math.PI/2),material);
 plate.position.x=-.0058;plate.userData.own=true;plate.name='Index plate';return plate
}
function socketOn(b,x,y,z,a){
 // A cap screw facing out of the flat at angle a.
 const ny=-Math.cos(a),nz=-Math.sin(a);
 radial(b,x,y,z,.0135,.0024,0x131920,a);
 radial(b,x,y+ny*.0012,z+nz*.0012,.0098,.0026,0x88939a,a)
}

// The Z saddle rides the slant-bed ways under the X slide. It spans the
// X stroke in the bed's own frame, so only the turret moves along X.
export function latheSaddle(g){
 const b=new Parts(),D=mm(g.thick);
 b.fold(D+.16,.29,-.286,.318,.512,.05,slate);
 for(const y of [.093,.49])b.fold(D+.16,y,-.317,.315,.073,.018,iron);
 for(const x of [D+.045,D+.275]){
   b.box(x,.29,-.257,.027,.497,.011,steel);
   for(let i=0;i<9;i++)socket(b,x,.066+i*.055,-.253,.007,'z')
 }
 const root=b.done();root.name='Z saddle';return root
}

// The W headstock translates as one unit. Keep its housing fixed in
// angle while the rotor, stepped soft jaws and ejector spin with the part.
export function rightSpindle(q,g,land){
 const frame=new Parts(),rotor=latheChuck(g,land,true);
 const back=rotor.back;
 const spindle=new T.Group();spindle.rotation.y=Math.PI;
 spindle.add(rotor.root);
 revolve(frame,steel,[[-back,.093],[-back+.014,.096],[-back+.027,.096],
   [-back+.031,.112],[-back+.044,.115],[-back+.208,.115],[-back+.222,.11],[-back+.222,0]],80);
 for(const x of [.052,.057,.181,.186])revolve(frame,iron,[[-back+x,.1152],[-back+x+.001,.1152]],64);
 const support=new Parts();
 support.fold(.292,0,-.143,.16,.143,.137,slate);
 support.fold(.296,0,-.259,.22,.131,.107,iron);
 for(const y of [-.051,.051])support.box(.296,y,-.316,.25,.027,.018,steel);
 const shoe=support.done();shoe.rotation.x=q.tilt;frame.root.add(shoe);
 const pin=new Parts(),r=(q.boreMM/2+.84)*.001;
 revolve(pin,alloy,[[0,r],[.001,r+.0006],[.14,r+.0006],[.14,r-.0007],[0,r-.0007],[0,r]],48);
 const ejector=pin.done();ejector.name='Ejector';frame.root.add(ejector,spindle);
 const root=frame.done();root.name='W headstock';
 return {root,update(a){
   root.position.x=a.chuck;
   rotor.root.rotation.x=-a.subAngle;
   for(const {jaw,dy,dz} of rotor.jaws)jaw.position.set(0,.0035*dy*(1-a.grip),.0035*dz*(1-a.grip));
   ejector.position.x=q.noseGrip/(1000*q.scale)-.042*(a.release-a.fall)
 }}
}

// Z ways run along a common inclined bed. The lower carriage faces
// right and feeds toward the spindle axis from the operator side.
export function latheWays(q,spec){
 const b=new Parts(),width=spec.w/2-.14,start=-.69,end=width;
 const mid=(start+end)/2,span=end-start;
 const lo=q.twin?-.55:-.19,hi=.59;
 b.fold(mid,(hi+lo)/2,-.39,span,hi-lo,.105,iron);
 for(const side of q.twin?[1,-1]:[1]){
   for(let i=0;i<12;i++){
     const x=start+(i+.5)*span/12;
     b.box(x,side*.315,-.337,span/12-.002,.505,.014,steel);
     b.box(x-span/24+.006,side*.315,-.328,.008,.5,.004,alloy)
   }
   for(const y of [.093,.49]){
     b.fold(mid,side*y,-.329,span,.043,.012,carbon);
     b.box(mid,side*y,-.323,span,.026,.006,steel)
   }
 }
 if(q.twin)for(const side of [-1,1]){
   b.box(mid,side*.051,-.335,span,.024,.02,steel)
 }
 const root=b.done();root.name='Slant bed';root.rotation.x=q.tilt;return root
}
