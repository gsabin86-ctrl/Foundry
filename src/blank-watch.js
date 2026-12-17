import {barRobot,gateHold} from './handling.mjs';
import {fromLot,storageTrip} from './warehouse.mjs';
import {rackCode} from './warehouse-layout.mjs';
import {barShelves} from './bar-rack.js';
import {handBar,seatedBar} from './bar-stage.js';
import {barStand,stockPath,sawLayout} from './drive.mjs';
import {sawing,sawStation,millDock,roundStock,rackX,rackZ} from './drive.mjs';
import {blankCartPosition} from './mill-dock.js';
import {center,tag} from './shop.mjs';
import {work,metals} from './ops.mjs';
import {blankFlow,sawCapacity,sawCycle,feedState} from './saw.mjs';
import {ease,interpolate as mix} from './transfer.mjs';
import {inCycle} from './transfer.mjs';
import {staffed,barLoaders,loadSeconds,cartCrew,perBar,magazine,onShift} from './materials.mjs';

const $=id=>document.getElementById(id);
export function closeBlanks(view){
 const shot=view.blankShot;
 if(!shot)return;
 if(shot.guards)for(const [o,visible] of shot.guards)o.visible=visible;
 $('blankWatch').hidden=true;view.blankShot=null;
 view.renderer.shadowMap.needsUpdate=true
}
export function watchBlanks(view,id,mode,open,keepView=false){
 const p=view.plan;
 const bar=p.bays.some(m=>m.id===id&&roundStock(m));
 const vise=mode==='vise',infeed=(vise||mode==='infeed')&&p.bays.some(m=>sawing(p,m));
 const machines=p.bays.filter(m=>infeed?sawing(p,m):roundStock(m)===bar);
 const m=machines.find(m=>m.id===id)||machines.find(m=>sawing(p,m))||machines[0];
 if(!m)return;
 const i=p.bays.indexOf(m),pos=sawStation(p,m),mill=mode==='mill';
 const aspect=view.width/view.height;
 let x,y,z,span,yaw,angle;
 if(infeed){
   const station=sawLayout(p);
   x=station.x+(vise?0:.57);z=station.z-(vise?.15:1.96);
   span=vise?1.41:6.27;y=vise?.743:.42;
   yaw=vise?2.58:1.103;angle=vise?.573:.706
 }else if(bar){
   x=mill?barStand.x:rackX(p)+.28;z=mill?center(p,i)+.864:rackZ(p,i);
   span=mill?4.585:5.746;y=mill?.587:1.295;
   yaw=mill?-.306:1.054;angle=mill?.694:.421;
   if(mill&&barRobot(m)){angle=.423;y=1.232;span=3.84;yaw=-.414}
 }else{
   x=mill?millDock.x-.39:(pos?.x??rackX(p))+.41;
   z=mill?center(p,i)-.64:pos?.z??rackZ(p,i);
   span=mill?4.95:pos?4.64:5.32;y=mill?.59:pos?.726:.858;
   yaw=mill?-.799:pos?.806:1.091;angle=mill?.686:pos?.432:.498;
   if(mill&&!m.auto){
     const cart=blankCartPosition(m);
     x=(millDock.x+cart.x)/2;z=center(p,i)+(millDock.z+cart.z)/2;y=.86
   }
 }
 if(!keepView)view.frameArea(x,y,z,Math.max(infeed?vise?1.69:6.53:bar?5.21:mill?3.8:3.55,aspect*span),angle,yaw);
 const shot=view.blankShot={x,z,m,mill,open,bar,infeed,vise};
 if(mill&&view.tenders.has(m.id)){
   // A cutaway only for this camera. Restore every panel on exit.
   shot.guards=view.tenders.get(m.id).dockGuards.map(o=>[o,o.visible]);
   for(const [o] of shot.guards)o.visible=false
 }
 const jobs=$('blankJob');
 jobs.innerHTML=machines.map(v=>`<option value="${v.id}">${tag(v)} · ${work(p.shop,v)} · ${metals[v.material].short}${bar?` · Ø${v.stock.diameter}″ × 12 ft`:''}</option>`).join('');
 jobs.value=m.id;
 jobs.onchange=()=>watchBlanks(view,+jobs.value,mode,open);
 $('watchDock').textContent=bar?'Bar feeder':'Mill dock';
 $('watchOrigin').textContent=bar?'Receiving':pos?'Saw pallets':'Stock rack';
 $('watchSaw').hidden=!pos;
 $('watchVise').hidden=!infeed;
 $('watchRequest').hidden=infeed;
 $('watchAirKnife').hidden=!bar||!mill;
 $('watchAirKnife').onclick=()=>open('airDemo',m.id);
 $('watchDock').hidden=infeed;
 $('watchSaw').onclick=()=>watchBlanks(view,m.id,'infeed',open);
 $('watchVise').onclick=()=>watchBlanks(view,m.id,'vise',open);
 $('watchSaw').setAttribute('aria-pressed',infeed&&!vise);
 $('watchVise').setAttribute('aria-pressed',vise);
 $('watchOrigin').setAttribute('aria-pressed',!mill&&!infeed);
 $('watchDock').setAttribute('aria-pressed',mill);
 $('watchOrigin').onclick=()=>watchBlanks(view,m.id,'rack',open);
 $('watchDock').onclick=()=>watchBlanks(view,m.id,'mill',open);
 $('watchRequest').onclick=()=>open('stock',m.id);
 $('watchClose').onclick=()=>view.fit();
 $('blankWatch').hidden=false;
 view.renderer.shadowMap.needsUpdate=true;updateBlanks(view)
}
export function updateBlanks(view){
 const shot=view.blankShot;
 if(!shot)return;
 const {m,x,z}=shot,p=view.plan,s=p.shop,l=s.line;
 if(shot.guards)for(const [o] of shot.guards)o.visible=false;
 if(view.walk||view.following||view.selection!=null||Math.hypot(view.target.x-x,view.target.z-z)>1.62||view.span>Math.max(13,9*view.width/view.height)){
   closeBlanks(view);return
 }
 if(shot.infeed){
   const a=m.stock,h=l.haul,delivery=(h?.source==='inbound'||h?.source==='feed')&&h.id===m.id;
   const trip=delivery?stockPath(p,h).at(h.time):null;
   const forks=delivery&&h.picked&&!h.placed?h.qty:0,active=l.sawId===m.id;
   const running=p.bays.find(v=>v.id===l.sawId);
   const status=!onShift(s)?'Off shift':!staffed(s,'attendant')?'Operator needed':active?feedState(l,m).stage+' · '+Math.ceil(sawCycle(l,m)-l.cutTime)+' s':
     running?'Saw on '+tag(running):a.cut>=sawCapacity?'Pallet full':a.remnant||a.square?'Ready':a.ordered?'Awaiting delivery':'Waiting for stock';
   display(shot,[['Ordered',a.ordered-(h?.source==='feed'?0:forks)],['Forks',forks],['Rack',a.square-(h?.source==='feed'?forks:0)],['Infeed',Number(active||l.parkedSaw===m.id&&a.remnant>0)],['Cuts left',a.remnant],['Cut',a.cut],['At mill',a.local+a.staged]],
     trip&&!active?trip.label:status);
   return
 }
 if(shot.bar){
   const a=m.stock,h=l.haul,{vendor,reserve,pickup,transit}=barShelves(p,m);
   const robot=barRobot(m),inHand=Number(handBar(m,p)),seated=Number(seatedBar(m));
   const ready=a.staged-inHand-seated,loaded=Math.ceil(a.local/perBar(m))+seated;
   const path=h?.id===m.id?stockPath(p,h).at(h.time):null;
   const handling=path?.label+(path?.cartMove!=null&&cartCrew(s,m)==='powered'?' · power assist':'');
   const status=path?handling:!a.staged?loaded?'Feeding':reserve?'Ready to stage':'Waiting for stock':
      m.done+a.local>=m.target?'Lot covered':loaded>=magazine(m)?'Magazine full':
      gateHold(m)?'On hold':!barLoaders(p).includes(m)?onShift(s)?'Waiting for loader':'Off shift':
      seated?'Seated':(inHand?robot?'Robot loading':'Hand loading':'Collecting bar')+' · '+Math.ceil(loadSeconds(m)*(1-a.transfer))+' s';
   const fields=[['Vendor',vendor],['Reserve',reserve],['Pickup',pickup],['Forks',transit],['Cart',ready],[robot?'Gripped':'In hand',inHand],['Feeder',loaded]];
   display(shot,fields,status+(a.want?' · '+a.want+' queued':''));
   return
 }
 const {stack,pickup,forks,dock,local,queued}=blankFlow(p,m);
 const picked=inCycle(m);
 const saw=sawing(p,m);
 const h=l.haul,stored=fromLot(p,m);
 const phase=storageTrip(h)&&h.id===m.id?(h.source==='putaway'?'Returning to ':'Issuing from ')+rackCode(h.slot):
   m.stock.transfer?(m.done>=m.target?'Returning tray':'Indexing pallet'):dock&&local?'Waiting for tray':forks?'On forklift':pickup?'Awaiting pickup':
   saw&&m.stock.cut>=sawCapacity?'Pallet full':saw&&l.sawId===m.id?(staffed(s,'attendant')?Math.ceil(sawCycle(l,m)-l.cutTime)+' s to next blank':'Saw paused'):
   queued?'Queued':local?(m.jet?'At waterjet':'At mill'):stack?'Ready':'Waiting for stock';
 const fields=[[saw?'Stack':'Rack',stack],['Pickup',pickup],['Forks',forks],['Dock',dock],['Tray',local-picked],['Cycle',picked],['Used',m.stock.used]];
 display(shot,fields,phase+(queued?' · '+queued+' queued':'')+(stored?' · '+stored+' in reserve':''))
}
function display(shot,fields,phase){
 const key=phase+'/'+fields.map(a=>a[1]).join('/');
 if(shot.key===key)return;
 shot.key=key;
 $('blankCounts').innerHTML=fields.map(([title,n])=>`<span><b>${n.toLocaleString('en-US')}</b>${title}</span>`).join('');
 $('blankPhase').textContent=phase
}

