import assert from 'node:assert/strict';
import {initial,insert,unit,center,raw,out,ft} from '../src/shop.mjs';
import {emptyFloor} from '../src/shops.mjs';
import {cinemaPose,itinerary,advanceShot,featuredWorker} from '../src/cinema-path.mjs';
import {crewPose,walkTime} from '../src/crew-path.mjs';
import {doorZ,yardWidth} from '../src/handling.mjs';
const demo=initial();
const tour=itinerary(demo);
const near=(x,y)=>assert(Math.abs(x-y)<1e-7,x+' vs '+y);
const total=tour.reduce((n,v)=>n+v.seconds,0);
for(const auto of [true,false]){
 const elapsed=total*3+31.225;
 const jump=advanceShot(tour,0,0,elapsed,auto);
 for(const fps of [17,30,60]){
   let a={index:0,t:0};
   for(let i=0;i<Math.floor(elapsed*fps);i++)a=advanceShot(tour,a.index,a.t,1/fps,auto);
   a=advanceShot(tour,a.index,a.t,elapsed-Math.floor(elapsed*fps)/fps,auto);
   near(a.t,jump.t);assert.equal(a.index,jump.index)
 }
 if(!auto)assert.equal(jump.index,0)
}
assert.deepEqual(advanceShot(tour,0,0,13,true),{index:1,t:0});
assert.deepEqual(advanceShot(tour,tour.length-1,13,3,true),{index:0,t:2});
assert.deepEqual(advanceShot(tour,0,10,54,false),{index:0,t:12});
for(const width of [80,100,200])for(const count of [0,1,4,20]){
 const p=emptyFloor(initial());
 Object.assign(p,{depth:Math.max(40,20*(count+1)),width});
 for(let i=0;i<count;i++){
   const family=['swiss','turn','mill','five'][i%4];
   assert(insert(p,unit(family,p.next,0,family==='mill'?'vf6':undefined)))
 }
 if(count>1)p.bays[1].outside=true;
 const save=structuredClone(p),shots=itinerary(p);
 for(const key of ['line','cell']){
   assert.deepEqual(shots.filter(s=>s.key===key).map(s=>s.line),p.bays.map((m,i)=>i))
 }
 assert.equal(shots.some(s=>s.key==='aisle'),count>1);
 for(const aspect of [.43,1.5,2.4])for(const shot of shots){
   for(let j=0;j<=20;j++){
     const a=cinemaPose(p,shot,shot.seconds*j/20,aspect);
     const {x,y,z,distance,angle,yaw,fov,height}=a;
     assert([x,y,z,distance,angle,yaw,fov].every(Number.isFinite));
     assert(distance>0&&distance<420);
     if(shot.key==='overhead'){
       const h=height*(a.roll?aspect:1),w=height*(a.roll?1:aspect);
       assert(z-h/2<=doorZ(p)-15&&z+h/2>=Math.max(p.depth*ft/2,doorZ(p)+20.65));
       assert(x-w/2<=-width*ft/2-yardWidth&&x+w/2>=width*ft/2+yardWidth)
     }
     if(a.interior){
       const r=distance*Math.cos(angle);
       assert(Math.abs(x+r*Math.sin(yaw))<width*ft/2);
       assert(Math.abs(z+r*Math.cos(yaw))<p.depth*ft/2);
       assert(y+distance*Math.sin(angle)<5.3)
     }
     if(shot.key==='line'){
       near(z,center(p,shot.line)+.12);
       if(j===0)assert(x<raw+1);
       if(j===20)assert(x>out-.3)
     }
   }
 }
 assert.deepEqual(p,save)
}
const lift=tour.find(s=>s.key==='lift');
const follow=x=>cinemaPose(demo,lift,4,1.4,{x,z:-9,a:Math.PI/2,l:1});
near(follow(5).x-follow(-7).x,12);
const crew=emptyFloor(initial());
const workers=[];
crew.shop.personnel={workers};
assert(!itinerary(crew).some(s=>s.key==='machinist'));
const first={id:1,dedicated:true,at:null,to:null};
workers.push(first);
assert.equal(featuredWorker(crew),first);
const followCrew=itinerary(crew).find(s=>s.key==='machinist');
assert(Number.isFinite(cinemaPose(crew,followCrew,3,1.6).x));
const floater={id:2,dedicated:false,at:null,to:null};
workers.push(floater);
assert.equal(featuredWorker(crew),floater);
const walker={id:3,dedicated:false,at:null,to:demo.bays[0].id};
workers.push(walker);
demo.shop.personnel={workers};
assert.equal(featuredWorker(demo),walker);
walker.travel=walkTime(demo,walker);
for(let i=0;i<=100;i++){
 walker.walk=walker.travel*i/100;
 const actor=crewPose(demo,walker),lens=cinemaPose(demo,followCrew,i*.15,1.6);
 near(lens.x,actor.x);near(lens.z,actor.z)
}
console.log('PASS · Cinema shot timing, line coverage, truck tracking, overhead extents and interior cameras on 12 layouts')
