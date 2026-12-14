// Net weight in lb, usable space and part envelopes in mm. The 6 mm
// allowance between pieces includes 3 mm at each boundary of the insert.
export const cartonDefaults=()=>({length:360,width:260,height:180,net:25,pieces:100});
const standard=cartonDefaults();
const legacy=[standard.length,standard.width,standard.height];
// Closed carton, including its walls and flaps, in scene metres (X,Y,Z).
export function cartonSize(size){
 const [length,width,height]=size??legacy;
 return [(length+10)/1000,(height+17)/1000,(width+10)/1000]
}

// Keep all six footprints fixed as a mixed load grows. A second-tier
// carton sits on its own column, with the long dimension along the skid.
export function cartonSeat(a,i){
 let y=.2085;
 for(let j=i%6;j<i;j+=6)y+=cartonSize(a?.sizes?.[j])[1];
 return [(i%3-1)*.394,y,(Math.floor(i/3)%2-.5)*.564]
}

const gap=6;
const orientations=[[0,2,1],[1,2,0],[0,1,2],[2,1,0],[1,0,2],[2,0,1]];
const fit=({length,width,height},dims,[x,y,z])=>
 Math.floor(length/(dims[x]+gap))*Math.floor(height/(dims[y]+gap))*Math.floor(width/(dims[z]+gap));

export function cartonCapacity(settings,dims,unitLb){
 const limit=Math.min(settings.pieces,Math.floor((settings.net+1e-8)/unitLb));
 let best=0;
 for(const axes of orientations){
   best=Math.max(best,fit(settings,dims,axes));
   if(best>=limit)return limit
 }
 return best
}

// Use a level plate or an upright turned part whenever the entire planned
// load fits that way. Rotate onto an edge only if the count requires it.
// The visible insert and the gripper both use these same cell centers.
export function cartonLayout(settings,dims,capacity){
 const upright=dims[1]===dims[2]?0:2;
 let axes=null;
 for(const a of orientations)if(fit(settings,dims,a)>=capacity){
   if(!axes)axes=a;
   if(a[1]===upright){axes=a;break}
 }
 axes??=orientations[0];
 const pieceSize=axes.map(i=>dims[i]/1000);
 const [dx,dy,dz]=axes.map(i=>(dims[i]+gap)/1000);
 const length=settings.length/1000,width=settings.width/1000,height=settings.height/1000;
 const maxCols=Math.max(1,Math.floor(settings.length/(dims[axes[0]]+gap)));
 const maxRows=Math.max(1,Math.floor(settings.width/(dims[axes[2]]+gap)));
 const perLayer=Math.max(1,Math.min(capacity,maxCols*maxRows));
 // Lay a count-limited order in a centered rectangular group. Leave the
 // empty margin for protective packing rather than trailing a long row.
 const ratio=length/width*dz/dx;
 const columns=Math.max(Math.ceil(perLayer/maxRows),Math.min(perLayer,maxCols,Math.round(Math.sqrt(perLayer*ratio))));
 const rows=Math.ceil(perLayer/columns);
 const layers=Math.max(1,Math.ceil(capacity/perLayer));
 // Fill spare depth below the insert, leaving 18% for lid cushioning.
 const base=.006+.82*Math.max(0,height-layers*dy);
 const target=i=>{
   const k=i%perLayer;
   return [((k%columns)-(columns-1)/2)*dx,base+dy*(Math.floor(i/perLayer)+.5),(Math.floor(k/columns)-(rows-1)/2)*dz]
 };
 return {axes,pieceSize,columns,rows,layers,perLayer,base,dx,dy,dz,target}
}
