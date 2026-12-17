import {ft} from './floor.mjs';
import {yardWidth,doorZ} from './handling.mjs';

// Longitudinal limits measured from the chip loading door. Leave the
// full turning pocket beyond the sixth sack stack, even on small sites.
export const rear=-15,front=20.65,truckLane=3.79;
export function apronBounds(p){
 const edge=p.width*ft/2+yardWidth,z=doorZ(p);
 return {west:-edge,east:edge,north:z+rear,south:z+front}
}
