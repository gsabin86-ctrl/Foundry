import assert from 'node:assert/strict';
import {turningSpec,profile,pathAt,spindleAngle} from '../src/turning-path.mjs';
const close=(x,y)=>assert(Math.abs(x-y)<1e-8,x+' vs '+y);
for(const kind of ['swiss','turn']){
 for(const job of [0,1,2]){
  for(const diameter of kind==='swiss'?[.25,.5,.75]:[.5,1.5,2.25]){
   const q=turningSpec({kind,job,stock:{diameter}});
   const start=pathAt(q,0),end=pathAt(q,1);
   for(const k of ['x','z','head','pickup','shift','index','chuck','end','catchZ','open','grip'])close(start[k],end[k]);
   close(Math.cos(spindleAngle(q,1)),1);
   close(spindleAngle(q,0),0);
   let last=start,cuts=0;
   for(let i=1;i<=1000;i++){
     const a=pathAt(q,i/1000);
     const rotation=spindleAngle(q,i/1000)-spindleAngle(q,(i-1)/1000);
     assert(rotation>=0&&rotation<.20);
     if(a.open>0)close(rotation,0);
     if(a.contact)assert(rotation>0);
     assert(a.axes.X>=0&&Number.isFinite(a.axes.Z));
     assert(Math.abs(a.x-last.x)<.009);
     assert(Math.abs(a.z-last.z)<.009);
     if(a.contact){
       cuts++;
       if(a.feed<1){
         close(a.xTip-q.length*a.feed,a.z);
         close(a.x,profile(q,a.feed));
         if(q.swiss)close(a.z,start.z);
         else close(a.xTip,start.xTip)
       }else{
         close(a.z,q.cut);close(a.x,a.neck);
         if(q.swiss){close(a.pickup,1);close(a.grip,1)}else close(a.catchZ,1)
       }
     }
     if(a.index!==last.index)close(a.x,q.safe);
     if(!q.swiss)close(a.head,0);
     if(a.detached&&q.swiss&&a.fall===0&&i<896)close(a.xTip-a.chuck,.029);
     if(q.swiss&&a.grip>0)close(a.xTip-a.chuck,.029);
     if(q.swiss&&a.fall>0){
       close(a.grip,0);
       assert(a.xTip<a.chuck);
     }
     last=a
   }
   assert(cuts>500&&cuts<525)
  }
 }
}
console.log('PASS · lathe contact, pickup, cycle continuity and turret clearance')
