import * as T from 'three';
import {Parts} from './models.js';

const white=0xe7e7e3,shade=0xbcbfbd,dark=0x1a1d20,steel=0x88939b,light=0xcbd0d4,
 graphite=0x363b40,iron=0x56626a,red=0xc72227,gold=0xf9bd26;

// Left-hand controller mounted on a hardwood worktop. The display shows
// the contours of the job actually selected, including its internal cuts.
function consolePanel(b,f){
 const x=-1.71;
 b.fold(x,.49,0,.92,.80,1.86,white);
 b.box(x,.082,0,.828,.119,1.68,graphite);
 b.fold(x,.912,0,.97,.068,1.921,iron);
 b.box(x,.947,0,.98,.031,1.921,0x895e38);
 for(let i=0;i<19;i++)b.box(x+(i-9)*.051,.969,0,.051,.016,1.913,[0xc48d53,0xce9c69,0xb77e4d,0xd6ac7c,0xd79f65][i%5]);
 b.box(x,.548,.934,.85,.62,.012,shade);b.fold(x,.551,.944,.845,.617,.019,white);
 b.box(x+.276,.834,.964,.193,.024,.039,iron);
 b.sign('3 PH',x-.30,.846,.957,.131,.042,'#161a1f','#f2c51b');
 for(let i=0;i<12;i++)b.box(x-.464,.22+.015*i,.46,.012,.007,.61,iron);
 b.soft(x,1.015,.068,.62,.054,.61,graphite);
 b.tube(x,1.055,.072,.25,.048,iron);
 b.fold(x,1.418,.03,.57,.684,.54,white);
 b.fold(x,1.421,.303,.568,.686,.063,dark);
 b.box(x,1.467,.334,.516,.479,.018,graphite);
 b.box(x,1.516,.346,.454,.317,.018,dark);
 b.fold(x,1.721,.36,.575,.04,.151,graphite);
 b.box(x,1.296,.352,.458,.086,.016,shade);
 for(let i=0;i<5;i++){
   const u=x-.18+i*.088;
   b.tube(u,1.296,.364,i?.052:.079,.024,i?dark:gold,'z');
   b.tube(u,1.296,.383,i?.034:.056,i?.019:.041,[red,0x17ac68,red,graphite,graphite][i],'z')
 }
 b.sign('JET MACHINING',x,1.157,.338,.39,.059,'#e3e0db','#1a1d20');
 b.fold(x,.994,.608,.443,.032,.146,graphite);
 for(let i=0;i<14;i++)for(let j=0;j<4;j++)b.box(x+(i-6.5)*.03,1.014,.56+j*.031,.026,.012,.024,iron);
 b.soft(x+.307,1.004,.608,.073,.049,.114,graphite);
 if(!globalThis.document?.createElement)return;
 const cv=document.createElement('canvas');cv.width=512;cv.height=334;
 const g=cv.getContext('2d');
 g.fillStyle='#14202c';g.fillRect(0,0,512,334);
 g.fillStyle='#2c4956';g.fillRect(0,0,512,34);g.fillRect(332,39,174,290);
 g.strokeStyle='#2c4655';
 for(let i=0;i<324;i+=20){
   g.beginPath();g.moveTo(i,40);g.lineTo(i,330);g.moveTo(0,i+40);g.lineTo(328,i+40);g.stroke()
 }
 g.fillStyle='#fff';g.font='bold 19px monospace';g.fillText('55100    /    X Y   PROFILE',12,23);
 ['WORK ZERO','X  +0.000','Y  +0.000','Z  +0.000','ABRASIVE','MATERIAL'].forEach((s,i)=>g.fillText(s,352,70+i*36));
 g.fillStyle='#56dec3';g.fillRect(351,277,136,34);g.fillStyle='#14202c';g.fillText('PREVIEW',376,300);
 g.lineWidth=3;g.strokeStyle='#63d8dd';
 for(const ring of f.contours){
   g.beginPath();for(const [u,v] of ring)g.lineTo(164+u*1.71,182-v*1.71);g.closePath();g.stroke()
 }
 const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
 const screen=new T.Mesh(new T.PlaneGeometry(.417,.277),new T.MeshBasicMaterial({map}));
 screen.position.set(x,1.516,.356);screen.userData.own=true;
 b.root.add(screen)
}

