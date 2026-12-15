import {drawing} from './workpieces.mjs';

// Simulated tooling dimensions in mm. The pin axis is vertical so the
// widest finished diameter governs pitch. Two half-gaps protect the rim.
// The molded hand bin has a wider insert for fingers. Both options use
// the same dimensions for counting and placing the actual pockets.
export function trayLayout(m){
 const diameter=drawing(m).geometry.diameterMM;
 const width=m.auto===false?160:80,clearance=8;
 const side=Math.min(5,Math.floor(width/(diameter+clearance)));
 return {width,clearance,diameter,side,capacity:side*side}
}
