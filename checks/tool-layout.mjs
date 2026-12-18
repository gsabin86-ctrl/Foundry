import assert from 'node:assert/strict';
import {Box3,Group,Vector3} from 'three';
import {initial,insert,unit,catalog,ft,center,out,mx} from '../src/shop.mjs';
import {airX,airZ,drums} from '../src/amenities.js';
import {stockPath} from '../src/drive.mjs';
import {doorZ,gap} from '../src/handling.mjs';
import {cribLoad} from '../src/tooling.mjs';
import {cellSpots,cribSpots,receivingCounter,cribBay} from '../src/tool-layout.mjs';
import {maxStages} from '../src/floor.mjs';
import {bounds} from '../src/cells.js';
import {attendants} from '../src/attend.js';
import {loadTime} from '../src/transfer.mjs';
import {finishStage} from '../src/finish-line.js';
import {syncShift,workerFor} from '../src/shift-roster.mjs';
import {Parts} from '../src/models.js';
import {person} from '../src/people.js';
import {placeTools,showTools,closeTools} from '../src/tool-stations.js';
import {measuringTable,handGage} from '../src/quality-tools.js';
import {sampleBench} from '../src/quality.js';
import {workpiece,fixture} from '../src/inspection.js';
import {gaugeTable} from '../src/tool-furniture.js';
import {sampleX} from '../src/cart-floor.mjs';
import {pumpBounds} from '../src/pump-layout.mjs';
import {features,seat,top as partTop} from '../src/probing.mjs';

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
const staffed=initial(),m=staffed.bays.find(m=>m.kind==='mill');
const frame=new Parts(),pallet=new Group(),worker=new Box3();
frame.shadow=frame.sign=noop;
m.route=Array(maxStages(m)).fill('blast');
m.finishing=m.route.map(()=>({staffed:true,assigned:true,wage:26}));
syncShift(staffed);
let barrier;
const stage=finishStage(staffed,m,0,0,0,frame,noop,(_x,z,_w,d)=>{barrier=z+d/2},noop);
const finisher=workerFor(staffed,'finish:'+m.id+':0');
assert(finisher);
for(let i=0;i<=300;i++){
 stage.update(i/300,pallet);
 const rig=stage.objects.find(o=>o.userData.workerId===finisher.id);
 assert(rig?.visible);
 worker.expandByObject(rig)
}
staffed.shop.shifts=1;staffed.shop.minutes=18*60;
assert.equal(stage.update(.5,pallet).stage,'Off shift');
assert(!stage.objects.some(o=>o.visible&&o.userData.workerId!=null));
staffed.shop.minutes=0;m.finishing[0].assigned=false;syncShift(staffed);
assert.equal(stage.update(.5,pallet).stage,'Operator needed');
assert(!stage.objects.some(o=>o.visible&&o.userData.workerId!=null));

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

// Even a 20-lathe floor keeps every unit at the receiving door.
// Preserve a metre in front of open drawers and both pallet approaches.
const plan=initial(),counts=new Set(),travel=.244;
plan.bays=[];plan.depth=40;
for(let n=0;n<=20;n++){
 if(n)assert(insert(plan,unit('turn',n)));
 for(const mode of ['manual','vending']){
   plan.shop.toolCrib=mode;
   const {count}=cribLoad(plan);
   counts.add(count);
   for(let width=80;width<=200;width++){
     plan.width=width;
     const spots=cribSpots(plan),north=-plan.depth*ft/2,counter=receivingCounter(plan);
     assert.equal(spots.length,count);
     const z=doorZ(plan)-3.686;
     let prior=-width*ft/2+.81;
     for(const s of spots){
       assert.equal(s.h,mode==='manual'?1.98:2.18);
       assert.equal(s.yaw,0);
       assert(s.w>=1.2-1e-6&&s.w<=1.5);
       assert(s.x-s.w/2>prior&&s.x+s.w/2<drums.x-drums.length/2);
       assert(s.z-s.d/2>north+.364); // steel column base
       assert(s.z+s.d/2+travel+1<z);
       assert(s.z+s.d/2+travel<z+drums.bays[0].offset-.628);
       prior=s.x+s.w/2
     }
     assert(counter.z-counter.d/2>z+drums.bays[1].offset+.628);
     assert(counter.z+counter.d/2<doorZ(plan)-1.11);
     assert(counter.x-counter.w/2> -8.15+1.11);
     assert.equal(counter.yaw,Math.PI)
   }
 }
}
assert.deepEqual([...counts],[1,2,3,4]);
assert(drums.x+1.134+.075<airX-2.117); // mixer and air skid
assert(airX+2.177<4.697-1.457/2); // electrical panel
assert(airZ+1.659/2+1<3.048+2.19-.794-.034); // staffed QC room

