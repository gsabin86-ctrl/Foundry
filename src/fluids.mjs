// Scenario quantities are US gallons. Only running time consumes fluid.
export const gallonL=3.785411784;
// Game balance only. A recirculating pump helps evacuate chips on
// selected cuts. Its delivery rate is not a loss from the tank.
const through={mode:'through',factor:1.10},external={mode:'external',factor:1.05};
export function pressureCut(m,type,finish=false){
 if(!m.highPressure||finish)return null;
 if(type==='drill'||type==='pilot')return through;
 if(type==='od'||type==='cutoff')return external;
 return null
}
export const reserves=(oil=2,concentrate=1)=>({oil:oil*55,concentrate:concentrate*55,waterToday:0,waterUsed:0,oilUsed:0,concentrateUsed:0,drained:0});
export const tankFor=m=>({size:({swiss:32,turn:42,mill:48,five:60,jet:1580})[m.kind],oil:0,water:0,auto:false,hours:0,returned:0,lost:0,evaporated:0,tops:0});
export const volume=t=>t.oil+t.water;
export const level=m=>volume(m.tank)/m.tank.size;
export const low=m=>level(m)<=.9+1e-10;
export const dry=m=>level(m)<=.75+1e-10;
export const concentration=m=>100*m.tank.oil/(volume(m.tank)||1);
export const availableWater=s=>s.water?Math.max(0,s.waterGal-s.fluids.waterToday):0;
export function need(s,m){
 if(m.kind==='jet')return {key:'concentrate',oil:0,water:0,error:s.water?'':'Water disconnected'};
 const t=m.tank,key=m.oil?'oil':'concentrate',ratio=m.oil?1:.1;
 const oil=Math.max(0,t.size*ratio-t.oil),water=Math.max(0,t.size*(1-ratio)-t.water);
 const error=oil>s.fluids[key]+1e-9?(m.oil?'Oil drum needed':'Concentrate needed'):water>availableWater(s)+1e-9?(s.water?'Daily water limit':'Water disconnected'):'';
 return {key,oil,water,error}
}
export function fill(s,m){
 const {key,oil,water,error}=need(s,m),f=s.fluids,t=m.tank;
 if(error||oil+water<1e-9)return false;
 if(volume(t)>0)t.tops++;
 f[key]=Math.max(0,f[key]-oil);f[key+'Used']+=oil;
 f.waterUsed+=water;f.waterToday+=water;
 t.oil+=oil;t.water+=water;
 return true
}
export function commission(s,m,example=false){
 const prev=m.tank,t=m.tank=tankFor(m);
 if(m.kind==='jet'){t.water=t.size;return}
 if(prev){t.size=prev.size;t.auto=prev.auto}
 if(example){
   t.oil=t.size*(m.oil?1:.1);t.water=t.size-t.oil
 }else fill(s,m)
}
export function readFluids(raw,p,n,flag){
 const s=p.shop,old=raw.version<7;
 const parse=(base,src)=>{
   for(const k in base){
     if(typeof base[k]==='boolean')base[k]=flag(src[k]);
     else{n(src[k],k==='size'?1:0,k==='size'?5000:1e12);base[k]=src[k]}
   }
   return base
 };
 s.fluids=old?reserves(s.oil,s.concentrate):parse(reserves(),raw.shop.fluids);
 p.bays.forEach((m,i)=>{
   if(old){m.fluid=m.oil?.01:.04;commission(s,m,true);return}
   const t=m.tank=parse(tankFor(m),raw.bays[i].tank);
   if(m.kind==='jet'){if(t.oil||t.water!==t.size)throw Error('Invalid catcher bath');return}
   if(t.oil>t.size*(m.oil?1:.1)+1e-7||t.water>t.size*(m.oil?0:.9)+1e-7)throw Error('Invalid tank contents')
 })
}
// Drag-out potential in gal/h. A press returns the recoverable fraction
// to the same sump. Water evaporation is independent of chip recovery.
export function rates(m,kgPerPiece){
 if(m.kind==='jet')return {wet:0,evap:0,returned:0,net:0};
 const drag=m.fluid*(m.oil?1:.25),evap=m.oil?0:m.fluid*.75;
 const returned=m.press?Math.min(drag,m.rate*kgPerPiece*3600/m.cycle/gallonL):0;
 const wet=drag-returned+(m.oil&&m.fluid?5/8760:0);
 return {wet,evap,returned,net:wet+evap}
}
export function consume(s,m,hours,kgPerPiece){
 if(hours<=0||dry(m))return;
 const t=m.tank,{wet,evap,returned,net}=rates(m,kgPerPiece);
 if(net)hours=Math.min(hours,Math.max(0,(volume(t)-t.size*.75)/net));
 const drag=wet*hours,water=evap*hours,oil=drag*concentration(m)/100;
 t.hours+=hours;t.lost+=drag;t.returned+=returned*hours;t.evaporated+=water;
 t.oil=Math.max(0,t.oil-oil);t.water=Math.max(0,t.water-(drag-oil)-water);
 s.bins[m.material][m.oil?'oilL':'mixL']+=returned*hours*gallonL;
 if(t.auto&&low(m))fill(s,m)
}
