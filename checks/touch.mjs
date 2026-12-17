// Optional gesture checks using Chrome with a fresh profile and emulated touch input.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try{
 const url=process.env.FOUNDRY_URL||new URL('../Foundry.html',import.meta.url).href;
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block'});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const el=id=>page.locator(id);
 const frame=()=>page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true)))));
 await page.goto(url,{waitUntil:'domcontentloaded'});
 await el('#toggle').tap();
 await frame();
 const cdp=await page.context().newCDPSession(page);
 const send=(type,points=[])=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],i)=>({x,y,id:i+1}))});
 async function swipe(start,end,finish='touchEnd'){
   await send('touchStart',start);await send('touchMove',end);
   // Let the fingers settle before lifting so Chrome doesn't treat this
   // synthetic single-frame drag as a fling and suppress the next tap.
   await page.waitForTimeout(120);
   await send(finish);await frame()
 }
 const pose=(surface=page)=>surface.evaluate(()=>{
   window.dispatchEvent(new Event('pagehide'));
   const {shops,active}=JSON.parse(localStorage.getItem('foundry-shops-v1'));
   const {target,scale,yaw,angle}=shops[active].state;
   return {target,scale,yaw,angle}
 });
 const near=(a,b)=>assert(Math.abs(a-b)<1e-5,a+' vs '+b);
 function sameView(a,b){
   near(a.yaw,b.yaw);near(a.angle,b.angle);near(a.scale,b.scale)
 }
 function samePose(a,b){
   sameView(a,b);a.target.forEach((x,i)=>near(x,b.target[i]))
 }
 const initial=await pose();
 const pair=[[135,410],[255,410]],shifted=[[159,444],[279,444]];
 await swipe(pair,shifted);
 const moved=await pose();
 sameView(moved,initial);
 assert(Math.hypot(...moved.target.map((v,i)=>v-initial.target[i]))>1);
 assert(await el('#inspect').isHidden());
 await swipe(shifted,pair);
 samePose(await pose(),initial);
 const spread=[[129,444],[309,444]];
 await swipe(pair,spread);
 const combined=await pose();
 near(combined.scale,initial.scale*1.5);
 near(combined.yaw,initial.yaw);near(combined.angle,initial.angle);
 await swipe(spread,pair);
 samePose(await pose(),initial);
 console.log('PASS two-finger pan and simultaneous pinch, anchored to the moving midpoint');

 const one=[[135,410]],end=[[159,444]];
 // Dragging the floor in Pan mode should produce the exact same move.
 await el('#pan').tap();
 assert.equal(await el('#pan').getAttribute('aria-pressed'),'true');
 await swipe(one,end);
 samePose(await pose(),moved);
 await swipe(end,one);
 samePose(await pose(),initial);
 // Minor finger movement while tapping must not also pan the shop.
 await swipe([[148,470]],[[150,472]]);
 await el('#closeInspect').waitFor({state:'visible',timeout:5000});
 samePose(await pose(),initial);
 await el('#closeInspect').tap();
 await el('#pan').tap();
 assert.equal(await el('#pan').getAttribute('aria-pressed'),'false');
 await swipe(pair,shifted,'touchCancel');
 const cancelled=await pose();
 samePose(cancelled,moved);
 await swipe(one,end);
 const orbited=await pose();
 assert.notEqual(orbited.yaw,moved.yaw);
 assert.notEqual(orbited.angle,moved.angle);
 // Compare against the actual pre-orbit target, including roundoff from pinch and pan.
 assert.deepEqual(orbited.target,cancelled.target);
 assert(await el('#inspect').isHidden());
 console.log('PASS Pan toggle, cancellation and one-finger orbit');
 await el('#cycles').tap();await el('#cyclePlay').tap();await frame();
 const detail=()=>page.screenshot({clip:{x:100,y:280,width:190,height:200}});
 const closeUp=await detail();
 await swipe(pair,shifted);
 assert(!closeUp.equals(await detail()),'paused cycle can be panned');
 await el('#cycleClose').tap();await frame();
 samePose(await pose(),orbited);
 console.log('PASS cycle preview pans independently of Build');

 for(const [width,height] of [[320,568],[360,780],[375,812],[390,844],[412,915],[430,932],[768,1024],[844,390]]){
   await page.setViewportSize({width,height});await frame();
   const [time,pan,fit]=await Promise.all(['#timebar','#pan','#fit'].map(id=>el(id).boundingBox()));
   assert(time.x+time.width<=pan.x&&fit.x+fit.width<=width,'touch controls fit '+width);
   assert(await el('#shopClock').evaluate(e=>e.scrollWidth<=e.clientWidth),'clock fits '+width)
 }
 await swipe(pair.map(([x])=>[x,210]),shifted.map(([x])=>[x,225]));
 const landscape=await pose();
 sameView(landscape,orbited);
 assert.notDeepEqual(landscape.target,orbited.target);
 assert.deepEqual(errors,[]);
 console.log('PASS portrait, tablet and landscape touch controls');
 await page.close();

 const desktop=await browser.newPage({viewport:{width:1440,height:940},serviceWorkers:'block'});
 desktop.on('pageerror',e=>errors.push(e.message));
 await desktop.goto(url,{waitUntil:'domcontentloaded'});
 await desktop.locator('#toggle').click();
 assert(await desktop.locator('#pan').isHidden());
 const baseline=await pose(desktop);
 const mouse=desktop.mouse;
 await mouse.move(780,540);await mouse.down({button:'right'});
 await mouse.move(812,574);await mouse.up({button:'right'});
 const dragged=await pose(desktop);
 sameView(dragged,baseline);
 assert.notDeepEqual(dragged.target,baseline.target);
 await desktop.keyboard.down('Shift');await mouse.down();
 await mouse.move(780,540);await mouse.up();await desktop.keyboard.up('Shift');
 samePose(await pose(desktop),baseline);
 await mouse.down();await mouse.move(808,550);await mouse.up();
 assert.notEqual((await pose(desktop)).yaw,baseline.yaw);
 assert(await desktop.locator('#inspect').isHidden());
 assert.deepEqual(errors,[]);
 console.log('PASS desktop toolbar, right-drag, Shift-drag and orbit')
}finally{await browser.close()}
