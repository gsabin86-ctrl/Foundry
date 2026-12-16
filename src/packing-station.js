import * as T from 'three';
import {Parts,release} from './models.js';
import {staffed,onShift} from './materials.mjs';
import {tag} from './shop.mjs';
import {packingSpot,packingBelts,cartonPath,pickupAt,palletStroke,outsourcePath,packerRoute} from './pack-layout.mjs';
import {ease,interpolate as mix} from './transfer.mjs';
import {origin,center,pickX,releaseAt,packingMotion} from './pack-motion.mjs';
import {packingActor} from './packing-actors.js';
import {person} from './people.js';
import {workerFor,coversPost} from './shift-roster.mjs';
import {swissTray} from './swiss-tray.js';
import {packingBox,packingPiece} from './packing-tray.js';
import {cartonLayout} from './carton-fit.mjs';
import {packLanes,robotPacking,stationLot,lotCapacity,cartonFor,sendAt,cellName,outsourceActive,outsourceLot,manualStaging,
 packPost,seatedPacker,packerWalk} from './shipping.mjs';
import {sortPose,sortRoute,sortX,sortZ} from './sort-motion.mjs';
import {doorZ} from './handling.mjs';

const navy=0x192b3e,rail=0x4a6375,steel=0xa6b6c0,bright=0xd9e3e7,teal=0x009984,
  yellow=0xfba925,rubber=0x1f2b34,blue=0x1773cf,pi=Math.PI;
const toteY=i=>.953-.33*i;

