import * as T from 'three';
import {turningSpec,turnSection} from './turning-path.mjs';
import {Parts as ModelParts} from './models.js';

const tau=Math.PI*2;
const ox=0x131920, zinc=0x88939a;

// A section through a turned part. Give each face its own pair of rings
// so a shoulder reads as a flat cut and its narrow chamfer catches the light.
export function revolve(b,c,section,sides=56,segments=1,gap=0){
 const xyz=[],normal=[],index=[];
 for(let s=0;s<segments;s++){
   for(let j=1;j<section.length;j++){
     const [x0,r0]=section[j-1],[x1,r1]=section[j];
     const n=Math.hypot(r1-r0,x1-x0),nx=(r1-r0)/n,nr=(x0-x1)/n;
     const start=xyz.length/3;
     for(let i=0;i<=sides;i++){
       const phi=tau*s/segments+gap/2+(tau/segments-gap)*i/sides;
       const y=Math.cos(phi),z=Math.sin(phi);
       xyz.push(x0,r0*y,r0*z,x1,r1*y,r1*z);
       normal.push(nx,nr*y,nr*z,nx,nr*y,nr*z);
       const k=start+i*2;
       if(i<sides)index.push(k,k+1,k+2,k+2,k+1,k+3)
     }
   }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
 g.setIndex(index);
 const material=new T.MeshStandardMaterial({color:c,metalness:.82,roughness:.255,side:T.DoubleSide});
 // Chuck face: concentric witness lines. Barrel: axial feed marks. Both
 // fade away at a distance, including oblique views of the chuck face.
 material.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec2 latheCoords;\n'+shader.vertexShader.replace('#include <begin_vertex>',
     '#include <begin_vertex>\n latheCoords=vec2(position.x,length(position.yz));');
   shader.fragmentShader='varying vec2 latheCoords;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    float u=(latheCoords.x + latheCoords.y)*1780.;
    float visibility=1.-smoothstep(.9,4.75,fwidth(u));
    float lines=(sin(u)+sin(.375*u+.9)*.52)*visibility;
    roughnessFactor+=.049*lines;
    diffuseColor.rgb*=1.+.071*lines;
   `)
 };
 const part=new T.Mesh(g,material);
 part.userData.own=true;b.root.add(part);return part
}

// Socket-head fasteners facing +/- X, +Z or +Y. Batch the six-sided
// recesses with their parent, including on the rotating chuck and turret.
export class Parts extends ModelParts{
 done(){
   if(this.sockets){
     const holes=this.sockets;
     const m=new T.InstancedMesh(new T.CylinderGeometry(.5,.5,1,6),new T.MeshStandardMaterial({color:0x0a1016}),holes.length);
     holes.forEach((matrix,i)=>m.setMatrixAt(i,matrix));
     m.userData.own=true;this.root.add(m)
   }
   return super.done()
 }
}
export function socket(b,x,y,z,d=.015,axis='x',dir=1){
 const offset=s=>[x+(axis==='x'?s:0),y+(axis==='y'?s:0),z+(axis==='z'?s:0)];
 b.tube(x,y,z,d*1.36,.0028,ox,axis);
 b.tube(...offset(.0016*dir),d,.004,zinc,axis);
 const rot=new T.Euler(axis==='z'?tau/4:0,0,axis==='x'?tau/4:0);
 (b.sockets??=[]).push(new T.Matrix4().makeRotationFromEuler(rot).scale(new T.Vector3(.58*d,.001,d*.58)).setPosition(...offset(.0037*dir)))
}

export function flange(b,x,r,n,scale=1,side=1){
 for(let j=0;j<n;j++){
   const a=(j+.5)*tau/n;
   socket(b,x,Math.sin(a)*r,Math.cos(a)*r,.014*scale,'x',side)
 }
}

// Turn a socketed fluid fitting along a tangent. Both tapered ends overlap
// adjacent sections, keeping the articulated coolant line continuous.
export function coolantLine(b,path,aim,n=9){
 const blue=0x114ba2,orange=0xf57c17;
 const end=path.getPoint(1),dir=aim.clone().sub(end).normalize();
 const points=path.getSpacedPoints(n);
 const splice=(from,to,r1,r2,color)=>{
   const v=to.clone().sub(from);
   const g=new T.CylinderGeometry(r2,r1,v.length(),14);
   g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()));
   g.translate((from.x+to.x)/2,(from.y+to.y)/2,(from.z+to.z)/2);
   for(const k of ['position','normal'])data[k].push(...g.attributes[k].array);
   for(const i of g.index.array)data.index.push(i+data.offset);
   const c=new T.Color(color);
   data.offset+=g.attributes.position.count;
   for(let i=0;i<g.attributes.position.count;i++)data.color.push(c.r,c.g,c.b);
   g.dispose()
 };
 const data={position:[],normal:[],color:[],index:[],offset:0};
 for(let i=0;i<n;i++){
   const p=points[i],next=points[i+1],middle=p.clone().lerp(next,.53);
   splice(p,middle,.014,.011,blue);
   splice(middle,next,.008,.011,0x133776)
 }
 const mid=end.clone().addScaledVector(dir,.011),tip=end.clone().addScaledVector(dir,.044);
 splice(end,mid,.014,.014,orange);
 splice(mid,tip,.013,.005,orange);
 splice(tip,tip.clone().addScaledVector(dir,.0008),.0036,.0036,ox);
 const geo=new T.BufferGeometry();
 for(const attr of ['position','normal','color'])geo.setAttribute(attr,new T.Float32BufferAttribute(data[attr],3));
 geo.setIndex(data.index);
 const o=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,metalness:.05,roughness:.28}));
 o.userData.own=true;b.root.add(o);
 return tip
}
// Same surface as the released part, reoriented base-down for the pallet.
// Caller selects a uniform display scale in world units per millimetre.
export function finishedTurn(m,color,scale=.001){
 const q=turningSpec(m),b=new Parts();
 const points=turnSection(q).map(([x,r])=>[(x+q.length)*scale/q.scale,r*scale/q.scale]);
 const piece=revolve(b,color,points,64);
 b.root.remove(piece);piece.rotation.z=Math.PI/2;piece.receiveShadow=true;
 return piece
}
