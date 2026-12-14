import fs from 'node:fs';
import {initial,readPlan} from '../src/shop.mjs';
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
