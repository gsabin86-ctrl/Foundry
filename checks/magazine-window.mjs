// A real line of sight from the left aisle. Keep the cabinet fully closed
// and include the batched shell so an uncut liner cannot hide behind glass.
import assert from 'node:assert/strict';
import {Raycaster,Vector3} from 'three';
import {unit} from '../src/shop.mjs';
import {sizes} from '../src/sizes.mjs';
import {Parts} from '../src/models.js';
import {cabinet} from '../src/cabinetry.js';
import {milling} from '../src/milling.js';

const noop=()=>{};
globalThis.document={documentElement:{dataset:{}},createElement:()=>({getContext:()=>({
 fillRect:noop,fillText:noop,createRadialGradient:()=>({addColorStop:noop})
})})};
function visible(o){
 for(;o;o=o.parent)if(!o.visible)return false;
 return true
}
function check(kind,{id,label,w}){
 const m=unit(kind,1,0,id),parts=new Parts();
 const cover=cabinet(parts,m,Parts),shell=parts.done(),mill=milling(m);
 cover.open(0);
 mill.update(0,0,false);
 shell.updateMatrixWorld();mill.root.updateMatrixWorld();
 const pane=cover.sideWall?.getObjectByName('Magazine window');
 assert(pane?.isMesh&&visible(pane),label+' needs a visible left magazine pane');
 const mat=pane.material;
 assert(mat.visible&&mat.transparent&&mat.opacity>0&&mat.opacity<1,label+' needs transparent glazing');
 const wheel=mill.root.getObjectByName('30-pocket carousel');
 assert(wheel&&visible(wheel),label+' needs a visible carousel');
 // Ignore billboard halos on the tower light when probing solid surfaces.
 shell.traverse(o=>{if(o.isSprite)o.layers.set(1)});
 const hub=wheel.getWorldPosition(new Vector3()),eye=new Vector3(-w/2-1.20,1.65,.024);
 for(const [point,dy,dz] of [['hub',0,0],['top',.25,0],['bottom',-.25,0],['front',0,.25],['rear',0,-.25]]){
   const ray=new Raycaster(eye,new Vector3(0,dy,dz).add(hub).sub(eye).normalize());
   const face=ray.intersectObject(wheel,true).find(h=>visible(h.object));
   const where=label+' toward '+point;
   assert(face,'Ray missed carousel on '+where);
   ray.far=face.distance;
   const wall=ray.intersectObject(shell,true).filter(h=>visible(h.object)&&h.object.material.visible);
   assert(wall.some(h=>h.object===pane),'Ray missed magazine glass on '+where);
   const blocked=wall.find(({object:o})=>!o.material.transparent||o.material.opacity>=1);
   assert(!blocked,'Opaque cabinet surface on '+where+' at '+blocked?.point.toArray().map(n=>n.toFixed(3)));
   // The lamp and internal support bars are in the milling model rather
   // than the shell. Nothing should obstruct the view before the tool tips.
   const obstacle=ray.intersectObject(mill.root,true).find(({object:o,point:p})=>
     p.x<hub.x-.17&&visible(o)&&o.material.visible&&!o.material.transparent);
   assert(!obstacle,'Obstruction ahead of carousel on '+where+' at '+obstacle?.point.toArray().map(n=>n.toFixed(3)))
 }
}
let count=0;
for(const kind of ['mill','five'])for(const size of sizes[kind]){
 check(kind,size);count++
}
delete globalThis.document;
assert.equal(count,9);
console.log('PASS · Clear view through the left magazine window to the hub and four wheel positions on all nine mills.');
