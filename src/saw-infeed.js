import * as T from 'three';
import {Parts} from './models.js';
import {pickBox} from './picking.js';
import {flatBundle,flatSeat} from './flat-stock.js';
import {sawOrders,sawLayout,barLength,flatDrop,transferDrop,stockPath} from './drive.mjs';
import {drawing,lengthYield} from './workpieces.mjs';
import {metals} from './ops.mjs';
import {feedState,flatCapacity} from './saw.mjs';
import {ease,interpolate as mix} from './transfer.mjs';
import {tag} from './shop.mjs';

const ink=0x172735,blue=0x245683,grey=0x566e82,steel=0xa7b6c4,orange=0xf3a526;
const top=.82,half=Math.PI/2;

// The stock and the lift heads share the exact same seat on the incoming
// bundle. Index the tray, separate one length, lower, then feed in Z.
export function infeedPose(p,m){
 const l=p.shop.line,a=m.stock,S=sawLayout(p),stage=feedState(l,m);
 const t=l.sawLoad?l.cutTime:20,bed=top+drawing(m).geometry.thickness/2000;
 const capacity=lengthYield(m),pitch=a.legacyYield?barLength/capacity:.1832;
 const kerf=pitch-.18,remaining=barLength-(capacity-a.remnant)*pitch;
 const remote=sawOrders(p).indexOf(m)>1;
 const j=remote?0:Math.min(a.square,flatCapacity-1),[dx,dy]=flatSeat(m,j,remote?1:a.flatPack||j+1);
 const shelf=remote?transferDrop(p):flatDrop(p,m),base=shelf.y+dy;
 const x0=S.rackX-dx,across=ease(t,0,2),down=ease(t,5,8);
 // Slide out the selected tray first. The lifting heads then have a
 // clear vertical line even when the next shelf up is fully occupied.
 const shift=(S.x-x0)*across*(1-ease(t,3.25,5));
 const x=mix(x0,S.x,across);
 const y=mix(base+.08*ease(t,2,3.2),bed,down);
 const run=ease(t,8.8,14),severed=stage.plunge>=1;
 const front=mix(S.rackZ+barLength/2,S.z-kerf/2,run)+pitch*stage.feed;
 const rear=front-remaining,end=front-(severed?pitch:0);
 const travel=run*(S.z-kerf/2-(S.rackZ+barLength/2))+pitch*(capacity-a.remnant+stage.feed);
 return {...stage,x,y,z:(rear+end)/2,length:Math.max(.0001,end-rear),front:end,rear,travel,
   shift,gripX:S.x,gripY:y+.02+.065*(1-ease(t,1,2)+ease(t,8,8.8))}
}

function rollerBed(b,S,moving,pose){
 const {x,z,rackZ}=S,end=rackZ-barLength/2;
 const span=z-end-.126;
 b.at(x,end);
 for(const side of [-1,1]){
   b.fold(side*.184,.68,span/2,.064,.156,span,blue);
   b.box(side*.217,.727,span/2,.004,.023,span-.054,orange);
   for(const t of [.31,span*.47,span-.31]){
     b.fold(.167*side,.334,t,.091,.64,.106,grey);
     b.fold(.167*side,.048,t,.153,.055,.153,ink);
     b.beam([.167*side,.383,t],[.167*side,.63,t+.245],.035,.036,steel)
   }
 }
 const rollers=Math.ceil(span/.162),pitch=span/rollers;
 const ticks=new T.InstancedMesh(new T.BoxGeometry(.254,.0014,.008),
   new T.MeshStandardMaterial({color:0x748798,metalness:.48}),rollers*3);
 ticks.userData.own=true;ticks.position.set(x,.773,end);
 ticks.frustumCulled=false;
 const matrix=new T.Matrix4();let previous;
 moving(ticks,o=>{
   const angle=(pose()?.travel||0)/.047;
   if(angle===previous)return;
   previous=angle;
   for(let j=0;j<rollers;j++)for(let k=0;k<3;k++){
     const a=angle+k*Math.PI*2/3;
     matrix.makeRotationX(a).setPosition(0,.047*Math.cos(a),pitch*(j+.5)+.047*Math.sin(a));
     o.setMatrixAt(j*3+k,matrix)
   }
   o.instanceMatrix.needsUpdate=true
 });
 for(let j=0;j<rollers;j++){
   const at=pitch*(j+.5);
   b.tube(0,top-.047,at,.094,.322,steel,'x');
   b.tube(.17,.773,at,.041,.101,grey,'x');
   b.tube(.222,.773,at,.024,.01,ink,'x');
   for(const side of [-1,1])b.tube(.136*side,.773,at,.095,.009,grey,'x')
 }
 for(const at of [.19,span*.42,span-.57]){
   b.fold(.224,.767,at,.104,.119,.075,ink);
   b.tube(.124,.827,at,.07,.126,grey);
   b.tube(.124,.898,at,.041,.018,orange)
 }
 b.sign('POWERED   /   INFEED',.218,.657,span*.53,1.106,.084,'white','#1b405f',half);
 for(const at of [.54,span-.8]){
   b.fold(.234,.602,at,.158,.181,.266,ink);
   b.tube(.238,.603,at,.161,.226,blue,'x');
   for(let j=-2;j<=2;j++)b.box(.354,.603+j*.022,at,.012,.011,.108,grey)
 }
}

