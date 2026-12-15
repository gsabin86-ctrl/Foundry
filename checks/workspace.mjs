// Exercise the shipped controls in a disposable browser profile.
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try{
 const url=process.env.FOUNDRY_URL||new URL('../Foundry.html',import.meta.url).href;
 const page=await browser.newPage({viewport:{width:1440,height:960},serviceWorkers:'block'});
 page.setDefaultTimeout(16000);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const el=id=>page.locator(id),hit=id=>el(id).click(),pick=(id,v)=>el(id).selectOption(v);
 const frame=()=>page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true)))));
 const read=()=>page.evaluate(()=>{
   window.dispatchEvent(new Event('pagehide'));
   const {shops,active}=JSON.parse(localStorage.getItem('foundry-shops-v1'));
   return shops[active].plan
 });
 await page.goto(url,{waitUntil:'domcontentloaded'});
 await hit('#toggle');assert(await el('#error').isHidden());

 const key=code=>page.keyboard.press(code),show=id=>el(id).isVisible();
 const submit=()=>hit('#modalActions .primary');
 const openPeople=()=>hit('[data-system=personnel]');
 const full=()=>page.evaluate(()=>document.getElementById('scene').clientHeight===innerHeight);
 await hit('#sidebarToggle');assert(!await show('#library'));
 await page.reload();await frame();assert(!await show('#library'));
 await key('Control+b');assert(await show('#library'));
 await hit('#hideUI');assert(await full()&&!await show('header'));
 await page.mouse.click(180,360);assert(await show('header'));
 await hit('#walk');await key('h');assert(await full());
 await key('Escape');assert(await show('#exit'));await key('Escape');
 await hit('#cinema');await hit('#cinemaPlay');assert(await show('#cinemaUI'));
 const minutes=(await read()).shop.minutes;
 await pick('#cinemaShot','overhead');await hit('#cinemaRate');await hit('#cinemaNext');
 await pick('#cinemaLine','2');assert.equal(await el('#cinemaShot').inputValue(),'line');
 if(await show('#cinemaRecord')){
   await hit('#cinemaRecord');await hit('#cinemaPlay');await page.waitForTimeout(1400);
   const download=page.waitForEvent('download');await hit('#cinemaRecord');
   const video=await download,file=await readFile(await video.path());
   const name=video.suggestedFilename();
   assert.match(name,/\.(mp4|webm)$/);
   const tab=await browser.newPage();
   await tab.setContent('<input type="file"><video muted playsinline></video>');
   await tab.locator('input').setInputFiles({name,mimeType:name.endsWith('.mp4')?'video/mp4':'video/webm',buffer:file});
   const [w,h]=await tab.evaluate(async()=>{
     const v=document.querySelector('video');
     v.src=URL.createObjectURL(document.querySelector('input').files[0]);
     await v.play();
     return [v.videoWidth,v.videoHeight]
   });
   assert(w>0&&h>0);await tab.close();await video.delete();
   console.log('PASS · downloaded and decoded',w+'×'+h,name.split('.').pop(),'shop video')
 }
 await hit('#cinemaHide');assert(!await show('#cinemaUI')&&await full());
 await key('h');await key('Escape');await frame();
 assert(await show('#library')&&!await show('#cinemaUI'));
 assert.equal((await read()).shop.minutes,minutes);
 await hit('#cycles');await pick('#cycleSelect','0');await hit('#cyclePlay');
 const chapter=async title=>{await el('#cycleChapters button').filter({hasText:title}).click();await frame()};
 await chapter('Rough OD');assert.match(await el('#cycleTool').innerText(),/T03.*55°/);
 const y=await el('#axisY1').innerText(),stamp=await el('#cycleStamp').innerText();
 await hit('#cycleGang');await frame();
 assert.equal(await el('#cycleStamp').innerText(),stamp);
 assert.equal(await el('#cycleGang').innerText(),'Back to cutting area');
 await chapter('Finish OD');assert.match(await el('#cycleTool').innerText(),/T04.*35°/);
 assert.notEqual(await el('#axisY1').innerText(),y);
 await hit('#cycleClose');
 console.log('PASS · fold, reload, Walk, full frame, shot controls, independent clock and Swiss insert indexing');
 await openPeople();assert.equal(await el('#workers button').count(),2);
 await hit('#floater');await hit('input[name=trade][value=saw]');
 await hit('#limitCrew');await hit('input[name=post][value=saw]');
 await el('#workerName').fill('Morgan Singh');await el('#workerRate').fill('41');
 await hit('#newWorker');
 assert.equal(await el('#workers button').count(),3);
 await el('#workerName').fill('Pat Lee');
 for(const name of ['turn','mill','five','saw'])await hit('input[name=trade][value='+name+']');
 await submit();
 const staff=async()=> (await read()).shop.personnel?.workers;
 let team=await staff();
 assert.equal(team.length,3);assert.equal(team[0].wage,41);
 assert.equal(team[0].name,'Morgan Singh');assert.equal(team[0].dedicated,false);
 assert.deepEqual(team[0].skills,['mill','saw']);
 assert.deepEqual(team[0].stations,[3,'saw']);
 assert.deepEqual(team[2].skills,['swiss']);
 await hit('#undo');assert.equal(await staff(),undefined);
 await hit('#redo');assert.deepEqual(await staff(),team);
 await page.reload();await frame();assert.deepEqual(await staff(),team);
 await openPeople();await hit('#removeWorker');
 await hit('[data-post="3"]');await hit('#hireHere');assert(await el('#dedicated').isChecked());
 assert.equal(await el('#workerHome').inputValue(),'3');await hit('#cancel');
 assert.deepEqual(await staff(),team);
 await hit('#project');await hit('#newShop');await pick('#startWith','night');
 await el('#newAmps').fill('400');await submit();await frame();
 assert.match(await el('#shopClock').innerText(),/07:59:54/);
 const jump=async value=>{await hit('#shiftStatus');await pick('#skip',value);await submit();await frame()};
 const isNight=()=>el('#scene').evaluate(o=>o.classList.contains('afterHours'));
 await jump('-1');assert(await isNight());
 assert.equal(await el('#shiftStatus').innerText(),'Lights out');
 await hit('#appearance');assert(await isNight());await hit('#appearance');
 await hit('#walk');await frame();assert(await isNight());await key('Escape');
 await hit('#cinema');await frame();assert(await isNight());await hit('#build');
 await hit('#cycles');await frame();assert(!await isNight());await key('Escape');await frame();assert(await isNight());
 await page.reload();await frame();assert(await isNight());
 await jump('-2');assert(!await isNight());
 assert.match(await el('#shopClock').innerText(),/Day 2 · 00:00:00/);
 assert.match(await el('#shiftStatus').innerText(),/Warm-up · 15:00/);
 await jump('-3');assert.match(await el('#shopClock').innerText(),/Day 2 · 00:15:00/);
 assert(!await show('#shiftStatus'));
 console.log('PASS · lights-out shop, theme, Walk, Cinema, lit cycle preview, reload and morning clock controls');
 await hit('#project');await hit('#newShop');await pick('#startWith','trays');
 await el('#newAmps').fill('200');await submit();await frame();
 assert.equal(await el('#trayCount').innerText(),'24 / 25');
 assert.equal(await el('#trayPockets i.filled').count(),24);
 assert.equal(await el('#followText').innerText(),'End follow');
 await key('Escape');await frame();assert.equal(await el('#followText').innerText(),'Follow forklift');
 await hit('#watchTray');await frame();assert.equal(await el('#followText').innerText(),'End follow');
 await hit('#editJob');
 await pick('#part','0');
 assert.equal(await el('#traySize').getAttribute('max'),'16');
 assert.equal(await el('#traySize').inputValue(),'16');
 assert.match(await el('#trayFit').innerText(),/4 × 4.*Ø12 mm/);
 await el('#traySize').fill('17');assert(!await el('#traySize').evaluate(o=>o.checkValidity()));
 await pick('#part','1');assert.equal(await el('#traySize').getAttribute('max'),'25');
 await el('#traySize').fill('26');
 assert(!await el('#traySize').evaluate(o=>o.checkValidity()));
 await el('#traySize').fill('8');await submit();await frame();
 const tray=(await read()).bays[0].tray;
 assert.equal(tray.size,8);assert.equal(tray.loads[0].qty,24);
 await hit('#undo');assert.equal((await read()).bays[0].tray.count,24);
 console.log('PASS · Swiss tray camera, pocket count, size change, dispatch and undo');
 await hit('#project');await hit('#newShop');await pick('#startWith','sleeves');
 await el('#newAmps').fill('200');await submit();await frame();
 assert.equal(await el('#trayCount').innerText(),'15 / 16');
 assert.equal(await el('#trayPockets i').count(),16);
 assert.equal(await el('#trayPockets i.filled').count(),15);
 assert.deepEqual((await read()).bays[0].route,['cmm','deburr']);
 await hit('#project');await hit('#newShop');await pick('#startWith','bins');
 await el('#newAmps').fill('200');await submit();await frame();
 assert.equal(await el('#trayHeading').innerText(),'Molded parts bin');
 assert.match(await el('#trayCrew').innerText(),/Operator/);
 await hit('#trayTending');await pick('#tending','1');await hit('#cellSave');
 await hit('[data-tab=job]');await frame();assert.equal(await el('#trayCount').innerText(),'24 / 25');
 assert.match(await el('#trayCrew').innerText(),/Robot/);
 await hit('#trayTending');await pick('#tending','0');await hit('#cellSave');
 await hit('[data-tab=job]');await frame();
 assert.equal(await el('#trayHeading').innerText(),'Molded parts bin');
 assert.equal((await read()).bays[0].auto,false);
 console.log('PASS · drawing fit and attended bin to robot tray and back');
 await hit('#project');await hit('#newShop');await pick('#startWith','crew');
 await el('#newAmps').fill('200');await submit();await frame();
 team=await staff();assert.equal(team.length,2);assert.equal(team[1].at,'saw');
 await hit('#cinema');await pick('#cinemaShot','machinist');
 assert.match(await el('#cinemaLine option:checked').innerText(),/Taylor/);
 await hit('#cinemaShop');
 await page.waitForFunction(()=>{
   window.dispatchEvent(new Event('pagehide'));
   const {shops,active}=JSON.parse(localStorage.getItem('foundry-shops-v1'));
   return shops[active].plan.shop.personnel.workers[1].to===1
 },undefined,{timeout:30000,polling:425});
 await hit('#cinemaShop');await hit('#build');
 assert.equal((await staff())[0].at,2);
 await openPeople();assert.match(await el('#workers').innerText(),/Walking/);
 await hit('#cancel');
 console.log('PASS · named crew, assignments and wages, skill restrictions, undo, reload and live floater handoff');
 for(const width of [1440,1260,1110,1012,885,695,490,390,320]){
   await page.setViewportSize({width,height:844});await frame();
   const ok=await page.evaluate(()=>{
     const elements=Array.from(document.querySelectorAll('header>*, #mode>button')).filter(o=>o.offsetWidth);
     const boxes=elements.filter(o=>o.parentElement===document.querySelector('header')).map(o=>o.getBoundingClientRect()).sort((a,b)=>a.left-b.left);
     return boxes.every((b,i)=>b.left>=0&&b.right<=innerWidth&&(!i||b.left>=boxes[i-1].right-.5))
   });
   assert(ok,'Header at '+width)
 }
 await hit('#moreTools');assert(await show('#help'));await key('Escape');
 await hit('#drawer');await openPeople();assert(await show('#crewEdit'));
 assert(await el('#modal').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
 await hit('#cancel');
 assert.deepEqual(errors,[]);
 console.log('PASS · desktop, tablet and mobile header and personnel access')
}finally{await browser.close()}
