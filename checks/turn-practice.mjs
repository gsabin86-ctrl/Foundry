import assert from 'node:assert/strict';
import {Box3,Vector3} from 'three';
import {sizes} from '../src/sizes.mjs';
import {turnPractice} from '../src/turn-practice.mjs';
import {turningSpec,pathAt,spindleAngle} from '../src/turning-path.mjs';
import {turning} from '../src/turning.js';

const near=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' vs '+b);
let programs=0,slides=0;
for(const kind of ['turn','swiss'])for(const {id:size} of sizes[kind]){
 for(let job=0;job<3;job++)for(let material=0;material<4;material++){
   const m=Object.freeze({kind,size,job,material});
   const c=turnPractice(m),q=turningSpec(m),{axes,home,origin,limits}=c;
   assert.deepEqual(new Set(c.homeOrder),new Set(axes));
   assert.equal(c.maxRPM,q.limits.rpm);
   for(const a of axes)for(const p of [origin,home])assert(p[a]>=limits[a][0]&&p[a]<=limits[a][1]);
   near(c.program.duration,q.duration);
   c.program.blocks.forEach((b,i)=>{
     const t=(b.start+b.end)/2,phase=t/q.duration;
     const p=c.auto(t,i),ref=pathAt(q,phase);
     assert.equal(b.stage,ref.stage);
     assert.equal(b.motion,ref.rapid);
     assert.equal(p.contact,ref.contact);
     near(p.spin,(q.swiss||q.twin)&&ref.detached?ref.subAngle:spindleAngle(q,phase));
     near(p.rpm,ref.rpm);near(p.ipm,ref.ipm);
     assert.equal(p.tool,ref.tool);
     for(const a of axes)assert(Number.isFinite(p.axes[a]));
     for(const k of ['head','gangY','toolZ','toolX','swept','depth','chuck','lowerZ','lowerX','backY'])near(p[k],ref[k])
   });
   programs++;
   if(material!==1)continue;
   // Measure the resulting solved mechanisms in world space. An indexed
   // readout alone would miss a stationary slide, wrong sign or doubled X.
   const scene=turning(m),node=name=>scene.root.getObjectByName(name);
   const apply=pos=>{
     const p=c.manual(pos,1000,.6);
     assert(!p.contact&&!p.detached);
     const result=scene.update(0,1,true,null,p);
     assert.deepEqual(result.axes,pos);
     scene.root.updateMatrixWorld(true);
     near(node('Main collet').rotation.x,.6);
     near(node('Workpiece').rotation.x,.6)
   };
   const drive=q.swiss?{X1:'Main gang',Y1:'Main gang',Z1:'Headstock',X2:'X2 carriage',
     Y2:'Y2 tool slide',Z2:'Subspindle'}:{X:'Turret',Z:'Z saddle',X2:'Lower turret',Z2:'Lower Z saddle',W:'W headstock'};
   const point=name=>node(name).getWorldPosition(new Vector3());
   for(const axis of axes){
     apply(origin);
     const start=point(drive[axis]),bar=point('Workpiece');
     const [min,max]=limits[axis],end=origin[axis]-min>max-origin[axis]?min:max;
     const d=(end-origin[axis])/1000;
     apply({...origin,[axis]:end});
     const delta=point(drive[axis]).sub(start);
     near(delta.length(),Math.abs(d)/(c.diameterAxes.includes(axis)?2:1));
     if(q.swiss){
       if(axis==='Z1')near(delta.x,-d);
       if(axis==='Y1'||axis==='Y2')near(delta.y,d);
       if(axis==='X1'||axis==='X2')near(delta.z,axis==='X1'?-d/2:-d)
     }
     if(['Z','Z2','W'].includes(axis))near(delta.x,d);
     near(point('Workpiece').sub(bar).x,axis==='Z1'?-d:0);
     slides++
   }
   // Verify clearances at the closest allowed approach of independent axes.
   const bounds=name=>new Box3().setFromObject(node(name),true);
   const pose=Object.fromEntries(axes.map(a=>[a,limits[a][0]]));
   apply(pose);
   if(q.swiss){
     assert(bounds('Main gang').max.x<bounds('X2 carriage').min.x);
     assert(bounds('Front tool block').min.y>bounds('Workpiece').max.y)
   }else{
     assert(bounds('Turret tooling').min.x>bounds('Workpiece').max.x);
     if(q.twin){
       apply({...pose,Z:limits.Z[1],Z2:limits.Z2[1]});
       assert(bounds('Lower tooling').max.x<bounds('Pickup chuck').min.x)
     }
   }
   // Leaving practice must restore the ordinary program's pose.
   const restored=scene.update(0,0,false);
   for(const axis of axes)near(restored.axes[axis],origin[axis])
 }
}
console.log('PASS · '+programs+' turning programs, '+slides+' physical slide moves, dry positioning and pickup clearances')
