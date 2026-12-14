import assert from 'node:assert/strict';
import {turningSpec,turningTools,turnSection,profile,pathAt,spindleAngle} from '../src/turning-path.mjs';
const close=(x,y)=>assert(Math.abs(x-y)<1e-8,x+' vs '+y);
const shapes=new Set();
for(const [kind,job,bar,od,length,bore,sequence] of [
 ['swiss',0,12.7,12,25,6,'drill ream od cutoff'],
 ['swiss',1,6.35,6,24,0,'od cutoff'],
 ['swiss',2,12.7,12,16,6,'drill ream od cutoff'],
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
 assert.deepEqual(turnSection(q,pathAt(q,.85)),finished);
 close(finished[0][1],q.bore);
 close(turnSection(q,start)[0][1],0);
 for(const k of ['x','z','head','pickup','shift','index','chuck','end','catchZ','open','grip','axialY','axialZ'])close(start[k],end[k]);
 close(Math.cos(spindleAngle(q,1)),1);
 close(spindleAngle(q,0),0);
 const active=new Set(),steps=4000;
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
   assert(Math.abs(a.index-last.index)<.022);
   assert.equal(q.tools[a.toolIndex],a.tool);
   if(a.contact){
     assert(rotation>0);
     active.add(a.tool);
     if(a.axial){
       const op=q.ops[a.toolIndex];
       close(a.width,op.size*q.scale/2);
       close(a.axialZ,(q.swiss?q.base:q.front)-a.depth);
       assert(a.width>a.prior&&a.width<=q.bore);
       close(a.feed,0);
       const [[,lip]]=turnSection(q,a);
       close(lip,a.point?Math.min(1,a.depth/a.point)*a.width:a.depth>0?a.width:a.prior);
       if(q.swiss)close(a.axialY,.107*a.toolIndex);
       else{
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
       if(q.swiss){close(a.pickup,1);close(a.grip,1)}else close(a.catchZ,1)
     }
   }
   if(Math.abs(a.index-last.index)>1e-6){
     // At most a fractional sample into radial approach after indexing.
     assert(Math.abs(a.x-q.safe)<.001);close(a.z,q.front+.05)
   }
   if(!q.swiss)close(a.head,0);
   if(q.swiss&&a.grip>0)close(a.xTip-a.chuck,q.noseGrip);
   if(q.swiss&&a.fall>0){
     close(a.grip,0);
     assert(a.xTip<a.chuck)
   }
   last=a
 }
 assert.deepEqual([...active],q.tools)
}
assert.equal(shapes.size,6);
console.log('PASS · six turned profiles, drill/ream/bore engagement, OD and parting, transfer and indexing clearance')
