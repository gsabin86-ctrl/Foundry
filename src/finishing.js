import * as T from 'three';
import {Parts} from './models.js';
import {steps} from './ops.mjs';

const black=0x10161c,seal=0x1a242d,graphite=0x303d4a,iron=0x4c5b69,steel=0x98a5af,
 silver=0xc6cfd3,ivory=0xf1f3ef,brass=0xd3a75c,orange=0xf57e24,blue=0x174faa;
const sides=[-1,1];
const glass=new T.MeshPhysicalMaterial({color:0x457987,metalness:.19,roughness:.13,clearcoat:.83,
 clearcoatRoughness:.11,transparent:true,opacity:.257,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
const guard=new T.MeshStandardMaterial({color:graphite,metalness:.27,roughness:.33});

function pane(b,x,y,z,w,h,angle=0){
 const panel=new T.Mesh(new T.PlaneGeometry(w,h),glass);
 panel.position.set(b.dx+x,y,b.dz+z);panel.rotation.y=angle;b.root.add(panel)
}

function latch(b,x,y,z){
 b.tube(x,y,z,.039,.014,iron,'z');
 b.box(x,y,z+.009,.008,.025,.005,black)
}

// Quick-change motor with a bolted flange and finned drive housing.
function motor(b,x,y,z){
 b.tube(x,y+.025,z,.208,.048,graphite);
 b.tube(x,y+.109,z,.149,.144,iron);
 for(let i=0;i<4;i++)b.tube(x,y+.058+i*.028,z,.17,.012,steel);
 b.tube(x,y+.182,z,.162,.029,graphite);
 b.tube(x,y+.198,z,.117,.006,black);
 for(let j=-2;j<=2;j++)b.box(x+j*.019,y+.204,z,.008,.008,.094,steel)
}

function blast(b){
 // Ceramic tips seated in rubber sleeves on a common pressure rail.
 b.tube(-.075,1.855,-.024,.083,.81,steel,'x');
 for(let j=-1;j<=1;j++){
   const x=-.075+j*.249,angle=j*.31;
   b.tube(x,1.855,-.024,.121,.078,graphite,'x');
   const nozzle=(offset,d,h,c)=>b.part('cyl',x-offset*Math.sin(angle),1.854-offset*Math.cos(angle),-.024,d,h,d,c,0,0,-angle);
   nozzle(.104,.078,.141,iron);nozzle(.176,.107,.044,brass);
   nozzle(.241,.089,.092,seal);nozzle(.311,.065,.066,steel);nozzle(.363,.046,.041,ivory);
   b.tube(x,1.936,-.024,.056,.125,black)
 }
 // Dust collector outlet and retaining bands.
 b.tube(.225,2.241,-.194,.324,.18,steel);
 for(const y of [2.175,2.306])b.tube(.225,y,-.194,.347,.019,iron);
 b.tube(.225,2.338,-.194,.286,.023,black);
 for(let j=-3;j<=3;j++)b.box(.225+.037*j,2.352,-.194,.014,.012,.261-Math.abs(j)*.028,steel)
}

function grind(b){
 // Expose only the working arc of the abrasive wheel below its hood.
 const x=-.063,y=1.532;
 b.fold(x,1.793,-.291,.377,.392,.212,graphite);
 b.tube(x,y,-.221,.294,.327,steel,'z');
 const wheel=new Parts();
 wheel.tube(0,0,.008,.421,.152,0xccc3ae,'z');
 wheel.tube(0,0,.096,.224,.042,steel,'z');
 wheel.tube(0,0,.124,.158,.033,iron,'z');
 wheel.tube(0,0,.15,.085,.025,silver,'z');
 for(let j=0;j<6;j++){
   const a=j*Math.PI/3;
   wheel.tube(.091*Math.cos(a),.091*Math.sin(a),.124,.018,.012,black,'z')
 }
 const hub=wheel.done();hub.position.set(x,y,0);
 hub.traverse(o=>o.castShadow=false);b.root.add(hub);
 b.root.spin=t=>hub.rotation.z=-t*143;
  const shape=new T.Shape();
 shape.absarc(0,0,.249,-.19,Math.PI+.19,false);
 shape.absarc(0,0,.222,Math.PI+.19,-.19,true);
 shape.closePath();
 const hood=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:.236,curveSegments:24,bevelSize:.003,bevelThickness:.003,bevelSegments:2}),guard);
 hood.position.set(b.dx+x,y,b.dz-.117);hood.castShadow=hood.receiveShadow=true;b.root.add(hood);
 for(const side of sides){
   b.box(x+side*.236,y-.041,.001,.038,.032,.246,0xffb517);
   b.tube(x+side*.111,1.867,-.105,.054,.243,silver)
 }
 for(let i=0;i<8;i++)b.part('ball',.242-i*i*.0019,1.683-i*.037,.093,.065,.066,.065,i===7?orange:blue);
 b.beam([.243,1.676,.094],[.243,1.676,-.333],.042,.045,iron);
 b.beam([.148,1.425,.094],[.1,1.377,.081],.029,.032,orange);
 motor(b,-.052,2.154,-.191)
}

