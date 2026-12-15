import assert from 'node:assert/strict';
import {gap,home,doorZ,bayZ,pickupRate} from '../src/handling.mjs';
import {stockPath,sawLayout,sawStation,flatDrop,flatPickupY,transferDrop,receivingInset,millDock,barLength} from '../src/drive.mjs';

const close=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' != '+b);
function load(pose,x,y,z,dir){
 close(Math.cos(pose.a),dir);close(Math.sin(pose.a),0);
 close(pose.x+dir*gap,x);close(pose.z,z);close(pose.l,y)
}

// Use oriented truck and load rectangles. Checking only the truck's
// centre misses the outside end of the 12 ft bar as the driver turns.
function sweep(path,saw,skid,inbound,info){
 assert([saw.x,saw.z,saw.operatorX,saw.operatorZ].every(Number.isFinite),info);
 const dt=.06*pickupRate;
 for(let t=0;t<path.duration;t+=dt){
   const p=path.at(t),c=Math.cos(p.a),s=Math.sin(p.a),C=Math.abs(c),S=Math.abs(s);
   // Steering a long bundle pivots the body about its front axle.
   const b=path.at(t+1e-5*pickupRate);
   if(b.label===p.label){
     const axle=inbound&&(p.label==='Turning long stock'||p.label==='Squaring to rack'||p.label==='Aligning with aisle')?.275:0;
     const dX=b.x-p.x+axle*(Math.cos(b.a)-c),dZ=b.z-p.z+axle*(Math.sin(b.a)-s);
     const yaw=(p.a+b.a+p.wheel+b.wheel)/2;
     close(dX*Math.sin(yaw)-dZ*Math.cos(yaw),0)
   }
   function envelope(name,lo,hi,side){
     const half=(hi-lo)/2,offset=(hi+lo)/2;
     const x=p.x+offset*c,z=p.z+offset*s;
     const hit=object=>assert.fail(info+' · '+p.label+' · '+name+' hit '+object+' at '+t.toFixed(3)+' min');
     const dx=saw.operatorX-x,dz=saw.operatorZ-z;
     const u=Math.max(0,Math.abs(dx*c+dz*s)-half),v=Math.max(0,Math.abs(dz*c-dx*s)-side);
     if(u*u+v*v<.29**2)hit('operator');
     function overlaps(X,Z,w,d){
       const a=X-x,b=Z-z;
       return Math.abs(a)<w+half*C+side*S&&Math.abs(b)<d+half*S+side*C&&
         Math.abs(a*c+b*s)<half+w*C+d*S&&Math.abs(b*c-a*s)<side+w*S+d*C
     }
     if(overlaps(saw.x,saw.z,.56,.005))hit('saw blade');
     if(p.l<.75&&overlaps(saw.x,saw.z-.425,.65,.52))hit('saw base');
     if(p.l<.82&&overlaps(saw.x,(saw.rackZ-barLength/2+saw.z)/2,.212,
        (saw.z-saw.rackZ+barLength/2)/2-.04))hit('roller frame');
     if(overlaps(skid.x,skid.z,.536,.52)){
       // A centred, straight fork approach into the pickup shelf
       // is the sole exception. The truck must remain outside.
       if(inbound||name==='truck'||Math.abs(s)>1e-7||c>0||Math.abs(p.z-skid.z)>1e-7)
         hit('pallet rack')
     }
   }
   envelope('truck',-1.255,.716,.63);
   envelope('forks',.62,1.9,.36);
   if(t>=path.pick&&t<path.drop){
     if(inbound)envelope('12 ft stock',gap-.355,gap+.355,barLength/2);
     else envelope('blank skid',gap-.467,gap+.467,.43)
   }
 }
}

function check(p,m,source,side){
 const path=stockPath(p,{id:m.id,source,side}),saw=sawLayout(p);
 const shuttle=source==='feed',inbound=source==='inbound'||shuttle,skid=sawStation(p,m),spot=shuttle?transferDrop(p):flatDrop(p,m);
 const info=[p.width+'×'+p.depth,m.id,source,p.shop.truck,side?'4-way':'standard'].join(' / ');
 assert(path.pick>0&&path.drop>path.pick&&path.duration>path.drop,info);
 for(const t of [0,path.duration]){
   const pose=path.at(t);
   close(pose.x,home);close(pose.z,doorZ(p));close(Math.cos(pose.a),1)
 }
 const pick=path.at(path.pick),drop=path.at(path.drop);
 if(inbound){
   if(shuttle){
     const origin=flatDrop(p,m);
     load(pick,origin.x,flatPickupY,origin.z,-1)
   }else load(pick,-p.width*.1524-5.25,1.248,doorZ(p)-receivingInset,-1);
   load(drop,spot.x,spot.y,spot.z,-1);
   if(skid.index<2||shuttle){
     close(spot.x,saw.rackX);close(spot.z,saw.loadZ);
     assert(saw.rackZ+barLength/2<saw.z,info+' · entire indexed length clears the blade');
     assert(spot.z+barLength/2<saw.z,info+' · stock must land behind the blade')
   }else assert.notEqual(spot.z,saw.loadZ);
   // Keep both forks square until their 1.90 m tips clear the bundle.
   let clear=false;
   for(let t=path.drop;t<path.duration;t+=.04*pickupRate){
     const a=path.at(t);
     close(Math.cos(a.a),-1);close(a.z,spot.z);
     assert(!a.index,info+' · infeed moved before forks cleared');
     if(a.x-1.9>spot.x+.355){clear=true;break}
   }
   assert(clear,info+' · forks not withdrawn');
   if(skid.index<2&&saw.loadZ!==saw.rackZ)close(path.at(path.duration).index,1)
 }else{
   load(pick,skid.x,skid.pick,skid.z,-1);
   load(drop,millDock.x,millDock.y,bayZ(p,p.bays.indexOf(m))+millDock.z,1)
 }
 sweep(path,saw,sawStation(p,p.bays.find(v=>v.kind==='mill')),inbound,info)
}

// A compact end bay, two saw customers in the first lanes, and a
// downstream saw after bar-fed machines. Exercise both driver types
// and both steering options. An overflow lot has a separate shelf.
for(let width=80;width<=200;width++)for(const [hub,count] of [[0,1],[0,2],[0,3],[1,2],[2,3]]){
 const bays=Array.from({length:hub+count},(_,i)=>({id:i+1,kind:i<hub?'swiss':i===hub?'mill':'five',
   stock:{method:i<hub?'buy':'saw'}}));
 const p={width,depth:(bays.length+1)*20,bays,shop:{line:{saw:true,attendant:true,driver:true}}};
 if(count>1){
   const lower=flatDrop(p,bays[hub]),upper=flatDrop(p,bays[hub+1]);
   assert(upper.y>lower.y,'Separate saw lots need separate tiers')
 }
 for(const side of [false,true]){
   // The same truck geometry applies to both drivers. Alternate the
   // steering option paired with each driver as width changes.
   p.shop.truck=(width+Number(side))%2?'auto':'staffed';p.shop.line.side=side;
   for(const m of bays.slice(hub)){
     check(p,m,'inbound',side);check(p,m,'cut',side);
     if(sawStation(p,m).index>=2)check(p,m,'feed',side)
   }
 }
}
console.log('PASS · rear saw loading, operator and blade clearance, fork withdrawal and blank pickup at 80–200 ft');
