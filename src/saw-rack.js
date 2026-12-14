import {Parts} from './models.js';
import {blankPallet,blankSeat} from './blank-pallet.js';
import {blankFlow} from './saw.mjs';
import {sawing,sawStation,sawBay} from './drive.mjs';
import {work,metals} from './ops.mjs';
import {tag} from './shop.mjs';
import {ease,interpolate} from './transfer.mjs';

const navy=0x213546,blue=0x205b95,zinc=0x9eb0b9,amber=0xf5b432;
const half=Math.PI/2;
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
     stock.rotation.y=Math.PI;stock.position.set(x,pos.y,z);
     stock.name='Saw stack '+tag(m);
     moving(stock,o=>{
       const {stack}=blankFlow(p,m);
       o.visible=stack>0||p.shop.line.sawId===m.id;
       o.update(m,stack)
     });
     scene.sawRacks.set(m.id,{...pos,stock})
   }
   b.fold(0,top,.002,1.062,.08,1.029,navy);
   b.sign('SAW   /   '+String(1+i/2).padStart(2,'0'),.535,top,.006,.793,.075,'white','#165896',half);
   const root=b.done();root.position.set(x,0,z);add(root);
   wall(x,z,1.072,1.04,top+.05,'saw');
   const load=blankPallet();load.position.set(x,pick,z);load.rotation.y=Math.PI;
   load.name='Saw pickup';
   for(const m of jobs)scene.sawRacks.get(m.id).load=load;
   moving(load,o=>{
     const h=p.shop.line.haul;
     const m=(h?.source==='cut'||h?.source==='putaway'&&h.origin==='cut')&&!h.picked&&jobs.find(job=>job.id===h.id);
     o.visible=!!m;
     if(m)o.update(m,h.qty)
   })
 }
}

// Take the released blank from the short roller stop, square it to the
// pallet and seat it at the precise next index. The final sample and the
// first frame of posted inventory use the same world-space coordinates.
export function sawPlacement(p,m,u,x,z){
 const spot=sawStation(p,m),stack=blankFlow(p,m).stack;
 const [dx,dy,dz]=blankSeat(m,Math.min(119,stack));
 const remote=spot.shelf!==sawBay(p);
 const seat=remote?[x+.39,.846,z+.502]:[spot.x-dx,spot.y+dy,spot.z-dz];
 // Approach from the saw end. Leave the fork opening clear.
 const y=seat[1]+.044;
 const start=z+(m.stock.legacyYield?.1524:.0916);
 const path=remote?[
   [0,x,.84,start],[.34,x,.84,z+.336],[.7,x+.29,.934,z+.48],[1,...seat]
 ]:spot.shelf===0?[
   [0,x,.84,start],[.19,x,.84,z+.287],[.3,x,.98,z+.285],
   [.55,x+.358,y,z+.148],[.76,spot.x-.585,y,z+.09],
   [.94,seat[0],y,seat[2]],[1,...seat]
 ]:[
   [0,x,.84,start],[.17,x,.84,z+.334],[.27,x-.074,.915,z+.348],
   [.49,seat[0],y,z+.375],[.68,seat[0],y,spot.z-.62],
   [.93,seat[0],y,seat[2]],[1,...seat]
 ];
 let j=1;
 while(j<path.length-1&&u>path[j][0])j++;
 const a=path[j-1],b=path[j],f=ease(u,a[0],b[0]);
 return {x:interpolate(a[1],b[1],f),y:interpolate(a[2],b[2],f),z:interpolate(a[3],b[3],f),yaw:half*ease(u,.26,.57)}
}
