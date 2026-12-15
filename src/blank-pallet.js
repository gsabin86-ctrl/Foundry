import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {Parts} from './models.js';
import {drawing} from './workpieces.mjs';
import {metals,work} from './ops.mjs';
import {tag} from './shop.mjs';
import {sawCapacity as capacity} from './saw.mjs';
import {blankPocket} from './transfer.mjs';

const deck=.135;
export function blankSeat(m,k){
 const {thickness}=drawing(m).geometry,[x,z]=blankPocket(k);
 return [x,deck+(Math.floor(k/12)+.5)*thickness*.001,z]
}

function skid(){
 const b=new Parts(),oak=0xb67b45,honey=0xd6a462,ink=0x1d3043,steel=0x788799;
 // Bottom boards and stringers leave straight-through pockets for the
 // tines at Z ±.291, whose vertical travel on insertion is .0205–.0755.
 for(const x of [-.392,0,.392]){
   b.fold(x,.008,0,.149,.016,.858,oak);
   // Keep the bearer behind the tilted packing slip at both ends.
   b.fold(x*.91,.092,0,.13,.032,.858,oak)
 }
 for(const z of [-.396,-.152,.152,.396]){
   b.fold(0,.046,z,.931,.06,.06,oak);
   for(const side of [-1,1])b.box(side*.466,.046,z,.003,.04,.044,honey)
 }
 for(let j=-3;j<=3;j++){
   const z=j*.123;
   b.fold(0,.1215,z,.826,.027,.118,j%2?honey:0xc99257);
   for(const side of [-1,1])b.box(side*.385,.135,z,.008,.001,.008,steel)
 }
 for(const side of [-1,1]){
   b.fold(side*.423,.123,0,.014,.115,.723,ink,0,0,side*Math.PI/4);
   for(const z of [-.398,.398])b.box(side*.465,.034,z,.009,.024,.038,0xf2ac25)
 }
 return b.done()
}

function placards(root,front){
 if(!globalThis.document)return ()=>{};
 const c=document.createElement('canvas');c.width=640;c.height=96;
 const g=c.getContext('2d'),map=new T.CanvasTexture(c);
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 const faces=new T.InstancedMesh(new T.PlaneGeometry(.70,.104),new T.MeshBasicMaterial({map}),front?3:2);
 faces.userData.own=true;
 for(const [i,side] of [-1,1].entries()){
   const angle=new T.Euler(-Math.PI/4,side*Math.PI/2,0,'YXZ');
   faces.setMatrixAt(i,new T.Matrix4().makeRotationFromEuler(angle).setPosition(side*.429,.129,0))
 }
 // On a docked cart the machine hides one side. Face a copy of the
 // same live lot and count toward the machinist, below the first row.
 if(front)faces.setMatrixAt(2,new T.Matrix4().makeTranslation(0,.065,.435));
 root.add(faces);
 return (m,n)=>{
   const alloy=metals[m.material];
   g.fillStyle='#112637';g.fillRect(0,0,640,96);
   g.fillStyle=alloy.color;g.fillRect(0,0,14,96);
   g.fillStyle='#f5faff';g.font='bold 44px "Segoe UI", sans-serif';
   g.fillText(tag(m),29,40,151);
   g.fillStyle='#8bede0';g.font='bold 35px "Segoe UI", sans-serif';
   g.fillText(alloy.short,200,39,226);
   g.fillStyle='#fff';g.font='bold 40px "Segoe UI", sans-serif';
   g.fillText(work(null,m),28,85,392);
   g.fillStyle='#63e1cc';g.fillRect(444,4,192,88);
   g.textAlign='center';g.fillStyle='#102334';g.font='bold 73px "Segoe UI", sans-serif';
   g.fillText(n,540,74,182);g.textAlign='left';
   map.needsUpdate=true
 }
}

// A skid persists when empty. Its owner decides whether the entire load
// is at the saw, in the carriage or on a mill. Only seats are counted here.
export function blankPallet(front=false){
 const root=skid(),print=placards(root,front);
 root.name='Blank pallet';
 const blocks=new T.InstancedMesh(new RoundedBoxGeometry(1,1,1,1,.042),
   new T.MeshStandardMaterial({metalness:.55,roughness:.36}),capacity);
 blocks.name='Machined blanks';blocks.count=0;
 blocks.castShadow=blocks.receiveShadow=blocks.userData.own=true;
 root.add(blocks);
 const matrix=new T.Matrix4();
 let last,previous=-1,lot,id;
 root.update=(m,count,{picked=false}={})=>{
   const part=drawing(m),n=Math.max(0,count-Number(picked));
   const changed=last!==part||lot!==m.batch||id!==m.id;
   if(!changed&&previous===n)return;
   print(m,n);
   const {width,height,thickness}=part.geometry;
   if(last!==part){
     const alloy=new T.Color(metals[m.material].metal);
     matrix.makeScale(width*.001,thickness*.001,height*.001);
     for(let j=0;j<capacity;j++){
       blocks.setColorAt(j,alloy.clone().multiplyScalar([1,.83,1.1,.93][j%4]));
       blocks.setMatrixAt(j,matrix.setPosition(...blankSeat(m,j)))
     }
     blocks.instanceColor.needsUpdate=true;
     blocks.instanceMatrix.needsUpdate=true
   }
   blocks.count=Math.min(n,capacity);
   blocks.boundingSphere=null;blocks.boundingBox=null;
   root.userData.blankCount=n;
   last=part;previous=n;lot=m.batch;id=m.id
 };
 return root
}
