import {jetService} from './jet-service.mjs';
import {extraKit} from './handling.mjs';
import {trayLayout} from './tray-layout.mjs';
import {emptyTray} from './trays.mjs';
import {machineSize,fitsMachine} from './sizes.mjs';
import {drawing,cycleTimes,retime} from './workpieces.mjs';
import {commission} from './fluids.mjs';
import {sackSize,parts,splitCartons,perCarton} from './shipping.mjs';
import {startup,stockFor,perBar} from './materials.mjs';
import {syncShift} from './shift-roster.mjs';
import {assignCrew} from './personnel.mjs';
import {baseShop,baseCell,withOps,finishCount,finishDefaults} from './ops.mjs';
import {ft,pitch,raw,out,mx,stageX} from './floor.mjs';
// Feet in the plan, metres in the scene. Flow is SCFM on a common 100 psi basis.
export {ft,pitch,raw,out,mx,stageX};
export const catalog={
 swiss:{title:'Swiss lathe',code:'SL',family:'Swiss',color:'#2675df',auto:true,kit:'Bar feeder',manual:'Manually loaded bar magazine'},
 mill:{title:'Vertical mill',code:'VM',family:'Milling',color:'#00988e',auto:false,kit:'Robot & pallet station',manual:'Stock cart & operator'},
 turn:{title:'Turning center',code:'TC',family:'Turning',color:'#5958b9',auto:true,kit:'Automatic bar feeder',manual:'Bar feeder & operator'},
 five:{title:'5-axis mill',code:'MT',family:'Milling',color:'#00988e',auto:true,kit:'Robot & pallet station',manual:'Stock cart & operator'},
 jet:{title:'Waterjet',code:'WJ',family:'Waterjet',color:'#167bb2',auto:false,kit:'Abrasive pump',manual:'Plate cart & operator'}
};
for(const [kind,c] of Object.entries(catalog)){
 const {w,d,h,flow}=machineSize(kind);
 Object.assign(c,{w,d,h,cfm:flow})
}
export const installed=m=>({...catalog[m.kind],...machineSize(m)});
// Sample packages: motor HP, delivered SCFM at 100 psi, three-phase amps.
// The catalog sets all three together. Capacity always uses delivered flow.
export const packages=[
 [5,17,12],[7.5,27,17],[10,38,23],[15,55,35],[20,75,46],[30,111,69],
 [40,152,92],[50,190,115],[75,280,173],[100,380,230],[150,570,345],[200,760,460]
];
export function withCompressor(p,index){
 const unit=packages[index];
 if(!unit)return p;
 const [hp,supply,airAmps]=unit;
 return {...p,hp,supply,shop:{...p.shop,airAmps}}
}
export const rnd=n=>Math.round(n*100)/100;
export const fmt=n=>rnd(n).toLocaleString('en-US');
export const air=m=>rnd(m.flow+(m.auto?m.extra:0)+finishCount(m)*m.finish+(extraKit(m)?.air||0));
export const tag=m=>catalog[m.kind].code+'-'+String(m.id).padStart(2,'0');
export function unit(kind,id,index=0,size){
 const spec=machineSize({kind,size});
 let job=baseCell(kind,index);
 // The two smallest guide bushings take the 1/4 inch pin order.
 if(!fitsMachine({kind,size},drawing({...job,kind})))job=baseCell(kind,1);
 job.cycle=cycleTimes({...job,kind,size:spec.id}).cycle;
 return {...job,kind,id,size:spec.id,flow:spec.flow,amps:spec.amps,price:spec.price,
   auto:catalog[kind].auto,extra:1,post:false,finish:2}
}
// Base for scenarios with separately staffed finishing, saw and QC.
export function productionLayout(){
 const bays=['swiss','swiss','mill','five'].map((k,i)=>unit(k,i+1,i===1?1:0));
 bays[0].post=true;
 bays[0].route=['optical','blast','grind','cmm'];
 bays[1].route=['optical'];bays[1].outside=true;
 bays[2].route=['cmm','deburr'];bays[2].post=true;
 bays[3].route=['grind','coat','optical'];bays[3].post=true;
 for(const m of bays)m.finishing=m.route.map(finishDefaults);
 bays[2].finishing[1].staffed=true;
 bays[3].finishing[0].staffed=true;
 // The example opens at changeover with chips carried over from a previous lot.
 bays.forEach((m,i)=>{m.hopper=[58,19,34,41][i];m.age=[480,140,255,328][i]});
 const p=startup({version:7,retired:0,shop:baseShop(),name:'Main workshop',width:100,depth:100,minDepth:100,grow:true,hp:10,supply:38,other:0,next:5,utilities:[],bays});
 // Prior shift inventory puts the first sack one cut from pickup.
 const s=p.shop,f=s.freight;
 s.phase3=320;s.truck='staffed';bays.forEach(m=>commission(s,m,true));
 [bays[0],bays[2],bays[3]].forEach((m,i)=>{
   const count=[12,8,6][i];
   s.shipping.slots[i]={id:m.id,batch:m.batch++,unitLb:parts(m),count,boxes:splitCartons(count,perCarton(s.shipping,m))};
   s.line.packed+=count;s.processed+=count
 });
 s.qc.people=2;bays[3].inspection='optical';
 bays[2].inspection='cmm';s.shipping.request=true;s.shipping.turn=1;
 Object.assign(bays[0],{press:true,hopper:0,sack:sackSize(s)-.005,seconds:Math.max(0,bays[0].cycle-18)});
 s.line.haul=null;bays[0].stock.local=perBar(bays[0]);bays[0].stock.received+=bays[0].stock.local;
 for(const [g,count] of [3,2,2,1].entries()){
   s.bins[g].kg=[388,321,452,168][g];
   for(let i=0;i<count;i++){
     f.stacks[g].push({grade:g,kg:sackSize(s)});s.bins[g].sealed+=sackSize(s)
   }
 }
 return p
}
// The live demo runs a five-person shift. Keep each machinist's calls
// within their department and let the mill specialist also cover the saw.
export function demoCrew(p){
 const s=p.shop;
 s.support=0;s.qc.people=1;s.line.sharedPacker=true;
 for(const m of p.bays)for(const step of m.finishing)if(step)step.staffed=false;
 const worker=(id,name,skills,at,stations)=>({
   id,name,skills,wage:28,at,stations,home:null,dedicated:false,to:null,walk:0,travel:0
 });
 s.personnel={next:3,served:{},workers:[
   worker(1,'Maya Chen',['mill','five','saw'],s.line.cutTime?'saw':3,[3,'saw']),
   worker(2,'Luis Ruiz',['swiss'],2,[1,2])
 ]};
 assignCrew(p);
 syncShift(p,{});
 return p
}
export const initial=()=>demoCrew(productionLayout());

