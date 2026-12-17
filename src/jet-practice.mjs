import {jetProgram,jetAt,jetLimits} from './jet-path.mjs';

// In dry mode the plate stays clamped. Intersect the entire jog or MDI
// segment with both clamp envelopes, including the nozzle tip radius.
function crosses(from,to,box){
 let enter=0,leave=1;
 for(const [axis,[lo,hi]] of Object.entries(box)){
   const a=from[axis],d=to[axis]-a;
   if(!d){
     if(a<lo||a>hi)return false
   }else{
     const start=(lo-a)/d,end=(hi-a)/d;
     enter=Math.max(enter,Math.min(start,end));
     leave=Math.min(leave,Math.max(start,end));
     if(enter>leave)return false
   }
 }
 return true
}

// Foundry practice coordinates are relative to the top centre of this
// plate. The dry-run reference parks the raised head at the rear left.
export function jetPractice(m){
 const program=jetProgram(m),axes=['X','Y','Z'];
 const home={X:jetLimits.X[0],Y:jetLimits.Y[1],Z:jetLimits.Z[1]};
 const start=jetAt(m,0);
 const w=program.features.width/2,clamps=[-1,1].flatMap(side=>[
   {X:[w-13,w+59].map(x=>x*side).sort((a,b)=>a-b),Y:[-28,28],Z:[0,31]},
   {X:[w+59,w+119].map(x=>x*side).sort((a,b)=>a-b),Y:[-16,16],Z:[0,6]}
 ]);
 function validate(from,to){
   if(clamps.some(clamp=>crosses(from,to,clamp)))return 'Raise Z to 32 mm to clear the plate clamps.'
 }
 function manual(position){
   return {...start,axes:position,x:position.X,y:position.Y,z:position.Z,
     stage:'Dry positioning',rapid:false,ipm:0,feedRate:0,contact:false,jet:false}
 }
 return {program,axes,limits:jetLimits,origin:start.axes,home,homeOrder:['Z','Y','X'],
   maxRPM:0,pathIPM:program.rapidIPM,manual,validate,auto:seconds=>jetAt(m,seconds/program.duration)}
}
