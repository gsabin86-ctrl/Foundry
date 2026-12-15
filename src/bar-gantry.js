import {Group} from 'three';
import {Parts} from './models.js';
import {barStand} from './drive.mjs';
import {barSlot,barDiameter} from './round-bar.js';
import {ease,interpolate as mix} from './transfer.mjs';

const steel=0x92aabb,silver=0xd2dce2,ink=0x17232e,frame=0x354555,
 yellow=0xffbe16,blue=0x1774b5,edges=[-1,1];
const stations=[-1.275,.214,1.275],top=2.47,clear=1.699;
export const gripAt=.24,seatAt=.77;

// Two synchronized slides carry a long spreader. Keep the stock horizontal
// and lift clear of the next layer before traversing to the open channel.
export function gantryPose(m,target){
 const u=m.stock.transfer,e=(a,b)=>ease(u,a,b);
 const [cross,level]=barSlot(m,Math.max(0,m.stock.staged-1));
 const [endX,endY,endZ]=target,home=.682;
 const approach=e(0,.136),lift=e(gripAt,.36),travel=e(.364,.632),park=e(.88,1);
 const y=clear+(barStand.y+level-clear)*(e(.136,.213)-lift)+(endY-clear)*(e(.64,.743)-e(.79,.88));
 const z=mix(mix(mix(home,barStand.z+cross,approach),endZ,travel),home,park);
 const x=mix(barStand.x,endX,travel-park);
 const grip=e(.215,gripAt)-e(.747,seatAt);
 // Open just enough to release the bar between magazine dividers.
 const opening=.0015+.003*(1-travel+park);
 return {x,y,z,gap:barDiameter(m)/2+opening*(1-grip)}
}

// Cantilever from behind the feeder. There is no leg in the cart path.
export function barGantry(m,z,add,wall){
 const root=new Group(),fixed=new Parts(),bridge=new Parts(),beam=new Parts();
 root.name='Magazine loading gantry';root.position.set(barStand.x,0,z);add(root);
 const moving=new Group(),head=new Group(),jaws=[];
 root.add(moving);moving.add(head);
 for(const d of edges){
   const x=1.303*d;
   fixed.fold(x,.045,-.59,.338,.09,.304,ink);
   fixed.fold(x,1.342,-.59,.162,2.632,.157,frame);
   fixed.beam([x,1.91,-.59],[x,2.518,.072],.103,.09,steel);
   fixed.fold(x,2.592,.748,.169,.149,2.859,frame);
   fixed.box(x,2.669,.802,.085,.018,2.611,silver);
   fixed.box(x+d*.088,2.595,.784,.014,.067,2.636,yellow);
   fixed.fold(x,2.591,2.18,.18,.159,.042,ink);
   fixed.fold(x,2.594,2.209,.118,.082,.017,yellow);
   fixed.fold(x,2.736,-.47,.173,.112,.26,blue);
   wall(barStand.x+x,z-.59,.179,.176,2.68,m.id);
   bridge.fold(x,2.467,0,.223,.115,.319,ink);
   bridge.fold(x,2.408,0,.203,.048,.244,yellow);
   bridge.tube(x,2.218,0,.078,.339,steel);
   bridge.tube(x,2.025,0,.098,.055,frame);
   // Nested rams remain concentric at every lift height.
   const ram=new Parts();
   ram.tube(0,-.5,0,.054,1,silver);
   const axis=ram.done();moving.add(axis);axis.position.set(x,2.024,0);
   axis.name='Synchronized ram';
   for(const s of edges){
     fixed.tube(x+s*.115,.104,-.59,.043,.028,silver);
     fixed.tube(x+s*.115,.121,-.59,.024,.015,ink)
   }
 }
 bridge.fold(0,top,0,2.56,.073,.094,frame);
 bridge.fold(0,top-.031,.046,.318,.146,.072,blue);
 moving.add(bridge.done());
 beam.fold(0,.215,0,3.346,.112,.128,yellow);
 beam.box(0,.218,.068,3.31,.028,.01,ink);
 beam.box(0,.283,0,3.27,.026,.099,steel);
 for(const dir of edges){
   beam.fold(dir*1.68,.215,0,.042,.122,.14,ink);
   beam.fold(dir*1.31,.302,0,.642,.023,.111,frame)
 }
 if(globalThis.document)beam.sign('BAR LOADER',0,.222,.077,.538,.081,'#f8fafb','#1a2431');
 for(const x of stations){
   beam.fold(x,.128,0,.128,.09,.129,frame);
   beam.fold(x,.118,.069,.072,.039,.014,blue);
   beam.fold(x,.076,0,.132,.024,.142,ink);
   for(const d of edges){
     const jaw=new Parts();
     jaw.fold(0,.042,d*.005,.084,.046,.01,steel);
     jaw.box(0,.009,d*.0015,.076,.024,.003,ink);
     const finger=jaw.done();finger.position.x=x;head.add(finger);
     jaws.push({finger,d})
   }
 }
 head.add(beam.done());root.add(fixed.done());
 root.traverse(o=>{o.castShadow=false});
 return {root,head,jaws,update(target,bar){
   const p=gantryPose(m,target);
   moving.position.z=p.z;
   head.position.set(p.x-barStand.x,p.y,0);
   for(const axis of moving.children)if(axis.name==='Synchronized ram')axis.scale.y=2.024-p.y-.303;
   for(const {finger,d} of jaws)finger.position.z=d*p.gap;
   if(bar.visible)bar.position.set(p.x,p.y,z+p.z)
 }}
}
