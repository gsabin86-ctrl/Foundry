import * as T from 'three';
import {station} from './packing-station.js';
import {release,Parts} from './models.js';
import {packingSpot} from './pack-layout.mjs';
import {cartonFor,perCarton,robotPacking,accept,newShipping,sendAt,serveDock,packPost} from './shipping.mjs';
import {workerFor} from './shift-roster.mjs';

// Run the last two picks on a separate order. Reuse the floor's renderer,
// lights and materials without writing to shop inventory or its clock.
export function packingPreview(view,m,settings,canvas,index,packSec){
 const shipping=newShipping();
 shipping.carton=settings;
 const cap=perCarton(shipping,m);
 if(!cap)return;
 const line={queue:0,packed:0,packer:true,cartons:24,packSec};
 const shop={qc:{hvac:false},line,shipping,freight:{},minutes:0,shifts:1,shiftHours:8};
 const p={shop,bays:[m],width:100,depth:100};
 const robot=robotPacking(m),picks=Math.min(2,cap);
 if(!robot){
   const post=packPost(m,index);
   const s=view.plan.shop;
   const employee=workerFor(view.plan,!s.personnel?.flex&&s.line.sharedPacker?'pack':post);
   line.packer=!!employee;
   shop.postStaff={[post]:employee}
 }
 const copy={...m,done:cap,target:cap};
 accept(shop,copy,cap);
 const v=shipping.lots[0],open=cartonFor(shipping,m);
 const {x,z}=packingSpot(p,0);
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,.65,-.65,.1,14);
 const world=new T.Group(),sun=new T.DirectionalLight(0xfff7eb,2.5),key=new T.PointLight(0xe5f8ff,1.8,3);
 scene.environment=view.scene.environment;scene.background=new T.Color(0x132330);
 scene.add(world,new T.HemisphereLight(0xf0f8ff,0xbccfde,1.45),sun,key);
 world.position.set(-x,0,-z);sun.position.set(-3,5,-2);key.position.set(.15,2,-.4);
 const bench=new Parts();
 bench.box(0,.793,-.717,2.9,.18,.53,0x2c4555);
 for(let j=-11;j<=11;j++)bench.tube(j*.128,.88,-.717,.116,.52,0xb3c6ce,'z');
 scene.add(bench.done());
 let pose;
 const noop=()=>{};
 station(p,{world,layers:{flow:true}},(o,fn)=>{world.add(o);pose=t=>fn(o,t)},noop,noop,p.bays,0,index);
 const renderer=view.renderer,ctx=canvas.getContext('2d',{alpha:false}),viewport=new T.Vector4();
 let time=0;
 const reset=()=>{
   time=0;shipping.lots=[v];line.queue=cap;
   Object.assign(v,{check:0,ready:cap,filled:cap-picks,open,close:0,pick:0,pad:-1})
 };
 reset();
 view.packSample=dt=>{
   const b=canvas.getBoundingClientRect();
   if(b.bottom<0||b.top>innerHeight||!b.width)return;
   const t=Math.min(dt,.07);
   time+=t;
   if(v.close>sendAt+.105)reset();
   serveDock(shop,t,1,p.bays);
   pose(time);
   const zoom=1-.13*T.MathUtils.smoothstep(v.close,0,.3);
   const target=new T.Vector3(.04,robot?1.22:1.09,-.02);
   camera.position.set(-1.55,4.32,-4.02);camera.lookAt(target);
   camera.zoom=zoom;camera.updateProjectionMatrix();
   renderer.getViewport(viewport);
   const ratio=renderer.getPixelRatio(),w=Math.floor(Math.min(canvas.width,view.canvas.width,view.canvas.height/.65)),h=Math.floor(w*.65);
   renderer.setViewport(0,0,w/ratio,h/ratio);
   renderer.render(scene,camera);
   renderer.setViewport(viewport);
   ctx.drawImage(view.canvas,0,view.canvas.height-h,w,h,0,0,canvas.width,canvas.height)
 };
 return ()=>{view.packSample=null;release(scene)}
}
