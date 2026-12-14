import {drawing,lengthYield} from './workpieces.mjs';

// Scenario estimates in square inches per minute, in catalogue order.
// Based on the material groups in Starrett's band saw reference, p. 3.
// https://www.starrett.com/docs/default-source/user-guides/band-saw-blades/starrett-band-saw-blade-reference-guide_bulletin-1037.pdf#page=3
const rates=[30,10,25,2];
// Twelve blanks per layer, ten layers on a job's rack pallet.
export const blankBatch=12,sawCapacity=10*blankBatch;
const handling=18; // index, clamp, approach, retract and take off
function bladeTime(m){
 const {height,thickness}=drawing(m).geometry;
 return Math.ceil(60*height*thickness/(25.4**2*rates[m.material]))
}
// Loading a new length is a separate timed operation, paid once per
// length. Existing saves can already have a bar between the jaws.
export const setupSeconds=15,flatCapacity=20;
export const sawCycle=(line,m)=>Math.max(line.cutSec,handling+bladeTime(m))+(line.sawLoad?setupSeconds:0);

// The feed, downstroke and outfeed use the same simulated seconds as
// inventory. Only the blade's working stroke varies with the section.
export function sawMotion(line,m){
 const t=line.cutTime,cycle=sawCycle(line,m);
 const move=(start,span)=>Math.min(1,Math.max(0,(t-start)/span));
 const blade=bladeTime(m),start=cycle-handling-blade;
 return {feed:move(start+1,3.7),approach:move(start+6,3),plunge:move(start+9,blade),
   retract:move(cycle-9,4),outfeed:move(cycle-5,5)}
}

// Shared by the infeed mechanism, the working vise and the live readout.
// At no point does the saw descend while the work is moving.
export function feedState(l,m){
 const q=sawMotion(l,m),t=l.cutTime;
 const move=(start,span)=>Math.max(0,Math.min(1,(t-start)/span));
 const start=sawCycle(l,m)-handling-bladeTime(m);
 const opening=move(start,1),closing=move(start+4.7,1.3);
 const load=!!l.sawLoad&&t<setupSeconds;
 const clamp=load?0:(l.sawLoad?0:1-opening)+closing;
 const stage=load?t<2?'Indexing rear rack':t<5?'Taking one length':t<8?'Lowering onto bed':t<14?'Rolling to jaws':'Registering stock':
   t<start?'Waiting to index':opening<1?(l.sawLoad?'Registering stock':'Opening vise'):q.feed<1?'Indexing stock':closing<1?'Clamping':
   q.approach<1?'Lowering head':q.plunge<1?'Cutting':q.retract<1?'Raising head':'Staging blank';
 return {...q,stage,clamp,load}
}

// Quantities in the same moment as the 3D floor. The pickup skid
// remains part of the lot at the saw right up to the lift event.
export function blankFlow(p,m){
 const a=m.stock,h=p.shop.line.haul;
 const assigned=h?.id===m.id&&h.source!=='inbound'&&h.source!=='feed'&&!h.placed;
 const pickup=assigned&&!h.picked&&(h.source==='cut'||h.source==='bought'||h.source==='putaway'&&h.origin!=='staged')?h.qty:0;
 const forks=assigned&&h.picked?h.qty:0;
 const ready=a.method==='saw'?a.cut:a.bought;
 return {ready,pickup,forks,stack:ready-pickup,dock:a.staged,local:a.local,
   queued:a.want,available:ready-pickup-a.want}
}

// A cut blank is still on the rack until the forks pick it up. After
// pickup it belongs to this lot in transit until it reaches the pallet.
export function sawDemand(p,m){
 const a=m.stock,h=p.shop.line.haul;
 const moving=h?.id===m.id&&!h.placed&&(h.source==='cut'&&h.picked||h.source==='reclaim')?h.qty:0;
 const blanks=Math.max(0,m.target-m.done-a.local-a.staged-a.cut-moving-(a.pull?.qty||0));
 const order=Math.max(0,Math.ceil((blanks-a.remnant)/lengthYield(m))-a.square-a.ordered);
 return {blanks,order}
}
