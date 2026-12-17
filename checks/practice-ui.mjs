// With Playwright installed, exercise each practice panel in an isolated profile.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {defaultDemo,shelfKey} from '../src/shops.mjs';
import {unit,insert,tag} from '../src/shop.mjs';

const {chromium}=createRequire(import.meta.url)('playwright');
const url=process.env.FOUNDRY_URL||new URL('../Foundry.html',import.meta.url).href;
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const errors=[],shop=defaultDemo();
try{
 for(const size of ['tc8','tcTwin'])insert(shop,unit('turn',shop.next,0,size));
 insert(shop,unit('jet',shop.next));
 const p=await browser.newPage({viewport:{width:1410,height:864},serviceWorkers:'block'});
 p.setDefaultTimeout(20000);
 p.on('pageerror',e=>errors.push(e.message));
 const data=JSON.stringify({active:0,shops:[{plan:shop,state:{running:false}}]});
 await p.addInitScript(({key,data})=>{if(window===top)localStorage.setItem(key,data)},{key:shelfKey,data});
 await p.goto(url,{waitUntil:'domcontentloaded'});
 const ui=s=>p.locator(s),tap=s=>ui(s).click(),text=s=>ui(s).textContent();
 const until=(s,value)=>p.waitForFunction(([s,value])=>document.querySelector(s)?.textContent===value,[s,value]);
 const visible=async s=>{
   const box=await ui(s).boundingBox();
   assert(box&&box.y>0&&box.y+box.height<=p.viewportSize().height,s+' outside viewport')
 };
 await ui('#shopClock').waitFor();
 const clock=await text('#shopClock');
 for(const [id,axes] of [[4,'X Y Z B C'],[3,'X Y Z'],[5,'X Z'],[6,'X Z X2 Z2 W'],[7,'X Y Z'],[1,'X1 Y1 Z1 X2 Y2 Z2']]){
   await tap('#cycles');
   const opts=await ui('#cycleSelect option').allTextContents();
   const index=opts.findIndex(o=>o.startsWith(tag(shop.bays.find(m=>m.id===id))));
   assert(index>=0);
   await ui('#cycleSelect').selectOption(String(index));
   if(id===7){
     await until('#cycleOperate','Operate waterjet');
     await tap('#cycleModes button:has-text("Nozzle")');
     await tap('#cycleChapters button:has-text("Profile")');
     await p.waitForFunction(()=>document.querySelector('#cycleStock').textContent.includes('Jet on'));
     await tap('#cycleModes button:has-text("Machine")')
   }
   await tap('#cycleOperate');
   await until('#millState','Ready');
   assert.equal(await ui('#vfLaunch').count(),id===3?1:0);
   if(id===1)await p.setViewportSize({width:393,height:810});
   await tap('#millManual');
   await until('#millState','Manual');
   assert.deepEqual(await ui('[data-axis]').allTextContents(),axes.split(' '));
   assert.deepEqual(await ui('[data-home]').allTextContents(),[...axes.split(' '),'All']);
   await visible('#millPark');
   if(id===7){
     assert.equal(await ui('#millSpin,#millRPM,#millChange').count(),0);
     await tap('#millWide');await tap('#millCut');
     await until('#jetState','Off')
   }
   if(id===4){
     await tap('[data-step="10"]');
     for(const a of ['B','C']){
       await tap('[data-axis='+a+']');await tap('#millPlus');
       await until('#mill'+a,'10.000°')
     }
     await tap('[data-home=B]');
     await until('#millB','0.000°');await until('#millState','Manual');
     assert.equal(await text('#millC'),'10.000°')
   }
   await tap('#millMDI');
   await ui('#mdiCode').fill((id===7?'G21':'S500 M3')+'\nG0 X999999');
   await tap('#millRun');
   await p.waitForFunction(()=>document.querySelector('#mdiMessage').textContent.startsWith('Line 2'));
   assert.equal(await text('#millState'),'Ready');
   if(id===7)assert.equal(await text('#jetState'),'Off');
   else assert.equal(await text('#millRPM'),'0');
   await ui('#mdiCode').fill('');await tap('#mdiExample');await tap('#mdiCheck');
   await p.waitForFunction(()=>document.querySelector('#mdiMessage').textContent.startsWith('Checked'));
   await visible('#millRun');
   if(id===4){
     await tap('#millRun');await until('#millState','Complete');
     await until('#millC','0.000°');
     await ui('#mdiCode').fill('G1 X10 F60\nG28 X');
     await tap('#millRun');await until('#millState','Running');await tap('#millHold');
     await until('#millState','Feed hold');
     const x=await text('#millX');
     await tap('#millReset');await until('#millState','Ready');
     assert.equal(await text('#millX'),x)
   }else{
     await tap('#millSingle');await tap('#millRun');
     await until('#millState','Block stop');
     await tap('#millReset');await until('#millState','Ready')
   }
   await tap('#millExit');await ui('#shopClock').waitFor();
   assert.equal(await text('#shopClock'),clock)
 }
 assert.deepEqual(errors,[]);
 console.log('PASS all practice panels, axis controls, MDI examples, line rejection, hold/reset, mobile and shop clock')
}finally{await browser.close()}
