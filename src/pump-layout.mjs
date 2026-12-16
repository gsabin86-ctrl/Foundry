import {machineSize} from './sizes.mjs';

// Metres from the cell datum. Keep the long side parallel to the rear
// panel so the lift can back a full hopper out along the cross aisle.
// With a press the service end moves to the left of the sack stand.
export function pumpBounds(m){
 return {x:m.press?-1.67:-.674,z:-Math.max(.88,machineSize(m).d/2)-(machineSize(m).twin?.271:.292),w:1.36,d:.39,h:1.24}
}

// Cable gland on the small electrical enclosure, in the same frame.
export function pumpDrop(m){
 const {x,z}=pumpBounds(m);
 return [x+.469,.651,z+.114]
}

// Illustrative per-cell upgrade. Its own drop is always three-phase.
export const pressureKit={name:'High-pressure coolant pump',cost:12500,amps:12};
export const pressureUse=m=>m.kind==='swiss'||m.kind==='turn'?
 'Through-tool drilling and external jets for rough turning and parting.':
 'Through-spindle coolant for faster drilling.';
