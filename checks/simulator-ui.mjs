// Start from the top bar in a populated shop and an empty mobile shop.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {defaultDemo,emptyFloor,shelfKey} from '../src/shops.mjs';
import {center,mx} from '../src/shop.mjs';
import {sizes} from '../src/sizes.mjs';

const {chromium}=createRequire(import.meta.url)('playwright');
const url=process.env.FOUNDRY_URL||new URL('../Foundry.html',import.meta.url).href;
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const library=Object.values(sizes).flat().map(s=>s.id),errors=[];
try{
 for(const mobile of [false,true]){
   const plan=mobile?emptyFloor(defaultDemo()):defaultDemo();
   const state={running:false,speed:2};
   if(!mobile)Object.assign(state,{target:[mx,1.6,center(plan,2)],angle:1.04,yaw:.17,scale:6});
   const viewport=mobile?{width:393,height:810}:{width:1410,height:864};
   const p=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'});
   p.setDefaultTimeout(20000);
   p.on('pageerror',e=>errors.push(e.message));
   p.on('request',r=>{if(r.url().startsWith('https://haasvf2-web.vercel.app/'))errors.push('Unrequested guest simulator')});
   const data=JSON.stringify({active:0,shops:[{plan,state}]});
   await p.addInitScript(({key,data})=>localStorage.setItem(key,data),{key:shelfKey,data});
   await p.goto(url,{waitUntil:'domcontentloaded'});
   const ui=s=>p.locator(s),tap=s=>mobile?ui(s).tap():ui(s).click();
   const save=()=>p.evaluate(key=>{
     window.dispatchEvent(new Event('pagehide'));
     return JSON.parse(localStorage.getItem(key)).shops[0]
   },shelfKey);
   const check=async (value,status='Ready')=>{
     await p.waitForFunction(([value,status])=>document.querySelector('#simMachine')?.value===value&&
       document.querySelector('#millState')?.textContent===status,[value,status]);
     assert.equal(await ui('#millPanel').count(),1);
     assert(!await ui('.cycleConsole').isVisible());
     assert(await ui('.millBar').evaluate(bar=>{
       const r=bar.getBoundingClientRect();
       return r.width>=bar.scrollWidth-1&&[...bar.querySelectorAll('select,button')].every(el=>{
         const b=el.getBoundingClientRect();
         return el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))
       })
     }),'Toolbar must fit and remain clickable after switching to '+value)
   };
   await ui('#shopClock').waitFor();
   if(mobile)await tap('#moreTools');
   else{
     const r=await ui('#scene canvas').boundingBox();
     await p.mouse.click(r.x+r.width/2,r.y+r.height/2);await ui('#operateMill').waitFor()
   }
   assert(await ui('#database + #simulator').isVisible());
   const before=await save();
   await tap('#simulator');
   await check(mobile?'vf2':'cell-3');
   const options=await ui('#simMachine option').evaluateAll(nodes=>nodes.map(o=>o.value));
   assert.deepEqual(options.slice(0,plan.bays.length),plan.bays.map(m=>'cell-'+m.id));
   assert.deepEqual(options.slice(plan.bays.length).sort(),[...library].sort());
   if(mobile){
     await p.setViewportSize({width:320,height:700});
     await check('vf2');
     await tap('#simNext');await check('vf3');
     await tap('#simPrev');await check('vf2');
     await ui('#simMachine').selectOption('wj55100');await check('wj55100');
     await tap('#millManual');await tap('[data-axis=X]');
     const x=+await ui('#millX').innerText();
     await tap('#millPlus');
     await p.waitForFunction(v=>+document.querySelector('#millX').textContent===v+1,x);
     assert.equal(await ui('#jetState').innerText(),'Off');
     await ui('#simMachine').selectOption('tcTwin');await check('tcTwin');
     await tap('#millManual');await tap('[data-axis=W]');await tap('#millMinus');
     await p.waitForFunction(()=>document.querySelector('#millW').textContent==='-1.000');
     await tap('#simNext');await tap('#simPrev');await check('tcTwin','Manual');
     assert.equal(await ui('#millW').innerText(),'-1.000')
   }else{
     await tap('#millMDI');
     const text='G1 X20 F60';
     await ui('#mdiCode').fill(text);await tap('#millRun');
     await p.waitForFunction(()=>+document.querySelector('#millX').textContent>0);
     await tap('#simNext');await check('cell-4');
     await tap('#simPrev');await check('cell-3','Feed hold');
     assert.equal(await ui('#mdiCode').inputValue(),text);
     assert(+await ui('#millX').innerText()>0);
     await ui('#simMachine').selectOption(options[0]);await check(options[0]);
     await tap('#simPrev');await check(options.at(-1));
     await tap('#simNext');await check(options[0]);
     for(const size of library){
       await ui('#simMachine').selectOption(size);await check(size);
       assert.equal(await ui('#vfLaunch').count(),size.startsWith('vf')?1:0);
       await tap('#millRun');await check(size,'Running')
     }
     await ui('#simMachine').selectOption('cell-3');await check('cell-3','Feed hold');
     assert.equal(await ui('#mdiCode').inputValue(),text)
   }
   await tap('#millExit');await ui('#shopClock').waitFor();
   assert.deepEqual(await save(),before,'Practice must leave the shop and view unchanged');
   assert.deepEqual(errors,[]);
   console.log('PASS simulator '+(mobile?'mobile, empty shop and jog retention':'selected machine, library, wraparound and MDI retention'));
   await p.close()
 }
}finally{await browser.close()}
