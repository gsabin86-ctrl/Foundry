import {BoxGeometry,CylinderGeometry,Sphere,Vector2} from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

// Shop-wide views contain thousands of fasteners, rollers and fittings.
// Use the nearest point and largest feature of each instanced batch so a
// close item always wins. All variants have the same center and extents.
const cylinders=[8,12,16,24].map(n=>new CylinderGeometry(.5,.5,1,n));
const plain=new BoxGeometry(),bevel=new RoundedBoxGeometry(1,1,1,1,.067);
const tubes={limits:[5,12,21,42],shapes:cylinders};
const folded={limits:[.26],shapes:[plain]};
const rounded={limits:[.26,1.65],shapes:[plain,bevel]};
const batches=new WeakMap();

export function registerDetail(mesh,kind,items){
 const tube=kind==='cyl'||kind==='disc';
 if(!tube&&kind!=='fold'&&kind!=='round')return;
 let size=0;
 for(const [matrix] of items){
   const a=matrix.elements;
   size=Math.max(size,tube?Math.hypot(a[0],a[1],a[2]):matrix.getMaxScaleOnAxis())
 }
 const profile=tube?tubes:kind==='round'?rounded:folded;
 const feature=tube?size:size*(kind==='round'?.067:.016);
 batches.set(mesh,{mesh,feature,profile,full:mesh.geometry,level:profile.limits.length})
}

// Called after Three updates world matrices, before it builds the draw list.
// No extra draw calls, mesh rebuilds, or searches through the scene per frame.
export function detailPass(root){
 const list=[],size=new Vector2(),bounds=new Sphere();
 root.traverse(o=>{
   const item=batches.get(o);
   if(item)list.push(item)
 });
 return (renderer,scene,camera,target)=>{
   const height=target?.height??renderer.getDrawingBufferSize(size).y;
   const scale=height*camera.projectionMatrix.elements[5]*.5;
   for(const item of list){
     const {mesh,feature,profile,full}=item;
     if(!mesh.visible||!mesh.count)continue;
     const world=mesh.matrixWorld;
     let px=feature*scale*world.getMaxScaleOnAxis();
     if(camera.isPerspectiveCamera){
       if(!mesh.boundingSphere)mesh.computeBoundingSphere();
       bounds.copy(mesh.boundingSphere).applyMatrix4(world);
       bounds.center.applyMatrix4(camera.matrixWorldInverse);
       px/=Math.max(camera.near,-bounds.center.z-bounds.radius)
     }
     // A dead band prevents switching back and forth during small pans.
     let i=item.level;
     while(i>0&&px<profile.limits[i-1]*.84)i--;
     while(i<profile.limits.length&&px>profile.limits[i])i++;
     if(i!==item.level){
       mesh.geometry=profile.shapes[i]??full;
       item.level=i
     }
   }
 }
}
