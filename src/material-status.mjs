import {cartFull} from './carts.mjs';
import {millDockBusy,roundStock,sawOrders} from './drive.mjs';
import {dry} from './fluids.mjs';
import {barRobot,gateHold} from './handling.mjs';
import {barLoaders,batch,canTransfer,driveOK,freeStock,limit,loadSeconds,magazine,
  perBar,shuttleSeconds,sourceOf,staffed,wantsStock} from './materials.mjs';
import {binInHand} from './outfeed.mjs';
import {canCover,eligible} from './personnel.mjs';
import {coversPost,onShift} from './presence.mjs';
import {sawCycle,sawDemand} from './saw.mjs';
import {poweredDown,warming} from './shift.mjs';
import {availableReturn,stored} from './warehouse.mjs';
import {drawing,stockFits} from './workpieces.mjs';

const count=(n,unit)=>n.toLocaleString('en-US')+' '+unit+(n===1?'':'s');
const seconds=t=>Math.max(0,Math.ceil(t))+' s';
const status=(title,detail,action='none',tone='ok')=>({title,detail,action,tone});

// Coverage and presence are different. A worker walking to a task, or
// serving another cell, can answer it without a new assignment.
function crew(s,key,role,task,covered,reason,m){
 const link=(title,detail,tone)=>({...status(title,reason+' '+detail,'personnel',tone),focus:key});
 if(!covered)return link('No '+role+' assigned','Assign '+task+' in Personnel.','blocked');
 if(!onShift(s))return status('Off shift',reason+' The '+role+' returns next shift.','none','wait');
 const legacy={id:m?.id??key,skill:m?.kind??key},flex=s.personnel?.flex;
 const team=(s.personnel?.workers||[]).filter(w=>flex?w.tasks.includes(key):key!=='driver'&&eligible(w,legacy));
 const walking=team.find(w=>w.to===(flex?key:legacy.id)),title='Waiting for '+role;
 if(walking){
   const eta=walking.travel-walking.walk;
   return link(title,'Worker walking over'+(eta>0?' in '+seconds(eta):'')+'.','moving')
 }
 const busy=team.length?team.every(w=>w.at!=null||w.to!=null):s.support&&role==='bar loader';
 return link(title,busy?'Assigned staff are busy.':'A qualified worker is assigned.','wait')
}

function lift(s,reason,active=false){
 if(!driveOK(s)){
   const covered=s.personnel?.flex?coversPost(s,'driver'):s.line.driver;
   return crew(s,'driver','forklift driver','Forklift',covered,reason)
 }
 if(!active&&(s.run||s.line.haul||s.freight.move||s.freight.rig))
   return status('Forklift busy',reason+' The forklift is finishing another trip.','none','wait')
}

function staged(p,m){
 const s=p.shop,a=m.stock,bar=roundStock(m),h=s.line.haul;
 const load=count(a.staged,bar?'bar':'blank')+(bar?' at the waist rack.':' at the mill dock.');
 if(!bar&&a.local)return status('Pallet staged',load+' The pallet advances when the working tray empties.');
 if(bar&&Math.ceil(a.local/perBar(m))>=magazine(m))
   return status('Magazine full',load+' Loading resumes when a pocket opens.');
 if(bar?h?.id===m.id&&h.source==='round':millDockBusy(h,m))
   return lift(s,load,true)??status('Clearing the dock',load+' Loading starts when the forklift clears the station.','none','moving');
 if(poweredDown(s,m))return status('Off shift',load+' Loading resumes next shift.','none','wait');
 if(bar){
   const robot=barRobot(m);
   if(barLoaders(p).includes(m)){
     const how=robot?'The gantry':'An operator';
     return status('Loading magazine',load+' '+how+' seats the next bar in '+seconds((1-a.transfer)*loadSeconds(m))+'.','none','moving')
   }
   if(binInHand(m))return status('Finishing a bin',load+' The operator is moving finished parts.','none','wait');
   const key='bar:'+m.id;
   const covered=!!s.support||(s.personnel?.flex?coversPost(s,key):s.personnel?canCover(s,m):!m.auto&&a.operator);
   return crew(s,key,'bar loader','Bar cart & magazine',covered,load,m)
 }
 if(!canTransfer(s,m)){
   if(s.personnel?.flex){
     if(cartFull(s,m))return status('Waiting for cart',load+' Loading resumes after the cart returns.','none','wait');
     if(warming(s,m))return status('Spindle warm-up',load+' Loading resumes after warm-up.','none','wait');
     if(dry(m))return status('Coolant needed',load+' Top up the coolant before loading.','none','blocked')
   }
   return crew(s,m.id,'machine operator','Machine tending',canCover(s,m),load,m)
 }
 return status('Indexing pallet',load+' The working tray refills in '+seconds((1-a.transfer)*shuttleSeconds)+'.','none','moving')
}

