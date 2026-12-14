// Reference at 20 °C. The release band, recovery interval, HVAC load and
// ambient conditions are illustrative game settings, not instrument ratings.
export const lab={temp:20,rh:45,spread:1,low:35,high:55,stable:10,amps:12};
export const climateDefaults=()=>({temperature:lab.temp,humidity:lab.rh,hvac:true,stable:lab.stable});
export const inBand=q=>Math.abs(q.temperature-lab.temp)<=lab.spread&&q.humidity>=lab.low&&q.humidity<=lab.high;
export const climateReady=s=>s.qc.hvac&&inBand(s.qc)&&s.qc.stable>=lab.stable;
export function climateLabel(s){
 const q=s.qc;
 return !q.hvac?'Climate off':!inBand(q)?'Recovering':!climateReady(s)?'Stabilizing · '+Math.ceil(lab.stable-q.stable)+' min':'Stable'
}
export function condition(s,minutes){
 const q=s.qc;
 if(q.hvac&&q.temperature===lab.temp&&q.humidity===lab.rh&&q.stable===lab.stable)return;
 const valid=inBand(q);
 const approach=(current,target,tau)=>{
   const next=target+(current-target)*Math.exp(-minutes/tau);
   return Math.abs(next-target)<1e-6?target:next
 };
 q.temperature=approach(q.temperature,q.hvac?lab.temp:27,q.hvac?9:23);
 q.humidity=approach(q.humidity,q.hvac?lab.rh:64,q.hvac?12:35);
 q.stable=q.hvac&&valid&&inBand(q)?Math.min(lab.stable,q.stable+minutes):0
}
