import {ft} from './floor.mjs';
import {facilityLayout} from './facility-layout.mjs';
import {forkLength} from './handling.mjs';

// Metres, seconds, radians. Allow for the four ducts, banking clearance
// and the camera near plane. The flight envelope stays under the lights.
const radius=.09,clearance=.07,hover=1.74,ceiling=5.3;
const clamp=(n,min,max)=>Math.max(min,Math.min(n,max));
const axis=n=>clamp(n||0,-1,1);

// Use the unpadded shop solids. The walking map is infinitely tall, and
// several objects have separate collision, cutaway and selection bounds.
function airspace(p,walls){
 const solids=[],width=p.width*ft/2,depth=p.depth*ft/2;
 function add(x,z,w,d,h=1.8,base=0){
   const a=Math.abs(w)*.5+radius,b=Math.abs(d)*.5+radius;
   solids.push({x0:x-a,x1:x+a,z0:z-b,z1:z+b,y0:base-clearance,y1:base+h+clearance})
 }
 for(const {x,z,w,d,h,base} of walls)add(x,z,w,d,h,base);
 return {solids,width:width-.28-radius,depth:depth-.36-radius,manual:p.shop.truck==='staffed'}
}

// FL-01 can rotate as well as lift. Work in the live truck frame and
// leave space above the tines when the carriage is down.
function touchesTruck(truck,manual,x,y,z){
 if(!truck)return false;
 const dx=x-truck.x,dz=z-truck.z,angle=truck.a||0,lift=truck.l||0;
 const c=Math.cos(angle),s=Math.sin(angle);
 const along=dx*c+dz*s,side=Math.abs(dz*c-dx*s);
 if(along< -1.26-radius||side>.63+radius)return false;
 if(along<.53+radius&&y<(manual?2.26:1.59)+clearance)return true;
 if(along>.43-radius&&along<.7+radius&&side<.47+radius&&
    y<Math.max(2.27,2.09+lift*.52,1.15+lift)+clearance)return true;
 return along>.62-radius&&along<(truck.tip??forkLength)+radius&&side<.36+radius&&
   Math.abs(y-lift-.048)<.03+clearance
}

export function launchFlight(plan,origin,walls=[]){
 const {x,y,z}=origin,door=facilityLayout(plan).offices[0]?.door;
 // Match the actual lens on the desk. Holding forward after a vertical
 // takeoff clears the seated planner and goes through the open door.
 const yaw=door?Math.atan2(door[0]+.055-x,z-door[1]):0;
 let space=airspace(plan,walls),elapsed=0,vx=0,vz=0,turn=0,tilt=0,lean=0;
 const nearby=[];
 const f={x,y,z,yaw,pitch:0,roll:0,climb:0,speed:0,range:0,bump:0,launching:true,
   refresh(p,boxes){space=airspace(p,boxes)},
   step(dt,input={},truck,crew=[]){
     dt=clamp(dt,0,.25);
     if(!dt)return;
     f.bump=Math.max(0,f.bump-dt*2.8);
     if(f.launching){
       elapsed=Math.min(1,elapsed+dt);
       const phase=elapsed*elapsed*(3-2*elapsed);
       f.y=y+(hover-y)*phase;
       f.speed=f.climb=(hover-y)*6*elapsed*(1-elapsed);
       f.range=f.y-y;
       f.launching=elapsed<1-1e-9;
       f.pitch=tilt=-.12*phase;
       return
     }
     // Only test nearby solids during the substeps. At maximum boost
     // the displacement per substep is smaller than the duct radius.
     const reach=7*dt+.01;
     nearby.length=0;
     for(const box of space.solids){
       if(f.x<box.x0-reach||f.x>box.x1+reach||f.z<box.z0-reach||f.z>box.z1+reach||
          f.y<box.y0-reach||f.y>box.y1+reach)continue;
       nearby.push(box)
     }
     for(const {min,max} of crew){
       nearby.push({x0:min.x-radius,x1:max.x+radius,z0:min.z-radius,z1:max.z+radius,
         y0:min.y-clearance,y1:max.y+clearance})
     }
     const forward=axis(input.forward),right=axis(input.right);
     const pace=(input.boost?6.6:3.2)/Math.max(1,Math.hypot(forward,right));
     const steps=Math.ceil(dt*90),t=dt/steps;
     const response=1-Math.exp(-t*8),stick=1-Math.exp(-t*13);
     for(let i=0;i<steps;i++){
       turn+=(axis(input.yaw)*2.08-turn)*stick;
       f.yaw+=turn*t+(input.lookX||0)/steps;
       tilt=clamp(tilt+axis(input.pitch)*1.56*t+(input.lookY||0)/steps,-1.31,1.31);
       const c=Math.cos(f.yaw),s=Math.sin(f.yaw);
       vx+=((s*forward+c*right)*pace-vx)*response;
       vz+=((s*right-c*forward)*pace-vz)*response;
       f.climb+=(axis(input.up)*(input.boost?3.25:1.95)-f.climb)*stick;
       // Resolve each axis independently to slide along walls. Only
       // reject entry, so a moving truck can never trap the camera.
       const hit=(a,b,h)=>touchesTruck(truck,space.manual,a,b,h)&&
         !touchesTruck(truck,space.manual,f.x,f.y,f.z);
       const impact=v=>{f.bump=Math.max(f.bump,Math.min(1,Math.abs(v)*.48))};
       let nx=clamp(f.x+vx*t,-space.width,space.width);
       for(const b of nearby)if(f.y>b.y0&&f.y<b.y1&&f.z>b.z0&&f.z<b.z1)
         nx=clip(f.x,nx,b.x0,b.x1);
       if(hit(nx,f.y,f.z))nx=f.x;
       if(nx!==f.x+vx*t){impact(vx);vx=0}
       f.x=nx;
       let nz=clamp(f.z+vz*t,-space.depth,space.depth);
       for(const b of nearby)if(f.y>b.y0&&f.y<b.y1&&f.x>b.x0&&f.x<b.x1)
         nz=clip(f.z,nz,b.z0,b.z1);
       if(hit(f.x,f.y,nz))nz=f.z;
       if(nz!==f.z+vz*t){impact(vz);vz=0}
       f.z=nz;
       let ny=clamp(f.y+f.climb*t,.049+clearance,ceiling-clearance);
       for(const b of nearby)if(f.x>b.x0&&f.x<b.x1&&f.z>b.z0&&f.z<b.z1)
         ny=clip(f.y,ny,b.y0,b.y1);
       if(hit(f.x,ny,f.z))ny=f.y;
       if(ny!==f.y+f.climb*t){impact(f.climb);f.climb=0}
       f.y=ny;
       const ahead=vx*s-vz*c,strafe=vx*c+vz*s;
       lean+=(-ahead*.026-lean)*response;
       f.roll+=(clamp(strafe*.071+ahead*turn*.022,-.43,.43)-f.roll)*response
     }
     f.pitch=tilt+lean;
     f.speed=Math.hypot(vx,f.climb,vz);
     f.range=Math.hypot(f.x-x,f.y-y,f.z-z)
   }
 };
 return f
}

function clip(a,b,lo,hi){
 if(a<=lo&&b>lo)return lo;
 if(a>=hi&&b<hi)return hi;
 return b
}
