import {millFeatures,millTools,millProgram} from './mill-path.mjs';
import {jetFeatures,jetProgram} from './jet-path.mjs';
import {turningSpec} from './turning-path.mjs';
import {handlingSeconds,millUnloadSeconds,beltTime,cycleSecond} from './transfer.mjs';

// A drawing belongs to one machine family. Persist its code with stock so
// an index in one catalogue can never silently select another family's part.
const schedule={
 jet:['WJ-501','WJ-524','WJ-536'].map((code,job)=>[code,null,jetFeatures({job}).grade]),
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
// Compile once per machine, drawing and alloy. The cutting time comes
// from tool contact. The production interval also includes positioning,
// tool exchange and, for a mill, transfer between the stock and outfeed.
const cycleCache=new Map();
function clockFor(m,lathe){
 const key=[m.kind,m.size,m.job,m.material,!!m.highPressure].join('/');
 if(!cycleCache.has(key)){
   const {duration:program,cutting}=lathe??(turned(m)?turningSpec(m):m.kind==='jet'?jetProgram(m):millProgram(m));
   const handling=turned(m)?0:handlingSeconds;
   cycleCache.set(key,Object.freeze({cycle:program+handling,program,cutting,handling}))
 }
 return cycleCache.get(key)
}
function make(kind,job,grade,sizeId){
 const [code,title]=schedule[kind][job],m={kind,job,material:grade,size:sizeId};
 const round=turned(m),jet=kind==='jet',geometry=round?turningSpec(m):jet?jetFeatures(m):millFeatures(m);
 const {cycle}=clockFor(m,round?geometry:null);
 const name=title||geometry.name,tools=(round||jet?geometry.tools:millTools(m)).map(t=>t.replace(/^T\d+ · /,''));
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
   yieldCount=jet?1:sawYield;
   size=(jet?geometry.finished:[width,height,thickness]).join(' × ')+' mm';
   stock=jet?[width,height,thickness].join(' × ')+' mm plate':size+' blank'
 }
 const chipKg=Math.max(.001,Math.round(kg(blank-net,grade)*1000)/1000);
 const weight=lb(kg(net,grade));
 return {code,kind,job,name,round,geometry,tools,size,stock,barIn,cycle,grade,weight,
   net,blank,chipKg,yieldCount,blankLb:lb(kg(blank,grade)),
   lengthLb:lb(kg(jet?blank:stockArea(round,geometry)*stockLength,grade)),
   row:[name,code,tools.join('|'),cycle,chipKg,grade]}
}
function stockArea(round,g){return round?Math.PI*g.mm*g.mm/4:g.height*g.thickness}
const catalog=Object.fromEntries(Object.entries(schedule).map(([kind,rows])=>[kind,
 rows.map((row,job)=>density.map((_,grade)=>make(kind,job,grade)))]));
export const jobs=Object.fromEntries(Object.entries(schedule).map(([kind,rows])=>[kind,
 rows.map((row,i)=>catalog[kind][i][row[2]].row)]));
// The twin carries an extra rear tool. Its edge break follows the part
// into inspection, tray geometry, tool inventory and the chip balance.
const twins=schedule.turn.map((_,job)=>density.map((_,grade)=>make('turn',job,grade,'tcTwin')));
export function drawing(m){
 const rows=Object.hasOwn(catalog,m.kind)&&(m.kind==='turn'&&m.size==='tcTwin'?twins:catalog[m.kind])[m.job];
 const part=rows&&rows[m.material??schedule[m.kind][m.job][2]];
 if(!part)throw Error('Unknown drawing for this machine');
 return part
}
export function cycleTimes(m){
 const {kind,size,job}=m;
 return clockFor({kind,size,job,material:drawing(m).grade,highPressure:m.highPressure})
}
export const minimumCycle=m=>cycleTimes(m).cycle;
export function retime(m,trimPadding=false){
 const cycle=cycleTimes(m).cycle;
 if(m.cycle===cycle)return;
 if(trimPadding&&m.cycle>cycle){
   // Rev Y and its immediate predecessors ran this exact program with
   // padding after the last move. Preserve the cut or unload in progress.
   // If already in the hold, resume at the handoff. A turn awaiting credit
   // completes on the next tick so loading a save never books a part.
   if(turned(m))m.seconds=Math.min(m.seconds,cycle);
   else if(m.seconds>cycle-millUnloadSeconds){
     // Anchor to the exact release instant used by laneState. Subtracting
     // a large dwell directly can round an already-sent pallet backwards.
     const elapsed=m.seconds-cycleSecond(m,beltTime);
     m.seconds=Math.max(cycle-millUnloadSeconds,cycleSecond({cycle},beltTime)+elapsed)
   }
 }else if(m.seconds){
   // Earlier programs or a machine change can have different paths.
   m.seconds=m.seconds/m.cycle*cycle
 }
 if(m.seconds>=cycle)m.seconds=cycle-1e-7;
 m.cycle=cycle
}
export const getJob=m=>drawing(m).row;
export const stockFits=m=>!m.stock||(!m.stock.drawing||m.stock.drawing===drawing(m).code)&&
  (m.kind!=='jet'||m.stock.method==='buy')&&
  (!turned(m)||m.stock.method==='buy'&&Math.abs(m.stock.diameter-drawing(m).barIn)<1e-6);
export const lengthYield=m=>m.stock?.legacyYield?(turned(m)?(m.kind==='swiss'?48:24):12):drawing(m).yieldCount;
