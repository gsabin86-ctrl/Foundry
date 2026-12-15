import assert from 'node:assert/strict';
import {stockPath,receivingInset,millDock,rackX,rackZ,sawStation,barLength} from '../src/drive.mjs';
import {warehouseSpot,warehouseSlots,rackPitch} from '../src/warehouse-layout.mjs';
import {bayZ,doorZ,gap,home,pickupRate} from '../src/handling.mjs';
import {receivingRadius} from '../src/hall.js';

function close(x,y){
 assert(Math.abs(x-y)<1e-7,x+' != '+y)
}
function load(pose,spot,dx,dz){
 close(Math.cos(pose.a),dx);close(Math.sin(pose.a),dz);
 close(pose.x+dx*gap,spot.x);close(pose.z+dz*gap,spot.z);close(pose.l,spot.y)
}
function check(p,m,h,sweep){
 const path=stockPath(p,h),slot=warehouseSpot(p,h.slot),i=p.bays.indexOf(m);
 const dock={x:millDock.x,y:millDock.y,z:bayZ(p,i)+millDock.z};
 assert(path.pick>0&&path.drop>path.pick&&path.duration>path.drop);
 for(const t of [0,path.duration]){
   const pose=path.at(t);
   close(pose.x,home);close(pose.z,doorZ(p));close(pose.l,.06);
   close(Math.cos(pose.a),1)
 }
 const pick=path.at(path.pick),drop=path.at(path.drop);
 if(h.split){
   // A shared slot never receives a second pallet. The partial load
   // stops one skid short for a counted seven-second transfer.
   const t=h.source==='reclaim'?path.pick:path.drop;
   slot.z+=1.11;
   for(const u of [.05,.5,.95]){
     const pose=path.at(t-7*pickupRate*(1-u));
     close(pose.transfer,u);load(pose,slot,0,-1)
   }
   assert.equal(path.at(t).transfer,undefined)
 }
 if(h.source==='reclaim'){
   load(pick,slot,0,-1);load(drop,dock,1,0)
 }else{
   load(drop,slot,0,-1);
   if(h.origin==='staged')load(pick,dock,1,0);
   if(h.origin==='cut'){
     const spot=sawStation(p,m);
     load(pick,{...spot,y:spot.pick},-1,0)
   }
   if(h.origin==='bought')load(pick,{x:rackX(p),y:.209,z:rackZ(p,i)},-1,0)
 }
 if(sweep)clearance(p,h,path)
}

// Sweep the truck, tines and load against the new rack. Only a
// straight, aligned approach may put the pallet into the selected bay.
function clearance(p,h,path){
 const first=warehouseSpot(p,0),last=warehouseSpot(p,warehouseSlots(p)-1);
 const east=first.x+rackPitch/2+.087,west=last.x-rackPitch/2-.087;
 const inbound=h.source==='inbound',edge=-p.width*.1524;
 const slot=!inbound&&warehouseSpot(p,h.slot),door=doorZ(p)-receivingInset;
 for(let t=0;t<path.duration;t+=.07*pickupRate){
   const a=path.at(t),b=path.at(t+1e-5*pickupRate);
   if(a.label===b.label&&!inbound){
     const heading=(a.a+b.a)/2;
     close((b.x-a.x)*Math.sin(heading)-(b.z-a.z)*Math.cos(heading),0)
   }
   const c=Math.cos(a.a),s=Math.sin(a.a);
   function envelope(lo,hi,r,fork=false){
     const mid=(lo+hi)/2,half=(hi-lo)/2;
     const x=a.x+mid*c,z=a.z+mid*s;
     const w=half*Math.abs(c)+r*Math.abs(s),d=half*Math.abs(s)+r*Math.abs(c);
     if(!inbound&&x-w<=edge)assert.fail(JSON.stringify({h,a,x,w,edge}));
     if(x-w<edge+1&&z-d<door+2.5){
       for(const side of [-1,1]){
         const dx=edge+(side<0?.443:.643)-x,dz=door+side*(receivingRadius-.026)-z;
         if(!(Math.abs(dx)>w+.167||Math.abs(dz)>d+.165||
           Math.abs(dx*c+dz*s)>half+.167*Math.abs(c)+.165*Math.abs(s)||
           Math.abs(dz*c-dx*s)>r+.167*Math.abs(s)+.165*Math.abs(c)))
           assert.fail(JSON.stringify({width:p.width,h,a,x,z,side}))
       }
     }
     if(x-w>=east||x+w<=west||z-d>=first.z+.475)return;
     const dx=(east+west)/2-x,dz=first.z-z;
     if(Math.abs(dx*c+dz*s)>half+Math.abs(c)*(east-west)/2+Math.abs(s)*.475||
        Math.abs(dz*c-dx*s)>r+Math.abs(s)*(east-west)/2+Math.abs(c)*.475)return;
     if(!fork||inbound||h.split)assert.fail(JSON.stringify({width:p.width,h,a,x,z,lo,hi}));
     close(x,slot.x);close(s,-1);assert(w<rackPitch/2-.09);
     assert(a.l>=slot.y-1e-7&&a.l<=slot.y+.076)
   }
   envelope(-1.255,.716,.63);
   envelope(.62,1.9,.36,true);
   if(t>=path.pick&&t<=path.drop){
     if(inbound)envelope(gap-.537,gap+.537,barLength/2);
     else envelope(gap-.467,gap+.467,.43,true)
   }
 }
}

for(let width=80;width<=200;width++){
 const bar={id:1,kind:'swiss',stock:{method:'buy'}};
 const p={width,depth:40,bays:[bar],shop:{line:{saw:true}}};
 const inbound={id:1,source:'inbound'};
 clearance(p,inbound,stockPath(p,inbound));
 for(const first of [true,false])for(const method of ['buy','saw']){
   const m={id:2,kind:'mill',stock:{method}};
   p.bays=first?[m]:[bar,{...m,id:3},m];p.depth=first?40:80;
   if(method==='saw'){
     const flat={id:m.id,source:'inbound'};
     clearance(p,flat,stockPath(p,flat))
   }
   const count=warehouseSlots(p);
   for(let slot=0;slot<count;slot++){
     const params={id:m.id,slot,side:width%2===0};
     const sweep=slot===0||slot===count-1;
     check(p,m,{...params,source:'putaway',origin:method==='saw'?'cut':'bought'},sweep);
     if(method==='buy')continue;
     check(p,m,{...params,source:'putaway',origin:'staged'},sweep);
     check(p,m,{...params,source:'reclaim'},sweep);
     if(sweep){
       check(p,m,{...params,source:'putaway',origin:'staged',split:true},true);
       check(p,m,{...params,source:'reclaim',split:true},true)
     }
   }
 }
}
console.log('PASS · warehouse rack slots, saw and stock pickups, dock returns, reissue and receiving clearance at 80–200 ft');
