import {drawing} from './workpieces.mjs';

// One labeled bin per tool assignment. Identical cutters at separate
// machines have separate spare stock. The tool in the spindle stays put.
export const storageTypes={
 manual:{title:'Manual cabinet',columns:5,amps:0,cost:0},
 vending:{title:'Automated vending',columns:6,amps:4,cost:16000}
};
export const hasHolders=m=>m.kind==='mill'||m.kind==='five';
export const hasTable=m=>!m.auto;
export const toolKey=i=>'T'+String(i+1).padStart(2,'0');
export const cribName=i=>'CR-'+String(i+1).padStart(2,'0');
export const spareAt=(m,i)=>m.spares?.includes(i)??false;
export function readTooling(raw,plan){
 const mode=raw.shop?.toolCrib??'manual';
 if(typeof mode!=='string'||!Object.hasOwn(storageTypes,mode))throw Error('Invalid tool crib');
 plan.shop.toolCrib=mode;
 plan.bays.forEach((m,i)=>{
   const old=raw.bays[i],out=old.spares??[],{tools,geometry}=drawing(m);
   // A dedicated Swiss rougher moved the profiler, parting blade and
   // rear tool one slot along. Keep issued spares with the same cutter.
   const shifted=old.timing!==3&&geometry.rougher;
   const count=tools.length-(shifted?1:0);
   if(!Array.isArray(out)||out.length>count||new Set(out).size!==out.length||
      out.some(j=>!Number.isInteger(j)||j<0||j>=count))throw Error('Invalid tool assignment');
   m.spares=out.map(j=>shifted&&j>=geometry.axials?j+1:j)
 })
}
export function moveSpare(m,i){
 if(!Number.isInteger(i)||i<0||i>=drawing(m).tools.length)throw Error('Missing tool');
 const issue=!spareAt(m,i);
 m.spares=issue?[...(m.spares||[]),i]:m.spares.filter(j=>j!==i);
 return issue
}
// The first cabinet is always present, even on a new floor. Fixed
// hardware includes the manual cabinets and local setup equipment.
// Vending upgrades have their own purchase price and service drops.
export function cribLoad(p,mode=p.shop.toolCrib){
 const spec=storageTypes[mode||'manual'],size=spec.columns*6;
 const used=p.bays.reduce((n,m)=>n+drawing(m).tools.length,0);
 const count=Math.max(1,Math.ceil(used/size));
 return {size,count,used,capacity:size*count,amps:spec.amps*count,drops:spec.amps?count:0,cost:spec.cost*count}
}
export function toolPlan(p,mode=p.shop.toolCrib){
 const load=cribLoad(p,mode),{columns}=storageTypes[mode||'manual'];
 const entries=[],types=new Set();
 let out=0;
 // Machine IDs give a stable order when the floor regroups by family.
 for(const m of [...p.bays].sort((a,b)=>a.id-b.id)){
   drawing(m).tools.forEach((name,index)=>{
     const slot=entries.length%load.size,unit=Math.floor(entries.length/load.size);
     const bin=String.fromCharCode(65+Math.floor(slot/columns))+(slot%columns+1);
     const issued=spareAt(m,index);
     entries.push({m,name,index,unit,slot,bin,issued});
     types.add(name);if(issued)out++
   })
 }
 return {...load,entries,types:types.size,out,holders:p.bays.filter(hasHolders).length,tables:p.bays.filter(hasTable).length}
}
