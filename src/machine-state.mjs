import {handCall} from './cell-pass.mjs';
import {cartFull} from './carts.mjs';
import {rackFull,shelfFull} from './outfeed.mjs';
import {poweredDown,warming,onShift,finishBlocked} from './shift.mjs';
import {active} from './ops.mjs';
import {hasOperator} from './materials.mjs';
import {gateHold} from './handling.mjs';
import {jetStop} from './jet-service.mjs';
import {dry} from './fluids.mjs';
import {stockFits} from './workpieces.mjs';
import {roundStock} from './drive.mjs';

// Reuse immutable values across the tower, guard, board and job panel.
// Re-evaluate the actual machine each time, even when shop time is paused.
const signal=(state,reason)=>Object.freeze({state,reason});
const running=signal('production','Running'),unattended=signal('production','Lights out');
const shutdown=signal('off','Powered down');
export const spindleStart=signal('idle','Spindle warm-up');
const service=signal('alarm','Headstock door open');
const open=signal('alarm','Gate open'),reset=signal('alarm','Restart needed');
const mismatch=signal('alarm','Change stock · new lot'),coolant=signal('alarm','Coolant needed');
const done=signal('idle','Complete'),off=signal('idle','Off shift');
const operator=signal('idle','Operator needed'),finish=signal('idle','Finishing needs staff');
const passing=signal('idle','Operator moving parts in cell');
const cartWait=signal('idle','Cell exit full · waiting for cart');
const waiting=signal('idle','Pickup rack full · waiting for transfer');
const discharge=signal('idle','Discharge shelf full · check the route');
const stock=signal('idle','Waiting for stock'),delivery=signal('idle','Stock delivery');
const feeder=signal('idle','Waiting for bar loading'),tray=signal('idle','Waiting for tray');

export function machineState(s,m){
 if(poweredDown(s,m))return shutdown;
 // A top-off or delivery does not interrupt a cycle with usable stock.
 if(active(s,m))return onShift(s)?running:unattended;
 if(m.kind==='swiss'&&m.headDoor==='open')return service;
 if(gateHold(m))return m.guard==='open'?open:reset;
 if(!stockFits(m))return mismatch;
 if(dry(m))return coolant;
 const fault=jetStop(s,m);
 if(fault)return signal('alarm',fault);
 if(warming(s,m))return spindleStart;
 if(m.done>=m.target)return done;
 if(handCall(m)&&hasOperator(s,m))return passing;
 if(cartFull(s,m))return cartWait;
 if(shelfFull(m))return discharge;
 if(rackFull(m))return waiting;
 if(!hasOperator(s,m))return onShift(s)?operator:off;
 if(finishBlocked(s,m))return onShift(s)?finish:off;
 if(!m.stock.local){
   if(s.line.haul?.id===m.id&&!s.line.haul.placed)return delivery;
   if(m.stock.staged)return roundStock(m)?feeder:tray;
   return stock
 }
 return off
}
