import * as T from 'three';
import {groundMetal} from './finish.js';
import {millFeatures,millScale as mm} from './mill-path.mjs';

const tau=Math.PI*2;
const face=(p,y=0)=>[p[0]*mm,y*mm,-p[1]*mm];
function metal(color,level=1,roughness=.26){
 const tint=new T.Color(color).multiplyScalar(level);
 return groundMetal(new T.MeshStandardMaterial({color:tint,side:T.DoubleSide,metalness:.77,roughness}))
}
function sheet(group,points,material){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));
 g.computeVertexNormals();
 const o=new T.Mesh(g,material);o.receiveShadow=true;o.userData.own=true;group.add(o);
 return o
}
function cap(points,rim,y=0,inner=[]){
 const path=loop=>loop.map(([x,y])=>new T.Vector2(x,y));
 const all=[...rim,...inner.flat()];
 for(const tri of T.ShapeUtils.triangulateShape(path(rim),inner.map(path))){
   for(const i of tri)points.push(...face(all[i],y))
 }
}
function walls(points,upper,lower){
 for(let i=0;i<upper.length;i++){
   const j=(i+1)%upper.length;
   points.push(...upper[i],...upper[j],...lower[i],...upper[j],...lower[j],...lower[i])
 }
}
function recessed(c,wallsOut,floors){
 const rim=c.outline.map(p=>face(p));
 if(c.type==='hole'){
   // Project the elliptical entry onto the normal plane at the end of
   // the drill. The cylinder is truly inclined, with a circular bottom.
   const b=c.angle*Math.PI/180,a=c.C*Math.PI/180;
   const axis=new T.Vector3(Math.sin(b)*Math.cos(a),Math.cos(b),Math.sin(b)*Math.sin(a));
   const origin=new T.Vector3(...face([c.x,c.y]));
   const ring=rim.map(p=>{
     const v=new T.Vector3(...p);
     const along=axis.dot(v.clone().sub(origin));
     return v.addScaledVector(axis,-along-(c.depth-c.point)*mm).toArray()
   });
   walls(wallsOut,rim,ring);
   const tip=origin.addScaledVector(axis,-c.depth*mm).toArray();
   ring.forEach((p,i)=>floors.push(...p,...ring[(i+1)%ring.length],...tip));
 }else{
   walls(wallsOut,rim,c.outline.map(p=>face(p,-c.depth)));
   if(c.island)walls(wallsOut,c.island.map(p=>face(p,-c.depth)),c.island.map(p=>face(p)));
   cap(floors,c.outline,-c.depth,c.island?[c.island]:[])
 }
}
// Top face at local Y = 0, centred on the same vise datum in the machine
// and at inspection. One model supplies the finished solid for both.
import {jetPart} from './jet-part.js';
export function finishedMill(m,color){
 if(m.kind==='jet'){
   const part=jetPart(m,false,color);
   for(const mesh of part.children)mesh.geometry.translate(0,-.006,0);
   return part
 }
 const g=new T.Group(),spec=millFeatures(m),{width,height,thickness,cuts}=spec;
 const corners=d=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[a*(width/2-d),b*(height/2-d)]);
 const skin=[],sides=[],rim=[],bores=[],floors=[],breakEdge=.45;
 // An annular channel can surround another cut, as on the optical
 // baseplate. Triangulate each hole in its own (convex) parent face.
 const owner=child=>cuts.find(c=>c!==child&&c.island?.every(([x,y],i,ring)=>{
   const [a,b]=ring[(i+1)%ring.length];
   return (a-x)*(child.y-y)>=(b-y)*(child.x-x)
 }));
 const openings=parent=>cuts.filter(c=>owner(c)===parent).map(c=>c.outline);
 cap(skin,corners(breakEdge),0,openings());
 walls(rim,corners(breakEdge).map(p=>face(p)),corners(0).map(p=>face(p,-breakEdge)));
 walls(sides,corners(0).map(p=>face(p,-breakEdge)),corners(0).map(p=>face(p,-thickness)));
 cap(sides,corners(0),-thickness);
 for(const c of cuts){
   if(c.island)cap(skin,c.island,0,openings(c));
   recessed(c,bores,floors)
 }
 sheet(g,skin,metal(color,1,.224));sheet(g,sides,metal(color,.87,.264));
 sheet(g,rim,metal(color,1.4,.18));sheet(g,bores,metal(color,.546,.208));
 sheet(g,floors,metal(color,.699,.231));
 return g
}
// Caps cover the uncut portions. A contiguous strip is consumed as the tool
// advances, with two exact circular footprints at the leading and entry ends.
function sweep(group,c,color){
 const pts=[],slices=384,r=c.diameter/2,entry=c.trace(0);
 for(let i=0;i<slices;i++){
   const v=(n,d)=>face(c.trace(n/slices,d));
   const a=v(i,r),b=v(i+1,r),d=v(i,-r),e=v(i+1,-r);
   pts.push(...a,...b,...d,...b,...e,...d)
 }
 if(c.type==='slot')for(const side of [-1,1]){
   const [x,y]=c.trace(side>0?1:0);
   function arc(i){
     const a=Math.PI*(i/32-.5);
     return face([x+side*r*Math.cos(a),y+side*r*Math.sin(a)])
   }
   for(let i=0;i<32;i++)pts.push(...face([x,y]),...arc(i),...arc(i+1))
 }
 const skin=metal(color,1,.224),edge=new T.Vector4(1,1,1,1),compile=skin.onBeforeCompile;
 skin.customProgramCacheKey=()=>'millSweep'+r;
 skin.onBeforeCompile=shader=>{
   compile(shader);
   shader.uniforms.cutter={value:edge};
   shader.fragmentShader='uniform vec4 cutter;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>',`
     #include <alphatest_fragment>
     if(min(distance(stockPoint.xz,cutter.xy),distance(stockPoint.xz,cutter.zw)) < ${r*mm}) discard;
   `)
 };
 const cover=sheet(group,pts,skin);
 // Keep the floor of the previous level ahead of the cutter, and the
 // rough floor behind it. Only the skim pass exposes the finished face.
 const floor=sheet(group,pts,metal(color,.63,.36));
 floor.name='Rough floor';cover.name='Uncut floor';
 function section(){
   const g=new T.CylinderGeometry(r*mm,r*mm,c.depth*mm,32,1,true,-Math.PI,Math.PI);
   const o=new T.Mesh(g,metal(color,.546,.208));
   o.userData.own=true;o.visible=false;group.add(o);return o
 }
 const heel=section(),tip=section();
 heel.position.set(...face(entry,-c.depth/2));heel.rotation.y=Math.PI;
 return (active,done,v,depth,pose)=>{
   const pass=active?pose.pass:0;
   const previous=pass?c.levels[pass-1]:0;
   const next=c.levels[pass];
   const progress=active?pose.plunge:0;
   const open=progress>0;
   const current=previous+(next-previous)*progress;
   cover.visible=!done&&!(v===1&&open);
   cover.position.y=-previous*mm;
   floor.visible=open&&current<c.depth-1e-7;
   floor.position.y=-current*mm;
   const [x,y]=c.trace(v);
   const closing=c.type!=='slot'&&v>.5&&Math.hypot(x-entry[0],y-entry[1])<2*r;
   heel.visible=tip.visible=open&&!closing&&v<1;
   if(heel.visible){
     const [x1,y1]=c.trace(Math.min(1,v+.0001));
     tip.position.set(...face([x,y],-(current+previous)/2));tip.rotation.y=Math.PI+Math.atan2(y1-y,x1-x);
     heel.position.y=tip.position.y;
     heel.scale.y=tip.scale.y=(current-previous)/c.depth;
     heel.rotation.y=0
   }
   const start=Math.round((open?v:0)*slices)*6;
   cover.geometry.setDrawRange(start,pts.length/3-start);
   if(open)edge.set(x*mm,-y*mm,entry[0]*mm,-entry[1]*mm);
   else edge.setScalar(1)
 }
}
function drill(group,c,color){
 const pts=[];cap(pts,c.outline);
 const material=metal(color,1,.224);
 const center=face([c.x,c.y]),pass=new T.Vector4(0,0,0,1);
 const compile=material.onBeforeCompile;
 material.customProgramCacheKey=()=>'drillEntry';
 material.onBeforeCompile=shader=>{
   compile(shader);
   shader.uniforms.drill={value:pass};
   shader.uniforms.origin={value:new T.Vector2(center[0],center[2])};
   shader.fragmentShader='uniform vec4 drill; uniform vec2 origin;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>',`
     #include <alphatest_fragment>
     vec2 offset=stockPoint.xz-origin;
     if(length(offset)<drill.z || dot(offset,drill.xy)>=drill.w) discard;
   `)
 };
 const b=c.angle*Math.PI/180,a=c.C*Math.PI/180;
 const obj=sheet(group,pts,material);
 return (active,done,v,depth)=>{
   obj.visible=!done;
   if(!active)pass.set(0,0,0,1);
   else if(c.point)pass.set(0,0,mm*c.diameter*.5*Math.min(1,c.depth*depth/c.point),1);
   else{
     const entry=c.diameter*.5*Math.abs(Math.tan(b));
     pass.set(Math.cos(a)*Math.sin(b),Math.sin(a)*Math.sin(b),0,mm*(entry-depth*(entry+c.depth)))
   }
 }
}
export function millStock(parent,m,color){
 const group=finishedMill(m,color);
 parent.add(group);
 const caps=millFeatures(m).cuts.map(c=>(c.type==='hole'?drill:sweep)(group,c,color));
 return pose=>caps.forEach((update,i)=>update(i===pose.op,i<pose.done,pose.travel,pose.depth,pose))
}
