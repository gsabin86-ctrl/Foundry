import * as T from 'three';
import {Parts} from './models.js';
import {surfaceCart,heightGauge} from './granite.js';
import {seat,top} from './probing.mjs';
import {ease,interpolate} from './transfer.mjs';

const white=0xeff3f4,steel=0x9faeba,bright=0xd3dce2,iron=0x536777,ink=0x152333,
 jade=0x00b2a0,gold=0xf6b942;
const pi=Math.PI;

// An outside micrometer rests flat on the front tool mat. The anvil,
// spindle and sleeve all share the same centreline.
function mic(b,x,z,size,color){
 const y=.942;
 const p=a=>[x+size*.054*Math.cos(a),y,z+size*(.014+.055*Math.sin(a))];
 for(let k=0;k<15;k++)b.beam(p(pi*k/15),p(pi*(k+1)/15),.018,.019,color);
 for(const d of [-1,1]){
   b.box(x+.054*d*size,y,z+.006*size,.019,.02,.028*size,color);
   b.tube(x+.049*d*size,y,z,.024,.026*size,iron,'x')
 }
 for(const [a,len,d,c] of [[-.031,.016,.013,bright],[.023,.028,.013,bright],[.078,.059,.022,steel],[.132,.065,.03,iron],[.174,.024,.017,bright]]){
   b.tube(x+a*size,y,z,d,len*size,c,'x')
 }
 for(let i=0;i<10;i++){
   b.box(x+(.062+i*.004)*size,y+.011,z,.001,.001,i%5?.006:.013,ink);
   b.tube(x+(.116+i*.005)*size,y,z,.0303,.0012,steel,'x')
 }
 b.box(x,y+.001,z+.066*size,.05*size,.023,.022*size,ink);
 b.box(x,y+.013,z+.066*size,.034*size,.001,.01,steel)
}

// One instanced LCD per hand tool. The reading follows the jaw opening
// in millimetres, including while the slider is still closing.
function readout(jaw){
 const digits=[63,6,91,79,102,109,125,7,127,111];
 const bars=[[0,1],[1,.5],[1,-.5],[0,-1],[-1,-.5],[-1,.5],[0,0]];
 const lcd=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({color:0x162924}),36);
 lcd.userData.own=true;lcd.frustumCulled=false;
 const mat=new T.Matrix4();
 let last;
 jaw.add(lcd);
 return gap=>{
   const n=Math.round(gap*100000);
   if(n===last)return;
   last=n;lcd.count=0;
   const put=(x,y,w,h)=>lcd.setMatrixAt(lcd.count++,mat.makeScale(w,h,1).setPosition(x,y,.0284));
   const str=String(n).padStart(3,'0').padStart(5);
   for(let i=0;i<5;i++)if(str[i]!==' '){
     const mask=digits[+str[i]];
     for(let j=0;j<7;j++)if(mask&(1<<j)){
       const [dx,dy]=bars[j];
       put(.009+.012*i+(i>2?.004:0)+.004*dx,.036+.012*dy,dx?.0018:.007,dx?.0105:.002)
     }
   }
   put(.039,.025,.002,.002);
   lcd.instanceMatrix.needsUpdate=true
 }
}

function caliper(){
 const beam=new Parts(),slide=new Parts();
 beam.soft(.281,.032,0,.592,.031,.017,steel);
 beam.box(.276,.032,.01,.581,.018,.003,bright);
 for(let i=0;i<89;i++)beam.box(.004+i*.0064,.026,.012,.001,i%5?.006:.017,.001,iron);
 for(const [b,d] of [[beam,-1],[slide,1]]){
   b.box(.009*d,-.018,0,.018,.113,.021,steel);
   b.box(.003*d,-.086,0,.006,.029,.012,bright);
   b.box(.01*d,.064,0,.009,.039,.011,steel);
   b.box(.014*d,.08,0,.017,.007,.011,bright);
   b.box(.016*d,-.012,0,.017,.033,.023,iron)
 }
 slide.soft(.036,.031,.007,.095,.062,.037,ink);
 slide.soft(.035,.036,.026,.071,.035,.004,0xb4cac8);
 slide.tube(.029,.069,0,.019,.012,iron);
 slide.tube(.053,-.012,0,.023,.015,steel,'z');
 for(let i=0;i<14;i++){
   const a=2*pi*i/14;
   slide.tube(.053+.011*Math.cos(a),-.012+.011*Math.sin(a),0,.002,.016,bright,'z')
 }
 for(let i=0;i<3;i++)slide.box(.003+i*.021,.009,.027,.012,.007,.002,[jade,0xc83932,gold][i]);
 const tool=beam.done(),jaw=slide.done();tool.add(jaw);
 return {tool,jaw}
}

