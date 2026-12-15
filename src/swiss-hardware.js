import * as T from 'three';
import {Parts,revolve,flange,socket,coolantLine} from './turning-metal.js';

// The enclosure and machine structure are in metres. Only the collet,
// cutters and material use the fine coordinates of the turning program.
const cast=0x414f5a,slate=0x293946,seal=0x101b23,steel=0x8495a1,
  bright=0xbccbd2,enamel=0xdbe4e9,brass=0xcf9753;
const bedTop=-.245,saddleBase=-.21,carriageBase=-.166;

// The Z2 guides sit on a full-width casting carried from the rear wall.
// The bottom of the casting stays above the chip trough and both slopes.
export function swissBed(b,wall,chuteX){
 const x=.188,width=.62,front=.245;
 b.fold(x,bedTop-.02,(front+wall)/2,width,.04,front-wall,cast);
 b.fold(x,-.186,wall+.013,width,.21,.052,slate);
 for(const dx of [-.252,0,.252])socket(b,x+dx,-.153,wall+.04,.021,'z');
 b.fold(x,bedTop-.02,front+.003,width-.014,.032,.01,slate);
 for(let i=-3;i<=3;i++)socket(b,x+i*.09,bedTop-.02,front+.009,.013,'z');
 for(const z of [-.173,.173]){
   b.fold(x,bedTop+.007,z,width-.008,.014,.085,slate);
   b.box(x,saddleBase-.0105,z,width-.01,.021,.047,steel);
   b.box(x,saddleBase-.005,z,width-.01,.009,.051,bright);
   for(let i=-5;i<=5;i++)b.tube(x+i*.055,saddleBase-.001,z,.009,.0021,seal)
 }
 // Horizontal guides run out of the back wall to the X1 carrier.
 b.fold(-.179,.097,(wall-.179)/2,.106,.342,-.179-wall,cast);
 for(const y of [-.018,.185]){
   b.fold(-.179,y,-.179,.092,.07,.018,slate);
   b.box(-.179,y,-.139,.066,.041,.064,steel)
 }
 // The narrow pickup pan sits on a bracket bolted to the guide wall.
 // A covered stainless channel below it slopes out toward the door.
 b.fold(-.232,-.104,.069,.017,.079,.087,cast);
 b.fold(-.18,-.069,.069,.1,.015,.052,steel);
 for(const z of [.042,.095])socket(b,-.223,-.12,z,.011);
 b.beam([-.225,-.13,.069],[chuteX,-.075,.069],.013,.031,slate);
 const slope=.45;
 b.fold(chuteX,-.126,.208,.049,.023,.276,steel,slope);
 b.fold(chuteX,-.123,.214,.04,.023,.245,bright,slope);
 for(const z of [.134,.285])socket(b,chuteX,-.111-(z-.214)*Math.tan(slope),z,.008,'y');
 b.fold(-.19,-.194,.325,.122,.049,.051,slate);
 b.fold(-.192,-.189,.353,.091,.028,.006,steel);
 for(const x of [-.226,-.158])socket(b,x,-.189,.357,.008,'z');
 // Washdown line fitted above the tool bank. Keep the working nozzle
 // at the cutting edge and the larger supply hardware outside the stroke.
 b.tube(-.242,.189,.122,.058,.024,cast,'x');
 b.tube(-.217,.189,.122,.036,.037,brass,'x');
 const path=new T.CubicBezierCurve3(new T.Vector3(-.202,.189,.122),
   new T.Vector3(-.159,.189,.122),new T.Vector3(-.162,.143,.097),new T.Vector3(-.17,.116,.091));
 coolantLine(b,path,new T.Vector3(-.224,0,0),7)
}

// Move the cross slide on the same X1 travel as the gang, with its
// structure set back behind the working end of the holders.
export function gangCarrier(){
 const b=new Parts();
 b.fold(.044,.103,-.092,.096,.315,.084,cast);
 b.fold(.044,.16,-.046,.094,.183,.009,steel);
 b.fold(.044,.139,-.037,.09,.134,.01,slate);
 for(const x of [.016,.072]){
   for(const y of [.086,.188])socket(b,x,y,-.032,.01,'z');
   b.box(x,.139,-.031,.015,.052,.006,steel)
 }
 b.soft(.044,.244,-.072,.099,.085,.125,enamel);
 b.fold(.044,.246,-.008,.086,.052,.005,steel);
 for(const x of [.009,.079])socket(b,x,.246,-.005,.007,'z');
 b.fold(.044,.246,-.004,.054,.024,.003,slate);
 for(let i=-1;i<=1;i++)b.box(.044,.246+i*.006,-.002,.046,.003,.002,seal);
 for(const x of [.03,.078]){
   b.box(x,.011,-.049,.013,.103,.003,steel);
   for(const y of [-.028,.05])socket(b,x,y,-.047,.008,'z')
 }
 const root=b.done();root.name='Swiss gang carrier';return root
}

