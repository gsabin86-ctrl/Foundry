import * as T from 'three';
import {Parts} from './models.js';
import {cartonLayout,cartonSize} from './carton-fit.mjs';
import {turningSpec,turnSection} from './turning-path.mjs';
import {jetPart} from './jet-part.js';
import {jetFeatures} from './jet-path.mjs';
import {finishedMill} from './mill-stock.js';
import {millFeatures,millScale} from './mill-path.mjs';
import {metals} from './ops.mjs';

const kraft=0xc88c50,edge=0xe7b979,brown=0x985631,ink=0x203044,white=0xf1ede2;
const pi=Math.PI;
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);

// Local X and Z span the box. Align the real workpiece with the selected
// packing orientation before sharing its geometry with the held part.
export function packingPiece(m,dims,{axes,pieceSize,perLayer}){
 const color=metals[m?.material]?.metal??0xb9c7ce;
 const jet=m?.kind==='jet';
 const plate=m?.kind==='mill'||m?.kind==='five'?millFeatures(m):null;
 const size=jet?jetFeatures(m).finished:plate&&[plate.width,plate.height,plate.thickness];
 if(size?.every((v,i)=>dims[i]===v)){
   const part=jet?jetPart(m,false,color):finishedMill(m,color);
   const axis=i=>new T.Vector3().setComponent(axes.indexOf(i),1);
   const x=axis(0),y=axis(2),z=x.clone().cross(y);
   const basis=new T.Matrix4().makeBasis(x,y,z);
   // Undo cutaway magnification and center the plate on its mid-plane.
   const scale=.001/millScale;
   for(const mesh of part.children){
     if(!jet)mesh.geometry.scale(scale,scale,scale).translate(0,dims[2]/2000,0);
     mesh.geometry.applyMatrix4(basis)
   }
   return part
 }
 let g;
 if(dims[1]===dims[2]){
   const q=m?.kind==='swiss'||m?.kind==='turn'?turningSpec(m):null;
   const r=dims[1]/2000,h=dims[0]/2000;
   const profile=q&&q.lengthMM===dims[0]&&q.diameterMM===dims[1]?
     turnSection(q).reverse().map(([x,r])=>new T.Vector2(r*.001/q.scale,x*.001/q.scale+h)):
     [[0,-h],[r,-h],[r,h],[0,h]].map(p=>new T.Vector2(...p));
   g=new T.LatheGeometry(profile,perLayer>256?8:16);
   if(axes[0]===0)g.rotateZ(-pi/2);
   if(axes[2]===0)g.rotateX(pi/2)
 }else g=new T.BoxGeometry(...pieceSize);
 const mesh=new T.Mesh(g,new T.MeshStandardMaterial({color,metalness:.58,roughness:.33}));
 mesh.userData.own=true;mesh.receiveShadow=true;
 const part=new T.Group();part.add(mesh);return part
}

// An opaque divider covers each completed layer. Only the top layer
// needs draw calls, even for a deep carton holding thousands of sleeves.
function contents(root,piece,layout,L,W){
 const {perLayer,base,dx,dy,dz,columns,rows,target}=layout;
 const liner=new Parts();
 liner.box(0,-.002,0,L,.004,W,ink);
 // Raised edges around each foam pocket fit within the 6 mm clearance.
 if(columns*dx<=L+1e-8&&rows*dz<=W+1e-8){
   const h=Math.min(.008,dy*.18);
   for(let i=0;i<=rows;i++)liner.box(0,h/2,(i-rows/2)*dz,columns*dx,h,.0018,0x455760);
   for(let i=0;i<=columns;i++)liner.box((i-columns/2)*dx,h/2,0,.0018,h-.0003,rows*dz,0x455760)
 }
 const separator=liner.done(),batch=new T.Group(),matrix=new T.Matrix4();
 batch.name='Carton contents';
 root.add(batch,separator);
 for(const mesh of piece.children){
   const copies=new T.InstancedMesh(mesh.geometry,mesh.material,perLayer);
   for(let i=0;i<perLayer;i++)copies.setMatrixAt(i,matrix.makeTranslation(...target(i)));
   // Compute the full bounds once, before reducing the instance count.
   copies.computeBoundingSphere();copies.receiveShadow=true;batch.add(copies)
 }
 return (count,closed)=>{
   const layer=Math.max(0,Math.floor((count-1)/perLayer));
   batch.visible=count>0&&!closed;separator.visible=!closed;
   separator.position.y=base+.003+dy*layer;batch.position.y=dy*layer;
   for(const mesh of batch.children)mesh.count=count-perLayer*layer
 }
}

