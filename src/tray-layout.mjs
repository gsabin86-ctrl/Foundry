import {drawing} from './workpieces.mjs';

// Simulated tooling dimensions in mm. The pin axis is vertical so the
// widest finished diameter governs pitch. Two half-gaps protect the rim.
// The molded hand bin has its own fixed five-by-five set of wells.
export function trayLayout(m){
 const diameter=drawing(m).geometry.diameterMM;
 const width=80,clearance=8;
 const side=m.auto===false?5:Math.min(5,Math.floor(width/(diameter+clearance)));
 return {width,clearance,diameter,side,capacity:side*side}
}
