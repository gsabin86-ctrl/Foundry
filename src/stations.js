import {lengthYield,sawYield} from './workpieces.mjs';
import {packingTray} from './packing-tray.js';
import {sawMotion} from './saw.mjs';
import * as T from 'three';
import {work} from './ops.mjs';
import {padZ,packingCount,packingPitch,packingStart,cartonEvent} from './shipping.mjs';
import {Parts,crate} from './models.js';
import {person} from './people.js';
import {rackX,rackZ,roundStock,sawBay,sawHead,sawing} from './drive.mjs';
import {staffed,driveOK,onShift,perBar,batch,hasOperator,sourceOf} from './materials.mjs';
import {ft,mx,center,tag,catalog} from './shop.mjs';
import {metals} from './ops.mjs';
import {home,doorZ} from './handling.mjs';
import {source,ease} from './transfer.mjs';
const steel=0x74899a,dark=0x203448,nav=0x334e69,silver=0xc1ced6,blue=0x2766db,
 mint=0x12a48e,white=0xf7f9f8,amber=0xffab29,wood=0xb77b43,card=0xd99c5c;
const pi=Math.PI,clamp=f=>Math.min(1,Math.max(f,0));
export const packX=packingStart,packZ=p=>-p.depth*ft/2+3.048;
const condense=o=>{o.traverse(t=>t.castShadow=false);return o};
function slats(b,x,z,y){
 for(const dx of [-.432,0,.432])b.box(x+dx,y+.065,z,.116,.122,1.087,wood);
 for(let k=-3;k<=3;k++)b.box(x,y+.147,z+k*.159,1.139,.059,.142,card)
}
function blanks(b,x,y,z,metal){
 b.box(x,y+.07,z,.944,.114,.84,wood);
 for(const side of [-1,1]){
  b.box(x+side*.462,y+.223,z,.052,.338,.875,card);
  b.box(x,y+.225,z+side*.419,.911,.342,.044,card)
 }
 for(let i=0;i<4;i++)for(let j=-1;j<=1;j++)b.soft(x+.214*(i-1.5),y+.151,z+.251*j,.165,.053,.239,metal)
}
function staffedSign(b,x,y,z,title,c){
 b.box(x,y,z,1.727,.321,.073,dark);
 b.sign(title,x,y,z+.042,1.684,.294,'white',c);
 b.sign(title,x,y,z-.042,1.684,.294,'white',c,pi)
}
function shelfDisplay(p,m,i,moving){
 const canvas=document.createElement('canvas');canvas.width=640;canvas.height=132;
 const ctx=canvas.getContext('2d'),tex=new T.CanvasTexture(canvas);
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 const face=new T.Mesh(new T.PlaneGeometry(2.47,.51),new T.MeshBasicMaterial({map:tex}));
 face.userData.own=true;face.position.set(rackX(p)-.355,i===sawBay(p)?2.84:2.49,rackZ(p,i));
 face.rotation.set(-.39,Math.PI/2,0,'YXZ');
 let last;
 moving(face,()=>{
   const a=m.stock,qty=roundStock(m)?a.round+' BARS':a.method==='saw'?a.square+' LONG / '+a.cut+' CUT':a.bought+' BLANKS';
   if(qty===last)return;last=qty;
   ctx.fillStyle='#132636';ctx.fillRect(0,0,640,132);
   ctx.fillStyle=metals[m.material].color;ctx.fillRect(0,0,12,132);
   ctx.fillStyle='#f0f6fb';ctx.font='bold 43px Segoe UI, sans-serif';
   ctx.fillText('R'+(i+1)+'   '+work(p.shop,m)+'   '+tag(m),33,53,585);
   ctx.fillStyle='#6fe0d4';ctx.font='bold 39px Segoe UI, sans-serif';
   ctx.fillText(metals[m.material].short+'   /   '+qty,33,108,585);
   tex.needsUpdate=true
 })
}
function rack(p,m,i,b,x,z,moving,wall,flag){
 const bar=roundStock(m),raw=sawing(p,m),a=m.stock;
 const metal=metals[m.material];
 b.at(x,z);b.shadow(0,0,2.35,bar||raw?5.248:2.873);
 if(bar||raw){
  for(const k of [-1,1]){
   b.box(-.506,1.213,k*1.742,.116,2.426,.138,nav);
   b.box(0,.106,k*1.742,1.281,.144,.19,dark);
   b.box(-.5,.714,k*1.742,.127,1.355,.149,steel)
  }
  b.box(-.516,2.235,0,.08,.168,3.674,nav);
  for(let h=0;h<3;h++){
   const y=.384+.646*h;
   for(const dz of [-1.614,-.824,.824,1.614])b.box(0,y,dz,1.017,.123,.118,amber);
   for(let j=0;j<4;j++){
    const item=new Parts();
    const dia=Math.min(.114,.028+.059*a.diameter);
    if(bar)item.tube(0,0,0,dia,3.658,j===0?silver:metal.metal,'z');
    else item.soft(0,0,0,.171,.055,3.658,metal.metal);
    const part=item.done();part.position.set(x+.288-.197*j,y+(bar?.062+dia/2:.09),z);
    moving(part,o=>o.visible=a[bar?'round':'square']>h*4+j)
   }
  }
  staffedSign(b,0,2.203,1.893,tag(m)+(bar?'  •  BAR':'  •  FLAT BAR'),'#253c50');
  b.sign(metal.short,.031,1.84,1.891,1.11,.26,'white',metal.color);
  wall(x,z,1.11,3.848,2.349,'rack:'+m.id)
 }else{
  slats(b,0,0,0);
  for(let k=0;k<4;k++){
    const item=new Parts();blanks(item,0,0,0,metal.metal);
    const part=item.done();part.position.set(x,.208+k*.467,z);
    moving(part,o=>o.visible=a.bought>k*batch)
  }
  for(const side of [-1,1])b.box(-.556,.991,side*.53,.077,1.98,.075,steel);
  b.box(-.55,2.01,0,.116,.206,1.171,nav);
  staffedSign(b,0,1.876,.62,tag(m)+(a.method==='machined'?'  •  MACHINED':'  •  BLANKS'),'#91562c');
  b.sign(metal.short,.034,1.566,.626,1.032,.25,'white',metal.color);
  wall(x,z,1.32,1.35,2.1,'rack:'+m.id)
 }
}
function bandsaw(p,i,b,scene,moving,wall,flag){
 const x=rackX(p)+.46,z=rackZ(p,i),s=p.shop,l=s.line,head=sawHead(i);
 const job=()=>p.bays.find(m=>m.id===l.sawId),busy=()=>!!l.sawId&&staffed(s,'attendant');
 b.at(x,z);b.shadow(0,-.383,2.921,5.71);
 // One magazine alongside the roller infeed, with a short take-off table.
 for(const dz of [-2.18,-.45,1.53]){
  b.box(-.646,.152,dz,1.345,.246,.203,dark);
  b.box(-1.038,.63,dz,.12,1.109,.111,nav);
  b.box(-.783,.745,dz,.641,.138,.142,amber)
 }
 for(let j=0;j<3;j++){
   const bundle=new Parts();bundle.soft(0,0,0,.233,.075,3.658,j===2?steel:silver);
   const obj=bundle.done();obj.position.set(x-.746,.854+.076*j,z-.369);
   moving(obj,o=>o.visible=p.bays[i].stock.square>j)
 }
 for(const a of [-1,1]){
   b.box(.356*a,.657,-.983,.084,.178,3.503,nav);
   for(const dz of [-2.422,-1,.2,1.658])b.box(.355*a,.325,dz,.114,.65,.125,steel);
 }
 for(let k=0;k<19;k++)b.tube(0,.759,-2.581+.18*k,.123,.662,steel,'x');
 b.at(x,z+head-.442);
 b.fold(0,.398,.32,1.276,.724,1.008,0x263440);
 b.fold(0,.653,.32,1.297,.164,1.041,white);
 b.box(0,.712,.32,1.301,.043,1.056,blue);
 b.fold(0,.35,.825,1.204,.381,.036,nav);
 for(const s of [-1,1]){
   b.fold(.628*s,.351,.314,.045,.387,.901,0x36414c);
   for(let j=0;j<8;j++)b.box(.654*s,.222+j*.029,.267,.011,.013,.521,dark);
   b.box(.572*s,.347,.858,.018,.139,.024,silver)
 }
 b.sign('CNC   /   BANDSAW',0,.368,.861,.822,.143,'white','#203448');
 b.box(-.532,1.278,.392,.152,1.249,.208,dark);
 for(const side of [-1,1]){
  b.soft(.119*side,.847,.192,.112,.148,.34,nav);
  b.tube(.282*side,.847,.192,.091,.214,silver,'x')
 }
 b.box(.623,1.082,-.122,.091,1.119,.09,dark);
 b.soft(.659,1.551,-.121,.167,.491,.453,nav);
 b.box(.747,1.619,-.121,.016,.249,.394,0x111b21);
 b.glow(.756,1.623,-.122,.006,.211,.354,0x254663);
 for(let k=0;k<4;k++){
   b.glow(.761,1.69-.042*k,-.227,.006,.012,.068,0xabcfe2);
   b.glow(.761,1.69-.042*k,-.047,.006,.012,.132,k===1?0x48dbbc:0x839daa);
   b.box(.755,1.409,-.144+k*.049,.026,.032,.037,silver)
 }
 b.tube(.757,1.402,-.249,.102,.019,amber,'x');b.tube(.78,1.402,-.249,.064,.052,0xd0231a,'x');
 b.box(.621,1.938,-.12,.068,.341,.068,dark);
 b.tube(.62,2.11,-.12,.128,.201,mint);
 b.at(x,z);
 b.box(0,.694,1.382,1.112,.138,1.151,steel);
 b.box(-.01,.498,1.947,1.125,.29,.071,blue);
 b.sign('CUT BLANKS',0,.5,1.985,1.02,.256,'white','#125585');
 staffedSign(b,0,2.194,head-.059,'CNC BANDSAW','#1756b7');
 const saw=new Parts();
 saw.fold(0,.174,0,1.432,.423,.436,white);
 saw.fold(0,.201,.215,1.221,.197,.049,0x273341);
 saw.box(0,.072,.225,1.26,.038,.037,blue);
 saw.sign('F O U N D R Y',0,.207,.242,.55,.087,'white','');
 saw.box(0,-.121,0,1.121,.042,.009,silver);
 for(let j=-11;j<=11;j++)saw.box(.018*j,-.143,0,.009,.009,.009,steel,0,0,pi*.25);
 for(const side of [-1,1]){
  saw.soft(side*.542,-.007,0,.321,.451,.393,0x354452);
  saw.fold(side*.254,-.055,0,.069,.201,.122,steel);
  saw.tube(side*.254,-.087,.066,.048,.028,dark,'z');
  saw.tube(side*.254,-.087,.083,.022,.015,silver,'z');
  saw.box(side*.374,.096,.247,.025,.362,.028,silver);
  saw.tube(side*.536,.139,.247,.279,.036,dark,'z');
  saw.tube(side*.536,.139,.268,.226,.034,steel,'z');
  saw.tube(side*.536,.139,.295,.131,.028,silver,'z');
  for(let j=0;j<6;j++)saw.tube(side*.536+.092*Math.cos(j*pi/3),.139+.092*Math.sin(j*pi/3),.289,.013,.01,dark,'z')
 }
 const feed=new Parts();feed.soft(0,0,0,.124,.04,1,silver);
 const billet=new Parts();billet.soft(0,0,0,.124,.04,.18,silver);
 const cut=new Parts();
 cut.box(0,.074,0,.939,.071,.865,wood);
 for(const side of [-1,1]){
   cut.box(0,.19,side*.421,.934,.263,.023,card);
   cut.box(.46*side,.19,0,.041,.263,.839,card)
 }
 const inventory=()=>p.bays.reduce((n,m)=>n+(sawing(p,m)?m.stock.cut:0),0);
 const collected=()=>inventory()>0;
 for(let k=0;k<sawYield;k++){
   const unit=new Parts();
   unit.soft(0,0,0,.124,.04,.18,k%2?silver:0x9cabb7);
   moving(unit.done(),o=>{
     o.visible=inventory()>k;
     o.position.set(x+(k%5-2)*.154,.925,z+1.38+(Math.floor(k/5)-1.5)*.19)
   })
 }
 const motion=()=>sawMotion(l,job());
 const slot=()=>Math.min(sawYield-1,inventory());
 moving(saw.done(),o=>{
   let y=1.524;
   if(job()){
     const {approach,plunge,retract}=motion();
     // Tooth tips approach the top of the 40 mm bar, then cut at a
     // constant feed before the head retracts for outfeed.
     y-=.512*approach+.05*plunge-.562*retract
   }
   o.position.set(x,y,z+head)
 });
 moving(feed.done(),o=>{
   const m=job();o.visible=!!m;
   if(!m)return;
   const {plunge,feed}=motion(),pitch=m.stock.legacyYield?3.658/lengthYield(m):.1832;
   const d=3.658-pitch*(lengthYield(m)-m.stock.remnant);
   const cut=plunge>=1?pitch:0;
   o.scale.z=Math.max(.001,d-cut);o.position.set(x,.841,z+head-(d+cut)/2+.18*feed)
 });
 moving(billet.done(),o=>{
   o.visible=!!job()&&motion().plunge>=1;
   if(!o.visible)return;
   const u=motion().outfeed,k=slot();
   o.position.set(x+(k%5-2)*.154*u,.841+.084*u+.22*Math.sin(pi*u),z+head+.09+u*(1.29+(Math.floor(k/5)-1.5)*.19-head))
 });
 moving(condense(cut.done()),o=>{o.visible=collected()||!!l.sawId;o.position.set(x,.793,z+1.38)});
 const sawOperator=person(1);
 moving(sawOperator.root,(o,t)=>{
   o.visible=staffed(s,'attendant');
   if(!o.visible)return;
   o.rotation.y=pi/2;
   o.position.set(x+1.371,0,z+head-.43);
   const press=busy()?Math.sin(motion().feed*pi)**12:0;
   sawOperator.pose({time:t,turn:.16,look:.12,right:[.134,1.409,-.42-.137*press]})
 });
 wall(x-.212,z-.369,1.849,4.665,2.186,'stock');
 flag(x+.46,2.75,z,'Saw operator','stock',()=>!staffed(s,'attendant')&&p.bays.some(m=>sawing(p,m)&&m.done<m.target))
}
function packaging(p,b,scene,moving,wall,flag,index,count){
 const s=p.shop,l=s.line,x=packX+index*packingPitch,z=packZ(p),ready=()=>staffed(s,'packer');
 b.at(x,z);
 for(const side of [-1,1]){
  b.box(.683*side,1.383,-.505,.092,2.758,.088,dark);
  // Cantilever the canopy from the rear so the operator can reach the tray.
  b.beam([.683*side,2.08,-.505],[.683*side,2.73,.285],.061,.055,dark);
  b.box(.683*side,2.741,0,.111,.11,1.023,dark)
 }
 b.soft(0,2.738,0,1.581,.217,.985,mint);
 b.glow(0,2.613,0,1.26,.047,.746,white);staffedSign(b,0,2.73,.539,count>1?'PACK  0'+(index+1):'PACK & SHIP','#007565');
 b.box(0,.771,.483,1.473,.195,.408,steel);
 b.box(1.508,.446,1.006,1.301,.881,1.041,nav);
 b.box(1.514,.91,1.006,1.405,.117,1.094,silver);
 b.sign('CARTONS',1.514,.558,1.54,1.116,.299,'white','#26394e');
 b.soft(-.911,1.188,.513,.396,.512,.157,nav);b.glow(-.91,1.197,.601,.303,.335,.012,0x6fe7d6);
 b.box(-.925,.722,.528,.092,.669,.087,nav);
 for(let j=0;j<7;j++){
   const cardboard=new Parts();
   cardboard.box(0,0,0,1.109,.073,.732,j%2?wood:card);
   const obj=cardboard.done();obj.position.set(x+1.515,1.01+.082*j,z+1.009);
   moving(obj,o=>{o.visible=l.cartons>j*8*count+index})
 }
 let last=cartonEvent(l,index),cycle=6.1,cell=0;
 const carton=new Parts();crate(carton,0,0,0,.694);
 carton.box(.154,.568,.033,.193,.017,.245,white);
 for(let k=0;k<7;k++)carton.box(.111+k*.015,.579,.032,.008,.014,.143,nav);
 const fold=new Parts();
 fold.box(0,0,0,.691,.053,.614,card);
 for(const a of [-1,1]){
  fold.box(a*.327,.21,0,.039,.423,.61,card);fold.box(0,.21,a*.307,.672,.423,.044,card)
 }
 const tray=packingTray(s.shipping),open=fold.done(),packer=person(2+index);
 tray.sign.position.set(x,2.457,z+.556);scene.world.add(tray.sign);
 const cartonAt=u=>[(1-u)*1.512,1.577-.633*u+.132*Math.sin(u*pi),(1-u)*1.007];
 function trayAt(){
   const lift=ease(cycle,.93,1.52),slide=ease(cycle,1.47,2.29),lower=ease(cycle,2.29,2.71);
   return [-.852*(1-slide),.931+.522*lift-.371*lower,0]
 }
 moving(packer.root,(o,t)=>{
   const event=cartonEvent(l,index);
   if(event&&event!==last&&cycle>=6&&ready()){last=event;cycle=0;cell=event.pad}
   if(cycle<6.05&&(ready()||cycle>=3))cycle+=scene.delta;
   o.visible=ready();if(!o.visible)return;
   const u=clamp(cycle/.91),[cx,cy,cz]=cartonAt(u),[tx,ty]=trayAt();
   const grab=ease(cycle,.75,1.18)*(1-ease(cycle,2.63,2.94));
   const dx=.455*(1-u)+tx*grab*.77,hold=1-ease(cycle,2.81,3.2);
   const px=cx*(1-grab)+tx*grab,py=cy*(1-grab)+ty*grab;
   o.position.set(x+dx,0,z+1.053);
   o.rotation.y=Math.atan2(dx-px,1.053-cz);
   const reach=(.32-Math.hypot(dx-px,1.053-cz))*hold;
   packer.pose({time:t,bend:(.22+.42*u)*hold,look:.23+.24*u,
     left:[-.237,py+.073,reach],right:[.237,py+.073,reach]})
 });
 moving(tray.root,o=>{
   const filled=cycle<3;
   let v=last;
   if(!filled){
     let n=index;v=null;
     for(const lot of s.shipping.lots)if(lot.ready&&n--===0){v=lot;break}
   }
   tray.show(v,filled);
   o.visible=scene.layers.flow&&!!v;
   const [dx,y]=filled?trayAt():[-.852,.931];
   o.position.set(x+dx,y,z)
 });
 moving(open,o=>{
   const u=clamp(cycle/.91),[cx,cy,cz]=cartonAt(u);
   o.visible=scene.layers.flow&&cycle<3;
   o.scale.set(1,Math.max(.12,u),1);o.position.set(x+cx,cy,z+cz)
 });
 moving(carton.done(),o=>{
   const east=p.width*ft/2+1.086,span=east-x,bend=3.686+padZ(cell),travel=(cycle-3)/3*(span+bend+1.752);
   o.visible=scene.layers.flow&&travel>=0&&cycle<6;
   o.position.set(x+Math.min(span,travel)+Math.max(0,travel-span-bend),.923,z+Math.max(0,Math.min(bend,travel-span)))
 });
 wall(x+1.506,z+1.02,1.382,1.061,1.559,'pack');wall(x,z+.06,1.474,1.32,2.864,'pack');wall(x,z+1.09,.633,.59,1.791,'pack');
 flag(x,3.32,z+.506,'Packer','pack',()=>!ready()&&(l.queue||p.bays.some(m=>!m.outside&&m.done<m.target)))
}
export function stations(p,scene,add,moving,wall,flag){
 const b=new Parts(),s=p.shop,j=sawBay(p);
 scene.trays=new Map();
 if(j>=0)bandsaw(p,j,b,scene,moving,wall,flag);
 p.bays.forEach((m,i)=>{
   const z=center(p,i),bar=roundStock(m);
   shelfDisplay(p,m,i,moving);
   if(i!==j)rack(p,m,i,b,rackX(p),rackZ(p,i),moving,wall,flag);
   if(bar){
     const dia=Math.min(.102,.024+.052*m.stock.diameter);
     const crate=new Parts();
     crate.box(0,.1,0,3.846,.126,.84,wood);
     for(const j of [-1,1]){
       crate.box(0,.22,j*.405,3.846,.214,.062,card);
       crate.box(j*1.898,.224,0,.06,.214,.859,card)
     }
     moving(crate.done(),o=>{o.visible=m.stock.staged>0;o.position.set(-4.64,0,z+1.24)});
     for(let k=0;k<12;k++){
       const item=new Parts();item.tube(0,0,0,dia,3.658,metals[m.material].metal,'x');
       moving(item.done(),o=>{o.visible=k<m.stock.staged;o.position.set(-4.64,.165+dia*(.5+Math.floor(k/6)),z+1.24+(k%6-2.5)*.119)})
     }
     for(let n=0;n<10;n++){
      const bars=new Parts();bars.tube(0,0,0,Math.min(.058,dia),3.658,n?metals[m.material].metal:silver,'x');
      moving(bars.done(),o=>{const a=m.stock.local,full=perBar(m);
        o.visible=a>n*full;
        o.scale.y=1;o.scale.x=n===0&&a?((a-1)%full+1)/full:1;
        o.position.set(-2.811-1.829*o.scale.x,1.305,z-.121+n*.062)})
     }
   }else{
     for(let k=0;k<3;k++){
       const spare=new Parts();blanks(spare,0,0,0,metals[m.material].metal);
       moving(spare.done(),o=>{o.visible=m.stock.staged>k*batch;o.position.set(-5.065,.02+.464*k,z-1.47)})
     }
     // A three-lane indexed tray presents a flat blank at the central stop.
     // Keep the lift pins flush until the previous blank has left the nest.
     const pallet=new Parts(),metal=metals[m.material].metal;
     pallet.fold(0,.963,0,1.52,.102,1.191,nav);
     pallet.fold(0,1.018,0,1.481,.012,1.167,silver);
     for(const side of [-1,1]){
       pallet.box(side*.745,1.045,0,.029,.12,1.164,steel);
       pallet.box(0,1.016,side*.585,1.465,.086,.025,amber);
       for(let j=0;j<4;j++)pallet.tube(side*.684,1.069,j*.283-.417,.029,.077,dark)
     }
     for(const i of [-1,0,1]){
       pallet.box(i*.484,1.029,0,.411,.017,1.123,dark);
       for(const k of [-1,1])pallet.box(i*.484+k*.146,1.048,0,.029,.034,1.119,steel)
     }
     pallet.sign(tag(m)+'    /    STOCK',0,.971,.601,.48,.084,'white','#21343e');
     const tray=pallet.done();tray.position.set(mx+source[0],0,z);scene.trays.set(m.id,tray);add(tray);
     const blocks=[];
     for(let k=0;k<batch;k++){
       const block=new Parts(),col=[0,-1,1][Math.floor(k/4)],row=k%4;
       block.fold(col*.484,source[1],source[2]-row*.268,.36,.08,.248,metal);
       const item=block.done();blocks.push(item);tray.add(item)
     }
     tray.update=(t,count)=>{
       const feed=ease(t,35.2,36.68);
       blocks.forEach((block,k)=>{
         // The centre lane advances one pitch. Refill from below at
         // the back of the stack instead of crossing two billets.
         const advance=t>=35.2&&k<4;
         block.visible=k<count&&(k!==0||t<1.23||advance);
         block.position.z=advance?.268*feed:0;
         block.position.y=0;
         if(advance&&k===0){
           block.position.z=-.268*(Math.min(4,count)-1);
           block.position.y=-.109*(1-ease(t,36.62,37.23))
         }
       })
     };
     tray.update(0,m.stock.local)
   }
   const h=catalog[m.kind].h;
   flag(mx,h+.674,z,tag(m)+' operator','crew',()=>!hasOperator(s,m)&&m.done<m.target);
   flag(mx,h+.674,z,tag(m)+' stock','rack:'+m.id,()=>hasOperator(s,m)&&!m.stock.ordered&&!m.stock.staged&&!m.stock.local&&m.done<m.target&&s.line.haul?.id!==m.id&&!m.stock[sourceOf(p,m)]&&(!sawing(p,m)||!m.stock.square&&!m.stock.remnant))
 });
 flag(home,2.578,doorZ(p),'Driver','crew',()=>!driveOK(s)&&p.bays.length);
 const benches=packingCount(p);
 for(let i=0;i<benches;i++)packaging(p,b,scene,moving,wall,flag,i,benches);
 add(b.done())
}