export function measuringTable(b,x,z){
 b.at(x,z);
 b.shadow(0,0,2.2,1.68);
 surfaceCart(b,1.664,1.153,seat,.132,.014);
 heightGauge(b,.522,seat,-.365);
 b.sign('HAND GAUGES',0,.726,.550,.351,.041,'white','#284d77');
 b.box(0,.913,.454,1.592,.012,.23,0x2c4253);
 mic(b,-.659,.445,1.15,0x2288ab);
 mic(b,.481,.425,.94,0xd69732);
 const spare=caliper();
 spare.tool.scale.setScalar(.622);
 spare.tool.rotation.x=-pi*.5;
 spare.tool.position.set(x-.402,.931,z+.471);
 spare.jaw.position.x=.186;
 b.root.add(spare.tool);
 for(let i=0;i<4;i++){
   b.tube(.118+.078*i,.936,.457,.058,.032,steel);
   b.tube(.118+.078*i,.953,.457,.024+i*.006,.003,ink)
 }
 // Horizontal transfer rails, granite support, task light and instrument backboard.
 for(const d of [-1,1]){
   b.box(0,.907,d*.231,1.664,.006,.064,steel);
   b.box(.756*d,1.351,-.531,.041,.883,.049,iron)
 }
 b.fold(0,1.468,-.542,1.589,.436,.052,iron);
 b.sign('01    HAND MEASUREMENT',0,1.555,-.509,1.41,.161,'white','#214669');
 b.sign('CALIPERS    /    MICROMETERS',0,1.38,-.509,1.163,.092,'#d5f8ff','#214669');
 b.fold(0,1.833,-.491,1.591,.06,.136,white);
 b.glow(0,1.802,-.483,1.397,.009,.082,0xe0ffff)
}

// Grip a sliding caliper with both hands. Lower open jaws past the edge
// of the work, close onto its two faces, then release before lifting.
export function handGage(){
 const {tool,jaw}=caliper();
 // A 300 mm beam. Keep both inside faces exactly on the measured
 // dimension, including a 3.6 mm nose, without enlarging the part.
 const size=.54,show=readout(jaw);
 tool.scale.setScalar(size);
 const pose=(who,w,u,time,step={})=>{
   const extend=ease(u,.02,.26)-ease(u,.76,.98);
   const lower=ease(u,.25,.41)-ease(u,.64,.77);
   const close=ease(u,.42,.496)-ease(u,.568,.636);
   const clearance=Math.min(.016,w*.25+.004);
   const open=w+clearance;
   const gap=interpolate(.214,open,extend)-close*clearance;
   // Seat the fixed jaw first. The last few millimetres come from
   // the thumbwheel alone. Open clear of both faces before lifting.
   const align=ease(u,.41,.458)-ease(u,.60,.64);
   const x=interpolate(-gap/2,-w/2,align);
   const reach=.378+.326*extend;
   const depth=Math.min(.027,step.jawDepth??.02);
   const height=interpolate(1.064,seat+top+.1005*size+.065,extend)-(.065+depth)*lower;
   tool.position.set(x,height,-reach);
   jaw.position.x=gap/size;
   show(gap);
   const left=[x,height,-reach],right=[x+gap,height,-reach];
   who.pose({time,bend:.179+.40*extend,look:.61-.245*extend,left,right,
     calipers:!step.left&&!step.right,...step})
 };
 return {tool,pose}
}

