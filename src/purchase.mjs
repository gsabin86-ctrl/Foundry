import {unit,insert,readPlan} from './shop.mjs';
import {machineSize,fitsMachine} from './sizes.mjs';
import {cycleSecond,millTime} from './transfer.mjs';
import {drawing,retime} from './workpieces.mjs';
import {tankFor} from './fluids.mjs';
import {trayLayout} from './tray-layout.mjs';
import {roundStock} from './drive.mjs';
import {machineItems,bookChange} from './career.mjs';
import {cribLoad} from './tooling.mjs';

// Keep the before/after side of the mill's outfeed handoff unchanged.
// A speed change only changes the time spent inside the closed machine.
export function retimeSetup(before,m){
 if(m.size===before.size&&m.highPressure===before.highPressure)return;
 retime(m);
 if(!roundStock(m))m.seconds=Math.min(m.cycle-1e-7,cycleSecond(m,millTime(before)))
}

export function configureMachine(seed,options,copy=false){
 const {size,auto,highPressure,lights,press,packMode,barRobot,autoFill}=options;
 let m=seed;
 if(size!==seed.size){
   if(copy){
     const spec=machineSize({kind:seed.kind,size});
     m={...seed,size,amps:spec.amps,price:spec.price,flow:spec.flow};
     delete m.jawMin;delete m.jawMax
   }else m=unit(seed.kind,seed.id,seed.job,size)
 }
 const q={...m,auto,highPressure,lights,press,packMode,tank:{...(m.tank||tankFor(m)),auto:autoFill}};
 if(options.oil!=null&&options.oil!==m.oil){
   q.oil=options.oil;
   q.fluid=q.oil?.01:.04
 }
 if(roundStock(q))q.barRobot=barRobot;
 if(q.kind==='jet'){Object.assign(q,{press:false,auto:false,highPressure:false,oil:false,fluid:0});q.tank.auto=false}
 if(m.tray&&m.tray.size===trayLayout(m).capacity)q.tray={...m.tray,size:trayLayout(q).capacity};
 return q
}

// Commission on a private copy, including the first tank fill, crib expansion
// and new crew duties. The live plan and its ID sequence stay untouched.
export function purchaseQuote(plan,m,index){
 if(!fitsMachine(m,drawing(m)))return {ok:false,error:'The copied work order needs '+drawing(m).stock+'. Choose a larger machine.'};
 const next=structuredClone(plan);
 if(!insert(next,m,index))return {ok:false,error:'No open bay.'};
 const candidate=readPlan(next),added=candidate.bays[index],items=[];
 machineItems(added,candidate,(key,cost)=>items.push({key,cost}));
 const extra=cribLoad(candidate).cost-cribLoad(plan).cost;
 if(extra)items.push({key:'vending',cost:extra});
 const total=items.reduce((sum,line)=>sum+line.cost,0);
 // bookChange posts to its second argument. Only pass the unbilled copy
 // to the normal edit/undo path when the player confirms.
 const bill=bookChange(plan,candidate);
 return {ok:bill.ok,bill,items,total,next,added}
}
