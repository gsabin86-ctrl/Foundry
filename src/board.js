import * as T from 'three';
import {Parts} from './models.js';
import {tag} from './shop.mjs';
import {clock} from './ops.mjs';
import {machineState,spindleStart} from './machine-state.mjs';
import {staged} from './shipping.mjs';

// A shared canvas for the wall display, redrawn only when displayed data changes.
export function productionBoard(p,add,moving){
 const s=p.shop,z=-p.depth*.1524+.464,y=5.08,w=6.318,h=1.876;
 const b=new Parts().at(0,z);
 // Keep the brackets attached above the cutaway wall in Build. The
 // top of the sign sits below the roof trusses in Walk.
 b.box(0,5.148,-.349,6.778,2.106,.082,0x334b5c);
 for(const x of [-3.335,3.335])b.box(x,5.14,-.26,.098,2.148,.225,0x637989);
 b.box(0,6.212,-.219,6.842,.064,.369,0x9baeb8);
 for(const x of [-2.58,2.58]){
   b.box(x,y+.12,-.235,.133,.167,.466,0x273e50);
   b.box(x,y-.554,-.235,.133,.167,.466,0x273e50);
   b.box(x,y-.203,-.29,.176,1.25,.105,0x273e50)
 }
 b.soft(0,y,0,w+.145,h+.147,.175,0x172031);
 b.box(0,y-h/2-.056,.044,w,.046,.119,0x52667a);
 b.glow(3.032,y-h/2-.045,.106,.097,.018,.011,0x5eefbc);
 add(b.done());
 const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=456;
 const c=canvas.getContext('2d'),tex=new T.CanvasTexture(canvas);
 tex.anisotropy=4;tex.colorSpace=T.SRGBColorSpace;
 const face=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}));
 face.userData.own=true;face.position.set(0,y,z+.093);
 const write=(text,x,y,size,color='#edf7ff',weight=650,align='left',width=1440)=>{
   c.fillStyle=color;c.font=weight+' '+size+'px "Segoe UI",sans-serif';c.textAlign=align;
   c.fillText(text,x,y,width)
 };
 let last;
 moving(face,()=>{
   const states=p.bays.map(m=>{
     const signal=machineState(s,m),{state}=signal;
     if(state==='off')return 'OFF';
     if(signal===spindleStart)return 'WARM';
     return state==='production'?'RUN':state==='alarm'?'ALARM':m.done>=m.target?'DONE':'IDLE'
   });
   const running=states.filter(a=>a==='RUN').length;
   const values=[s.processed-s.hold,s.hold,staged(s.shipping),s.shipping.sent];
   const key=clock(s)+values.join('/')+states.join('/');
   if(last===key)return;last=key;
   c.fillStyle='#08131b';c.fillRect(0,0,1536,456);c.fillStyle='#18303c';c.fillRect(0,0,1536,87);
   c.fillStyle='#5de1c1';c.fillRect(0,0,16,87);
   write('FOUNDRY   /   PRODUCTION',51,59,43);
   write(running+' / '+states.length+'  RUNNING',975,56,37,'#73e5c5',700,'right');
   write(clock(s).toUpperCase(),1487,56,37,'#c8d8e6',600,'right');
   ['GOOD PARTS','QC HOLD','STAGING','SHIPPED'].forEach((name,i)=>{
     const x=49+i*374;
     c.fillStyle='#243a45';if(i)c.fillRect(x-31,127,3,136);
     write(name,x,152,34,'#92adbf');write(values[i].toLocaleString('en-US'),x,255,98,['#6ee0ce','#ffc663','#dbe8f2','#87caff'][i],720,'left',317)
   });
   const n=states.length,cols=Math.min(10,n),rows=n>10?2:1;
   states.forEach((v,i)=>{
    const w=1462/cols,x=38+w*(i%cols),h=144/rows,y=298+Math.floor(i/cols)*h;
    const color={OFF:'#83909a',WARM:'#ffdb56',RUN:'#52ef88',IDLE:'#ffdb56',DONE:'#ffdb56',ALARM:'#ff625c'}[v];
    c.fillStyle=color+'1f';c.fillRect(x,y,w-10,h-11);c.fillStyle=color;c.fillRect(x,y,6,h-11);
    const big=n<=10;
    write(tag(p.bays[i]),x+(w-8)/2,y+(big?57:26),big?42:23,'#ecf6ff',700,'center',w-31);
    write(v,x+(w-8)/2,y+(big?107:53),big?34:21,color,660,'center',w-32)
   });
   if(!n)write('NO MACHINES INSTALLED',49,388,47,'#94b6c8');
   tex.needsUpdate=true
 })
}