export function report(p){
 const cells=rnd(p.bays.reduce((v,m)=>v+air(m),0)),load=rnd(p.other+cells);
 return {cells,load,left:rnd(p.supply-load),ratio:load/(p.supply||.0001),fit:packages.find(a=>a[1]>=load),area:p.width*p.depth,slots:Math.floor(p.depth/20)-1-(p.retired||0)}
}
export function removeBay(p,all=false){
 const free=report(p).slots-p.bays.length;
 if(free<1)return 0;
 const count=all?free:1;
 const trim=p.grow&&(!p.shop.career||p.shop.career.mode==='creative')?Math.min(count,Math.floor((p.depth-40)/20)):0;
 p.depth-=trim*20;
 if(p.minDepth)p.minDepth=Math.min(p.minDepth,p.depth);
 p.retired=(p.retired||0)+count-trim;
 return count
}
export function utilityReport(p,u){
 const load=rnd(p.bays.reduce((sum,m)=>sum+u.loads[m.kind],u.base));
 return {load,left:rnd(u.max-load),ratio:load/(u.max||.0001)}
}
export function where(p,kind,target=p.bays.length){
 let lo=p.bays.findIndex(m=>catalog[m.kind].family===catalog[kind].family),hi=lo;
 if(lo<0){
   const splits=[0,...p.bays.map((_,i)=>i+1).filter(i=>i===p.bays.length||catalog[p.bays[i-1].kind].family!==catalog[p.bays[i].kind].family)];
   return splits.reduce((best,i)=>Math.abs(i-target)<=Math.abs(best-target)?i:best,0)
 }
 while(hi<p.bays.length&&catalog[p.bays[hi].kind].family===catalog[kind].family)hi++;
 return Math.max(lo,Math.min(hi,target))
}
const requiredDepth=p=>20*(p.bays.length+2);
export function canInsert(p){
 const need=requiredDepth(p);
 return need<=p.depth||p.grow&&(p.shop.career?.mode??'creative')==='creative'&&need<=420
}
export function insert(p,m,i){
 if(!canInsert(p))return false;
 p.depth=Math.max(p.depth,requiredDepth(p));
 if(p.retired&&p.bays.length>=report(p).slots)p.retired--;
 const stock=stockFor(m,p.shop.line.saw);
 if(m.stock)stock.operator=m.stock.operator;
 const fresh={...m,spares:[],route:[...m.route],finishing:structuredClone(m.finishing||[]),tank:m.tank?{...m.tank}:null,
  guard:'run',id:p.next++,stock,hopper:0,sack:0,chipBuffer:0,chipCarry:0,age:0,waiting:false,done:0,seconds:0,held:0,batch:1,force:false};
 if(m.kind==='swiss'){
   const capacity=trayLayout(m).capacity;
   fresh.tray=emptyTray(Math.min(capacity,m.tray?.size??capacity))
 }
 if(fresh.kind==='jet')fresh.jet=jetService();
 delete fresh.headDoor;delete fresh.conveyor;delete fresh.cart;
 retime(fresh);
 commission(p.shop,fresh);p.bays.splice(where(p,m.kind,i),0,fresh);
 if(p.shop.personnel)assignCrew(p);
 return true
}
export function center(p,i){return -p.depth*ft/2+(i+1.5)*pitch}
export function readPlan(data){
 const bad=()=>{throw Error('Invalid Foundry layout. Check the shop size, equipment and air ratings.')};
 const n=(v,lo,hi,int=false)=>{if(!Number.isFinite(v)||v<lo||v>hi||(int&&!Number.isInteger(v)))bad();return rnd(v)};
 const flag=v=>{if(typeof v!=='boolean')bad();return v};
 if(!data||![1,2,3,4,5,6,7].includes(data.version)||typeof data.name!=='string'||!data.name.trim()||!Array.isArray(data.bays))bad();
 const plan={version:1,name:data.name.trim().slice(0,40),width:n(data.width,80,200,true),depth:n(data.depth,40,420,true),grow:flag(data.grow),hp:n(data.hp,0,2000),supply:n(data.supply,0,9999),other:n(data.other,0,9999),next:n(data.next,1,99999999,true),bays:[]};
 plan.minDepth=Math.min(plan.depth,n(data.minDepth??plan.depth,40,420,true));
 plan.retired=n(data.retired??0,0,Math.floor(plan.depth/20)-1,true);
 if(data.bays.length>report(plan).slots)bad();
 const clean=(v,len)=>{if(typeof v!=='string'||!v.trim()||v.length>len)bad();return v.trim()};
 if(data.utilities!==undefined&&(!Array.isArray(data.utilities)||data.utilities.length>20))bad();
 plan.utilities=(data.utilities||[]).map(u=>{
  if(!u||!u.loads)bad();
  const record={name:clean(u.name,34),unit:clean(u.unit,10),max:n(u.max,0,1e7),base:n(u.base,0,1e7),loads:{}};
  for(const k of Object.keys(catalog))record.loads[k]=n(k==='jet'&&!Object.hasOwn(u.loads,k)?0:u.loads[k],0,1e7);
  return record
 });
 let seen=new Set(),families=new Set(),last='';
 for(const b of data.bays){
   if(!b||typeof b.kind!=="string"||!Object.hasOwn(catalog,b.kind)||seen.has(b.id))bad();
   const family=catalog[b.kind].family;
   if(last!==family&&families.has(family))bad();
   families.add(family);last=family;
   plan.bays.push({kind:b.kind,id:n(b.id,1,plan.next-1,true),auto:flag(b.auto),post:flag(b.post),flow:n(b.flow,0,999),extra:n(b.extra,0,999),finish:n(b.finish,0,999)});
   const m=plan.bays.at(-1),spec=machineSize(b);
   m.size=spec.id;
   if(spec.chuck&&(b.jawMin!==undefined||b.jawMax!==undefined)){
     m.jawMin=n(b.jawMin,0,spec.bar);
     m.jawMax=n(b.jawMax,m.jawMin,spec.bar)
   }
   seen.add(b.id)
 }
 withOps(data,plan,n,flag);
 if(plan.bays.some(m=>!fitsMachine(m,drawing(m))))throw Error('Workpiece exceeds machine or jaw capacity');
 return plan
}
