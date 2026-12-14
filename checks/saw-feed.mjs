import assert from 'node:assert/strict';
import {initial,insert,unit,readPlan} from '../src/shop.mjs';
import {emptyFloor,sawLoadingFloor} from '../src/shops.mjs';
import {advance} from '../src/ops.mjs';
import {orderMaterial,dispatch,limit} from '../src/materials.mjs';
import {sawLayout,flatDrop,barLength,stockPath,transferDrop} from '../src/drive.mjs';
import {sawCycle,setupSeconds,feedState} from '../src/saw.mjs';
import {flatSeat,flatBundle} from '../src/flat-stock.js';
import {infeedPose} from '../src/saw-infeed.js';
import {sawPlacement} from '../src/saw-rack.js';
import {Matrix4} from 'three';

const close=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' != '+b);
const reload=p=>readPlan(JSON.parse(JSON.stringify(p)));
const p=sawLoadingFloor(),m=p.bays[0],l=p.shop.line;
const s=sawLayout(p),rack=flatDrop(p,m),trip=stockPath(p,l.haul);
advance(p,trip.drop);
assert.equal(m.stock.square,3);
advance(p,trip.duration-trip.drop);
assert(!l.haul&&!l.sawId);
assert.equal(m.stock.square,3);
l.attendant=false;advance(p,1);assert.equal(m.stock.square,3);
l.attendant=true;dispatch(p);
const first=sawCycle(l,m);
assert.equal(first,34+setupSeconds);
for(let length=0;length<3;length++){
 dispatch(p);
 const [dx,dy]=flatSeat(m,2-length,3),bar=infeedPose(p,m);
 close(bar.x,rack.x-dx);close(bar.y,rack.y+dy);close(bar.z,s.rackZ);
 close(bar.length,barLength);assert.equal(bar.clamp,0);
 assert.equal(m.stock.square,2-length);
 for(const seconds of [1,3,6,8.5,11,14,setupSeconds+2,setupSeconds+5,setupSeconds+10]){
   advance(p,(seconds-l.cutTime)/60);
   const v=infeedPose(p,m),q=reload(p);
   assert.deepEqual(infeedPose(q,q.bays[0]),v);
   if(seconds<8.8)close(v.front,s.rackZ+barLength/2);
   if(seconds>=8.5){close(v.x,s.x);close(v.y,.84)}
   if(seconds<=setupSeconds+2){close(v.clamp,0);close(v.approach,0)}
   if(seconds===14)close(v.front,s.z-.0016);
   if(seconds>=setupSeconds+5)close(v.front,s.z+.1816);
   if(seconds===setupSeconds+10)assert(v.clamp===1&&v.plunge>0);
   assert.equal(l.cutCount,length*19)
 }
 for(let i=0;i<19;i++){
   const cycle=sawCycle(l,m);
   close(cycle,i?34:first);
   advance(p,(cycle-9.001-l.cutTime)/60);
   const before=infeedPose(p,m);
   advance(p,.002/60);
   const after=infeedPose(p,m),blank=sawPlacement(p,m,0,s.x,s.z);
   close(before.rear,after.rear);
   close(before.length-after.length,.18+.0032);
   close(after.front+.0032,blank.z-.09);
   close(before.front,blank.z+.09);
   close(after.clamp,1);assert.equal(l.cutCount,length*19+i);
   advance(p,(cycle-l.cutTime)/60);
   if(i!==18){
     const next=infeedPose(p,m);
     close(next.front,after.front);close(next.rear,after.rear)
   }
 }
}
assert(!l.sawId&&l.cutCount===57&&m.stock.remnant===0&&m.stock.square===0);
const stock=flatBundle(),mesh=stock.getObjectByName('Flat stock'),matrix=new Matrix4();
for(let material=0;material<4;material++){
 const v={...m,material};
 assert(limit(p,v,true)<=20);
 for(let count=1;count<=20;count++){
   stock.update(v,count);
   assert.equal(mesh.count,count);
   for(let i=0;i<count;i++){
     mesh.getMatrixAt(i,matrix);
     const [x,y]=flatSeat(v,i,count);
     close(matrix.elements[12],x);close(matrix.elements[13],y);
     close(matrix.elements[0],.124);close(matrix.elements[5],.04);close(matrix.elements[10],barLength)
   }
 }
 for(let t=0;t<120;t+=.08){
   const v=feedState({cutTime:t,cutSec:91,sawLoad:true},m);
   if(v.feed>0&&v.feed<1)close(v.clamp,0);
   if(v.approach>0)close(v.clamp,1)
 }
}
// A third lot must wait for a real pickup, including a save during
// transit. Its full length is neither cut nor delivered a second time.
{
 const q=emptyFloor(initial());q.shop.line.saw=true;
 for(let i=0;i<3;i++)insert(q,unit('mill',q.next));
 const n=q.bays[2],line=q.shop.line;n.target=19;
 orderMaterial(q,n,1,'saw');advance(q,2);dispatch(q);
 advance(q,stockPath(q,line.haul).duration);dispatch(q);
 assert.equal(line.haul.source,'feed');
 const path=stockPath(q,line.haul);
 advance(q,path.pick+.01);
 assert(line.haul.picked&&!line.sawId);
 for(const v of [q,reload(q)]){
   const h=v.shop.line.haul;
   advance(v,path.drop-h.time);
   assert.equal(v.shop.line.sawReady,n.id);
   assert(!v.shop.line.sawId);
   const saved=reload(v);advance(saved,path.duration-path.drop);dispatch(saved);
   const pose=infeedPose(saved,saved.bays[2]);
   close(pose.y,transferDrop(saved).y+.1);
   advance(saved,20);
   assert.equal(saved.shop.line.cutCount,19);assert.equal(saved.bays[2].stock.square,0)
 }
}
console.log('PASS · three full rack loads, 57 vise cycles, 3.2 mm kerf, exact cut handoff, finite bundles and third-lot transfers')