function profileScreen(b){
 // The projected profile is a silhouette with reference crosshairs.
 const c=document.createElement('canvas');c.width=c.height=512;
 const g=c.getContext('2d'),map=new T.CanvasTexture(c);
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 const mesh=new T.Mesh(new T.CircleGeometry(.356,80),new T.MeshBasicMaterial({map}));
 mesh.userData.own=true;mesh.position.set(b.dx,1.929,b.dz-.214);
 b.root.add(mesh);
 let key;
 return (shape,lit)=>{
   const code=shape?shape.job.code+(lit?'on':'off'):'empty';
   if(key===code)return;key=code;
   const field=g.createRadialGradient(252,246,47,256,256,256);
   field.addColorStop(0,lit?'#fffdea':'#cddee4');field.addColorStop(1,lit?'#f1d69a':'#79969f');
   g.fillStyle=field;g.fillRect(0,0,512,512);
   g.save();g.translate(256,256);g.rotate(-.116);
   if(shape){
     const a=shape.job.geometry;
     g.fillStyle='#172637';g.strokeStyle=lit?'#fde1a9':'#a6c4ca';g.lineWidth=3;
     if(shape.round){
       const unit=169/a.diameterMM;
       g.beginPath();g.arc(0,0,169,0,2*pi);
       if(a.boreMM){g.moveTo(a.boreMM*unit,0);g.arc(0,0,a.boreMM*unit,0,2*pi)}
       g.fill('evenodd');
       let r=0;
       for(const [,ratio] of a.form){
         const edge=ratio*a.mm*unit;
         if(edge>r+1){g.beginPath();g.arc(0,0,edge,0,2*pi);g.stroke();r=edge}
       }
     }else if(a.contours){
       const unit=344/a.finished[0];
       g.scale(unit,-unit);g.beginPath();
       for(const ring of a.contours){
         ring.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath()
       }
       g.fill('evenodd');g.lineWidth=1.5/unit;g.stroke()
     }else{
       const unit=344/a.width;
       g.scale(unit,-unit);g.fillRect(-a.width/2,-a.height/2,a.width,a.height);
       g.lineWidth=1.25;
       for(const cut of a.cuts){
         g.beginPath();
         for(const ring of [cut.outline,cut.island])if(ring){
           ring.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath()
         }
         g.fillStyle=cut.depth>=a.thickness?field:cut.type==='hole'?'#050f1a':'#3f5666';
         g.fill('evenodd');g.stroke()
       }
     }
   }
   g.restore();g.save();g.translate(256,256);
   g.strokeStyle='#416e7e91';g.lineWidth=.82;
   for(let i=-10;i<=10;i++){
     g.beginPath();g.moveTo(i*23,-244);g.lineTo(i*23,244);g.moveTo(-244,i*23);g.lineTo(244,i*23);g.stroke()
   }
   g.strokeStyle='#d44a2a';g.lineWidth=2;
   g.beginPath();g.moveTo(0,-255);g.lineTo(0,255);g.moveTo(-255,0);g.lineTo(255,0);g.stroke();
   for(let i=0;i<120;i++){
     g.strokeStyle='#102230';g.lineWidth=i%5?1:3;
     g.beginPath();g.moveTo(0,250);g.lineTo(0,i%5?244:233);g.stroke();g.rotate(pi/60)
   }
   g.restore();map.needsUpdate=true
 }
}

export function comparator(b,x,z,add){
 b.at(x,z);b.shadow(0,0,1.814,1.664);
 b.fold(0,.423,0,1.119,.764,.942,white);
 b.box(0,.114,0,1.14,.048,.956,ink);
 b.fold(0,.423,.469,1.053,.518,.048,iron);
 b.sign('OPTICAL COMPARATOR',0,.542,.5,.898,.123,'white','#204d78');
 for(let i=0;i<9;i++)b.box(0,.261+i*.02,.493,.686,.009,.004,ink);
 b.fold(0,.849,0,1.197,.118,1.026,ink);
 b.box(0,.894,0,1.211,.014,.689,steel);
 b.fold(0,1.47,-.486,.585,1.36,.19,white);
 b.fold(0,1.93,-.462,.975,.895,.259,white);
 for(const [dia,len,off,color] of [[.879,.103,-.34,ink],[.831,.065,-.298,iron],[.789,.04,-.262,bright],[.736,.053,-.244,ink]]){
   b.tube(0,1.929,off,dia,len,color,'z')
 }
 const display=profileScreen(b);
 b.fold(0,1.453,-.196,.326,.125,.56,iron);
 b.tube(0,1.368,0,.203,.092,ink);
 b.tube(0,1.326,0,.176,.01,bright);
 b.tube(0,1.314,0,.144,.014,0x233441);
 for(let j=0;j<2;j++){
   const x=j?-.298:.298;
   b.tube(x,.767,.545,.129,.073,ink,'z');
   b.tube(x,.767,.568,.119,.046,steel,'z');
   b.tube(x,.803,.612,.037,.054,ink,'z')
 }
 b.fold(.477,1.392,-.337,.211,.217,.13,ink);
 for(let k=0;k<2;k++){
   b.glow(.477,1.46-.065*k,-.27,.166,.045,.004,0x2dc5aa);
   for(let j=0;j<4;j++)b.tube(.418+j*.038,1.337+.018*k,-.271,.014,.013,j?steel:gold,'z')
 }
 const lamp=new Parts();
 for(let j=0;j<24;j++)lamp.glow(Math.cos(j*pi/12)*.079,1.311,Math.sin(j*pi/12)*.079,.01,.01,.01,0xffffd5);
 const glow=add(lamp.done());glow.position.set(x,0,z);
 display(null,false);
 return state=>{glow.visible=!!state?.capture;display(state?.shape,glow.visible)}
}
