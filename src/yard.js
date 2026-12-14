import {barBundle} from './round-bar.js';
import {blankPallet} from './blank-pallet.js';
import {sackSize} from './shipping.mjs';
import {deck} from './transport.js';
import {sackPath,pendingBag,bagX} from './handling.mjs';
import {stockPath} from './drive.mjs';
import {driveOK} from './materials.mjs';
import * as T from 'three';
import {Parts,forklift} from './models.js';
import {driver} from './amenities.js';
import {ft,center,mx,raw,tag,catalog} from './shop.mjs';
import {active,metals,hours} from './ops.mjs';
import {pathFor,doorZ,yardZ,binOffset,yardWidth,home,pickup,gap} from './handling.mjs';
const ink=0x1a3148,nav=0x384d61,silver=0x92a5b5,light=0xced7de,yellow=0xffbd2b,orange=0xed8420,white=0xf2f2eb,blue=0x2765bd;
function dynamic(o){o.traverse(obj=>{obj.castShadow=false});return o}
const cap=n=>Math.min(1,Math.max(0,n)),pi=Math.PI;
function swarf(b,g,n,dx=.15,dz=.15,r=.052){
 for(let v=0;v<n;v++){
  const x=Math.cos(v*1.976)*dx,z=Math.sin(v*3.671)*dz,y=.048*Math.sin(v*.71)+r;
  b.part('cyl',x,y,z,r,r*2.072,r,v%6===0?silver:metals[g].metal,v*4.073,v*1.17,v*3.62)
 }
}
function skip(b,x,z,j){
 const g=metals[j],c=g.color;
 b.at(x,z);
 b.box(0,.146,0,2.778,.256,2.331,ink);
 b.box(0,.319,0,2.65,.094,2.21,nav);
 for(const side of [-1,1]){
   b.box(0,1.039,side*1.105,2.709,1.473,.106,c);
   b.box(side*1.321,1.039,0,.11,1.472,2.224,c);
   for(let k=-2;k<=2;k++){
    b.box(k*.597,1.027,side*1.176,.078,1.447,.089,nav);
    b.box(side*1.397,1.027,k*.471,.089,1.447,.078,nav)
   }
   b.box(side*1.322,1.767,0,.181,.134,2.41,ink);
   b.box(0,1.767,side*1.136,2.808,.135,.142,ink);
   b.box(side*.798,.117,0,.214,.18,2.426,ink)
 }
 b.sign(g.short,0,1.04,1.229,2.183,.536,'white','#192e46');
 b.sign(g.short,1.462,1.01,0,1.926,.436,'white','#192e46',pi/2);
 b.sign(g.short,-1.462,1.01,0,1.926,.436,'white','#192e46',-pi/2);
 for(const a of [-1,1])b.box(0,.083,a*.386,2.801,.144,.271,0x101a26)
}
function apron(b,p){
 const e=-p.width*ft/2,d=doorZ(p);
 b.at(e,d);
 b.box(-yardWidth/2,-.248,4.448,yardWidth,.466,25.696,0x8c9da8);
 b.box(-yardWidth/2,-.35,4.448,yardWidth+.03,.131,25.71,0x506579);
 b.box(-15.886,-.248,-11.711,9.428,.466,6.625,0x8c9da8);
 b.box(-10.293,.006,17.01,20.04,.031,.079,white);
 for(const s of [-1,1]){
  if(s<0)b.box(-5.502,.006,s*8.171,10.723,.033,.095,0xe5eaea);
  b.box(-10.87,.019,s*4,.099,.04,8.282,0xe5eaea);
  for(let i=0;i<7;i++)b.box(-1.18-i*.701,.009,s*1.254,.463,.033,.054,white);
  b.box(0,1.677,s*1.591,.27,3.377,.244,ink);
  b.box(0,1.353,s*1.588,.286,2.711,.22,orange);
  b.tube(-.49,.456,s*1.498,.159,.923,yellow);
  for(let k=0;k<4;k++)b.box(0,.162+k*.299,s*1.588,.309,.14,.265,ink)
 }
 b.box(0,3.277,0,.474,.411,3.466,ink);
 for(const s of [-1,1])b.sign('CHIP YARD',s*.243,3.266,0,2.47,.355,'#ffc04d','#1b3047',s*pi/2);
 for(let i=0;i<7;i++)b.box(-.044,.008,-1.275+i*.423,.244,.013,.188,yellow,0,.372);
}
// The steel base and fork pockets stay level. Only the open skip rotates at its front trunnion.
function hopper(j){
 const c=metals[j].color,base=new Parts(),body=new Parts(),load=new Parts(),pivot=new T.Group();
 for(const s of [-1,1]){
   for(const y of [.025,.165])base.box(0,y,.291*s,1.04,.043,.224,ink);
   for(const k of [-1,1])base.box(0,.094,.291*s+.103*k,1.04,.131,.035,ink);
   base.box(.363,.195,.405*s,.151,.259,.061,ink);
   base.tube(.363,.284,.424*s,.12,.116,yellow,'z');
   body.box(.021,.551,.388*s,1.047,.549,.056,c);
   body.box(.021,.831,.397*s,1.084,.048,.076,ink);
   body.box(.361,.553,.424*s,.044,.508,.035,nav);
   body.box(-.414,.544,.422*s,.046,.497,.034,nav)
 }
 base.box(0,.203,0,1.048,.06,.844,silver);
 body.box(-.042,.266,0,.937,.077,.805,c);
 body.box(-.497,.551,0,.058,.595,.841,c);
 body.box(.476,.551,0,.065,.59,.81,c,0,0,-.276);
 for(const s of [-1,1])body.sign(metals[j].short,-.038,.564,.43*s,.697,.198,'white','#172d47',s>0?0:pi);
 body.box(-.501,.843,0,.073,.056,.852,ink);body.box(.558,.831,0,.077,.053,.866,ink);
 load.box(0,.004,0,.811,.068,.687,metals[j].metal);
 swarf(load,j,48,.371,.293,.036);
 const root=base.done(),bucket=body.done(),pile=load.done();
 pivot.position.set(.363,.284,0);bucket.position.set(-.363,-.284,0);pivot.add(bucket);bucket.add(pile);root.add(pivot);
 dynamic(root);return {root,update(x,y,z,a,tilt,ratio){
   root.position.set(x,y,z);root.rotation.y=-a;
   pivot.rotation.z=-tilt;
   pile.visible=ratio>.00001;pile.position.set(-.023+cap(tilt/2)*.082,.336+.419*cap(ratio),0)
 }}
}
function localBelt(m,scene,z,moving){
 const start=-catalog[m.kind].d/2,g=m.material;
 for(let i=0;i<7;i++){
   const b=new Parts();b.box(0,0,0,.459,.04,.046,light);let phase=i/7;
   const chip=new Parts();swarf(chip,g,7,.167,.058,.03);
   const part=chip.done();b.root.add(part);
   moving(b.done(),(o,t)=>{
    if(active(scene.plan.shop,m))phase=(phase+.558*scene.delta)%1;
    const u=phase;
    o.visible=true;part.visible=scene.layers.chips&&active(scene.plan.shop,m);
    o.position.set(pickup,.421+1.131*Math.min(1,u/.8),z+start+(-2.36-start)*u);
    if(u>.813)o.position.y-=Math.pow((u-.813)/.187,2)*.081;
    part.rotation.x=t*1.48
   })
 }
 const chute=new Parts();swarf(chute,g,9,.092,.056,.032);
 moving(chute.done(),(o,t)=>{
   const f=(t*1.85)%1;
   o.visible=scene.layers.chips&&active(scene.plan.shop,m);
   o.position.set(pickup+Math.sin(t*22)*.041,1.173-(m.press?.294:.74)*f*f,z-2.391);
   o.rotation.z=t*4.39
 })
}
function press(b,m,z,moving,scene){
 const x=bagX,c=metals[m.material].color;
 b.at(pickup,z);b.shadow(-.913,0,3.491,1.692);
 b.soft(.146,.375,0,1.373,.678,1.027,ink);b.soft(.433,.675,0,.688,.599,1.012,blue);
 b.box(-.188,.718,0,.686,.121,.831,nav);
 for(const s of [-1,1]){
  b.box(-.078,.846,s*.357,.786,.346,.087,orange,-s*.286);
  b.box(-.078,1.037,s*.405,.854,.054,.114,yellow)
 }
 b.box(-.464,.862,0,.06,.369,.832,orange,0,0,.202);
 b.box(-.061,.917,0,.631,.034,.611,metals[m.material].metal);
 b.tube(.57,1.097,.019,.35,.526,nav);
 b.tube(.57,1.378,.019,.389,.094,orange);
 b.box(.453,.649,.545,.417,.262,.092,ink);b.glow(.451,.672,.595,.271,.11,.035,0x22eaca);
 for(const s of [-1,1])b.sign('BRIQUETTE',.098,.402,.534*s,1.11,.232,'white','#192d41',s<0?pi:0);
 // Small enclosed ram and local discharge spout into the bag immediately beside the press.
 b.box(-.943,1.002,0,.349,1.938,.521,nav);
 b.box(-1.31,1.914,0,1.012,.222,.539,blue);
 b.box(-1.654,1.727,0,.358,.306,.398,ink);
 b.box(.387,.327,-.775,.656,.55,.412,silver);
 b.tube(.387,.598,-.775,.158,.111,ink);
 b.box(.387,.325,-.986,.352,.426,.025,m.oil?0xf2a021:0x43b1c5);
 b.tube(.387,.759,-.531,.083,.211,silver,'z');
 b.tube(.387,.733,-.641,.077,.124,silver);
 const drops=new Parts();
 for(let j=0;j<3;j++)drops.tube(0,-j*.046,0,.032,.035,m.oil?0xffab15:0x32caea);
 moving(drops.done(),(o,t)=>{
   const f=(t*3.17)%1;
   o.visible=scene.layers.chips&&active(scene.plan.shop,m);
   o.position.set(pickup+.387,.683-.045*f,z-.641)
 });
 b.sign(m.oil?'OIL':'MIX',.387,.349,-1.012,.448,.146,'white','#1b3143',pi);
 // Four-corner super sack stand, loop straps and flexible panels.
 b.at(x,z);
 for(const i of [-1,1])for(const j of [-1,1]){
  b.box(i*.609,.819,j*.523,.068,1.622,.069,nav);
  b.box(i*.527,1.41,j*.463,.101,.466,.037,0xc1d0d9,0,0,-i*.316);
  b.box(i*.614,1.606,j*.522,.121,.091,.122,yellow)
 }
 const stand=b;b=new Parts();
 for(let i=-2;i<=2;i++)b.box(i*.226,.095,0,.196,.161,1.033,0xb48553);
 b.soft(0,.35,0,1.032,.376,1.024,white);
 for(const s of [-1,1]){
  b.soft(s*.493,.839,0,.104,.901,.999,white);
  b.soft(0,.838,s*.487,1.006,.881,.117,white);
  b.box(0,1.243,s*.535,.998,.056,.039,c);
  b.sign(metals[m.material].short,0,.841,s*.554,.795,.216,'white',c,s>0?0:pi);
 }
 moving(b.done(),o=>{o.position.set(x,0,z);o.visible=!pendingBag(scene.plan.shop,m)});b=stand;
 const compact=new Parts();for(let j=0;j<35;j++)compact.tube(.363*Math.sin(j*6.056),.07*Math.cos(j*4),.373*Math.sin(j*1.733),.132,.107,metals[m.material].metal);
 moving(compact.done(),o=>{o.position.set(x,.62+cap(m.sack/sackSize(scene.plan.shop))*.507,z);o.visible=m.sack>0&&!pendingBag(scene.plan.shop,m)});
 const puck=new Parts();puck.tube(0,0,0,.19,.139,metals[m.material].metal);
 moving(puck.done(),(o,t)=>{const u=(t*.682)%1;o.visible=scene.layers.chips&&active(scene.plan.shop,m);o.position.set(x+.093,1.612-.998*u*u,z);o.rotation.z=u*2.151});
 const piston=new Parts();piston.tube(0,0,0,.212,.457,silver);
 moving(piston.done(),(o,t)=>o.position.set(pickup+.562,1.018+(active(scene.plan.shop,m)?.106*Math.sin(t*4.3):0),z))
}
function makeTruck(manual,sideways){
 const root=forklift(manual,sideways),wheels=[];
 if(sideways)for(const x of [-.87,.275])for(const side of [-1,1]){
   const hub=new Parts();
   hub.tube(0,0,0,.466,.171,0x172735,'z');
   hub.tube(0,0,side*.085,.248,.045,silver,'z');
   hub.tube(0,0,side*.117,.14,.026,yellow,'z');
   const wheel=hub.done();wheel.position.set(x,.233,side*.506);wheels.push(wheel);root.add(wheel)
 }
 const driverModel=manual?driver(root):null;
 const frame=new Parts(),lift=new Parts(),inner=new Parts();
 for(const s of [-1,1]){
   frame.box(.53,1.134,s*.335,.109,2.257,.115,ink);
   frame.box(.571,1.108,s*.283,.034,2.136,.049,silver);
   inner.box(.567,1.069,.244*s,.077,1.958,.071,silver);
   inner.tube(.54,1.075,s*.169,.068,1.859,silver);
   frame.tube(.503,.662,s*.17,.091,1.172,ink);
   frame.tube(.503,1.247,s*.17,.098,.049,silver);
   frame.box(.507,1.172,s*.388,.05,1.715,.017,nav);
   frame.box(.54,1.653,s*.399,.068,.243,.009,yellow);
   inner.tube(.54,2.022,s*.24,.134,.05,nav,'z');
   inner.tube(.54,2.022,s*.272,.069,.016,silver,'z');
   lift.box(.62,.925,s*.27,.083,.047,.314,nav);
   for(let j=1;j<4;j++)lift.box(.617,.648,s*j*.077,.042,.681,.025,nav);
   lift.box(.622,.575,.292*s,.082,1.148,.077,nav);
   lift.box(1.306,.048,.291*s,1.187,.055,.12,nav)
 }
 lift.box(.624,1.106,0,.085,.074,.924,nav);
 frame.box(.531,2.205,0,.107,.117,.779,ink);lift.box(.652,.158,0,.127,.268,.752,nav);
 lift.box(.649,.336,0,.131,.067,.778,orange);
 inner.box(.566,2.037,0,.102,.085,.587,ink);
 frame.box(.528,2.235,0,.111,.09,.772,nav);
 frame.tube(.499,.756,0,.154,1.452,nav);
 const carriage=lift.done(),mast=inner.done();root.add(frame.done(),carriage,mast);
 return {root,carriage,mast,wheels,driverModel}
}
export function waste(p,scene,add,moving,wall){
 const e=-p.width*ft/2,d=doorZ(p),s=p.shop;
 const b=new Parts();apron(b,p);const piles=[];
 scene.yard=new T.Group();add(scene.yard);
 scene.binFills=[];
 const containers=[];
 for(let i=0;i<8;i++){
   const j=i%4;
   if(s.freight.binSlots[j]==null)continue;
   const obj=new Parts(),x=e-binOffset,z=yardZ(p,j);
   skip(obj,0,0,j);
   const base=dynamic(obj.done());base.scale.x=.843;
   containers[i]=base;add(base);
   if(i<4){
     wall(x,z,2.399,2.327,1.826,'reclaim');
     const fill=new Parts();fill.box(0,.012,0,2.489,.084,2.069,metals[j].metal);
     swarf(fill,j,118,1.146,.933,.089);const pile=dynamic(fill.done());base.add(pile);piles[j]=pile
   }
 }
 deck(p,scene,add,moving,wall,containers,piles);
 const boxes=new Map();
 p.bays.forEach((m,i)=>{
   const z=center(p,i);localBelt(m,scene,z,moving);
   if(m.press){press(b,m,z-2.41,moving,scene);return}
   const box=hopper(m.material);add(box.root);boxes.set(m.id,{box,x:pickup,z:z-2.41,m});
 });
 const staged=metals.map((_,j)=>{const bin=hopper(j);add(bin.root);return bin});
 const {root,carriage,mast,wheels,driverModel}=makeTruck(s.truck==='staffed',s.line.haul?.side??s.line.side);
 dynamic(root);
 const extensions=new Parts();
 for(const side of [-1,1])extensions.box(1.727,.058,side*.291,2.164,.045,.147,nav);
 const long=extensions.done();carriage.add(long);
 const loadPallet=blankPallet();
 loadPallet.position.x=gap;carriage.add(loadPallet);
 const bars=new Parts(),blank=new Parts();
 const bundle=barBundle(),squares=[];
 bundle.name='Forks round stock';bundle.position.x=gap;bundle.rotation.y=pi/2;
 carriage.add(bundle);scene.forkBars=bundle;
 for(let i=0;i<6;i++){
   const b=new Parts(),x=gap+(i-2.5)*.155;
   b.box(x,.128,0,.141,.046,3.658,silver);
   squares.push(b.done());bars.root.add(squares[i])
 }
 for(const j of [-1,1])bars.box(gap,.054,j*1.46,1.073,.101,.158,0xc1874c);
 blank.box(gap,.074,0,.939,.071,.865,0xc1874c);
 for(const side of [-1,1]){
  blank.box(gap,.219,side*.434,.946,.322,.041,0xba8148);
  blank.box(gap+.462*side,.219,0,.054,.322,.871,0xc88c54)
 }
 const pieces=[];
 for(let i=0;i<12;i++){
  const part=new Parts();part.soft(gap+.214*(i%4-1.5),.136,.251*(Math.floor(i/4)-1),.165,.053,.239,light);
  const o=part.done();pieces.push(o);blank.root.add(o)
 }
 const stock=bars.done(),block=blank.done();carriage.add(stock,block);
 const spills=metals.map((_,j)=>{
   const grp=new T.Group();
   for(let k=0;k<9;k++){const chips=new Parts();swarf(chips,j,8,.096,.14,.05);grp.add(chips.done())}
   add(grp);return grp
 });
 add(b.done());
 moving(root,(o,time)=>{
   const r=s.run,track=r?pathFor(p,r):null;
   let pose={x:home,z:d,a:0,l:.05,tilt:0,dirt:0,label:'Ready'},load=false,bar=false,round=false;
   if(s.freight.rig&&scene.haulerPose)pose=scene.haulerPose;
   else if(r)pose=track.at(r.time);
   else if(s.freight.move)pose=sackPath(p,s.freight.move).at(s.freight.move.time);
   else if(s.line.haul){
    const h=s.line.haul;
    pose=stockPath(p,h).at(h.time);
    const m=p.bays.find(m=>m.id===h.id),square=h.source==='inbound'&&m.stock.method==='saw';
    bar=square||h.source==='round'||h.source==='inbound'&&['turn','swiss'].includes(m.kind);load=h.picked&&!h.placed;
    round=bar&&!square;
    if(round&&load)bundle.update(m,h.qty);
    if(square)squares.forEach((o,i)=>o.visible=i<h.qty);
    if(!bar&&load&&h.source!=='inbound')loadPallet.update(m,h.qty);
    else if(!bar)pieces.forEach((o,i)=>o.visible=i<h.qty)
   }else if(!driveOK(s))pose.label='Driver needed';
   else pose.label='Ready for requests';
   for(const wheel of wheels)wheel.rotation.y=-(pose.wheel||0);
   if(driverModel)driverModel.visible=driveOK(s);
   scene.truckPose=driveOK(s)?pose:{...pose,label:'Driver needed'};
   o.position.set(pose.x,0,pose.z);o.rotation.y=-pose.a;carriage.position.y=pose.l;mast.position.y=pose.l*.52;
   long.visible=!!s.freight.rig&&pose.reach>1.7;
   o.visible=!!s.freight.rig||!!r||!!s.freight.move||!!s.line.haul||!!(scene.layers.flow&&p.bays.length);
   bundle.visible=round&&load;
   stock.visible=bar&&!round&&load;
   loadPallet.visible=!bar&&load&&s.line.haul?.source!=='inbound';
   block.visible=!bar&&load&&!loadPallet.visible;
   const withLift=(box,ratio)=>{
     box.update(pose.x+gap*Math.cos(pose.a),pose.l-.05,pose.z+gap*Math.sin(pose.a),pose.a,pose.tilt,r.dumped?0:ratio*cap(1-(pose.dirt-.21)/.753))
   };
   for(const [id,{box,x,z,m}] of boxes){
    if(r?.id===id&&r.picked&&!r.placed)withLift(box,cap(r.kg/m.boxLimit));
    else box.update(x,0,z,0,0,cap(m.hopper/m.boxLimit))
   }
   staged.forEach((obj,j)=>{
    const inTruck=r?.id===0&&r.picked&&!r.placed;
    obj.root.visible=r?.id===0&&r.grade===j&&!r.placed;
    if(obj.root.visible){if(inTruck)withLift(obj,.79);else obj.update(-5.1,0,d,0,0,.79)}
   });
   spills.forEach((g,j)=>{
    g.visible=!!r&&j===r.grade&&pose.dirt>.25&&pose.dirt<1;
    if(!g.visible)return;
    const top=piles[j].position.y;
    g.children.forEach((part,v)=>{
     const f=(time*1.94+v/9)%1;
     part.position.set(e-9.137-f*.477,2.016-(1.948-top)*f*f,yardZ(p,j)+Math.sin(v*73)*.299);
     part.rotation.z=f*4.282+v
    })
   });
 })
}
