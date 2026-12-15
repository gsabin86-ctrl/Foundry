import assert from 'node:assert/strict';
import {barDockX,barReserveY,barStand,rackX,rackZ,stockPath,receivingInset} from '../src/drive.mjs';
import {bayZ,doorZ,gap,home,pickupRate} from '../src/handling.mjs';
import {receivingRadius} from '../src/hall.js';
import {barLength} from '../src/round-bar.js';

const half=Math.PI/2,close=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' != '+b);
function atLoad(pose,x,y,z,a){
 close(pose.x+gap*Math.cos(pose.a),x);
 close(pose.z+gap*Math.sin(pose.a),z);
 close(pose.l,y);close(pose.a,a)
}

// Sweep the 12 ft load, fork tips and tail through the receiving door,
// end bay and intermediate bays. The cart rolls into the aisle only
// after the turn and returns to the feeder after the lift backs out.
for(const depth of [40,41,60,100,420]){
 const n=Math.floor(depth/20)-1;
 const bays=Array.from({length:n},(_,i)=>({id:i+1,kind:i%2?'turn':'swiss',stock:{method:'buy'}}));
 const p={bays,depth,shop:{line:{}}};
 for(let width=80;width<=200;width++){
   p.width=width;
   for(const i of new Set([0,Math.floor(n/2),n-1]))for(const side of [false,true]){
     const z=bayZ(p,i),X=rackX(p),Z=rackZ(p,i),edge=-width*.1524;
     const door=doorZ(p)-receivingInset;
     const path=source=>stockPath(p,{source,id:bays[i].id,side});
     const inbound=path('inbound'),stage=path('round');
     atLoad(inbound.at(inbound.pick),edge-5.25,1.248,door,-Math.PI);
     atLoad(inbound.at(inbound.drop),X,barReserveY,Z,-Math.PI);
     atLoad(stage.at(stage.pick),X,barStand.y,Z,Math.PI);
     atLoad(stage.at(stage.drop),barDockX,barStand.y,z+barStand.z,half);
     close(stage.at(stage.drop).cartX,barDockX);
     close(stage.at(stage.duration).cartX,barStand.x);
     for(const route of [inbound,stage]){
       const end=route.at(route.duration);
       close(end.x,home);close(end.z,doorZ(p));close(end.l,.06);
       if(width>84&&width!==100&&width!==200||side&&width!==80)continue;
       let out=false,back=false;
       for(let t=0;t<route.duration;t+=.06*pickupRate){
         const a=route.at(t),b=route.at(t+1e-5*pickupRate);
         const loaded=t>=route.pick&&t<route.drop;
         if(a.label===b.label){
           const axle=loaded&&['Turning long stock','Squaring to rack','Squaring to aisle'].includes(a.label)?.275:0;
           const dx=b.x-a.x+axle*(Math.cos(b.a)-Math.cos(a.a));
           const dz=b.z-a.z+axle*(Math.sin(b.a)-Math.sin(a.a));
           const heading=(a.a+b.a)/2;
           close(dx*Math.sin(heading)-dz*Math.cos(heading),0);
           if(a.cartMove!=null){
             close(dx,0);close(dz,0);close(a.a,half);
             assert(a.z+1.90<z+barStand.z-.38);
             assert(a.cartX-1.91>X+.64);
             assert(a.cartMove>=0&&a.cartMove<=1);
             if(t<route.drop){out=true;assert(a.cartX>=b.cartX)}
             else{back=true;assert(a.cartX<=b.cartX)}
           }
         }
         const c=Math.cos(a.a),s=Math.sin(a.a);
         function envelope(lo,hi,r){
           const x=a.x+Math.max(lo*c,hi*c)+Math.abs(s)*r;
           const left=a.x+Math.min(lo*c,hi*c)-Math.abs(s)*r;
           const far=a.z+Math.max(lo*s,hi*s)+Math.abs(c)*r;
           const near=a.z+Math.min(lo*s,hi*s)-Math.abs(c)*r;
           // The first machine begins east of x=-6.55. The end wall
           // has .269 m steel posts standing proud of the wall plane.
           assert(x< -6.55,JSON.stringify({a,x,lo,hi,r}));
           assert(far<depth*.1524-.269);
           if(left<edge+.82&&x>edge-.25&&near<door+2.4){
             // Separate the rotated load from both bollard feet.
             const u=(lo+hi)/2,h=(hi-lo)/2;
             for(const side of [-1,1]){
               const dx=edge+(side<0?.443:.643)-a.x-u*c,dz=door+side*(receivingRadius-.026)-a.z-u*s;
               const X=Math.abs(c),Y=Math.abs(s);
               assert(Math.abs(dx)>h*X+r*Y+.167||Math.abs(dz)>h*Y+r*X+.165||
                 Math.abs(dx*c+dz*s)>h+.167*X+.165*Y||Math.abs(dz*c-dx*s)>r+.167*Y+.165*X)
             }
             if(left<edge+.24){
               assert(far<door+receivingRadius-.17);
               assert(near>door-receivingRadius+.17)
             }
           }
         }
         envelope(-1.255,.716,.63);
         envelope(.62,1.9,.36);
         if(loaded)envelope(gap-.345,gap+.345,barLength/2)
       }
       if(route===stage)assert(out&&back)
     }
   }
 }
}
console.log('PASS · flatbed, upper reserve, long-stock turns, straight insertion and waist cart in 80–200 ft shops');