// A slat is 102 x 3.2 mm on edge. The catcher, the 3.20 x 1.65 m
// work surface and the controller fit inside the 4.60 x 2.44 m package.
export function jetFrame(f){
 const b=new Parts(),x=.45,z=.085;
 b.shadow(0,0,5.93,3.58);
 for(let j=0;j<8;j++){
   const u=x+(j-3.5)*.444;
   b.box(u,.066,z,.024,.11,1.827,steel);
   for(const y of [.02,.121])b.box(u,y,z,.11,.026,1.827,shade);
   for(const k of [-1,1])b.tube(u,.03,z+k*.883,.028,.027,graphite)
 }
 b.fold(x,.424,z,3.366,.589,1.774,iron);
 b.box(x,.712,z,3.31,.029,1.758,0x1b2d31);
 for(let i=0;i<6;i++)b.box(x,.781,z+(i-2.5)*.299,3.21,.132,.046,graphite);
 for(let i=0;i<65;i++)b.box(x+(i-32)*.0499,.899,z,.0032,.102,1.65,iron);
 for(const k of [-1,1]){
   const z0=z+k*.887;
   b.fold(x,.545,z0,3.489,.843,.12,k>0?white:shade);
   b.box(x,.941,z0+k*.055,3.491,.082,.065,white,-k*.42);
   b.box(x,.989,z0,3.505,.01,.174,steel);
   b.box(x,.998,z0+k*.083,3.51,.012,.013,light);
   b.box(x,.165,z0+k*.062,3.421,.022,.007,shade);
   const x0=x+k*1.672;
   b.fold(x0,.552,z,.15,.852,1.676,white);
   b.box(x0,.989,z,.157,.01,1.65,steel);
   b.box(x0+k*.08,.999,z,.012,.012,1.7,light);
   for(let i=0;i<10;i++)b.tube(x+(i-4.5)*.372,.996,z0,.018,.007,light);
   for(let i=0;i<4;i++)b.tube(x0,.997,z+(i-1.5)*.474,.021,.008,light)
 }
 b.sign('55100',1.833,.825,1.038,.517,.162,'#141a1d');
 b.sign('ABRASIVE WATERJET',-.636,.821,1.038,.873,.126,'#282e34');
 b.box(-1.167,.821,1.037,.103,.103,.01,red,0,0,Math.PI/4);
 for(const u of [-1.22,-.48,.26,1,1.74,2.132])b.tube(u,.191,1.036,.013,.009,steel,'z');
 b.tube(-1.167,.821,1.046,.069,.014,white,'z');
 consolePanel(b,f);
 // Weldment and X rail along the rear edge of the tank.
 b.fold(x,1.063,-.958,3.545,.201,.332,shade);
 b.box(x,1.164,-.966,3.486,.048,.238,iron);
 for(const k of [-1,1]){
   const u=x+k*1.678;
   b.fold(u,1.245,-.958,.194,.542,.434,white);
   b.box(u,1.482,-.965,.211,.088,.41,graphite);
   b.tube(u,1.369,-.951,.322,.197,dark,'x')
 }
 b.fold(-1.52,1.223,-.839,.414,.454,.368,graphite);
 for(let i=0;i<9;i++)b.box(-1.536,1.254+i*.019,-.649,.306,.008,.016,iron);
 b.box(-1.477,1.147,-.642,.163,.064,.018,gold);
 b.sign('CAUTION',-1.477,1.147,-.631,.147,.046,'#231a08','#ffcb24');
 // Abrasive feed and service panel at the far corner.
 b.fold(2.186,.93,-.55,.204,.5,.436,white);
 b.tube(2.174,1.226,-.544,.209,.139,steel);
 b.tube(2.174,1.306,-.544,.216,.036,graphite);
 for(let i=0;i<5;i++)b.tube(2.291,.943+i*.037,-.514,.02,.017,iron,'x');
 const root=b.done();root.name='55100 catcher and slat bed';
 return root
}
