import assert from 'node:assert/strict';
import {ft,out,initial,insert,unit} from '../src/shop.mjs';
import {emptyFloor} from '../src/shops.mjs';
import {facilityLayout} from '../src/facility-layout.mjs';
import {capacity} from '../src/ops.mjs';
import {padZ,packingCount,outsourceActive,packSizes} from '../src/shipping.mjs';
import {cartonSize} from '../src/carton-fit.mjs';
import {packZ,packingSpot,loosePath,packingBelts,cartonPath,amenityShift,vendor,outsourcePath} from '../src/pack-layout.mjs';

const close=(a,b)=>assert(Math.abs(a-b)<1e-8);
// Use the largest rotating carton even through a right-angle bend.
const [length,,breadth]=cartonSize(packSizes.large),radius=Math.hypot(length,breadth)/2;
const clear=(a,b)=>Math.abs(a.dx-b.dx)>a.hx+b.hx||Math.abs(a.dz-b.dz)>a.hz+b.hz;
function check(p,n,outsourcing){
 const {width}=p;
 assert.equal(packingCount(p),n);assert.equal(outsourceActive(p),outsourcing);
 const E=width*ft/2,D=p.depth*ft,Z=packZ(p),desks=[];
 const belts=packingBelts(p),shift=amenityShift(p);
 const bank=-D/2+9.131+shift;
 // The janitor room + every room offered to this shop must fit, even
 // with an extra bench while the prior vendor work finishes.
 const {wc,maxRooms}=capacity(p);
 assert.equal(wc,maxRooms);assert(maxRooms>=1&&maxRooms<=12);
 const {janitor,washrooms,offices}=facilityLayout(p);
 assert.equal(washrooms.length,maxRooms);
 const rooms=[janitor,...washrooms,...offices];
 let end=-D/2+8.16+shift;
 for(const room of rooms){
   assert(room.z-room.d/2>=end-1e-6);
   assert(room.x+room.w/2<E&&room.x-room.w/2>=9.24-1e-6);
   end=room.z+room.d/2
 }
 assert(end<=D/2-.219+1e-6);
 const free=(offices.length?offices[0].z-offices[0].d/2:D/2-.219)-(washrooms.at(-1).z+washrooms.at(-1).d/2);
 if(maxRooms<12)assert(free<1.9);
 if(shift){
   const [turn,run]=belts;
   assert(turn.z-turn.d/2>Z+vendor+.465);
   assert(turn.z+turn.d/2<Z+4.857); // start of the pedestrian strip
   close(turn.z+turn.d/2,run.z-run.d/2);
   assert(run.x-run.w/2>out+1.676+.49);
   assert(run.z+run.d/2<bank-1.8)
 }else assert.equal(belts.length,0);
 const paths=[],vendorPath=[];
 for(let i=outsourcing?-1:0;i<n;i++){
   const {x,z,yaw,overflow}=packingSpot(p,i);
   const sin=Math.sin(yaw),cos=Math.cos(yaw);
   const outside=i<0,belt=Z+(outside?vendor:0);
   // Both sides of the header and the return spur receive the loose
   // work in the blue tote, opposite the sealed carton's departure.
   const lane=outside?{outside:true}:p.bays.filter(m=>!m.outside)[i];
   if(lane){
     const incoming=loosePath(p,lane);
     close(incoming[0][0],out);close(incoming[0][1],outside?belt:Z+2.19);
     close(incoming.at(-1)[0],x-.71*cos);close(incoming.at(-1)[1],z+.71*sin);
     if(overflow)assert(incoming[2][0]-out>=.63)
   }
   if(outside){assert.equal(yaw,Math.PI);assert(!overflow)}
   // In a narrow cart shop the first column is the only one. The
   // vendor sits on the near side and the customer sits opposite.
   if(!i&&(!outsourcing||p.shop.transport!=='cart'))assert.equal(yaw,0);
   const dx=x+.275*sin,dz=z+.275*cos,hx=overflow?.725:.91,hz=overflow?.91:.725;
   const desk={i,dx,dz,hx,hz};
   for(const other of desks)assert(clear(desk,other));
   desks.push(desk);
   if(overflow){
     const [,run]=belts;
     assert(dx-hx>run.x+run.w/2&&dx+hx<E-.8);
     assert(dz-hz>run.z-run.d/2&&dz+hz<bank-1.8)
   }else{
     assert(dx-hx>out+.466&&dx+hx<E-.81); // highway and door guards
     assert(Math.abs(dz-belt)-hz>.466&&Math.abs(dz-belt)+hz<2)
   }
   const pad=i%6,path=outside?outsourcePath(p):cartonPath(p,i,pad);
   close(path[0][0],x+.21*cos);close(path[0][1],z-.21*sin);
   const [vx,vz]=path[1].map((v,j)=>v-path[0][j]);
   assert(vx*sin+vz*cos<0);
   for(let j=1;j<path.length;j++){
     const [a,b]=path[j-1],[c,d]=path[j];
     assert((a===c)!==(b===d));
     const swept={i,j,dx:(a+c)/2,dz:(b+d)/2,hx:Math.abs(c-a)/2+radius,hz:Math.abs(d-b)/2+radius};
     paths.push(swept);
     if(outside)vendorPath.push(swept)
   }
   if(outside){
     assert.equal(path.length,3);close(path[1][0],path[0][0]);
     close(path[1][1],belt);close(path[2][1],belt);
     close(path[2][0],E+.33);assert(path[2][0]-length/2>E)
   }else{
     close(path.at(-3)[1],Z);
     close(path.at(-1)[0],E+2.838);close(path.at(-1)[1],Z+3.686+padZ(pad))
   }
 }
 for(const segment of paths){
   // The first spur passes through its own desk. Customer paths may
   // merge with one another but sealed vendor cartons stay separate.
   for(const desk of desks)if(segment.i!==desk.i||segment.j>1)assert(clear(segment,desk));
   if(segment.i>=0)for(const leg of vendorPath)assert(clear(segment,leg))
 }
}
// Minimum depth at every lane count, including a vacated floor. A live
// outside route reserves one shared desk. A residual lot needs that same
// desk even if every machine has already returned to customer production.
for(const transport of ['belt','cart']){
const p=emptyFloor(initial());p.shop.transport=transport;
p.depth=p.minDepth=40;p.shop.autoWC=false;p.shop.wc=12;
for(let n=0;n<=20;n++){
 if(n)assert(insert(p,unit('swiss',p.next)));
 for(let width=80;width<=200;width++){
   p.width=width;
   check(p,n,false);
   p.shop.shipping.outsource.queue=1;check(p,n,true);
   p.shop.shipping.outsource.queue=0;
   if(n){
     p.bays[0].outside=true;check(p,n-1,true);
     if(n>1){
       p.bays[n-1].outside=true;check(p,n-2,true);
       p.bays[n-1].outside=false
     }else{
       // The last customer station remains until its queue empties.
       p.shop.line.queue=1;check(p,1,true);
       p.shop.line.queue=0
     }
     p.bays[0].outside=false
   }
 }
}
}
console.log('PASS · cart and conveyor shops, separate vendor and customer cartons, packing desks, return conveyors and amenities at all widths and 0–20 lanes.');
