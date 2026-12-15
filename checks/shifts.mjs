import assert from 'node:assert/strict';
import {Scene,HemisphereLight,DirectionalLight,Group,Mesh,MeshBasicMaterial,MeshStandardMaterial} from 'three';
import {hallLighting} from '../src/night.js';
import {initial,insert,unit,readPlan} from '../src/shop.mjs';
import {emptyFloor} from '../src/shops.mjs';
import {stockFor,wages} from '../src/materials.mjs';
import {active,advance,capacity,finishDefaults,runHours} from '../src/ops.mjs';
import {poweredDown,warming,warmRemaining,warmupSeconds} from '../src/shift.mjs';
import {machineState} from '../src/machine-state.mjs';

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' differs from '+b);
function floor(kinds,shifts=1,shiftHours=8){
 const p=emptyFloor(initial());
 Object.assign(p.shop,{shifts,shiftHours});
 for(const kind of kinds)assert(insert(p,unit(kind,p.next)));
 for(const m of p.bays){
   m.stock=stockFor(m,false,true);m.stock.autoStage=false
 }
 return p
}
const snapshot=m=>[m.seconds,m.done,m.stock.used,m.stock.local,m.hopper,m.tank.hours,m.tank.lost];
const status=(s,m,state,reason)=>{
 assert.deepEqual(machineState(s,m),{state,reason});
 assert.equal(active(s,m),state==='production')
};

// An operator, an opted-out automatic cell and an automated lane with
// a staffed station all close. A fully automated Swiss keeps turning.
{
 const p=floor(['mill','five','turn','swiss']),s=p.shop;
 const [manual,staffed,limited,lights]=p.bays;
 // Give the always-on cell one uninterrupted synthetic night-long cycle.
 lights.cycle=86400;
 limited.lights=false;
 staffed.route=['wash'];staffed.finishing=[{...finishDefaults('wash'),staffed:true}];
 const closing=[manual,staffed,limited];
 for(const m of closing){
   status(s,m,'production','Running');
   assert.equal(runHours(s,m),8);
   m.seconds=m.cycle-1.25
 }
 s.minutes=480-1/60;
 advance(p,1/60);
 const paused=closing.map(snapshot);
 for(const m of closing){
   status(s,m,'off','Powered down');
   assert(poweredDown(s,m));near(m.seconds,m.cycle-.25);
   assert.equal(warmRemaining(s,m),0)
 }
 assert(!capacity(p).alerts.some(([k,msg])=>k==='crew'&&msg.includes('Parts washing')));
 staffed.finishing[0].assigned=false;
 assert(capacity(p).alerts.some(([k,msg])=>k==='crew'&&msg.includes('Parts washing')));
 staffed.finishing[0].assigned=true;
 status(s,lights,'production','Lights out');
 lights.headDoor='open';status(s,lights,'alarm','Headstock door open');
 delete lights.headDoor;
 const wage=s.laborSpent;
 advance(p,960);
 near(s.laborSpent,wage);
 near(lights.seconds,960*60+1);
 assert.deepEqual(closing.map(snapshot),paused);
 for(const m of closing){
   status(s,m,'idle','Spindle warm-up');
   assert.equal(warmRemaining(s,m),warmupSeconds);
   assert.equal(runHours(s,m),7.75)
 }
 status(s,lights,'production','Running');assert.equal(runHours(s,lights),24);
 const water=limited.tank.water;
 limited.tank.water=0;
 status(s,limited,'alarm','Coolant needed');
 limited.tank.water=water;
 advance(p,7.5);
 const loaded=readPlan(structuredClone(p)),next=loaded.shop;
 near(warmRemaining(next,loaded.bays[0]),450);
 advance(loaded,0);near(warmRemaining(next,loaded.bays[0]),450);
 advance(loaded,7.5);
 assert.deepEqual(loaded.bays.slice(0,3).map(snapshot),paused);
 near(next.laborSpent-wage,wages(loaded)/4);
 for(const m of loaded.bays){
   assert(!warming(next,m));status(next,m,'production','Running')
 }
 advance(loaded,.25/60);
 for(const m of loaded.bays.slice(0,3)){
   assert.equal(m.done,1);near(m.seconds,0)
 }
}

// Skipping a day and advancing a fraction at a time give the same work.
// A split staffed day only warms up once, after the overnight closure.
for(const [shifts,length] of [[1,8],[1,12],[2,8],[2,12],[3,8]]){
 const p=floor(['mill'],shifts,length),s=p.shop,m=p.bays[0];
 const hours=shifts*length,open=hours===24;
 const start=hours*60-.113;
 s.minutes=start;
 const copy=readPlan(structuredClone(p));
 // Isolate shift coverage from blank replenishment after loading the shop.
 m.cycle=copy.bays[0].cycle=86400;
 advance(copy,1440);
 advance(p,1440-start+.01);
 assert.equal(warming(s,m),!open);
 near(warmRemaining(s,m),open?0:899.4);
 near(runHours(s,m),open?24:hours-.25);
 advance(p,14.98);
 assert.equal(active(s,m),open);
 advance(p,.02);
 assert(active(s,m));
 advance(p,1440+start-s.minutes);
 assert(active(s,m),'Warm-up cannot shorten the end of the shift');
 near(m.tank.hours,runHours(s,m));
 near(copy.bays[0].tank.hours,m.tank.hours);
 near(copy.bays[0].seconds,m.seconds);
 near(copy.shop.laborSpent,s.laborSpent)
}
// The live room uses both lit surfaces and self-lit displays. A shared
// material must fade exactly once and return to its original day color.
{
 const scene=new Scene(),world=new Group(),shop={minutes:479,shifts:1,shiftHours:8};
 const sign=new MeshBasicMaterial({color:0xaaccff}),day=sign.color.clone();
 const lens=new MeshBasicMaterial({color:0x00ff00,userData:{beacon:true}});
 const screen=new MeshStandardMaterial({emissive:0xffffff,emissiveIntensity:2});
 world.add(new Mesh(undefined,[sign,screen,lens]),new Mesh(undefined,sign));
 let bloom;
 const view={scene,world,plan:{shop},dark:true,delta:0,sky:new HemisphereLight(),
   sun:new DirectionalLight(),fill:new DirectionalLight(),el:{classList:{toggle(){}}},
   engines:new Map([[1,{cover:{signal:{night:amount=>{bloom=amount}}}}]])};
 const room=hallLighting(view);
 room.update(true);const intensity=view.sky.intensity;
 shop.minutes=480;view.delta=.5;room.update();near(bloom,.5);
 view.delta=0;room.update();near(bloom,.5);
 view.delta=.5;room.update();near(bloom,1);
 assert(view.sky.intensity<intensity*.2);
 near(lens.color.g,1);near(sign.color.b,day.b*.026);near(screen.emissiveIntensity,.022);
 room.invalidate();room.update();near(sign.color.b,day.b*.026);
 room.studio();near(bloom,0);assert(sign.color.equals(day));
 room.update(true);near(bloom,1);
 shop.minutes=1440;view.delta=1;room.update();
 near(view.sky.intensity,intensity);near(bloom,0);
 assert(sign.color.equals(day));near(screen.emissiveIntensity,2);
 shop.minutes=480;shop.shifts=3;room.update(true);near(bloom,0)
}
console.log('PASS · overnight shutdown, lights-out production, paid 15-minute warm-ups, WIP, saves and all five schedules');