function coat(b){
 // Twin spray guns face inwards from opposite sides of the carrier.
 b.tube(-.046,1.843,-.171,.067,.883,iron,'x');
 for(const side of sides){
   const x=-.052+side*.275;
   b.fold(x,1.83,-.129,.106,.135,.257,steel);
   b.tube(x,1.921,-.104,.034,.191,black);
   b.tube(x,1.804,.001,.108,.099,graphite,'z');
   for(const [r,d,h,c] of [[.051,.07,.109,steel],[.159,.099,.137,ivory],[.25,.081,.044,iron],[.291,.056,.04,brass],[.327,.024,.035,silver]]){
     b.part('cyl',x-side*r*.573,1.803-r*.819,.054,d,h,d,c,0,0,-side*.61)
   }
   b.tube(x,2.23,-.136,.184,.157,steel);
   b.tube(x,2.311,-.136,.202,.027,graphite);
   b.tube(x,2.339,-.136,.076,.039,brass);
   b.tube(x,2.341,-.054,.038,.155,iron,'z');
   b.tube(x,2.252,.02,.035,.192,iron)
 }
}

function deburr(b){
 const rotary=[];
 // Overlapping brush envelopes on staggered spindles.
 for(const side of sides){
   const x=-.054+side*.183,z=side*.082;
   b.tube(x,1.852,z,.172,.275,graphite);
   b.tube(x,1.717,z,.199,.064,steel);
   b.tube(x,1.64,z,.064,.147,silver);
   b.tube(x,1.564,z,.113,.058,iron);
   const brush=new Parts();
   brush.tube(0,1.517,0,.332,.058,steel);
   brush.tube(0,1.427,0,.294,.135,graphite);
   for(let i=0;i<38;i++){
     const a=i*Math.PI/19;
     brush.box(.151*Math.sin(a),1.421,.151*Math.cos(a),.021,.14,.024,i%2?iron:0x967857,-.096,a,0)
   }
   const roll=brush.done();roll.position.set(x,0,z);
   roll.traverse(o=>o.castShadow=false);b.root.add(roll);rotary.push(roll);
   motor(b,x,2.154,z)
 }
 b.root.spin=t=>rotary.forEach((roll,i)=>roll.rotation.y=t*(i?-88:88))
}

function wash(b){
 // Overhead spray bars with staggered fan jets and return filters.
 for(const side of sides){
   const z=.203*side;
   b.tube(0,1.725,z,.074,.99,steel,'x');
   for(const x of [-.415,.415]){
     b.tube(x,1.849,z,.054,.267,silver);
     b.tube(x,1.726,z,.106,.071,iron,'x')
   }
   for(let j=-2;j<=2;j++){
     const x=.154*j;
     b.tube(x,1.659,z,.059,.093,brass);
     b.tube(x,1.603,z,.086,.039,blue);
     b.part('cyl',x,1.566,z-.023*side,.044,.062,.044,orange,side*.629)
   }
   b.tube(.173*side,2.23,-.237,.129,.152,steel);
   b.tube(.173*side,2.306,-.237,.148,.032,blue)
 }
 b.tube(0,2.256,-.237,.049,.358,iron,'x');

}

