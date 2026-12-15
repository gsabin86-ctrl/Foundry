import {ease,interpolate as mix} from './transfer.mjs';

export const origin=.904,center=.21,pickX=-.31,releaseAt=.76;

// The lot's pick fraction is the only clock for the hands, part and tray.
// This also places a resumed pick straight into the correct carton pocket.
export function packingMotion(v,box){
 if(!v?.pick||!v.open||v.close||!box)return null;
 const u=v.pick,[width,height]=box.pieceSize,rim=origin+box.clearance;
 const [dx,dy,dz]=box.target(v.filled);
 const y=.953+height/2,top=Math.max(1.13,rim+.057+height/2);
 const across=ease(u,.35,.595)-ease(u,.88,1),down=ease(u,.59,.72)-ease(u,.788,.89);
 const rise=ease(u,.235,.363)-ease(u,.9,1);
 const x=mix(pickX,center+dx,across),z=dz*across;
 const lift=mix(mix(1.105,y,ease(u,.09,.192)),top,rise);
 const py=mix(mix(lift,origin+dy,down),1.105,ease(u,.91,1));
 const point=[x,py,z],grip=ease(u,.19,.24)-ease(u,.718,.774);
 const piece=u>=releaseAt?null:u<.235?[mix(-.71,pickX,ease(u,0,.14)),y,0]:point;
 return {point,width,height,grip,rim,piece}
}
