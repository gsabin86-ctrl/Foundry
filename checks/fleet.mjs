import assert from 'node:assert/strict';
import {initial,readPlan,insert,unit} from '../src/shop.mjs';
import {emptyFloor} from '../src/shops.mjs';
import {advance} from '../src/ops.mjs';
import {dispatch,shortages} from '../src/materials.mjs';
import {yardBalance,yardZ,doorZ,changeover,sackPath} from '../src/handling.mjs';
import {dueScrap,fleet,schedule,onDeck,rigSeconds,sackYard} from '../src/freight.mjs';
import {payload,pounds} from '../src/shipping.mjs';
import {briquette} from '../src/yard.js';

// Confirm constant downward acceleration and earlier contact as the
// sack fills. The ram's full stroke lasts much longer than free fall.
{
 let previous=Infinity;
 for(const fill of [0,.25,.5,.999]){
   const [a,b,c]=[0,.05,.1].map(t=>briquette(t,fill));
   assert(Math.abs((a.y-2*b.y+c.y)/.05**2+9.81)<1e-8);
   const pile=fill?.62+fill*.507+.07:.538+.107/2;
   const flight=Math.sqrt(2*(a.y-pile-(fill?.107:0))/9.81);
   assert(flight>.24&&flight<.46&&flight<previous);
   previous=flight;
   assert(Math.abs(briquette(flight,fill).x)<1e-8);
   assert(Math.abs(briquette(flight,fill).y-pile-(fill?.107:0))<1e-8);
   assert(briquette(flight+.119,fill).y>=pile-1e-8);
   assert.equal(briquette(flight+.121,fill),null)
 }
}

