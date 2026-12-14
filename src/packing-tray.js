import * as T from 'three';
import {Parts} from './models.js';
import {lotCapacity} from './shipping.mjs';

const steel=0x8b9ba5,mint=0x058379,dark=0x172932;
function insert(round){
 const b=new Parts(),cols=round?10:3,rows=round?10:2;
 for(let i=0;i<cols*rows;i++){
   const x=.54*((i%cols+.5)/cols-.5),z=.48*((Math.floor(i/cols)+.5)/rows-.5);
   if(round){
     b.tube(x,.069,z,.042,.068,steel);
     b.tube(x,.107,z,.046,.009,0xd3dade);
     b.tube(x,.112,z,.024,.002,dark)
   }else{
     b.fold(x,.073,z,.157,.074,.216,steel);
     b.box(x,.111,z,.117,.003,.157,0x445864);
     b.tube(x,.116,z,.068,.011,0xb3c4cb)
   }
 }
 const root=b.done();
 for(const o of root.children){o.frustumCulled=false;o.userData.perPiece=o.count/(cols*rows)}
 return {root,show(n){
   root.visible=!!n;
   for(const o of root.children)o.count=Math.min(n,cols*rows)*o.userData.perPiece
 }}
}

// One visible layer represents the lot. Keep the exact count on the
// bench display, including when a custom quantity spans several layers.
export function packingTray(c){
 const b=new Parts();
 b.fold(0,.019,0,.574,.035,.512,mint);
 b.box(0,.038,0,.553,.007,.482,dark);
 for(const d of [-1,1]){
   b.box(d*.281,.058,0,.014,.061,.502,mint);
   b.box(0,.058,d*.25,.56,.061,.012,mint)
 }
 const root=b.done(),round=insert(true),blocks=insert(false);
 root.add(round.root,blocks.root);
 const canvas=document.createElement('canvas');canvas.width=768;canvas.height=104;
 const ctx=canvas.getContext('2d'),tex=new T.CanvasTexture(canvas);
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 const sign=new T.Mesh(new T.PlaneGeometry(1.4,.206),new T.MeshBasicMaterial({map:tex}));
 sign.userData.own=true;
 let key='';
 return {root,sign,show(v,filled){
   const qty=filled?v.qty:v?.ready||0;
   const capacity=filled?v.capacity:v?lotCapacity(c,v):0;
   const count=Math.min(qty,capacity||qty),small=v?.dims?.[0]<100;
   round.show(small?count:0);blocks.show(small?0:count);
   const label=!v?'AWAITING PARTS':filled?'PACKING   '+qty+' PCS':!capacity?'CHECK CARTON':count+' / '+capacity+'    PCS';
   if(key===label)return;
   key=label;ctx.fillStyle='#102531';ctx.fillRect(0,0,768,104);
   ctx.fillStyle=filled?'#f8c263':'#65f4df';ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.font='bold 68px Consolas,monospace';ctx.fillText(label,384,52,715);tex.needsUpdate=true
 }}
}
