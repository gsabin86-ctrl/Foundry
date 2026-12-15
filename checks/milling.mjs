import assert from 'node:assert/strict';
import * as T from 'three';
import {millPose,millProgram,millTools,millFeatures,millScale as mm} from '../src/mill-path.mjs';
import {millStock,finishedMill} from '../src/mill-stock.js';
import {tooling} from '../src/milling.js';
import {handlingSeconds} from '../src/transfer.mjs';
import {sizes} from '../src/sizes.mjs';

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
   assert(b.rate>10&&b.rate<=650*25.4);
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
   for(const key of Object.keys(axes)){
     const max='BC'.includes(key)?50:pose.rapidIPM*25.4/60;
     assert(Math.abs(axes[key]-prev.axes[key])<=max*duration/samples+1e-7)
   }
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
   assert(c.levels[0]<=.5*c.diameter)
 }
 names.add(spec.name);geometry(m,spec);motion(m,spec)
}
assert.equal(names.size,6);

const rapidLimits={mill:[1000,1000,1000,1000,710,600],five:[900,900,900]};
function toolChanges(m,program){
 const {blocks,duration,first,last}=program;
 const station=new T.Group(),update=tooling(station,m,0);
 const holders=[0,1].map(j=>station.getObjectByName('Holder '+j));
 const arm=station.getObjectByName('Transfer arm'),cup=station.getObjectByName('Pivoting tool pocket');
 const mount=new T.Vector3();
 const set=t=>{
   const pose=millPose(t/duration,m);
   update(pose);station.updateMatrixWorld();
   return pose
 };
 for(const b of [first,last]){
   near(b.seconds,2.8);
   const out=holders[b.tool],next=holders[1-b.tool];
   const start=b.start;
   set(start-.001);near(out.position.x,0);
   for(let j=0;j<280;j++){
     const t=(j+.5)/100,p=set(start+t),c=p.change;
     assert(c&&p.axes.Z===112.5&&!p.contact&&!p.rapid);
     near(p.changeSeconds,b.seconds);
     if(t>=.61&&t<=2.19){
       near(p.rpm,0);near(c.pocket,0);near(c.manifold,Math.PI/2)
     }
     if(t>=.9&&t<=1.9){
       // Each lifted holder follows its own physical fork. Neither
       // swaps sides in one frame or detaches while the arm rotates.
       for(const [k,holder] of holders.entries()){
         mount.set((k?1:-1)*arm.position.x,0,0).applyMatrix4(arm.matrixWorld);
         near(mount.x,holder.position.x);near(mount.z,holder.position.z);
         near(mount.y,holder.position.y+.1415);
         const halfWidth=.18*Math.abs(Math.cos(p.rotate))+.124*Math.abs(Math.sin(p.rotate));
         const height=.158*(Math.cos(p.tilt)-1)+halfWidth*Math.abs(Math.sin(p.tilt));
         assert(holder.position.y>height+.04);
         if(t>1.15&&t<1.65)assert(holder.position.y+.258<.225+.182)
       }
     }else{
       const active=t<.9?out:next,idle=t<.9?next:out;
       near(active.position.x,0);near(active.position.z,0);
       mount.set(0,-.306,0).applyMatrix4(cup.matrixWorld);
       near(mount.distanceTo(idle.position),0)
     }
   }
   set(start+1.15);near(out.position.x,0);near(next.position.x,arm.position.x*2);
   set(start+1.65);near(next.position.x,0);near(out.position.x,arm.position.x*2);
   set(b.end+.001);near(next.position.x,0)
 }
 if(m.kind==='mill'&&m.material===0&&m.job===0&&m.size==='vf2'){
   const a=blocks.findLast(b=>b.mill),b=blocks.find(b=>b.plunge&&b.tool===1);
   near(b.start-a.end,3.64,.01)
 }
}
for(const kind of ['mill','five'])for(const [i,{id:size}] of sizes[kind].entries()){
 for(let job=0;job<3;job++)for(let material=0;material<4;material++){
   const m={kind,size,job,material},s=millFeatures(m);
   const {blocks,duration,rapidIPM,motors}=millProgram(m);
   if(!material)toolChanges(m,millProgram(m));
   const pose=(b,t)=>millPose((b.start+t*b.seconds)/duration,m);
   near(duration+handlingSeconds,Math.round(duration+handlingSeconds));
   assert.equal(rapidIPM,rapidLimits[kind][i]);
   const max=rapidIPM*25.4/60;
   let peak=0,volume=0;
   for(const b of blocks){
     const mid=pose(b,.5);
     assert(b.seconds>0&&mid.rpm<=8100);
     assert.equal(mid.rapid,!!b.motion);
     if(b.exchange){
       near(mid.rpm,0);near(mid.change.drop,.101);
       assert.equal(mid.stage,'Swap tools');
       assert(motors[b.tool].stop<=b.start+.61+1e-7)
     }
     if(!mid.contact)near(mid.mrr,0);
     if(b.motion){
       // Check actual displacement, independently of the displayed rate.
       const prev=pose(b,.49999),next=pose(b,.50001);
       const velocity=key=>Math.abs(next.axes[key]-prev.axes[key])/(.00002*b.seconds);
       const speed=Math.max(velocity('X'),velocity('Y'),velocity('Z'));
       assert(!mid.contact&&!mid.feedRate&&speed<=max+1e-5);
       if(kind==='five')assert(velocity('B')<=50.00001&&velocity('C')<=50.00001);
       peak=Math.max(peak,speed);
       near(speed*60/25.4,mid.ipm,.02);
       if(b.stage==='Approach stock'){
         assert(pose(b,.02).ipm<mid.ipm);
         assert(pose(b,.98).ipm<mid.ipm)
       }
     }
     if(!b.rate)continue;
     near(mid.rpm,motors[b.tool].rpm);
     near(mid.ipm*25.4,b.length*60/b.seconds);
     if(!mid.contact){assert.equal(b.stage,'Feed to entry');continue}
     if(b.mill){
       const c=s.paths[b.op];
       near(mid.docMM,c.levels[b.pass]-(c.levels[b.pass-1]||0));
       near(mid.widthMM,c.diameter);
       near(mid.mrr,mid.ipm*mid.docMM*mid.widthMM/(25.4**2));
       assert(mid.tool.includes(([3,4,3,4][material])+'-flute'));
       if(kind==='mill'&&job===0&&material===0&&!mid.finish){
         near(mid.rpm,8100);near(mid.ipm,73.47,.01);near(mid.docMM,4.65);
         near(mid.mrr,6.35,.01)
       }
     }
     // Integrate the displayed rate, including the shrinking crescent
     // when a path closes and the partial area during drill entry.
     const n=256;
     for(let j=0;j<n;j++)volume+=pose(b,(j+.5)/n).mrr*25.4**3*b.seconds/(60*n)
   }
   near(peak,max,.001);
   near(volume,s.removed,.0005*s.removed);
   const custom={...m,cycle:duration+handlingSeconds+300};
   const longer=millProgram(custom);
   near(longer.duration,duration+300);
   for(const [i,b] of blocks.entries())if(b.motion||b.rate||b.exchange){
     near(longer.blocks[i].start,b.start);near(longer.blocks[i].end,b.end)
   }
   const parked=millPose(1-100/longer.duration,custom);
   assert(!parked.rapid&&!parked.ipm&&!parked.rpm&&!parked.contact);
   assert.equal(parked.done,s.cuts.length)
 }
}
console.log('PASS · 108 mill configurations, full rapid and feed timing, measured chip volume, dwell, cutter sweeps, tool exchanges and trunnion clearance')
