// Representative game parameters, not a machine program. The VF and UMC
// classes use standard (non-SS) Haas 40-taper XYZ limits in inches/minute.
// Simulated drives use constant acceleration to/from rated speed. Short
// moves can be triangular and never reach the rapid limit.
import {machineSize} from './sizes.mjs';
import {pressureCut} from './fluids.mjs';

const inch=25.4;
export const millScale=.001; // metres per drawing millimetre
const limits={vf1:1000,vf2:1000,vf3:1000,vf4:1000,vf5:710,vf6:600,umc500:900,umc750:900,umc1000:900};
export const rapidLimit=m=>limits[machineSize(m).id];

// Approximate the full-slot chip load curves between 3/8, 1/2, 3/4 and
// 1 in cutter diameters. Helical H45AL-3 for nonferrous, HSV-4 for
// stainless and titanium. Drill approximations follow Titan's general
// purpose carbide table for two lips, 3/8 to 1/2 in.
const tooling=[
 // teeth, surface ft/min, slot thou/tooth, drill surface ft/min and thou/tooth
 [3,2100,[2.4,3.2,4.6,5.8],250,5.5],
 [4, 265,[1.3,1.7,2.4,3.0],175,3.6],
 [3, 770,[2.5,3.3,4.7,6.0],300,3.8],
 [4, 180,[1.2,1.6,2.3,2.9],200,3.5]
];
export const flutes=m=>tooling[m.material??0][0];
export function cutData(m,endMill,drill){
 const [teeth,sfm,load,drillSfm,drillLoad]=tooling[m.material??0];
 const rpmAt=(d,s)=>Math.min(8100,Math.round(s*12*inch/(Math.PI*d)));
 const rpm=rpmAt(endMill.diameter,sfm),drillRpm=rpmAt(drill.diameter,drillSfm);
 const d=endMill.diameter/inch,x=[.375,.5,.75,1],i=d<.5?0:d<.75?1:2;
 const ipt=(load[i]+(load[i+1]-load[i])*(d-x[i])/(x[i+1]-x[i]))/1000;
 const full=rpm*teeth*ipt*inch;
 // A full-width floor skim still has both walls alongside the tool.
 // Slow the centre-cut entry and derate a flat drill on an inclined face.
 const pump=pressureCut(m,'drill');
 return {rpm,drillRpm,rough:full,finish:full*.8,plunge:full*.16,pressure:pump?.mode,
   drill:drillRpm*2*drillLoad/1000*inch*(drill.angle?.65:1)*(pump?.factor??1)}
}

function profile(distance,limit,accel){
 const peak=Math.min(limit,Math.sqrt(distance*accel));
 const ramp=peak/accel,time=distance?distance/peak+ramp:0;
 return {time,at(t){
   if(t<=0)return 0;
   if(t>=time)return 1;
   if(t<ramp)return accel*t*t/(2*distance);
   if(t>time-ramp)return 1-accel*(time-t)**2/(2*distance);
   return peak*(t-ramp/2)/distance
 },speed:t=>Math.max(0,Math.min(peak,t*accel,(time-t)*accel))}
}
export const slideProfile=(mm,ipm)=>profile(mm,ipm*inch/60,4000);
export function traverse(from,to,ipm){
 const span=keys=>Math.max(...keys.map(k=>Math.abs(to[k]-from[k])));
 // The slides share the displacement fraction of the longest linear
 // axis. An indexed B/C move runs in parallel at up to 50 degrees/sec.
 const linear=slideProfile(span(['X','Y','Z']),ipm);
 const rotary=profile(span(['B','C']),50,250);
 return {linear,rotary,seconds:Math.max(linear.time,rotary.time)}
}

// Instantaneous swept cross section in mm². Its integral over the
// feed stroke equals the chip volume of the drawing, including the
// entry disk. Straighten the last diameter of a curved loop to estimate
// how much of the advancing edge is already over the entry cut.
export function removal(c,block,t){
 const d=c.diameter,disk=Math.PI*d*d/4;
 let area=disk;
 if(block.mill){
   const remaining=(1-t)*c.length;
   const overlap=c.type==='slot'||remaining>=d?0:Math.sqrt(d*d-remaining*remaining);
   area=(d-overlap)*block.docMM
 }else if(c.point){
   area*=Math.min(1,t*block.length/c.point)**2
 }else if(c.angle){
   const u=Math.min(1,t*block.length/(block.length-c.depth)-1);
   area*=(Math.acos(-u)+u*Math.sqrt(1-u*u))/Math.PI
 }
 return area*block.rate/inch**3
}