// Follow the work order after the forks clear the rack. Keep the
// material in frame as the cart returns, even as the lift heads home.
export function frameBarTrip(v,h,pose,dt){
 const p=v.plan,track=stockPath(p,h),i=p.bays.findIndex(m=>m.id===h.id);
 const inbound=h.source==='inbound',aspect=v.width/v.height;
 const bed=inbound?1-ease((h.time-track.pick)*60,0,4.12):0;
 let x=pose.x+.852*Math.cos(pose.a),z=pose.z+.852*Math.sin(pose.a);
 let y=.864+.264*pose.l,angle=.757,yaw=.428,width=6.25,span=5.48;
 if(bed){
   x=mix(x,-v.W/2-4.42,bed);z=mix(z,-v.D/2+3.208,bed);
   y=mix(y,1.07,bed);angle=mix(angle,.677,bed);
   yaw=mix(yaw,.82,bed);span=mix(span,5.966,bed)
 }
 if(!inbound){
   const seconds=(h.time-track.drop)*60;
   const cart=ease(seconds,-12.6,-8.1);
   const parked=ease(seconds,3.2,9.26);
   x=mix(x,pose.cartX+.355*(1-parked),cart);
   z=mix(z,center(p,i)+.864,cart);
   y=mix(y,.587,parked);angle=mix(angle,.694,parked);
   yaw=mix(yaw,-.306,cart);
   width=mix(width,5.21,parked);span=mix(span,4.585,parked)
 }
 v.trackPose(dt,x,y,z,Math.max(width,aspect*span),angle,yaw)
}
