import * as T from 'three';
import {Parts} from './models.js';
import {groundMetal} from './finish.js';
import {jetPart} from './jet-part.js';
import {jetAt,jetProgram} from './jet-path.mjs';
import {jetFrame} from './jet-frame.js';
import {jetGantry} from './jet-gantry.js';
import {jetWater} from './jet-water.js';

const bedX=-.25,bedY=.95,bedZ=.68,mm=.001;
const points=ring=>ring.map(([x,y])=>new T.Vector2(x*mm,y*mm));

// Lay down a jet-width strip over each programmed cut. A separate
// telescoping segment tracks the head between vertices. Scrubbing back
// through a cut restores both the open kerf and the retained drops.
function kerf(group,q){
 const v=[],counts=[],releases=[],r=q.features.kerf*.0005;
 for(const move of q.moves){
   counts.push(v.length/3);
   if(move.kind!=='cut')continue;
   const {x0,y0,x,y}=move,l=Math.hypot(x-x0,y-y0),dx=(x-x0)/l*r,dz=(y0-y)/l*r;
   const a=[x0*mm-dz,0,-y0*mm+dx],b=[x0*mm+dz,0,-y0*mm-dx],
     c=[x*mm-dz,0,-y*mm+dx],d=[x*mm+dz,0,-y*mm-dx];
   v.push(...a,...b,...c,...b,...d,...c);
   if(move.contour<q.features.holes.length)releases[move.contour]={end:move.end,count:v.length/3}
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(v,3));
 const material=new T.MeshStandardMaterial({color:0x111b20,roughness:.83,side:T.DoubleSide,polygonOffset:true,polygonOffsetUnits:-1});
 const trace=new T.Mesh(geo,material),current=new T.Mesh(new T.PlaneGeometry(1,2*r),material.clone());
 trace.position.y=current.position.y=q.features.thickness*.0005+.000045;
 trace.userData.own=current.userData.own=true;group.add(trace,current);
 return p=>{
   const b=q.moves[p.index],dx=p.x-b.x0,dy=p.y-b.y0;
   // The lead-in belongs to the slug. Let it fall away with the slug
   // instead of leaving thin lines suspended across the open holes.
   const t=b.start+p.progress*b.seconds;
   const start=releases.findLast(drop=>t>drop.end+.025)?.count??0;
   geo.setDrawRange(start,counts[p.index]-start);
   current.visible=b.kind==='cut';
   if(current.visible){
     current.rotation.set(-Math.PI/2,0,Math.atan2(dy,dx));
     current.position.x=(p.x+b.x0)*.0005;current.position.z=-(p.y+b.y0)*.0005;
     current.scale.x=Math.max(.0001,Math.hypot(dx,dy)*mm)
   }
 }
}

// The outside skeleton and hole slugs are the exact complements of the
// part. The same finished solid then leaves the bed in the handler's grip.
function plate(root,m,q){
 const f=q.features,h=f.thickness*mm,w=f.width*mm/2,d=f.height*mm/2;
 const blank=new T.Group(),web=new T.Group(),piece=jetPart(m);
 const color=piece.children[0].material.color;
 root.add(blank);blank.add(web,piece);
 const trace=kerf(web,q);
 const slug=shape=>{
   const geom=new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false});
   geom.translate(0,0,-h/2).rotateX(-Math.PI/2);
   const material=groundMetal(new T.MeshStandardMaterial({color,metalness:.69,roughness:.36}));
   const o=new T.Mesh(geom,material);
   o.userData.own=true;o.receiveShadow=true;web.add(o);
   return o
 };
 const skeleton=new T.Shape([[-w,-d],[w,-d],[w,d],[-w,d]].map(([x,y])=>new T.Vector2(x,y)));
 skeleton.holes.push(new T.Path(points(f.outline)));slug(skeleton);
 const drops=f.holes.map((hole,i)=>{
   const mesh=slug(new T.Shape(points(hole.outline)));
   const release=q.moves.findLast(b=>b.contour===i&&b.kind==='cut').end;
   return {mesh,release}
 });
 // Low-profile toe clamps slide away from the cut before pickup.
 const clamps=[-1,1].map(dir=>{
   const shoe=new Parts();
   const base=bedX+dir*(w+.063);
   shoe.fold(base,bedY-.008,bedZ,.12,.016,.056,0x475763);
   for(const side of [-1,1])shoe.box(base,bedY+.002,bedZ+side*.021,.12,.004,.004,0x788792);
   shoe.tube(base+dir*.041,bedY+.008,bedZ,.02,.016,0x303639);
   shoe.tube(base+dir*.012,bedY+.007,bedZ,.009,.058,0x9ca7ae,'x');
   root.add(shoe.done());
   const b=new Parts();
   b.box(0,.006,0,.044,.012,.039,0x424e55);
   b.box(0,.013,0,.027,.004,.036,0x8b98a1);
   b.tube(0,.023,0,.014,.031,0x455360);
   b.tube(0,.028,0,.022,.01,0x242a30);
   b.tube(0,.039,0,.009,.003,0x151619);
   b.fold(-dir*.009,h+.004,0,.051,.008,.018,0x667987);
   const jaw=b.done();root.add(jaw);
   return closed=>jaw.position.set(bedX+dir*(w+.053-.025*closed),bedY,bedZ)
 });
 return (pose,a)=>{
   const loaded=!a||a.loaded;
   blank.visible=loaded||a.held||!!a.placed;
   for(const clamp of clamps)clamp(a?a.clamped:1);
   if(!blank.visible)return;
   const at=loaded?null:a.placed||a.tcp;
   if(at)blank.position.set(at[0],at[1],at[2]);
   else blank.position.set(bedX,bedY+h/2,bedZ);
   blank.rotation.y=loaded?0:a.placed?.[3]??a.yaw??0;
   web.visible=loaded||!a.finished;
   if(!web.visible)return;
   trace(pose);
   const b=q.moves[pose.index],t=b.start+pose.progress*b.seconds;
   for(const {mesh,release} of drops){
     const elapsed=Math.max(0,t-release);
     mesh.visible=elapsed<.18;
     if(mesh.visible)mesh.position.y=-4.905*elapsed*elapsed
   }
 }
}

export function waterjet(m){
 const q=jetProgram(m),root=new T.Group(),top=bedY+q.features.thickness*mm;
 root.name='55100 abrasive waterjet';
 root.add(jetFrame(q.features));
 const gantry=jetGantry(root),fluid=jetWater(root,top),stock=plate(root,m,q);
 function update(phase,seconds,running,a=null,warmElapsed=null,part=0,pose=jetAt(m,phase)){
   const x=bedX+pose.x*mm,z=bedZ-pose.y*mm,y=top+pose.z*mm;
   const cutting=running&&pose.jet&&(!a||a.loaded&&!a.poweredDown);
   gantry(x,y,z);stock(pose,a);fluid(x,y,z,seconds,cutting);
   return pose
 }
 update(0,0,false);
 return {root,duration:q.duration,chapters:q.chapters,update}
}
