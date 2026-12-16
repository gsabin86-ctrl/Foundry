import {position as runTravel} from './turn-motion.mjs';
import {ease} from './transfer.mjs';
import {chapters} from './cut-time.mjs';
import {swissBed,swissReceiver,gangCarrier,mainCollet,guideBushing} from './swiss-hardware.js';
import {swissPartition,swissMount} from './swiss-enclosure.js';
import {rearCasting,rearPost,rearOutlet} from './rear-post.js';
import {groundMetal} from './finish.js';
import * as T from 'three';
import {Parts,revolve,flange,socket,coolantLine} from './turning-metal.js';
import {metals} from './ops.mjs';
import {pathAt,turningSpec,profile,turnSection,spindleAngle} from './turning-path.mjs';
import {turnAxes} from './turn-practice.mjs';
import {warmSpindle} from './spindle-warmup.mjs';
import {machineSize} from './sizes.mjs';
import {latheGeometry,latheChuck,spindleNose,latheTurret,latheSaddle,latheWays,rightSpindle} from './lathe-turret.js';

const steel=0x8b9ba5,alloy=0xc8d1d6,iron=0x485761,slate=0x313e48,carbon=0x15222c,
 seal=0x0b1419,white=0xe3e9e9,brass=0xd6a664;
const tau=2*Math.PI,cy=1.247;
function mesh(g,c,metalness=.54,roughness=.34){
 const mat=groundMetal(new T.MeshStandardMaterial({color:c,metalness,roughness}),true);
 const o=new T.Mesh(g,mat);o.userData.own=true;return o
}
function spindle(q,units,m,g){
 const b=new Parts(),slide=new Parts(),rotor=new Parts(),r=q.radius,guide=new Parts();
 if(q.swiss){
   // The guide stays on the frame. The main spindle and collet travel on Z.
   const {trim}=swissMount(m),motor=-.828+trim/2,length=.331-trim;
   for(const z of [-.121,.121]){
     b.box(-.706+trim/2,-.251,z,.697-trim,.031,.037,alloy);
     slide.box(motor,-.213,z,Math.min(.219,length-.012),.052,.071,iron)
   }
   b.tube(-.645+trim/2,-.232,0,.034,.682-trim,steel,'x');
   for(let x=-.372;x>=-.961+trim;x-=.021)b.tube(x,-.232,0,.041,.009,iron,'x');
   slide.soft(motor,-.036,0,length,.312,.347,white);
   slide.box(motor+.006,-.167,0,length-.005,.022,.382,steel);
   for(const x of [motor-length*.38,motor+length*.38])for(const y of [-.134,.068])socket(slide,x,y,.175,.014,'z');
   slide.tube(motor+.009,0,0,.318,length-.035,white,'x');
   for(let x=-.968+trim;x<Math.min(-.682,-.82+trim);x+=.023)slide.tube(x,0,0,.326,.011,steel,'x');
   slide.tube(-.659,0,0,.305,.043,slate,'x');
   revolve(slide,alloy,[[-.6435,.134],[-.6185,.134],[-.6185,.028],[-.6435,.028]]);
   flange(slide,-.616,.105,8,.8);
   slide.box(motor,-.042,.174,length-.027,.144,.032,slate);
   for(let j=0;j<5;j++)slide.box(motor,-.089+j*.024,.193,length-.05,.011,.008,carbon);
   mainCollet(rotor,q);
   // A fixed scale and pointer make the axial slide stroke legible.
   b.box(-.713+trim/2,-.226,.189,.612-trim,.045,.014,iron);
   b.box(-.713+trim/2,-.219,.197,.592-trim,.022,.004,alloy);
   for(let k=0;k<=(.576-trim)/.012;k++)b.box(-.423-k*.012,-.212,.2,.0015,k%5?.009:.017,.001,carbon);
   slide.box(motor,-.184,.19,.017,.054,.011,0xffae28);
   slide.box(motor,-.16,.195,.072,.014,.012,slate);
   b.soft(-.318,-.018,-.018,.101,.468,.432,slate);
   b.box(-.267,-.024,.007,.013,.439,.415,steel);
   b.box(-.318,-.26,-.018,.146,.044,.492,slate);
   b.soft(-.32,.005,.205,.098,.398,.029,iron);
   for(const y of [-.168,-.085,.084,.167])socket(b,-.319,y,.22,.019,'z');
   for(const z of [-.18,.18])for(const y of [-.2,.164])socket(b,-.26,y,z,.017);
   // The front face carries the bushing and the recessed Y2 bank.
   const opening=q.holding.guide.head*.0005+.002;
   revolve(b,iron,[[-.262,.182],[-.24,.182],[-.24,opening],[-.262,opening]]);
   flange(b,-.24,.153,12,.8);
   rearCasting(guide,q);
   guideBushing(guide,q);
 }else{
   b.soft(-.961,-.074,0,.726,.82,.823,white);
   b.soft(-.683,-.009,.413,.131,.65,.034,steel);
   for(let j=0;j<7;j++)socket(b,-.681,.262-j*.091,.43,.019,'z');
   // The A2 nose and bearing housing reach from the casting to the back
   // of the full-size chuck. Its jaw face stays at the programmed point.
   const jawFace=-.454+.185*units;
   spindleNose(b,g,jawFace-.026-g.body/1000,-.598)
 }
 const spinning=rotor.done(),grips=[];
 spinning.name='Main collet';
 if(!q.swiss){
   // Soft jaws bored to the bar. The jaw face is the old programmed face.
   const chuck=latheChuck(g,q.mm/2000);
   chuck.root.scale.setScalar(1/units);chuck.root.position.x=-.271;
   spinning.add(chuck.root);grips.push(...chuck.jaws)
 }
 slide.root.add(spinning);
 const carriage=slide.done();carriage.name='Headstock';
 if(q.swiss)b.root.add(carriage);
 else guide.root.add(carriage);
 return {root:b.done(),nose:guide.done(),update(a,angle){
   spinning.rotation.x=angle;carriage.position.x=q.swiss?a.head*units-.06:a.head-.094;
   for(const {jaw,dy,dz} of grips)jaw.position.set(0,.0024*dy*a.open,.0024*dz*a.open)
 }}
}
// Scene X points down the bar (Z1). Y1 is vertical and X1 cuts in from
// the far side of the guide. Each end tool starts at its left-facing lip.
const outlet={x:.205,y:.026,z:-.058};
function frontBlock(q){
 const b=new Parts(),x=q.drillZ-q.base,z=q.safe,y=q.frontOffset+q.frontPitch/2;
 const span=.205,mount=x+span+.028;
 // Split clamps on a common machined face, with a short cartridge for
 // each tool. The solid pin job leaves the axial sockets capped.
 b.fold(mount+.04,y,z,.082,.19,.106,iron);
 b.box(mount-.006,y,z,.015,.187,.102,steel);
 b.box(mount+.079,y,z,.009,.18,.089,slate);
 for(let j=0;j<2;j++){
   const level=q.frontOffset+j*q.frontPitch;
   if(j<q.axials){
     const cutter=endTool(q,j,span);
     cutter.position.set(x,level,z);
     if(q.ops[j].type==='bore'){
       // Orient the radial lip toward the X1 slide. Z1 alone feeds the part.
       cutter.rotation.x=-Math.PI/2;
       cutter.name='Front boring bar'
     }else cutter.name=j?'Front reamer':'Front drill';
     b.root.add(cutter);
     // Short oil outlets run down the far side of the split clamps.
     const h=level+outlet.y,d=z+outlet.z;
     b.tube(mount+.02,h,d,.025,.026,iron,'z');
     b.tube((outlet.x+mount+.02)/2,h,d,.012,mount+.02-outlet.x,brass,'x');
     b.tube(outlet.x+.008,h,d,.017,.016,steel,'x')
   }
   for(const [dx,dia,length,c] of [
     [-.018,.083,.013,carbon],[-.025,.077,.009,alloy],
     [-.033,.069,.01,iron],[-.039,.064,.004,steel]
   ])b.tube(mount+dx,level,z,dia,length,c,'x');
   if(j>=q.axials)b.tube(mount-.042,level,z,.053,.004,seal,'x');
   for(const d of [-1,1]){
     for(const e of [-1,1])socket(b,mount-.014,level+.034*d,z+e*.039,.011,'x',-1);
     b.box(mount+.038,level+.018*d,z+.055,.072,.032,.008,steel);
     socket(b,mount+.017,level+.018*d,z+.06,.012,'z');
     socket(b,mount+.059,level+.018*d,z+.06,.012,'z')
   }
   b.box(mount+.038,level,z+.054,.073,.004,.004,carbon);
   b.tube(mount+.085,level,z,.062,.012,steel,'x');
   b.tube(mount+.092,level,z,.048,.005,carbon,'x')
 }
 const block=b.done();block.name='Front tool block';return block
}

