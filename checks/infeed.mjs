// Optional integration check for the standalone build or FOUNDRY_URL.
// Only the temporary Playwright context receives the sample shop saves.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {advance} from '../src/ops.mjs';
import {stockPath} from '../src/drive.mjs';
import {setupSeconds} from '../src/saw.mjs';

const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1500,height:954},serviceWorkers:'block'});
 page.setDefaultTimeout(14000);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(process.env.FOUNDRY_URL||new URL('../Foundry.html',import.meta.url).href,{waitUntil:'domcontentloaded'});
 const el=s=>page.locator(s),hit=s=>el(s).click();
 const read=()=>page.evaluate(()=>{
   window.dispatchEvent(new Event('pagehide'));
   const {shops,active}=JSON.parse(localStorage.getItem('foundry-shops-v1'));
   return shops[active]
 });
 async function camera(type,button){
   await el('#blankWatch').waitFor();
   await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true)))));
   const {state:{fixture,target,yaw,angle,scale,running}}=await read();
   assert.equal(fixture?.type,type);
   assert.equal(fixture.id,1);
   assert.equal(await el(button).getAttribute('aria-pressed'),'true');
   assert.equal(running,false);
   assert.equal(await el('#toggle').getAttribute('title'),'Resume motion');
   assert.equal(await el('#liftHUD.tracking').count(),0);
   return {target,yaw,angle,scale}
 }
 async function counts(ordered,forks,rack,infeed,left,cut){
   const actual=await el('#blankCounts span').evaluateAll(rows=>Object.fromEntries(
     rows.map(row=>[row.lastChild.textContent,Number(row.querySelector('b').textContent)])));
   assert.deepEqual(actual,{Ordered:ordered,Forks:forks,Rack:rack,Infeed:infeed,'Cuts left':left,Cut:cut,'At mill':0})
 }

 await hit('#project');await hit('#newShop');
 await el('#startWith').selectOption('loading');await el('#newAmps').fill('200');
 await hit('#modalActions .primary');
 const infeed=()=>camera('infeed','#watchSaw');
 const anchor=await infeed(),start=await read(),p=start.plan;
 assert.equal(p.shop.minutes,2);assert.equal(p.shop.line.haul.time,0);
 assert.equal(p.bays[0].target,57);
 await counts(3,0,0,0,0,0);
 await hit('#watchVise');await hit('#plus');
 const jaws=await camera('vise','#watchVise');
 assert(jaws.scale>anchor.scale);
 await page.reload({waitUntil:'domcontentloaded'});
 assert.deepEqual(await camera('vise','#watchVise'),jaws);
 await hit('#watchSaw');assert.deepEqual(await infeed(),anchor);
 await hit('#watchOrigin');await camera('pallets','#watchOrigin');
 await hit('#watchDock');await camera('dock','#watchDock');
 await hit('#watchClose');
 await hit('[data-system=stock]');await hit('#sawSetup');await hit('#viewSaw');
 assert.deepEqual(await infeed(),anchor);
 console.log('PASS paused saw loading preset, saved jaw view, pallets, mill dock and Receiving navigation');

 // Sample the real dispatch at specific shop times, independent of frame
 // rate. Each checkpoint reopens the same paused infeed camera.
 const trip=stockPath(p,p.shop.line.haul);
 const samples=[
   [trip.pick+.01,[0,3,0,0,0,0]],
   [trip.drop+.01,[0,0,3,0,0,0]],
   [trip.duration+10/60,[0,0,2,1,19,0],/^Rolling to jaws/],
   [trip.duration+(setupSeconds+17)/60,[0,0,2,1,19,0],/^Cutting/],
   [trip.duration+(setupSeconds+35)/60,[0,0,2,1,18,1]]
 ];
 const shops=samples.map(([minutes],i)=>{
   const copy=structuredClone(start);
   copy.plan.name='Saw checkpoint '+i;
   advance(copy.plan,minutes);
   return copy
 });
 await page.addInitScript(({url,shops})=>{
   if(location.href===url)localStorage.setItem('foundry-shops-v1',JSON.stringify({active:0,shops}))
 },{url:page.url(),shops});
 await page.reload({waitUntil:'domcontentloaded'});
 for(const [i,[,expected,phase]] of samples.entries()){
   if(i){await hit('#project');await hit('[data-shop="'+i+'"]')}
   assert.deepEqual(await infeed(),anchor);
   await counts(...expected);
   if(phase)assert.match(await el('#blankPhase').innerText(),phase)
 }
 await hit('#shopClock');await el('#skip').selectOption('60');await hit('#modalActions .primary');
 assert.deepEqual(await infeed(),anchor,'Advancing the saw must not start following the lift');
 await counts(0,0,0,0,0,57);
 assert.deepEqual(errors,[]);
 console.log('PASS exact fork, rack and infeed counts, first cut and all 57 blanks with a steady camera')
}finally{await browser.close()}
