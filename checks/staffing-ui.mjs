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
 await hit('[data-system=areas]');await hit('#depOffice');
 assert.equal(await el('#workerName').inputValue(),'Alex Lee');
 assert.equal(await el('#crewArea').inputValue(),'offices');
 assert(await show('#officeRows'));
 await hit('#cancel');
 await expectCrew(9);
 assert.deepEqual(await el('#workers b').allTextContents(),['Maya Chen','Luis Ruiz','Jordan Reed','Kai Patel','Renee Brooks','Victor Hayes','Nia Walker','Devin Kim','Alex Lee']);
 const photo=async name=>{if(process.env.FOUNDRY_SHOT)await page.screenshot({path:'checks/'+name+'.png'})};
 const task=k=>'#duties input[value="'+k+'"]';
 const person=n=>'#workers button[data-person="'+n+'"]';
 assert(await el(task('saw')).isChecked());
 assert(await el(task(3)).isChecked());
 assert(!await el(task('qc:0')).isChecked());
 assert.equal(await el('.taskGroup').count(),6);
 await hit(person(9));await el('#crewArea').selectOption('offices');
 assert(await show('#officeRows'));
 assert(await el(task('office:plan')).isChecked());
 assert(!await show(task('saw')));
 await hit(task('office:buy'));
 assert.match(await el('#officeLoad summary').textContent(),/Short/);
 await hit(task('office:buy'));
 assert.doesNotMatch(await el('#officeLoad summary').textContent(),/Short/);
 await hit('#officeLoad summary');
 await hit(person(3));
 await el('#crewArea').selectOption('3');
 assert(await show(task('pack:3')));assert(!await show(task('qc:0')));
 const vm='[data-cell="3"] button';
 await hit(vm);assert(await el(task('round:3')).isChecked());
 await hit(vm);assert(!await el(task('round:3')).isChecked());
 await el('#crewArea').selectOption('');
 assert(await el(task('qc:0')).isChecked());
 await hit(task('pack:3'));await hit(task('pack:outside'));
 await el('#workerName').fill('Maya Chen');
 await submit();assert(await show('#crewNotice'));
 await el('#workerName').fill('Lee Hart');
 await el('#workerRate').fill('31');await submit();
 let s=(await read()).shop;
 assert.equal(s.personnel.workers[2].name,'Lee Hart');assert.equal(s.personnel.workers[2].wage,31);
 assert.deepEqual(s.postStaff,{});
 assert.deepEqual(s.personnel.workers[2].tasks,['qc:0','pack:3','pack:outside']);
 await page.reload();await frame();
 await hit('#shopClock');await el('#skip').selectOption('60');await submit();await frame();
 const hour=(await read()).shop;
 assert(Math.abs(hour.laborSpent-s.laborSpent-hour.personnel.workers.reduce((v,w)=>v+w.wage,0))<.001);
 for(const {time:t} of hour.personnel.workers)assert(t.walk+t.idle+t.work>=3599.99);
 await expectCrew(9);
 assert.match(await el('#workers').innerText(),/Lee Hart/);
 await hit(person(3));await photo('teamAC');
 await hit('#teamTools summary');await hit('#resetCrewTime');
 assert.deepEqual(await el('.timeLine b').allTextContents(),['0s','0s','0s']);
 await hit(person(4));assert(await el(task('driver')).isChecked());
 await hit('#removeWorker');await submit();await expectCrew(8);
 assert(!await show(person(4)));assert.equal((await read()).shop.line.driver,false);
 await hit('#cancel');await hit('#undo');await expectCrew(9);
 await hit(person(3));await hit('#teamTools summary');await hit('#soloCrew');
 assert.equal(await el('#workers button').count(),1);
 assert(await el('#allTasks').isChecked());assert.equal(await el('#duties input:not(:checked)').count(),0);
 await submit();await expectCrew(1);
 assert.equal((await read()).shop.personnel.workers[0].wage,31);
 await hit('#cancel');await hit('#undo');
 await page.setViewportSize({width:390,height:844});await frame();await hit('#drawer');
 await expectCrew(9);await hit(person(3));
 assert(await el('#modal').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
 await photo('phoneAC');
 await hit(task('round:1'));assert(await el(task('round:1')).isChecked());
 await hit('#cancel');
 assert.deepEqual(errors,[]);
 console.log('PASS · per-cell duties, shared QC and packing, one-person shift, driver removal, wages, undo, reload and mobile')
}finally{await browser.close()}
