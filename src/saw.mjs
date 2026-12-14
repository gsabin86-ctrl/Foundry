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
export const sawCycle=(line,m)=>Math.max(line.cutSec,handling+bladeTime(m));

// The feed, downstroke and outfeed use the same simulated seconds as
// inventory. Only the blade's working stroke varies with the section.
export function sawMotion(line,m){
 const t=line.cutTime,cycle=sawCycle(line,m);
 const move=(start,span)=>Math.min(1,Math.max(0,(t-start)/span));
 const blade=bladeTime(m),start=cycle-handling-blade;
 return {feed:move(start,6),approach:move(start+6,3),plunge:move(start+9,blade),
   retract:move(cycle-9,4),outfeed:move(cycle-5,5)}
}

// Quantities in the same moment as the 3D floor. The pickup skid
// remains part of the lot at the saw right up to the lift event.
export function blankFlow(p,m){
 const a=m.stock,h=p.shop.line.haul;
 const assigned=h?.id===m.id&&h.source!=='inbound'&&!h.placed;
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
