// AQL 1.0, normal single sampling, general level II. Each triple is the
// upper lot size, sample count and review threshold. The game spreads
// these checks over production and only holds individual failed pieces.
// Reference: https://qmbench.com/reference/aql/1/
export const sampleSeconds=25;
const plans=[
 [150,13,1],[500,50,2],[1200,80,3],[3200,125,4],[10000,200,6],
 [35000,315,8],[150000,500,11],[500000,800,15],[Infinity,1250,22]
];
// Check the first piece. Vary the pick inside each remaining interval so
// periodic failures can't always hide between two evenly spaced checks.
// Use the lot identity as a seed so reloads reproduce the same sequence.
function pick(m,samples,i){
 if(!i)return 1;
 const start=Math.floor(i*m.target/samples),end=Math.floor((i+1)*m.target/samples);
 let n=Math.imul(m.id,0x9e3779b9)^Math.imul(m.batch,0x85ebca6b)^i;
 n=Math.imul(n^n>>>16,0x7feb352d);
 n=Math.imul(n^n>>>15,0x846ca68b);
 return start+1+((n^n>>>16)>>>0)%(end-start)
}
export function floorPlan(p,m){
 const [,count,review]=plans.find(([max])=>m.target<=max);
 const samples=m.target<=15?m.target:count;
 const record=p.shop.qc.lanes.find(v=>v.id===m.id&&v.batch===m.batch);
 const checked=record?.checked||0,findings=record?.findings||0;
 const index=Math.max(0,Math.ceil(m.done*samples/m.target)-1);
 const due=index+Number(m.done>=pick(m,samples,index));
 const next=m.done>=m.target||checked>=samples?null:Math.max(m.done+1,pick(m,samples,checked));
 return {samples,review,checked,findings,due,next,perHour:3600/m.cycle*samples/m.target}
}

// Walkers cover contiguous groups of bays. Idle patrols continue while
// the next sample is being machined.
export function roundBay(p,walker,visit){
 const count=p.bays.length,walkers=Math.min(count,p.shop.qc.people-1);
 if(walker<0||walker>=walkers)return -1;
 const begin=Math.floor(count*walker/walkers);
 const size=Math.floor(count*(walker+1)/walkers)-begin;
 return begin+visit%size
}
export function floorWalker(p,m){
 const n=p.bays.length,walkers=Math.min(n,p.shop.qc.people-1);
 return n?Math.ceil((p.bays.indexOf(m)+1)*walkers/n)-1:-1
}