function flap(root,alongX,sign,length,span,y,thickness){
 const b=new Parts();
 b.fold(0,length/2,0,span,length,thickness,kraft);
 b.box(0,length-.0006,0,span,.0013,thickness+.0003,edge);
 // Exposed corrugation along the free edge.
 const n=Math.min(65,Math.floor(span/.006));
 for(let i=0;i<n;i++)b.box(span*((i+.5)/n-.5),length,0,.002,.0007,thickness*.5,brown);
 const leaf=b.done();root.add(leaf);
 leaf.rotation.order='YXZ';
 leaf.rotation.y=alongX?0:pi/2;
 // Keep the open leaf against the outer wall, clear of the pick.
 const park=Math.acos(-Math.min(.975,(y-.002)/length));
 return {leaf,rotate(u){leaf.rotation.x=sign*(park-(pi/2+park)*u)}}
}

function lid(root,L,W,y,outside){
 const b=new Parts();
 const tape=Math.min(.048,W*.19);
 b.box(0,y+.0085,0,L+.01,.0008,tape,outside?0x9254d1:0xe6ad5d);
 b.box(0,y+.009,0,L+.01,.0003,tape*.048,outside?0x4e287e:0xa46c39);
 const w=Math.min(.112,.43*L),h=Math.min(.076,W*.32);
 const x=-L*.22,z=W*.27;
 b.box(x,y+.009,z,w,.0007,h,white);
 b.box(x-w*.14,y+.0095,z-h*.29,w*.56,.0005,h*.11,ink);
 b.box(x-w*.23,y+.0095,z-h*.115,w*.38,.0005,h*.05,ink);
 for(let i=0;i<22;i++){
   const width=w*(i%3===0?.029:i%2===0?.021:.012);
   b.box(x+w*(i-10.5)*.038,y+.0095,z+h*.19,width,.0005,h*.34,ink)
 }
 const seal=b.done();root.add(seal);return seal
}

// The base of the carton is at Y=0. All dimensions and pick/drop targets
// are in metres. The loose piece is a sibling of the carton on the bench.
export function packingBox(settings,dims,capacity,m,outside=false){
 const L=settings.length/1000,W=settings.width/1000,H=settings.height/1000;
 const size=cartonSize([settings.length,settings.width,settings.height]),y=H+.006;
 dims??=[25,12,12]; // Pre-drawing saves only supported single-piece packs.
 const layout=cartonLayout(settings,dims,capacity);
 const root=new T.Group(),b=new Parts();
 b.box(0,.003,0,size[0],.006,size[2],brown);
 const pad=layout.base-.007;
 if(pad>0)b.box(0,.006+pad/2,0,L,pad,W,ink);
 const short=[],long=[];
 for(const side of [-1,1]){
   b.box(side*(L+.005)/2,y/2,0,.005,y,W,kraft);
   b.box(0,y/2,side*(W+.005)/2,size[0],y,.005,kraft);
   b.box(side*(L+.005)/2,y,0,.005,.001,W,edge);
   b.box(0,y,side*(W+.005)/2,size[0],.001,.005,edge);
   const end=flap(root,false,side,Math.min(L,W)/2+.003,W,y+.002,.0036);
   const front=flap(root,true,side,W/2+.003,L+.009,y+.006,.0036);
   end.leaf.position.set(side*(L/2+.0035),y+.002,0);
   front.leaf.position.set(0,y+.006,side*(W/2+.0035));
   short.push(end);long.push(front);
   // Paired upright arrows on the exterior, below the open flaps.
   const mark=Math.min(.027,H*.15,L*.11),z=side*(W/2+.0052);
   for(const x of [L*.27,L*.27+mark*.64]){
     b.box(x,mark*.95,z,mark*.095,mark,.0004,brown);
     for(const t of [-1,1])b.box(x+t*mark*.11,mark*1.32,z,mark*.095,mark*.38,.0004,brown,0,0,t*pi/4)
   }
 }
 root.add(b.done());
 const seal=lid(root,L,W,y,outside);
 const piece=packingPiece(m,dims,layout),fill=contents(root,piece,layout,L,W);
 piece.name='Packing transfer';
 function show(filled,shut=0){
   fill(Math.max(0,Math.min(capacity,Math.floor(filled))),shut>=.97);
   for(const flap of short)flap.rotate(ease(shut/.54));
   for(const flap of long)flap.rotate(ease((shut-.44)/.53));
   seal.visible=shut>=.97
 }
 show(0);
 return {root,piece,pieceSize:layout.pieceSize,size,clearance:y+.01,target:layout.target,show}
}