// Sweep the stock lift as it comes through the west doorway and turns
// to its first shelf. Project oriented load corners against a conservative
// continuous wall of open drawers. Include both dunnage and 12 ft bars.
const floor=initial(),bench=receivingCounter(floor);
const limit=cribSpots(floor)[0].z+.41+travel,top=bench.z-bench.d/2,bottom=bench.z+bench.d/2;
const west=bench.x-bench.w/2,east=bench.x+bench.w/2;
for(let width=80;width<=200;width++){
 floor.width=width;
 const route=stockPath(floor,{source:'inbound',id:floor.bays[0].id});
 for(let i=0;i<=1600;i++){
   const t=route.duration*i/1600,{x,z,a}=route.at(t);
   const cos=Math.cos(a),sin=Math.sin(a);
   function envelope(lo,hi,r){
     const d=(lo+hi)/2,h=(hi-lo)/2;
     const X=x+d*cos,Z=z+d*sin;
     const dx=Math.abs(h*cos)+Math.abs(r*sin),dz=Math.abs(h*sin)+Math.abs(r*cos);
     if(X+dx>=cribBay.left&&Z-dz<=limit){
       // The nearest corner of the swept load can miss the wall even
       // when the axis-aligned bounds intersect. Check the two local axes.
       const cx=cribBay.left+cribBay.span/2-X,cz=(limit-floor.depth*ft/2)/2-Z;
       const sx=cribBay.span/2,sz=(limit+floor.depth*ft/2)/2;
       assert(Math.abs(cx*cos+cz*sin)>h+sx*Math.abs(cos)+sz*Math.abs(sin)
         ||Math.abs(cz*cos-cx*sin)>r+sx*Math.abs(sin)+sz*Math.abs(cos))
     }
     assert(X+dx<west||X-dx>east||Z+dz<top||Z-dz>bottom)
   }
   envelope(-1.255,.652,.63);
   envelope(.62,1.9,.36);
   if(t>=route.pick&&t<=route.drop)envelope(gap-.537,gap+.537,1.829)
 }
}
// Test the actual carts and their mounted instruments, including the offset
// used when the final QC table is batched into the room's furniture.
const nav={toolNav:{},toolPlace:{},toolPrev:{},toolNext:{}};
globalThis.document={documentElement:{dataset:{}},getElementById:id=>nav[id],
 createElement:()=>({getContext:()=>({fillRect:noop,fillText:noop,createRadialGradient:()=>({addColorStop:noop})})})};
function plate(root,top){
 const box=name=>new Box3().setFromObject(root.getObjectByName(name),true);
 assert(Math.abs(box('Granite surface plate').max.y-top)<1e-6);
 assert(Math.abs(box('Height gauge foot').min.y-top)<1e-6);
 assert(box('Height gauge LCD').min.y>top+.1);
 assert.equal(root.getObjectByName('Corner gussets').count,8)
}
const lab=new Parts();measuringTable(lab,5,-10);plate(lab.done(),seat);

