import assert from 'node:assert/strict';
import {features,inspectionProgram,top,land,ruby} from '../src/probing.mjs';
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,[a,b].join(' != '));
function segment(x,y,[a,b],[c,d]){
 const dx=c-a,dy=d-b;
 const f=Math.min(1,Math.max(0,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)));
 return Math.hypot(x-a-f*dx,y-b-f*dy)
}
// Include each turned shoulder. The solid instrument pin is probed at
// the small nose diameter, not the flange or the starting bar diameter.
function turningClearance({x,y,z},spec){
 const r=Math.hypot(x,z),g=spec.job.geometry,s=spec.scale;
 let a=[spec.bore,top],d=spec.bore?Math.abs(spec.bore-r):Infinity;
 if(y>top)d=Infinity;
 for(const [t,k] of g.form){
   const b=[k*g.mm*s/2,top-t*g.lengthMM*s];
   if(y<=a[1]&&y>=b[1]&&r>=spec.bore&&a[1]>b[1]&&
     r<=a[0]+(b[0]-a[0])*(a[1]-y)/(a[1]-b[1]))return 0;
   d=Math.min(d,segment(r,y,a,b));a=b
 }
 return d
}
// A machined floor is reachable on the cutter's centreline. Elsewhere
// the full rectangular blank is a conservative collision bound.
function clearance(p,spec){
 if(spec.round)return turningClearance(p,spec);
 const {x,y,z}=p;
 const d=Math.hypot(Math.max(0,Math.abs(x)-spec.x),Math.max(0,Math.abs(z)-spec.z));
 for(const path of spec.job.geometry.paths){
   const [px,py]=path.trace(.126);
   if(Math.hypot(x-px*spec.scale,z+py*spec.scale)<1e-9){
     const reach=path.diameter*spec.scale/2;
     return Math.min(Math.hypot(reach,Math.max(0,y-top)),Math.max(0,y-top+path.depth*spec.scale))
   }
 }
 return Math.hypot(d,Math.max(0,y-top))
}
let paths=0,hits=0;
for(const kind of ['swiss','turn','mill','five'])for(let job=0;job<3;job++){
 const m={kind,job},spec=features(m),g=spec.job.geometry;
 near(spec.scale,.001);near(ruby,.001);
 for(const mode of ['optical','cmm'])for(const final of [false,true]){
   const c=inspectionProgram(m,mode,final),optical=mode==='optical';paths++;
   const beginning=c.at(0),end=c.at(c.duration);
   for(const axis of ['x','y','z'])near(beginning[axis],end[axis]);
   const contacts=c.seq.filter(s=>s.contact);
   assert.equal(contacts.length,optical?4:7+(g.paths?.length??0));
   const [a,b,d]=contacts.slice(0,3).map(s=>s.to);
   assert(Math.abs((b.x-a.x)*(d.z-a.z)-(b.z-a.z)*(d.x-a.x))>1e-6);
   for(const [i,v] of contacts.entries()){
     const q=c.at((v.start+v.end)/2);
     assert(q.contact);assert.equal(q.point,i+1);assert.equal(q.total,contacts.length);
     near(q.axes.X*spec.scale,q.x);near(-q.axes.Y*spec.scale,q.z);near(q.axes.Z*spec.scale,q.y-top);
     if(optical){assert(q.y>top+.1);continue}
     hits++;
     near(clearance(q,spec),ruby);
     if(i<3){
       near(q.y-ruby,top);
       if(!spec.round)for(const path of g.cuts){
         if(path.trace)for(let k=0;k<=512;k++){
           const [x,y]=path.trace(k/512);
           assert(Math.hypot(x-q.axes.X,y-q.axes.Y)>path.diameter/2)
         }else assert(Math.hypot(path.x-q.axes.X,path.y-q.axes.Y)>path.diameter/2/Math.cos(path.angle*Math.PI/180))
       }
     }else if(i>=7){
       const path=g.paths[i-7];
       near(q.axes.Z-ruby/spec.scale,-path.depth);
       assert(path.diameter*spec.scale/2>ruby);
       assert(q.stage.includes(path.type))
     }else if(spec.bore)near((Math.hypot(q.x,q.z)+ruby)*2/spec.scale,g.boreMM);
     else if(spec.round)near((Math.hypot(q.x,q.z)-ruby)*2/spec.scale,spec.measure);
     else if(i%2)near(Math.abs(q.x)-ruby,spec.x);
     else near(Math.abs(q.z)-ruby,spec.z);
     const before=c.at(v.start-.235),after=c.at(v.end+.14);
     for(const axis of ['x','y','z'])near(before[axis],after[axis]);
     // The retraction distance is limited by the bore or pocket width.
     assert(clearance(before,spec)>ruby+1e-5)
   }
   for(let t=0;t<c.duration;t+=.002){
     const q=c.at(t);
     assert(q.y>land+ruby);
     assert(clearance(q,spec)>=(optical?.1:ruby)-1e-8,[kind,job,q.stage,t,clearance(q,spec)].join(' '));
     if(q.y<top&&spec.bore)assert(Math.hypot(q.x,q.z)+ruby<=spec.bore+1e-8)
   }
 }
}
console.log('PASS · '+paths+' inspection programs, '+hits+' ruby contacts, XYZ readouts, clearance and retraction')