// The cross slide carries vertical ways. Only the gang travels on Y1.
// Its bridge reaches around the stock, leaving the subspindle independent.
function swissGang(q,seat){
 const saddle=new Parts(),z=q.safe,top=q.frontOffset+q.frontPitch+.091;
 const lift=q.holding.lift*q.scale,extension=lift?lift+.02:0;
 saddle.fold(.044,.039-extension/2,-.288,.106,.614+extension,.064,slate);
 for(const x of [.009,.077]){
   saddle.box(x,.039-extension/2,-.248,.022,.596+extension,.019,steel);
   saddle.box(x,.039-extension/2,-.239,.015,.581+extension,.005,alloy);
   for(let i=-Math.round(extension/.056);i<10;i++)socket(saddle,x,-.214+i*.056,-.235,.008,'z')
 }
 saddle.tube(.043,.039-extension/2,-.247,.019,.589+extension,iron);
 for(const y of [.015,.184])seat.box(.044,y,-.237,.099,.068,.033,iron);
 seat.fold(.044,.109+lift/2,-.198,.102,.466+lift,.061,steel);
 seat.box(.095,.105,-.196,.009,.437,.05,slate);
 for(let j=0;j<7;j++)socket(seat,.1,-.086+j*.064,-.196,.012);
 // Five radial stations machined into one vertical slide. Leave the
 // rough pocket capped for a job turned to size with just the profiler.
 const stations=[q.cutoff,q.cutoff-1,q.rougher?q.axials:null,null,null];
 for(const [j,station] of stations.entries()){
   const blade=j===0;
   const holder=station==null?blankPocket():tool(new Parts(),blade,q.kerf,true,false,j===2);
   holder.name=station==null?'Gang spare '+(j+1):blade?'Gang cutoff':j===2?'Gang rougher':'Gang profiling tool';
   holder.userData.pocket=j+1;
   holder.userData.tool=station;
   holder.rotation.x=-Math.PI/2;
   holder.position.set(blade?-q.kerf*.5:0,(j-1)*q.gangPitch,0);
   seat.root.add(holder)
 }
 // Carry the sockets over the work. The underside clears the full bar
 // even with the upper station on center. The rear post has its own ways.
 seat.box(.292,top-.036,z,.082,.023,.106,steel);
 seat.fold(.044,top,(z-.202)/2,.098,.055,z+.305,iron);
 seat.box(.044,top+.027,(z-.19)/2,.071,.006,z+.278,steel);
 seat.fold(.183,top,z,.319,.055,.107,iron);
 seat.box(.198,top+.028,z,.269,.006,.081,steel);
 seat.box(.196,top,z+.055,.283,.031,.006,slate);
 seat.box(.198,top,z+.059,.155,.009,.003,brass);
 for(const x of [.077,.312])for(const d of [-1,1])socket(seat,x,top+.031,z+d*.025,.014,'y');
 for(const x of [.077,.312])socket(seat,x,top,z+.059,.014,'z');
 for(const offset of [-.177,-.077,.023])socket(seat,.093,top,offset,.015);
 seat.root.add(frontBlock(q));
 const cross=saddle.done();cross.name='X1 saddle';return cross
}
function blankPocket(){
 const b=new Parts();
 b.fold(.021,.191,0,.057,.088,.069,iron);
 b.box(.052,.191,0,.012,.088,.073,steel);
 b.box(.023,.143,0,.043,.009,.044,carbon);
 b.fold(.023,.138,0,.034,.006,.035,slate);
 for(const y of [.169,.216]){
   socket(b,.023,y,.036,.014,'z');
   socket(b,.058,y,0,.014)
 }
 return b.done()
}
// A carbide nose at the tool origin. The same point drives the profile
// boundary, the oil stream target, the curl and the X readout.
function tool(b,blade,kerf,swiss,roller=false,rough=false){
 const reach=swiss?.194:.179;
 if(blade){
   b.box(0,.066,0,kerf*.8,.122,.039,steel);
   b.box(0,.006,-.007,kerf,.012,.016,0xfac048);
   b.box(0,.015,0,kerf*.9,.015,.041,iron);
   for(let i=0;i<3;i++)b.tube(kerf*.38,.055+i*.028,.002,.014,.002,carbon,'x');
   b.box(.017,.134,0,.048,.085,.047,slate)
 }else if(roller){
   b.soft(.003,.087,-.01,.024,.141,.029,iron);
   b.box(.005,.086,.006,.013,.111,.003,steel);
   b.beam([.001,.009,-.006],[.003,.046,-.012],.014,.014,slate);
   b.tube(0,.009,-.004,.018,.009,0xe5a137,'z');
   b.tube(0,.009,.001,.014,.002,0xffcf68,'z');
   socket(b,0,.009,.001,.005,'z')
 }else{
   b.soft(.021,.092,-.012,rough?.042:.033,.131,rough?.039:.033,rough?slate:iron);
   b.box(.022,.119,rough?.009:.006,rough?.036:.029,.074,.003,steel);
   b.beam([.016,.026,-.016],[.022,.053,-.013],rough?.032:.027,.028,slate);
   // Keep the carbide point on the spindle centre plane, with a narrow
   // ground land, gold coating, chipbreaker and clamping screw.
   // D-style roughing edge, V-style finishing edge. Both tips share
   // the same programmed Z1 so the finish starts at the same shoulder.
   const slim=swiss&&!rough;
   const diamond=slim?[[0,0],[.022,.026],[.025,.06],[.003,.034]]:
     rough?[[0,0],[.034,.0195],[.0375,.0585],[.0035,.039]]:
     [[0,0],[.029,.0165],[.032,.049],[.003,.0325]];
   const cx=diamond[2][0]/2,cy=diamond[2][1]/2;
   function insert(scale,depth,z,c){
     const shape=new T.Shape(diamond.map(([x,y])=>new T.Vector2(cx+(x-cx)*scale,cy+(y-cy)*scale)));
     const piece=mesh(new T.ExtrudeGeometry(shape,{depth,bevelSize:.00045,bevelThickness:.00038,bevelSegments:1}),c,.64,.255);
     piece.position.z=z;b.root.add(piece)
   }
   insert(1,.008,-.008,rough?0xc5cee1:0xefae39);
   insert(.78,.0008,.0001,rough?0x435268:0xb4761c);
   insert(.57,.001,.0007,rough?0x98a9bf:0xffc454);
   socket(b,cx,cy,.002,rough?.011:.009,'z')
 }
 b.box(.021,reach,0,.057,.093,.069,iron);
 b.box(.052,reach,0,.012,.092,.073,steel);
 for(const y of [reach-.025,reach+.025]){
   socket(b,.023,y,.036,.014,'z');
   socket(b,.058,y,0,.014)
 }
 return b.done()
}
// Helical flute relief and a ground cutting lip. The drills are held
// stationary. The rotating stock supplies cutting speed.
function twistDrill(radius,span,tint){
 const axial=56,radial=48,points=[],idx=[],colors=[];
 const gold=new T.Color(tint),bright=new T.Color(alloy),inside=new T.Color(steel);
 for(let i=0;i<=axial;i++){
   const x=i===0?0:radius*.31+(span-radius*.31)*(i-1)/(axial-1);
   for(let j=0;j<radial;j++){
     const phi=tau*j/radial-.52*x/radius;
     const u=j%(radial/2)/(radial/2);
     const rel=u<.58?Math.sqrt(Math.sin(Math.PI*u/.58)):0;
     const r=i?radius*(1-.43*rel):0;
     points.push(x,r*Math.cos(phi),r*Math.sin(phi));
     const c=i<2||u>.89?gold:rel>.21?inside:bright;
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
 const result=mesh(g,0xffffff,.67,.25);result.material.vertexColors=true;return result
}

function endTool(q,i,span){
 const b=new Parts(),op=q.ops[i],r=op.size*q.scale/2;
 const holder=Math.max(.029,r*1.16);
 // Keep the nut behind the entire programmed penetration.
 const shoulder=Math.max(q.length+q.kerf*1.5,span*.71);
 if(op.type==='bore'&&q.swiss){
   // Solid carbide micro bar. A 4 mm shank fits through the 5.4 mm
   // pre-drill. The leading point is at x=0, radius r in the tool frame.
   const shank=2*q.scale;
   revolve(b,steel,[[.005,0],[.005,shank*.65],[.013,shank],
      [shoulder,shank],[shoulder+.006,r]],28);
   const lip=[0,r,0],heel=[.017,.008,-.005],land=[.013,r-.002,0],root=[.004,.005,.003];
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute([...lip,...heel,...land,...land,...root,...lip,
     ...heel,...lip,...root,...land,...heel,...root],3));g.computeVertexNormals();
   const point=mesh(g,0xf4b444,.65,.18);point.name='Micro ID edge';
   point.material.side=T.DoubleSide;b.root.add(point)
 }else if(op.type==='bore'){
   const shank=.57*r;
   b.tube(shoulder/2+.01,.215*r,-.084*r,2*shank,shoulder+.013,steel,'x');
   b.box(.017,.586*r,-.163*r,.028,.619*r,.315*r,iron);
   const insert=toolTip(r);b.root.add(insert);
   socket(b,.013,r-.012,.002,.007,'z')
 }else if(op.type==='ream'){
   b.tube(shoulder/2+.002,0,0,r*1.568,shoulder+.004,steel,'x');
   revolve(b,alloy,[[shoulder*.74,r*.8],[shoulder*.68,r],[.002,r],[0,.92*r],[0,0]],6,6,.36);
   revolve(b,0xeeb449,[[.0026,r*1.002],[.002,r*1.002],[0,r*.92]],6,6,.36)
 }else b.root.add(twistDrill(r,shoulder+.004,op.type==='pilot'?0xabbdcb:0xe7a844));
 revolve(b,iron,[[span+.033,holder],[shoulder+.025,holder],[shoulder+.022,holder*.94],[shoulder+.013,holder*.94],[shoulder+.012,holder],[shoulder+.004,holder],[shoulder,holder*.85],[shoulder,r*.78]]);
 revolve(b,alloy,[[shoulder+.02,holder*.956],[shoulder+.016,holder*.956]],8,8,.108);
 for(let j=0;j<6;j++){
   const a=tau*j/6;
   b.box(shoulder+.008,holder*Math.cos(a),holder*Math.sin(a),.007,.002,.008,carbon,a)
 }
 return b.done()
}
function toolTip(r){
 const shape=new T.Shape([new T.Vector2(0,r),new T.Vector2(.026,r-.004),new T.Vector2(.025,r-.025),new T.Vector2(.003,r-.019)]);
 const tip=mesh(new T.ExtrudeGeometry(shape,{depth:.008,bevelEnabled:false}),0xffbc40,.62,.23);
 tip.position.z=-.008;return tip
}
function tooling(q,units,g){
 const head=new T.Group(),seat=new Parts();
 head.rotation.x=q.tilt;
 let turret,cross,fixed,lower,saddle;
 if(q.swiss){
   cross=swissGang(q,seat);head.add(cross);
   const carrier=gangCarrier();carrier.scale.setScalar(1/units);cross.add(carrier)
 }else{
   // A 12-station bolt-on turret on its X slide, carried by a Z saddle on
   // the slant-bed ways. Both are full size, built in metres.
   fixed=latheSaddle(g);fixed.scale.setScalar(1/units);head.add(fixed);
   const unit=latheTurret(q,g);unit.root.scale.setScalar(1/units);
   seat.root.add(unit.root);turret=unit.disk;
   if(q.twin){
     lower=latheTurret(q,g,true);saddle=latheSaddle(g);saddle.name='Lower Z saddle';
     for(const o of [lower.root,saddle]){
       o.rotation.z=Math.PI;o.scale.setScalar(1/units);head.add(o)
     }
   }
 }
 const moving=seat.done();head.add(moving);
 if(q.swiss)moving.name='Main gang';
 return {root:head,update(a){
   if(q.swiss){
     cross.position.set(q.base,0,-a.x);
     moving.position.set(q.base,a.gangY,-a.x)
   }else{
     // Z carries the cutting point of the tool on station. Its length
     // offset puts the turret face that far back from the point.
     const face=a.toolZ+a.reach;
     fixed.position.x=face;moving.position.set(face,a.toolX+g.station*q.scale,0);
     turret.rotation.x=a.index;
     if(lower){
       const face=a.lowerZ-q.reach[q.cutoff+1]*q.scale;
       saddle.position.x=face;
       lower.root.position.set(face,-a.lowerX-g.station*q.scale,0);
       lower.disk.rotation.x=a.lowerIndex
     }
   }
 }}
}
// Persistent rings allow the bore to advance and the OD to recede without
// allocating or disposing Three geometry on every frame. Shoulder normals
// are distinct from those on adjacent cylindrical and conical surfaces.
function sectionMesh(q,color,span){
 const slices=64,capacity=2*(q.form.length+16)*slices*3;
 const vertices=new Float32Array(capacity),normals=new Float32Array(capacity),indices=[];
 const g=new T.BufferGeometry(),cs=[],sn=[];
 for(let j=0;j<slices;j++){cs.push(Math.cos(tau*j/slices));sn.push(Math.sin(tau*j/slices))}
 for(let i=0;i<q.form.length+16;i++){
   for(let j=0;j<slices;j++){
     const p=i*2*slices+j,n=i*2*slices+(j+1)%slices;
     indices.push(p,p+slices,n,n,p+slices,n+slices)
   }
 }
 g.setIndex(indices);g.setAttribute('position',new T.BufferAttribute(vertices,3).setUsage(T.DynamicDrawUsage));
 g.setAttribute('normal',new T.BufferAttribute(normals,3).setUsage(T.DynamicDrawUsage));
 g.boundingSphere=new T.Sphere(new T.Vector3(-span/2,0,0),Math.hypot(span/2,q.radius));
 const work=mesh(g,color,.72,.255);
 const ring=(i,x,r,nx,nr)=>{
   for(let j=0;j<slices;j++){
     const k=3*(i*slices+j);
     vertices[k]=x;vertices[k+1]=r*cs[j];vertices[k+2]=r*sn[j];
     normals[k]=nx;normals[k+1]=nr*cs[j];normals[k+2]=nr*sn[j]
   }
 };
 return {work,shape(section){
   let i=0;
   for(let j=1;j<section.length;j++){
     const [x0,r0]=section[j-1],[x1,r1]=section[j];
     const d=Math.hypot(x1-x0,r1-r0);if(d<1e-10)continue;
     const nx=(r1-r0)/d,nr=(x0-x1)/d;
     ring(i++,x0,r0,nx,nr);ring(i++,x1,r1,nx,nr)
   }
   g.setDrawRange(0,i*3*slices);
   g.attributes.position.needsUpdate=g.attributes.normal.needsUpdate=true
 }}
}

function stock(q,color,units,offset){
 const root=new T.Group(),front=sectionMesh(q,color,q.length),rear=sectionMesh(q,color,.55/units);
 const work=front.work,stub=rear.work;
 work.name='Workpiece';stub.name='Feed stock';
 stub.material.color.multiplyScalar(.76);stub.material.roughness=.41;
 root.add(stub,work);
 // The full round stock ends at the back of the work, never inside the bore.
 let old;
 return {root,update(a,angle){
   if(!old||old.pass!==a.pass||old.swept!==a.swept||old.depth!==a.depth||old.prior!==a.prior||old.width!==a.width||old.backDepth!==a.backDepth||q.roller&&old.toolZ!==a.toolZ){
     front.shape(turnSection(q,a))
   }
   work.rotation.x=a.detached?a.subAngle:angle;work.rotation.z=-a.fall*.028;
   const follow=a.discharge;
   const y=q.swiss?-.326+q.radius-.047*follow:-(.333-q.radius*.88)-.047*follow;
   const z=q.swiss?a.receiveZ+.018*a.fall+.125*follow:.033*a.fall+(a.detached&&follow?a.catchTravel:0);
   // Leave the cutoff on the chute while the spindle returns home.
   // The external pickup receives its serial at the cycle boundary.
   work.position.set(a.xTip,a.fall*a.fall*y,z);
   const end=a.detached?a.end:a.xTip-q.length;
   const left=q.swiss?(-.598-offset)/units+a.head:(-.71-offset)/units;
   if(!old||old.head!==a.head||old.xTip!==a.xTip||old.feed!==a.feed||old.end!==a.end||old.neck!==a.neck||old.depth!==a.depth||old.prior!==a.prior||old.detached!==a.detached){
     const hole=a.point?Math.max(a.prior,a.width*Math.min(1,(a.depth-q.length)/a.point)):
       a.depth>=q.length?a.width:a.prior;
     rear.shape(a.detached?[[0,0],[0,q.radius],[left-end,q.radius]]:
       [[-q.kerf*.22,0],[-q.kerf*.22,hole],[0,hole],[0,a.neck],[-q.kerf,a.neck],[-q.kerf,q.radius],[left-end,q.radius]])
   }
   old=a;stub.position.x=end;stub.rotation.x=angle
 }}
}

function bed(q,units,offset,spec){
 // Fit the tray, splash panels and ways to the inside of each cabinet.
 // Keep the central conveyor and spindle coordinates fixed.
 const b=new Parts(),tray=new Parts(),rails=new Parts();
 const w=spec.w-.19,depth=spec.d/2-.106;
 if(!q.swiss){
   b.root.add(latheWays(q,spec));
   b.fold(0,-.619,0,w,.072,spec.d-.216,slate);
   b.box(0,-.571,0,w,.016,.25,iron);
   for(let i=0;i<36;i++)b.box((i-17.5)*w/36,-.559,0,w/36-.003,.01,.225,steel);
   for(let i=0;i<12;i++){
     const x=(i-5.5)*w/12;
     b.box(x,.09,-depth,w/12-.002,1.4,.042,steel);
     b.box(x,.004,-depth+.038,w/12-.014,1.16,.047,alloy)
   }
   for(const s of [-1,1]){
     b.fold(0,-.555,s*(depth*.5+.066),w,.023,depth-.126,steel,s<0?.09:-.09);
     b.fold(s*w/2,.07,0,.042,1.345,2*depth,steel)
   }
 }else{
   const edge=Math.min(.389,depth-.018),width=Math.min(.658,2*depth);
   b.soft(0,-.542,Math.max(-.121,width/2-depth),w,.164,width,slate);
   for(let side of [-1,1]){
     // Keep the underside of the parting holder clear at full Y1 travel.
     const slope=side<0?.36:.54;
     const shrink=.389-edge;
     b.box(0,-.44+shrink*.2,side*(.241-shrink/2),w,.025,.318-shrink/Math.cos(slope),steel,-side*slope);
     b.box(0,-.386,side*edge,w,.017,.039,alloy);
     for(let k=0;k<9;k++)b.tube(w*(k-4)/10,-.37,side*(edge-.002),.018,.014,iron)
   }
   b.box(0,-.461,0,w,.014,.272,seal);
   for(const side of [-1,1]){
     b.box(0,-.418,side*.134,w,.013,.024,slate);
     b.box(0,-.414,side*.135,w,.009,.019,alloy);
     for(let k=0;k<16;k++)socket(b,w*(k-7.5)/16,-.409,side*.133,.009,'y');
   }
   for(let j=0;j<38;j++)b.box(w*(j-18.5)/38,-.446,0,w/42,.022,.224,iron);
   // Keep the opening below the cutoff clear, with ways behind the chute.
   const chute=q.dropX+q.noseGrip-.057-q.length/2;
   b.soft((-w/2-.31)/2,-.283,-.066,w/2-.31,.06,.221,iron);
   // End the Swiss headstock ways before the downward Y1 stroke.
   const spanX=Math.min(.66,w/2-.31),mid=-.31-spanX/2;
   const way=Math.min(.289,depth-.094);
   b.soft(mid,-.283,-way,spanX,.06,.184,iron);
   for(const z of [-way-.034,-way+.059])b.box(mid,-.246,z,spanX-.024,.025,.039,alloy);
   for(let j=0;j<10;j++){
     const x=(j-4.5)*w/10;
     b.box(x,-.008,-depth,w/10-.002,.896,.054,steel);
     b.box(x-w/20+.016,-.008,-depth+.031,.025,.896,.017,alloy);
     for(const y of [-.21,.246,.344])b.tube(x+.069,y,.032-depth,.012,.013,iron,'z')
   }
   swissBed(b,-depth+.027,offset+chute*units)
 }
 const chuteX=q.swiss?q.dropX+q.noseGrip-.057-q.length/2:
   q.twin?q.subHome+q.noseGrip-42*q.scale-q.length/2:(q.front+q.base)/2;
 // A profiled receiving pan under the sub-spindle or extending catcher.
 const span=q.swiss?q.length+.051:q.length+12*q.scale;
 // Low lips clear the X2 carriage when Z2 returns to the casting.
 const lip=q.swiss?.046:0;
 tray.box(0,-.358,.04,span,.022,.406,alloy,-.215);
 for(const a of [-1,1])tray.box(a*span/2,-.316-lip/2,.04,.017,.11-lip,.408,steel,-.215);
 tray.box(0,-.266-lip*.75,-.144,span,.123-lip*.75,.019,iron);
 tray.box(0,-.203-lip*1.125,-.139,span+.018,.013,.032,steel);
 for(const dx of [-1,1]){
   tray.box(dx*span*.5,-.261-lip,.04,.024,.015,.415,alloy,-.215);
   socket(tray,dx*(span*.5-.023),-.22-lip,-.134,.013,'z');
 }
 for(let k=0;k<10;k++)tray.box((k-4.5)*span*.09,-.271-lip*.75,-.133,.009,.067,.003,carbon);
 tray.box(0,-.383,.265,span*.626,.041,.271,iron);
 for(let j=-3;j<=3;j++)tray.box(j*span*.122,-.356,.081,.011,.009,.256,iron,-.215);
 const pan=tray.done();pan.name='Parts chute';rails.root.add(pan);
 if(q.swiss)pan.scale.z=.54;
 else{
   // A telescoping catch slide returns under the sill, outside the
   // spinning jaws. The moving tray and loose part share its stroke.
   const x=offset+units*chuteX;
   b.fold(x,-.088,.425,.077,.059,.208,slate);
   b.fold(x,-.087,.335,.085,.065,.017,iron);
   // Carry the slide off the outfeed side, above the chip trough.
   const run=w/2-x;
   b.fold(x+run/2,-.145,.47,run,.092,.148,iron);
   b.box(x+run/2,-.094,.47,run,.011,.127,steel);
   for(const side of [-1,1])b.fold(x+run/2,-.08,.47+side*.068,run,.042,.009,alloy);
   for(let i=0;i<14;i++){
     const u=x+run*(i+.5)/14;
     b.box(u,-.087,.47,run/14-.002,.009,.113,slate);
     socket(b,u,-.137,.544,.009,'z')
   }
   b.fold(x,-.114,.47,.114,.048,.172,iron);
   for(const s of [-1,1]){
     b.box(x+s*.025,-.059,.432,.01,.007,.18,steel);
     tray.tube(s*.043,-.401,1.17,.053,1.956,steel,'z')
   }
   tray.box(0,-.4,.232,.138,.087,.115,iron)
 }
 return {root:b.done(),rails:rails.done(),update(a){
   pan.position.set(chuteX,q.swiss?.02:0,q.swiss?q.dropZ:a.catchTravel)
 }}
}
function spray(q,m){
 const root=new T.Group(),b=new Parts(),hose=new T.Group(),v=T.Vector3;
 const aim=new v(.001,.002,.004);
 let path;
 if(q.swiss){
   // The oil line is fixed to the guide support, clear of the gang.
   aim.set(q.base,0,0);
   path=new T.CubicBezierCurve3(new v(-.202,.211,.153),new v(-.158,.211,.158),new v(-.164,.147,.161),new v(-.184,.096,.101));
   b.tube(-.238,.211,.153,.047,.017,slate,'x');
   b.tube(-.216,.211,.153,.04,.032,brass,'x')
 }else{
   // A short articulated line from the coolant block on the turret face,
   // aimed at the insert. Millimetres from the face, on the station plane.
   const s=q.scale;
   aim.set(-26*s+.001,.002,.004);
   path=new T.CatmullRomCurve3([new v(-13*s,46*s,-36*s),new v(-16*s,36*s,-30*s),new v(-19*s,24*s,-22*s),new v(-21*s,14*s,-14*s)])
 }
 const tip=coolantLine(b,path,aim,q.swiss?9:24);
 const jet=mesh(new T.TubeGeometry(new T.QuadraticBezierCurve3(tip,tip.clone().lerp(aim,.61).add(new v(0,.008,0)),aim),9,.0037,8,false),m.oil?0xffd371:0xe2f7ff,.02,.12);
 jet.material.transparent=true;jet.material.opacity=.67;jet.material.depthWrite=false;
 const boreJet=new T.Mesh(new T.CylinderGeometry(.0037,.0037,1,8),jet.material);
 boreJet.userData.own=true;
 const backJet=q.edge?new T.Mesh(new T.CylinderGeometry(.002,.002,1,7),jet.material):null;
 if(backJet){backJet.userData.own=true;root.add(backJet)}
 const drops=81,curls=11;
 const mist=new T.InstancedMesh(new T.SphereGeometry(1,6,4),jet.material,drops);
 mist.frustumCulled=false;mist.userData.own=true;
 const curl=new T.CatmullRomCurve3(Array.from({length:28},(_,j)=>new v(.0056*Math.sin(j*.549),j*.00054,.0056*Math.cos(j*.549))));
 const chips=new T.InstancedMesh(new T.TubeGeometry(curl,28,.0013,5,false),new T.MeshStandardMaterial({metalness:.69,roughness:.27,color:metals[m.material].metal}),curls);
 chips.frustumCulled=false;chips.userData.own=true;
 const object=new T.Object3D(),up=new v(0,1,0),direction=new v();
 // A few residual curls in the chip trough match the alloy being turned.
 const swarf=new T.InstancedMesh(chips.geometry.clone(),chips.material.clone(),57);
 swarf.userData.own=true;
 for(let i=0;i<swarf.count;i++){
   object.position.set(q.cut+.17*Math.cos(i*21.3),-.426+.008*Math.sin(i*137),.1*Math.sin(i*13.6));
   object.rotation.set(i,3*i,-i*4.53);object.scale.setScalar(.66+(i%8)/12);
   object.updateMatrix();swarf.setMatrixAt(i,object.matrix)
 }
 hose.add(b.done(),jet,boreJet);hose.rotation.x=q.tilt;root.add(hose,mist,chips,swarf);
 const ca=Math.cos(q.tilt),sa=Math.sin(q.tilt);
 // On either front station the selected lip is on center when oil flows.
 const socketTip=new v(q.base+outlet.x,outlet.y,outlet.z);
 return {root,swarf,update(a,t,running,phase){
   // Direct coolant at the bore entrance; chips break free at the face.
   const face=a.xTip;
   const x=a.axial?Math.max(a.x,a.width):a.x,z=q.swiss?a.z:a.z+a.reach;
   if(!q.swiss){
     hose.position.set(z,a.x*ca,a.x*sa);
     // Axial tools have their own coolant ports. An OD line swings
     // away with the holder when another station is selected.
     hose.visible=!a.axial&&!a.back&&a.contact
   }
   // Use a narrow, direct jet at the insert for roughing and cutoff.
   const direct=a.pressure==='external';
   jet.visible=a.contact&&running&&!q.swiss&&!a.axial&&!a.back&&!direct;
   boreJet.visible=a.contact&&running&&!a.back&&(q.swiss||a.axial||direct);
   if(boreJet.visible){
     const source=q.swiss&&a.axial?socketTip:tip;
     if(!q.swiss&&direct)direction.copy(aim);
     else if(!q.swiss)direction.set(face-z+.002,a.width-x,.003);
     else if(a.axial){
       socketTip.z=outlet.z+q.safe-a.x;
       if(q.ops[a.toolIndex].type==='bore')direction.set(face+.002,0,-a.width);
       else direction.set(face+.002,a.width,-.006)
     }
     else direction.set(a.z,0,-a.x);
     direction.sub(source);
     boreJet.position.copy(source).addScaledVector(direction,.5);
     const width=direct?.65:1;
     boreJet.scale.set(width,direction.length(),width);
     boreJet.quaternion.setFromUnitVectors(up,direction.normalize())
   }
   if(backJet){
     backJet.visible=a.back&&running;
     if(backJet.visible){
       const {x,y,z}=q.twin?{x:a.lowerZ-.082,y:-.115,z:.042}:rearOutlet;
       direction.set(a.xTip-q.length-x,q.bore+a.backDepth-y,-z);
       backJet.position.set(x,y,a.subY+z).addScaledVector(direction,.5);
       backJet.scale.y=direction.length();
       backJet.quaternion.setFromUnitVectors(up,direction.normalize())
     }
   }
   // Sample the emission point at birth, so a retraction or turret index
   // can't drag already airborne chips along with the tool. Gravity remains
   // vertical even on the inclined bed.
   for(const [group,droplet] of [[mist,true],[chips,false]]){
     const rate=droplet?4.3:2.5,age=1/(q.duration*rate);
     group.visible=running&&(a.contact||pathAt(q,phase-age).contact);
     if(!group.visible)continue;
     const count=droplet?drops:curls;
     let emitted=0;
     for(let j=0;j<count;j++){
       const f=(t*rate+j/count)%1,s=droplet?.0011+.0011*(j%8)/7:.88+.27*Math.cos(j*13);
       const origin=pathAt(q,phase-f*age);
       if(!origin.contact)continue;
       const vx=.036+.125*Math.sin(j*13.22),vy=.092+.074*Math.cos(j*4),vz=.17+.114*Math.cos(j*4.65);
       const lip=origin.back?q.bore:origin.axial?origin.width:origin.x;
       const edge=origin.back?origin.xTip-q.length:origin.axial?origin.xTip:origin.z;
       const radial=q.swiss&&!origin.back&&(!origin.axial||q.ops[origin.toolIndex].type==='bore');
       object.position.set(edge+vx*f,(radial?0:lip*ca)+.004+vy*f-.6*f*f,
         (radial?-lip:lip*sa)+vz*f+(origin.back?origin.subY:0));
       if(droplet){
         // Return flow emerges around the drill, along the spindle
         // axis. On a Swiss the face advances, not the drill.
         if(origin.pressure==='through'&&j%2===0){
           const dy=Math.cos(j*2.4),dz=Math.sin(j*2.4),r=lip+.18*f;
           object.position.set(edge+.32*f,dy*r-.6*f*f,dz*r);
           direction.set(.32,dy*.18-1.2*f,dz*.18)
         }else direction.set(vx,vy-1.2*f,vz);
         object.quaternion.setFromUnitVectors(up,direction.normalize())
       }else object.rotation.set(j+t*4,j+t*22,t*11+j);
       object.scale.set(s,s*(droplet?1.85+f*1.8:1),s);object.updateMatrix();group.setMatrixAt(emitted++,object.matrix)
     }
     group.count=emitted;group.instanceMatrix.needsUpdate=true
   }
 }}
}
// Look past the near-side rear tooling into the guide. Follow X2 only
// inside the isolated cycle preview. The shop camera remains independent.
function swissCamera(q,phase){
 const t=phase*q.duration;
 const od=ease(t,q.select.end-.52,q.select.end+.19)-ease(t,q.collect.start-.4,q.part.start);
 const rear=ease(t,q.pull.start-.23,q.cross.end)-ease(t,q.reset.start-.52,q.reset.end);
 const eject=ease(t,q.open.start-.7,q.eject.end)-ease(t,q.reset.start-.52,q.reset.end);
 const near=q.rear?ease(t,q.cross.start-.18,q.rear.chamfer.start)-ease(t,q.rear.retract.start,q.open.end):0;
 // Look across the gap between the two faces at pickup so the larger
 // spindle nose leaves the short bushing visible through parting.
 const pickup=Math.min(1,q.holding.lift/12.5)*(ease(t,q.collect.start-.56,q.collect.end)-ease(t,q.part.end,q.cross.end));
 const target=q.rear?q.rearTool.z:q.dropZ;
 return {inside:true,x:-.10-.017*od+.337*rear-.205*near+.055*eject,z:target*rear+(q.dropZ-target)*eject,
   tilt:.069+.244*od-.11*rear,yaw:-.149-.06*od-.051*rear-.17*pickup,height:.675-.204*od-.101*rear+.18*eject}
}
export function turning(m){
 const root=new T.Group(),q=turningSpec(m);
 // Convert programmed tool and material coordinates to metres at the
 // guide. The Swiss bed, carriage and spindle housing are already metric.
 const units=.001/q.scale,offset=q.swiss?-.24*(1-units):-.548+.55*units;
 const g=q.swiss?null:latheGeometry[machineSize(m).id];
 const frame=bed(q,units,offset,machineSize(m)),main=spindle(q,units,m,g),work=stock(q,metals[m.material].metal,units,offset);
 const tool=tooling(q,units,g),coolant=spray(q,m),sub=q.swiss?swissReceiver(q,profile(q,.09),units,offset):null;
 const right=q.twin?rightSpindle(q,g,profile(q,.09)*units):null;
 if(!q.swiss)main.root.position.x=-.094;
 const cutting=new T.Group(),centerline=new T.Group();
 cutting.name='Turning mechanism';cutting.position.x=offset;cutting.scale.setScalar(units);
 cutting.add(frame.rails,main.nose,work.root,tool.root,coolant.root);
 centerline.add(frame.root,main.root,coolant.swarf,cutting);
 centerline.position.y=cy;root.add(centerline);
 const rear=q.swiss?rearPost(q):null;
 if(sub){centerline.add(sub.root);cutting.add(rear.root)}
 if(right){right.root.scale.setScalar(1/units);cutting.add(right.root)}
 const partition=q.swiss?swissPartition(m,centerline):null;
 function update(phase,seconds,running,warmElapsed=null,practicePose=null){
   const a=practicePose?{...practicePose}:pathAt(q,phase);
   const warm=warmElapsed==null?null:warmSpindle(warmElapsed);
   if(warm){
     // Park the cutting slides without rewinding the turned profile or
     // advancing the bar. Clear rear tooling with the part still gripped.
     running=false;
     a.x=q.safe;a.z=q.swiss?q.base:q.front+.05;a.gangY=a.index=a.open=0;
     a.axes={X:2*a.x/q.scale,Z:(a.z-q.front)/q.scale};
     if(!q.swiss){
       a.toolX=a.x;a.toolZ=a.z;a.index=-(q.axials*Math.PI/3);a.reach=q.reach[0]*q.scale;
       if(q.twin){
         const parked=pathAt(q,0);
         a.lowerX=parked.lowerX;a.lowerZ=parked.lowerZ;a.lowerIndex=0;
         if(a.detached&&a.grip)a.xTip+=q.subHome-a.chuck;
         a.chuck=q.subHome;
         if(!a.detached)a.grip=0;
         a.axes=parked.axes
       }
     }
     if(q.swiss){
       if(a.detached&&a.grip){
         a.xTip+=q.dropX-a.chuck;
         a.chuck=q.dropX
       }
       if(!a.detached||a.grip)a.subAngle+=warm.angle
     }
     a.stage='Spindle warm-up';a.contact=a.back=a.axial=false;
     a.sfm=a.mrr=a.docMM=0
   }
   partition?.update(a.head*units);
   let angle;
   if(practicePose){
     // A feed hold can keep the active spindle rotating independently of
     // path time. Match both chucks during transfer, then follow the part.
     angle=a.onSub?a.mainSpin:a.spin;
     if(a.onSub)a.subAngle=a.spin;
     else if(a.pickup||a.grip)a.subAngle+=a.spin-a.mainSpin
   }else angle=spindleAngle(q,phase)+(warm?.angle||0);
   frame.update(a);main.update(a,angle);sub?.update(a);right?.update(a);rear?.update(a);tool.update(a);work.update(a,angle);
   coolant.update(a,seconds,running&&(!practicePose||a.contact),phase);
   if(practicePose)return practicePose;
   const axes=turnAxes(q,a);
   const result={stage:a.stage,axes,contact:a.contact&&running,pressure:running&&a.contact?a.pressure:null,tool:a.tool,toolIndex:a.toolIndex,
     turning:true,sfm:a.sfm,mrr:a.mrr,ipr:running?a.ipr:0,ipm:running?a.ipm:0,rapid:running&&a.rapid,rapidAxis:a.rapidAxis,
     rapidIPM:a.rapidIPM,docMM:a.docMM,section:a.section,sections:a.sections,direct:a.direct,supportMM:a.supportMM,
     feedRate:running?a.feedRate:0,rpm:warm?Math.round(warm.rpm):running?a.rpm:0};
   if(running&&a.contact)result.caption=a.back?'Back work':'Cutting';
   return result
 }
 update(0,0,false);
 function camera(phase,gang=false){
   if(!q.swiss){
     if(gang)return {inside:true,x:q.twin?-.061:-.245,y:cy+(q.twin?-.024:.182),
       z:0,height:q.twin?1.40:.87,yaw:q.twin?-.12:-.61,tilt:q.twin?.60:.35};
     // Travel with this one part. Blend to the opposite angle to see
     // the rear countersink and ease home as the catcher withdraws.
     const t=phase*q.duration;
     const right=q.twin?runTravel(t,q.separate)-ease(t,q.send.start,q.send.end):0;
     const handoff=q.twin?ease(t,q.pick.start,q.pick.end)-ease(t,q.rear.index.start,q.rear.index.end):0;
     return {inside:true,x:offset+units*(q.front-q.length/2+(q.subHome-q.front+q.noseGrip)*right)-.012*right+.01,
       y:cy+.019-.033*right,z:0,height:.267+.089*handoff+.102*right,
       yaw:-.11-.41*right,tilt:.043+.148*right}
   }
   const shot=gang?{inside:true,x:-.105,z:-.034,height:.485}:
     swissCamera(q,phase);
   return {...shot,x:offset+units*shot.x,y:cy+(gang?.015*units:0),z:units*shot.z,height:units*shot.height}
 }
 return {root,update,partition,duration:q.duration,chapters:chapters(q.blocks,q.duration),camera}
}
