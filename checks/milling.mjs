import assert from 'node:assert/strict';
import * as T from 'three';
import {millPose,millProgram,millTools,millFeatures,millScale as mm} from '../src/mill-path.mjs';
import {millStock,finishedMill} from '../src/mill-stock.js';
import {tooling} from '../src/milling.js';
import {handlingSeconds} from '../src/transfer.mjs';
import {sizes,machineSize} from '../src/sizes.mjs';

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
 const size=new T.Box3().setFromObject(body,true).getSize(new T.Vector3());
 near(size.x,s.width*.001);near(size.y,s.thickness*.001);near(size.z,s.height*.001);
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
   if(pose.exchange!=null)assert(tip>=.11&&!contact);
   if(contact){
     const c=s.cuts[pose.op],hole=c.type==='hole';
     visited.add(pose.op);assert.equal(pose.op,pose.done);
     assert.equal(pose.toolIndex,hole?1:0);
     assert(pose.tool.includes('Ø'+c.diameter+' mm'));
     const [x,y]=hole?[c.x,c.y]:c.trace(pose.travel);
     const point=new T.Vector3(x*mm,.079,-y*mm);
     const euler=new T.Euler(0,pose.rotate,pose.tilt,'ZYX');
     point.applyEuler(euler).add(new T.Vector3(...table));
     near(point.x,0);near(point.z,0);near(point.y,.079+pose.surface);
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
     const halfLength=.09*Math.abs(Math.sin(c))+.062*Math.abs(Math.cos(c));
     assert(halfLength<.220);
     if(pose.tilt!==prev.tilt||pose.rotate!==prev.rotate){
       const halfWidth=.09*Math.abs(Math.cos(c))+.062*Math.abs(Math.sin(c));
       assert(!contact&&.079*Math.cos(b)+halfWidth*Math.sin(b)<.079+tip)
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
 const {blocks,duration,first,last,stockY,zHome,exchangeZ}=program;
 const {h,travel}=machineSize(m);
 assert(zHome<=travel[2]-40&&stockY+zHome*mm+.851<h-.2615);
 assert(exchangeZ>300&&exchangeZ===zHome-25);
 const home=stockY+exchangeZ*mm,deck=home+.107,portX=-.624;
 const station=new T.Group(),update=tooling(station,m,stockY);
 const holders=[0,1,2,3].map(j=>station.getObjectByName('Holder '+j));
 const arm=station.getObjectByName('Transfer arm'),wheel=station.getObjectByName('30-pocket carousel');
 const axis=station.getObjectByName('Magazine axis'),divider=station.getObjectByName('Magazine divider');
 const shutter=station.getObjectByName('Magazine shutter');
 assert(axis&&divider&&shutter&&wheel.parent===axis);
 const pots=[5,15,25].map(i=>station.getObjectByName('Pocket '+i));
 const mount=new T.Vector3(),tip=new T.Vector3(),direction=new T.Vector3(),center=new T.Vector3();
 const position=o=>center.setFromMatrixPosition(o.matrixWorld);
 let closedZ;
 const set=(t,part=0)=>{
   const pose=millPose(t/duration,m,part);
   update(pose);station.updateMatrixWorld();
   const {magazine:mag,change:c}=pose,open=c?c.shutter:0;
   assert(open>=0&&open<=1);
   if(mag.indexing||!c)near(open,0);
   near(axis.rotation.y,-Math.PI/2);
   near(direction.set(0,0,-1).transformDirection(wheel.matrixWorld).x,1);
   assert(position(wheel).y+.374<h-.2615);
   closedZ??=position(shutter).z;
   near(position(shutter).z,closedZ+.116*open);
   for(const [i,pot] of pots.entries()){
     const selected=c&&i===mag.slot,angle=selected?c.pocket:-Math.PI/2;
     near(pot.rotation.x,angle);
     // The tool and socket have different parents. Check both the tip
     // and the axis in world space, even when the wheel is indexing.
     tip.set(0,-.306,0).applyMatrix4(pot.matrixWorld);
     const tool=holders[mag.slots[i]];
     if(!selected||!c.drop){
       near(tip.distanceTo(position(tool)),0);
       direction.set(0,-1,0).transformDirection(tool.matrixWorld);
       near(direction.x,Math.sin(angle));near(direction.y,-Math.cos(angle));near(direction.z,0)
     }
     if(!selected||angle<=-Math.PI/2){
       // Even the largest flange must remain above the compartment floor.
       assert(tip.y-.0275>deck+.004);
       near(tip.x,portX-.153)
     }else{
       near(open,1);near(tip.z,0);
       assert(tip.x-.0275>-.806&&tip.x+.0275<-.577);
       if(angle===0){near(tip.x,portX);near(tip.y,home)}
     }
   }
   return pose
 };
 // Probe the physical floor and shutter separately. The opening spans
 // the whole pivot arc, including the cutter before it points down.
 const solid=(object,x,z)=>{
   const ray=new T.Raycaster(new T.Vector3(x,home+.13,z),new T.Vector3(0,-1,0),0,.05);
   return ray.intersectObject(object,true).length>0
 };
 set(0);
 for(const x of [portX,-.77]){
   assert(solid(shutter,x,0));
   for(const z of [-.035,0,.035])assert(!solid(divider,x,z));
   for(const z of [-.058,.058])assert(solid(divider,x,z))
 }
 set(first.start+.35);
 assert(!solid(shutter,portX,0)&&!solid(shutter,-.77,0));
 for(let part=0;part<6;part++){
   const end=set(duration,part).magazine;
   assert.deepEqual(set(0,part+1).magazine,end);
   const at=set(first.end+.5,part).magazine;
   assert(at.indexing&&at.spindle===at.outgoing);
   const before=wheel.rotation.z;
   set(first.end+.7,part);assert(wheel.rotation.z<before);
   for(const p of pots)near(p.rotation.x,-Math.PI/2);
   for(const b of [first,last]){
     const s=set(b.start+.01,part).magazine;
     assert.equal(s.slots[s.slot],s.incoming);
     assert.equal(s.spindle,s.outgoing);
     assert.equal(s.spindle%2,b.tool);
     // Follow the drive keys, not just the tool axes. Withdrawal and
     // reseating are straight moves and cannot turn either holder in its
     // socket. Both keys turn together during the half-turn of the arm.
     const pair=[holders[s.outgoing],holders[s.incoming]];
     set(b.start+.35,part);set(b.start+.9,part);
     const keys=pair.map(tool=>tool.getWorldQuaternion(new T.Quaternion()));
     for(const dt of [1.06,1.15,1.4,1.65,1.74,1.9]){
       const {change}=set(b.start+dt,part);
       const turn=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),change.flip);
       for(const [i,tool] of pair.entries()){
         const key=tool.getWorldQuaternion(new T.Quaternion());
         near(key.angleTo(turn.clone().multiply(keys[i])),0)
       }
     }
     set(b.start+2.45,part);
     const t=set(b.end-.01,part).magazine;
     assert.equal(t.slots[s.slot],s.outgoing);
     assert.equal(t.spindle,s.incoming);
     assert.equal(new Set([...t.slots,t.spindle]).size,4);
     assert.equal(t.angle,s.angle);
     const head=blocks[blocks.indexOf(b)-1];
     near(head.from.Z,zHome);near(head.to.Z,exchangeZ);
     assert(head.motion&&head.start>b.retract)
   }
 }
 for(const b of [first,last]){
   near(b.seconds,2.8);
   const out=holders[b.tool],next=holders[b.tool+1],cup=pots[b.tool];
   const start=b.start;
   set(start-.001);near(out.position.x,0);
   for(let j=0;j<280;j++){
     const t=(j+.5)/100,p=set(start+t),c=p.change;
     assert(c&&p.axes.Z===exchangeZ&&(t>=2.19||p.rpm===0)&&!p.magazine.indexing&&!p.contact&&!p.rapid);
     near(p.changeSeconds,b.seconds);
     if(t<.15||t>2.65){
       assert(c.shutter>0&&c.shutter<1);
       near(c.pocket,-Math.PI/2)
     }else near(c.shutter,1);
     if(t>.15&&t<.55||t>2.25&&t<2.65)assert(c.pocket>-Math.PI/2&&c.pocket<0);
     if(t>=.61&&t<=2.19){
       near(p.rpm,0);near(c.pocket,0);near(c.manifold,Math.PI/2)
     }
     if(t<.98||t>1.82)near(c.drop,0);
     else if(t>1.15&&t<1.65)near(c.drop,.064);
     else assert(c.drop>0&&c.drop<.064);
     if(t>=.9&&t<=1.9){
       // Each lifted holder follows its own physical fork. Neither
       // swaps sides in one frame or detaches while the arm rotates.
       for(const holder of [out,next]){
         const k=holder===holders[1];
         mount.set((k?1:-1)*arm.position.x/arm.scale.x,0,0).applyMatrix4(arm.matrixWorld);
         near(mount.x,holder.position.x);near(mount.z,holder.position.z);
         near(mount.y,holder.position.y+.07075);
         const halfWidth=.09*Math.abs(Math.cos(p.rotate))+.062*Math.abs(Math.sin(p.rotate));
         const height=.079*(Math.cos(p.tilt)-1)+halfWidth*Math.abs(Math.sin(p.tilt));
         near(holder.position.y,home-c.drop);
         assert(holder.position.y>stockY+height+.02);
         if(t>1.15&&t<1.65)assert(holder.position.y+.129<home+.091)
       }
     }else{
       const active=t<.9?out:next,idle=t<.9?next:out;
       near(active.position.x,0);near(active.position.z,0);near(active.position.y,home);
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
   near(b.start-a.end,5.42,.01)
 }
}
for(const kind of ['mill','five'])for(const [i,{id:size}] of sizes[kind].entries()){
 for(let job=0;job<3;job++)for(let material=0;material<4;material++){
   const m={kind,size,job,material},s=millFeatures(m);
   const {blocks,duration,rapidIPM,motors}=millProgram(m);
   if(!material)toolChanges(m,millProgram(m));
   const pose=(b,t)=>millPose((b.start+t*b.seconds)/duration,m);
   assert.equal(duration,blocks.at(-1).end);
   assert.equal(blocks.at(-1).stage,'Return to datum');
   assert.equal(rapidIPM,rapidLimits[kind][i]);
   const max=rapidIPM*25.4/60;
   let peak=0,volume=0;
   for(const b of blocks){
     const mid=pose(b,.5);
     assert(b.seconds>0&&mid.rpm<=8100);
     assert.equal(mid.rapid,!!b.motion);
     if(b.exchange){
       near(mid.rpm,0);near(mid.change.drop,.064);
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
   assert.equal(millProgram(custom),millProgram(m));
   const end=millPose(1,custom);
   assert(!end.ipm&&!end.rpm&&!end.contact);
   assert.equal(end.done,s.cuts.length)
 }
}
console.log('PASS · 108 mill configurations, full rapid and feed timing, measured chip volume, exact program clock, cutter sweeps, tool exchanges and trunnion clearance')
