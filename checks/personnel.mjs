import assert from 'node:assert/strict';
import {productionLayout,initial,insert,readPlan,unit} from '../src/shop.mjs';
import {emptyFloor,sharedCrewFloor} from '../src/shops.mjs';
import {advance,active,capacity} from '../src/ops.mjs';
import {freeCut} from '../src/tending.mjs';
import {barLoaders,hasOperator,stockFor,wages,onShift} from '../src/materials.mjs';
import {eligible,stations,enablePersonnel,disablePersonnel,hire,dismiss,editWorker,assignCrew,
 operatorAt,crewPose,suggestName,crewNeeded} from '../src/personnel.mjs';
import {startCareer,careerStatus} from '../src/career.mjs';

const close=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' vs '+b);
const save=p=>readPlan(JSON.parse(JSON.stringify(p)));
function machine(p,kind,auto=false){
 const id=p.next;
 assert(insert(p,{...unit(kind,id),auto}));
 return p.bays.find(m=>m.id===id)
}
function specimen(saw=true){
 const p=emptyFloor(initial());
 p.shop.line.saw=saw;p.shop.line.attendant=false;p.shop.support=0;
 const m=machine(p,'mill');
 m.stock=stockFor(m,saw,true);m.stock.operator=false;
 if(saw){m.stock.received-=m.stock.local;m.stock.local=0}
 m.target=9;
 enablePersonnel(p);
 return p
}
const millSaw={name:'Taylor Reed',wage:31,skills:['mill','saw'],home:1};
{
 const p=save(sharedCrewFloor()),s=p.shop,[m,swiss]=p.bays;
 const taylor=operatorAt(s,'saw'),maya=operatorAt(s,swiss.id);
 assert.equal(taylor.name,millSaw.name);assert.equal(maya.name,'Maya Chen');
 assert(crewNeeded(p,'saw')&&crewNeeded(p,m.id)&&active(s,swiss));
 advance(p,10/60);
 assert.equal(taylor.to,m.id);assert.equal(maya.at,swiss.id);
 advance(p,20/60);
 assert(active(s,m)&&active(s,swiss));assert.equal(operatorAt(s,m.id),taylor);
 advance(p,60);assert.equal(m.done,m.target);assert.equal(s.line.cutCount,m.target);
 assert.equal(swiss.done,swiss.target);save(p)
}
function oneShift(p){
 const s=p.shop;
 s.shifts=1;s.shiftHours=8;
 return s
}
function who(p,id){return p.shop.personnel.workers.find(w=>w.id===id)}

