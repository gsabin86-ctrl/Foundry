import {Group} from 'three';
import {pickBox} from './picking.js';
import {Parts,textPlane} from './models.js';
import {center,fmt,ft,report} from './shop.mjs';
import {airX,airZ,servicePanel,servicePole,utilityPlan} from './utility-layout.mjs';

const ink=0x192b38,steel=0x637886,zinc=0xb9c7cf,casework=0xd5dfe4,brass=0xbc8447;
const amber=0xffa628,lilac=0xc48aff,blue=0x21baff,green=0x52facb,red=0xff4531;
const systems={
 three:{name:'3φ',color:amber,spine:.269,offset:1.197,height:4.384,front:3.404,header:1.444},
 single:{name:'1φ',color:lilac,spine:.539,offset:1.47,height:4.632,front:3.63,header:1.068},
 air:{name:'AIR',color:blue,spine:.809,offset:1.742,height:4.88,front:3.856,header:airZ}
};

// Outside service anchor and bundled drop, meter, low wall sleeve and
// incoming riser. These stay attached to the building with overlays off.
function incoming(b){
 const {x:post,z}=servicePole,x=1.182;
 b.fold(post,-.223,z+.132,1.473,.454,1.588,0x88939b);
 b.fold(post,.046,z,.894,.092,.892,steel);
 b.tube(post,.565,z,.366,.989,ink);
 b.tube(post,2.724,z,.186,5.422,steel);
 b.tube(post,5.45,z,.22,.076,zinc);
 for(const y of [.393,.697])b.tube(post,y,z,.371,.103,amber);
 b.box(post,5.19,z+.116,.585,.133,.105,ink);
 b.tube(post,5.187,z+.222,.124,.174,zinc,'z');
 // Wall brackets keep the mast proud of the metal siding.
 for(const y of [1.846,2.567,3.817]){
   b.box(x,y,-.223,.131,.059,.426,steel);
   b.tube(x,y,-.404,.167,.076,zinc)
 }
 b.tube(x,3.017,-.404,.118,2.996,steel);
 b.tube(x,4.474,-.404,.169,.075,ink);
 b.soft(x,4.531,-.447,.181,.082,.262,zinc);
 const point=u=>[x+(post-x)*u,4.506+.681*u-1.827*u*(1-u),-.506+(z+.806)*u];
 for(let i=0;i<24;i++){
   b.beam(point(i/24),point((i+1)/24),.072,.079,ink);
   if(i%6===1)b.beam(point(i/24),point((i+.392)/24),.078,.085,amber)
 }
 b.fold(x,1.366,-.284,.466,.567,.331,casework);
 b.tube(x,1.376,-.466,.307,.14,ink,'z');
 b.tube(x,1.376,-.532,.277,.044,zinc,'z');
 b.tube(x,1.376,-.567,.222,.046,steel,'z');
 b.sign('METER',x,1.156,-.456,.311,.064,'white','#19344a',Math.PI);
 b.tube(x,.675,-.401,.132,.923,steel);
 b.tube(x,.272,.044,.132,.933,steel,'z');
 b.tube(x,.272,.16,.212,.208,ink,'z');
 for(const k of [-.401,.49])b.part('ball',x,.272,k,.159,.159,.159,zinc);
 b.tube(x,.826,.49,.132,1.107,steel);
 for(const y of [.41,1.208]){
   b.box(x,y,.33,.134,.054,.338,ink);
   b.tube(x,y,.49,.173,.078,zinc)
 }
 b.fold(x,.85,.49,.285,.315,.223,ink);
 b.sign('LINE',x,.904,.604,.246,.079,'white','#192b38');
 b.glow(x,.764,.605,.215,.038,.017,amber);
 b.part('ball',x,1.378,.49,.159,.159,.159,zinc);
 b.tube(.969,1.378,.49,.132,.433,steel,'x');
 b.tube(.829,1.378,.49,.171,.087,zinc,'x')
}

