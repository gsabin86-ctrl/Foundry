import {placeMillStock} from './mill-dock.js';
import {sawRacks,sawPlacement} from './saw-rack.js';
import {blankPallet} from './blank-pallet.js';
import {lengthYield,drawing} from './workpieces.mjs';
import {packingStations} from './packing-station.js';
import {sawMotion,blankFlow} from './saw.mjs';
import * as T from 'three';
import {work} from './ops.mjs';
import {Parts} from './models.js';
import {person} from './people.js';
import {rackX,rackZ,roundStock,sawBay,sawHead,sawing,sawX} from './drive.mjs';
import {staffed,driveOK,perBar,hasOperator,sourceOf} from './materials.mjs';
import {ft,mx,center,tag,catalog} from './shop.mjs';
import {metals} from './ops.mjs';
import {home,doorZ} from './handling.mjs';
import {ease,interpolate} from './transfer.mjs';
const steel=0x74899a,dark=0x203448,nav=0x334e69,silver=0xc1ced6,blue=0x2766db,
 mint=0x12a48e,white=0xf7f9f8,amber=0xffab29,wood=0xb77b43,card=0xd99c5c;
const pi=Math.PI;
function slats(b,x,z,y){
 for(const dx of [-.432,0,.432])b.box(x+dx,y+.065,z,.116,.122,1.087,wood);
 for(let k=-3;k<=3;k++)b.box(x,y+.147,z+k*.159,1.139,.059,.142,card)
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
  // Separate the load allocated to the lift from the lower reserve.
  // After pickup only the uncollected balance is still on this shelf.
  for(let k=0;k<2;k++){
    const item=blankPallet();
    item.rotation.y=pi;
    item.position.set(x,k?.927:.209,z);
    moving(item,o=>{
      const {stack,pickup}=blankFlow(p,m);
      const qty=k?stack:pickup;
      o.visible=qty>0;if(qty)o.update(m,qty)
    })
  }
  b.fold(0,.881,0,1.021,.092,.907,nav);
  for(const j of [-1,1])b.box(0,.457,j*.475,1.02,.732,.039,steel);
  for(const side of [-1,1])b.box(-.556,.991,side*.53,.077,1.98,.075,steel);
  b.box(-.55,2.01,0,.116,.206,1.171,nav);
  staffedSign(b,0,1.876,.62,tag(m)+(a.method==='machined'?'  •  MACHINED':'  •  BLANKS'),'#91562c');
  b.sign(metal.short,.034,1.566,.626,1.032,.25,'white',metal.color);
  wall(x,z,1.32,1.35,2.1,'rack:'+m.id)
 }
}
function bandsaw(p,i,b,scene,moving,wall,flag){
 const x=sawX(p),z=rackZ(p,i),s=p.shop,l=s.line,head=sawHead(i);
 const job=()=>p.bays.find(m=>m.id===l.sawId),busy=()=>!!l.sawId&&staffed(s,'attendant');
 b.at(x,z);b.shadow(0,-.383,2.921,5.71);
 // One magazine alongside the roller infeed, with a short take-off table.
 for(const dz of [-2.18,-.45,.942]){
  b.box(-.591,.152,dz,i?.991:.655,.246,.203,dark);
  b.box(i?-1.038:-.848,.63,dz,.097,1.109,.111,nav);
  b.box(-.686,.745,dz,.439,.138,.142,amber)
 }
 for(let j=0;j<3;j++){
   const bundle=new Parts();bundle.soft(0,0,0,.124,.04,3.658,j===2?steel:silver);
   const obj=bundle.done();obj.position.set(x-.746,.834+.041*j,z-.369);
   moving(obj,o=>o.visible=p.bays[i].stock.square>j)
 }
 for(const a of [-1,1]){
   b.box(.356*a,.657,-.983,.084,.178,3.503,nav);
   for(const dz of [-2.422,-1,.2,.804])b.box(.355*a,.325,dz,.114,.65,.125,steel);
 }
 for(let k=0;k<19;k++)b.tube(0,.759,-2.581+.18*k,.123,.662,steel,'x');
 b.at(x,z+head-.442);
 b.fold(0,.398,.32,1.276,.724,1.008,0x263440);
 b.fold(0,.653,.32,1.297,.164,1.041,white);
 b.box(0,.712,.32,1.301,.043,1.056,blue);
 b.fold(0,.35,.825,1.204,.381,.036,nav);
 for(const s of [-1,1]){
   b.fold(.628*s,.351,.314,.045,.387,.901,0x36414c);
   if(s<0)for(let j=0;j<8;j++)b.box(.654*s,.222+j*.029,.267,.011,.013,.521,dark);
   b.box(.572*s,.347,.858,.018,.139,.024,silver)
 }
 // Fit the saw's setup toolbox below the pendant, inside the existing base.
 b.fold(.655,.355,.321,.023,.411,.842,0x8f1e26);
 for(let j=0;j<3;j++){
   const y=.221+j*.106;
   b.fold(.669,y,.321,.017,.097,.804,0xcd2530);
   b.box(.679,y+.012,.321,.008,.024,.711,dark);
   b.box(.685,y+.029,.321,.012,.017,.721,silver);
   b.box(.681,y-.024,.606,.006,.031,.11,white)
 }
 b.sign('SAW   /   SETUP TOOLS',.669,.524,.321,.578,.063,'white','#5b1424',pi/2);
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
 // The takeoff stop supports the parted blank until the operator lifts it.
 b.fold(.059,.749,head+.307,.539,.087,.389,nav);
 for(let j=0;j<5;j++)b.tube(.048,.795,head+.163+j*.073,.05,.476,steel,'x');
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
 const motion=()=>sawMotion(l,job());
 const target=()=>sawPlacement(p,job(),motion().outfeed,x,z+head);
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
 // Each outfeed blank uses its own drawing and alloy, and shares
 // its last pose with the first occupied seat on the correct skid.
 for(const m of p.bays.filter(m=>sawing(p,m))){
   const billet=new Parts(),g=drawing(m).geometry;
   billet.fold(0,0,0,g.height*.001,g.thickness*.001,g.width*.001,metals[m.material].metal);
   const part=billet.done();part.name='Saw takeoff '+tag(m);
   moving(part,o=>{
     o.visible=job()===m&&motion().plunge>=1;
     if(!o.visible)return;
     const v=target();
     o.position.set(v.x,v.y,v.z);o.rotation.y=v.yaw
   })
 }
 const sawOperator=person(1);
 moving(sawOperator.root,(o,t)=>{
   o.visible=staffed(s,'attendant');
   if(!o.visible)return;
   const a=job()?motion():null,u=a?.outfeed||0;
   const v=u?target():null;
   const contact=ease(u,.045,.18),carry=ease(u,.22,.67);
   const homeX=x+1.278,homeZ=z+head-.545;
   const atRack=i?x+.84:x+1.283,front=i?z+.75:z+.572;
   const fromX=i?x+.817:x+.721,fromZ=i?z+head+.274:z+head-.098;
   const come=ease(a?.retract||0,.17,.94),back=a?1-ease(a.feed,0,.48):0;
   const px=interpolate(interpolate(homeX,fromX,come),atRack,carry);
   const pz=interpolate(interpolate(homeZ,fromZ,come),front,carry);
   o.position.set(interpolate(px,atRack,back),0,interpolate(pz,front,back));
   const yaw=pi/2+(i?.72:pi/2)*Math.max(carry,back);
   o.rotation.y=yaw;
   const press=busy()?Math.sin(a.feed*pi)**12:0;
   const reach=side=>{
     if(!contact)return side>0?[.134,1.409,-.42-.137*press]:undefined;
     const dx=v.x-o.position.x,dz=v.z-o.position.z;
     return [dx*Math.cos(yaw)-dz*Math.sin(yaw)+side*.07,v.y,-Math.max(.236,dx*-Math.sin(yaw)-dz*Math.cos(yaw))]
   };
   sawOperator.pose({time:t,turn:.09,look:.26,bend:contact*(v&&v.y<1?.52:.14),left:reach(-1),right:reach(1),
     walk:come+carry-back,stride:Math.sin(pi*carry)*.64,stepX:-1,stepZ:0})
 });
 wall(x-.212,z-.369,1.849,4.665,2.186,'stock');
 flag(x+.46,2.75,z,'Saw operator','stock',()=>!staffed(s,'attendant')&&p.bays.some(m=>sawing(p,m)&&m.done<m.target))
}
export function stations(p,scene,add,moving,wall,flag){
 const b=new Parts(),s=p.shop,j=sawBay(p);
 scene.trays=new Map();
 if(j>=0)bandsaw(p,j,b,scene,moving,wall,flag);
 sawRacks(p,scene,add,moving,wall);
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
   }else placeMillStock(p,m,i,scene,add);
   const h=catalog[m.kind].h;
   flag(mx,h+.674,z,tag(m)+' operator','crew',()=>!hasOperator(s,m)&&m.done<m.target);
   flag(mx,h+.674,z,tag(m)+' stock','rack:'+m.id,()=>hasOperator(s,m)&&!m.stock.ordered&&!m.stock.staged&&!m.stock.local&&m.done<m.target&&s.line.haul?.id!==m.id&&!m.stock[sourceOf(p,m)]&&(!sawing(p,m)||!m.stock.square&&!m.stock.remnant))
 });
 flag(home,2.578,doorZ(p),'Driver','crew',()=>!driveOK(s)&&p.bays.length);
 packingStations(p,scene,moving,wall,flag);
 add(b.done())
}
