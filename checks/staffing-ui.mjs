// Exercise the shipped controls in a disposable browser profile.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try{
 const url=process.env.FOUNDRY_URL||new URL('../Foundry.html',import.meta.url).href;
 const page=await browser.newPage({viewport:{width:1440,height:960},serviceWorkers:'block'});
 page.setDefaultTimeout(16000);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const el=id=>page.locator(id),hit=id=>el(id).click();
 const frame=()=>page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true)))));
 const read=()=>page.evaluate(()=>{
   window.dispatchEvent(new Event('pagehide'));
   const {shops,active}=JSON.parse(localStorage.getItem('foundry-shops-v1'));
   return shops[active].plan
 });
 await page.goto(url,{waitUntil:'domcontentloaded'});
 await hit('#toggle');assert(await el('#error').isHidden());

 const show=id=>el(id).isVisible();
 const submit=()=>hit('#modalActions .primary');
 const openPeople=()=>hit('[data-system=personnel]');
 async function expectCrew(count){
   await frame();
   assert.equal(await el('[data-system=personnel] small').textContent(),count+(count===1?' person':' people'));
   assert.equal(await el('[data-system=crew] small').textContent(),count+' per shift');
   await openPeople();
   assert.equal(await el('#workers button').count(),count);
   assert.equal(+(await el('#crewTotal b').first().textContent()),count)
 }
 await expectCrew(5);
 assert.deepEqual(await el('#workers b').allTextContents(),['Maya Chen','Luis Ruiz','Jordan Reed','Kai Patel','Renee Brooks']);
 const labels=await el('#workers small').allTextContents();
 for(const [i,role] of ['Milling','Swiss','Final QC inspector','Forklift operator','Packaging'].entries())assert(labels[i].includes(role));
 const photo=async name=>{if(process.env.FOUNDRY_SHOT)await page.screenshot({path:'checks/'+name+'.png'})};
 await photo('teamAB');
 await hit('[data-person="post:pack"]');
 assert.match(await el('.departmentAssignment').innerText(),/Outside processing/);
 await el('#workerName').fill('Maya Chen');
 await submit();assert(await show('#crewNotice'));
 await el('#workerName').fill('Lee Hart');
 await el('#workerRate').fill('31');await submit();
 let s=(await read()).shop;
 assert.equal(s.postStaff.pack.name,'Lee Hart');assert.equal(s.line.packWage,31);
 await page.reload();await expectCrew(5);
 assert.match(await el('#workers').innerText(),/Lee Hart/);
 await hit('[data-person="post:driver"]');await hit('#managePosts');
 await hit('#driverHere');await submit();await expectCrew(4);
 assert(!await show('[data-person="post:driver"]'));
 await hit('#cancel');await hit('#undo');await expectCrew(5);await hit('#cancel');
 await hit('[data-system=pack]');
 assert(await el('#sharedPacker').isChecked());await hit('#sharedPacker');await submit();
 await expectCrew(6);
 assert.match(await el('#workers').innerText(),/Lee Hart/);
 assert.equal((await el('#workers small').allTextContents()).filter(s=>s.includes('Packaging')).length,2);
 await hit('#cancel');await hit('#undo');
 await page.setViewportSize({width:390,height:844});await frame();await hit('#drawer');
 await expectCrew(5);await hit('[data-person="post:qc:0"]');
 assert(await el('#modal').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
 await photo('phoneAB');
 await hit('#cancel');
 assert.deepEqual(errors,[]);
 console.log('PASS · whole-shift roster, names, shared packing, driver removal, wages, undo, reload and mobile inspection')
}finally{await browser.close()}
