import assert from 'node:assert/strict';
import {Box3,Raycaster,Vector3} from 'three';
import {Parts,body} from '../src/models.js';
import {magazineBed} from '../src/cabinetry.js';
import {turning} from '../src/turning.js';
import {turningSpec,turningTools,turnSection,profile,pathAt,spindleAngle} from '../src/turning-path.mjs';
const close=(x,y)=>assert(Math.abs(x-y)<1e-8,x+' vs '+y);
const shapes=new Set();
for(const [kind,job,bar,od,length,bore,sequence] of [
 ['swiss',0,12.7,12,25,6,'drill ream od cutoff'],
 ['swiss',1,6.35,6,24,0,'od cutoff'],
 ['swiss',2,12.7,12,16,6,'drill ream od cutoff chamfer'],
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
 const cutoff=turnSection(q,pathAt(q,.85/q.period));
 if(chamfer){
   close(q.edge/q.scale,.4);
   assert.notDeepEqual(cutoff,finished);
   assert.deepEqual(turnSection(q,end),finished)
 }else assert.deepEqual(cutoff,finished);
 close(finished[0][1],q.bore);
 close(turnSection(q,start)[0][1],0);
 for(const k of ['x','z','head','pickup','shift','index','chuck','end','catchZ','open','grip','axialY','axialZ'])close(start[k],end[k]);
 close(Math.cos(spindleAngle(q,1)),1);
 close(spindleAngle(q,0),0);
 if(q.swiss){
   close(start.subY,end.subY);close(start.gangY,end.gangY);
   if(q.axials)assert(q.frontPitch>q.radius+q.bore)
 }
 const active=new Set(),steps=4000*q.period;
 const strokes=Array.from({length:q.axials},()=>({through:false,clear:false}));
 let last=start;
 for(let i=1;i<=steps;i++){
   const a=pathAt(q,i/steps);
   const rotation=spindleAngle(q,i/steps)-spindleAngle(q,(i-1)/steps);
   assert(rotation>=0&&rotation<.05);
   if(a.open>0)close(rotation,0);
   assert(a.axes.X>=0&&Number.isFinite(a.axes.Z));
   assert(Math.abs(a.x-last.x)<.010);
   assert(Math.abs(a.z-last.z)<.005);
   assert(Math.abs(a.axialZ-last.axialZ)<.004);
   assert(Math.abs(a.axialY-last.axialY)<.005);
   assert(Math.abs(a.head-last.head)<.004);
   assert(Math.abs(a.xTip-last.xTip)<.004);
   assert(Math.abs(a.index-last.index)<.022);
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
     if(a.axial){
       close(a.x,q.safe);close(a.chuck,q.subHome);
       close(a.axes.Z,-a.head/q.scale);
       if(a.xTip>=a.axialZ)close(a.axialY,-q.frontPitch*a.toolIndex);
       if(Math.abs(a.axialY-last.axialY)>1e-8){
         assert(!a.contact&&a.xTip<a.axialZ);
         close(a.head,0)
       }
     }else close(a.gangY,q.gangPitch*a.shift)
   }else{
     close(a.head,0);
     close(a.xTip,q.front)
   }
   if(a.axial){
     const stroke=strokes[a.toolIndex];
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
     assert(Math.abs(a.subAngle-last.subAngle)<.075);
     if(a.detached&&a.subY!==last.subY){
       // Clear the station along Z2 before traversing in X2.
       assert(a.xTip-q.length>q.rearTip);
       close(a.grip,1)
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
       close(a.grip,1);close(a.backLift,1);
       close(a.subY,-q.oppositeOffset);
       close(a.xTip-q.length,q.rearTip-q.bore-a.backDepth);
       close(rotation,0);
       assert(Math.abs(a.subAngle-last.subAngle)>0)
     }else if(a.axial){
       const op=q.ops[a.toolIndex];
       close(a.width,op.size*q.scale/2);
       close(a.xTip-a.axialZ,a.depth);
       assert(a.width>a.prior&&a.width<=q.bore);
       close(a.feed,0);
       const [[,lip]]=turnSection(q,a);
       close(lip,a.point?Math.min(1,a.depth/a.point)*a.width:a.depth>0?a.width:a.prior);
       if(q.swiss){
         assert(a.head>0&&a.head>=last.head)
       }else{
         close(a.index,-(q.axials-a.toolIndex)*Math.PI/3);
         close(a.x,0);close(a.z,a.axialZ)
       }
     }else if(a.feed<1){
       assert.equal(q.ops[a.toolIndex].type,'od');
       close(a.xTip-q.length*a.feed,a.z);
       close(a.x,profile(q,a.feed));
       if(q.swiss)close(a.z,q.base);
       else close(a.xTip,q.front)
     }else{
       assert.equal(q.ops[a.toolIndex].type,'cutoff');
       close(a.z,q.cut);close(a.x,a.neck);assert(a.neck>=q.bore);
       if(q.swiss){close(a.pickup,1);close(a.grip,1);close(a.subY,0)}else close(a.catchZ,1)
     }
   }
   if(Math.abs(a.index-last.index)>1e-6){
     // At most a fractional sample into radial approach after indexing.
     assert(Math.abs(a.x-q.safe)<.001);close(a.z,q.front+.05)
   }
   if(q.swiss&&a.grip>0)close(a.xTip-a.chuck,q.noseGrip);
   if(q.swiss&&a.fall>0){
     close(a.grip,0);
     assert(a.xTip<a.chuck)
   }
   last=a
 }
 assert.deepEqual([...active],q.tools);
 assert(strokes.every(s=>s.through&&s.clear),'Each axial tool must cut through and clear the bar')
}
assert.equal(shapes.size,6);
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
 for(const x of [-.55,-.16,.25])for(const z of [1.1,1.8,2.56]){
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
// Check the assembled scene graph too. A correct relative depth alone
// would also pass if the drill slid into a stationary bar.
for(const job of [0,1,2]){
 const m={kind:'swiss',job,material:1},q=turningSpec(m),scene=turning(m);
 const find=name=>scene.root.getObjectByName(name);
 const xyz=o=>o.matrixWorld.elements.slice(12,15);
 const gang=find('Main gang'),front=find('Front tool block'),work=find('Workpiece'),main=find('Headstock');
 const profiler=find('Gang profiling tool'),blade=find('Gang cutoff');
 const rear=find('Rear countersink'),slide=find('Y2 tool slide'),sub=find('X2 carriage');
 for(const mount of [front,profiler,blade])assert.equal(mount.parent,gang);
 assert.equal(sub.parent,find('Subspindle'));
 assert.equal(rear.parent,slide);assert.equal(slide.parent,find('Backworking post'));
 const tools=[find('Front drill'),find('Front reamer')].filter(Boolean);
 assert.equal(tools.length,q.axials);
 scene.root.updateMatrixWorld(true);
 for(const tool of tools){
   assert.equal(tool.parent,front);
   // The cutting lip is the leftmost point, facing the main spindle.
   const bounds=new Box3().setFromObject(tool,true);
   close(bounds.min.x,q.drillZ);assert(bounds.max.x>q.drillZ+q.length)
 }
 const tip=rear.geometry.attributes.position;
 let apex=-Infinity;for(let k=0;k<tip.count;k++)apex=Math.max(apex,tip.getX(k));
 for(let i=0;i<=1000;i++){
   const phase=i/1000,a=pathAt(q,phase),result=scene.update(phase,phase*scene.duration,true);
   scene.root.updateMatrixWorld(true);
   const [face,y,z]=xyz(work);
   close(face,a.xTip);close(z,a.detached?a.subY+a.fall*.033+.24*Math.max(0,(a.fall-.63)/.37)**2:0);
   close(xyz(main)[0]+.06,a.head);
   const [base,height,cross]=xyz(gang);
   close(base,q.base);close(height,xyz(main)[1]+a.gangY);close(cross,-a.x);
   for(const [j,tool] of tools.entries()){
     const [tip,level,offset]=xyz(tool);
     close(tip,q.drillZ);close(level-height,q.frontOffset+j*q.frontPitch);close(offset-cross,q.safe);
     if(face>=tip&&(!a.axial||j!==a.toolIndex))assert(Math.hypot(level-y,offset-z)>q.radius+q.bore)
   }
   close(xyz(sub)[0],a.chuck);close(xyz(sub)[2],a.subY);
   close(result.axes.X1,2*a.x/q.scale);close(result.axes.Y1,a.gangY/q.scale);close(result.axes.Z1,-a.head/q.scale);
   close(result.axes.X2,-a.subY/q.scale);close(result.axes.Z2,(a.chuck-q.subHome)/q.scale);
   if(a.axial&&(a.contact||face>=q.drillZ)){
     const tool=xyz(tools[a.toolIndex]);
     close(tool[0],q.drillZ);close(tool[1],y);close(tool[2],z);
     if(a.contact)close(face-tool[0],a.depth);
     close(result.axes.X2,0);close(result.axes.Z2,0)
   }
   if(a.contact&&!a.axial&&!a.back){
     const tool=xyz(a.feed<1?profiler:blade);
     close(tool[0],a.z);close(tool[1],y);close(tool[2],-a.x)
   }
   if(a.back){
     const tool=xyz(rear);
     close(tool[1],y);close(tool[2],z);
     assert(Math.abs(tool[0]+apex-(face-q.length)-q.bore-a.backDepth)<1e-7);
     close(work.rotation.x,a.subAngle)
   }
 }
}
console.log('PASS · 6 turning paths and 3,003 Swiss model poses, gang indexing, bar feed, transfer and rear chamfer')
