import fs from 'node:fs';
import {startCareer,bookChange} from '../src/career.mjs';
import {initial,readPlan,unit,insert} from '../src/shop.mjs';
import {emptyFloor,workpieceFloor,sawLoadingFloor,sawPickupFloor,barDeliveryFloor,warehouseFloor,packingFloor,sortingFloor} from '../src/shops.mjs';
import {orderMaterial,dispatch} from '../src/materials.mjs';
import {blankFlow} from '../src/saw.mjs';
import {advance} from '../src/ops.mjs';
import {schedule,rigSeconds} from '../src/freight.mjs';

function example(p,name){
 p=readPlan(p);p.name=name;
 fs.writeFileSync(name+'.foundry.json',JSON.stringify(p,null,2));
 const q=readPlan(p);advance(q,400);readPlan(q)
}
example(warehouseFloor(),'Blank reserve');
example(packingFloor(),'Outside packing');
example(sortingFloor(),'Hand sorting');
example(sawLoadingFloor(),'Saw loading');
example(workpieceFloor(),'Workpiece library');
{
 // A real delivery supplies the 100th sleeve. Open the station to see the
 // last piece trigger sealing, then watch the second box start to fill.
 const p=emptyFloor(initial());insert(p,unit('swiss',1));
 const m=p.bays[0];m.every=0;m.stock.autoStage=true;p.shop.qc.people=2;
 orderMaterial(p,m,2,'buy');
 while(m.done<99&&p.shop.minutes<360)advance(p,.25);
 advance(p,.6);
 if(p.shop.shipping.lots[0]?.filled!==99)throw Error('Check packing demonstration');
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
 advance(p,6.4);
 example(p,'Assembly hold')
}
{
 const p=initial();dispatch(p);
 const r=p.shop.freight.rig;
 advance(p,(schedule(r).items[0].pick-.52)/rigSeconds);
 example(p,'Loading orders')
}
{
 const p=initial();p.shop.shipping.auto=false;p.shop.shipping.request=false;
 p.shop.shipping.limits.deck=15000;p.shop.freight.request=true;
 // Give the scrap truck the first turn before the mill requests a load.
 p.shop.shipping.turn=0;
 dispatch(p);const r=p.shop.freight.rig;
 advance(p,(schedule(r).items[0].pick-.58)/rigSeconds);
 example(p,'Bin exchange');
 advance(p,(schedule(r).items.find(it=>it.type==='bag').pick-r.time-1)/rigSeconds);
 example(p,'Weight limited pickup');
}
example(barDeliveryFloor(),'Bar delivery');
{
 const p=emptyFloor(initial());
 insert(p,unit('mill',1),0);
 const m=p.bays[0];m.fluid=.12;m.stock.autoStage=true;
 orderMaterial(p,m,1200,'machined');
 advance(p,50*60);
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
