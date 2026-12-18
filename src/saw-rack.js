import {Parts} from './models.js';
import {pickBox} from './picking.js';
import {blankPallet,blankSeat} from './blank-pallet.js';
import {drawing} from './workpieces.mjs';
import {blankFlow} from './saw.mjs';
import {sawing,sawStation,sawBay} from './drive.mjs';
import {work,metals} from './ops.mjs';
import {tag} from './shop.mjs';
import {ease,interpolate} from './transfer.mjs';

const navy=0x213546,blue=0x205b95,zinc=0x9eb0b9,amber=0xf5b432;
const pi=Math.PI,half=pi/2;
// Keep the counted stock separate from the load awaiting the single lift.
// The lower shelf is a pickup position, never a second copy of the stock.
export function sawRacks(p,scene,add,moving,wall){
 const bays=p.bays.filter(m=>sawing(p,m));
 scene.sawRacks=new Map();
 for(let i=0;i<bays.length;i+=2){
   const jobs=bays.slice(i,i+2),spot=sawStation(p,jobs[0]);
   const b=new Parts(),{x,z,pick}=spot,top=jobs.length===2?2.113:1.381;
   b.shadow(0,0,1.196,1.097);
   for(const side of [-1,1]){
     for(const dx of [-.491,.49]){
       b.fold(dx,top/2,side*.482,.052,top,.061,blue);
       b.fold(dx,.064,side*.482,.092,.128,.079,amber);
       for(let y=.24;y<top-.04;y+=.127)b.box(dx+.026,y,side*.482,.004,.031,.015,navy)
     }
     b.box(0,top-.036,side*.482,1.028,.076,.062,blue);
     // Keep the saw-facing end open for the operator.
     if((spot.shelf!==0&&side>0)||i>0)b.beam([-.49,.224,side*.483],[.49,top-.084,side*.483],.026,.028,zinc)
   }
   function tier(y,label,color){
     for(let j=-3;j<=3;j++)b.tube(.14*j,y-.024,0,.048,.922,zinc,'z');
     for(const s of [-1,1])b.fold(0,y-.05,.464*s,1.03,.087,.043,navy);
     b.fold(.486,y-.063,0,.058,.12,.935,navy);
     b.box(.52,y-.062,.396,.01,.087,.101,color);
     b.sign(label,.519,y-.064,-.044,.746,.091,'white','#1e374c',half);
     b.box(-.475,y-.036,0,.036,.108,.889,blue)
   }
   tier(pick,'PICKUP',amber);
   for(const m of jobs){
     const pos=sawStation(p,m),stock=blankPallet();
     tier(pos.y,tag(m)+'   /   '+work(p.shop,m),metals[m.material].metal);
     const tierHit=pickBox(b.root,'feeder:'+m.id,()=>`${tag(m)} · ${work(p.shop,m)} · ${blankFlow(p,m).stack} cut blanks`,
       0,pos.y-.063,0,1.072,.126,1.04);
     const half=drawing(m).geometry.thickness/2000;
     stock.rotation.y=Math.PI;stock.position.set(x,pos.y,z);
     stock.name='Saw stack '+tag(m);
     moving(stock,o=>{
       const {stack}=blankFlow(p,m);
       o.visible=stack>0||p.shop.line.sawId===m.id;
       tierHit.box.max.y=pos.y+(o.visible?Math.max(.18,stack?blankSeat(m,stack-1)[1]+half:0):0);
       o.update(m,stack)
     });
     scene.sawRacks.set(m.id,{...pos,stock})
   }
   b.fold(0,top,.002,1.062,.08,1.029,navy);
   b.sign('SAW   /   '+String(1+i/2).padStart(2,'0'),.535,top,.006,.793,.075,'white','#165896',half);
   const root=b.done();root.position.set(x,0,z);add(root);
   wall(x,z,1.072,1.04,top+.05);
   pickBox(root,'saw','Saw staging rack',0,top,0,1.072,.09,1.04);
   const pickup=pickBox(root,'saw','Saw pickup',0,pick-.063,0,1.072,.126,1.04);
   const load=blankPallet();load.position.set(x,pick,z);load.rotation.y=Math.PI;
   load.name='Saw pickup';
   for(const m of jobs)scene.sawRacks.get(m.id).load=load;
   moving(load,o=>{
     const h=p.shop.line.haul;
     const m=(h?.source==='cut'||h?.source==='putaway'&&h.origin==='cut')&&!h.picked&&jobs.find(job=>job.id===h.id);
     o.visible=!!m;
     pickup.box.max.y=pick+(m?Math.max(.18,blankSeat(m,h.qty-1)[1]+drawing(m).geometry.thickness/2000):0);
     pickup.id=m?'feeder:'+m.id:'saw';
     pickup.label=m?tag(m)+' · Saw pickup · '+h.qty+' blanks':'Saw pickup';
     if(m)o.update(m,h.qty)
   })
 }
}