// Freestanding cart docks flush with the pick nest. The other side of
// the worktop has a short powered spur that feeds the shipping rollers.
function furniture(robot,id,outside){
 const b=new Parts();
 b.shadow(.02,.14,2.14,1.69);
 for(const x of [-.53,.655])for(const z of [-.33,.237]){
   b.fold(x,.438,z,.051,.815,.051,rail);
   b.tube(x,.033,z,.074,.063,rubber);
   b.box(x,.748,z,.052,.027,.052,steel)
 }
 b.box(.063,.54,-.33,1.21,.077,.044,rail);
 b.fold(.063,.866,-.033,1.263,.06,.64,steel);
 b.box(.063,.891,-.028,1.27,.016,.646,bright);
 for(const x of [-.115,.535]){
   b.box(x,.899,-.13,.026,.045,.685,navy);
   b.box(x,.924,-.13,.029,.006,.68,teal)
 }
 for(let i=0;i<14;i++)b.tube(center,.882,.183-i*.048,.043,.62,i%2?steel:rail,'x');
 b.box(center,.899,-.141,.613,.005,.683,rubber);
 for(let i=0;i<13;i++)b.box(center,.902,.162-i*.049,.612,.0015,.004,rail);
 b.box(pickX,.914,0,.324,.027,.413,navy);
 b.fold(pickX,.936,0,.295,.021,.367,teal);
 b.box(pickX,.948,0,.253,.007,.31,rubber);
 // Blue cart with caster forks, folded handles and a removable lot tote.
 for(const x of [-.82,-.59])for(const z of [-.299,.15]){
   b.tube(x,.059,z,.105,.032,rubber,'x');
   b.tube(x,.059,z,.048,.044,steel,'x');
   b.box(x,.121,z,.026,.092,.045,rail);
   b.box(x,.499,z,.027,.678,.026,steel)
 }
 for(const y of [.181,.5,.84]){
   b.fold(-.705,y,-.073,.322,.039,.528,blue);
   b.box(-.705,y+.017,-.073,.31,.015,.515,navy)
 }
 for(let i=0;i<3;i++){
   const y=toteY(2-i)-.0875;
   b.fold(-.703,y+.042,-.075,.298,.084,.479,blue);
   b.box(-.703,y+.085,-.075,.262,.005,.443,navy);
   for(const x of [-.844,-.562])if(i<2||x<-.6)b.fold(x,y+.1,-.075,.018,.057,.477,blue);
   for(const z of [-.304,.153])b.box(-.703,y+.099,z,.301,.053,.02,blue);
   b.sign(id,-.705,y+.062,-.32,.185,.052,'#1a3548','#f5f6eb',pi)
 }
 for(const x of [-.842,-.568])b.tube(x,.587,-.335,.022,.906,steel);
 b.tube(-.705,1.034,-.335,.026,.299,navy,'x');
 // Cross-pusher for the cart, printer and flat carton stock at the end.
 for(let j=0;j<6;j++)b.tube(-.54+j*.039,.936,0,.029,.297,steel,'z');
 if(outside){
   // The cart and the carton have separate transfers to the purple lane.
   for(const x of [-.858,-.552])b.box(x,.88,-.431,.021,.103,.262,0x805bbf);
   for(let j=0;j<6;j++)b.tube(-.705,.906,-.31-j*.043,.041,.29,steel,'x');
   b.box(-.706,.741,.184,.317,.092,.021,0x805bbf);
   b.sign('OUTSOURCE',-.706,.741,.197,.288,.065,'white','#69439f')
 }
 b.fold(.772,.393,-.038,.246,.753,.559,rail);
 b.fold(.772,.47,-.048,.225,.52,.565,navy);
 b.fold(.761,.849,-.044,.269,.093,.604,steel);
 b.sign('CARTONS',.77,.135,-.326,.214,.051,'white','#1d3045',pi);
 b.soft(.725,.983,-.047,.237,.176,.297,navy);
 b.box(.726,.96,-.195,.167,.02,.012,rubber);
 b.box(.73,.962,-.223,.095,.002,.061,bright);
 b.glow(.793,1.03,-.197,.037,.009,.005,0x36efa9);
 b.box(.72,1.146,-.132,.041,.509,.046,rail);
 // Light curtains at the open face and fixed guarding on the arm side.
 if(robot){
   for(const side of [-1,1]){
     const x=side*.891;
     for(const z of [-.385,.913]){
       b.fold(x,.858,z,.037,1.715,.038,yellow);
       b.box(x,.051,z,.074,.094,.078,navy);
       b.box(x,1.655,z,.04,.112,.041,navy);
       if(z<0)b.box(x-side*.019,1.226,z,.012,.71,.019,navy)
     }
     for(const y of [.131,1.602])b.box(x,y,.265,.023,.031,1.284,navy);
     for(let j=1;j<19;j++)b.box(x,.869,-.38+j*.068,.006,1.436,.006,rail);
     for(let j=1;j<16;j++)b.box(x,.127+j*.092,.272,.005,.005,1.261,rail)
   }
   for(const y of [.133,1.591])b.box(0,y,.913,1.77,.045,.034,yellow);
   for(let j=1;j<26;j++)b.box(-.892+j*.0685,.857,.913,.006,1.446,.006,rail);
   for(let j=1;j<16;j++)b.box(0,.128+j*.092,.913,1.754,.005,.005,rail)
 }
 const root=b.done(),stock=[];
 for(let i=0;i<6;i++){
   const k=new Parts();
   k.box(.77,.248+i*.067,-.062,.205,.061,.55,i%2?0xc48c50:0xd6a66a);
   for(let j=0;j<5;j++)k.box(.77,.223+i*.067+j*.012,-.338,.201,.002,.002,0x92623a);
   stock.push(k.done());root.add(stock.at(-1))
 }
 return {root,stock}
}
function counter(root,label,robot,outside){
 const canvas=document.createElement('canvas');canvas.width=640;canvas.height=358;
 const g=canvas.getContext('2d'),tex=new T.CanvasTexture(canvas);
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 const screen=new T.Mesh(new T.PlaneGeometry(.424,.237),new T.MeshBasicMaterial({map:tex}));
 screen.userData.own=true;
 const b=new Parts();
 b.soft(0,0,-.015,.451,.262,.03,navy);
 const display=b.done();screen.position.z=.003;display.add(screen);root.add(display);
 display.position.set(.688,1.334,-.167);display.rotation.order='YXZ';
 display.rotation.set(-.256,pi+.34,0);
 let previous;
 return (v,n,cap,state,waiting)=>{
   const key=[v?.id,v?.batch,n,cap,state,waiting].join('/');
   if(key===previous)return;
   previous=key;
   const accent=outside?'#c7a1ff':robot?'#ffbf46':'#63e4ce';
   g.fillStyle='#091929';g.fillRect(0,0,640,358);
   g.fillStyle=accent;g.fillRect(0,0,640,73);g.fillStyle='#0a1c2c';
   g.font='bold 42px Segoe UI';g.fillText(outside&&v?'OUTSOURCE   /   WO-'+(6000+v.id):label,28,52,584);
   g.fillStyle='#f6faff';g.font='bold 90px Segoe UI';
   g.fillText(cap?n+' / '+cap:'—',28,183,waiting?330:585);
   if(waiting){
     g.fillStyle=accent;g.font='bold 39px Segoe UI';
     g.fillText(waiting+' WAITING',375,169,242)
   }
   g.fillStyle='#2f4654';g.fillRect(29,216,579,19);
   g.fillStyle=accent;g.fillRect(29,216,cap?579*n/cap:0,19);
   g.font='bold 45px Segoe UI';g.fillText(outside&&v?state+'   ·   '+(n*v.unitLb).toFixed(2)+' lb':state,27,312,568);tex.needsUpdate=true
 }
}
// The incoming lot owns its tote even before a carton is available.
// Keep the top row in line with the pusher and store the balance on
// the two shelves below it. The display includes any further backlog.
function cartRow(v,settings,cap){
 const dims=v.dims||[42,24,24],layout=cartonLayout(settings,dims,cap);
 const piece=packingPiece(v.part,dims,layout);
 const [width,height,depth]=layout.pieceSize,step=depth+.008;
 const top=Math.max(1,Math.floor((.276-depth/2)/step)+1);
 const columns=Math.max(1,Math.floor(.25/(width+.008))),rows=Math.max(1,Math.floor(.432/step));
 // Store turned parts in a single layer and stack the flat plates.
 const layers=dims[1]===dims[2]?1:Math.max(1,Math.floor(.18/height));
 const slots=Array.from({length:top},(_,j)=>[-.71,toteY(0)+height/2,-j*step]);
 for(let shelf=1;shelf<=2;shelf++){
   for(let j=0;j<columns*rows*layers;j++){
     const column=j%columns,row=Math.floor(j/columns)%rows,layer=Math.floor(j/(columns*rows));
     slots.push([-.703+(column-(columns-1)/2)*(width+.008),toteY(shelf)+(layer+.5)*height,
       -.075+((rows-1)/2-row)*step])
   }
 }
 const root=new T.Group(),matrix=new T.Matrix4();
 root.name='Loose parts awaiting packing';
 for(const mesh of piece.children){
   const row=new T.InstancedMesh(mesh.geometry,mesh.material,slots.length);
   row.frustumCulled=false;row.userData.own=true;root.add(row)
 }
 let last,offset;
 return {root,lot:v,update(waiting,pick){
   const shift=pick?1-ease(pick,.16,.33):0,skip=Number(shift>0);
   const count=Math.min(waiting,slots.length-skip);
   if(count===last&&offset===shift)return;
   last=count;offset=shift;
   for(const row of root.children){
     for(let j=0;j<count;j++){
       const [x,y,z]=slots[j+skip];
       row.setMatrixAt(j,matrix.makeTranslation(x,y,z+(j+skip<top?step*(skip-shift):0)))
     }
     row.count=count;row.instanceMatrix.needsUpdate=true
   }
 }}
}
function dispatchPath(p,i,v){
 if(i<0){
   const [[x,z],[,bend],[end]]=outsourcePath(p);
   return (o,u)=>{
     const d=u*(bend-z+end-x);
     o.position.set(x+Math.max(0,d-(bend-z)),mix(origin,.906,ease(d,0,.33)),Math.min(bend,z+d))
   }
 }
 const pad=v.pad,c=p.shop.shipping,manual=manualStaging(c);
 const points=cartonPath(p,i,pad,manual),a=c.slots[pad];
 const yaw=packingSpot(p,i).yaw;
 const segments=[];let distance=0;
 for(let j=1;j<points.length-Number(!manual);j++){
   const [x,z]=points[j-1],[tx,tz]=points[j],length=Math.hypot(tx-x,tz-z);
   segments.push({x,z,tx,tz,length,start:distance});distance+=length
 }
 return (o,u)=>{
   if(manual){
     const trip=c.sorter.trip;
     // Keep other sealed cartons at their own bench until the shared
     // outfeed is clear. A moving carton and the clerk share one pose.
     if(trip?.pad===pad&&trip.time<sortRoute(trip).place){
       // A carton stays at the pickup stop while its sorter is away.
       const held=workerFor(p,'sort')&&sortPose(trip).carton;
       if(held){
         o.position.set(p.width*.1524+held.x,held.y,doorZ(p)+held.z);
         o.rotation.y=held.yaw;return
       }
       u=pickupAt*Math.min(1,trip.time/trip.belt)
     }else u=0
   }
   if(!manual&&u>=pickupAt){
     const {x,y,z}=palletStroke(a,v);
     o.position.set(p.width*.1524+x,y,points.at(-1)[1]+z)
   }else{
     const t=u*distance/pickupAt;
     const q=segments.find(k=>t<=k.start+k.length)||segments.at(-1),k=(t-q.start)/q.length;
     o.position.set(mix(q.x,q.tx,k),mix(origin,.94,ease(t,0,.35)),mix(q.z,q.tz,k))
   }
   o.rotation.y=mix(yaw,pi/2,ease(u,.51,pickupAt))
 }
}
export function station(p,scene,moving,wall,flag,lanes,i,number=i){
 const m=lanes[i],s=p.shop,c=s.shipping,l=s.line,robot=robotPacking(m);
 const {x,z,yaw,overflow}=packingSpot(p,i);
 const outside=i<0,who=outside?'VENDOR':m?tag(m):'HOLD',name=outside?'OUTSOURCE   /   HAND':'P'+String(number+1).padStart(2,'0')+'  /  '+who+'  /  '+(robot?'AUTO':'HAND');
 const {root,stock}=furniture(robot,who,outside),actor=packingActor(robot,i),show=counter(root,name,robot,outside);
 const current=()=>outside?outsourceLot(c):stationLot(c,lanes,i);
 const positions=lanes.length+Number(outsourceActive(p)),index=outside?lanes.length:i;
 root.add(actor.root);root.position.set(x,0,z);root.rotation.y=yaw;root.name=name;
 const post=packPost(m,i),flex=s.personnel?.flex,shared=!flex&&l.sharedPacker;
 const operator=()=>!robot&&(flex||staffed(s,'packer'))&&workerFor(p,shared?'pack':post);
 const covered=()=>flex?coversPost(s,post):!!operator();
 const outfeed=new T.Group();scene.world.add(outfeed);
 const trays=[];
 let box,key,path,row,rowKey;
 moving(root,(o,time)=>{
   const employee=operator(),present=employee&&(!shared||post===seatedPacker(p));
   const v=current(),cap=v?lotCapacity(c,v,outside?v:m):0,run=robot||!!present;
   // Until release the part belongs to the tote when no one is holding it.
   const progress=run||v?.pick>=releaseAt?v?.pick:0;
   const n=(v?.filled||0)+Number(v?.pick>=releaseAt);
   for(let j=0;j<stock.length;j++)stock[j].visible=l.cartons>j*positions+index;
   // Ready includes the open box until it reaches dispatch. A picked
   // part has already left the tote even before its carton is credited.
   const available=v?v.ready-v.filled:0,taken=Number(progress>0);
   const waiting=Math.max(0,available-taken);
   const [size,remaining]=v?.cassettes?.[0]||[];
   const inTray=size>1&&available>0;
   for(const tray of trays)tray.cart.visible=false;
   if(row)row.root.visible=false;
   if(inTray){
     // Cassettes may also contain pieces still in QC or assembly.
     // Only released pockets are physically at the packing station.
     let left=available;
     for(let j=0;j<3&&left>0&&j<v.cassettes.length;j++){
       const [capacity,qty,bin]=v.cassettes[j];
       if(capacity===1)break;
       if(trays[j]?.lot!==v||trays[j].bin!==bin){
         if(trays[j])release(trays[j].cart);
         const cart=swissTray({...v.part,auto:!bin,id:v.id,batch:v.batch},true);
         root.add(cart);cart.position.set(-.71,toteY(j)-cart.bottom,0);cart.rotation.y=-yaw;
         trays[j]={lot:v,bin,cart}
       }
       const {cart}=trays[j];
       cart.visible=true;cart.fill(Math.min(qty,left)-(j?0:taken),-1,0,1,capacity);
       left-=qty
     }
   }else if(waiting){
     const settings=v.open||cartonFor(c,outside?v:m);
     const layout=[settings.length,settings.width,settings.height,cap].join('/');
     if(row?.lot!==v||rowKey!==layout){
       if(row)release(row.root);
       rowKey=layout;row=cartRow(v,settings,cap);root.add(row.root)
     }
     row.root.visible=true;
     let loose=waiting;
     if(size===1){
       // A change to single-piece output can leave an older tray
       // queued behind several individual deliveries.
       loose=-taken;
       for(const [capacity,qty] of v.cassettes){
         if(capacity>1||loose>=waiting)break;
         loose+=qty
       }
     }
     row.update(Math.min(waiting,loose),progress)
   }
   if(v?.open&&cap){
     if(key!==v.open){
       if(box){release(box.root);release(box.piece)}
       key=v.open;path=null;
       box=packingBox(v.open,v.dims||[42,24,24],cap,v.part||undefined,outside);
       root.add(box.root,box.piece);box.root.position.set(center,origin,0)
     }
     if(path&&v.close<sendAt){
       path=null;root.add(box.root);box.root.position.set(center,origin,0);box.root.rotation.y=0
     }
     box.root.visible=true;
     box.piece.visible=false;
     box.show(n,v.close/sendAt);
     if(v.close>=sendAt&&(outside||v.pad>=0)){
       if(!path){path=dispatchPath(p,i,v);outfeed.add(box.root)}
       path(box.root,(v.close-sendAt)/(1-sendAt))
     }
   }else{
     if(box){box.root.visible=false;box.piece.visible=false}
   }
   const pick=run&&packingMotion(v,box);
   actor.update({...pick,time,active:run,employee});
   if(pick?.piece){
     box.piece.position.set(...pick.piece);
     if(inTray&&v.pick<.14){
       const {cart}=trays[0];
       const [dx,dz]=cart.pocket(Math.min(remaining,available)-1),u=1-ease(v.pick,0,.14);
       box.piece.position.x+=u*(dx*Math.cos(yaw)-dz*Math.sin(yaw));
       box.piece.position.z+=u*(dz*Math.cos(yaw)+dx*Math.sin(yaw));
       box.piece.position.y+=(cart.bed-cart.bottom)*u+.064*Math.sin(Math.PI*u)
     }
     box.piece.visible=true
   }
   const sorting=!outside&&manualStaging(c)&&v?.close>=sendAt&&c.sorter.trip?.pad!==v.pad;
   show(v,n,cap,!run?!onShift(s)?'OFF SHIFT':covered()?'SHARED PACKER':'NO OPERATOR':v?.close?!outside&&v.pad<0?'HOLD FOR LIFT':sorting?'SORT QUEUE':v.close>=sendAt?outside?'TO VENDOR':'TO STAGE '+cellName(v.pad):'SEALING':
     v?.pick?'PACKING':v?.ready?!cap?'NO FIT':!v.open?'NO CARTONS':'LOT '+v.batch:v?.hold?'ASSEMBLY':v?.check?'FINAL QC':'AWAIT CART',waiting)
 });
 const offset=robot?.26:.21,d=robot?1.33:1.22;
 wall(x+Math.sin(yaw)*offset,z+Math.cos(yaw)*offset,overflow?d:1.81,overflow?1.81:d,robot?2.17:1.57,
   'pack:'+i,outside?'Outside processing · Packing':who+' · '+(robot?'Packing robot':'Packing bench'));
 if(!robot)flag(x,2.1,z,(outside?'Outsource':who)+' packer',flex?'personnel':'pack',()=>onShift(s)&&!covered()&&(!!current()?.ready||(outside?p.bays.some(q=>q.outside&&q.done<q.target):!m||m.done<m.target)))
}
export function packingStations(p,scene,moving,wall,flag){
 const lanes=packLanes(p);
 const s=p.shop,c=s.shipping;
 if(!s.personnel?.flex&&s.line.sharedPacker&&s.line.packer){
   const walker=person();
   walker.root.visible=false;
   moving(walker.root,(o,time)=>{
     const employee=workerFor(p,'pack'),trip=employee&&packerWalk(p);
     o.visible=!!trip;
     if(!trip)return;
     walker.dress(employee);
     const pose=packerRoute(p,trip.from,trip.to).pose(trip.progress);
     o.position.set(pose.x,0,pose.z);o.rotation.y=pose.yaw;
     walker.pose({...pose,time})
   })
 }
 if(manualStaging(c))flag(p.width*.1524+sortX,2.18,doorZ(p)+sortZ,'Lot sorter',s.personnel?.flex?'personnel':'shipping',
   ()=>onShift(s)&&!(s.personnel?.flex?coversPost(s,'sort'):c.sorter.assigned)&&(!!s.line.queue||!!c.sorter.trip||lanes.some(m=>m&&m.done<m.target)));
 if(outsourceActive(p))station(p,scene,moving,wall,flag,lanes,-1);
 for(const {x,z,w,d} of packingBelts(p))wall(x,z,w,d,.92,'pack','Carton conveyor');
 for(let i=0;i<lanes.length;i++)station(p,scene,moving,wall,flag,lanes,i)
}
