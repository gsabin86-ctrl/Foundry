import assert from 'node:assert/strict';
import * as T from 'three';
import {millPose,millProgram,millTools,millFeatures,millScale as mm} from '../src/mill-path.mjs';
import {millStock,finishedMill} from '../src/mill-stock.js';

const near=(a,b,tol=1e-7)=>assert(Math.abs(a-b)<tol,a+' vs '+b);
const area=ring=>Math.abs(ring.reduce((v,[x,y],i)=>{
 const [x1,y1]=ring[(i+1)%ring.length];
 return v+(x*y1-y*x1)/2
},0));
const rad=Math.PI/180;
const normal=(angle=0,C=0)=>new T.Vector3(
 Math.sin(angle*rad)*Math.cos(C*rad),Math.cos(angle*rad),Math.sin(angle*rad)*Math.sin(C*rad));
function geometry(m,s){
 const body=finishedMill(m,0xa9b0b3);
 body.updateMatrixWorld();
 const hit=([x,y],n=normal())=>{
   const origin=new T.Vector3(x*mm,0,-y*mm).addScaledVector(n,.15);
   const ray=new T.Raycaster(origin,n.clone().negate());
   const first=ray.intersectObject(body,true)[0];
   assert(first,'Open workpiece at '+[x,y]);
   return (first.distance-.15)/mm
 };
 for(const datum of s.datums)near(hit(datum),0);
 let volume=0;
 for(const c of s.paths){
   volume+=(area(c.outline)-area(c.island||[]))*c.depth;
   let length=0,prev=c.trace(0);
   for(let i=1;i<=2400;i++){
     const t=i/2400,point=c.trace(t);
     const inner=c.trace(t,-c.diameter/2),outer=c.trace(t,c.diameter/2);
     near(Math.hypot(...outer.map((x,k)=>x-inner[k])),c.diameter);
     length+=Math.hypot(...point.map((x,k)=>x-prev[k]));
     if(i%150===0)near(hit(point),c.depth,1e-5);
     prev=point
   }
   near(length,c.length,.002)
 }
 for(const c of s.holes){
   const n=normal(c.angle,c.C),r=c.diameter/2;
   near(hit([c.x+.00001,c.y+.00001],n),c.depth,.0001);
   for(const [x,y] of c.outline){
     const v=new T.Vector3(x-c.x,0,c.y-y);
     near(v.addScaledVector(n,-v.dot(n)).length(),r)
   }
   volume+=Math.PI*r*r*(c.depth-c.point*2/3);
   assert.equal(c.angle!==0,m.kind==='five');
   near(c.point,c.angle?0:r/Math.tan(70*rad))
 }
 for(const c of s.cuts){
   assert(c.depth>0&&c.depth<s.thickness);
   for(const [x,y] of c.outline)assert(Math.abs(x)<s.width*.5&&Math.abs(y)<s.height*.5)
 }
 near(volume,s.removed,.004*s.removed);
 assert(s.removed>0&&s.removed<s.width*s.height*s.thickness)
}
function motion(m,s){
 const five=m.kind==='five',start=millPose(0,m),visited=new Set();
 let prev=start,changes=0;
 const {blocks,duration}=millProgram(m),samples=Math.ceil(duration*125);
 const parent=new T.Group(),apply=millStock(parent,m,0xa9b0b3);
 const filters=type=>{
   const result=[];
   parent.traverse(o=>{if(o.name===type)result.push(o)});
   return result
 };
 const floor=filters('Rough floor'),uncut=filters('Uncut floor');
 assert.equal(floor.length,s.paths.length);
 for(const b of blocks)if(b.rate){
   near(b.length/b.seconds*60,b.rate);
   assert(b.rate>10&&b.rate<=575);
   const p=millPose((b.start+b.end)/2/duration,m);
   near(p.feedRate,b.rate);assert(p.rpm>1000);
   if(b.mill){
     const c=s.paths[b.op];
     near(p.axes.Z,-c.levels[b.pass]);
     assert.equal(p.finish,b.pass===c.levels.length-1);
     assert.equal(p.finish,p.depth===1);
     apply(p);
     const skin=uncut[b.op],layer=floor[b.op];
     near(skin.position.y,-(c.levels[b.pass-1]||0)*mm);
     assert.equal(layer.visible,!b.finish);
     if(layer.visible)near(layer.position.y,p.axes.Z*mm);
     assert(skin.visible&&skin.geometry.drawRange.start>0);
   }
 }
 for(let i=0;i<=samples;i++){
   const pose=millPose(i/samples,m),{axes,table,contact,tip}=pose;
   near(table[0]/mm,-axes.X);near(table[2]/mm,axes.Y);near(table[1],0);
   near(tip/mm,axes.Z);
   for(const key of Object.keys(axes))assert(Math.abs(axes[key]-prev.axes[key])<1.6);
   assert(pose.done>=prev.done&&pose.done<=prev.done+1);
   assert.equal(pose.tool,millTools(m)[pose.toolIndex]);
   if(pose.toolIndex!==prev.toolIndex){changes++;assert(pose.exchange!=null)}
   if(pose.exchange!=null)assert(tip>=.22&&!contact);
   if(contact){
     const c=s.cuts[pose.op],hole=c.type==='hole';
     visited.add(pose.op);assert.equal(pose.op,pose.done);
     assert.equal(pose.toolIndex,hole?1:0);
     assert(pose.tool.includes('Ø'+c.diameter+' mm'));
     const [x,y]=hole?[c.x,c.y]:c.trace(pose.travel);
     const point=new T.Vector3(x*mm,.158,-y*mm);
     const euler=new T.Euler(0,pose.rotate,pose.tilt,'ZYX');
     point.applyEuler(euler).add(new T.Vector3(...table));
     near(point.x,0);near(point.z,0);near(point.y,.158+pose.surface);
     const n=normal(c.angle,c.C).applyEuler(euler);
     near(n.x,0);near(n.y,1);near(n.z,0);
     const entry=c.diameter*.5*Math.abs(Math.tan(pose.tilt));
     near(tip,pose.surface+mm*(entry-(c.depth+entry)*pose.depth))
   }
   if(five){
     assert(.373+Math.abs(table[2])<.46);
     assert(.532+Math.abs(table[0])<.686);
     const b=Math.abs(pose.tilt),c=pose.rotate;
     assert(1.112-.211*Math.sin(b)-.070>.929);
     const halfLength=.18*Math.abs(Math.sin(c))+.124*Math.abs(Math.cos(c));
     assert(halfLength<.220);
     if(pose.tilt!==prev.tilt||pose.rotate!==prev.rotate){
       const halfWidth=.18*Math.abs(Math.cos(c))+.124*Math.abs(Math.sin(c));
       assert(!contact&&.158*Math.cos(b)+halfWidth*Math.sin(b)<.158+tip)
     }
   }else assert.deepEqual(Object.keys(axes),['X','Y','Z']);
   prev=pose
 }
 assert.equal(visited.size,s.cuts.length);assert.equal(prev.done,s.cuts.length);
 assert.equal(changes,2);
 for(const key of Object.keys(start.axes))near(start.axes[key],prev.axes[key])
}
const names=new Set();
for(const kind of ['mill','five'])for(let job=0;job<3;job++){
 const m={kind,job},spec=millFeatures(m);
 for(const c of spec.paths){
   assert(c.levels.length>=2);
   near(c.levels.at(-1),c.depth);near(c.levels.at(-2),c.depth-.35);
   assert(c.levels[0]<=.36*c.diameter)
 }
 names.add(spec.name);geometry(m,spec);motion(m,spec)
}
assert.equal(names.size,6);
console.log('PASS · 6 mill programs, rough depths, finish allowances, cutting feeds, drill profiles, cutter sweeps, tool exchanges, indexed contact and trunnion clearance')
