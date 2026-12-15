import {Parts} from './models.js';
import {center,tag,mx} from './shop.mjs';
import {millDock} from './drive.mjs';
import {ease,source,blankSource,interpolate,pickTime,palletLayout} from './transfer.mjs';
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

function stand(m,extension){
 const b=new Parts();
 if(globalThis.document)b.shadow(0,-.651,1.846,3.069);
 for(const s of sides){
   for(const z of [drop-.396,drop+.36,-.409,.542+extension]){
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
   b.fold(.595*s,.472,.073+extension/2,.061,.823,1.03+extension,blue);
   b.box(.631*s,.477,.074+extension/2,.013,.747,.951+extension,frame);
   b.box(.641*s,.479,.074+extension/2,.011,.697,.899+extension,blue);
   for(let j=0;j<6;j++)b.box(.65*s,.239+.038*j,.206,.008,.016,.36,rubber);
   for(const z of [-.315,.459+extension]){
     b.tube(.552*s,.516,z,.026,.763,silver);
     b.fold(.552*s,.112,z,.066,.088,.074,steel)
   }
   b.fold(.508*s,.889,.587+extension,.086,.141,.049,amber)
 }
 rollers(b,deck,drop-.419,-.466,14);
 rollers(b,lower,drop-.419,-.466,14);
 // Brake motor, reduction housing, output shaft and registration stops.
 b.tube(.631,.674,drop,.152,.283,blue,'z');
 for(let i=0;i<6;i++)b.tube(.631,.674,drop-.09+i*.035,.163,.012,steel,'z');
 b.fold(.619,.666,drop+.201,.181,.189,.151,steel);
 b.tube(.578,.666,drop+.207,.08,.18,frame,'x');
 b.at(0,extension);
 b.fold(0,.451,.57,1.137,.734,.056,blue);
 b.fold(0,.579,.605,.953,.244,.028,frame);
 b.box(0,.759,.607,1.122,.034,.024,amber);
 b.glow(.411,.349,.607,.102,.025,.019,mint);
 if(globalThis.document){
   b.sign(tag(m)+(m.auto?'    /    PICK':'    /    TRANSFER'),0,.581,.623,.874,.149,'white','#21343e');
   b.at(0,0);
   b.sign('RECEIVE',-.575,.819,drop,.697,.098,'white','#164679',-half);
   b.sign('EMPTIES',-.575,.209,drop,.655,.089,'white','#21343e',-half)
 }
 return b.done()
}

// The docking position is fixed regardless of which pocket is in use.
export function blankCartPosition(m){
 return {x:mx+blankSource(m)[0],z:palletLayout.cart,crossZ:palletLayout.shuttle}
}

// A right-angle transfer behind the cart bridges the gap to the lift.
// The skid rolls sideways first, then straight out to the locked casters.
function crossTransfer(dx,pick){
 const b=new Parts(),start=.57,end=dx+.485,span=end-start;
 for(const s of sides){
   b.fold((start+end)/2,deck-.086,pick+s*.413,span,.099,.04,frame);
   b.fold(dx+s*.421,.41,pick,.054,.82,.054,steel);
   b.fold(dx+s*.421,.022,pick,.12,.044,.143,frame)
 }
 const n=Math.ceil(span/.094);
 for(let i=0;i<n;i++){
   const x=start+(i+.5)*span/n;
   b.tube(x,deck-.032,pick,.064,.836,silver,'z');
   for(const s of sides)b.tube(x,deck-.032,pick+s*.323,.064,.056,rubber,'z')
 }
 // A pair of narrow belts picks up the skid's two outside runners.
 for(const s of sides)b.box(dx+s*.392,deck-.023,pick,.071,.046,.865,rubber);
 const bridge=b.done();bridge.name='Pallet cross transfer';return bridge
}

function blankCart(m){
 const b=new Parts();
 if(globalThis.document)b.shadow(0,0,1.52,1.35);
 for(const s of sides){
   const x=s*.436;
   for(const z of [-.337,.337]){
     b.tube(x,.063,z,.126,.045,rubber,'x');
     b.tube(x,.063,z,.079,.048,steel,'x');
     b.tube(x,.063,z,.028,.074,silver,'x');
     for(const side of sides)b.beam([x+side*.029,.063,z],[x+side*.029,.14,z-.024],.009,.039,steel);
     b.tube(x,.145,z-.024,.082,.021,frame);
     if(z>0)b.fold(x,.126,z+.04,.068,.011,.056,amber,.26);
     b.fold(x,.52,z-.024,.048,.724,.048,blue)
   }
   b.fold(.482*s,deck-.049,0,.035,.092,.885,blue);
   b.fold(.486*s,deck+.012,0,.026,.031,.86,steel);
   b.box(.483*s,.222,0,.023,.062,.81,blue)
 }
 b.fold(0,.177,0,.972,.042,.842,frame);
 b.fold(0,.204,0,.943,.012,.816,steel);
 b.fold(0,.824,.396,.989,.134,.065,blue);
 b.box(0,.874,.43,.964,.012,.004,amber);
 for(let i=-4;i<=4;i++)b.tube(0,deck-.032,i*.099,.064,.937,silver,'x');
 for(const s of sides)b.tube(s*.37,.732,.398,.026,.096,steel,'z');
 b.tube(0,.732,.446,.026,.764,silver,'x');
 b.tube(0,.732,.446,.033,.502,rubber,'x');
 if(globalThis.document)b.sign(tag(m)+'    /    BLANKS',0,.816,.432,.65,.087,'white','#21343e');
 const cart=b.done();cart.name='Blank cart';return cart
}

export function placeMillStock(p,m,i,scene,add){
 const z=center(p,i);
 const [,seatY]=blankSeat(m,0);
 const cart=m.auto===false?blankCartPosition(m):null;
 // The robot's longer roller bed brings the rear row into arm reach
 // while retaining the forklift drop and the lower empty return.
 const pick=cart?palletLayout.shuttle:palletLayout.robot,extension=pick-palletLayout.shuttle;
 const dx=cart?cart.x-stationX:0;
 const tray=stand(m,extension),elevator=new Parts();
 tray.position.set(stationX,0,z);tray.name=tag(m)+' pallet shuttle';
 if(cart){
   const trolley=blankCart(m);
   trolley.position.set(dx,0,cart.z);
   tray.add(crossTransfer(dx,pick),trolley)
 }
 rollers(elevator,0,palletLayout.shuttle-.47,pick+.408,cart?11:15);
 for(const s of sides){
   for(const end of [-.315,.459+extension])elevator.tube(.552*s,-.084,end,.056,.094,steel);
   if(!cart||s<0)elevator.fold(.504*s,-.043,pick+.285,.046,.116,.207,amber)
 }
 const lift=elevator.done(),incoming=blankPallet(!!cart),active=blankPallet(!!cart);
 lift.name='Empty skid lift';incoming.name='Receiving pallet';active.name='Pick pallet';
 tray.add(lift,incoming,active);
 // Run the same path in reverse for overages and empty skids. Keep
 // ownership with the one incoming pallet until the stock ledger flips.
 function onDeck(pallet,u){
   if(!cart){
     pallet.position.set(0,deck,interpolate(drop,pick,ease(u,0,1)));
     return
   }
   pallet.position.set(dx*ease(u,.33,.75),deck,interpolate(drop,pick,ease(u,0,.33))+
     (cart.z-pick)*ease(u,.75,1))
 }
 // Earlier shops could request several full loads in one trip. Keep
 // that historical balance separate from the next one-layer transfer.
 let reserve;
 tray.update=(t,count,preview=false)=>{
   const a=m.stock,staged=preview?0:a.staged;
   incoming.visible=staged>0;
   if(incoming.visible){
     onDeck(incoming,count?0:a.transfer||0);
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
   // The other positions on the pallet do not move.
   const picked=t>=pickTime&&count>0,last=count===1&&picked;
   const down=last?ease(t,cart?9:3.25,cart?13.75:8.75):0;
   const away=last?ease(t,cart?13.75:9,18.5):0;
   lift.position.y=interpolate(deck,lower,last?down-ease(t,19,24):0);
   active.visible=count>0||(!preview&&a.used>0&&!extra);
   if(active.visible){
     const parked=!count;
     const pos=parked?1:away;
     if(cart&&!parked&&(!last||t<9))onDeck(active,last?interpolate(1,.33,ease(t,3.25,9)):1);
     else active.position.set(0,parked?lower:interpolate(source[1]-seatY,lower,down),
       interpolate(pick,drop,pos));
     active.update(m,count,{picked});
     if(last&&extra&&away>.02)active.visible=false
   }
 };
 tray.update(0,m.stock.local);
 scene.trays.set(m.id,tray);add(tray)
}
