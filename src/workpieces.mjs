import {millFeatures,millTools,millCutSeconds} from './mill-path.mjs';
import {turningSpec,turnSeconds} from './turning-path.mjs';

import {handlingSeconds} from './transfer.mjs';

// A drawing belongs to one machine family. Persist its code with stock so
// an index in one catalogue can never silently select another family's part.
const schedule={
 swiss:[['AS-102','Sensor sleeve',1],['AS-118','Instrument pin',2],['AS-121','Cabin latch bushing',3]],
 turn:[['AT-214','Bearing collar',1],['AT-227','Instrument bezel',0],['AT-254','Cable guide roller',2]],
 mill:[['AM-304',null,0],['AM-326',null,3],['AM-369',null,1]],
 five:[['AF-405',null,3],['AF-451',null,0],['AF-478',null,1]]
};
export const turned=m=>m.kind==='swiss'||m.kind==='turn';
export const stockLength=3657.6;
export const sawYield=Math.floor((stockLength-50)/(180+3.2));
const density=[2.70,8.03,8.50,4.43]; // scenario g/cm³ in alloy catalogue order
const kg=(mm3,grade)=>mm3*density[grade]*1e-6;
const inch=25.4;
const lb=mass=>Math.round(mass/.45359237*1000)/1000;
function make(kind,job,grade){
 const [code,title]=schedule[kind][job],m={kind,job,material:grade};
 const round=turned(m),geometry=round?turningSpec(m):millFeatures(m);
 const cycle=round?geometry.duration:Math.round(millCutSeconds(m)+handlingSeconds);
 const name=title||geometry.name,tools=(round?geometry.tools:millTools(m)).map(t=>t.replace(/^T\d+ · /,''));
 let blank,net,yieldCount,stock,size,barIn=0;
 if(round){
   const {form,lengthMM:L,mm,diameterMM:od,boreMM:bore}=geometry;
   const area=Math.PI*mm**2/4;
   // Integrate successive truncated cones and remove the through bore.
   let volume=0;
   for(let j=1;j<form.length;j++){
     const [s,a]=form[j-1],[t,b]=form[j];
     volume+=area*L*(t-s)*(a*a+a*b+b*b)/3
   }
   // A 45° internal edge break removes a frustum minus its through bore.
   const c=geometry.edge/geometry.scale;
   net=volume-Math.PI*bore*bore*L/4-Math.PI*c*c*(bore/2+c/3);
   const pitch=L+(kind==='swiss'?2.5:4);
   blank=area*pitch;
   yieldCount=Math.floor((stockLength-150)/pitch);
   barIn=Number((mm/inch).toFixed(4));
   stock='Ø'+mm+' mm · '+barIn+'″ round bar';
   size='Ø'+od+' × '+L+' mm'+(bore?' · Ø'+bore+' thru':' · solid')+(c?' · C'+c+' rear':'')
 }else{
   const {width,height,thickness,removed}=geometry;
   blank=width*height*thickness;net=blank-removed;
   yieldCount=sawYield;
   size=width+' × '+height+' × '+thickness+' mm';
   stock=size+' blank'
 }
 const chipKg=Math.max(.001,Math.round(kg(blank-net,grade)*1000)/1000);
 const weight=lb(kg(net,grade));
 return {code,kind,job,name,round,geometry,tools,size,stock,barIn,cycle,grade,weight,
   net,blank,chipKg,yieldCount,blankLb:lb(kg(blank,grade)),
   lengthLb:lb(kg(stockArea(round,geometry)*stockLength,grade)),
   row:[name,code,tools.join('|'),cycle,chipKg,grade]}
}
function stockArea(round,g){return round?Math.PI*g.mm*g.mm/4:g.height*g.thickness}
const catalog=Object.fromEntries(Object.entries(schedule).map(([kind,rows])=>[kind,
 rows.map((row,job)=>density.map((_,grade)=>make(kind,job,grade)))]));
export const jobs=Object.fromEntries(Object.entries(schedule).map(([kind,rows])=>[kind,
 rows.map((row,i)=>catalog[kind][i][row[2]].row)]));
export function drawing(m){
 const rows=Object.hasOwn(catalog,m.kind)&&catalog[m.kind][m.job];
 const part=rows&&rows[m.material??schedule[m.kind][m.job][2]];
 if(!part)throw Error('Unknown drawing for this machine');
 return part
}
// Machine travel rates can differ even on the same print. The catalogue
// keeps the default-size row for each grade. Never include an operator's
// optional extra dwell when computing the shortest possible program.
const cycleCache=new Map();
export function minimumCycle(m){
 const part=drawing(m);
 if(!m.size)return part.cycle;
 const key=[m.kind,m.size,m.job,part.grade].join('/');
 if(!cycleCache.has(key)){
   const order={kind:m.kind,size:m.size,job:m.job,material:part.grade};
   cycleCache.set(key,part.round?turnSeconds(order):Math.round(millCutSeconds(order)+handlingSeconds))
 }
 return cycleCache.get(key)
}
export function retime(m,automatic){
 const min=minimumCycle(m);
 if(automatic||m.cycle<min){
   m.seconds=m.seconds/m.cycle*min;
   m.cycle=min
 }
}
export const getJob=m=>drawing(m).row;
export const stockFits=m=>!m.stock||(!m.stock.drawing||m.stock.drawing===drawing(m).code)&&
  (!turned(m)||m.stock.method==='buy'&&Math.abs(m.stock.diameter-drawing(m).barIn)<1e-6);
export const lengthYield=m=>m.stock?.legacyYield?(turned(m)?(m.kind==='swiss'?48:24):12):drawing(m).yieldCount;
