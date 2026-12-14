import {groundMetal} from './finish.js';
import * as T from 'three';
import {Parts} from './models.js';
import {metals} from './ops.mjs';
import {pathAt,turningSpec,profile} from './turning-path.mjs';

const steel=0x8b9ba5,alloy=0xc8d1d6,iron=0x485761,slate=0x313e48,carbon=0x15222c,
 seal=0x0b1419,white=0xe3e9e9,brass=0xd6a664,blue=0x206295,orange=0xf99030;
const tau=2*Math.PI,cy=1.247;
function mesh(g,c,metalness=.54,roughness=.34){
 const mat=groundMetal(new T.MeshStandardMaterial({color:c,metalness,roughness}),true);
 const o=new T.Mesh(g,mat);o.userData.own=true;return o
}
// Contours use axial distance and radius. Revolving the section gives real
// annular faces, including the open collet, instead of nested opaque discs.
function revolve(b,c,section){
 const g=new T.LatheGeometry(section.map(([x,r])=>new T.Vector2(r,x)),48);
 g.rotateZ(-Math.PI/2);
 const o=mesh(g,c);o.material.side=T.DoubleSide;b.root.add(o);return o
}
function flange(b,x,r,n,scale=1,side=1){
 for(let j=0;j<n;j++){
   const a=(j+.5)*tau/n,y=Math.sin(a)*r,z=Math.cos(a)*r;
   b.tube(x,y,z,.020*scale,.004,carbon,'x');
   b.tube(x+side*.002,y,z,.015*scale,.005,steel,'x');
   b.tube(x+side*.005,y,z,.008*scale,.003,seal,'x')
 }
}
function spindle(q){
 const b=new Parts(),slide=new Parts(),rotor=new Parts(),r=q.radius;
 if(q.swiss){
   // The guide stays on the frame. The main spindle and collet travel on Z.
   for(const z of [-.121,.121]){
     b.box(-.656,-.251,z,.697,.031,.037,alloy);
     slide.box(-.817,-.213,z,.219,.052,.071,iron)
   }
   b.box(-.645,0,0,.712,.018,.018,alloy);
   slide.soft(-.828,-.036,0,.331,.312,.347,iron);
   slide.tube(-.819,0,0,.318,.296,white,'x');
   for(let k=0;k<7;k++)slide.tube(-.968+k*.023,0,0,.326,.011,steel,'x');
   slide.tube(-.659,0,0,.305,.043,slate,'x');
   slide.tube(-.631,0,0,.268,.025,alloy,'x');
   flange(slide,-.616,.105,8,.8);
   slide.box(-.805,-.042,.174,.283,.144,.032,slate);
   for(let j=0;j<5;j++)slide.box(-.808,-.089+j*.024,.193,.211,.011,.008,carbon);
   rotor.tube(-.592,0,0,.163,.098,steel,'x');
   rotor.tube(-.548,0,0,.143,.029,alloy,'x');
   b.tube(-.479,0,0,2*r,.379,metals[q.grade].metal,'x');
   b.soft(-.322,-.02,-.021,.118,.455,.433,iron);
   b.box(-.317,-.262,-.016,.146,.038,.492,slate);
   b.tube(-.245,0,0,.399,.094,steel,'x');
   b.tube(-.195,0,0,.372,.011,alloy,'x');
   flange(b,-.189,.159,10,.92);
   b.tube(-.188,0,0,.253,.011,carbon,'x');
   b.tube(-.181,0,0,.222,.008,iron,'x');
   b.tube(-.174,0,0,.169,.009,alloy,'x');
   for(let i=0;i<6;i++){
     const a=tau*i/6;
     b.box(-.169,.065*Math.cos(a),.065*Math.sin(a),.006,.03,.005,slate,a)
   }
 }else{
   b.soft(-.947,-.082,0,.781,.866,.813,iron);
   b.tube(-.665,0,0,.782,.328,steel,'x');
   b.tube(-.528,0,0,.737,.122,slate,'x');
   b.tube(-.469,0,0,.705,.035,alloy,'x');
   flange(b,-.451,.326,16,1.44);
   rotor.tube(-.48,0,0,.559,.086,carbon,'x');
   rotor.tube(-.428,0,0,.546,.139,iron,'x');
   rotor.tube(-.369,0,0,.55,.022,steel,'x');
   rotor.tube(-.356,0,0,.528,.024,alloy,'x');
   for(const d of [.49,.466,.386,.301,.259])revolve(rotor,slate,[[-.343,d/2],[-.343,d/2+.003]]);
   flange(rotor,-.343,.213,6,1.44);
   // The two clamping lands of each jaw move together when the bar advances.
   for(let i=0;i<3;i++){
     const a=i*tau/3;
     rotor.box(-.341,.165*Math.cos(a),.165*Math.sin(a),.012,.197,.082,slate,a)
   }
 }
 const spinning=rotor.done(),jaws=new Parts();
 if(!q.swiss){
   for(let i=0;i<3;i++){
     const a=i*tau/3;
     const seat=(x,y,w,h,d,c)=>jaws.box(x,y*Math.cos(a),y*Math.sin(a),w,h,d,c,a);
     seat(-.32,r+.097,.052,.19,.07,iron);
     seat(-.302,r+.044,.032,.09,.053,steel);
     for(let j=0;j<7;j++)seat(-.292,r+.106+j*.013,.008,.006,.06,steel);
     for(const dy of [.051,.15])jaws.tube(-.286,(r+dy)*Math.cos(a),(r+dy)*Math.sin(a),.021,.01,carbon,'x')
   }
 }
 const jaw=jaws.done();spinning.add(jaw);slide.root.add(spinning);
 const carriage=slide.done();b.root.add(carriage);
 return {root:b.done(),update(a,angle){
   spinning.rotation.x=angle;carriage.position.x=a.head;
   if(!q.swiss)jaw.scale.y=jaw.scale.z=1+a.open*.086
 }}
}
function receiver(q){
 const b=new Parts(),spin=new Parts(),nose=profile(q,.09);
 b.soft(.441,-.043,-.01,.374,.346,.391,iron);
 b.box(.439,-.238,0,.407,.056,.423,slate);
 b.tube(.333,0,0,.361,.205,white,'x');
 b.tube(.218,0,0,.334,.057,steel,'x');
 b.tube(.184,0,0,.292,.026,slate,'x');
 flange(b,.17,.121,8,1,-1);
 spin.tube(.145,0,0,.202,.083,alloy,'x');
 spin.tube(.104,0,0,.168,.022,iron,'x');
 revolve(spin,steel,[[0,nose],[0,.046],[.009,.058],[.062,.058],[.093,.08],[.102,.08],[.102,nose],[0,nose]]);
 for(let k=0;k<6;k++){
   const a=tau*k/6;
   spin.box(.027,.058*Math.cos(a),.058*Math.sin(a),.043,.004,.012,carbon,a);
   spin.box(0,.035*Math.cos(a),.035*Math.sin(a),.003,.022,.003,carbon,a)
 }
 const collet=spin.done();b.root.add(collet);
 const root=b.done();return {root,update(a,angle){root.position.x=a.chuck;collet.rotation.x=angle}}
}
// A carbide nose at the tool origin. The same point drives the profile
// boundary, the oil stream target, the curl and the X readout.
function tool(b,blade,kerf,swiss){
 const reach=swiss?.194:.179;
 if(blade){
   b.box(0,.066,0,kerf*.8,.122,.039,steel);
   b.box(0,.005,0,kerf,.01,.042,0xfac048);
   b.box(.017,.134,0,.048,.085,.047,slate)
 }else{
   b.beam([.016,.018,0],[.026,reach,0],.03,.036,slate);
   b.box(.023,.102,0,.04,.098,.049,iron);
   const tip=mesh(new T.ExtrudeGeometry(new T.Shape([
      new T.Vector2(0,0),new T.Vector2(.029,.019),new T.Vector2(.029,.041),new T.Vector2(0,.022)
   ]),{depth:.009,bevelSize:.001,bevelThickness:.001,bevelSegments:2}),0xffc649,.49,.23);
   tip.position.z=.012;b.root.add(tip);
   b.tube(.014,.021,.023,.012,.003,carbon,'z');
   b.tube(.014,.021,.025,.007,.002,steel,'z')
 }
 b.box(.021,reach,0,.057,.093,.069,iron);
 b.box(.052,reach,0,.012,.092,.073,steel);
 for(const y of [reach-.025,reach+.025]){
   b.tube(.023,y,.037,.016,.01,carbon,'z');
   b.tube(.023,y,.042,.008,.003,steel,'z')
 }
 return b.done()
}
function tooling(q){
 const head=new T.Group(),seat=new Parts(),post=new Parts();
 head.rotation.x=q.tilt;
 let turret;
 if(q.swiss){
   // A gang slide indexes across the centreline while radially retracted.
   seat.box(.029,.246,-.012,.093,.144,.464,steel);
   seat.box(.016,.308,0,.069,.018,.473,alloy);
   seat.box(.079,.236,0,.02,.091,.451,slate);
   for(let j=-2;j<3;j++){
     const o=tool(new Parts(),j===1,q.kerf,true);
     o.position.set(j===1?-.0045:0,j===1||j===0?0:.041,j*.102);
     seat.root.add(o)
   }
   post.box(.045,.295,-.283,.119,.127,.472,iron);
   post.box(.094,.303,-.289,.024,.062,.469,alloy);
   post.soft(.057,.228,-.425,.201,.507,.153,slate);
   for(let i=-3;i<=3;i++)post.box(.164,.226+i*.051,-.417,.025,.037,.138,steel)
 }else{
   // Longitudinal carriage and radial slide, with a 12-station tool disc.
   post.soft(.497,.29,-.311,.666,.44,.197,slate);
   for(let k=0;k<5;k++)post.box(.419,.194+k*.05,-.201,.403,.032,.035,steel);
   seat.soft(.482,.262,-.008,.414,.375,.445,iron);
   seat.tube(.354,.281,0,.443,.28,steel,'x');
   const disk=new Parts();
   disk.tube(.211,0,0,.449,.104,iron,'x');
   disk.tube(.164,0,0,.361,.039,steel,'x');
   disk.tube(.134,0,0,.304,.046,slate,'x');
   disk.tube(.109,0,0,.211,.015,alloy,'x');
   flange(disk,.102,.088,8,.86,-1);
   for(let j=0;j<12;j++){
     const a=tau*j/12;
     const holder=new Parts();
     holder.soft(.193,-.21,0,.124,.069,.084,steel);
     holder.box(.133,-.212,0,.025,.072,.067,iron);
     for(const d of [-1,1])holder.tube(.115,-.212,.022*d,.015,.012,carbon,'x');
     if(j===0||j===10){
       holder.box(.085,-.125,0,.149,.063,.059,iron);
       holder.box(.144,-.17,0,.072,.135,.06,iron);
       const cutter=tool(new Parts(),j===10,q.kerf,false);
       cutter.position.y=-.281;holder.root.add(cutter)
     }else if(j%2){
       holder.tube(.093,-.212,0,.048,.059,slate,'x');
       holder.tube(.052,-.212,0,.022,.041,alloy,'x');
       holder.tube(.029,-.212,0,.013,.028,steel,'x')
     }
     const block=holder.done();block.rotation.x=a;disk.root.add(block)
   }
   turret=disk.done();turret.position.y=.281;seat.root.add(turret)
 }
 const fixed=post.done(),moving=seat.done();head.add(fixed,moving);
 return {root:head,update(a){
   fixed.position.x=q.swiss?q.cut:a.z;
   moving.position.set(a.z+(q.swiss?a.shift*.0045:0),a.x,q.swiss?-.102*a.shift:0);
   if(turret)turret.rotation.x=a.index
 }}
}
// One persistent strip of rings. The last ring follows the insert instead
// of revealing a complete finished part at the start of the cycle.
function stock(q,color){
 const slices=48,rows=q.form.length+4,vertices=new Float32Array(rows*slices*3),normals=new Float32Array(vertices.length),indices=[];
 const g=new T.BufferGeometry(),cs=[],sn=[];
 for(let j=0;j<slices;j++){
   cs.push(Math.cos(tau*j/slices));sn.push(Math.sin(tau*j/slices));
   for(let i=0;i<rows-1;i++){
     const p=i*slices+j,n=i*slices+(j+1)%slices;
     indices.push(p,p+slices,n,n,p+slices,n+slices)
   }
 }
 g.setIndex(indices);g.setAttribute('position',new T.BufferAttribute(vertices,3).setUsage(T.DynamicDrawUsage));
 g.setAttribute('normal',new T.BufferAttribute(normals,3));
 g.boundingSphere=new T.Sphere(new T.Vector3(-q.length/2,0,0),q.length);
 const work=mesh(g,color,.64,.26);
 function ring(i,x,r,nx,nr){
   for(let j=0;j<slices;j++){
     const idx=3*(i*slices+j);
     vertices[idx]=x;vertices[idx+1]=r*cs[j];vertices[idx+2]=r*sn[j];
     if(nx!==undefined){
       normals[idx]=nx;normals[idx+1]=nr*cs[j];normals[idx+2]=nr*sn[j]
     }
   }
 }
 ring(0,0,0,1,0);ring(1,0,profile(q,0),1,0);
 q.form.forEach(([u],j)=>{
   const before=q.form[Math.max(0,j-1)],after=q.form[Math.min(q.form.length-1,j+1)];
   const a=Math.atan2((after[1]-before[1])*q.radius,(after[0]-before[0])*q.length);
   ring(j+2,-u*q.length,profile(q,u),Math.sin(a),Math.cos(a))
 });
 ring(rows-2,0,0,-1,0);ring(rows-1,0,0,-1,0);
 const root=new T.Group();
 // A brighter turned surface and a darker sawn end follow the workpiece.
 const finish=new Float32Array(rows*slices*3);
 for(let j=0;j<rows;j++){
   const machined=j>1&&j<rows-2;
   for(let i=0;i<slices;i++){
     const tone=machined?.97+.028*Math.sin(tau*i/slices):.77;
     finish.fill(tone,(j*slices+i)*3,(j*slices+i+1)*3)
   }
 }
 g.setAttribute('color',new T.BufferAttribute(finish,3));work.material.vertexColors=true;
 const stub=mesh(new T.CylinderGeometry(q.radius,q.radius,1,48).rotateZ(-Math.PI/2),color,.42,.46);
 stub.material.color.multiplyScalar(.74);
 const neck=mesh(new T.CylinderGeometry(q.radius,q.radius,q.kerf,48).rotateZ(-Math.PI/2),color,.55,.29);
 root.add(stub,neck,work);
 const left=q.swiss?-.236:-.441;
 let old=-1;
 return {root,update(a,angle){
   if(old!==a.feed){
     old=a.feed;
     for(let j=0;j<q.form.length;j++){
       const u=Math.min(a.feed,q.form[j][0]);
       ring(j+2,-u*q.length,profile(q,u))
     }
     ring(rows-2,-a.feed*q.length,a.radius);ring(rows-1,-a.feed*q.length,0);
     g.attributes.position.needsUpdate=true
   }
   work.rotation.x=angle;work.rotation.z=-a.fall*.028;
   const discharge=!a.detached?0:q.swiss?Math.max(0,(a.fall-.63)/.37):1-a.catchZ;
   const follow=discharge*discharge;
   work.position.set(a.xTip,-a.fall*a.fall*(.333-q.radius*.88)-follow*.047,a.fall*.033+.24*follow);
   work.visible=a.feed>0&&(!a.detached||discharge<.995);
   const end=a.detached?a.end:Math.max(a.end,q.cut+q.kerf*.5);
   const boundary=a.detached?end:Math.max(q.cut-q.kerf*.5,end-q.kerf);
   stub.position.x=(left+boundary)*.5;stub.scale.x=boundary-left;stub.rotation.x=angle;
   neck.position.x=end-q.kerf/2;neck.visible=!a.detached&&a.neck>0;
   neck.scale.y=neck.scale.z=a.neck/q.radius;neck.rotation.x=angle
 }}
}
function bed(q){
 const b=new Parts(),tray=new Parts(),w=q.swiss?1.941:2.857,d=q.swiss?.504:.765;
 b.soft(0,-.542,-.121,w,.164,2*d-.35,slate);
 for(let side of [-1,1]){
   b.box(0,-.44,side*.241,w,.025,.318,steel,side*-.54);
   b.box(0,-.386,side*.389,w,.017,.039,alloy);
   for(let k=0;k<9;k++)b.tube(w*(k-4)/10,-.37,side*.387,.018,.014,iron)
 }
 b.box(0,-.461,0,w,.014,.272,seal);
 for(let j=0;j<38;j++)b.box(w*(j-18.5)/38,-.446,0,w/42,.022,.224,iron);
 // Keep the opening below the cutoff clear, with ways behind the chute.
 const chute=q.swiss?.192:-.169,halfWidth=q.swiss?.17:.202;
 for(const side of [-1,1]){
   const edge=chute+side*halfWidth,span=w/2-side*edge;
   b.soft(edge+side*span/2,-.283,-.066,span,.06,.221,iron)
 }
 b.soft(0,-.283,-.289,w,.06,.184,iron);
 for(const z of [-.323,-.23])b.box(0,-.246,z,w-.024,.025,.039,alloy);
 const depth=q.swiss?.427:.691;
 for(let j=0;j<10;j++){
   const x=(j-4.5)*w/10;
   b.box(x,-.008,-depth,w/10-.002,q.swiss?.896:1.338,.054,steel);
   b.box(x-w/20+.016,-.008,-depth+.031,.025,q.swiss?.896:1.338,.017,alloy);
   for(const y of [-.21,.246,.344])b.tube(x+.069,y,.032-depth,.012,.013,iron,'z')
 }
 if(q.swiss){
   b.box(.57,.279,-.279,.655,.203,.17,slate);
   for(let i=0;i<4;i++){
     const x=.357+i*.138;
     b.tube(x,.266,-.186,.101,.047,steel,'z');
     b.tube(x,.266,-.148,.063,.041,carbon,'z');
     b.tube(x,.266,-.11,.029,.081,alloy,'z');
     b.tube(x,.266,-.054,.012,.049,iron,'z')
   }
 }else{
   b.box(.393,-.085,-.49,1.94,.568,.335,iron,.54);
   b.tube(.449,.42,-.54,.053,1.86,steel,'x');
   for(let j=0;j<13;j++)b.box(-.461+j*.155,.061,-.401,.121,.57,.051,steel,.53)
 }
 // A profiled receiving pan under the sub-spindle or extending catcher.
 const span=q.swiss?.318:.369;
 tray.box(0,-.358,.04,span,.022,.406,alloy,-.215);
 for(const a of [-1,1])tray.box(a*span/2,-.316,.04,.017,.11,.408,steel,-.215);
 tray.box(0,-.266,-.144,span,.123,.019,iron);
 tray.box(0,-.383,.265,span*.626,.041,.271,iron);
 for(let j=-3;j<=3;j++)tray.box(j*.034,-.356,.081,.011,.009,.256,iron,-.215);
 const pan=tray.done();b.root.add(pan);
 return {root:b.done(),update(a){
   pan.position.set(chute,0,q.swiss?0:.24*(1-a.catchZ)**2)
 }}
}
function spray(q,m){
 const root=new T.Group(),b=new Parts(),hose=new T.Group(),v=T.Vector3;
 const outlet=new v(q.swiss?.121:.146,.104,.119);
 const mount=new v(q.swiss?.103:.112,.232,.185);
 const aim=new v(.001,.002,.004);
 const path=new T.QuadraticBezierCurve3(mount,new v(.153,.159,.163),outlet);
 for(let i=0;i<8;i++){
   const p=path.getPoint(i/7);
   b.part('ball',p.x,p.y,p.z,.029,.029,.029,i===7?orange:blue)
 }
 b.beam([.052,mount.y,.046],mount.toArray(),.027,.032,iron);
 const tip=outlet.clone().lerp(aim,.134);
 b.beam(outlet.toArray(),tip.toArray(),.017,.017,orange);
 const jet=mesh(new T.TubeGeometry(new T.QuadraticBezierCurve3(tip,tip.clone().lerp(aim,.61).add(new v(0,.008,0)),aim),8,.0039,6,false),m.oil?0xfcbb57:0xc6f2ff,.02,.12);
 jet.material.transparent=true;jet.material.opacity=.67;jet.material.depthWrite=false;
 const mist=new T.InstancedMesh(new T.SphereGeometry(1,6,4),jet.material,28);
 mist.frustumCulled=false;mist.userData.own=true;
 const curl=new T.CatmullRomCurve3(Array.from({length:28},(_,j)=>new v(.0056*Math.sin(j*.549),j*.00054,.0056*Math.cos(j*.549))));
 const chips=new T.InstancedMesh(new T.TubeGeometry(curl,24,.0018,4,false),new T.MeshStandardMaterial({metalness:.48,roughness:.33,color:metals[m.material].metal}),11);
 chips.frustumCulled=false;chips.userData.own=true;
 const object=new T.Object3D();
 hose.add(b.done(),jet,mist,chips);root.rotation.x=q.tilt;root.add(hose);
 return {root,update(a,t,running){
   hose.position.set(a.z,a.x,0);
   chips.visible=mist.visible=jet.visible=a.contact&&running;
   if(!jet.visible)return;
   // Trajectories are time based, so a paused cycle also freezes the spray.
   for(const [group,droplet] of [[mist,true],[chips,false]]){
     for(let j=0;j<group.count;j++){
       const f=(t*(droplet?3.8:2.5)+j/group.count)%1,s=droplet?.0018+(.001*j)%.0011:.87+.22*Math.cos(j*13);
       object.position.set((.056+.124*Math.sin(j*13.22))*f,.006+.12*f-.535*f*f,(.144+.088*Math.cos(j*4.65))*f);
       object.rotation.set(j+t*4,j+t*22,t*11+j);
       object.scale.set(s,s*(droplet?2.8:1),s);object.updateMatrix();group.setMatrixAt(j,object.matrix)
     }
     group.instanceMatrix.needsUpdate=true
   }
 }}
}
export function turning(m){
 const root=new T.Group(),q={...turningSpec(m),grade:m.material};
 const frame=bed(q),main=spindle(q),work=stock(q,metals[m.material].metal),tool=tooling(q),coolant=spray(q,m),sub=q.swiss?receiver(q):null;
 if(!q.swiss)main.root.position.x=-.094;
 root.add(frame.root,main.root,work.root,tool.root,coolant.root);
 if(sub)root.add(sub.root);
 const centerline=new T.Group();centerline.add(...root.children.slice());centerline.position.y=cy;root.add(centerline);
 function update(phase,seconds,running){
   const a=pathAt(q,phase);
   // Spindle motion is slowed for readability. The chuck stops to refeed.
   const angle=q.swiss?seconds*tau*25/14:tau*20*Math.min(1,phase/.855);
   frame.update(a);main.update(a,angle);sub?.update(a,angle);tool.update(a);work.update(a,angle);coolant.update(a,seconds,running);
   return {stage:a.stage,axes:a.axes,contact:a.contact&&running}
 }
 update(0,0,false);
 return {root,update}
}