// A legacy layout keeps its staffing until the player opts into the
// roster. Conversion preserves pay, coverage and paid hours off station.
{
 const p=save(productionLayout()),s=p.shop,old=capacity(p);
 assert.equal(s.personnel,undefined);
 const r=enablePersonnel(p);
 assert.equal(enablePersonnel(p),r);
 assert.equal(r.workers.length,2);
 assert(r.workers.every(w=>w.dedicated&&w.at===w.home));
 assert.equal(new Set(r.workers.map(w=>w.name)).size,2);
 assert.deepEqual([capacity(p).pay,capacity(p).crew],[old.pay,old.crew]);
 assert.deepEqual(save(p).shop.personnel,r);
 s.line.sawWage=21.72;
 const w=hire(p,{name:suggestName(p),wage:32,skills:['swiss','turn','mill','five','saw']});
 assert.equal(capacity(p).pay,old.pay+32);
 assert.equal(capacity(p).roster,old.roster+s.shifts);
 const hourly=wages(p);
 advance(p,60);
 close(s.laborSpent,hourly);
 dismiss(p,w.id);
 assert.equal(wages(p),old.pay);
 disablePersonnel(p);
 assert.equal(s.personnel,undefined);
 assert.equal(wages(p),old.pay);
 s.line.sawWage=24.66;
 enablePersonnel(p);
 assert.equal(operatorAt(s,'saw').wage,25);
 assert.deepEqual(save(p).shop.personnel,s.personnel);
 emptyFloor(p);assert.equal(p.shop.personnel,undefined)
}
// A reserved operator waits for material instead of servicing the saw.
// Cross-train and release that same person. They finish the current
// blank, walk back to their mill and consume the actual saw output.
{
 const p=specimen(),s=p.shop,l=s.line,m=p.bays[0];
 const w=hire(p,{...millSaw,dedicated:true});
 advance(p,3);assert.equal(l.cutCount,0);assert.equal(w.at,m.id);
 assert.equal(crewNeeded(p,m.id),false);assert(crewNeeded(p,'saw'));
 assert(capacity(p).alerts.some(([k])=>k==='personnel'));
 editWorker(p,w.id,{dedicated:false});
 assert.equal(w.to,'saw');assert(!l.attendant&&!hasOperator(s,m));
 assert(!capacity(p).alerts.some(([k])=>k==='personnel'));
 const time=w.travel;
 advance(p,time/120);
 assert(!l.attendant&&!hasOperator(s,m));close(w.walk,time/2);
 const recovered=save(p);
 assert.deepEqual(crewPose(recovered,who(recovered,w.id)),crewPose(p,w));
 const last=crewPose(p,w);
 advance(p,.01/60);
 const now=crewPose(p,w);
 close(Math.hypot(now.x-last.x,now.z-last.z),.0135);
 advance(p,(time/2-.01)/60);
 close(l.cutTime,0);assert.equal(operatorAt(s,'saw'),w);
 const sawSpot=crewPose(p,w);
 assert(Number.isFinite(sawSpot.x));
 let returnTrip=false,onSaw=false,atMill=false,overlap=false;
 for(let j=0;j<1350&&m.done<m.target;j++){
   advance(p,1/60);
   assert(!(l.attendant&&m.stock.operator));
   const onCut=m.seconds>0&&active(s,m);
   if(w.to===m.id&&w.at==='saw')returnTrip=true;
   if(l.cutTime>0){assert.equal(operatorAt(s,'saw'),w);onSaw=true}
   if(onCut&&!freeCut(m)){assert.equal(operatorAt(s,m.id),w);atMill=true}
   if(onCut&&l.cutTime>0)overlap=true;
 }
 assert(returnTrip&&onSaw&&atMill&&overlap);
 assert.equal(l.cutCount,9);assert.equal(m.done,9);assert.equal(m.stock.used,9);
 advance(recovered,30);
 assert.equal(recovered.shop.line.cutCount,9);assert.equal(recovered.bays[0].done,9);
 close(s.laborSpent,wages(p)*s.minutes/60);
 const reloaded=save(p);assert.deepEqual(reloaded.shop.personnel,s.personnel)
}
// Skill and station filters are independent. One machinist can fill
// two automatic magazines but can't load a third or cover a lathe
// family they don't know. The lathe keeps cutting during the handoff.
{
 const p=emptyFloor(initial()),s=p.shop;s.support=0;
 for(const kind of ['swiss','swiss','swiss','turn']){
   const m=machine(p,kind,true),a=m.stock=stockFor(m,false,true);
   a.staged=1;a.round--;a.received-=a.local;a.local=0;a.autoStage=false
 }
 const [a,b,c,d]=p.bays;
 const w=hire(p,{name:'Jamie Park',skills:['swiss'],wage:26,stations:[a.id,b.id]});
 assert.deepEqual(stations(p).filter(t=>eligible(w,t)).map(t=>t.id),[a.id,b.id]);
 assert.equal(w.to,a.id);assert.equal(barLoaders(p).length,0);
 advance(p,(w.travel+5)/60);
 close(a.stock.transfer,.25);assert.equal(operatorAt(s,a.id),w);
 const q=save(p);assert.deepEqual(q.shop.personnel,s.personnel);
 advance(q,1.6);advance(p,1.6);
 assert.equal(w.at,b.id);assert.equal(operatorAt(s,a.id),undefined);
 assert.equal(a.stock.staged,0);assert.equal(b.stock.staged,0);
 assert(a.done>0&&b.done>0);assert.equal(c.stock.local+d.stock.local,0);
 assert.deepEqual(q.bays.map(m=>m.done),p.bays.map(m=>m.done));
 assert.equal(capacity(p).alerts.filter(([k])=>k==='personnel').length,2);
 s.support=1;
 for(let k=0;k<50;k++){
   assert(barLoaders(p).length<=1);advance(p,1/60);
   assert.equal(w.at,b.id)
 }
 assert(c.stock.local&&d.stock.local);
 assert(!capacity(p).alerts.some(([k])=>k==='personnel'))
}
// A journey and all payroll pause at shift end. Transfers carry over
// to the next staffed window without minting a second wage.
{
 const p=specimen(false),s=oneShift(p),m=p.bays[0];
 s.minutes=480-1/60;
 const w=hire(p,millSaw);
 advance(p,4/60);assert(!onShift(s));close(w.walk,1);
 const pose=crewPose(p,w);
 advance(p,10);assert.deepEqual(crewPose(p,w),pose);
 close(s.laborSpent,wages(p)/3600);
 advance(p,1440-s.minutes+3/60);
 close(w.walk,4);assert.equal(m.seconds,0);
 close(s.laborSpent,wages(p)*4/3600);
 advance(p,w.travel/60);assert.equal(m.seconds,0);
 assert.equal(operatorAt(s,m.id),w);
 advance(p,1455-s.minutes);assert.equal(m.seconds,0);
 advance(p,1/60);close(m.seconds,1)
}
// In a mixed crew, a specialist can cover the mill and leave the
// flexible worker available for a second station. Lost positions are
// retired on sale or automation, without firing the person or doubling pay.
{
 const p=specimen(),s=p.shop,m=p.bays[0];
 m.stock.local=2;m.stock.received+=2;
 const specialist=hire(p,{name:'Riley Banks',skills:['mill'],wage:31});
 const flex=hire(p,{...millSaw,home:null});
 assert.equal(specialist.to,m.id);assert.equal(flex.to,'saw');
 advance(p,.5);
 assert.equal(operatorAt(s,m.id),specialist);assert.equal(operatorAt(s,'saw'),flex);
 const q=save(p);
 q.bays[0].auto=true;
 const automated=save(q);
 assert.equal(automated.shop.personnel.workers.length,2);
 assert(!operatorAt(automated.shop,m.id));assert.equal(who(automated,specialist.id).at,null);
 assert.equal(automated.shop.personnel.workers[1].at,'saw');
 const r=specimen(false);
 hire(r,{...millSaw,dedicated:true});
 r.bays=[];
 const removed=save(r).shop.personnel.workers[0];
 assert.deepEqual([removed.home,removed.dedicated,removed.at,removed.to],[null,false,null,null])
}
// Roster inputs, invalid resumes, skill conflicts and Career pay.
{
 const p=specimen(false),s=p.shop;
 const a=hire(p,{...millSaw,dedicated:true});
 assert.throws(()=>hire(p,millSaw),/name/);
 assert.throws(()=>hire(p,{...millSaw,name:'Sage',dedicated:true}),/dedicated/);
 assert.throws(()=>editWorker(p,a.id,{skills:['saw']}),/home/);
 assert.throws(()=>editWorker(p,a.id,{skills:['lathe']}),/skill/);
 assert.throws(()=>editWorker(p,a.id,{name:'<img>'}),/name/);
 assert.throws(()=>editWorker(p,a.id,{wage:151}),/hourly/);
 assert.throws(()=>editWorker(p,a.id,{wage:25.8}),/hourly/);
 assert.throws(()=>dismiss(p,99),/shift/);
 assert.equal(s.personnel.workers.length,1);
 const invalid=structuredClone(p);invalid.shop.personnel.workers[0].walk=Infinity;
 assert.throws(()=>readPlan(invalid));
 dismiss(p,a.id);assignCrew(p);assert(!hasOperator(s,p.bays[0]));
 const r=emptyFloor(initial());startCareer(r,'medium');
 const base=wages(r);
 assert.throws(()=>hire(r,{...millSaw,home:null,wage:14}),/hourly/);
 hire(r,{...millSaw,home:null});advance(r,60);
 close(careerStatus(r).labor,base+millSaw.wage)
}
console.log('PASS · named crew, skills and station limits, shared saw, walks, bar loading, shifts, pay, career, saves and layout changes')
