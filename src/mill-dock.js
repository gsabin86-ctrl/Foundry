import {Parts} from './models.js';
import {center,tag} from './shop.mjs';
import {millDock} from './drive.mjs';
import {ease,source,interpolate,pickTime} from './transfer.mjs';
import {blankPallet,blankSeat} from './blank-pallet.js';
import {batch} from './materials.mjs';

const frame=0x223648,steel=0x8296a5,silver=0xc7d2db,rubber=0x16232c,
 blue=0x2762aa,amber=0xf7af28,mint=0x37d4b7;
const sides=[-1,1],half=Math.PI/2;
const {x:stationX,z:drop,y:deck}=millDock,lower=.278;

// Upper rollers feed the lift. A second track receives empty skids
// below the new load, so the fork pockets never face an occupied deck.
function rollers(b,y,from,to,n){
 const mid=(from+to)/2;
 for(const s of sides){
   b.fold(.512*s,y-.078,mid,.044,.118,to-from+.071,frame);
   b.box(.511*s,y-.024,mid,.044,.011,to-from+.071,steel)
 }
 for(let i=0;i<n;i++){
   const z=interpolate(from,to,i/(n-1));
   b.tube(0,y-.032,z,.064,.97,silver,'x');
   for(const s of sides){
     b.tube(.406*s,y-.032,z,.064,.063,rubber,'x');
     b.tube(.51*s,y-.032,z,.026,.064,steel,'x')
   }
 }
}

function stand(m){
 const b=new Parts();
 if(globalThis.document)b.shadow(0,-.651,1.846,3.069);
 for(const s of sides){
   for(const z of [drop-.396,drop+.36,-.409,.542]){
     b.fold(.566*s,.43,z,.052,.818,.059,frame);
     b.fold(.566*s,.028,z,.096,.047,.092,steel);
     b.tube(.566*s,.011,z,.095,.022,rubber)
   }
   // The forklift enters at negative X. Side rails and drive covers
   // stay below deck height so both tines can withdraw horizontally.
   b.fold(.563*s,.467,drop,.048,.062,.75,frame);
   b.fold(.544*s,.813,drop,.054,.128,.896,blue);
   b.box(.573*s,.766,drop,.008,.018,.89,amber);
   b.fold(.548*s,.208,drop,.052,.106,.898,frame);
   b.fold(.595*s,.472,.073,.061,.823,1.03,blue);
   b.box(.631*s,.477,.074,.013,.747,.951,frame);
   b.box(.641*s,.479,.074,.011,.697,.899,blue);
   for(let j=0;j<6;j++)b.box(.65*s,.239+.038*j,.206,.008,.016,.36,rubber);
   for(const z of [-.315,.459]){
     b.tube(.552*s,.516,z,.026,.763,silver);
     b.fold(.552*s,.112,z,.066,.088,.074,steel)
   }
   b.fold(.508*s,.889,.587,.086,.141,.049,amber)
 }
 rollers(b,deck,drop-.419,-.466,14);
 rollers(b,lower,drop-.419,-.466,14);
 // Brake motor, reduction housing, output shaft and registration stops.
 b.tube(.631,.674,drop,.152,.283,blue,'z');
 for(let i=0;i<6;i++)b.tube(.631,.674,drop-.09+i*.035,.163,.012,steel,'z');
 b.fold(.619,.666,drop+.201,.181,.189,.151,steel);
 b.tube(.578,.666,drop+.207,.08,.18,frame,'x');
 b.fold(0,.451,.57,1.137,.734,.056,blue);
 b.fold(0,.579,.605,.953,.244,.028,frame);
 b.box(0,.759,.607,1.122,.034,.024,amber);
 b.glow(.411,.349,.607,.102,.025,.019,mint);
 if(globalThis.document){
   b.sign(tag(m)+'    /    PICK',0,.581,.623,.874,.149,'white','#21343e');
   b.sign('RECEIVE',-.575,.819,drop,.697,.098,'white','#164679',-half);
   b.sign('EMPTIES',-.575,.209,drop,.655,.089,'white','#21343e',-half)
 }
 return b.done()
}

export function placeMillStock(p,m,i,scene,add){
 const z=center(p,i);
 const [,seatY,seatZ]=blankSeat(m,0),pick=source[2]-seatZ;
 const tray=stand(m),elevator=new Parts();
 tray.position.set(stationX,0,z);tray.name=tag(m)+' pallet shuttle';
 rollers(elevator,0,pick-.47,pick+.408,11);
 for(const s of sides){
   for(const end of [-.315,.459])elevator.tube(.552*s,-.084,end,.056,.094,steel);
   elevator.fold(.504*s,-.043,pick+.285,.046,.116,.207,amber)
 }
 const lift=elevator.done(),incoming=blankPallet(),active=blankPallet();
 lift.name='Empty skid lift';incoming.name='Receiving pallet';active.name='Pick pallet';
 tray.add(lift,incoming,active);
 // Earlier shops could request several full loads in one trip. Keep
 // that historical balance separate from the next one-layer transfer.
 let reserve;
 tray.update=(t,count,preview=false)=>{
   const a=m.stock,staged=preview?0:a.staged;
   const travel=staged&&!count?ease(a.transfer||0,0,1):0;
   incoming.visible=staged>0;
   if(incoming.visible){
     incoming.position.set(0,deck,interpolate(drop,pick,travel));
     incoming.update(m,Math.min(staged,batch))
   }
   const extra=Math.max(0,staged-batch);
   if(extra&&!reserve){
     reserve=blankPallet();reserve.name='Previous staged balance';
     reserve.position.set(0,lower,drop);tray.add(reserve)
   }
   if(reserve){
     reserve.visible=extra>0;
     if(reserve.visible)reserve.update(m,extra)
   }
   // The production clock accounts for a part at completion. Remove
   // that same blank from the deck the instant it enters the gripper.
   // Advance only the remaining seats, never refill from below.
   const picked=t>=pickTime&&count>0,last=count===1&&picked;
   const down=last?ease(t,3.25,8.75):0;
   const away=last?ease(t,9,18.5):0;
   lift.position.y=interpolate(deck,lower,last?down-ease(t,19,24):0);
   active.visible=count>0||(!preview&&a.used>0&&!extra);
   if(active.visible){
     const parked=!count;
     const pos=parked?1:away;
     active.position.set(0,parked?lower:interpolate(source[1]-seatY,lower,down),
       interpolate(pick,drop,pos));
     active.update(m,count,{picked,advance:picked?ease(t,3.4,11.4):0});
     if(last&&extra&&away>.02)active.visible=false
   }
 };
 tray.update(0,m.stock.local);
 scene.trays.set(m.id,tray);add(tray)
}