// The sampling station faces the aisle in either shop layout. The same
// locator must fit all loose parts at the hand caliper's datum.
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' vs '+b);
for(const transport of ['cart','belt','local'])for(const kind in catalog)for(let job=0;job<3;job++){
 const m=unit(kind,1,job),shape=features(m),b=new Parts();
 const local=transport==='local',level=local?.9765:seat;
 const x=sampleX({shop:{transport}}),z=-3.048,yaw=local?Math.PI:transport==='cart'?0:Math.PI/2;
 const table=local?gaugeTable(m):sampleBench(b,m,x,z,yaw);
 if(local){
   const rest=fixture(m,level-seat);
   rest.position.set(0,level,-.078);table.add(rest);
   table.position.set(x,0,z-.078);table.rotation.y=yaw;b.root.add(table)
 }
 assert.equal(table.parent,b.root);
 near(table.rotation.y,yaw);
 const envelope=new Box3().setFromObject(table,true);
 const w=local?.5:.376,d=local?.285:.443;
 assert(envelope.min.y>=-1e-6&&envelope.max.y<=level+.55);
 assert(envelope.min.x>=x-w-1e-6&&envelope.max.x<=x+w+1e-6);
 assert(envelope.min.z>=table.position.z-d-1e-6&&envelope.max.z<=table.position.z+d+1e-6);
 plate(table,level);
 const box=name=>new Box3().setFromObject(table.getObjectByName(name),true);
 const slab=box('Granite surface plate'),foot=box('Height gauge foot'),rest=box('Process locator');
 near(rest.min.y,level);
 assert(!foot.intersectsBox(rest));
 for(const axis of ['x','z'])assert(foot.min[axis]>=slab.min[axis]&&foot.max[axis]<=slab.max[axis]);
 const part=workpiece(m);
 part.position.set(x,seat,z);part.rotation.y=yaw;
 const stock=new Box3().setFromObject(part,true);
 near(rest.max.y,stock.min.y);near(stock.max.y,seat+partTop);
 const datum=table.getObjectByName('Process locator').getWorldPosition(new Vector3());
 near(datum.x,x);near(datum.z,z);

 // Check individual instances, since one mesh batches both the frame
 // and the height gauge on opposite sides of the moving caliper.
 const obstacles=[];
 table.traverse(o=>{
   if(!o.isMesh)return;
   if(!o.isInstancedMesh){obstacles.push(new Box3().setFromObject(o,true));return}
   const mat=o.matrix.clone();
   for(let i=0;i<o.count;i++){
     o.getMatrixAt(i,mat);
     obstacles.push(o.geometry.boundingBox.clone().applyMatrix4(mat.premultiply(o.matrixWorld)))
   }
 });
 const gage=handGage(),operator=person(0),inspector=operator.root,width=shape.measure*shape.scale;
 const slide=gage.tool.children.find(o=>o.isGroup);
 inspector.position.set(x,0,z);inspector.rotation.y=yaw;inspector.translateZ(.704);
 inspector.add(gage.tool);inspector.updateMatrixWorld();
 for(let i=0;i<=100;i++){
   gage.pose(operator,width,i/100,i/4,{jawDepth:shape.depth});
   // Each hand follows its own jaw, including through the opening stroke.
   // The fixed end settles on the left face before the slider seats.
   for(const [index,jaw] of [[3,gage.tool],[10,slide]]){
     const hand=inspector.children[index].getWorldPosition(new Vector3());
     near(hand.distanceTo(jaw.getWorldPosition(new Vector3())),0)
   }
   if(i>=46&&i<=59)near(gage.tool.position.x,-width/2);
   if(i===46||i===59)assert(slide.position.x*gage.tool.scale.x>width);
   const sweep=new Box3().setFromObject(gage.tool,true);
   assert(!obstacles.some(v=>v.intersectsBox(sweep)),[transport,kind,job,i].join(' '));
   if(i===50){
     const a=gage.tool.getWorldPosition(new Vector3()),d=slide.getWorldPosition(new Vector3());
     near(a.distanceTo(d),width);near((a.x+d.x)/2,x);near((a.z+d.z)/2,z);
     near(sweep.min.y,stock.max.y-shape.depth)
   }
 }
}
for(const press of [false,true]){
 const plan=initial(),machine=plan.bays[0];
 Object.assign(machine,{press,auto:false,highPressure:true});
 const walls=[],tooling=placeTools(plan,noop,(...w)=>walls.push(w));
 const fixtures=tooling.machines.get(machine.id);
 const table=fixtures.find(v=>v.type==='table'),pump=fixtures.find(v=>v.type==='pump');
 const bounds=new Box3().setFromObject(table.root,true);
 plate(table.root,.9765);
 assert(bounds.min.y>=-1e-6&&bounds.max.y<=table.h);
 assert(bounds.min.x>=table.x-table.w/2&&bounds.max.x<=table.x+table.w/2);
 assert(bounds.min.z>=table.z-table.d/2&&bounds.max.z<=table.z+table.d/2);
 assert.deepEqual(walls.filter(w=>w[5]==='tools:'+machine.id).map(w=>w[6]),
   fixtures.filter(spot=>spot.type==='box'||spot.type==='cart').map(spot=>spot.title));
 assert.equal(walls.find(w=>w[5]==='sample:'+machine.id)[6],table.title);
 const offset=pumpBounds(machine);
 assert.equal(pump.x,mx+offset.x);assert.equal(pump.z,center(plan,0)+offset.z);
 let lens;
 const view={plan,tooling,renderer:{shadowMap:{}},width:1200,height:900,frameArea:(...args)=>lens=args};
 showTools(view,machine.id,'pump');
 assert.equal(view.toolShot.spot,pump);
 assert.equal(lens[4],.54);assert.equal(lens[5],Math.PI+.38);
 nav.toolPrev.onclick();assert.equal(view.toolShot.spot,table);
 nav.toolNext.onclick();assert.equal(view.toolShot.spot,pump);
 closeTools(view);assert(nav.toolNav.hidden)
}
delete globalThis.document;
console.log('Inspection carts, 45 sample bench checks, pump cameras, receiving cribs, full forklift turn and pallet access checked.');