function saddle(){
 const b=new Parts();
 // Z2 carries the entire X2 bridge. Its rails stay fixed in depth.
 b.fold(.367,saddleBase+.013,.03,.382,.026,.564,cast);
 for(const x of [.236,.503]){
   b.box(x,carriageBase-.009,.03,.043,.018,.553,steel);
   b.box(x,carriageBase-.004,.03,.046,.007,.546,bright);
   for(let j=-4;j<=4;j++)b.tube(x,carriageBase-.001,.03+j*.06,.009,.0021,seal)
 }
 b.fold(.367,saddleBase+.013,.313,.36,.022,.007,slate);
 for(const x of [.211,.367,.523])socket(b,x,saddleBase+.013,.317,.011,'z');
 const root=b.done();root.name='Z2 saddle';return root
}

function housing(){
 const b=new Parts();
 b.fold(.368,carriageBase+.008,0,.371,.016,.354,slate);
 b.fold(.366,-.142,0,.364,.016,.341,steel);
 b.soft(.372,.004,0,.41,.289,.328,enamel);
 b.fold(.387,.003,.162,.329,.239,.012,seal);
 b.fold(.387,.003,.17,.322,.232,.011,cast);
 for(const x of [.243,.531])for(const y of [-.092,.098])socket(b,x,y,.176,.013,'z');
 b.fold(.387,.009,.176,.226,.133,.005,slate);
 for(let j=0;j<6;j++){
   const y=-.04+j*.019;
   b.box(.387,y,.179,.194,.009,.003,seal);
   b.fold(.387,y+.005,.183,.196,.006,.011,steel,-.32)
 }
 b.fold(.389,.147,.002,.288,.012,.224,steel);
 for(const x of [.266,.512])for(const z of [-.091,.091])socket(b,x,.154,z,.012,'y');
 b.tube(.441,.162,.031,.035,.021,slate);
 b.tube(.441,.174,.031,.026,.01,brass);
 // Shoulder, bearing retainer and stationary labyrinth around the nose.
 b.tube(.167,0,0,.274,.086,enamel,'x');
 revolve(b,steel,[[.146,.133],[.125,.133],[.118,.126],[.106,.126],[.102,.122],
   [.102,.092],[.098,.092],[.098,.086],[.094,.082],[.094,.064],[.101,.064]]);
 flange(b,.102,.106,12,.98,-1);
 b.tube(.1,0,0,.13,.014,seal,'x');
 const root=b.done();root.name='Subspindle housing';return root
}

function chuck(nose,units){
 const b=new Parts();
 // Form the taper and collet in the same local units so the finish
 // has one grain pitch all the way back to the bearing.
 const taper=[[.101,.063],[.092,.063],[.085,.057],[.085,.05],
   [.08,.048],[.079,.031],[.068,.031],[.048,.022],[.184*units,.022]];
 revolve(b,bright,[...taper.map(([x,r])=>[x/units,r/units]),
   [.184,.101],[.135,.101],[.131,.096],[.12,.096],[.115,.091],[.114,.086],[.105,.086],[.105,.064]]);
 flange(b,.105,.074,6,.71,-1);
 b.tube(.085,0,0,.121,.044,cast,'x');
 revolve(b,steel,[[.096,.069],[.081,.069],[.074,.061],[.062,.061],[.062,.054],[.04,.054],[.036,.051],[.036,.043]]);
 revolve(b,seal,[[.077,.039],[.011,.039],[.011,nose+.003],[.077,nose+.003]]);
 const fingers=revolve(b,bright,[[.065,.044],[.029,.044],[.024,.048],[.01,.048],[0,.041],
   [0,nose+.003],[.002,nose],[.032,nose]],10,6,.083);
 const collet=b.done();collet.scale.setScalar(units);collet.name='Subspindle collet';
 return {collet,fingers}
}

export function swissReceiver(nose,units,offset){
 const root=new T.Group(),body=new T.Group(),rotor=new Parts();
 // Keep the working end slim through the gang and chute. The spindle
 // flares behind the collet, with its bearing inside the head casting.
 const {collet,fingers}=chuck(nose,units);
 flange(rotor,.079,.04,8,.52,-1);
 rotor.tube(.075,0,0,.064,.004,cast,'x');
 const spindle=rotor.done();
 spindle.add(collet);body.add(housing(),spindle);
 root.name='Subspindle';body.name='X2 carriage';
 root.add(saddle(),body);
 return {root,update(a){
   root.position.x=offset+a.chuck*units;
   body.position.z=a.subY*units;
   spindle.rotation.x=a.subAngle;
   fingers.scale.y=fingers.scale.z=1+.086*(1-a.grip)
 }}
}
