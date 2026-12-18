import * as T from 'three';

// Selection is separate from Walk collision. Local boxes follow their host
// through rotations, lift travel, tire motion and changes of visibility.
const V=T.Vector3;
const titles={
 air:'Compressed air',power:'Electrical service',qc:'Final QC',saw:'CNC bandsaw',
 office:'Office duties',crew:'Staff and facilities',fluid:'Coolant and water',pack:'Packing',reclaim:'Chip yard',
 shipping:'Shipping and lot staging',loads:'Truck loads',stock:'Receiving',
 warehouse:'Blank reserve',crib:'Tool crib',transport:'Part transport',time:'Production board'
};
export const cardLabel=id=>titles[String(id).split(':')[0]]||'Shop equipment';
export function pickBox(root,id,label,x,y,z,w,h,d){
 const box=new T.Box3().setFromCenterAndSize(new V(x,y,z),new V(w,h,d));
 const target={box,id,label};
 (root.userData.pickBoxes??=[]).push(target);
 return target
}
export function pickPool(group){group.userData.pickPool=true;return group}

function shown(node,world){
 for(let o=node;o;o=o.parent){
   if(!o.visible)return false;
   if(o===world)return true
 }
 return false
}

// Scan once per layout. Avoid raycasting every triangle of every machine
// when the mouse moves. Only the small live list needs updating per frame.
export function shopTargets(world,fixed){
 const people=[],hosts=[],seen=new WeakSet();
 const collect=o=>{
   if(seen.has(o))return;
   seen.add(o);
   if(o.userData.person){
     const parts=o.children.filter(m=>m.isMesh&&m.geometry.type!=='PlaneGeometry');
     people.push({root:o,parts,worker:true,box:new T.Box3()})
   }
   if(o.userData.pickBoxes)hosts.push(o);
   if(o===world||o.userData.pickPool)o.addEventListener('childadded',e=>e.child.traverse(collect))
 };
 world.traverse(collect);
 const point=new V(),inverse=new T.Matrix4(),local=new T.Ray(),bounds=new T.Box3(),wide=new T.Box3();
 const personBounds=new T.Box3(),center=new V();
 // Reuse the visible crew list in flight. Only pose bounds near the quad,
 // including seated operators whose heads are below standing height.
 const crew=[];
 function nearbyCrew(pos){
   crew.length=0;
   for(const {root,parts,box} of people){
     if(root.userData.workerId==null||!shown(root,world))continue;
     root.updateWorldMatrix(true,false);
     center.set(0,.68,0).applyMatrix4(root.matrixWorld);
     if(center.distanceToSquared(pos)>12.25)continue;
     root.updateWorldMatrix(false,true);
     box.makeEmpty();
     for(const m of parts)if(m.visible){
       if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();
       box.union(bounds.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld))
     }
     if(!box.isEmpty())crew.push(box)
   }
   return crew
 }
 function hit(ray,reach=0,walk=false){
   let best=null,min=Infinity;
   function test(target,frame){
     if(target.id==null)return;
     const query=frame?local:ray;
     // Give small controls the same pixel tolerance as a worker's hand.
     // Only the hit test expands, never the visible outline.
     const box=target.maxReach?wide.copy(target.box).expandByScalar(Math.min(target.maxReach,reach)):target.box;
     if(!query.intersectBox(box,point))return;
     if(frame)point.applyMatrix4(frame);
     const d=ray.origin.distanceTo(point);
     if(d>=min)return;
     min=d;best={target,frame}
   }
   for(const target of fixed){
     if(walk&&target.floor)continue;
     test(target)
   }
   for(const host of hosts){
     if(!shown(host,world))continue;
     host.updateWorldMatrix(true,false);
     local.copy(ray).applyMatrix4(inverse.copy(host.matrixWorld).invert());
     for(const target of host.userData.pickBoxes)test(target,host.matrixWorld)
   }
   // A visible person's arms and head can extend past a workstation, and
   // a driver sits inside the truck's coarse pick box. Test each posed limb
   // in its local frame, excluding the two contact shadows under the boots.
   let closest=Infinity,person=null;
   for(const item of people){
     const {root,parts,box}=item,worker=root.userData;
     if(worker.workerId==null||!shown(root,world))continue;
     root.updateWorldMatrix(true,false);
     center.set(0,.68,0).applyMatrix4(root.matrixWorld);
     if(ray.distanceSqToPoint(center)>2.8)continue;
     root.updateWorldMatrix(false,true);
     box.makeEmpty();
     let distance=Infinity;
     for(const m of parts){
       if(!m.visible)continue;
       const geo=m.geometry;
       if(!geo.boundingBox)geo.computeBoundingBox();
       bounds.copy(geo.boundingBox).applyMatrix4(m.matrixWorld);
       box.union(bounds);
       if(!ray.intersectsBox(wide.copy(bounds).expandByScalar(reach)))continue;
       local.copy(ray).applyMatrix4(inverse.copy(m.matrixWorld).invert());
       personBounds.copy(geo.boundingBox).expandByScalar(reach);
       if(local.intersectBox(personBounds,point)){
         distance=Math.min(distance,ray.origin.distanceTo(point.applyMatrix4(m.matrixWorld)))
       }
     }
     // Allow for benches, open safety fencing and the enclosing cab.
     // An intervening machine or rack still occludes workers behind it.
     const allowance=best?.target.maxReach?0:best?.target.id==='loads'?1.7:.72;
     if(distance<closest&&distance<=min+allowance){
       item.id={workerId:worker.workerId};item.label=worker.workerName;
       person=item;closest=distance
     }
   }
   return person?{target:person}:best
 }
 return {hit,nearbyCrew}
}