// Two cantilever tiers keep the first two work orders physically separate.
// The movable arms extend only during the truck's approach in the end bay.
export function rearInfeed(p,scene,b,moving,wall){
 const S=sawLayout(p),line=p.shop.line,jobs=sawOrders(p);
 const {rackX:x,rackZ:z}=S,levels=Math.min(3,jobs.length);
 const rear=new Parts(),height=1.63+(levels-1)*.552;
 rear.shadow(.24,0,1.92,4.334);
 for(const end of [-1,1]){
   const dz=end*1.34;
   rear.fold(-.372,height/2,dz,.087,height,.123,blue);
   rear.fold(-.372,.216,dz,.114,.369,.149,orange);
   rear.fold(-.07,.084,dz,.728,.135,.167,ink);
   rear.beam([-.388,.395,dz],[-.388,height-.207,-dz],.034,.035,grey);
   for(let y=.48;y<height-.08;y+=.109)rear.box(-.327,y,dz,.005,.038,.023,ink)
 }
 rear.fold(-.378,height-.06,0,.095,.106,2.826,blue);
 rear.sign('12 FT   /   FLAT STOCK',-.323,height-.057,0,1.336,.094,'white','#143656',half);
 const frame=rear.done();frame.position.set(x,0,z);b.root.add(frame);
 // The stocked trays serve different mills. Leave the space between
 // them open so clicks can reach a length behind the front uprights.
 pickBox(frame,'saw','Saw infeed rack',-.377,height/2,0,.106,height,2.84);
 pickBox(frame,'saw','Saw rollers',S.x-x,.458,(S.z-z-barLength/2-.126)/2,.56,.916,S.z-z+barLength/2-.126);
 scene.flatRacks=new Map();
 for(const [level,m] of jobs.slice(0,levels).entries()){
   const shared=level===2,shelf=shared?transferDrop(p):flatDrop(p,m),arms=new Parts();
   const skid=flatBundle();
   skid.rotation.y=Math.PI;skid.name='Rear rack '+tag(m);
   for(const side of [-1,1]){
     const at=1.34*side;
     b.at(x,z);
     b.box(-.318,shelf.y-.114,at-.26,.053,.104,.78,grey);
     arms.fold(-.013,-.053,at,.674,.103,.148,orange);
     arms.box(.312,-.053,at,.036,.109,.152,ink);
     arms.box(.335,-.054,at,.017,.071,.086,orange)
   }
   // Two independent arms leave an open channel for both fork tips.
   arms.fold(-.308,-.056,.974,.055,.09,.77,blue);
   arms.sign(shared?'TRANSFER':tag(m)+'   /   '+metals[m.material].short,-.275,-.056,.974,.71,.077,'white','#254562',half);
   const carriage=arms.done();carriage.add(skid);scene.flatRacks.set(m.id,skid);
   const hit=pickBox(carriage,shared?'saw':'rack:'+m.id,shared?'Saw transfer shelf':
     ()=>`${tag(m)} · Flat bar · ${metals[m.material].short}`,0,.09,0,.694,.402,barLength);
   moving(carriage,o=>{
     const h=line.haul,delivery=shared?h?.source==='feed':h?.id===m.id&&h.source==='inbound';
     let u=1;
     if(delivery){
       const path=stockPath(p,h);
       u=h.placed?path.at(h.time).index||0:1-ease((h.time-path.pick)*60,0,2.4)
     }
     const feeding=shared?jobs.slice(2).some(v=>v.id===line.sawId):line.sawId===m.id;
     const shift=feeding?pose()?.shift||0:0;
     o.position.set(x+shift,shelf.y,mix(shelf.z,z,u));
     if(shared){
       const stock=jobs.find(v=>v.id===line.sawReady);
       hit.id=stock?'rack:'+stock.id:'saw';
       hit.label=stock?tag(stock)+' · Flat bar transfer':'Saw transfer shelf';
       skid.update(stock||m,Number(!!stock),1)
     }else skid.update(m,m.stock.square,m.stock.flatPack||m.stock.square)
   })
 }
 const current=()=>jobs.find(m=>line.sawId===m.id)||jobs.find(m=>line.parkedSaw===m.id&&m.stock.remnant);
 let key,cmd;
 const pose=()=>{
   const m=current();
   if(!m)return null;
   const id=[m.id,m.stock.remnant,line.cutTime,line.sawLoad].join('/');
   if(key!==id){key=id;cmd=infeedPose(p,m)}
   return cmd
 };
 // Synchronized telescoping pickup heads take the top length without
 // moving its neighbours. Park high above the loading envelope.
 const beamH=height+.36;
 b.at(x,z);
 for(const side of [-1,1]){
   const at=side*.988;
   pickBox(frame,'saw','Saw loading gantry',(S.x-x-.21)/2,beamH,at,S.x-x+.614,.127,.125);
   b.fold(-.359,beamH/2,at,.081,beamH,.08,blue);
   b.fold((S.x-x-.21)/2,beamH,at,S.x-x+.614,.109,.114,grey);
   b.box((S.x-x-.21)/2,beamH-.064,at,S.x-x+.554,.022,.079,ink);
   // Work on the aisle side of the cantilever arms. Both pads travel
   // with the bar until the bottom surface contacts the rollers.
   const shoe=new Parts();
   for(const dz of [-.062,.062]){
     shoe.tube(0,.009,dz,.081,.018,ink);
     shoe.tube(0,.026,dz,.057,.018,orange)
   }
   shoe.fold(0,.052,0,.085,.043,.224,grey);
   const tip=shoe.done(),rod=new Parts();
   rod.tube(0,.5,0,.039,1,steel);
   const piston=rod.done(),slide=new Parts();
   slide.fold(0,-.113,0,.153,.132,.161,orange);
   slide.tube(0,-.221,0,.076,.142,ink);
   const drive=slide.done();
   moving(tip,o=>{
     const a=pose(),t=line.sawLoad?line.cutTime:20;
     const parked=beamH-.414;
     const u=a?ease(t,.1,2)*(1-ease(t,8.8,11)):0;
     const X=mix(S.x+.146,a?.gripX??S.x,ease(u,0,.42)),Y=mix(parked,a?.gripY??parked,u);
     o.position.set(X,Y,z+at);
     piston.position.set(X,Y+.052,z+at);piston.scale.y=beamH-Y-.2;
     drive.position.set(X,beamH,z+at)
   });
   moving(piston,()=>{});moving(drive,()=>{})
 }
 rollerBed(b,S,moving,pose);
 for(const m of jobs){
   const stock=new Parts(),g=drawing(m).geometry;
   stock.fold(0,0,0,g.height*.001,g.thickness*.001,1,metals[m.material].metal);
   const part=stock.done();part.name='Saw length '+tag(m);
   moving(part,o=>{
     o.visible=current()===m;
     if(!o.visible)return;
     const v=pose();
     o.scale.z=v.length;o.position.set(v.x,v.y,v.z)
   })
 }
 wall((x+S.x)/2-.049,z,S.x-x+.769,barLength,height);
 return pose
}
