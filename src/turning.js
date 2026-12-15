import {ease} from './transfer.mjs';
import {chapters} from './cut-time.mjs';
import {swissPartition} from './swiss-enclosure.js';
import {rearCasting,rearPost,rearOutlet} from './rear-post.js';
import {groundMetal} from './finish.js';
import * as T from 'three';
import {Parts,revolve,flange,socket,coolantLine} from './turning-metal.js';
import {metals} from './ops.mjs';
import {pathAt,turningSpec,profile,turnSection,spindleAngle} from './turning-path.mjs';
import {warmSpindle} from './spindle-warmup.mjs';

const steel=0x8b9ba5,alloy=0xc8d1d6,iron=0x485761,slate=0x313e48,carbon=0x15222c,
 seal=0x0b1419,white=0xe3e9e9,brass=0xd6a664;
const tau=2*Math.PI,cy=1.247;
function mesh(g,c,metalness=.54,roughness=.34){
 const mat=groundMetal(new T.MeshStandardMaterial({color:c,metalness,roughness}),true);
 const o=new T.Mesh(g,mat);o.userData.own=true;return o
}
function spindle(q,units){
 const b=new Parts(),slide=new Parts(),rotor=new Parts(),r=q.radius,guide=new Parts();
 if(q.swiss){
   // The guide stays on the frame. The main spindle and collet travel on Z.
   for(const z of [-.121,.121]){
     b.box(-.706,-.251,z,.697,.031,.037,alloy);
     slide.box(-.817,-.213,z,.219,.052,.071,iron)
   }
   b.tube(-.645,-.232,0,.034,.682,steel,'x');
   for(let k=0;k<29;k++)b.tube(-.96+k*.021,-.232,0,.041,.009,iron,'x');
   slide.soft(-.828,-.036,0,.331,.312,.347,white);
   slide.box(-.822,-.167,0,.326,.022,.382,steel);
   for(const x of [-.947,-.699])for(const y of [-.134,.068])socket(slide,x,y,.175,.014,'z');
   slide.tube(-.819,0,0,.318,.296,white,'x');
   for(let k=0;k<7;k++)slide.tube(-.968+k*.023,0,0,.326,.011,steel,'x');
   slide.tube(-.659,0,0,.305,.043,slate,'x');
   slide.tube(-.631,0,0,.268,.025,alloy,'x');
   flange(slide,-.616,.105,8,.8);
   slide.box(-.805,-.042,.174,.283,.144,.032,slate);
   for(let j=0;j<5;j++)slide.box(-.808,-.089+j*.024,.193,.211,.011,.008,carbon);
   revolve(rotor,alloy,[[-.62,.093],[-.586,.093],[-.58,.085],[-.572,.085],[-.569,.075],[-.545,.075],[-.538,.065],[-.538,r*units]]);
   flange(rotor,-.538,.055,8,.56);
   // A fixed scale and pointer make the axial slide stroke legible.
   b.box(-.713,-.226,.189,.612,.045,.014,iron);
   b.box(-.713,-.219,.197,.592,.022,.004,alloy);
   for(let k=0;k<=48;k++)b.box(-.999+k*.012,-.212,.2,.0015,k%5?.009:.017,.001,carbon);
   slide.box(-.774,-.184,.19,.017,.054,.011,0xffae28);
   slide.box(-.774,-.16,.195,.072,.014,.012,slate);
   b.soft(-.318,-.018,-.018,.101,.468,.432,slate);
   b.box(-.267,-.024,.007,.013,.439,.415,steel);
   b.box(-.318,-.26,-.018,.146,.044,.492,slate);
   b.soft(-.32,.005,.205,.098,.398,.029,iron);
   for(const y of [-.168,-.085,.084,.167])socket(b,-.319,y,.22,.019,'z');
   for(const z of [-.18,.18])for(const y of [-.2,.164])socket(b,-.26,y,z,.017);
   // The front face carries the bushing and the recessed Y2 bank.
   b.tube(-.251,0,0,.364,.022,iron,'x');
   flange(b,-.24,.153,12,.8);
   rearCasting(guide,q);
   revolve(guide,0xa9b5bf,[[-.266,.202],[-.227,.202],[-.225,.199],[-.225,.193],[-.204,.193],[-.199,.188],[-.199,.137],[-.202,.134],[-.202,.109]]);
   flange(guide,-.198,.161,12,1.15);
   guide.tube(-.197,0,0,.255,.013,carbon,'x');
   revolve(guide,steel,[[-.195,.122],[-.186,.122],[-.181,.117],[-.181,.096],[-.178,.093],[-.178,.084]]);
   flange(guide,-.18,.105,8,.68);
   guide.tube(-.18,0,0,.165,.018,seal,'x');
   revolve(guide,alloy,[[-.181,.083],[-.171,.081],[-.166,.075],[-.166,r+.004],[-.169,r],[-.184,r]],10,6,.068);
 }else{
   b.soft(-.961,-.074,0,.726,.82,.823,white);
   b.soft(-.683,-.009,.413,.131,.65,.034,steel);
   for(let j=0;j<7;j++)socket(b,-.681,.262-j*.091,.43,.019,'z');
   b.tube(-.638,0,0,.786,.196,slate,'x');
   revolve(b,steel,[[-.555,.388],[-.526,.388],[-.516,.375],[-.499,.375],[-.499,.37],[-.478,.37],[-.471,.364],[-.471,.352],[-.461,.352],[-.454,.346],[-.454,.308],[-.463,.298],[-.463,.263]]);
   flange(b,-.453,.326,16,1.5);
   b.tube(-.471,0,0,.596,.053,carbon,'x');
   revolve(rotor,0xabb3b7,[[-.456,.259],[-.446,.275],[-.433,.275],[-.432,.271],[-.424,.271],[-.423,.275],[-.366,.275],[-.363,.27],[-.355,.27],[-.343,.258],[-.343,.106],[-.346,.101],[-.346,.091],[-.344,.089],[-.344,r],[-.456,r]],80);
   for(const d of [.491,.479,.375,.305,.258])revolve(rotor,slate,[[-.342,d/2],[-.342,d/2+.0017]]);
   for(let i=0;i<3;i++){
     const a=tau*i/3+tau/6;
     for(let j=-1;j<=1;j++){
       const t=a+j*.336;
       socket(rotor,-.342,.216*Math.cos(t),.216*Math.sin(t),j?.024:.016)
     }
     socket(rotor,-.342,.133*Math.cos(a),.133*Math.sin(a),.014)
   }
   // The two clamping lands of each jaw move together when the bar advances.
   for(let i=0;i<3;i++){
     const a=i*tau/3;
     rotor.box(-.341,.165*Math.cos(a),.165*Math.sin(a),.012,.197,.082,slate,a)
   }
 }
 const spinning=rotor.done(),grips=[];
 spinning.name='Main collet';
 if(!q.swiss){
   for(let i=0;i<3;i++){
     const a=i*tau/3,jaws=new Parts();
     jaws.box(-.33,r+.097,0,.025,.193,.078,iron);
     jaws.soft(-.307,r+.081,0,.037,.166,.068,steel);
     jaws.box(-.285,r+.033,0,.028,.066,.062,alloy);
     jaws.box(-.282,r+.087,0,.015,.042,.063,steel);
     for(let j=0;j<9;j++)jaws.box(-.288,r+.102+j*.0072,0,.007,.004,.064,alloy);
     for(const dy of [.036,.132])socket(jaws,dy<.06?-.271:-.284,r+dy,0,.022);
     const jaw=jaws.done(),dy=Math.cos(a),dz=Math.sin(a);
     jaw.rotation.x=a;spinning.add(jaw);grips.push({jaw,dy,dz})
   }
 }
 slide.root.add(spinning);
 const carriage=slide.done();carriage.name='Headstock';
 if(q.swiss)b.root.add(carriage);
 else guide.root.add(carriage);
 return {root:b.done(),nose:guide.done(),update(a,angle){
   spinning.rotation.x=angle;carriage.position.x=q.swiss?a.head*units-.06:a.head-.094;
   for(const {jaw,dy,dz} of grips)jaw.position.set(0,.012*dy*a.open,.012*dz*a.open)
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
function swissGang(q,seat,post){
 const saddle=new Parts(),z=q.safe;
 post.fold(.044,.077,-.528,.12,.459,.122,slate);
 for(const y of [-.077,.235]){
   post.box(.044,y,-.467,.117,.078,.031,steel);
   saddle.box(.044,y,-.370,.098,.058,.166,iron);
   saddle.box(.045,y+.029,-.370,.069,.006,.163,steel)
 }
 saddle.fold(.044,.039,-.288,.106,.614,.064,slate);
 for(const x of [.009,.077]){
   saddle.box(x,.039,-.248,.022,.596,.019,steel);
   saddle.box(x,.039,-.239,.015,.581,.005,alloy);
   for(let i=0;i<10;i++)socket(saddle,x,-.214+i*.056,-.235,.008,'z')
 }
 saddle.tube(.043,.039,-.247,.019,.589,iron);
 for(const y of [.015,.184])seat.box(.044,y,-.237,.099,.068,.033,iron);
 seat.fold(.044,.109,-.198,.102,.466,.061,steel);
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
 const top=q.frontOffset+q.frontPitch+.091;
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
function receiver(q){
 const b=new Parts(),spin=new Parts(),nose=profile(q,.09);
 b.soft(.423,-.043,-.01,.345,.354,.396,white);
 b.box(.51,-.226,0,.188,.05,.43,slate);
 b.box(.498,-.194,0,.205,.023,.419,steel);
 const saddle=new Parts();
 // Keep the bridge behind the chute even at the shortest pickup.
 saddle.fold(.543,-.285,.146,.122,.049,.805,iron);
 for(const dx of [.509,.575]){
   saddle.box(dx,-.256,.146,.04,.014,.79,steel);
   for(let i=0;i<13;i++)socket(saddle,dx,-.25,-.209+i*.06,.009,'y')
 }
 const cross=saddle.done();cross.name='Z2 saddle';
 b.soft(.417,-.031,.188,.262,.244,.016,iron);
 for(const x of [.311,.525])for(const y of [.062,-.123])socket(b,x,y,.196,.017,'z');
 for(let j=0;j<5;j++)b.box(.412,-.087+j*.029,.196,.154,.012,.009,slate);
 b.tube(.334,0,0,.362,.198,white,'x');
 revolve(b,steel,[[.272,.185],[.224,.185],[.221,.179],[.206,.179],[.202,.171],[.202,.154],[.188,.154],[.183,.149],[.183,.11],[.189,.106]]);
 flange(b,.183,.129,10,1,-1);
 b.tube(.204,0,0,.209,.053,carbon,'x');
 revolve(spin,alloy,[[.184,.101],[.135,.101],[.131,.096],[.12,.096],[.115,.091],[.114,.086],[.105,.086],[.105,.064]]);
 flange(spin,.105,.074,6,.71,-1);
 spin.tube(.085,0,0,.121,.044,iron,'x');
 revolve(spin,steel,[[.096,.069],[.081,.069],[.074,.061],[.062,.061],[.062,.054],[.04,.054],[.036,.051],[.036,.043]]);
 revolve(spin,carbon,[[.077,.039],[.011,.039],[.011,nose+.003],[.077,nose+.003]]);
 const fingers=revolve(spin,alloy,[[.065,.044],[.029,.044],[.024,.048],[.01,.048],[0,.041],[0,nose+.003],[.002,nose],[.032,nose]],10,6,.083);
 const collet=spin.done();b.root.add(collet);
 const body=b.done(),root=new T.Group();
 body.name='X2 carriage';root.name='Subspindle';
 root.add(cross,body);
 return {root,update(a){
   root.position.x=a.chuck;body.position.z=a.subY;collet.rotation.x=a.subAngle;
   fingers.scale.y=fingers.scale.z=1+.086*(1-a.grip)
 }}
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
function tooling(q){
 const head=new T.Group(),seat=new Parts(),post=new Parts();
 head.rotation.x=q.tilt;
 let turret,cross;
 if(q.swiss){
   cross=swissGang(q,seat,post);head.add(cross)
 }else{
   // Longitudinal carriage and radial slide, with a 12-station tool disc.
   post.soft(.497,.29,-.311,.666,.44,.197,slate);
   for(let k=0;k<5;k++)post.box(.419,.194+k*.05,-.201,.403,.032,.035,steel);
   seat.soft(.515,.26,-.008,.387,.396,.445,white);
   seat.box(.548,.263,.215,.296,.324,.019,steel);
   seat.box(.548,.263,.227,.256,.299,.012,iron);
   for(let j=0;j<8;j++)seat.box(.549,.184+j*.022,.235,.167,.012,.009,carbon);
   for(const x of [.44,.654])for(const y of [.145,.379])socket(seat,x,y,.234,.016,'z');
   const hub=revolve(seat,steel,[[.422,.202],[.405,.226],[.361,.226],[.355,.233],[.332,.233],[.332,.225],[.293,.225],[.289,.22],[.289,.186]]);
   hub.position.y=.281;
   seat.tube(.284,.281,0,.363,.056,carbon,'x');
   for(let i=0;i<12;i++){
     const a=tau*(i+.5)/12;
     socket(seat,.289,.281+.203*Math.cos(a),.203*Math.sin(a),.014,'x',-1)
   }
   const disk=new Parts();
   const rim=revolve(disk,iron,[[.277,.196],[.267,.212],[.149,.212],[.136,.199],[.136,.158]],12);
   rim.rotation.x=tau/24;
   revolve(disk,steel,[[.142,.172],[.127,.172],[.122,.165],[.122,.149],[.129,.143],[.129,.119],[.112,.119],[.102,.108],[.102,0]]);
   flange(disk,.121,.157,12,1,-1);
   disk.tube(.1,0,0,.139,.009,iron,'x');
   disk.tube(.094,0,0,.059,.01,alloy,'x');
   flange(disk,.102,.088,8,.86,-1);
   for(let j=0;j<12;j++){
     const a=tau*j/12;
     const holder=new Parts();
     holder.soft(.204,-.211,0,.128,.038,.089,steel);
     holder.box(.203,-.23,0,.114,.008,.083,iron);
     holder.box(.131,-.211,0,.031,.07,.076,slate);
     for(const d of [-1,1]){
       socket(holder,.115,-.23,.024*d,.009,'x',-1);
       for(const x of [.161,.242])socket(holder,x,-.234,.028*d,.011,'y',-1)
     }
     holder.tube(.2,-.236,0,.044,.014,steel);
     holder.tube(.2,-.244,0,.026,.003,carbon);
     const drillIndex=q.axials-j/2;
     const axial=j%2===0&&drillIndex>=0&&drillIndex<q.axials;
     if(j===3||j===7){
       holder.tube(.2,-.258,0,.045,.031,iron);
       holder.tube(.2,-.282,0,.029,.021,alloy);
       holder.tube(.2,-.303,0,.012,.029,steel)
     }
     if(axial){
       const end=endTool(q,drillIndex,.179);
       end.position.y=-.281;holder.root.add(end);
       holder.soft(.22,-.264,0,.066,.104,.083,iron);
       for(const d of [-1,1])socket(holder,.224,-.318,.019*d,.014,'y',-1)
     }else if(j===0||j===10){
       holder.box(.085,-.125,0,.149,.063,.059,iron);
       holder.box(.144,-.17,0,.072,.135,.06,iron);
       const cutter=tool(new Parts(),j===10,q.kerf,false,q.roller);
       cutter.position.y=-.281;holder.root.add(cutter)
     }else if(j%2){
       holder.tube(.093,-.212,0,.049,.059,iron,'x');
       holder.tube(.071,-.212,0,.053,.007,steel,'x');
       holder.tube(.059,-.212,0,.044,.017,carbon,'x');
       holder.tube(.05,-.212,0,.027,.015,alloy,'x');
       const r=j%4===1?.016:.009;
       holder.tube(.027,-.212,0,r,.037,steel,'x');
       holder.tube(.009,-.212,0,r*.81,.007,brass,'x')
     }
     const block=holder.done();block.rotation.x=a;disk.root.add(block)
   }
   turret=disk.done();turret.position.y=.281;seat.root.add(turret)
 }
 const fixed=post.done(),moving=seat.done();head.add(fixed,moving);
 if(q.swiss)moving.name='Main gang';
 return {root:head,update(a){
   if(q.swiss){
     fixed.position.x=q.base;
     cross.position.set(q.base,0,-a.x);
     moving.position.set(q.base,a.gangY,-a.x)
   }else{
     fixed.position.x=a.z;moving.position.set(a.z,a.x,0);
     turret.rotation.x=a.index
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
   if(!old||old.pass!==a.pass||old.swept!==a.swept||old.depth!==a.depth||old.prior!==a.prior||old.width!==a.width||old.backDepth!==a.backDepth){
     front.shape(turnSection(q,a))
   }
   work.rotation.x=a.detached?a.subAngle:angle;work.rotation.z=-a.fall*.028;
   const follow=a.discharge;
   const y=q.swiss?-.326+q.radius-.047*follow:-(.333-q.radius*.88)-.047*follow;
   const z=q.swiss?a.receiveZ+.018*a.fall+.125*follow:.033*a.fall+.24*follow;
   // Leave the cutoff on the chute while the spindle returns home.
   // The external pickup receives its serial at the cycle boundary.
   work.position.set(a.xTip,a.fall*a.fall*y,z);
   const end=a.detached?a.end:a.xTip-q.length;
   const left=q.swiss?(-.598-offset)/units+a.head:-.475;
   if(!old||old.head!==a.head||old.xTip!==a.xTip||old.feed!==a.feed||old.end!==a.end||old.neck!==a.neck||old.depth!==a.depth||old.prior!==a.prior||old.detached!==a.detached){
     const hole=a.point?Math.max(a.prior,a.width*Math.min(1,(a.depth-q.length)/a.point)):
       a.depth>=q.length?a.width:a.prior;
     rear.shape(a.detached?[[0,0],[0,q.radius],[left-end,q.radius]]:
       [[-q.kerf*.22,0],[-q.kerf*.22,hole],[0,hole],[0,a.neck],[-q.kerf,a.neck],[-q.kerf,q.radius],[left-end,q.radius]])
   }
   old=a;stub.position.x=end;stub.rotation.x=angle
 }}
}

// The subspindle travels over the chip trough. Carry both Z2 ways on
// one shelf cast into the rear bulkhead, leaving the slats clear below.
function subspindleMount(b,units,offset,wall){
 const seat=-.3885*units,front=.495*units;
 const left=offset+.4*units,width=.595*units,x=left+width/2;
 const back=wall+.038,depth=front-back;
 b.fold(left+.106,-.161,wall+.016,.212,.296,.044,iron);
 for(const dx of [.018,.191])for(const h of [-.035,-.285])
   socket(b,left+dx,h,back,.017,'z');
 // A sloped rib under the overhang stops short of the conveyor.
 b.beam([left+.084,-.249,back],[left+.084,seat-.067,-.177],.127,.047,slate);
 b.fold(left+.084,seat-.051,(back-.149)/2,.168,.039,-.149-back,iron);
 b.fold(x,seat-.028,front-depth/2,width,.04,depth,iron);
 for(const z of [-.483,-.34,-.197])socket(b,left+.133,seat-.031,z,.014,'y');
 b.fold(x,seat-.004,front-.353*units,width,.008,.702*units,steel);
 b.fold(x,seat-.026,front+.001,width-.009,.027,.004,slate);
 for(const side of [-1,1])socket(b,x+side*(width/2-.014),seat-.026,front+.003,.008,'z')
}

function bed(q,units,offset){
 const b=new Parts(),tray=new Parts(),rails=new Parts(),w=q.swiss?1.941:2.857,d=q.swiss?.504:.765;
 b.soft(0,-.542,-.121,w,.164,2*d-.35,slate);
 for(let side of [-1,1]){
   // Keep the underside of the parting holder clear at full Y1 travel.
   const slope=q.swiss&&side<0?.36:.54;
   b.box(0,-.44,side*.241,w,.025,.318,steel,-side*slope);
   b.box(0,-.386,side*.389,w,.017,.039,alloy);
   for(let k=0;k<9;k++)b.tube(w*(k-4)/10,-.37,side*.387,.018,.014,iron)
 }
 b.box(0,-.461,0,w,.014,.272,seal);
 for(const side of [-1,1]){
   b.box(0,-.418,side*.134,w,.013,.024,slate);
   b.box(0,-.414,side*.135,w,.009,.019,alloy);
   for(let k=0;k<16;k++)socket(b,w*(k-7.5)/16,-.409,side*.133,.009,'y');
 }
 for(let j=0;j<38;j++)b.box(w*(j-18.5)/38,-.446,0,w/42,.022,.224,iron);
 // Keep the opening below the cutoff clear, with ways behind the chute.
 const chute=q.swiss?q.dropX+q.noseGrip-.057-q.length/2:-.169,halfWidth=q.swiss?.16:.202;
 for(const side of [-1,1]){
   if(q.swiss&&side>0)continue;
   const edge=q.swiss?-.185:chute+side*halfWidth,span=w/2-side*edge;
   b.soft(edge+side*span/2,-.283,-.066,span,.06,.221,iron)
 }
 // End the Swiss headstock ways before the downward Y1 stroke.
 const mid=q.swiss?-.578:0,spanX=q.swiss?.784:w;
 b.soft(mid,-.283,-.289,spanX,.06,.184,iron);
 for(const z of [-.323,-.23])b.box(mid,-.246,z,spanX-.024,.025,.039,alloy);
 const depth=q.swiss?.616:.691;
 for(let j=0;j<10;j++){
   const x=(j-4.5)*w/10;
   b.box(x,-.008,-depth,w/10-.002,q.swiss?.896:1.338,.054,steel);
   b.box(x-w/20+.016,-.008,-depth+.031,.025,q.swiss?.896:1.338,.017,alloy);
   for(const y of [-.21,.246,.344])b.tube(x+.069,y,.032-depth,.012,.013,iron,'z')
 }
 if(q.swiss){
   // Separate rear mounts for the X1 bridge and Z2 rails.
   b.fold(offset+.012,0,-.326,.084,.133,.484,iron);
   b.fold(offset+.012,0,-.101,.079,.113,.023,slate);
   subspindleMount(b,units,offset,-depth+.027);
   // Two Z2 rails beneath the travelling X2 saddle, behind the pan.
   for(const z of [-.17,.453]){
     rails.box(.697,-.353,z,.595,.071,.061,iron);
     rails.box(.697,-.313,z,.595,.011,.044,alloy);
     for(let i=0;i<11;i++)socket(rails,.43+i*.054,-.307,z,.008,'y')
   }
 }else{
   b.fold(offset+.116,.023,-.219,.312,.116,.237,iron,.1);
   b.box(offset+.116,.023,-.106,.308,.092,.027,steel,.1);
   b.box(.393,-.085,-.49,1.94,.568,.335,iron,.54);
   for(let j=0;j<15;j++){
     const x=-.403+j*.12,z=-.308-.002*j;
     b.box(x,-.064,z,.122,.39,.022,steel,-.48);
     b.box(x-.058,-.057,z+.013,.009,.39,.008,slate,-.48);
     b.box(x-.052,-.056,z+.017,.004,.39,.012,alloy,-.48)
   }
   b.box(.414,-.181,-.198,1.84,.041,.058,iron,-.48);
   b.box(.414,-.173,-.165,1.84,.035,.013,steel,-.48);
   for(let j=0;j<18;j++)socket(b,-.46+.104*j,-.171,-.158,.011,'z');
   b.tube(.449,.42,-.54,.053,1.86,steel,'x');
   for(let j=0;j<13;j++)b.box(-.461+j*.155,.061,-.401,.121,.57,.051,steel,.53)
 }
 // A profiled receiving pan under the sub-spindle or extending catcher.
 const span=q.swiss?q.length+.051:.369;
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
 return {root:b.done(),rails:rails.done(),update(a){
   pan.position.set(chute,q.swiss?.02:0,q.swiss?q.dropZ:.24*(1-a.catchZ)**2)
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
   // Route around the largest swept radius of the turret during indexing,
   // then return to the active station just ahead of the tool faces.
   b.tube(.364,.256,.285,.047,.143,steel,'z');
   b.tube(.364,.256,.353,.061,.026,slate,'z');
   b.tube(.349,.256,.359,.043,.05,brass,'x');
   path=new T.CatmullRomCurve3([new v(.327,.256,.359),new v(.115,.251,.366),new v(.006,.196,.335),new v(-.013,.107,.198),new v(-.012,.087,.123)])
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
   const x=a.axial?Math.max(a.x,a.width):a.x,z=a.axial&&!q.swiss?Math.max(face,a.z):a.z;
   if(!q.swiss)hose.position.set(z,x*ca,x*sa);
   // Use a narrow, direct jet at the insert for roughing and cutoff.
   const direct=a.pressure==='external';
   jet.visible=a.contact&&running&&!q.swiss&&!a.axial&&!direct;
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
       const {x,y,z}=rearOutlet;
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
 const target=q.rear?q.rearTool.z:q.dropZ;
 return {inside:true,x:-.10-.017*od+.337*rear-.205*near+.055*eject,z:target*rear+(q.dropZ-target)*eject,
   tilt:.069+.244*od-.11*rear,yaw:-.149-.06*od-.051*rear,height:.675-.204*od-.101*rear+.18*eject}
}
export function turning(m){
 const root=new T.Group(),q=turningSpec(m);
 // The cut, collet, gang, handoff and chute share one rigid calibration.
 // Anchor it on the full-size guide support or chuck mounting flange.
 const units=.001/q.scale,offset=q.swiss?-.24*(1-units):-.548+.55*units;
 const frame=bed(q,units,offset),main=spindle(q,units),work=stock(q,metals[m.material].metal,units,offset),tool=tooling(q),coolant=spray(q,m),sub=q.swiss?receiver(q):null;
 if(!q.swiss)main.root.position.x=-.094;
 const cutting=new T.Group(),centerline=new T.Group();
 cutting.name='Turning mechanism';cutting.position.x=offset;cutting.scale.setScalar(units);
 cutting.add(frame.rails,main.nose,work.root,tool.root,coolant.root);
 centerline.add(frame.root,main.root,coolant.swarf,cutting);
 centerline.position.y=cy;root.add(centerline);
 const rear=q.swiss?rearPost(q):null;
 if(sub)cutting.add(sub.root,rear.root);
 const partition=q.swiss?swissPartition(m,centerline):null;
 function update(phase,seconds,running,warmElapsed=null){
   const a=pathAt(q,phase);
   const warm=warmElapsed==null?null:warmSpindle(warmElapsed);
   if(warm){
     // Park the cutting slides without rewinding the turned profile or
     // advancing the bar. Clear rear tooling with the part still gripped.
     running=false;
     a.x=q.safe;a.z=q.swiss?q.base:q.front+.05;a.gangY=a.index=a.open=0;
     a.axes={X:2*a.x/q.scale,Z:(a.z-q.front)/q.scale};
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
   const angle=spindleAngle(q,phase)+(warm?.angle||0);
   frame.update(a);main.update(a,angle);sub?.update(a);rear?.update(a);tool.update(a);work.update(a,angle);coolant.update(a,seconds,running,phase);
   // Axis travels use the local machine origins. X1 reads diameter.
   const axes=q.swiss?{X1:2*a.x/q.scale,Y1:a.gangY/q.scale,Z1:-a.head/q.scale,X2:-a.subY/q.scale,
     Y2:a.backY/q.scale,Z2:(a.chuck-q.subHome)/q.scale}:a.axes;
   const result={stage:a.stage,axes,contact:a.contact&&running,pressure:running&&a.contact?a.pressure:null,tool:a.tool,toolIndex:a.toolIndex,
     turning:true,sfm:a.sfm,mrr:a.mrr,ipr:running?a.ipr:0,ipm:running?a.ipm:0,rapid:running&&a.rapid,rapidAxis:a.rapidAxis,
     rapidIPM:a.rapidIPM,docMM:a.docMM,section:a.section,sections:a.sections,direct:a.direct,supportMM:a.supportMM,
     feedRate:running?a.feedRate:0,rpm:warm?Math.round(warm.rpm):running?a.rpm:0};
   if(running&&a.contact)result.caption=a.back?'Back work':'Cutting';
   return result
 }
 update(0,0,false);
 function camera(phase,gang=false){
   const shot=gang?{inside:true,x:-.105,z:-.034,height:.485}:
     q.swiss?swissCamera(q,phase):{inside:true,x:(q.cut+q.front)/2,z:0,height:1.12};
   return {...shot,x:offset+units*shot.x,y:cy+(gang?.015*units:0),z:units*shot.z,height:units*shot.height}
 }
 return {root,update,partition,duration:q.duration,chapters:chapters(q.blocks,q.duration),camera}
}