const processes={blast,grind,coat,deburr,wash};
export function finishingStation(b,k,x,z,idx,staff,add,rear=false){
 const {abbr,color}=steps[k],skin=k==='wash'?steel:ivory;
 b.at(x,z);b.shadow(0,0,1.637,1.993);
 // Four corner uprights leave the centre open for the station fixture.
 b.fold(0,.114,0,1.011,.144,1.023,seal);
 b.fold(0,.464,0,1.082,.613,1.082,iron);
 b.fold(0,.761,0,1.108,.064,1.108,graphite);
 b.fold(0,.842,0,.553,.098,.525,iron);
 b.fold(0,.899,0,.512,.018,.484,steel);
 for(const d of sides)b.box(d*.194,.908,0,.019,.001,.481,graphite);
 for(const side of sides){
   const sx=side*.465;
   for(const dz of [-.469,.469]){
     b.tube(sx,.038,dz,.092,.068,black);
     b.fold(sx,1.366,dz,.141,1.237,.147,graphite);
     b.box(side*.539,1.405,dz,.013,1.226,.106,skin)
   }
   b.fold(0,.845,side*.472,1.086,.188,.139,skin);
   b.fold(.264*side,.444,.541,.519,.546,.043,skin);
   latch(b,.072*side,.645,.565);
   b.fold(side*.538,.452,0,.026,.526,.99,skin);
   b.fold(side*.492,1.328,0,.091,.073,.865,iron);
   pane(b,side*.516,1.667,0,.799,.608,side*Math.PI/2);
 }
 for(let j=0;j<6;j++)b.box(.292,.285+.04*j,.565,.321,.018,.007,iron);
 // When the operator works across the rail, the gripper enters
 // through a second shutter at the back, clear of the control panel.
 const hatch=rear?new Parts():null;
 if(hatch){
   b.fold(0,1.926,-.491,.838,.145,.091,steel);
   for(const d of sides)b.fold(.39*d,1.353,-.491,.068,1,.091,graphite);
   hatch.fold(0,1.389,-.551,.764,.946,.046,steel);
   hatch.box(0,.969,-.576,.743,.03,.009,color);
   for(const d of sides)hatch.box(.356*d,1.389,-.58,.034,.946,.016,iron)
 }else b.fold(0,1.426,-.491,.838,1.145,.091,steel);
 const frame=b,window=new Parts();
 b=window;
 b.fold(0,1.125,.518,1.082,.383,.082,skin);
 b.box(0,.962,.562,1.065,.029,.014,color);
 if(k!=='blast'){
   // Process plate and latch for access to the lower service panel.
   b.fold(.319,1.144,.562,.337,.114,.018,seal);
   b.box(.319,1.168,.574,.336,.04,.009,0xefac1d);
   b.sign(k==='wash'?'HOT WATER':k==='coat'?'SPRAY':k==='grind'?'WHEEL':'BRUSH',.319,1.168,.58,.23,.043,'#141b22','#efac1d');
   b.box(.318,1.124,.573,.21,.009,.008,silver);
   b.box(.293,1.104,.573,.16,.007,.008,silver);
   if(k!=='wash'){
     b.fold(-.218,1.142,.562,.462,.128,.018,steel);
     for(const end of [-1,1])b.fold(-.218+end*.152,1.14,.589,.052,.072,.059,graphite);
     b.tube(-.218,1.141,.617,.037,.341,seal,'x')
   }
 }
 b=frame;
 b.fold(0,2.043,0,1.099,.143,1.1,skin);
 b.fold(0,2.133,0,1.118,.04,1.12,graphite);
 b.fold(0,2.039,.553,1.102,.127,.027,graphite);
 b.box(-.487,2.04,.572,.046,.104,.012,color);
 b.sign((idx+1)+'  '+abbr,-.104,2.037,.57,.658,.119,'white','#303d4a');
 b.sign(abbr,0,2.157,.284,.852,.184,'white',color,0,true);
 // The narrow task light sits inside the reveal, below the roof.
 b.glow(-.086,1.956,.338,.668,.021,.058,0xe3f6ff);
 b.fold(-.501,1.641,.515,.081,.671,.091,skin);
 b.fold(.408,1.641,.515,.254,.671,.091,skin);
 b=window;
 pane(b,-.088,1.639,.517,.775,.675);
 for(const side of sides){
   b.box(-.088+side*.369,1.642,.535,.032,.674,.045,seal);
   b.box(-.088,1.642+side*.317,.535,.748,.036,.047,seal);
   b.box(-.088+side*.365,1.642,.559,.009,.617,.007,steel);
   b.soft(-.511,1.641+side*.232,.565,.064,.091,.044,iron);
   b.soft(.298,1.641+side*.174,.583,.043,.059,.089,seal)
 }
 b.tube(.298,1.641,.623,.029,.371,silver);
 // Glove ports and gauges move with the access door.
 if(k==='blast') for(const side of sides){
   const x=-.078+side*.195;
   for(const [z,d,c] of [[.569,.202,graphite],[.584,.18,steel],[.598,.153,black],[.607,.114,seal]])
     b.tube(x,1.155,z,d,.024,c,'z')
 }
 if(k==='wash'){
   b.fold(-.231,1.138,.561,.299,.184,.037,iron);
   for(const x of [-.302,-.16]){
     b.tube(x,1.139,.593,.108,.045,black,'z');
     b.tube(x,1.139,.619,.09,.012,ivory,'z');
     b.box(x,1.142,.628,.006,.059,.005,0xbf252a,0,0,x*7)
   }
 }
 b=frame;
 // Flush control fascia with a status strip, buttons and mushroom stop.
 b.fold(.416,1.642,.568,.187,.544,.039,graphite);
 b.box(.416,1.786,.59,.154,.154,.013,black);
 b.box(.416,1.785,.599,.13,.129,.005,0x23495c);
 for(let j=0;j<3;j++)b.glow(.401-.006*j,1.822-.034*j,.603,.086-.013*j,.011,.005,j===2?0x31cdad:0xabbecd);
 for(const s of sides)b.tube(.416+.043*s,1.618,.599,.044,.033,s>0?0x16ae78:steel,'z');
 b.tube(.416,1.477,.594,.093,.021,0xe8b01e,'z');
 b.tube(.416,1.477,.618,.059,.045,0xd52b32,'z');
 b.glow(.414,2.036,.571,.119,.023,.01,0x41c9a6);
 if(hatch)frame.root.add(window.done());
 const leaf=(hatch||window).done();leaf.position.set(x,0,z);add(leaf);
 const tool=new Parts();processes[k](tool);
 const head=tool.done();head.position.set(x,0,z);add(head);
 const nozzle=['wash','blast','coat'].includes(k);
 const mist=new Parts();
 if(nozzle)for(let i=0;i<113;i++){
    const a=i*2.39996,r=(i%13)*.014;
    mist.part('ball',Math.sin(a)*r,1.274+(i%21)*.008,Math.cos(a)*r*.59,.005,.015,.005,k==='coat'?0xe2bdf7:k==='wash'?0xd3eefe:0xe4c396)
 }
 const effect=mist.done();add(effect);effect.visible=false;
 if(staff){
   b.sign('OPERATOR',.276,2.039,.573,.316,.072,'#182432','#ffb22e');
   for(const side of sides){
     b.box(.283*side,.855,.666,.053,.089,.461,iron);
     b.box(.283*side,.904,.666,.041,.009,.461,silver);
     b.box(.284*side,.444,.802,.063,.839,.055,graphite)
   }
 }
 return {leaf,head,update(open,lift,phase){
    leaf.position.y=1.022*open;
    head.position.y=-lift;
    if(head.spin)head.spin(phase);
    effect.visible=nozzle&&lift>.005;
    effect.position.set(head.position.x+.021*Math.sin(phase*274),.012*Math.cos(phase*112),head.position.z)
 }}
}
