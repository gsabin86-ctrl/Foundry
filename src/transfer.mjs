// A single reversible clock owns the part. Local X runs along the cell,
// +Z faces the aisle. All targets are the centre of the 360 × 248 × 80 billet.
export const pickTime=1.23,loadTime=40,seatTime=32.05,depositTime=32.1,releaseTime=32.48,beltTime=34.05;
export const millTime=m=>loadTime*m.seconds/m.cycle;
export const inCycle=m=>Number(m.stock.local>0&&millTime(m)>=pickTime);
export const ease=(t,a,b)=>{
 const v=Math.min(1,Math.max(0,(t-a)/(b-a)));
 return v*v*(3-2*v)
};
export const interpolate=(a,b,u)=>a+(b-a)*u;
export const source=[-3.69,1.105,.394];
export function sites(kind){
 const five=kind==='five';
 return {vise:[-.133,five?1.23:1.112,five?.79:.693],belt:[(five?1.415:1.31)+.36,1.226,.55]}
}
function path(kind){
 const {vise:v,belt:b}=sites(kind),s=source;
 const high=1.396,aisle=1.72,park=[-1.97,high,aisle];
 const clear=p=>[p[0],high,p[2]],carry=p=>[p[0],high,aisle];
 return [
   [0,clear(s),'Approach blank'],[.85,s,'Grip blank'],[1.27,s,'Lift blank'],
   [2.05,clear(s),'Clear magazine'],[3.33,carry(s),'Carry to mill'],
   [6.72,carry(v),'Enter open mill'],[7.97,clear(v),'Seat in vise'],[8.83,v,'Clamp vise'],
   [9.57,v,'Clear vise'],[10.18,clear(v),'Withdraw'],[11.28,carry(v),'Close doors'],
   [13.2,park,'Machine part'],[22.94,park,'Open doors'],[24.15,carry(v),'Reach for part'],
   [25.12,clear(v),'Lower to part'],[25.84,v,'Grip finished part'],[26.24,v,'Release vise'],
   [26.6,v,'Lift from vise'],[27.23,clear(v),'Clear mill'],[28.24,carry(v),'Carry to conveyor'],
   [30.24,carry(b),'Position on pallet'],[31.37,clear(b),'Set down part'],[seatTime,b,'Release part'],
   [releaseTime,b,'Clear conveyor'],[33.12,clear(b),'Dispatch pallet'],[34.14,carry(b),'Return to stock'],
   [38.77,carry(s),'Reach over tray'],[loadTime,clear(s),'Approach blank']
 ]
}
const paths={five:path('five'),mill:path('mill')};
export function tendAt(kind,t){
 const p=paths[kind],e=(a,b)=>ease(t,a,b);
 let i=0;
 while(i<p.length-2&&p[i+1][0]<=t)i++;
 const [when,from,stage]=p[i],[end,to]=p[i+1];
 const tcp=from.map((x,j)=>interpolate(x,to[j],e(when,end)));
 const first=e(.88,pickTime)-e(9.17,9.52),last=e(25.88,26.21)-e(depositTime,32.44);
 const door=e(4.82,6.58)-e(11.34,12.67)+e(22.95,24.13)-e(28.3,29.95);
 const table=e(4.67,6.59)-e(11.32,13.14)+e(22.79,24.5)-e(28.35,30.09);
 const clamped=e(8.84,9.14)-e(26.25,26.58);
 const cut=Math.min(1,Math.max(0,(t-13.2)/9.51));
 return {t,tcp,stage,door,table,clamped,cut,gap:.219-.039*(first+last),
   held:(t>=pickTime&&t<9.17)||(t>=26.21&&t<depositTime),
   stock:t<pickTime||t>=35.2,loaded:t>=9.17&&t<26.21,finished:t>=22.71,
   milling:t>=13.2&&t<22.71,deposit:t>=depositTime}
}
