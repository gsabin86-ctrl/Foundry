import assert from 'node:assert/strict';
import {Box3,Raycaster,Vector3} from 'three';
import {Parts,body} from '../src/models.js';
import {magazineBed} from '../src/cabinetry.js';
import {landMM,returnLimitMM} from '../src/turn-motion.mjs';
import {sizes} from '../src/sizes.mjs';
import {turning} from '../src/turning.js';
import {turningSpec,turningTools,turnSection,profile,passRadius,pathAt,spindleAngle} from '../src/turning-path.mjs';
const close=(x,y)=>assert(Math.abs(x-y)<1e-8,x+' vs '+y);
// Measure the simulated spindle turns and slide motion, independently of
// the displayed rate, on every stock, machine and alloy combination.
let programs=0;
for(const kind of ['swiss','turn'])for(const {id:size,bar} of sizes[kind])
for(const job of [0,1,2])for(const material of [0,1,2,3]){
 const m={kind,size,job,material},q=turningSpec(m);
 if(bar<q.mm)continue;
 programs++;
 const at=t=>pathAt(q,t/q.duration);
 const longer=turningSpec({...m,cycle:q.duration+120});
 close(longer.duration,q.duration);
 assert.deepEqual(longer.blocks,q.blocks);
 assert.equal(q.duration,(q.swiss||q.twin?q.reset:q.open).end);
 const axes=q.swiss?{X1:'x',Y1:'gangY',Z1:'head',X2:'subY',Y2:'backY',Z2:'chuck'}:q.twin?{X:'toolX',Z:'toolZ',X2:'lowerX',Z2:'lowerZ',W:'chuck'}:{X:'toolX',Z:'toolZ'};
 for(const b of q.blocks){
   const mid=b.start+.5*b.seconds,p=at(mid);
   if(b.rate){
     const angle=t=>q.rear&&(b===q.rear.entry||b===q.rear.chamfer)?at(t).subAngle:spindleAngle(q,t/q.duration);
     close((angle(b.end)-angle(b.start))/(2*Math.PI)*p.ipr*25.4,b.length);
     close(p.ipm,p.ipr*p.rpm);
     assert(p.ipr>0&&p.rpm>0&&p.rpm<=(p.back?q.limits.subRPM:q.limits.rpm));
     assert(!p.rapid)
   }
   if(b.axis){
     assert(p.rapid&&!p.contact&&p.ipm>0&&p.ipm<=p.rapidIPM+1e-8);
     close(p.rapidIPM,q.limits.axes[b.axis]);
     const d=b.seconds*1e-5,a=at(mid-d),c=at(mid+d);
     for(const [axis,key] of Object.entries(axes)){
       const ipm=Math.abs(c[key]-a[key])*60/(2*d*q.scale*25.4);
       assert(ipm<=q.limits.axes[axis]+.01,axis+' exceeded rapid at '+size+' '+ipm);
       if(axis===b.axis)assert(Math.abs(ipm-p.ipm)<.03,axis+' rapid readout '+ipm+' vs '+p.ipm)
     }
   }
 }
 if(!q.swiss){
   assert(q.passes.every(p=>p.lo===0&&p.hi===1));
   continue
 }
 if(job===1&&material===2)assert(q.passes.length===1&&q.passes[0].direct);
 if(job===0&&material===1||job===2&&material===3){
   const count=job===0?3:2;
   assert.equal(q.passes.at(-1).sections,count);
   assert.equal(q.passes.length,2*count);
   for(let j=0;j<count;j++){
     const [rough,finish]=q.passes.slice(2*j,2*j+2);
     assert(!rough.finish&&finish.finish&&rough.section===j&&finish.section===j);
     for(const [u] of rough.form)close((passRadius(q,2*j,u)-passRadius(q,2*j+1,u))/q.scale,.12)
   }
 }
 for(const [i,s] of q.passes.entries()){
   assert(s.rough<=1);
   if(!s.finish)assert(q.passes[i+1].finish&&q.passes[i+1].section===s.section);
   if(s.index.seconds){
     const atIndex=at(s.index.start+s.index.seconds/2);
     assert(atIndex.rapid&&!atIndex.contact);
     close(atIndex.x,q.safe);close(atIndex.head,s.lo*q.length);
     close(atIndex.gangY,(s.from+s.to)/2)
   }
   const tool=at(s.cut.start+s.cut.seconds/2);
   close(tool.gangY,s.finish?0:-q.gangPitch);
   assert.match(tool.tool,s.finish?/35° OD profiling/:/55° OD roughing/);
   if(s.direct&&s.sections===1)assert(!q.rougher);
   if(!s.finish)assert((s.hi-s.lo)*q.lengthMM<=returnLimitMM+1e-8);
   const next=q.passes[i+1];
   if(next)close(next.lo,s.finish?s.hi:s.lo);
   if(s.finish)close(s.clear.seconds,0);
   const before=at(s.start.start+1e-7),after=at(s.clear.end-1e-7);
   close(before.head,s.lo*q.length);
   assert(Math.abs(after.head-(s.finish?s.hi:s.lo)*q.length)<1e-7);
   if(s.hi<1){
     const section=turnSection(q,after);
     assert(section.some(([z,r])=>Math.abs(z+s.hi*q.length)<1e-8&&r===q.radius));
     assert(section.some(([z,r])=>z===-q.length&&r===q.radius))
   }
   for(let k=0;k<=100;k++){
     const t=s.start.start+(s.clear.end-s.start.start)*k/100;
     const a=at(t);
     assert(a.supportMM>=landMM-returnLimitMM-1e-8&&a.supportMM<=landMM);
     if(s.finish)assert(a.head>=s.lo*q.length-1e-8)
   }
   if(!s.finish){
     const restart=at(next.entry.start);
     assert(restart.supportMM<landMM);
     assert(Math.abs(after.supportMM-restart.supportMM)<1e-6)
   }
 }
}
assert.equal(programs,92);
// The R1.5 cable groove tool rolls on both flanks in each rough pass
// and the finish pass. Measure the complete circle against every segment
// of the drawing, independently of the tabulated slide path.
for(const size of ['tc6','tc8','tc10','tcTwin']){
 const q=turningSpec({kind:'turn',size,job:2,material:1}),r=1.5;
 for(const p of q.passes){
   const at=u=>pathAt(q,(p.cut.start+u*p.cut.seconds)/q.duration);
   for(let i=0;i<200;i++){
     const f=(i+.5)/200,a=at(f),b=at(f+1e-7);
     const center=(q.front-a.toolZ)/q.scale,height=a.toolX/q.scale+r;
     const gap=Math.hypot((a.z-a.toolZ)/q.scale,height-a.x/q.scale);
     assert(Math.abs(gap-r)<.002,'Profiling edge tracks the contact');
     const speed=Math.hypot(b.toolZ-a.toolZ,b.toolX-a.toolX)/q.scale*60/(p.cut.seconds*1e-7);
     assert(Math.abs(speed-p.cut.rate)<.01,'Slide follows the programmed feed');
     for(let j=1;j<p.form.length;j++){
       const [s,h]=p.form[j-1],[t,k]=p.form[j];
       const z=s*q.lengthMM-center,x=h*q.mm/2-height,dz=(t-s)*q.lengthMM,dx=(k-h)*q.mm/2;
       const u=Math.max(0,Math.min(1,-(z*dz+x*dx)/(dz*dz+dx*dx)));
       assert(Math.hypot(z+u*dz,x+u*dx)>r-.002,'Round insert gouges a groove wall')
     }
     assert(turnSection(q,a).length<=q.form.length+16,'Roller fits the live stock buffer')
   }
 }
}
const shapes=new Set();
for(const [kind,job,bar,od,length,bore,sequence] of [
 ['swiss',0,12.7,12,25,6,'drill ream od od cutoff'],
 ['swiss',1,6.35,6,24,0,'od od cutoff'],
 ['swiss',2,12.7,12,16,6,'drill bore od od cutoff chamfer'],
 ['turn',0,38.1,37,24,20,'pilot drill bore od cutoff'],
 ['turn',1,38.1,37,10,27,'pilot drill bore od cutoff'],
 ['turn',2,38.1,37,28,10,'drill ream od cutoff']
]){
 const m={kind,job},q=turningSpec(m);
 assert.deepEqual([q.mm,q.diameterMM,q.lengthMM,q.boreMM],[bar,od,length,bore]);
 assert.deepEqual(q,turningSpec({...m,stock:{diameter:2.25}})); // legacy lot
 assert.deepEqual(q.tools,turningTools(m));
 assert.equal(q.ops.map(o=>o.type).join(' '),sequence);
 shapes.add(JSON.stringify(q.form));
 close(q.length,q.scale*length);close(q.bore*2,q.scale*bore);
 for(const [f,k] of q.form){
   close(profile(q,f),k*q.radius);
   assert(k*bar>bore&&k*bar<=od+1e-8)
 }
 const start=pathAt(q,0),end=pathAt(q,1);
 const finished=turnSection(q);
 const chamfer=kind==='swiss'&&job===2;
 const cutoff=turnSection(q,pathAt(q,q.part.start/q.duration));
 if(chamfer){
   close(q.edge/q.scale,.4);
   assert.notDeepEqual(cutoff,finished);
   assert.deepEqual(turnSection(q,end),finished)
 }else assert.deepEqual(cutoff,finished);
 close(finished[0][1],q.bore);
 close(turnSection(q,start)[0][1],0);
 for(const k of ['x','z','head','pickup','shift','chuck','end','catchZ','open','grip','axialY','axialZ'])close(start[k],end[k]);
 close(Math.sin(start.index),Math.sin(end.index));close(Math.cos(start.index),Math.cos(end.index));
 close(Math.cos(spindleAngle(q,1)),1);
 close(spindleAngle(q,0),0);
 if(q.swiss){
   close(start.subY,end.subY);close(start.gangY,end.gangY);close(start.backY,end.backY);
   if(q.axials)assert(q.frontPitch>q.radius+q.bore)
 }
 // Check the lathe feeds in seconds along each actual cutting path.
 for(const b of q.blocks)if(b.rate){
   close(b.length*60/b.seconds,b.rate);
   const cut=pathAt(q,(b.start+b.seconds*.63)/q.duration);
   assert(cut.rpm>0&&cut.ipr>0&&cut.feedRate>0);
   if(b.chapter)assert(cut.contact);
   close(cut.feedRate,b.rate);close(cut.ipr*cut.rpm*25.4,b.rate)
 }
 assert(q.passes.length>=2);
 for(const [j,s] of q.passes.entries()){
   const state=pathAt(q,(s.cut.start+s.cut.seconds*.5)/q.duration);
   close(state.x,passRadius(q,j,state.feed));
   for(const [u] of s.form)assert(passRadius(q,j,u)<passRadius(q,s.previous,u));
   const prior=pathAt(q,(s.retract.start+s.retract.seconds*.5)/q.duration);
   close(prior.swept,s.hi);
   const section=turnSection(q,prior);
   for(const [u,k] of s.form){
     const x=-u*q.length,y=k*q.radius;
     assert(section.some(([a,b],i)=>{
       if(Math.hypot(x-a,y-b)<1e-8)return true;
       if(!i)return false;
       const [c,d]=section[i-1];
       return a<x&&x<c&&Math.abs(b+(d-b)*(x-a)/(c-a)-y)<1e-8
     }))
   }
 }
 const bores=q.strokes.filter(s=>q.ops[s.tool].type==='bore');
 if(bores.length){
   const [rough,finish]=bores;
   close(rough.tool,finish.tool);close(finish.prior,rough.width);
   assert(rough.width>rough.prior&&finish.width>rough.width);
   close(finish.width,q.bore);close((finish.width-rough.width)/q.scale,q.swiss?.07:.2);
   if(q.swiss)close(rough.prior*2/q.scale,5.4)
 }
 const active=new Set(),steps=Math.ceil(q.duration*400);
 const strokes=Array.from({length:q.strokes.length},()=>({through:false,clear:false}));
 let last=start;
 for(let i=1;i<=steps;i++){
   const a=pathAt(q,i/steps);
   const rotation=spindleAngle(q,i/steps)-spindleAngle(q,(i-1)/steps);
   assert(rotation>=0&&rotation<=2*Math.PI*q.limits.rpm/60*q.duration/steps+1e-8);
   if(last.open>0)close(rotation,0);
   assert(a.axes.X>=0&&Number.isFinite(a.axes.Z));
   const max=q.limits.rapidIPM*25.4/60*q.scale*q.duration/steps+1e-8;
   for(const key of ['toolX','toolZ','axialZ','axialY','head','xTip','subY','chuck','backY']){
     assert(Math.abs(a[key]-last[key])<=max,key+' too fast at '+i+' · '+a.stage)
   }
   assert(Math.abs(a.index-last.index)<.025);
   assert.equal(q.tools[a.toolIndex],a.tool);
   if(q.swiss){
     // Follow the face in machine coordinates. A moving tool and a
     // stationary bar could give the same relative drilling depth.
     if(!a.detached)close(a.xTip,q.base+a.head);
     // Y1 indexes the front tools and cutoff blade as a single gang.
     // Only the detached workpiece travels across to the rear post on X2.
     close(a.axialZ,q.drillZ);
     close(a.axialY,a.gangY+q.frontOffset);
     if(!a.detached)close(a.subY,0);
     if(!chamfer||!a.detached)close(a.backY,0);
     if(a.backY>0&&a.backY<-q.rearTool.y){
       assert(!a.contact&&a.detached);
       close(a.chuck,q.dropX);close(a.grip,1)
     }
     if(a.axial){
       const boring=q.ops[a.toolIndex].type==='bore';
       if(!boring)close(a.x,q.safe);
       else if(a.contact)close(a.x,q.safe+a.width-q.bore);
       close(a.chuck,q.subHome);
       close(a.axes.Z,-a.head/q.scale);
       if(a.xTip>=a.axialZ)close(a.axialY,-q.frontPitch*a.toolIndex);
       if(Math.abs(a.axialY-last.axialY)>1e-8){
         assert(!a.contact&&a.xTip<a.axialZ);
         close(Math.min(a.head,last.head),0)
       }
     }else if(a.section){
       if(a.rapidAxis==='Y1')close(a.x,q.safe);
       else close(a.gangY,a.finish?0:-q.gangPitch)
     }else close(a.gangY,q.gangPitch*a.shift)
   }else{
     close(a.head,0);
     close(a.xTip,q.front)
   }
   if(a.axial){
     const stroke=strokes[a.stroke];
     const penetration=a.xTip-a.axialZ;
     assert(penetration<=a.depth+1e-8);
     if(penetration-a.point>=q.length)stroke.through=true;
     if(stroke.through){
       // The cut persists as the bar or tool backs out of the hole.
       const section=turnSection(q,a);
       close(section[0][1],a.width);
       assert(section.some(([x,r])=>x===-q.length&&r===a.width));
       if(penetration<0)stroke.clear=true
     }
   }
   if(chamfer){
     assert(a.backDepth>=last.backDepth&&a.backDepth<=q.edge);
     assert(Math.abs(a.subAngle-last.subAngle)<=q.limits.subRPM*2*Math.PI/60*q.duration/steps+1e-8);
     if(a.detached&&a.subY!==last.subY&&!a.discharge){
       // Clear the station along Z2 before traversing in X2.
       assert(a.xTip-q.length>q.rearTip);
       if(a.subY<q.dropZ)close(a.grip,1);else close(last.grip,1)
     }
     if(a.backDepth>0){
       // A 90° included cone cuts the ID at 45° to the rear face.
       const section=turnSection(q,a);
       const at=(x,r)=>section.some(([s,t])=>Math.hypot(s-x,t-r)<1e-8);
       assert(at(-q.length,q.bore+a.backDepth));
       assert(at(-q.length+a.backDepth,q.bore))
     }
   }
   if(a.contact){
     active.add(a.tool);
     if(!a.back)assert(rotation>0);
     if(a.back){
       assert(chamfer&&a.detached&&!a.axial);
       assert.equal(q.ops[a.toolIndex].type,'chamfer');
       close(a.grip,1);close(a.backY,-q.rearTool.y);
       close(a.subY,q.rearTool.z);
       close(a.xTip-q.length,q.rearTip-q.bore-a.backDepth);
       close(rotation,0);
       assert(Math.abs(a.subAngle-last.subAngle)>0)
     }else if(a.axial){
       const op=q.ops[a.toolIndex];
       close(a.width,(op.size-(op.type==='bore'&&!a.finish?(q.swiss?.14:.4):0))*q.scale/2);
       close(a.xTip-a.axialZ,a.depth);
       assert(a.width>a.prior&&a.width<=q.bore);
       close(a.feed,0);
       const [[,lip]]=turnSection(q,a);
       close(lip,a.point?Math.min(1,a.depth/a.point)*a.width:a.depth>0?a.width:a.prior);
       if(q.swiss){
         assert(a.head>0&&a.head>=last.head)
       }else{
         close(a.index,-(q.axials-a.toolIndex)*Math.PI/3);
         close(a.x,op.type==='bore'?a.width-q.bore:0);close(a.z,a.axialZ)
       }
     }else if(a.feed<1){
       assert.equal(q.ops[a.toolIndex].type,'od');
       close(a.xTip-q.length*a.feed,a.z);
       if(a.entry)assert(a.x>=passRadius(q,a.pass,a.feed)-1e-8);
       else{
         close(a.x,passRadius(q,a.pass,a.feed));
         if(a.finish)close(a.x,profile(q,a.feed));
         else assert(a.x>profile(q,a.feed))
       }
       if(q.swiss)close(a.z,q.base);
       else close(a.xTip,q.front)
     }else{
       assert.equal(q.ops[a.toolIndex].type,'cutoff');
       close(a.z,q.cut);close(a.x,a.neck);assert(a.neck>=q.bore);
       if(q.swiss){close(a.pickup,1);close(a.grip,1);close(a.subY,0)}else close(a.catchZ,1)
     }
   }
   if(Math.abs(a.index-last.index)>1e-6){
     // The turret indexes with its face backed off until the longest
     // tool clears the work. The tool on station follows its own offset.
     const clear=q.front+.05+(Math.max(...q.reach)+5)*q.scale;
     const atPark=p=>Math.hypot(p.x-q.safe,p.z+(q.swiss?0:p.reach)-(q.swiss?q.front+.05:clear));
     close(Math.min(atPark(a),atPark(last)),0)
   }
   if(q.swiss&&a.grip>0)close(a.xTip-a.chuck,q.noseGrip);
   if(q.swiss&&a.fall>0){
     close(a.grip,0);
     if(!a.discharge)assert(a.xTip<a.chuck);
     close(a.receiveZ,q.dropZ)
   }
   last=a
 }
 assert.deepEqual([...active],q.tools);
 assert(strokes.every(s=>s.through&&s.clear),'Each axial tool must cut through and clear the bar')
}
assert.equal(shapes.size,6);
// Measure only the live triangles. The reusable buffer also contains
// vertices from previous passes after a feature has been finished.
for(const kind of ['swiss','turn'])for(let job=0;job<3;job++){
 const m={kind,job,material:1},q=turningSpec(m),scene=turning(m);
 const work=scene.root.getObjectByName('Workpiece'),stock=scene.root.getObjectByName('Feed stock');
 const size=mesh=>{
   const {geometry:g}=mesh,box=new Box3(),p=new Vector3();
   for(let i=0;i<g.drawRange.count;i++){
     p.fromBufferAttribute(g.attributes.position,g.index.getX(i));
     box.expandByPoint(p.multiply(mesh.getWorldScale(new Vector3())))
   }
   return box.getSize(p)
 };
 for(const time of [0,q.part.end+.001,q.swiss?q.send.start+.1:q.cross.start+.1]){
   scene.update(time/q.duration,time,true);
   const cut=size(work),raw=size(stock);
   close(raw.y,q.mm*.001);
   close(cut.x,q.lengthMM*.001);
   close(cut.y,(time?q.diameterMM:q.mm)*.001);
   close(cut.z,cut.y)
 }
}
// Walk past a closed Swiss door at the 1.675 m player eye height. Trace
// the centre and edges of the sightline through the actual panel and
// gasket geometry. Labels and the LCD only need a dummy canvas in Node.
{
 const m={kind:'swiss',job:0,material:1,stock:{diameter:.5}};
 class Frame extends Parts {shadow(){} sign(){}}
 globalThis.document={documentElement:{dataset:{}},createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})};
 const enclosure=body(new Frame(),m);
 delete globalThis.document;
 enclosure.updateMatrixWorld(true);
 const spindle=magazineBed(m).spindle,head=turning(m).root.getObjectByName('Headstock');
 close(head.getWorldPosition(new Vector3()).y,spindle);
 const eye=1.675,panels=[];
 enclosure.traverse(o=>{if(o.isMesh)panels.push(o)});
 const service=new Raycaster(new Vector3(-.7,eye,1.8),new Vector3(0,0,-1));
 assert(service.intersectObjects(panels,false).some(h=>h.object.material.opacity===1),
   'Headstock service door shields the moving spindle');
 for(const x of [-.21,-.16,.25])for(const z of [1.1,1.8,2.56]){
   const origin=new Vector3(x,eye,z);
   for(const target of [new Vector3(x,eye+.15,0),new Vector3(x,eye,0),new Vector3(-.16,spindle,0)]){
     const direction=target.clone().sub(origin);
     const ray=new Raycaster(origin,direction.normalize(),0,origin.distanceTo(target));
     const hits=ray.intersectObjects(panels,false);
     assert(hits.length&&hits.every(h=>h.object.material.isMeshPhysicalMaterial&&h.object.material.opacity<.3),
       'The Swiss work area must be visible through the closed window from Walk')
   }
 }
}
// Measure actual vertices after the model-to-metres transform, including
// the gripping land's release. The spindle axis is world X throughout.
function checkSleeve(mesh,head,shank,length,bore){
 const center=mesh.getWorldPosition(new Vector3()),p=new Vector3();
 let reach=0,outer=0,tail=0,inner=Infinity;
 for(let i=0;i<mesh.geometry.attributes.position.count;i++){
   mesh.getVertexPosition(i,p).applyMatrix4(mesh.matrixWorld).sub(center);
   const depth=Math.abs(p.x),diameter=2*Math.hypot(p.y,p.z);
   reach=Math.max(reach,depth);
   outer=Math.max(outer,diameter);
   if(depth>.05)tail=Math.max(tail,diameter);
   if(depth<.005)inner=Math.min(inner,diameter)
 }
 close(outer,head/1000);close(tail,shank/1000);
 close(reach,length/1000);close(inner,bore/1000)
}
const references={
 sl8:[['TF15',21,15,64],['TD10',20.5,16,59]],
 sl12:[['TF16',21,16,64],['SD125R',21.8,18,60]],
 sl20:[['TF25',35,25,77],['TD25NS',34,28,82]],
 sl32:[['TF37SP',47,36.98,92],['TD32',48,42,82]],
 sl38:[['TF43',53,42.95,92],['STM38',54,48,82]]
};
// Check the assembled scene graph too. A correct relative depth alone
// would also pass if the drill slid into a stationary bar.
let poses=0;
for(const spec of sizes.swiss)for(const [job,material] of [[0,1],[1,1],[1,2],[2,1],[2,3]]){
 if(job!==1&&spec.bar<12.7)continue;
 const m={kind:'swiss',size:spec.id,job,material},q=turningSpec(m),scene=turning(m);
 const find=name=>scene.root.getObjectByName(name);
 const xyz=o=>o.matrixWorld.elements.slice(12,15);
 const unit=.001/q.scale,toX=x=>-.24+(x+.24)*unit;
 const gang=find('Main gang'),front=find('Front tool block'),work=find('Workpiece'),main=find('Headstock');
 const profiler=find('Gang profiling tool'),blade=find('Gang cutoff'),rougher=find('Gang rougher');
 const rear=find('Rear countersink'),slide=find('Y2 tool slide'),sub=find('X2 carriage');
 assert.equal(!!rougher,q.rougher);
 const pockets=[blade,profiler,rougher||find('Gang spare 3'),find('Gang spare 4'),find('Gang spare 5')];
 for(const mount of [front,...pockets])assert.equal(mount.parent,gang);
 for(const [j,o] of pockets.entries()){
   assert.equal(o.userData.pocket,j+1);
   close(o.position.y,(j-1)*q.gangPitch)
 }
 assert.equal(sub.parent,find('Subspindle'));
 close(scene.duration,q.duration);
 const chute=find('Parts chute');
 assert(chute.position.z>q.rearTool.z,'X2 carries the part further toward the operator for ejection');
 const eject=pathAt(q,(q.fall.start+.18)/q.duration);
 close(eject.receiveZ,chute.position.z);close(eject.xTip-q.length/2,chute.position.x);
 assert(eject.xTip-q.length>q.rearTip,'The released part stays clear of the back tools');
 if(q.edge)assert(scene.chapters.some(([label])=>label==='Finish ID'));
 assert.equal(rear.parent,slide);assert.equal(slide.parent,find('Backworking post'));
 const tools=[find('Front drill'),find('Front reamer')||find('Front boring bar')].filter(Boolean);
 assert.equal(tools.length,q.axials);
 scene.root.updateMatrixWorld(true);
 // The entire gang translates rigidly, so compare each holder with
 // adjacent holders and end tools once. Test stock clearance throughout.
 const frontBounds=new Box3().setFromObject(front,true);
 const local=new Vector3(...xyz(gang)).negate();
 const pocketsAtHome=pockets.map(o=>new Box3().setFromObject(o,true));
 for(const [i,b] of pocketsAtHome.entries()){
   assert(!frontBounds.intersectsBox(b),'Axial tooling clears radial pockets');
   for(let j=0;j<i;j++)assert(!pocketsAtHome[j].intersectsBox(b),'Gang tool pitch')
 }
 pocketsAtHome.forEach(b=>b.translate(local));
 // The post touches the casting. All four stations in the upper row are
 // level with the guide at home, with the lower four one Y2 pitch below.
 const bank=q.backStations.map((station,i)=>station===q.rearTool?rear:find('Rear tool '+(i+1)));
 const post=new Box3().setFromObject(slide.parent,true);
 const frame=new Box3().setFromObject(find('Guide bushing casting'),true);
 assert(Math.abs(frame.max.x-post.min.x)<.01);
 const center=xyz(main)[1];
 assert(post.min.z>.2*unit&&post.max.z<.58*unit&&post.max.y<center+.16*unit);
 // Look up from the conveyor, including both old support locations.
 // The common bed must leave over 100 mm free above the chip slats.
 for(const z of [-.11,-.17*unit,.453*unit,.11])for(const x of [toX(.697),.05,.32]){
   const ray=new Raycaster(new Vector3(x,center-.4,z),new Vector3(0,1,0),0,.4);
   const [support]=ray.intersectObject(scene.root,true);
   assert(support&&support.point.y>center-.3&&support.point.y<center-.21,
     'The subspindle mount must clear the chip conveyor')
 }
 // Probe the former way and screw positions above and below the moving
 // bank. At either end of travel the unused opening shows a flat cover
 // recessed behind the surrounding wall.
 function checkPocket(side){
   const face=(y,z)=>{
     const ray=new Raycaster(new Vector3(toX(0),center+y*unit,z*unit),new Vector3(-1,0,0),0,.24*unit);
     const [hit]=ray.intersectObject(scene.root,true);
     assert(hit,'The Y2 pocket must be closed');
     return hit.point.x
   };
   const wall=face(.25,.382),cover=face(side*.1,.382);
   assert(cover<wall&&wall<toX(-.145),'Tool block projects through the casting');
   for(const z of [.277,.487])close(face(side*.1,z),cover)
 }
 checkPocket(1);
 assert.equal(bank.length,8);
 for(const [i,tool] of bank.entries()){
   assert.equal(tool.parent,slide);
   const [,level,z]=xyz(tool);
   close(level,center-(i<4?0:.0125));
   close(z,(.262+i%4*.08)*unit);
   const bounds=new Box3().setFromObject(tool,true);
   assert(bounds.max.x>bounds.min.x&&bounds.max.x<=toX(q.rearTip)+1e-7)
 }
 const tray=new Box3().setFromObject(chute,true);
 const saddle=find('Z2 saddle'),body=find('Subspindle housing'),collet=find('Subspindle collet');
 const [[type,...dims],[guideType,...guideDims]]=references[spec.id];
 const mainJaws=main.getObjectByName(type),pickup=collet.getObjectByName(type),guide=find(guideType);
 const land=[10,3.6,9.5][job];
 checkSleeve(mainJaws,...dims,q.mm);
 checkSleeve(guide,...guideDims,q.mm);
 checkSleeve(pickup,...dims,land+.36);
 const bed=new Box3().setFromObject(find('Turning mechanism').parent.children[0],true);
 assert(bed.min.x>=-spec.w/2+.09&&bed.max.x<=spec.w/2-.09,'Bed fits side panels');
 assert(bed.min.z>=-spec.d/2+.076&&bed.max.z<spec.d/2,'Bed fits rear liner and doors');
 assert(new Box3().setFromObject(main,true).min.x>=-spec.w/2+.09,'Headstock clears feeder side');
 close(xyz(guide)[0]+.001,toX(q.cut-q.kerf/2));
 close(xyz(mainJaws)[0],xyz(main)[0]-.538);
 const bridge=new Box3().setFromObject(saddle,true);
 const housing=new Box3().setFromObject(body,true);
 const carrier=new Box3().setFromObject(find('Swiss gang carrier'),true);
 // The full-size castings share the enclosure's metre scale. Keep
 // the real workpiece and tool coordinates even in a wide shop view.
 const envelope=housing.getSize(new Vector3());
 assert(envelope.x>.4&&envelope.y>.29&&envelope.z>.30);
 assert(bridge.max.z-bridge.min.z>.5&&carrier.max.y-carrier.min.y>.30);
 const atPickup=housing.min.x+unit*(-q.subHome+q.front-q.noseGrip);
 assert(atPickup>Math.max(carrier.max.x,tray.max.x,frontBounds.max.x));
 assert(housing.max.z+q.dropZ*unit<.52,'Housing clears the door at ejection');
 assert(tray.max.x<bridge.min.x+unit*(-q.subHome+q.front-q.noseGrip),'The Z2 slide clears the pan even at pickup');
 for(const tool of tools){
   assert.equal(tool.parent,front);
   // The cutting lip is the leftmost point, facing the main spindle.
   const bounds=new Box3().setFromObject(tool,true);
   close(bounds.min.x,toX(q.drillZ));assert(bounds.max.x>toX(q.drillZ+q.length))
 }
 const tip=rear.geometry.attributes.position;
 let apex=-Infinity;for(let k=0;k<tip.count;k++)apex=Math.max(apex,tip.getX(k));
 for(let i=0;i<=1000;i++){
   const phase=i/1000,a=pathAt(q,phase),result=scene.update(phase,phase*scene.duration,true);
   poses++;
   scene.root.updateMatrixWorld(true);
   const [face,y,z]=xyz(work);
   close(face,toX(a.xTip));close(z,(a.receiveZ+a.fall*.018+.125*a.discharge)*unit);
   close(xyz(main)[0]+.06,a.head*unit);
   const [base,height,cross]=xyz(gang);
   close(base,toX(q.base));close(height,xyz(main)[1]+a.gangY*unit);close(cross,-a.x*unit);
   for(const [j,b] of pocketsAtHome.entries()){
     if(pockets[j].userData.tool===a.toolIndex||base+b.min.x>toX(a.end))continue;
     const dy=Math.max(0,b.min.y+a.gangY*unit,-b.max.y-a.gangY*unit);
     const dz=Math.max(0,b.min.z+cross,-b.max.z-cross);
     assert(Math.hypot(dy,dz)>q.radius*unit,'Stock clears inactive gang pocket '+(j+1))
   }
   for(const [j,tool] of tools.entries()){
     const [tip,level,offset]=xyz(tool);
     close(tip,toX(q.drillZ));close(level-height,(q.frontOffset+j*q.frontPitch)*unit);close(offset-cross,q.safe*unit);
     if(face>=tip&&(!a.axial||j!==a.toolIndex))assert(Math.hypot(level-y,offset-z)>(q.radius+q.bore)*unit)
   }
   close(xyz(sub)[0],toX(a.chuck));close(xyz(sub)[2],a.subY*unit);
   close(xyz(collet)[0],xyz(sub)[0]);close(xyz(collet)[2],xyz(sub)[2]);
   close(xyz(body)[0],xyz(sub)[0]);close(xyz(body)[2],xyz(sub)[2]);
   close(xyz(saddle)[0],xyz(sub)[0]);close(xyz(saddle)[2],0);
   close(result.axes.X1,2*a.x/q.scale);close(result.axes.Y1,a.gangY/q.scale);close(result.axes.Z1,-a.head/q.scale);
   close(result.axes.X2,-a.subY/q.scale);close(result.axes.Z2,(a.chuck-q.subHome)/q.scale);
   close(result.axes.Y2,a.backY/q.scale);
   close(xyz(slide)[1]-center,a.backY*unit);
   close(xyz(rear)[1]-center,(q.rearTool.y+a.backY)*unit);
   close(xyz(rear)[2],q.rearTool.z*unit);
   close(result.feedRate,a.feedRate);close(result.rpm,a.rpm);
   close(scene.partition.tube.position.x,a.head*unit);
   if(a.axial&&(a.contact||face>=toX(q.drillZ))){
     const tool=xyz(tools[a.toolIndex]);
     close(tool[0],toX(q.drillZ));close(tool[1],y);
     if(q.ops[a.toolIndex].type==='bore'){
       const lip=new Vector3(0,q.bore,0).applyMatrix4(tools[a.toolIndex].matrixWorld);
       close(lip.x,toX(q.drillZ));close(lip.y,y);
       if(a.contact)close(lip.z,z-a.width*unit);
       else assert(lip.z>=z-a.width*unit-1e-7)
     }else close(tool[2],z);
     if(a.contact)close(face-tool[0],a.depth*unit);
     close(result.axes.X2,0);close(result.axes.Z2,0)
   }
   if(a.contact&&!a.axial&&!a.back){
     const holder=a.feed<1?a.finish?profiler:rougher:blade;
     assert.equal(holder.userData.tool,a.toolIndex);
     const tool=xyz(holder);
     close(tool[0],toX(a.z));close(tool[1],y);close(tool[2],-a.x*unit)
   }
   if(a.back){
     const tool=xyz(rear);
     close(result.axes.Y2,12.5);
     close(tool[1],y);close(tool[2],z);
     assert(Math.abs(tool[0]-face+(apex+q.length-q.bore-a.backDepth)*unit)<1e-7);
     close(work.rotation.x,a.subAngle)
   }
 }
 // Sample the two short, simultaneous Y1/Z2 moves separately. A coarse
 // sweep of a long job can skip the closest approach of the axial bank.
 const nose=find('Pickup spindle nose'),vertices=nose.geometry.attributes.position;
 const radiusAt=depth=>{
   let radius=0;
   // Revolved segments have two vertices per angular sample. Include
   // the wider endpoint of any segment overlapping the axial tool bank.
   for(let i=0;i<vertices.count;i+=2){
     if(Math.min(vertices.getX(i),vertices.getX(i+1))*unit>depth)continue;
     for(const j of [i,i+1])radius=Math.max(radius,Math.hypot(vertices.getY(j),vertices.getZ(j))*unit)
   }
   return radius
 };
 for(const block of [q.collect,q.returnZ])for(let i=0;i<=32;i++){
   const t=block.start+block.seconds*i/32;
   scene.update(t/q.duration,t,true);scene.root.updateMatrixWorld(true);
   const bank=frontBounds.clone().translate(local).translate(new Vector3(...xyz(gang)));
   const [x,y]=xyz(pickup);
   if(bank.max.x>x){
     const radius=Math.max(dims[0]*.0005,radiusAt(bank.max.x-x));
     assert(bank.min.y>y+radius,'Pickup nose clears the axial bank')
   }
 }
 scene.update(q.part.start/q.duration,q.part.start,true);scene.root.updateMatrixWorld(true);
 checkSleeve(pickup,...dims,land);
 close(xyz(pickup)[0]+q.noseGrip*unit,xyz(work)[0]);
 close(xyz(mainJaws)[0],xyz(main)[0]-.538);
 if(q.rear){
   const t=q.rear.chamfer.start;
   scene.update(t/q.duration,t,true);scene.root.updateMatrixWorld(true);
   checkPocket(-1)
 }
}
// A cold start turns the spindle against a different clock. Neither
// pausing nor jumping between ramp stages may consume the saved profile.
for(const kind of ['swiss','turn']){
 const m={kind,job:1,material:1},q=turningSpec(m),scene=turning(m);
 const work=scene.root.getObjectByName('Workpiece');
 const cut=q.blocks.find(b=>b.rate&&pathAt(q,(b.start+b.seconds/2)/q.duration).contact);
 const time=cut.start+cut.seconds/2,phase=time/q.duration;
 const live=scene.update(phase,time,true),vertices=work.geometry.attributes.position.array.slice();
 const angle=work.rotation.x,position=work.position.clone();
 assert(live.contact);
 for(const [t,rpm] of [[0,0],[2,200],[250,500],[450,1000],[870,1500],[899,300],[900,0]]){
   const a=scene.update(phase,time,false,t);
   assert.equal(a.stage,'Spindle warm-up');
   assert(!a.contact&&!a.rapid&&!a.ipr&&!a.ipm&&!a.mrr&&!a.docMM);
   close(a.rpm,rpm);close(a.axes[q.swiss?'X1':'X'],2*q.safe/q.scale);
   assert.deepEqual(work.geometry.attributes.position.array,vertices);
   assert.deepEqual(work.position,position);
   if(t===900)close(Math.cos(work.rotation.x-angle),1);
   if(t===450){
     const at=work.rotation.x;
     scene.update(phase,time,false,t+.01);
     close((work.rotation.x-at)*60/(.01*2*Math.PI),rpm)
   }
 }
 assert.deepEqual(scene.update(phase,time,true),live);
 close(work.rotation.x,angle)
}
console.log('PASS · 92 turning programs, feeds per revolution, rapid limits, guide support, '+poses+' Swiss poses, all five collet and guide sets, pickup clearance, enclosure fit, chip conveyor clearance, gang indexing, X2, recessed Y2 and warm restart')
