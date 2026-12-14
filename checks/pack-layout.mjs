import assert from 'node:assert/strict';
import {ft,out} from '../src/shop.mjs';
import {padZ} from '../src/shipping.mjs';
import {packZ,packingSpot,packingBelts,cartonPath,amenityShift} from '../src/pack-layout.mjs';

const close=(a,b)=>assert(Math.abs(a-b)<1e-8);
// Minimum depth for each machine count is the tightest layout. Check each
// possible header width, including the jumps when another column fits.
for(let width=80;width<=200;width++)for(let n=1;n<=20;n++){
 const p={width,depth:20*(n+1),bays:Array.from({length:n},()=>({outside:false}))};
 const E=width*ft/2,D=p.depth*ft,Z=packZ(p),desks=[];
 const belts=packingBelts(p),shift=amenityShift(p);
 const bank=-D/2+9.131+shift;
 if(shift){
   // Largest possible bank, including the janitor room.
   assert(bank+1.945*12+1.001<D/2);
   const [turn,run]=belts;
   assert(turn.z-turn.d/2>Z+3.55+.465); // outsourcing
   assert(turn.z+turn.d/2<Z+4.857); // start of the pedestrian strip
   close(turn.z+turn.d/2,run.z-run.d/2);
   assert(run.x-run.w/2>out+1.676+.49);
   assert(run.z+run.d/2<bank-1.8)
 }else assert.equal(belts.length,0);
 for(let i=0;i<n;i++){
   const {x,z,yaw,overflow}=packingSpot(p,i);
   const sin=Math.sin(yaw),cos=Math.cos(yaw);
   if(!i)assert.equal(yaw,0);
   const dx=x+.275*sin,dz=z+.275*cos,hx=overflow?.725:.91,hz=overflow?.91:.725;
   for(const desk of desks){
     assert(Math.abs(dx-desk.dx)>hx+desk.hx||Math.abs(dz-desk.dz)>hz+desk.hz)
   }
   desks.push({dx,dz,hx,hz});
   if(overflow){
     const [,run]=belts;
     assert(dx-hx>run.x+run.w/2&&dx+hx<E-.8);
     assert(dz-hz>run.z-run.d/2&&dz+hz<bank-1.8)
   }else{
     assert(dx-hx>out+.466&&dx+hx<E-.81); // highway and door guards
     assert(Math.abs(dz-Z)-hz>.466&&Math.abs(dz-Z)+hz<2)
   }
   const pad=i%6,path=cartonPath(p,i,pad);
   close(path[0][0],x+.21*cos);close(path[0][1],z-.21*sin);
   const [vx,vz]=path[1].map((v,j)=>v-path[0][j]);
   assert(vx*sin+vz*cos<0);
   for(let j=1;j<path.length;j++){
     const [a,b]=path[j-1],[c,d]=path[j];
     assert((a===c)!==(b===d))
   }
   close(path.at(-1)[0],E+2.838);close(path.at(-1)[1],Z+3.686+padZ(pad))
 }
}
console.log('Packing desks, return conveyors and shipping paths fit all shop widths and 1–20 lanes.');
