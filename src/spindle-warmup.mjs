import {warmupSeconds} from './shift.mjs';
import {shiftSpeed,spindle} from './turn-motion.mjs';

// Illustrative no-load warm-up. Integrating the ramps against shop time
// keeps spindle orientation repeatable across pause, save and fast-forward.
const track=[];
for(let i=0;i<3;i++)shiftSpeed(track,i*warmupSeconds/3,500*(i+1),100);
shiftSpeed(track,warmupSeconds-5,0,300);
export const warmSpindle=seconds=>spindle(track,seconds);
