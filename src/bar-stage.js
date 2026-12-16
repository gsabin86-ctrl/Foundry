import {barRobot} from './handling.mjs';
import {barGantry,gripAt as pick,seatAt as seat} from './bar-gantry.js';
import {Parts} from './models.js';
import {pickBox} from './picking.js';
import {mx,center,tag} from './shop.mjs';
import {barHome} from './crew-path.mjs';
import {barStand,barStation,stockPath} from './drive.mjs';
import {barRackCapacity,magazine,perBar} from './materials.mjs';
import {supportWorker} from './bar-attendant.js';
import {barLength,barDiameter,barSlot,barModel,barBundle} from './round-bar.js';
import {magazineBed} from './cabinetry.js';
import {person} from './people.js';
import {drawing} from './workpieces.mjs';
import {metals,work} from './ops.mjs';
import {ease,interpolate as mix,walkProgress} from './transfer.mjs';
import {workerFor} from './shift-roster.mjs';
const pi=Math.PI,sides=[-1,1];
const iron=0x364556,blue=0x245b95,steel=0x91a2af,silver=0xd1dade,
 amber=0xf1a42c,rubber=0x1c242c;
function magazineWorker(p,m){
 if(barRobot(m)||!m.stock.staged||!m.stock.transfer)return;
 if(p.shop.personnel?.flex)return workerFor(p,'bar:'+m.id);
 return workerFor(p,m.id)||supportWorker(p,m.id)
}
// If a loader leaves halfway through a transfer, the unseated bar
// rests on the rack until someone can pick it up again.
const heldBar=(m,worker)=>m.stock.staged>0&&m.stock.transfer>=pick&&m.stock.transfer<seat&&(barRobot(m)||!!worker);
export const handBar=(m,p)=>heldBar(m,magazineWorker(p,m));
export const seatedBar=m=>m.stock.staged>0&&m.stock.transfer>=seat;

function cart(m,wheels){
 const b=new Parts();
 if(globalThis.document)b.shadow(0,0,4.973,1.376);
 for(const side of sides){
   // The forks enter between the two load saddles. All longitudinal
   // stiffeners are below the two tines, even at their lowest point.
   b.fold(0,.294,side*.285,3.656,.098,.069,blue);
   b.fold(0,.656,side*.281,3.607,.072,.064,iron);
   b.box(0,.663,side*.315,3.438,.022,.005,amber);
   for(const end of sides){
     const x=end*1.596,z=side*.274;
     b.fold(x,.21,z,.205,.076,.162,steel);
     for(const f of sides){
       b.fold(x,.131,z+f*.047,.065,.095,.014,steel);
       b.tube(x,.087,z+f*.056,.034,.017,silver,'z')
     }
     const wheel=new Parts();
     wheel.tube(0,0,0,.174,.077,rubber,'z');
     wheel.tube(0,0,0,.123,.08,amber,'z');
     wheel.tube(0,0,0,.056,.084,iron,'z');
     for(let j=0;j<5;j++){
       const a=j*2*pi/5;
       wheel.tube(.044*Math.sin(a),.044*Math.cos(a),0,.019,.082,iron,'z')
     }
     const o=wheel.done();o.position.set(x,.087,z);b.root.add(o);wheels.push(o)
   }
   const x=1.424*side;
   for(const z of [-.284,.284]){
     b.fold(x,.602,z,.085,.572,.074,blue);
     b.beam([x,.557,z],[x-.291*side,.326,z],.038,.044,steel);
     for(const y of [.35,.647,.859])b.tube(x,y,z*1.147,.024,.012,silver,'z')
   }
   b.fold(x,.879,0,.168,.082,.746,blue);
   b.box(x,barStand.y+.005,0,.17,.01,.717,rubber);
   b.fold(side*1.804,.449,0,.071,.362,.593,blue);
   b.fold(side*1.873,.884,0,.043,.043,.682,iron);
   for(const z of [-.303,.303]){
     b.fold(side*1.872,.598,z,.055,.606,.054,blue);
     b.box(side*1.872,.838,z,.058,.068,.057,amber)
   }
   b.beam([1.871,.819,side*.273],[1.928,.976,side*.273],.028,.028,steel)
 }
 b.tube(1.928,.976,0,.037,.574,steel,'z');
 for(const side of sides)b.tube(1.928,.976,side*.177,.045,.157,rubber,'z');
 b.fold(0,.543,.297,1.342,.25,.036,blue);
 b.fold(0,.546,.317,1.281,.207,.009,iron);
 if(globalThis.document){
   b.sign(tag(m)+'   /   '+work(null,m),0,.591,.324,1.22,.104,'white','#1e3345');
   b.sign(metals[m.material].short+'    •    Ø '+m.stock.diameter+' in    •    12 ft',0,.497,.324,1.22,.087,'white',metals[m.material].color)
 }
 return b.done()
}

