import {barBundle,barLength,supportTop} from './round-bar.js';
import {flatBundle} from './flat-stock.js';
import {pickBox} from './picking.js';
import {tag} from './shop.mjs';
import {drawing} from './workpieces.mjs';
import {stockPath,roundStock,receivingInset,vendorDeck} from './drive.mjs';
import {makeDock} from './dock.js';
import * as T from 'three';
import {Parts} from './models.js';
import {metals} from './ops.mjs';
import {schedule,palletZ,sackSlot,truckX,shippingX,deckY,sackYard} from './freight.mjs';
import {binOffset,binZ,stackZ,stackBase,stackPitch,doorZ,sackPath,gap,bagX,bayZ} from './handling.mjs';

const ink=0x152b41,nav=0x314a60,steel=0x778b9c,alloy=0xbacbda,white=0xf6f6ef,red=0xd33426,scarlet=0xed4832,dark=0x17212d,amber=0xffbe2e,wood=0xb7834d;
const pi=Math.PI;
function motor(obj){obj.traverse(q=>q.castShadow=false);return obj}
function semi(){
 const b=new Parts();
 b.shadow(0,-2,4.48,27.624);
 b.soft(0,.58,-9.36,1.814,.402,8.018,ink);
 // Fifth wheel and twin trailer beams
 b.tube(0,1.036,-6.367,1.176,.176,dark);
 for(const side of [-1,1]){
  b.box(side*.624,.91,.445,.131,.476,15.962,nav);
  b.box(side*1.25,1.099,.445,.104,.231,15.986,alloy);
  for(let j=0;j<27;j++)b.box(side*1.307,1.116,-7.24+.589*j,.015,.087,.291,j%2?white:red);
  for(const z of [-4.5,4.612])b.box(side*1.308,1.022,z,.024,.135,.526,amber)
 }
 b.box(0,deckY-.123,.445,2.515,.206,16.026,steel);
 for(let j=-5;j<=5;j++)b.box(.22*j,deckY-.01,.445,.209,.02,15.995,j%2?0x9e774d:0xb78a5e);
 b.box(0,.71,8.412,2.464,.382,.139,ink);
 for(const side of [-1,1]){
  b.glow(side*.967,.76,8.486,.477,.163,.027,0xff4b27);
  b.box(side*.879,.715,-4.283,.163,.652,.182,ink);
  b.box(side*.879,.39,-4.283,.368,.088,.289,nav)
 }
 // Tractor steer axle and four pairs of dual rear wheels.
 for(const z of [-12.627,-7.014,-5.80,5.77,7.051]){
   const steer=z<-11;
   b.tube(0,.487,z,.214,2.157,ink,'x');
   for(const side of [-1,1]){
     for(const x of steer?[1.048]:[.734,1.058])b.tube(side*x,.49,z,.982,.303,dark,'x');
     b.tube(side*1.215,.49,z,.625,.055,alloy,'x');
     b.tube(side*1.246,.49,z,.503,.044,steel,'x');
     b.tube(side*1.28,.49,z,.287,.093,alloy,'x');
     for(let j=0;j<8;j++)b.tube(side*1.277,.49+.201*Math.sin(j*pi/4),z+.201*Math.cos(j*pi/4),.052,.042,ink,'x')
   }
 }
 b.soft(0,1.326,-12.173,1.653,1.376,2.533,scarlet);
 b.soft(0,1.577,-10.143,2.285,1.293,2.325,red);
 b.soft(0,2.549,-10.033,2.218,1.503,2.209,scarlet);
 b.soft(0,2.158,-8.797,2.362,2.387,.937,red);
 b.soft(0,3.343,-9.705,2.326,.271,2.958,scarlet);
 b.box(0,2.572,-11.145,2.082,.951,.068,ink,-.051);
 b.box(0,2.578,-11.191,.053,1.008,.071,red,-.051);
 b.box(0,3.144,-11.245,2.333,.094,.347,nav);
 for(let i=-2;i<=2;i++)b.glow(i*.429,3.39,-11.2,.156,.091,.095,amber);
 b.soft(0,1.363,-13.449,1.366,1.152,.137,alloy);
 b.box(0,1.366,-13.53,1.234,1.024,.032,dark);
 for(let i=-5;i<=5;i++)b.box(.106*i,1.369,-13.566,.035,.998,.04,alloy);
 b.box(0,.592,-13.49,2.476,.323,.25,alloy);
 for(const side of [-1,1]){
   b.soft(side*.98,1.191,-12.581,.546,.288,1.709,red);
   b.soft(side*.982,1.008,-13.302,.544,.475,.368,scarlet);
   b.glow(side*.982,1.08,-13.502,.393,.172,.049,white);
   b.soft(side*1.12,2.598,-10.282,.048,.877,1.333,ink);
   b.box(side*1.151,1.958,-10.088,.069,.081,2.193,white);
   b.box(side*1.299,2.559,-10.952,.391,.062,.063,nav);
   b.soft(side*1.461,2.598,-10.954,.149,.441,.226,steel);
   b.tube(side*1.02,.798,-9.62,.554,1.919,alloy,'z');
   for(const z of [-10.321,-8.959])b.tube(side*1.02,.798,z,.562,.087,steel,'z');
   b.tube(side*1.147,2.217,-8.227,.132,2.936,steel);
   b.tube(side*1.148,2.015,-8.227,.198,1.419,alloy);
   b.tube(side*1.148,3.687,-8.227,.09,.015,ink);
   b.box(side*1.179,1.592,-10.082,.08,.364,1.65,red);
   b.sign('FOUNDRY',side*1.223,1.59,-10.082,1.554,.299,'white','#b62518',side*pi/2);
   b.box(side*1.211,1.228,-10.33,.279,.092,1.207,steel)
 }
 const rig=motor(b.done());
 // Keep the trailer bed below the load so the cargo gets its own hit.
 const hits=[
   pickBox(rig,'loads','Flatbed',0,2.04,-9.74,2.42,2.92,3.03),
   pickBox(rig,'loads','Flatbed',0,1.02,-12.4,2.42,2.02,2.36),
   pickBox(rig,'loads','Flatbed',0,(deckY+.48)/2,.445,2.62,deckY-.48,16.026)
 ];
 let previous;
 return {rig,route(trip,machine){
   if(previous===trip)return;
   previous=trip;
   for(const hit of hits){
     hit.id=machine?'rack:'+machine.id:'loads';
     hit.label=machine?tag(machine)+' · Vendor flatbed':trip.kind==='customer'?'Customer pickup':'Scrap pickup'
   }
 }}
}
function carrierLane(edge,d,sign){
 const b=new Parts();
 b.at(edge+truckX,d+(sign===1?16.88:-14.88));
 b.box(0,-.142,sign*20,3.79,.308,40,0x586d7f);
 for(const side of [-1,1]){
   b.box(1.771*side,.026,sign*20,.081,.025,40,white);
   b.box(1.859*side,-.11,sign*20,.068,.26,40,nav)
 }
 return motor(b.done())
}
function webbing(z,left,right,height,wide){
 const b=new Parts();
 const color=wide?0xf6a62a:0x1b6f75;
 for(const a of [-1,1]){
   const pos=z+(wide?.763:.358)*a;
   const y=deckY+height;
   b.box((left+right)/2,y,pos,right-left+.058,.044,.076,color);
   for(const x of [left,right]){
     b.box(x,deckY+height/2,pos,.042,height,.071,color);
     b.box(x,deckY+.403,pos,.078,.194,.105,nav)
   }
 }
 return motor(b.done())
}
function pallet(j){
 const b=new Parts(),c=metals[j].color;
 for(const z of [-.443,0,.443])b.box(0,.076,z,1.052,.142,.116,wood);
 b.box(0,.16,0,1.062,.069,1.06,0xd9ad78);
 b.soft(0,.604,0,.972,.849,.965,white);
 b.soft(0,.938,0,.897,.263,.887,0xe1e6e4);
 b.tube(0,1.065,0,.264,.106,white);b.tube(0,1.087,0,.285,.033,c);
 for(const a of [-1,1]){
   b.box(0,.798,a*.482,.913,.094,.033,c);
   b.box(a*.482,.798,0,.033,.094,.913,c);
   for(const d of [-1,1]){
    b.box(a*.488,.654,d*.491,.054,.958,.054,nav);
    b.box(a*.382,.976,d*.345,.047,.273,.081,c,.258*d,0,-.654*a)
   }
   b.box(a*.498,1.119,0,.053,.062,1.051,steel);
   b.box(0,1.119,a*.498,1.046,.062,.053,steel);
   b.sign(metals[j].short,0,.556,.49*a,.753,.232,'white',c,a>0?0:pi);
   b.sign(metals[j].short,.49*a,.556,0,.753,.232,'white',c,a*pi/2)
 }
 const root=motor(b.done());
 pickBox(root,'reclaim','Super sack · '+metals[j].short,0,.575,0,1.062,1.15,1.06);
 return root
}
// Transfer the lot's card from the vendor deck to the moving forks.
// Each load has its own local orientation and stack height.
export function stockTargets(round,flats,crate,pallet){
 const bars=pickBox(round,'stock','Round stock',0,.076,0,barLength,.152,.68);
 const flat=pickBox(flats,'stock','Flat stock',0,.06,0,.56,.12,barLength);
 const box=pickBox(crate,'stock','Blank crate',0,.198,0,.926,.396,.904);
 const skid=pallet&&pickBox(pallet,'stock','Blank pallet',0,.09,0,.933,.18,.866);
 let last;
 return (m,h)=>{
   if(h===last)return;
   const hit=round.visible?bars:flats.visible?flat:crate.visible?box:skid;
   if(!hit)return;
   last=h;
   hit.id=(h.source==='inbound'?'rack:':'feeder:')+m.id;
   if(h.source==='feed')hit.id='saw';
   if(h.source==='putaway')hit.id='warehouse';
   const item=hit===bars?'round bar':hit===flat?'flat bar':'blank';
   hit.label=tag(m)+' · '+metals[m.material].short+' · '+h.qty+' '+item+(h.qty===1?'':'s');
   if(hit===bars)hit.box.max.y=Math.max(.152,supportTop+round.userData.diameter*Math.ceil(round.userData.barCount/12));
   if(hit===flat)hit.box.max.y=.08+drawing(m).geometry.thickness*.001*Math.ceil(flats.userData.barCount/4);
   if(hit===skid)hit.box.max.y=Math.max(.18,.135+drawing(m).geometry.thickness*.001*Math.ceil(pallet.userData.blankCount/12))
 }
}
// The same skid and quantity on each side of the pickup event. Tines
// slide between the stringers, below the floor of the crate.
export function vendorCrate(){
 const b=new Parts(),pieces=[];
 for(const z of [-.405,0,.405])b.box(0,.04,z,.926,.08,.085,wood);
 b.box(0,.098,0,.926,.036,.904,0xc1874c);
 for(const side of [-1,1]){
   b.box(0,.252,side*.434,.922,.288,.041,0xba8148);
   b.box(.438*side,.252,0,.046,.288,.831,0xc88c54)
 }
 for(let i=0;i<12;i++){
   const part=new Parts();
   part.soft(.203*(i%4-1.5),.143,.251*(Math.floor(i/4)-1),.165,.053,.239,alloy);
   const o=part.done();pieces.push(o);b.root.add(o)
 }
 const root=b.done();
 root.update=qty=>pieces.forEach((o,i)=>o.visible=i<qty);
 return root
}
export function deck(p,scene,add,moving,wall,containers,piles){
 const f=p.shop.freight,e=-p.width*.1524,d=doorZ(p);
 const base=new Parts(),root=scene.yard;
 base.at(e,d);
 base.box(-18.493,.002,1,3.79,.027,31.8,0x586d7f);
 for(const x of [-20.264,-16.691]){
  base.box(x,.026,1,.081,.025,31.6,white);
  for(let i=0;i<27;i++)base.box(x+(x<-18?.233:-.233),.029,-14.27+i*1.151,.339,.021,.112,amber,0,.346)
 }
 for(let i=0;i<16;i++)base.box(-13.86,.006,-12.45+1.872*i,.08,.018,.891,white);
 const pads=[];
 for(let i=0;i<4;i++){
  if(!containers[i])continue;
  const z=binZ(i,f.binSlots),pad=new Parts();pad.at(e,d);
  pad.box(-binOffset,.008,z,2.966,.019,2.749,0x687d8f);
  for(const a of [-1,1])pad.box(-binOffset,.023,z+a*1.307,2.991,.028,.093,metals[i].color);
  for(let k=0;k<5;k++)pad.box(-5.117-k*.454,.013,z,.251,.034,.067,metals[i].color);
  pad.sign(metals[i].short,-11.343,.034,z,1.867,.487,'white',metals[i].color,pi/2,true);
  pickBox(pad.root,'reclaim','Scrap bay · '+metals[i].short,e-binOffset,.014,d+z,2.966,.028,2.749);
  pads[i]=pad.done();root.add(pads[i])
 }
 base.sign('FLATBED EXCHANGE',truckX,.035,-1,10.482,1.037,'#d3e0e9','#3c5266',pi/2,true);
 const spots=sackYard(p)?f.pads:0;
 for(let i=0;i<spots;i++){
  const z=stackZ(i);
  base.box(-binOffset,.014,z,1.747,.036,1.462,0x53697d);
  for(const t of [-1,1]){
    base.box(-binOffset,.045,z+t*.709,1.808,.024,.059,amber);
    base.box(-binOffset+t*.871,.045,z,.066,.024,1.496,amber)
  }
  base.sign('S'+(i+1),-8.071,.048,z,.69,.469,'#ffdb79','#263a51',pi/2,true);
  wall(e-binOffset,d+z,1.122,1.11,3.43);
  pickBox(base.root,'reclaim','Super sack storage · S'+(i+1),e-binOffset,.029,d+z,1.78,.058,1.46)
 }
 if(spots){
   const z=(stackZ(0)+stackZ(spots-1))/2;
   base.sign('SUPER SACKS',-6.878,.024,z,Math.min(4.546,spots*1.62),spots>1?.64:.32,'white','#344e64',pi/2,true);
   base.sign('3 HIGH MAX',-6.28,.024,z,Math.min(3.08,spots*1.62),spots>1?.49:.32,'white','#455e70',pi/2,true)
 }
 root.add(base.done());
 const {rig,route}=semi(),dock=makeDock(p,add,wall);
 root.add(rig);
 const round=barBundle();
 round.name='Vendor round stock';
 round.rotation.y=-pi/2;round.position.set(vendorDeck.offset,deckY,vendorDeck.loadZ);
 rig.add(round);scene.vendorBars=round;
 const flats=flatBundle();
 flats.name='Vendor flat stock';
 flats.rotation.y=pi;flats.position.copy(round.position);
 rig.add(flats);scene.vendorFlats=flats;
 const crate=vendorCrate();crate.position.copy(round.position);crate.rotation.y=pi;rig.add(crate);
 const incoming=[round,flats,crate];
 const targetStock=stockTargets(round,flats,crate);
 const entrance=carrierLane(e,d,1),exit=carrierLane(e,d,-1);
 root.add(entrance,exit);
 const straps=[];
 for(let j=0;j<5;j++){
   const tie=webbing(-6.33+j*2.49,-1.249,1.249,1.864,true);rig.add(tie);straps.push(tie)
 }
 const bagTies=[];
 for(let i=0;i<18;i++){
   const band=webbing(0,-.529,.529,stackPitch,false);
   rig.add(band);bagTies.push(band)
 }
 const orderTies=Array.from({length:6},(_,i)=>{
   const tie=webbing(0,-.662,.662,1.182,false);rig.add(tie);return tie
 });
 const pool=metals.map(()=>[]);
 function getBag(g,x,y,z,ang=0){
   const list=pool[g];let a=list.find(o=>!o.visible);
   if(!a){a=pallet(g);add(a);list.push(a)}
   a.visible=true;a.position.set(x,y,z);a.rotation.y=-ang
 }
 const local=(obj,x,y,z,ang=0)=>{obj.position.set(e+x,y,d+z);obj.rotation.y=-ang};
 const road={x:-13.86,z:-8.71,a:pi/2,l:.06,reach:1.94,truckZ:0,label:'Yard ready'};
 const frame=()=>{
  for(const a of pool)for(const o of a)o.visible=false;
  const r=f.rig,path=r?schedule(r):null,pos=r?path.at(r.time):road;
  scene.haulerPose=r?{...pos,x:e+pos.x,z:d+pos.z}:null;
  rig.visible=entrance.visible=exit.visible=!!r;
  const h=p.shop.line.haul,vendor=h?.source==='inbound',machine=vendor&&p.bays.find(m=>m.id===h.id);
  incoming.forEach((o,i)=>o.visible=!!machine&&!h.picked&&i===(roundStock(machine)?0:machine.stock.method==='saw'?1:2));
  if(round.visible)round.update(machine,h.qty);
  if(flats.visible)flats.update(machine,h.qty);
  if(crate.visible)crate.update(h.qty);
  if(vendor){
    route(h,machine);
    if(machine&&!h.picked)targetStock(machine,h);
    const v=stockPath(p,h).at(h.time);
    rig.visible=v.truckZ>-26.9;
    local(rig,vendorDeck.loadX-vendorDeck.offset,0,-receivingInset-vendorDeck.loadZ+v.truckZ);
    for(const tie of [...straps,...orderTies,...bagTies])tie.visible=false
  }
  if(r){
    route(r);
    const x=r.kind==='customer'?-2*e+shippingX:truckX;
    local(rig,x,0,pos.truckZ);exit.position.x=entrance.position.x=x-truckX;
    const inbound=r.time<path.entry,depart=r.time>=path.departure;
    straps.forEach((band,i)=>band.visible=(inbound&&i>0&&i<=r.grades.length&&!r.returns.includes(r.grades[i-1]))||(depart&&i<r.grades.length));
    orderTies.forEach((tie,i)=>{
      tie.visible=depart&&i<r.pallets.length;
      tie.position.z=palletZ(r,i);
      tie.scale.y=r.pallets[i]?.count<=6?.594:1;
      tie.position.y=deckY*(1-tie.scale.y)
    });
    bagTies.forEach((tie,i)=>{
      tie.visible=depart&&i<r.bags.length;
      if(tie.visible){
        const [x,z]=sackSlot(r,i);tie.position.set(x-truckX,0,z)
      }
    })
  }
  dock(r,path,pos);
  f.stacks.forEach((list,i)=>list.forEach((v,k)=>getBag(v.grade,e-binOffset,stackBase+k*stackPitch,d+stackZ(i))));
  for(let j=0;j<4;j++){
   if(!containers[j])continue;
   const scheduled=!!r&&r.grades.includes(j);
   pads[j].visible=containers[j].visible=f.binSlots[j]!=null;
   containers[j+4].visible=scheduled&&!r.returns.includes(j);
   if(!scheduled)local(containers[j],-binOffset,0,binZ(j,f.binSlots));
   const b=p.shop.bins[j],kg=scheduled?r.weights[j]:b.kg;
   piles[j].position.y=.401+1.054*Math.min(1,kg/b.cap);piles[j].visible=kg>0
  }
  if(r){
    for(const item of path.items){
     const start=r.time<item.pick,end=r.time>=item.place;
     if(item.type==='order'||item.type==='bag'&&start)continue;
     const [x,y,z,a]=start||end?(()=>{
       const [X,Z,H]=start?item.src:item.dst;
       return [X,H,Z+(X<-16?pos.truckZ:0),0]
     })():[pos.x+Math.cos(pos.a)*pos.reach,pos.l-.05,pos.z+Math.sin(pos.a)*pos.reach,pos.a];
     if(item.type==='bag')getBag(item.grade,e+x,y,d+z,a);
     else local(containers[item.grade+(item.type==='empty'?4:0)],x,y,z,a)
    }
  }
  const mv=f.move;
  if(mv&&mv.picked&&!mv.placed){
    const a=sackPath(p,mv).at(mv.time);
    getBag(mv.grade,a.x+gap*Math.cos(a.a),a.l-.05,a.z+gap*Math.sin(a.a),a.a)
  }
  if(f.jobs.length){
    const seen=new Set();
    for(const job of f.jobs){
      if(seen.has(job.id))continue;
      seen.add(job.id);
      const i=p.bays.findIndex(m=>m.id===job.id);
      if(i>=0)getBag(job.grade,bagX,0,bayZ(p,i)-2.41);
      else if(!mv||!mv.picked)getBag(job.grade,-5.1,0,d)
    }
  }
 };
 scene.binFills.push(frame)
}