function saw(p,m){
 const s=p.shop,l=s.line,a=m.stock;
 if(!l.saw)return status('Bandsaw required','Install the CNC bandsaw in Receiving to cut this stock.','stock','blocked');
 const supply=a.remnant?'The reserved length can yield '+count(a.remnant,'blank')+'.':
   count(a.square,'length')+' of flat stock on the rack.';
 const covered=s.personnel?canCover(s,'saw'):l.attendant;
 const feed=!a.remnant&&l.sawReady!==m.id&&sawOrders(p).indexOf(m)>=2;
 if(!staffed(s,'attendant')&&(!feed||!covered||!onShift(s)))
   return crew(s,'saw','saw operator','CNC bandsaw',covered,supply);
 if(l.sawId===m.id){
   const {order}=sawDemand(p,m);
   const next='Next blank in '+seconds(sawCycle(l,m)-l.cutTime)+'.';
   const rest=order?' Order '+count(order,'more length')+' to finish the lot.':
     a.autoStage?' Auto-staging is on.':' Request staging after the cut.';
   return status('Cutting blanks',next+rest,'stock','moving')
 }
 if(l.sawId||feed&&l.sawReady)return status('Saw busy',supply+' Another lot is ahead of this one.','stock','wait');
 const {forks,pallet}=s.shipping.limits;
 if(feed&&drawing(m).lengthLb>forks-pallet)
   return status('Forklift limit exceeded','The forklift cannot carry a full length to the saw. Check Truck loads.','none','blocked');
 if(feed)return lift(s,supply)??status('Saw feed queued',supply+' The forklift will bring a length to the saw.','stock','wait');
 return status('Waiting for the saw',supply+' The next cut can start once the infeed clears.','stock','wait')
}

// Read live balances and reservations only. Do not dispatch a lift, cut a
// blank, or assign a worker as a side effect of opening the machine panel.
export function materialStatus(p,m){
 const s=p.shop,a=m.stock,l=s.line,h=l.haul?.id===m.id?l.haul:null;
 const bar=roundStock(m),cut=sourceOf(p,m)==='cut';
 const unit=bar?'round bar':cut?'cut blank':a.method==='machined'?'pre-machined blank':'purchased blank';
 const ordered=n=>cut?count(n,'length')+' of flat stock':count(n,unit);
 const left=m.target-m.done;
 if(left<=0)return status('Work order complete','No more stock is needed for this lot.');
 if(!stockFits(m))return status('Stock mismatch','Start a new lot in Work order for '+drawing(m).stock+'.','none','blocked');
 if(gateHold(m))return status('Cell on hold',m.headDoor?'Close the headstock door to resume loading.':
   m.guard==='open'?'Close the cell gate and restart the cell.':'Restart the cell after closing the gate.','none','blocked');
 if(a.local>=left)return status('Lot supplied','Enough material is loaded for the remaining '+count(left,'part')+'.');
 if(a.staged)return staged(p,m);

 const local=a.local?'Loaded for '+count(a.local,'part')+'. ':'';
 const destination=bar?'the waist rack':'the mill dock';
 if(h&&!h.placed&&h.source!=='putaway'){
   const inbound=h.source==='inbound',feed=h.source==='feed';
   const from=h.source==='reclaim'?'the blank reserve':cut?'the saw':'Receiving';
   const load=inbound?ordered(h.qty):feed?'One length of flat stock':count(h.qty,unit);
   const path=inbound?'from the flatbed to Receiving':feed?'from the rack to the saw':'from '+from+' to '+destination;
   const detail=local+load+' '+path+'.';
   return lift(s,detail,true)??status(inbound?'Receiving material':h.picked?'Material in transit':'Collecting material',
     detail,inbound||feed?'stock':'stage','moving')
 }
 const free=Math.max(0,freeStock(p,m));
 const ready=count(free,unit)+(cut?' available at the saw.':' available on the shelf.');
 if((a.pull||a.want||free)&&!limit(p,m,false))
   return status('Forklift limit exceeded','Check the forklift capacity in Truck loads.','none','blocked');
 if(a.pull||a.want||wantsStock(p,m)){
   const pending=a.pull?count(a.pull.qty,'blank')+' requested from reserve.':
     a.want?count(a.want,unit)+' requested for '+destination+'.':ready+' Auto-staging is on.';
   const detail=local+pending;
   return lift(s,detail)??status(a.pull||a.want?'Staging queued':'Auto-staging queued',detail,'stage','wait')
 }
 if(free){
   if(a.autoStage){
     const threshold=Math.ceil((bar?perBar(m):batch)/4);
     return status('Material loaded',local+ready+' Auto-staging starts at '+count(threshold,'part')+' left.','stage')
   }
   return status('Ready to stage',local+ready+' Request delivery to '+destination+'.','stage',a.local?'ok':'wait')
 }
 if(cut&&(a.square||a.remnant))return saw(p,m);
 if(a.ordered){
   const detail=local+ordered(a.ordered)+' on order.';
   if(a.due>s.minutes)return status('Vendor delivery due',detail+' Due in '+seconds((a.due-s.minutes)*60)+'.','stock','moving');
   if(!limit(p,m,true))return status('Load limit exceeded','Check the flatbed and forklift capacities in Truck loads.','none','blocked');
   return lift(s,detail)??status('Waiting to unload',detail+' The forklift will unload the flatbed.','stock','wait')
 }
 if(!bar&&stored(p).some(r=>availableReturn(p,m,r)))
   return status('Matching blanks in reserve',local+'Request compatible blanks from the Blank reserve in Receiving.','stock','wait');
 if(cut&&!l.saw)return saw(p,m);
 const qty=cut?sawDemand(p,m).order:Math.ceil((left-a.local)/(bar?perBar(m):1));
 return status(cut?'Flat stock needed':bar?'Round bar needed':'Blanks needed',local+'Order '+ordered(qty)+' in Receiving to finish the lot.',
   'stock',a.local?'wait':'blocked')
}
