import assert from 'node:assert/strict';
import {Box3,Group} from 'three';
import {initial,insert,unit,catalog,ft,center,out} from '../src/shop.mjs';
import {capacity} from '../src/ops.mjs';
import {amenityShift} from '../src/pack-layout.mjs';
import {cribLoad} from '../src/tooling.mjs';
import {cellSpots,cribSpots} from '../src/tool-layout.mjs';
import {bounds} from '../src/cells.js';
import {attendants} from '../src/attend.js';
import {loadTime} from '../src/transfer.mjs';
import {finishStage} from '../src/finish-line.js';
import {Parts} from '../src/models.js';

// Sweep both mill loading cycles, including the walk to the output belt.
const noop=()=>{},radius=.254;
const loader=new Box3();
for(const kind of ['mill','five']){
 const m=unit(kind,1),engine={};
 m.auto=false;
 attendants(m,0,engine,{tenders:new Map(),trays:new Map()},noop);
 for(let i=0;i<=1600;i++){
   engine.attendant.update(loadTime*i/1600);
   loader.expandByObject(engine.attendant.root)
 }
}

// All staffed finishing stations share the same carrier stroke. Test the
// actual operator and Walk barrier without drawing canvas labels or shadows.
const m=unit('mill',2),frame=new Parts(),pallet=new Group(),worker=new Box3();
frame.shadow=frame.sign=noop;
m.route=Array(5).fill('blast');
m.finishing=m.route.map(()=>({staffed:true}));
let barrier;
const stage=finishStage({},m,0,0,0,frame,noop,(_x,z,_w,d)=>{barrier=z+d/2},noop);
for(let i=0;i<=300;i++){
 stage.update(i/300,true,pallet);
 worker.expandByObject(stage.objects.find(o=>o.name==='Machinist'))
}

// Check the end wall plus partial spare bays (shop dimensions are in feet).
for(const kind in catalog)for(const auto of [true,false])for(let extra=0;extra<=20;extra++){
 const p={width:80,depth:40+extra,bays:[{kind,auto}]},z=center(p,0);
 const spots=cellSpots(p,0),mill=kind==='mill'||kind==='five';
 assert.deepEqual(spots.map(s=>s.type),['box',...(mill?['cart']:[]),...(auto?[]:['table'])]);
 const south=p.depth*ft/2;
 for(const [i,s] of spots.entries()){
   const left=s.x-s.w/2,right=s.x+s.w/2,front=s.z-s.d/2,back=s.z+s.d/2;
   assert.equal(s.yaw,Math.PI);
   assert(left>loader.max.x&&left>bounds(p.bays[0]).right+.041);
   assert(right<out-.466-2*radius);
   assert(front>z+Math.max(barrier+2*radius,worker.max.z+radius));
   assert(back<south-.269); // steel post
   assert(right<3.268||left>4.584||back<south-.348-1);
   for(const other of spots.slice(0,i))assert(Math.abs(s.x-other.x)>(s.w+other.w)/2)
 }
 if(mill&&!auto){
   const [,cart,table]=spots;
   if(!extra)assert(cart.x>4.584&&table.x<3.268);
   if(extra>=4)assert(cart.x<table.x&&table.x<4)
 }
}

// Use the most tool-intensive drawing at minimum floor depth, with all
// lanes packing on site. Exercise the widest and narrowest amenity banks.
const plan=initial(),counts=new Set();
plan.bays=[];plan.depth=40;plan.shop.autoWC=false;
for(let n=0;n<=20;n++){
 if(n)assert(insert(plan,unit('turn',n)));
 for(const mode of ['manual','vending']){
   plan.shop.toolCrib=mode;
   const {count}=cribLoad(plan);
   counts.add(count);
   for(const wc of [1,12]){
     plan.shop.wc=wc;
     const rooms=capacity(plan).wc;
     for(let width=80;width<=200;width++){
       plan.width=width;
       const spots=cribSpots(plan),E=width*ft/2,S=plan.depth*ft/2;
       assert.equal(spots.length,count);
       let prior=-S+9.131+amenityShift(plan)+1.945*rooms+1.001;
       for(const s of spots){
         assert.equal(s.h,mode==='manual'?1.98:2.18);
         if(count===1){
           assert.equal(s.yaw,0);
           assert(s.x-s.w/2>.081+4.294/2); // air receiver
           assert(s.x+s.w/2<4.697-1.457/2); // panel
           assert(s.z-s.d/2>-S+.269);
           assert(s.z+s.d/2+1<-S+3.048+2.19-.794-.034); // QC
         }else{
           assert.equal(s.yaw,-Math.PI/2);
           assert(s.x+s.w/2<E-.269&&s.x-s.w/2>out+1.676+.49+1);
           assert(s.z-s.d/2>prior&&s.z+s.d/2<S-.269);
           prior=s.z+s.d/2
         }
       }
     }
   }
 }
}
assert.deepEqual([...counts],[1,2,3,4]);
console.log('Cell tool storage clears operators, finishing stations and exits. Crib banks fit all widths and 0–20 machines.');