const blank=()=>emptyFloor(initial());
const reload=p=>readPlan(JSON.parse(JSON.stringify(p)));
function add(p,kind,job=0,press=false){
 const m=unit(kind,p.next,job);m.press=press;
 assert(insert(p,m));return reload(p)
}
{
 let p=blank();
 assert.deepEqual(fleet(p).installed,[]);assert(!sackYard(p));
 p=add(p,'mill');assert.deepEqual(fleet(p).installed,[0]);
 const pos=yardZ(p,0);
 p=add(p,'five',1);assert.deepEqual(fleet(p).installed,[0]);
 p=add(p,'swiss');assert.deepEqual(fleet(p).installed,[0,1]);
 assert.equal(yardZ(p,0),pos);assert.notEqual(yardZ(p,1),pos);
 p.bays=p.bays.filter(m=>m.kind!=='five');p=reload(p);
 assert(!dueScrap(p));
 p.bays=p.bays.filter(m=>m.kind!=='swiss');
 p.shop.bins[0].kg=12;
 p=reload(p);dispatch(p);
 const r=p.shop.freight.rig,path=schedule(r);
 assert.deepEqual(r.returns,[1]);assert.deepEqual(r.grades,[1]);
 assert.equal(onDeck(r),0);assert.equal(path.items.length,1);
 assert(Math.abs(path.items[0].src[1]-(yardZ(p,1)-doorZ(p)))<1e-8);
 assert.equal(payload(r,r.limits).peak,r.limits.bin);
 advance(p,(path.items[0].place+.5)/rigSeconds);
 p=reload(p);
 assert.equal(onDeck(p.shop.freight.rig),r.limits.bin);
 advance(p,80);p=reload(p);
 assert.deepEqual(fleet(p).installed,[0]);assert.equal(p.shop.freight.returned,1);
 assert.equal(p.shop.bins[0].kg,12);assert.equal(p.shop.bins[1].loads,0);
 assert.equal(yardZ(p,0),pos);assert(!dueScrap(p))
}
{
 // A changeover hopper has priority over returning its material bin.
 let p=add(blank(),'mill');
 p.shop.bins[0].kg=50;
 const m=p.bays[0];m.hopper=25;changeover(p.shop,m);m.press=true;
 p=reload(p);assert.equal(p.shop.freight.pads,1);assert(sackYard(p));
 dispatch(p);assert(p.shop.run);assert(!p.shop.freight.rig);
 const before=yardBalance(p,0).total;assert.equal(before,75);
 let seen=false;
 for(let j=0;j<200;j++){
   advance(p,2.5/60);p=reload(p);
   assert.equal(yardBalance(p,0).total,before);
   const r=p.shop.freight.rig;
   if(r){
     seen=true;assert.deepEqual(r.returns,[0]);
     assert.equal(payload(r,r.limits).load,pounds(75)+r.limits.bin);
     assert(!p.shop.run)
   }
 }
 assert(seen);assert.deepEqual(fleet(p).installed,[]);
 assert.equal(p.shop.bins[0].shipped,75);assert.equal(p.shop.freight.returned,1);
 p=add(p,'swiss',1,true);assert.equal(p.shop.freight.pads,2);
 p.bays.pop();p=reload(p);assert.equal(p.shop.freight.pads,1);
 // Removal seals the last partial bag. It goes out even below the pickup threshold.
 p.bays[0].sack=17;changeover(p.shop,p.bays.pop());p=reload(p);
 dispatch(p);
 const sack=p.shop.freight.move,path=sackPath(p,sack);
 advance(p,path.pick+2.20/60);assert(sack.picked&&!sack.clear);
 advance(p,.02/60);assert(sack.clear&&!sack.placed);
 advance(p,120);assert.equal(p.shop.bins[0].bagSales,17);assert(!sackYard(p))
}
{
 // An active bin exchange and a return can share a trip. Only the exchange
 // brings a replacement. A missing driver or an overweight load waits.
 let p=add(add(blank(),'mill'),'swiss');
 p.shop.bins[0].kg=720;p.shop.bins[1].kg=110;
 p.bays=p.bays.filter(m=>m.kind==='mill');p=reload(p);
 const s=p.shop;
 s.line.driver=false;dispatch(p);assert(!s.freight.rig);
 s.line.driver=true;s.shipping.limits.forks=500;dispatch(p);
 assert(!s.freight.rig);assert(shortages(p).some(a=>a[0]==='loads'));
 s.shipping.limits.forks=5500;dispatch(p);
 const r=s.freight.rig,path=schedule(r),manifest=payload(r,r.limits);
 assert.deepEqual(r.grades,[0,1]);assert.deepEqual(r.returns,[1]);
 assert.equal(onDeck(r),r.limits.bin);assert.equal(path.items.length,3);
 for(let j=0;j<200;j++){
   advance(p,2.5/60);
   if(!s.freight.rig)break;
   assert(onDeck(r)<=manifest.peak+.001);
   assert.deepEqual(reload(p).shop.freight.rig.returns,[1])
 }
 assert.deepEqual(fleet(p).installed,[0]);assert.equal(s.freight.visits,1);
 assert.equal(s.shipping.last.load,manifest.load);assert.equal(s.freight.returned,1);
 assert.equal(s.bins[0].shipped,720);assert.equal(s.bins[1].shipped,110)
}
{
 // Legacy data has four balances, but zero physical bins unless required.
 const p=blank(),f=p.shop.freight;
 delete f.binSlots;delete f.returned;delete f.autoPads;
 assert.deepEqual(fleet(reload(p)).installed,[]);
 p.shop.bins[3].kg=6;
 const recovered=reload(p);
 assert.deepEqual(fleet(recovered).retire,[3]);
 advance(recovered,60);assert.equal(recovered.shop.bins[3].shipped,6);
 assert.deepEqual(fleet(recovered).installed,[]);
 recovered.shop.freight.binSlots=[0,0,null,null];assert.throws(()=>reload(recovered))
}
console.log('PASS · shared alloy bins, single-lift returns, changeovers, weight limits, adaptive sack storage and saved trips')