// Each reserve bar is full length. Only the active channel shortens,
// from the feed end toward the stock stop at the machine.
export function feederSeat(m,j){
 const {x,spindle,slope}=magazineBed(m);
 const z=j?.083+(j-1)*.286/Math.max(1,magazine(m)-2):0;
 let used=0;
 if(j===0&&m.stock.local){
   const n=perBar(m),cut=n-1-(m.stock.local-1)%n;
   const pitch=m.stock.legacyYield?barLength/n:(drawing(m).geometry.lengthMM+(m.kind==='swiss'?2.5:4))*.001;
   used=pitch*cut
 }
 return [mx+x+used*.5,spindle+slope*z,z,barLength-used]
}

// The operator first steps into the gap facing the waist rack (+Z).
// With the stock clear, pivot through the open left side of the bay
// before lowering into the free position. Hands and stock use the same
// local frame for the entire turn, including the approach and release.
function loadBar(m,operator,hand,time,z,loaded,[homeX,homeZ]){
 const a=m.stock,u=a.transfer,e=(l,r)=>ease(u,l,r);
 const source=Math.min(a.staged,barRackCapacity)-1;
 const [cross,level]=barSlot(m,source);
 const stand=barStation(m),advance=stand.z-barStand.z;
 const sy=stand.y+level,sz=stand.z+cross;
 const [tx,ty,tz]=feederSeat(m,loaded);
 // Lift vertically off the bundle before pulling toward the aisle.
 // Line up above the destination before lowering past the feed dogs.
 const lift=e(pick,.334),draw=advance?e(.306,.422):e(.293,.392);
 const pivot=e(advance?.423:.393,.592);
 const extend=e(.593,.682),lower=e(.688,seat);
 const atRack=Math.max(.962+advance,Math.min(1.175+advance,sz-.51));
 const atBed=.777+.086*tz;
 // On the twin, bring the right end clear of the cabinet before
 // drawing the stock back into the turning space beside the feeder.
 const X=mix(stand.x,tx,advance?e(.292,.366):pivot),Z=mix(mix(atRack,.755,draw),atBed,extend);
 const reach=mix(mix(sz-atRack,.425,draw),atBed-tz,extend);
 const y=mix(mix(sy,1.467,lift),ty,lower);
 const angle=pi*(1-pivot);
 const arrive=walkProgress(u,0,.17),leave=walkProgress(u,.8,1),away=1-arrive+leave;
 const walk=mix(homeX,X,1-away);
 // Step out around the twin's left jamb, cross the passage and only
 // then turn toward the controls. Reverse this on the way to the cart.
 let walkZ;
 if(advance){
   const across=mix(Z,stand.passage,walkProgress(away,0,u<.5?.20:.35));
   walkZ=mix(across,homeZ,ease(walk,stand.x+2.25,homeX))
 }else walkZ=mix(mix(Z,1.103,e(.8,.846)+1-e(.126,.17)),homeZ,1-e(0,.063)+e(.936,1));
 const yaw=angle+pi*(.5*e(0,.038)+.5*e(.126,.17)-1)-.5*pi*(e(.8,.84)-e(.958,1));
 const phase=((homeX-barStand.x)*arrive+(homeX-tx)*leave+1.14*pivot)/1.23;
 const stride=Math.min(1,1.78*(Math.sin(pi*arrive)+Math.sin(pi*leave)))+.28*Math.sin(pi*pivot);
 operator.root.position.set(walk,0,z+walkZ);operator.root.rotation.y=yaw;
 const take=e(.17,.233),release=e(seat,.8),contact=take-release;
 const grip=contact>0;
 const spread=mix(.259,.391,contact);
 // Keep elbows by the ribs while passing between the cart and door.
 const tuck=advance?e(0,.038)-e(.146,.17)+e(.82,.85)-e(.962,1):0;
 const wrist=side=>grip?[side*spread,mix(.975,y,contact)+.082*Math.sin(pi*contact),-mix(.114,reach,contact)]:
   tuck?[side*.191,.844,-.22+.066*side*Math.cos(phase*2*pi)]:undefined;
 const bend=contact*mix(mix(.6+.22*ease(reach,.56,.795),.068,draw),.43,extend);
 operator.pose({time,bend,turn:.156*Math.sin(pi*pivot),look:.171+.431*bend,
   left:wrist(-1),right:wrist(1),walk:phase,stride,stepZ:-1,carry:tuck,
   barGrip:grip?{radius:barDiameter(m)/2,closed:e(.212,pick)-e(seat-.021,seat)}:null});
 if(hand.visible){
   hand.position.set(X-reach*Math.sin(angle),y,z+Z-reach*Math.cos(angle));
   hand.rotation.y=angle
 }
}

