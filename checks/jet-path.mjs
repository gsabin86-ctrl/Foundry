import assert from 'node:assert/strict';
import * as T from 'three';
import {jetProgram,jetAt,jetLimits} from '../src/jet-path.mjs';
import {jetPart} from '../src/jet-part.js';
import {drawing,cycleTimes,stockFits} from '../src/workpieces.mjs';
import {handlingSeconds} from '../src/transfer.mjs';
import {printView} from '../src/drawing.js';
import {inspectionProgram,features} from '../src/probing.mjs';
import {envelope} from '../src/shipping.mjs';
import {packingPiece} from '../src/packing-tray.js';
import {cartonLayout,cartonDefaults} from '../src/carton-fit.mjs';

const close=(a,b,e=1e-7)=>assert(Math.abs(a-b)<=e,a+' differs from '+b);
const size=o=>new T.Box3().setFromObject(o).getSize(new T.Vector3()).toArray();
function volume(m){
 const a=m.children[0].geometry.attributes.position;
 let v=0;
 for(let i=0;i<a.count;i+=3){
   const point=j=>new T.Vector3().fromBufferAttribute(a,i+j);
   v+=point(0).dot(point(1).cross(point(2)))/6
 }
 return v*1e9
}

for(let job=0;job<3;job++)for(let material=0;material<4;material++){
 const m={kind:'jet',job,material};
 const q=jetProgram(m),d=drawing(m),g=d.geometry,clock=cycleTimes(m);
 assert.equal(q.features,g);
 assert.equal(q.rapidIPM,180);
 assert.deepEqual(Object.values(jetLimits).map(([a,b])=>b-a),[2540,1390,203]);
 assert.equal(d.yieldCount,1);
 assert(!stockFits({...m,stock:{method:'saw'}}));
 assert(stockFits({...m,stock:{method:'buy',drawing:d.code}}));
 assert(0<d.net&&d.net<d.blank&&d.weight<d.blankLb);
 close((d.blankLb-d.weight)*.45359237,d.chipKg,.001);
 close(clock.program,q.duration);close(clock.cutting,q.cutting);close(d.cycle,q.duration+handlingSeconds);
 const print=printView(m);
 assert(print.includes('WATERJET')&&!/undefined|NaN/.test(print));
 let t=0,cut=0,count=0,last;
 for(const [i,b] of q.moves.entries()){
   assert.equal(t,b.start);assert(b.seconds>0);
   if(last)assert.deepEqual(last,b.from);
   const pose=jetAt(m,(b.start+b.end)/2/q.duration);
   assert.equal(pose.index,i);close(pose.progress,.5);
   for(const [a,[min,max]] of Object.entries(jetLimits)){
     assert(b.to[a]>=min&&b.to[a]<=max);close(pose.axes[a],(b.to[a]+b.from[a])/2)
   }
   const distance=Math.hypot(b.x-b.x0,b.y-b.y0,b.z-b.z0);
   close(distance*60/b.seconds,pose.ipm*25.4);
   assert(pose.ipm<=q.rapidIPM+1e-8);assert.equal(pose.jet,b.jet);
   if(b.jet){
     close(b.z,1.5);assert(!pose.rapid);
     if(b.kind==='pierce'){assert.equal(b.contour,count++);assert.equal(distance,0)}
     else assert(b.rate>0&&b.contour===count-1);
     assert(Math.abs(b.x)<g.width/2&&Math.abs(b.y)<g.height/2);
     cut+=b.seconds
   }else if(b.x!==b.x0||b.y!==b.y0)assert(b.z>=14);
   t=b.end;last=b.to
 }
 assert.equal(count,g.holes.length+1);
 assert.equal(q.moves.filter(b=>b.jet).at(-1).contour,g.contours.length-1);
 assert.deepEqual(last,q.moves[0].from);close(cut,q.cutting);close(t,q.duration);
 assert.equal(jetAt(m,1).ipm,0);
 assert.deepEqual(envelope(m),g.finished);
 const blank=jetPart(m,true),part=jetPart(m);
 close(volume(part),d.net,.1);
 for(const [i,v] of [g.width,g.thickness,g.height].entries())close(size(blank)[i],v/1000);
 const shape=features(m);close(shape.x,g.finished[0]/2000);close(shape.z,g.finished[1]/2000);
 const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
 for(const [x,z] of shape.datums){
   ray.ray.origin.set(x,.1,z);assert(ray.intersectObject(part,true).length)
 }
 for(const h of g.holes){
   ray.ray.origin.set(h.x/1000,.1,-h.y/1000);assert.equal(ray.intersectObject(part,true).length,0)
 }
 assert.equal(inspectionProgram(m,'cmm').total,7);
 const carton=cartonLayout(cartonDefaults(),g.finished,3);
 const packed=packingPiece(m,g.finished,carton);
 size(packed).forEach((v,i)=>close(v,carton.pieceSize[i]))
}
console.log('PASS · 3 waterjet drawings, 12 stock and alloy combinations, kerf paths, timed pierces, travel, QC and packing')
