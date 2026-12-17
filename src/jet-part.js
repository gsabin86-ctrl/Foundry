import * as T from 'three';
import {jetFeatures} from './jet-path.mjs';
import {groundMetal} from './finish.js';
import {metals} from './ops.mjs';

// Metres, centred on the plate mid-plane. Local X points right and
// pattern +Y faces the rear (-Z), as on the waterjet and shop drawing.
export function jetPart(m,blank=false,color){
 const g=jetFeatures(m),mm=.001,h=g.thickness*mm;
 let geometry;
 if(blank)geometry=new T.BoxGeometry(g.width*mm,h,g.height*mm);
 else{
   const points=ring=>ring.map(([x,y])=>new T.Vector2(x*mm,y*mm));
   const face=new T.Shape(points(g.outline));
   face.holes=g.holes.map(hole=>new T.Path(points(hole.outline)));
   geometry=new T.ExtrudeGeometry(face,{depth:h,bevelEnabled:false});
   geometry.translate(0,0,-h/2).rotateX(-Math.PI/2)
 }
 const finish=groundMetal(new T.MeshStandardMaterial({
   color:color??metals[m.material??g.grade].metal,metalness:.69,roughness:.36
 }));
 const group=new T.Group(),piece=new T.Mesh(geometry,finish);
 piece.userData.own=true;piece.receiveShadow=true;group.add(piece);
 return group
}