export function placeBarStage(p,m,i,scene,add,moving,wall){
 const z=center(p,i),wheels=[],rack=cart(m,wheels),stock=barBundle();
 const hand=barModel(m),bars=barModel(m,magazine(m));
 const operator=person(m.auto||!m.stock.operator?2:m.id);
 rack.name='Waist-height bar cart';stock.name='Staged round stock';
 const gantry=barRobot(m)?barGantry(m,z,add,wall):null;
 hand.name=gantry?'Bar in grippers':'Bar in hands';bars.name='Feeder stock';
 operator.root.name='Magazine loader';
 const stand=barStation(m);
 rack.position.set(stand.x,0,z+stand.z);
 stock.position.y=barStand.y;rack.add(stock);
 bars.position.z=z;
 add(bars);add(hand);add(operator.root);
 const stage={rack,stock,hand,gantry,magazine:bars,loader:operator,operator:operator.root,x:stand.x,z:z+stand.z};
 scene.barStages.set(m.id,stage);
 // Preserve Walk's clearance margin and the selection box while the
 // cart is in transit. Its parked position must be free in the meantime.
 const wi=scene.walls?.length;
 wall(stand.x,z+stand.z,3.84,.76,1.149);
 pickBox(rack,'feeder:'+m.id,()=>{
   const n=Math.max(0,m.stock.staged-Number(hand.visible||seatedBar(m)));
   return `${tag(m)} · Bar cart · ${n} ${n===1?'bar':'bars'}`
 },0,1.149/2,0,3.84,1.149,.76);
 const obstacle=scene.walls?.[wi];
 const halfWidth=obstacle?(obstacle[1]-obstacle[0])/2:0;
 let previous=-1,wasSeated=false;
 moving(rack,(o,t)=>{
   const h=p.shop.line.haul,a=m.stock;
   const travel=h?.source==='round'&&h.id===m.id;
   const x=travel?stockPath(p,h).at(h.time).cartX??barStand.x:barStand.x;
   if(x!==stage.x){
     stage.x=o.position.x=x;
     if(obstacle){obstacle[0]=x-halfWidth;obstacle[1]=x+halfWidth}
     for(const wheel of wheels)wheel.rotation.z=(barStand.x-x)/.087
   }
   const loaded=Math.ceil(a.local/perBar(m)),seated=seatedBar(m);
   const worker=magazineWorker(p,m);
   hand.visible=heldBar(m,worker);
   hand.update(m,hand.visible?[[0,0,0]]:[]);
   stock.update(m,Math.max(0,a.staged-Number(hand.visible||seated)));
   if(previous!==a.local||wasSeated!==seated){
     const count=loaded+Number(seated);
     bars.update(m,Array.from({length:count},(_,j)=>feederSeat(m,j)));
     previous=a.local;wasSeated=seated
   }
   if(gantry){
     operator.root.visible=false;
     gantry.update(feederSeat(m,loaded),hand);
     return
   }
   operator.root.visible=!!worker;
   if(!worker)return;
   operator.dress(worker);
   loadBar(m,operator,hand,t,z,loaded,barHome(p,m))
 })
}
