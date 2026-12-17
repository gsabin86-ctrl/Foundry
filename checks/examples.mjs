import fs from 'node:fs';
import {startCareer,bookChange} from '../src/career.mjs';
import {initial,readPlan,unit,insert} from '../src/shop.mjs';
import {emptyFloor,cartFloor,plateFloor,waterjetFloor,workpieceFloor,sawLoadingFloor,sawPickupFloor,barDeliveryFloor,warehouseFloor,packingFloor,sortingFloor,swissTrayFloor,sharedCrewFloor,nightShiftFloor,automationFloor} from '../src/shops.mjs';
import {orderMaterial,dispatch} from '../src/materials.mjs';
import {blankFlow} from '../src/saw.mjs';
import {advance} from '../src/ops.mjs';
import {schedule,rigSeconds} from '../src/freight.mjs';
import {low,dry} from '../src/fluids.mjs';
import {perCarton} from '../src/shipping.mjs';

function example(p,name){
 p=readPlan(p);p.name=name;
 fs.writeFileSync(name+'.foundry.json',JSON.stringify(p,null,2));
 const q=readPlan(p);advance(q,400);readPlan(q)
}
function beforePickup(p,type,lead){
 const r=p.shop.freight.rig,item=schedule(r).items.find(it=>it.type===type);
 if(!item||item.pick-lead<r.time)throw Error('Missing upcoming '+type+' pickup');
 advance(p,(item.pick-lead-r.time)/rigSeconds);
 if(r!==p.shop.freight.rig||r.time<item.start||r.time>=item.pick)throw Error('Check '+type+' pickup timing')
}
for(const auto of [false,true]){
 const p=plateFloor(auto),m=p.bays[0];
 if(m.done!==12||m.cart.trips||m.conveyor.items.length!==12)throw Error('Check final plate example');
 const q=readPlan(p);advance(q,1);
 if(q.bays[0].cart.from!==2)throw Error('Mill cart did not reach QC');
 example(p,p.name)
}
example(cartFloor(),'Shop carts');
example(swissTrayFloor(),'Swiss trays');
example(swissTrayFloor(false),'Swiss bins');
example(swissTrayFloor(true,0),'Swiss sleeves');
example(automationFloor(),'Mixed automation');
example(nightShiftFloor(),'Lights out');
example(sharedCrewFloor(),'Shared crew');
example(warehouseFloor(),'Blank reserve');
example(packingFloor(),'Outside packing');
example(sortingFloor(),'Hand sorting');
example(sawLoadingFloor(),'Saw loading');
example(waterjetFloor(),'Waterjet - 55100');
example(workpieceFloor(),'Workpiece library');
{
 // A real delivery supplies the 100th sleeve. Open the station to see the
 // last piece trigger sealing, then watch the second box start to fill.
 const p=emptyFloor(initial());p.shop.support=1;insert(p,unit('swiss',1));
 const m=p.bays[0],c=p.shop.shipping;m.every=0;m.stock.autoStage=true;p.shop.qc.people=2;
 orderMaterial(p,m,2,'buy');
 while(m.done<99&&p.shop.minutes<360)advance(p,.25);
 // Wait for QC to release the last sleeve. Cutting time depends on the program.
 while((c.lots[0]?.ready??0)<100&&p.shop.minutes<360)advance(p,1/60);
 if(c.lots[0]?.filled!==99||c.lots[0].ready!==100)throw Error('Check packing demonstration');
 const resumed=readPlan(p);advance(resumed,10);
 const next=resumed.shop.shipping;
 if(next.slots[0]?.boxes[0]!==100||!next.lots[0]?.filled)throw Error('Check first carton transfer and restart');
 example(p,'First full carton')
}
{
 const p=emptyFloor(initial());p.shop.line.saw=true;
 insert(p,unit('mill',1));const m=p.bays[0];
 m.target=22;m.stock.autoStage=true;m.every=0;
 orderMaterial(p,m,1,'saw');
 advance(p,95);
 if(m.done!==19||m.stock.square||m.stock.remnant)throw Error('Check saw stock demonstration');
 example(p,'One length short')
}
{
 const p=sawPickupFloor(),[a,b]=p.bays;
 const f=blankFlow(p,a);
 if(f.stack!==4||f.pickup!==12||f.local!==3||b.stock.cut!==9||!b.stock.local)throw Error('Check saw pickup demonstration');
 example(p,'Saw pickup')
}
{
 const p=initial();
 p.shop.shipping.request=false;p.shop.shipping.auto=false;
 p.bays[0].inspection='optical';p.bays[2].assembly=true;
 const waiting=()=>p.shop.shipping.lots.some(v=>v.id===p.bays[2].id&&v.assembly&&v.hold);
 while(!waiting()&&p.shop.minutes<60)advance(p,.25);
 if(!waiting())throw Error('Check assembly hold demonstration');
 example(p,'Assembly hold')
}
{
 const p=initial();dispatch(p);
 beforePickup(p,'order',.52);
 example(p,'Loading orders')
}
{
 const p=initial();p.shop.shipping.auto=false;p.shop.shipping.request=false;
 p.shop.shipping.limits.deck=15000;p.shop.freight.request=true;
 // Give the scrap truck the first turn before the mill requests a load.
 p.shop.shipping.turn=0;
 dispatch(p);beforePickup(p,'full',.58);
 example(p,'Bin exchange');
 beforePickup(p,'bag',1);
 if(!p.shop.freight.request)throw Error('Expected material left for another truck');
 example(p,'Weight limited pickup');
}
example(barDeliveryFloor(),'Bar delivery');
{
 const p=emptyFloor(initial());
 insert(p,unit('mill',1),0);
 const m=p.bays[0];m.fluid=.12;m.stock.autoStage=true;
 // Supply enough blanks and cartons for a 50-hour run at this cycle time.
 m.target=Math.ceil(50*3600/m.cycle);
 p.shop.line.cartons=Math.ceil(m.target/perCarton(p.shop.shipping,m));
 orderMaterial(p,m,m.target,'machined');
 advance(p,50*60);
 if(!low(m)||dry(m)||m.tank.hours<48)throw Error('Check mixer demonstration');
 example(p,'Mixer check')
}
{
 const p=emptyFloor(initial());
 Object.assign(p.shop,{shifts:1,shiftHours:8,support:1,truck:'staffed'});
 if(!startCareer(p,'hard').ok)throw Error('Check the starter shop budget');
 const next=structuredClone(p);
 insert(next,unit('mill',1),0);
 const m=next.bays[0];
 next.shop.qc.people=2;
 m.stock.autoStage=true;m.inspection='optical';
 orderMaterial(next,m,120,'buy');
 if(!bookChange(p,next).ok)throw Error('Check the machine and material budget');
 advance(next,120);
 example(next,'First shift')
}
