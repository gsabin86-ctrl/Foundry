import fs from 'node:fs';
import {initial,readPlan,unit,insert} from '../src/shop.mjs';
import {emptyFloor} from '../src/shops.mjs';
import {orderMaterial} from '../src/materials.mjs';
import {dispatch} from '../src/materials.mjs';
import {advance} from '../src/ops.mjs';
import {schedule,rigSeconds} from '../src/freight.mjs';

function example(p,name){
 p=readPlan(p);p.name=name;
 fs.writeFileSync(name+'.foundry.json',JSON.stringify(p,null,2));
 const q=readPlan(p);advance(q,400);readPlan(q)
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
 dispatch(p);const r=p.shop.freight.rig;
 advance(p,(schedule(r).items[0].pick-.58)/rigSeconds);
 example(p,'Bin exchange');
 advance(p,(schedule(r).items.find(it=>it.type==='bag').pick-r.time-1)/rigSeconds);
 example(p,'Weight limited pickup');
}
{
 const p=emptyFloor(initial());
 insert(p,unit('swiss',1,1),0);
 orderMaterial(p,p.bays[0],25,'buy',.25);
 advance(p,3.7);
 example(p,'Bar delivery')
}
{
 const p=emptyFloor(initial());
 insert(p,unit('mill',1),0);
 const m=p.bays[0];m.fluid=.12;m.stock.autoStage=true;
 orderMaterial(p,m,1200,'machined');
 advance(p,50*60);
 example(p,'Mixer check')
}
