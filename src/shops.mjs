import {onePerson,newWorker,taskRoster,tasksFor} from './task-catalog.mjs';
import {isOffice,officeKeys} from './office.mjs';
import {sawDemand,sawCapacity,blankBatch} from './saw.mjs';
import {lengthYield} from './workpieces.mjs';
import {readPhases,laneFor} from './conveyor.mjs';
import {switchTransport,cartCapacity} from './carts.mjs';
import {qcDefaults} from './qc.mjs';
import {reserves} from './fluids.mjs';
import {readPlan,initial,productionLayout,demoCrew,unit,insert} from './shop.mjs';
import {newShipping,release,perCarton} from './shipping.mjs';
import {advance,finishDefaults,freshJob} from './ops.mjs';
import {hire} from './personnel.mjs';
import {orderMaterial,switchLot,requestStock,dispatch,lineDefaults,stockFor} from './materials.mjs';
import {newFreight,truckState,defaultBin} from './handling.mjs';

export const shelfKey='foundry-shops-v1';
const seed=()=>({flow:false,chips:true,access:false,air:false});
const entry=(plan,state={})=>({plan,state,history:[],future:[]});
const cameraValue=(value,lo,hi,base)=>Number.isFinite(value)&&value>=lo&&value<=hi?value:base;
export function cameraState(state={}){
 const {target,angle,yaw,scale,layers={},speed,running,fixture}=state;
 return {
   fixture:['box','cart','table','pump','crib','receiving','infeed','vise','pallets','dock'].includes(fixture?.type)?{
     type:fixture.type,id:Number.isSafeInteger(fixture.id)?fixture.id:null,
     unit:Number.isSafeInteger(fixture.unit)?fixture.unit:0
   }:null,
   target:Array.isArray(target)&&target.length===3&&target.every(v=>Number.isFinite(v)&&Math.abs(v)<500)?target.slice():null,
   angle:cameraValue(angle,.15,1.571,.792),yaw:cameraValue(yaw,-10000,10000,.308),scale:cameraValue(scale,.1,150,1),
   tour:Number.isSafeInteger(state.tour)?state.tour:null,
   layers:{...Object.fromEntries(Object.entries(seed()).map(([k,v])=>[k,typeof layers[k]==='boolean'?layers[k]:v])),
     trace:['air','three','single'].includes(layers.trace)?layers.trace:null},
   barTrip:Number.isSafeInteger(state.barTrip)?state.barTrip:null,
   running:running!==false,speed:[1,2,4].includes(speed)?speed:1,
   phases:readPhases(state.phases)
 }
}
export function emptyFloor(p){
 p.retired=0;p.bays=[];p.next=1;
 delete p.shop.personnel;delete p.shop.postStaff;
 Object.assign(p.shop,{toolCrib:'manual',qc:qcDefaults(),fluids:reserves(),archive:[],warehouse:[],minutes:0,laborSpent:0,processed:0,hold:0,vendor:0,enroute:[],shipping:newShipping(),freight:newFreight(),line:{...lineDefaults(),saw:false},...truckState()});
 p.shop.bins.forEach(b=>Object.assign(b,{...defaultBin(),cap:b.cap}));
 return p
}
// Advance real orders through their local stations, then pause as Maya
// takes the first load of three deburred plates toward the inspection room.
export function cartFloor(){
 const p=initial(),s=p.shop;
 p.name='Shop carts';
 switchTransport(p,'cart');
 const [,,mill,five]=p.bays;
 if(!s.personnel.workers.some(w=>w.tasks.includes('cart:'+five.id)))
   s.personnel.workers.find(w=>w.tasks.includes(mill.id)).tasks.push('cart:'+five.id);
 mill.cartBatch=3;five.cartBatch=6;
 mill.target=five.target=240;
 while(s.minutes<35&&mill.cart.elapsed<3&&!mill.cart.trips)advance(p,1/30);
 return p
}
// Start on the final handoff, with the preceding plates already placed
// by the same handler. This runs actual production, including the walk.
export function plateFloor(auto=false){
 const p=emptyFloor(productionLayout());
 p.name=auto?'Robot cart loading':'Operator cart loading';
 p.shop.transport='cart';onePerson(p);
 const route=['wash','optical'];
 insert(p,{...unit('mill',1),auto,route,finishing:route.map(finishDefaults)});
 const m=p.bays[0];m.stock=stockFor(m,false,true);
 const machinist=p.shop.personnel.workers[0];
 machinist.all=false;machinist.tasks=machinist.tasks.filter(k=>k!=='driver'&&k!=='round:1');
 newWorker(p).tasks=['driver','round:1'];
 m.every=0;m.target=cartCapacity(m);
 const pass=laneFor(p,m,0).delivery;
 // Stop just before the final pickup. A person already beside the
 // optical station can skip the entire approach from the mill.
 const pause=(auto?pass.arrive:pass.start)-.35;
 while(p.shop.minutes<100){
   const last=m.conveyor?.items.find(a=>a.n===m.target);
   const left=last?Math.min(.25,pause-last.t):Math.min(12,m.cycle-m.seconds);
   if(left<=1e-6)break;
   advance(p,left/60)
 }
 return p
}
// Brass pin order on the flatbed. The second Swiss is already running
// half-inch stainless, with its own high reserve in the next bay.
export function barDeliveryFloor(){
 const p=emptyFloor(productionLayout());p.name='Swiss bar delivery';
 for(const job of [1,0])insert(p,unit('swiss',p.next,job));
 const [pin,sleeve]=p.bays;
 orderMaterial(p,sleeve,8);advance(p,30);
 requestStock(p,sleeve,2);advance(p,22);
 pin.stock.autoStage=true;
 orderMaterial(p,pin,16);advance(p,2+4.2/60);
 return p
}
// Two finished lots of different plates, four pieces per carton. Run
// the line up to shift handover with the first box at the conveyor stop.
export function sortingFloor(){
 const p=emptyFloor(productionLayout()),s=p.shop,c=s.shipping;
 c.sorter.manual=true;c.sorter.assigned=false;
 for(const [kind,job] of [['mill',0],['five',1]]){
   insert(p,unit(kind,p.next,job));
   const m=p.bays.at(-1);
   m.target=perCarton(c,m)*2;m.stock.autoStage=true;m.every=0;
   orderMaterial(p,m,m.target,'buy')
 }
 advance(p,80);c.sorter.assigned=true;
 p.name='Hand sorting';
 return p
}
// Collect both lots through the normal shop clock. The operator takes
// over at shift handoff as assembly releases the sleeves to the robot.
export function packingFloor(){
 const p=emptyFloor(productionLayout()),s=p.shop;
 p.name='Outside packing';
 insert(p,unit('swiss',1));insert(p,unit('mill',2,1));
 const [lathe,mill]=p.bays;
 lathe.assembly=true;lathe.target=16;mill.outside=true;mill.target=8;
 s.line.packer=false;
 for(const m of p.bays){
   m.stock.autoStage=true;m.every=0;orderMaterial(p,m,m.outside?8:1,'buy')
 }
 advance(p,80);
 s.line.packer=true;release(s.shipping,lathe.id,lathe.batch);
 advance(p,6/60);
 return p
}
// One pin left to complete the first cassette. The second cassette
// leaves short at the end of the same order and shares its carton.
export function swissTrayFloor(auto=true,job=1){
 const p=emptyFloor(productionLayout());
 p.name=!auto?'Swiss bins':job?'Swiss trays':'Swiss sleeves';
 insert(p,unit('swiss',1,job));
 const m=p.bays[0];
 m.auto=auto;m.target=m.tray.size+3;m.every=0;m.outside=true;m.post=true;
 m.route=job?['optical','wash']:['cmm','deburr'];m.finishing=m.route.map(finishDefaults);
 m.stock=stockFor(m,false,true);
 // Let the real route seat every pocket but the last. Only start the
 // next cut once the rail has returned so the first handoff is in view.
 const ready=m.tray.size-1,local=m.stock.local;
 m.stock.autoStage=false;m.stock.local=ready;
 advance(p,ready*(m.cycle+90)/60);
 m.stock.local=local-ready;m.stock.autoStage=true;
 advance(p,(m.cycle-2)/60);
 return p
}
// The Swiss has a second device at its magazine. At the mills, compare
// a robot-tended vise with an operator handing off to a process robot.
export function automationFloor(){
 const p=swissTrayFloor(),swiss=p.bays[0];
 p.name='Mixed automation';p.shop.phase3=350;
 swiss.barRobot=true;swiss.target=500;swiss.stock.staged=3;swiss.stock.round-=3;
 for(const kind of ['mill','five']){
   const m=unit(kind,p.next);
   m.auto=kind==='mill';m.postRobot=true;
   m.route=m.auto?['deburr','optical']:['grind','cmm'];
   m.finishing=m.route.map(finishDefaults);
   if(!m.auto)m.finishing[0].staffed=true;
   insert(p,m);
   const cell=p.bays.find(a=>a.kind===kind);
   cell.stock=stockFor(cell,false,true);
   cell.target=24;cell.seconds=cell.cycle-(m.auto?8.1:12)
 }
 return p
}
// A short, paused demonstration. Leave the two Swiss cells enabled,
// one waiting for its next bar, and run the five-axis route unattended.
export function nightShiftFloor(){
 const p=productionLayout(),s=p.shop,[swiss,waiting,mill,five]=p.bays;
 p.name='Lights out';
 Object.assign(s,{shifts:1,shiftHours:8,minutes:479.7,phase3:400});
 swiss.sack=23;mill.target=five.target=240;
 five.finishing[0].staffed=false;
 waiting.stock.local=0;waiting.stock.round++;waiting.stock.autoStage=false;
 advance(p,.2);
 return p
}