// A narrow retracting shoe supports the blank while it travels from
// the near end of the rack to the selected pallet pocket. Both rails
// stay behind the landing point, clear of the operator's hands.
export function loadingSlide(p,moving,target){
 const b=new Parts(),bar=new Parts(),end=!sawBay(p),line=p.shop.line;
 const spot=sawStation(p,p.bays[sawBay(p)]);
 b.fold(0,0,0,.116,.006,.108,zinc);
 const edge=(end?.09:.062)+.006;
 b.fold(0,.012,edge,.112,.027,.012,navy);
 b.fold(0,.026,edge,.109,.004,.011,amber);
 for(const side of [-1,1])bar.box(side*.043,0,.5,.017,.005,1,zinc);
 const shoe=b.done(),rails=bar.done();
 shoe.name='Saw loading slide';shoe.rotation.y=end?half:0;
 shoe.add(rails);
 moving(shoe,o=>{
   const job=p.bays.find(m=>m.id===line.sawId);
   o.visible=!!job&&sawStation(p,job).shelf===spot.shelf;
   if(!o.visible)return;
   const {slide}=target();
   const back=end?spot.x+.448:spot.z+.437;
   const x=end?interpolate(back,slide.x,slide.out):slide.x;
   const z=end?slide.z:interpolate(back,slide.z,slide.out);
   o.position.set(x,slide.y-.023,z);
   rails.scale.z=Math.max(.001,back-(end?x:z));
   o.visible=slide.out>0
 })
}

// The saw runs one five-second takeoff after the head has lifted. Use
// the same timed pose for the blank, the two palms and the operator.
export function sawPlacement(p,m,u,x,z){
 const spot=sawStation(p,m),stack=blankFlow(p,m).stack;
 const [dx,dy,dz]=blankSeat(m,Math.min(119,stack));
 const hub=sawBay(p),remote=spot.shelf!==hub,end=!hub;
 const seat=remote?[x+.39,.846,z+.502]:[spot.x-dx,spot.y+dy,spot.z-dz];
 const roll=ease(u,0,.097),lift=ease(u,.121,.23),turn=ease(u,.192,.46);
 const lower=ease(u,.46,.54),grip=ease(u,0,.117)-ease(u,.54,.685);
 const start=z+(m.stock.legacyYield?.1524:.0916);
 const align=interpolate(start,z+(end?.181:.358),roll);
 const yaw=-half*turn,facing=yaw-(end?0:half);
 // The operator sets the blank onto the loading end of the roller rack,
 // clear of the posts. A slide indexes to the next pocket of the pallet.
 const stop=end?[x+.625,z+.424]:[seat[0],z+1.071];
 const hx=interpolate(x+(end?0:-.443),end?x+.267:stop[0],turn);
 const hz=interpolate(z+(end?.615:.546),end?z+.559:z+.694,ease(u,.18,.322));
 const tx=interpolate(x,stop[0],turn)+.084*Math.sin(pi*turn);
 const tz=interpolate(align,stop[1],turn)+(end?.122:.135)*Math.sin(pi*turn);
 const high=seat[1]+.05,feed=ease(u,.646,.84),drop=ease(u,.84,.898);
 const raised=interpolate(interpolate(.84,1.04,lift),high+.032,turn);
 const by=interpolate(raised,high,lower)-.043*drop-.007*ease(u,.935,.955);
 const bx=interpolate(tx,seat[0],feed),bz=interpolate(tz,seat[2],feed);
 return {x:bx,y:by,z:bz,yaw,hx,hz,facing,grip,slide:{x:interpolate(stop[0],seat[0],feed),
   y:high-.043*drop,z:interpolate(stop[1],seat[2],feed),
   out:ease(u,.02,.36)-ease(u,.902,1)}}
}
