import {materialStatus} from './material-status.mjs';
import {coversPost} from './presence.mjs';
import {machineSize} from './sizes.mjs';
import {placeBarRack} from './bar-rack.js';
import {placeBarStage} from './bar-stage.js';
import {barAttendant} from './bar-attendant.js';
import {placeMillStock} from './mill-dock.js';
import {sawRacks,sawPlacement} from './saw-rack.js';
import {blankPallet} from './blank-pallet.js';
import {rearInfeed} from './saw-infeed.js';
import {flatBundle} from './flat-stock.js';
import {drawing} from './workpieces.mjs';
import {packingStations} from './packing-station.js';
import {blankFlow} from './saw.mjs';
import * as T from 'three';
import {work} from './ops.mjs';
import {Parts} from './models.js';
import {person} from './people.js';
import {rackX,rackZ,roundStock,sawBay,sawHead,sawing,sawX,sawLayout,sawOrders,flatPickupY} from './drive.mjs';
import {staffed,driveOK,hasOperator,onShift,cartCrew} from './materials.mjs';
import {crewNeeded,canCover} from './personnel.mjs';
import {workerFor} from './shift-roster.mjs';
import {handLoading} from './handling.mjs';
import {crewPose} from './crew-path.mjs';
import {ft,mx,center,tag} from './shop.mjs';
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
 face.userData.own=true;face.position.set(rackX(p)-.355,roundStock(m)?3.31:i===sawBay(p)?2.84:2.49,rackZ(p,i));
 face.rotation.set(-.39,Math.PI/2,0,'YXZ');
 let last;
 moving(face,()=>{
   const a=m.stock,qty=roundStock(m)?'Ø'+a.diameter+'″   /   '+a.round+' BARS':a.method==='saw'?a.square+' LONG / '+a.cut+' CUT':a.bought+' BLANKS';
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
 const raw=sawing(p,m),a=m.stock;
 const metal=metals[m.material];
 b.at(x,z);b.shadow(0,0,2.35,raw?5.248:2.873);
 if(raw){
  for(const k of [-1,1]){
   b.box(-.506,1.213,k*1.742,.116,2.426,.138,nav);
   b.box(0,.106,k*1.742,1.281,.144,.19,dark);
   b.box(-.5,.714,k*1.742,.127,1.355,.149,steel)
  }
  b.box(-.516,2.235,0,.08,.168,3.674,nav);
  // Separate one length for pickup above the balance of the bundle.
  for(const pickup of [false,true]){
    const flats=flatBundle();flats.rotation.y=pi;
    flats.position.set(x,pickup?flatPickupY:.461,z);
    moving(flats,o=>{
      const l=p.shop.line,h=l.haul;
      const assigned=h?.id===m.id&&h.source==='feed';
      const reserved=assigned||l.sawReady===m.id;
      const count=pickup?Number(assigned&&!h.picked):a.square-Number(reserved);
      o.update(m,count,pickup?1:a.flatPack||a.square)
    });
    for(const dz of [-1.34,1.34])b.box(0,flats.position.y-.061,dz,1.017,.122,.15,pickup?mint:amber)
  }
  staffedSign(b,0,2.203,1.893,tag(m)+'  •  FLAT BAR','#253c50');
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
 const S=sawLayout(p),motion=rearInfeed(p,scene,b,moving,wall);
 const job=()=>p.bays.find(m=>m.id===l.sawId),busy=()=>!!l.sawId&&staffed(s,'attendant');
 b.at(x,z+head);b.shadow(0,-.251,1.967,1.426);
 b.at(x,z+head-.746);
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
 b.at(x,z+head-.442);
 b.box(-.532,1.278,.392,.152,1.249,.208,dark);
 for(const side of [-1,1]){
  // Opposed moving jaws grip the 124 mm faces. Leave the blade
  // slot open and support the offcut on the other side of the kerf.
  const jaw=new Parts();
  jaw.fold(side*.058,.856,0,.099,.117,.192,nav);
  jaw.box(side*.005,.856,0,.01,.087,.188,steel);
  for(const end of [-1,1])jaw.tube(side*.059,.919,end*.063,.019,.008,silver);
  const block=jaw.done();block.name='Saw jaw '+side;
  moving(block,o=>{
    const grip=motion()?.clamp??0;
    o.position.set(x+side*(.062+.056*(1-grip)),0,S.z-.133)
  });
  b.tube(.295*side,.842,.309,.069,.229,silver,'x');
  b.fold(.382*side,.849,.309,.088,.121,.19,blue)
 }
 b.box(0,.795,.317,.795,.05,.214,steel);
 b.at(x,z+head-.442);
 // The controls face the operator's protected side of the station.
 const C=new Parts();
 C.box(0,1.083,0,.073,1.044,.076,dark);
 C.fold(0,1.456,0,.406,.437,.122,nav);
 C.box(0,1.509,.063,.361,.229,.015,0x111b21);
 C.glow(0,1.509,.073,.328,.201,.008,0x254663);
 for(let k=0;k<4;k++){
   C.glow(-.084,1.574-.039*k,.08,.06,.01,.005,0xabcfe2);
   C.glow(.054,1.574-.039*k,.08,.126,.01,.005,k===1?0x48dbbc:0x839daa);
   C.box(-.119+k*.049,1.321,.077,.036,.032,.026,silver)
 }
 C.tube(.13,1.32,.071,.092,.021,amber,'z');C.tube(.13,1.32,.097,.058,.045,0xd0231a,'z');
 C.box(0,1.76,0,.062,.251,.063,dark);C.tube(0,1.957,0,.113,.184,mint);
 const controls=C.done();controls.position.set(x+(i?-.776:.76),0,S.z+(i?-.221:-.155));
 controls.rotation.y=i?-pi/2:-.652;b.root.add(controls);
 b.at(x,z);
 // The takeoff stop supports the parted blank until the operator lifts it.
 b.fold(0,.75,head+.208,.293,.087,.372,nav);
 for(let j=0;j<6;j++)b.tube(0,.795,head+.043+j*.061,.05,.277,steel,'x');
 staffedSign(b,0,2.194,head-.059,'CNC BANDSAW','#1756b7');
 const saw=new Parts();
 // A raised bridge, with the band exposed only between its two guides.
 saw.fold(0,.284,0,1.432,.198,.316,white);
 saw.fold(0,.283,.159,1.221,.156,.029,0x273341);
 saw.box(0,.194,.168,1.26,.027,.02,blue);
 saw.sign('F O U N D R Y',0,.287,.178,.55,.087,'white','');
 saw.fold(0,.286,-.163,1.083,.104,.019,nav);
 saw.sign('F O U N D R Y',0,.283,-.175,.463,.069,'white','',pi);
 saw.box(0,.168,0,.821,.024,.171,nav);
 saw.box(0,-.121,0,1.121,.042,.0032,silver);
 const teeth=new Parts();
 for(let j=-19;j<=19;j++)teeth.box(.012*j,-.143,0,.006,.006,.0032,steel,0,0,pi*.25);
 const band=teeth.done();
 for(const side of [-1,1]){
  saw.fold(side*.536,.175,0,.361,.424,.362,white);
  saw.soft(side*.54,-.012,0,.334,.229,.307,0x354452);
  saw.fold(side*.25,.087,0,.08,.179,.099,nav);
  saw.fold(side*.25,-.058,0,.062,.129,.083,steel);
  saw.tube(side*.254,-.087,.051,.047,.027,dark,'z');
  saw.tube(side*.254,-.087,.072,.022,.015,silver,'z');
  saw.box(side*.374,.096,.188,.025,.362,.019,silver);
  saw.tube(side*.536,.136,.192,.281,.028,dark,'z');
  saw.tube(side*.536,.136,.209,.226,.026,steel,'z');
  saw.tube(side*.536,.136,.231,.131,.023,silver,'z');
  for(let j=0;j<6;j++)saw.tube(side*.536+.092*Math.cos(j*pi/3),.136+.092*Math.sin(j*pi/3),.226,.013,.01,dark,'z')
 }
 scene.sawPose=motion;
 const target=()=>sawPlacement(p,job(),busy()?motion().outfeed:0,x,z+head);
 const cuttingHead=saw.done();cuttingHead.add(band);cuttingHead.name='Bandsaw head';
 moving(cuttingHead,o=>{
   let y=1.524;
   if(job()){
     const {approach,plunge,retract}=motion();
     // Tooth tips approach the top of the 40 mm bar, then cut at a
     // constant feed before the head retracts for outfeed.
     band.position.x=approach>0&&retract<1?-.012*((l.cutTime*6.7)%1):0;
     y-=.5165*approach+.043*plunge-.5595*retract
   }
   o.position.set(x,y,z+head)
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
 const sawOperator=person(1);sawOperator.root.name='Saw operator';
 moving(sawOperator.root,(o,t)=>{
   const worker=workerFor(p,'saw');
   o.visible=!!worker;
   if(!o.visible)return;
   sawOperator.dress(worker);
   const a=job()?motion():null,u=a?.outfeed||0;
   const v=u?target():null;
   const contact=ease(u,.045,.18),carry=ease(u,.22,.67);
   // The end bay faces the short transverse takeoff. For an inline
   // outfeed the operator stays on the wall side for the whole stroke.
   // Wait for the head to rise, then step up to the takeoff. A longer
   // machine stroke should never stretch the walk to the next pallet.
   const approach=a?ease(a.retract,.78,.99):0,back=ease(u,.77,1);
   const swing=approach-back;
   o.position.set(S.operatorX+(i?.308:0)*swing,0,S.operatorZ+(i?(.448+.402*carry)*swing:0));
   const yaw=i?-pi/2-.782*swing:-.673+(1.464*contact-2.292*carry)*(1-back);
   o.rotation.y=yaw;
   const press=busy()?Math.sin(a.feed*pi)**12:0;
   const reach=side=>{
     if(!contact)return side>0?[i?.143:.095,1.321,i?-.213:-.351-.131*press]:undefined;
     const dx=v.x-o.position.x,dz=v.z-o.position.z;
     return [dx*Math.cos(yaw)-dz*Math.sin(yaw)+side*.058,v.y,-Math.max(.181,dx*-Math.sin(yaw)-dz*Math.cos(yaw))]
   };
   sawOperator.pose({time:t,turn:.069,look:.24,bend:contact*(v&&v.y<1?.42:.11),left:reach(-1),right:reach(1),
     walk:(.544*(approach+back)+.402*(carry+back))/1.23,
     stride:i?Math.min(1,Math.sin(pi*swing)*.9+.32*Math.sin(pi*carry)):0,
     stepX:back>0?-.69:.69,stepZ:back>0?.72:-.72})
 });
 wall(x,S.z-.209,1.521,1.21,2.186,'saw');
 flag(x+.46,2.75,z,'Saw operator',s.personnel?'personnel':'stock',()=>onShift(s)&&!staffed(s,'attendant')&&(s.personnel?crewNeeded(p,'saw')&&!canCover(s,'saw'):p.bays.some(m=>sawing(p,m)&&m.done<m.target)))
}
export function stations(p,scene,add,moving,wall,flag){
 const b=new Parts(),s=p.shop,j=sawBay(p),rear=sawOrders(p).slice(0,2);
 scene.trays=new Map();scene.barStages=new Map();scene.barRacks=new Map();
 if(j>=0)bandsaw(p,j,b,scene,moving,wall,flag);
 sawRacks(p,scene,add,moving,wall);
 p.bays.forEach((m,i)=>{
   const z=center(p,i),bar=roundStock(m);
   if(!rear.includes(m))shelfDisplay(p,m,i,moving);
   if(bar){
     placeBarRack(p,m,i,scene,add,moving,wall);
     placeBarStage(p,m,i,scene,add,moving,wall)
   }else{
     if(!rear.includes(m))rack(p,m,i,b,rackX(p),rackZ(p,i),moving,wall,flag);
     placeMillStock(p,m,i,scene,add)
   }
   const h=machineSize(m).h;
   const operatorMissing=()=>onShift(s)&&!hasOperator(s,m)&&m.done<m.target&&(!s.personnel||crewNeeded(p,m.id)&&!canCover(s,m));
   flag(mx,h+.674,z,tag(m)+' operator',s.personnel?'personnel':'crew',operatorMissing);
   flag(mx,h+.674,z,'Material','material:'+m.id,el=>{
     if(m.stock.local||m.done>=m.target||!onShift(s)||operatorMissing())return false;
     const info=materialStatus(p,m);
     if(info.tone==='ok'||info.action==='none'&&info.tone==='blocked')return false;
     const text=tag(m)+' · '+info.title;
     if(el&&el.textContent!==text){el.textContent=text;el.dataset.supply=info.tone}
     if(el&&el.title!==info.detail)el.title=info.detail;
     return true
   })
 });
 if(scene.barStages.size)barAttendant(p,scene);
 scene.crewWalkers=[];
 for(const worker of s.personnel?.workers||[]){
   const rig=person(worker.id);
   rig.root.name=(s.personnel.flex?'Employee · ':'Machinist · ')+worker.name;
   scene.crewWalkers.push(rig.root);
   moving(rig.root,(o,t)=>{
     const m=typeof worker.at==='number'&&p.bays.find(m=>m.id===worker.at);
     // While working, the station animates this same employee's hands.
     const post=String(worker.at);
     const idleLoader=post.startsWith('bar:')&&!scene.barStages.get(+post.slice(4))?.operator.visible;
     o.visible=onShift(s)&&!!s.personnel?.workers.includes(worker)&&!!(worker.stop||worker.to!=null||worker.at==null||
       idleLoader||post.startsWith('coolant:')||worker.at==='saw'&&j<0||m?.auto&&!handLoading(m)&&cartCrew(s,m)!=='operator');
     if(!o.visible)return;
     rig.dress(worker);
     const a=crewPose(p,worker);
     const trip=worker.to!=null,near=trip&&worker.walk>worker.travel/2;
     const end=near?String(worker.to):post;
     const stop=trip?1-ease(near?worker.travel-worker.walk:worker.walk,0,.56):0;
     // Step onto the cab sill or ease down into the packaging chair
     // before handing off to the seated employee at that post.
     const cab=end==='driver'?stop:0,chair=end.startsWith('pack:')?stop:0;
     const service=!trip&&s.personnel.service?.[post]||0;
     const reach=ease(service,0,1.1);
     o.position.set(a.x,.217*cab,a.z);o.rotation.y=a.yaw;
     rig.pose({time:t,walk:a.walk,stride:a.stride,look:.11+.29*reach,squat:.25*chair,
       bend:.24*reach+.17*cab,right:reach?[.19,.964+.058*Math.sin(service*1.6),-.476*reach]:undefined})
   })
 }
 flag(home,2.578,doorZ(p),'Driver',s.personnel?.flex?'personnel':'crew',()=>onShift(s)&&!driveOK(s)&&!coversPost(s,'driver')&&p.bays.length);
 packingStations(p,scene,moving,wall,flag);
 add(b.done())
}
