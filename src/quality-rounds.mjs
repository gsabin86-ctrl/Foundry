// Walkers split the machine rows into contiguous patrols. The crossing
// between the return belt and the walkway stays available for production.
export function roundBay(p,walker,visit){
 const count=p.bays.length,walkers=Math.min(count,p.shop.qc.people-1);
 if(walker<0||walker>=walkers)return -1;
 const begin=Math.floor(count*walker/walkers);
 const size=Math.floor(count*(walker+1)/walkers)-begin;
 return begin+visit%size
}