// Draw a subtle, bounded overlay without tinting shared production materials.
// It lives beside the world so changing shops never disposes a worker's mesh.
export function hoverDisplay(scene,el){
 const group=new T.Group(),box=new T.Group(),people=new T.Group();
 const cube=new T.BoxGeometry(),color=0x43efdc;
 const tint=new T.MeshBasicMaterial({color,transparent:true,opacity:.105,depthWrite:false,toneMapped:false});
 const volume=new T.Mesh(cube,tint),outline=new T.LineSegments(new T.EdgesGeometry(cube),
   new T.LineBasicMaterial({color,transparent:true,opacity:.95,depthWrite:false,toneMapped:false}));
 const cloth=tint.clone();cloth.opacity=.42;cloth.polygonOffset=true;cloth.polygonOffsetFactor=-2;cloth.polygonOffsetUnits=-2;
 volume.renderOrder=20;outline.renderOrder=21;
 box.add(volume,outline);group.add(box,people);scene.add(group);
 const tip=document.createElement('div');
 tip.id='floorHint';tip.hidden=true;el.appendChild(tip);
 const size=new V(),mid=new V();
 let last=null;
 function hide(){
   tip.hidden=true;group.visible=false;last=null;
   people.clear()
 }
 hide();
 function show({target,frame},label,x,y){
   group.visible=true;
   const {worker}=target;
   if(last!==target){
     people.clear();
     if(worker)for(const m of target.parts){
       const glow=new T.Mesh(m.geometry,cloth);
       glow.matrixAutoUpdate=false;glow.renderOrder=22;people.add(glow)
     }
     last=target
   }
   if(worker)people.children.forEach((glow,i)=>{
     const m=target.parts[i];
     glow.visible=m.visible;
     if(glow.geometry!==m.geometry){glow.geometry=m.geometry;glow.updateMorphTargets()}
     glow.morphTargetInfluences=m.morphTargetInfluences;
     glow.matrix.copy(m.matrixWorld);glow.matrixWorldNeedsUpdate=true
   });
   box.visible=!worker;
   if(!worker){
     target.box.getCenter(mid);target.box.getSize(size).addScalar(.018);
     box.matrixAutoUpdate=false;
     box.matrix.makeScale(size.x,size.y,size.z).setPosition(mid);
     if(frame)box.matrix.premultiply(frame);
     box.matrixWorldNeedsUpdate=true
   }
   if(tip.textContent!==label)tip.textContent=label;
   tip.hidden=false;
   tip.dataset.kind=worker?'person':'station';
   const px=Math.max(6,Math.min(x+14,el.clientWidth-tip.offsetWidth-6));
   const py=y>tip.offsetHeight+16?y-tip.offsetHeight-12:y+18;
   tip.style.transform='translate('+Math.round(px)+'px,'+Math.round(py)+'px)'
 }
 return {show,hide}
}