export function switchboard(b,p,power,wall){
 const {x,z,w,h,d}=servicePanel(p);
 b.at(x,-p.depth*ft/2);incoming(b);
 b.at(x,z);
 for(const side of [-1,1]){
   b.box(side*.584,1.239,-.229,.098,1.926,.289,steel);
   for(const y of [.51,1.899])b.box(side*.584,y,-.265,.131,.095,.418,ink)
 }
 b.fold(0,1.232,0,w,1.856,d,steel);
 b.fold(0,1.232,.191,w-.036,1.803,.062,ink);
 b.sign('POWER    /    MAIN',0,2.003,.226,1.173,.173,'#f5f9ff','#192b38');
 for(const [i,side] of [-1,1].entries()){
   const cx=side*.365,net=i?systems.single:systems.three,c=net.color;
   const [,used,limit]=power[i],over=used>limit||i===1&&power[2][1]>power[2][2];
   b.fold(cx,1.149,.227,.707,1.481,.056,casework);
   b.box(cx,1.742,.26,.676,.245,.018,ink);
   b.glow(cx,1.851,.272,.677,.034,.014,c);
   b.sign(net.name+'   '+fmt(limit)+' A',cx,1.738,.272,.613,.133,'white','#192b38');
   b.sign(fmt(used)+' A LOAD',cx,1.547,.257,.501,.091,'#1a3244','#d5dfe4');
   b.tube(cx+.288,1.545,.266,.053,.032,ink,'z');
   b.glow(cx+.288,1.545,.283,.031,.03,.012,over?red:green);
   b.fold(cx,1.302,.269,.401,.261,.032,ink);
   b.box(cx,1.302,.294,.124,.211,.036,steel);
   b.fold(cx,1.346,.351,.238,.065,.117,red);
   b.box(cx,.818,.259,.431,.627,.032,ink);
   for(const s of [-1,1]){
     for(let j=0;j<7;j++){
       const y=.566+j*.084;
       b.box(cx+s*.102,y,.284,.193,.076,.027,zinc);
       b.box(cx+s*.057,y,.31,.073,.049,.057,ink);
       b.box(cx+s*.158,y,.299,.056,.035,.018,c)
     }
     for(const y of [.452,1.496])b.tube(cx+s*.311,y,.262,.022,.018,steel,'z')
   }
   b.tube(cx,2.193,0,.149,.103,steel);
   b.tube(cx,2.227,0,.154,.032,c)
 }
 wall(x,z,w,d+.149,h,'power')
}