// Two real vendor deliveries. The Swiss specialist stays by the bar
// machine. The floater finishes a blank before walking to the mill.
export function sharedCrewFloor(){
 const p=emptyFloor(productionLayout()),s=p.shop,l=s.line;
 p.name='Shared crew';l.saw=true;l.attendant=false;s.support=0;
 insert(p,unit('mill',p.next));insert(p,{...unit('swiss',p.next),auto:false});
 const [mill,swiss]=p.bays;
 mill.target=9;mill.stock.operator=false;swiss.target=50;
 mill.stock.autoStage=swiss.stock.autoStage=true;
 hire(p,{name:'Taylor Reed',wage:31,skills:['mill','saw'],home:mill.id});
 orderMaterial(p,swiss,1);advance(p,4);
 orderMaterial(p,mill,1);advance(p,4);
 // The first pallet has reached the mill. The driver has backed out
 // of the cross aisle and both the saw and mill now need Taylor.
 while(s.minutes<10&&(!mill.stock.staged||l.haul))advance(p,.25/60);
 return p
}
export function sawLoadingFloor(){
 const p=emptyFloor(productionLayout());p.shop.line.saw=true;p.name='Saw loading';
 insert(p,unit('mill',p.next));
 const [mill]=p.bays;mill.target=57;
 orderMaterial(p,mill,3,'saw');
 // Stop at dispatch so the player can see the whole delivery.
 advance(p,2);dispatch(p);
 return p
}
export function sawPickupFloor(){
 // Use real put-away, cut and shuttle events to set up the two lots.
 const p=emptyFloor(productionLayout());p.shop.line.saw=true;p.name='Saw pickup';
 for(const kind of ['mill','five'])insert(p,unit(kind,p.next));
 const [a,b]=p.bays;a.target=19;b.target=12;
 for(const m of p.bays)orderMaterial(p,m,1,'saw');
 advance(p,120);
 for(const m of [b,a]){
   requestStock(p,m,3);
   while(!m.stock.local&&p.shop.minutes<170)advance(p,.05)
 }
 requestStock(p,a,12);dispatch(p);
 return p
}
// One completed purchased lot, one shortened saw lot. The previous mill
// job left fourteen blanks that fit the repeat order without a purchase.
export function warehouseFloor(){
 const p=emptyFloor(productionLayout());p.name='Blank reserve';p.shop.line.saw=true;
 for(const kind of ['mill','five'])insert(p,unit(kind,p.next));
 const [mill,five]=p.bays;
 mill.target=8;mill.stock.autoStage=true;five.target=19;
 orderMaterial(p,mill,22,'buy');orderMaterial(p,five,1,'saw');
 advance(p,240);
 switchLot(p,mill,mill.material,mill.job,true);freshJob(mill);
 mill.target=14;five.target=10;
 dispatch(p);
 return p
}
// Open on the last teeth of the first wheel. Run the real clock to
// populate both the material counters and the operator's time sheet.
export function waterjetFloor(){
 const p=emptyFloor(productionLayout()),s=p.shop;
 p.name='Waterjet · Index wheel';
 s.transport='cart';s.waterGal=1600;s.qc.people=1;
 insert(p,unit('jet',p.next));
 const m=p.bays[0];
 m.target=12;m.every=0;m.cartBatch=3;m.inspection='optical';
 m.stock=stockFor(m,false,true);m.stock.bought=0;m.stock.received=m.stock.local;
 const {workers:[operator]}=onePerson(p);
 Object.assign(operator,{all:false,at:m.id,tasks:[m.id,'cart:'+m.id]});
 const post=(at,...other)=>Object.assign(newWorker(p),{at,tasks:[at,...other]});
 post('qc:0','round:'+m.id);post('pack:'+m.id);post('driver',...officeKeys);
 advance(p,(m.cycle-40)/60);
 return p
}
// Creative preset for reviewing every program without changing an existing shop.
export function workpieceFloor(){
 const p=emptyFloor(productionLayout()),s=p.shop;
 Object.assign(p,{name:'Workpiece library',depth:260,minDepth:260,hp:30,supply:111});
 Object.assign(s,{phase3:800,airAmps:69,waterGal:600});s.qc.people=3;
 for(const kind of ['swiss','turn','mill','five'])for(let i=0;i<3;i++){
   const m=unit(kind,p.next,i,kind==='turn'&&i===0?'tcTwin':undefined);
   m.inspection=['cmm','optical','direct'][i];
   insert(p,m);
   const v=p.bays.at(-1);
   v.stock=stockFor(v,false,true)
 }
 return p
}
// Update only the uncustomized staffing template of the old starter
// workshop in local storage. Keep production, camera and custom saves.
function restoreLocal(raw){
 const p=readPlan(raw),s=p.shop;
 if(raw.shop?.postStaff||p.name!=='Main workshop'||p.next!==5||
   s.career?.mode&&s.career.mode!=='creative'||s.support!==2||s.qc.people!==2||
   s.truck!=='staffed'||!s.line.driver||!s.line.packer||!s.line.saw||!s.line.attendant||
   s.shipping.sorter.manual||p.bays.length!==4)return p;
 const base=productionLayout(),prior=base.shop;
 if(s.line.sawWage!==prior.line.sawWage||s.line.packWage!==prior.line.packWage||
   s.qc.wage!==prior.qc.wage||s.driver!==prior.driver||s.supervisor!==prior.supervisor)return p;
 // Opening Personnel and saving the previous two default operators
 // didn't necessarily mean the player customized their team.
 if(s.personnel){
   const [mill,saw]=s.personnel.workers;
   if(s.personnel.next!==3||s.personnel.workers.length!==2||
      mill.name!=='Maya Chen'||mill.home!==3||!mill.dedicated||mill.skills.join()!=='mill'||mill.wage!==28||
      saw.name!=='Luis Ruiz'||saw.home!=='saw'||!saw.dedicated||saw.skills.join()!=='saw'||saw.wage!==26)return p
 }
 const same=p.bays.every((m,i)=>{
   const b=base.bays[i];
   return m.id===b.id&&m.kind===b.kind&&m.auto===b.auto&&(m.auto||m.stock.operator)&&m.wage===b.wage&&
    m.outside===b.outside&&m.packMode===b.packMode&&!m.barRobot&&
    m.route.join()===b.route.join()&&JSON.stringify(m.finishing)===JSON.stringify(b.finishing)
 });
 return same?demoCrew(p):p
}
// A new browser and an explicit reset get the same floor and timed shift.
export function defaultDemo(){
 const p=initial(),s=p.shop,[,,mill,five]=p.bays;
 const {workers}=taskRoster(p);
 const [,luis]=workers;
 // Maya and Victor can relieve each other without leaving the mill
 // unattended for an entire saw stroke. The two benches work in parallel.
 const station=(at,tasks,wage)=>Object.assign(newWorker(p,undefined,wage),{at,tasks});
 station('saw',['saw',mill.id,'coolant:'+five.id],s.line.sawWage);
 station('pack:'+mill.id,['pack:'+mill.id,'pack:outside'],s.line.packWage);
 // Keep the relief worker trained on this floor, not future additions.
 const rounds=p.bays.map(m=>'round:'+m.id);
 luis.tasks.push(...rounds.slice(0,2));
 station(rounds[0],tasksFor(p).map(t=>t.key).filter(k=>k!=='driver'&&!isOffice(k)),s.qc.wage);
 station(officeKeys[0],officeKeys.slice(),28);
 // A prior shift cut whole lengths from the existing rack, filling a
 // dock pallet per mill. Count each blank once, including saw inventory.
 for(const m of [mill,five]){
   const a=m.stock,yieldPerLength=lengthYield(m);
   const lengths=Math.min(a.square,Math.floor((sawCapacity+blankBatch-a.cut)/yieldPerLength));
   const blanks=lengths*yieldPerLength;
   a.square-=lengths;a.cut+=blanks-blankBatch;a.staged=blankBatch;
   s.line.cutCount+=blanks;
   const {order}=sawDemand(p,m);
   if(order)orderMaterial(p,m,order)
 }
 s.line.cartons=840;
 dispatch(p);
 return p
}
// Use one local write per save to keep the active index and its shop in sync.
// The undo/redo stacks are session-only and never shared between projects.
export class Shops{
 constructor(storage){
   this.storage=storage;this.active=0;this.rows=[];
   try{
     const book=JSON.parse(storage.getItem(shelfKey));
     if(book?.shops?.length&&Array.isArray(book.shops)){
       this.rows=book.shops.map(q=>entry(restoreLocal(q.plan),cameraState(q.state)));
       // Old builds enabled painted routes automatically, even for camera shortcuts.
       if(!book.cleanFloor)for(const row of this.rows)row.state.layers.flow=false;
       this.active=Number.isInteger(book.active)&&this.rows[book.active]?book.active:0;
       if(Number.isInteger(book.demoIndex))this.demoIndex=book.demoIndex
     }
   }catch{this.recovery=true}
   if(!this.rows.length){
     for(const key of ['foundry-nightshift-layout-v6','foundry-shipping-layout-v6']){
       try{const prev=storage.getItem(key);if(prev){this.rows.push(entry(readPlan(JSON.parse(prev))));break}}catch{}
     }
     if(!this.rows.length)this.rows.push(entry(defaultDemo()))
   }
   // Shops are append-only. Only the original first row can be the demo
   // in a pre-marker save. Never nominate a duplicate or an imported shop.
   this.demoIndex??=this.rows[0].plan.name==='Main workshop'?0:-1;
   if(!this.demo)this.demoIndex=-1
 }
 get current(){return this.rows[this.active]}
 get demo(){
   const row=this.rows[this.demoIndex];
   return row&&(row.plan.shop.career?.mode||'creative')==='creative'?row:null
 }
 resetDemo(plan=defaultDemo()){
   const old=this.demo,fresh=entry(plan,cameraState({running:false}));
   if(old){
     plan.name=old.plan.name;
     fresh.history.push(old.plan)
   }else{
     plan.name=this.unique(plan.name);
     this.demoIndex=this.rows.length
   }
   this.rows[this.demoIndex]=fresh;
   this.active=this.demoIndex
 }
 exportData(){
   return {format:'foundry-shops-v1',cleanFloor:true,active:this.active,demoIndex:this.demoIndex,shops:this.rows.map(({state,plan})=>({plan,state}))}
 }
 importData(raw){
   if(raw?.format!=='foundry-shops-v1')return this.create(raw,{phases:raw?.phases});
   if(!Array.isArray(raw.shops)||!raw.shops.length||!Number.isInteger(raw.active)||!raw.shops[raw.active])throw Error('Invalid collection');
   // Validate the entire backup before adding any layouts.
   const items=raw.shops.map(q=>entry(readPlan(q.plan),cameraState(q.state)));
   const idx=this.rows.length+raw.active;
   items.forEach(q=>{q.plan.name=this.unique(q.plan.name);this.rows.push(q)});
   return idx
 }
 save(plan,state){
   this.current.plan=plan;this.current.state=cameraState(state);
   if(this.recovery)return false;
   try{
     this.storage.setItem(shelfKey,JSON.stringify(this.exportData()));
     return true
   }catch{return false}
 }
 has(name,skip=-1){return this.rows.some((v,i)=>i!==skip&&v.plan.name.trim().toLowerCase()===name.trim().toLowerCase())}
 unique(name){
   name=name.trim().slice(0,40)||'Workshop';
   if(!this.has(name))return name;
   for(let i=2;;i++){
     const suffix=' '+i,candidate=name.slice(0,40-suffix.length)+suffix;
     if(!this.has(candidate))return candidate
   }
 }
 create(plan,state={}){
   const p=readPlan(structuredClone(plan));
   p.name=this.unique(p.name);
   this.rows.push(entry(p,cameraState(state)));
   return this.rows.length-1
 }
}
