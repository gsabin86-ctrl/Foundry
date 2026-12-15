import assert from 'node:assert/strict';
import {Box3,Vector3} from 'three';
import {Parts,release} from '../src/models.js';
import {highPressure} from '../src/high-pressure.js';
import {pumpBounds,pumpDrop} from '../src/pump-layout.mjs';
import {sizes} from '../src/sizes.mjs';
import {mx} from '../src/floor.mjs';
import {barGantry} from '../src/bar-gantry.js';
import {millDock} from '../src/drive.mjs';
import {bayZ,bagX,pickup,pathFor,sackPath,gap,pickupRate,forkLength} from '../src/handling.mjs';

const near=(a,b)=>assert(Math.abs(a-b)<1e-5,a+' vs '+b);
let count=0;
for(const [kind,options] of Object.entries(sizes))for(const size of options)for(const press of [false,true]){
 const m={kind,size:size.id,press,id:1},p=pumpBounds(m);
 const z=7.23,b=new Parts().at(mx,z);
 highPressure(b,m);
 assert.equal(b.dx,mx);assert.equal(b.dz,z);
 const root=b.done(),box=new Box3().setFromObject(root,true);
 assert(root.getObjectByName('Coolant hoses and filter clamps'));
 box.translate(new Vector3(-mx,0,-z));
 near(box.min.y,0);assert(box.max.y<=p.h&&box.max.y>1.15);
 assert(box.min.x>=p.x-p.w/2&&box.min.z>=p.z-p.d/2);
 assert(box.max.x<.125,'Chip conveyor must be clear');
 // Only the connecting hoses and tank fittings extend behind the skid.
 near(box.max.z,-size.d/2+.0035);
 assert(p.z+p.d/2<-size.d/2-.075);
 const [x,y,dz]=pumpDrop(m),drop=new Vector3(mx+x,y,z+dz);
 const gland=new Box3();
 let seated=false;
 for(const mesh of root.children)if(mesh.isInstancedMesh){
   const mat=mesh.matrix.clone();
   for(let j=0;j<mesh.count;j++){
     mesh.getMatrixAt(j,mat);
     gland.copy(mesh.geometry.boundingBox).applyMatrix4(mat);
     if(gland.distanceToPoint(drop)<.00001&&Math.abs(gland.max.y-y)<.00001)seated=true
   }
 }
 assert(seated,'Power drop must terminate on the gland');
 if(kind==='mill'||kind==='five'){
   assert(mx+box.min.x>millDock.x+.72,'Blank shuttle interference');
   assert(box.max.z<-.726-.085,'Rear tender screen interference')
 }else{
   let mast;
   barGantry(m,0,o=>{mast=o},()=>{});
   const gantry=new Box3().setFromObject(mast,true).translate(new Vector3(-mx,0,0));
   // The lines pass behind the mast until they are in the machine bay.
   assert(p.z+p.d/2<gantry.min.z);
   assert(box.max.z<-.47,'Hose crosses the feeder feet');
   release(mast)
 }
 assert(box.min.z> -2.41+.63,'Rear lift aisle interference');
 if(press)assert(box.min.z> -2.41+.584&&mx+p.x-.43<bagX-.68,'Clear the sack frame and leave the filter accessible');
 else assert(mx+p.x+p.w/2<pickup-.52,'Leave access to the hopper');
 release(root);count++
}

// Sweep the actual pickup routes at the two extremes of the shop. The
// largest mills put the skid closest to the rear cross aisle.
const p={width:80,depth:100,bays:Array.from({length:4},(_,i)=>({id:i+1,kind:'mill',size:'vf6'})),
 shop:{freight:{binSlots:[0,1,2,3]}}};
for(const index of [0,3])for(const press of [false,true]){
 const id=index+1,job={id,index,grade:0,pad:2,level:2};
 const path=press?sackPath(p,job):pathFor(p,job);
 const pumps=p.bays.map((m,i)=>{
   const a=pumpBounds({...m,press});
   return {...a,x:mx+a.x,z:bayZ(p,i)+a.z}
 });
 for(let t=0;t<path.duration;t+=pickupRate*.04){
   const v=path.at(t),c=Math.cos(v.a),s=Math.sin(v.a);
   function clear(lo,hi,half){
     const h=(hi-lo)/2,x=v.x+c*(lo+h),z=v.z+s*(lo+h);
     for(const a of pumps)assert(Math.abs(a.x-x)>a.w/2+Math.abs(c)*h+Math.abs(s)*half||
       Math.abs(a.z-z)>a.d/2+Math.abs(s)*h+Math.abs(c)*half,'Lift at '+v.label)
   }
   clear(-1.255,.69,.63);
   clear(.675,forkLength,.352);
   if(t>=path.pick&&t<path.place)clear(gap-.54,gap+.59,.54)
 }
}
console.log('PASS · '+count+' pump installations, cable glands, infeed and lift clearances')