// All paths use world metres and right-angle runs. The main feeders are
// rectangular, the air header and individual drops are round. Each system
// owns its junctions and tags, so filtering one never hides another.
function network(p,key,loads){
 const {color,spine,offset,height,front,header,name}=systems[key],air=key==='air';
 const b=new Parts(),hangers=new Parts(),north=-p.depth*ft/2,z0=north+header;
 const {x,z}=servicePanel(p);
 const origin=air?[airX+1.565,2.311,north+airZ]:[x+(key==='three'?-.365:.365),2.214,z];
 const connected=loads.filter(t=>!t.reserved);
 function junction(x,y,z,small=false){
   const d=small?.098:.164;
   if(air)b.part('ball',x,y,z,d,d,d,small?brass:zinc);
   else{
     b.fold(x,y,z,d,d,d,ink);
     b.glow(x,y,z+d*.51,d*.784,d*.47,.011,color)
   }
 }
 function run(a,v,branch=false){
   const i=a.findIndex((n,j)=>n!==v[j]);
   if(i<0)return;
   const axis='xyz'[i],len=Math.abs(a[i]-v[i]),pos=a.slice(),d=branch?.066:.119;
   pos[i]=(a[i]+v[i])*.5;
   const size=[d,d,d];size[i]=len;
   pickBox(b.root,air?'air':'power',name,...pos,...size);
   if(air||branch)b.tube(...pos,d,len,color,axis);
   else{
     b.box(...pos,...size,color);
     if(i!==1)b.box(pos[0],pos[1]-.043,pos[2],size[0]+.007,.029,size[2]+.007,steel)
   }
   for(let j=1,n=Math.ceil(len/(branch?2.07:2.59));j<n;j++){
     pos[i]=a[i]+(v[i]-a[i])*j/n;
     if(air||branch)b.tube(...pos,d*1.241,.072,zinc,axis);
     else{
       const size=[d+.023,d+.023,d+.023];size[i]=.06;
       b.box(...pos,...size,zinc)
     }
     // Suspend each horizontal section at the joint bands. The game
     // removes the hangers with the ceiling for the cutaway view.
     if(i!==1){
       const [x,y,z]=pos,seat=y+d/2;
       hangers.box(x,(seat+6.417)/2,z,.02,6.417-seat,.02,steel);
       hangers.box(x,6.392,z,.154,.045,.117,steel);
       hangers.box(x,seat+.021,z,.055,.064,.068,zinc)
     }
   }
 }
 function path(points,branch=false){
   for(let i=1;i<points.length;i++){
     run(points[i-1],points[i],branch);
     if(i+1<points.length)junction(...points[i],branch)
   }
 }
 function drop(load,y,at){
   const {x,y:foot,z,load:amount}=load;
   junction(x,y,at);
   if(at===z)run([x,y,z],[x,foot,z],true);else path([[x,y,at],[x,y,z],[x,foot,z]],true);
   // Compact terminal at a fixed rear corner. The regulator has an
   // isolation lever, bowl and gauge. Conduit ends on a switch housing.
   b.tube(x,foot+.055,z,.108,.123,zinc);
   if(air){
     b.tube(x,foot+.195,z,.081,.134,steel);
     b.fold(x,foot+.3,z,.142,.131,.124,ink);
     b.tube(x,foot+.304,z+.075,.097,.049,zinc,'z');
     b.tube(x,foot+.304,z+.101,.084,.008,casework,'z');
     b.box(x+.009,foot+.314,z+.108,.008,.044,.005,red,0,0,-.712);
     b.tube(x,foot+.449,z,.096,.11,brass);
     b.box(x+.037,foot+.46,z+.038,.143,.026,.041,red)
   }else{
     b.fold(x,foot+.19,z,.162,.203,.121,ink);
     b.box(x,foot+.191,z+.064,.133,.167,.018,zinc);
     b.glow(x,foot+.238,z+.078,.102,.022,.009,color);
     b.box(x,foot+.167,z+.087,.041,.068,.034,ink)
   }
   // Keep both sides of a paired CNC connection visible. A shallow
   // tilt works from the operator's eye height and in the plan view.
   const label=air?fmt(amount)+' SCFM':name+'   '+fmt(amount)+' A';
   const high=y-foot<.7?y+.144:y-(air?.401:.541);
   const side=x<0&&load.bay!=null?x+(air?.164:-.164):x;
   if(high>y)b.box(x,y+.087,z,.03,.168,.033,steel);
   b.box(x,high,z+.045,.06,.075,.092,steel);
   b.box(side,high,z+.098,.574,.17,.023,ink,-.21);
   const sign=textPlane(label,.538,.133,'#0f2035','#'+color.toString(16),65);
   sign.position.set(side,high+.004,z+.116);sign.rotation.x=-.21;
   b.root.add(sign)
 }
 // The north distribution header sits below the scoreboard. Lift the
 // trunk to full height over the back of QC before crossing a bay.
 const sourceX=origin[0];
 const fixed=connected.filter(t=>t.bay==null),rows=connected.filter(t=>typeof t.bay==='number');
 const returns=connected.filter(t=>t.bay==='return');
 const taps=[...fixed.map(t=>t.x),...new Set(returns.map(t=>t.x))];
 if(rows.length)taps.push(spine);
 if(taps.length){
   const source=[sourceX,front,z0];
   if(air)run(origin,source);else path([origin,[sourceX,front,origin[2]],source]);
   junction(...source);
   run(source,[Math.min(sourceX,...taps),front,z0]);
   run(source,[Math.max(sourceX,...taps),front,z0]);
   for(const t of fixed)drop(t,front,z0);
   if(returns.length){
     const x=returns[0].x;
     junction(x,front,z0);
     run([x,front,z0],[x,front,Math.max(...returns.map(t=>t.z))]);
     for(const t of returns)drop(t,front,t.z)
   }
   if(rows.length){
     const lift=north+5.85,zBay=i=>center(p,i)-offset;
     const last=Math.max(...rows.map(t=>t.bay));
     junction(spine,front,z0);
     path([[spine,front,z0],[spine,front,lift],[spine,height,lift],[spine,height,zBay(last)]]);
     for(const i of new Set(rows.map(t=>t.bay))){
       const taps=rows.filter(t=>t.bay===i),z=zBay(i);
       const xs=taps.map(t=>t.x),start=Math.min(spine,...xs),end=Math.max(spine,...xs);
       junction(spine,height,z);
       run([start,height,z],[end,height,z]);
       for(const t of taps)drop(t,height,z)
     }
   }
 }else{
   // A dry network ends at its source in an empty shop.
   run(origin,[sourceX,origin[1]+.14,origin[2]]);
   junction(sourceX,origin[1]+.14,origin[2])
 }
 if(air){
   b.tube(sourceX,2.358,origin[2],.167,.06,brass);
   b.glow(sourceX,2.364,origin[2]+.079,.083,.03,.011,report(p).left<0?red:green)
 }
 const root=b.done();root.name=name+' distribution';
 root.hangers=hangers.done();root.hangers.visible=false;root.add(root.hangers);
 return root
}

export function lines(p){
 const plan=utilityPlan(p),root=new Group();
 root.name='Shop utilities';root.networks={};
 for(const k of Object.keys(systems)){
   const group=network(p,k,plan[k]);root.networks[k]=group;root.add(group)
 }
 return root
}
