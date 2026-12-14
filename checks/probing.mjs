import assert from 'node:assert/strict';
import {features,inspectionProgram,top,land,ruby} from '../src/probing.mjs';
import {trace,cutterRadius} from '../src/mill-path.mjs';
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,[a,b].join(' != '));
// Distances to a rectangle or to an annular boss in any radial section.
// For a mill this includes the channel volume, a conservative collision bound.
function clearance({x,y,z},spec){
 const r=Math.hypot(x,z);
 const d=spec.round?Math.max(0,spec.bore-r,r-spec.x):
   Math.hypot(Math.max(0,Math.abs(x)-spec.x),Math.max(0,Math.abs(z)-spec.z));
 return Math.hypot(d,Math.max(0,y-top))
}
let paths=0,hits=0;
for(const kind of ['swiss','turn','mill','five'])for(let job=0;job<3;job++){
 const m={kind,job},spec=features(m);
 for(const mode of ['optical','cmm'])for(const final of [false,true]){
   const c=inspectionProgram(m,mode,final),optical=mode==='optical';paths++;
   const beginning=c.at(0),end=c.at(c.duration);
   for(const axis of ['x','y','z'])near(beginning[axis],end[axis]);
   const contacts=c.seq.filter(s=>s.contact);
   assert.equal(contacts.length,optical?4:7);
   const plane=contacts.slice(0,3).map(s=>s.to);
   const [a,b,d]=plane;
   assert(Math.abs((b.x-a.x)*(d.z-a.z)-(b.z-a.z)*(d.x-a.x))>.001);
   for(const [i,v] of contacts.entries()){
     const q=c.at((v.start+v.end)/2);
     assert(q.contact);assert.equal(q.point,i+1);assert.equal(q.total,contacts.length);
     if(optical){assert(q.y>top+.1);continue}
     hits++;
     near(clearance(q,spec),ruby);
     if(i<3){
       near(q.y-ruby,top);
       if(!spec.round)for(let k=0;k<128;k++){
         const [x,y]=trace(k/128);
         assert(Math.hypot(x-q.x*1000,y+q.z*1000)>cutterRadius)
       }
     }else if(spec.bore)near(Math.hypot(q.x,q.z)+ruby,spec.bore);
     else if(i%2)near(Math.abs(q.x)-ruby,spec.x);
     else near(Math.abs(q.z)-ruby,spec.z);
     const before=c.at(v.start-.235),after=c.at(v.end+.14);
     for(const axis of ['x','y','z'])near(before[axis],after[axis]);
     assert(clearance(before,spec)>ruby+.017)
   }
   for(let t=0;t<c.duration;t+=.002){
     const q=c.at(t);
     assert(q.y>land+ruby);
     assert(clearance(q,spec)>=(optical?.1:ruby)-1e-8);
     if(q.y<top&&spec.bore)assert(Math.hypot(q.x,q.z)+ruby<=spec.bore+1e-8)
   }
 }
}
console.log('PASS · '+paths+' inspection programs, '+hits+' ruby contacts, clearance and retraction')
