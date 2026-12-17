import {BufferGeometry,Float32BufferAttribute,CanvasTexture,SRGBColorSpace,Mesh,MeshStandardMaterial} from 'three';

// One atlas, one draw call. Grout, quarter-turn carpet and contact
// shading all filter into the same surface when the camera pulls back.
const scale=80,gutter=5;
function finish(g,{type,w,d,seat,x,z}){
 const size=seat?.5:.333,base=seat?'#566675':'#879b9f';
 g.fillStyle=base;g.fillRect(0,0,w,d);
 for(let i=0;i<w/size;i++)for(let j=0;j<d/size;j++){
   const flip=(i+j)%2;
   g.fillStyle=seat?(flip?'#637786':'#677c87'):(flip?'#b6c5c6':'#b1c0c3');
   const gap=seat?0:.009;
   g.fillRect(i*size,j*size,size-gap,size-gap);
   if(seat){
     g.fillStyle='#152e3f23';
     for(let k=0;k<8;k++)g.fillRect(i*size+(flip?k/16:0),j*size+(flip?0:k/16),flip?.017:size,flip?size:.017)
   }
 }
 function shade(cx,cz,rx,rz){
   g.save();g.translate(cx,cz);g.scale(rx,rz);
   const grad=g.createRadialGradient(0,0,0,0,0,1);
   grad.addColorStop(0,'#0d25348a');grad.addColorStop(1,'#0d253400');
   g.fillStyle=grad;g.fillRect(-1,-1,2,2);g.restore()
 }
 for(const [a,b,c,e] of [[.05,0,.48,0],[w-.05,0,w-.48,0],[0,.05,0,.48],[0,d,0,d-.36]]){
   const grad=g.createLinearGradient(a,b,c,e);
   grad.addColorStop(0,'#16304262');grad.addColorStop(1,'#16304200');
   g.fillStyle=grad;g.fillRect(0,0,w,d)
 }
 if(seat){
   const sx=seat[0]-x+w/2,sz=seat[1]-z+d/2;
   shade(sx,sz-.67,1.28,.832);shade(sx,sz,.61,.61);
   if(w>3.22)shade(w-.335,d/2,.68,1.4);
   if(w>3.4&&d>2.93)shade(.437,.445,.398,.398)
 }else if(type==='men'){
   for(let i=0;i<3;i++)shade(.132+(i+.5)*(w-.264)/3,.521,.6,.64);
   shade(.906,d-.363,1.045,.73)
 }else if(type==='janitor'){
   shade(w-.79,.858,.9,.9);shade(1.354,d-.29,.43,.43)
 }else{
   shade(w-.664,.521,.53,.64);shade(.694,.388,.667,.62)
 }
}

export function roomFloor(root,rooms){
 const canvas=document.createElement('canvas'),positions=[],uv=[],index=[];
 // Within a layout all offices share a mat, as do all extra WCs.
 const entries=new Map();let h=0;
 for(const room of rooms)if(!entries.has(room.type)){
   entries.set(room.type,{room,y:h+gutter});h+=Math.ceil(room.d*scale)+gutter*2
 }
 canvas.width=Math.ceil(Math.max(...rooms.map(r=>r.w))*scale)+2*gutter;
 canvas.height=h;
 const g=canvas.getContext('2d');
 g.fillStyle='#465666';g.fillRect(0,0,canvas.width,h);
 for(const {room,y} of entries.values()){
   g.save();g.translate(gutter,y);g.scale(scale,scale);
   g.beginPath();g.rect(0,0,room.w,room.d);g.clip();
   finish(g,room);g.restore()
 }
 for(const {x,z,w,d,type} of rooms){
   const i=positions.length/3,y=entries.get(type).y;
   for(const [a,b] of [[0,0],[0,1],[1,1],[1,0]]){
     positions.push(x+(a-.5)*(w-.018),.042,z+(b-.5)*(d-.02));
     uv.push((gutter+a*w*scale)/canvas.width,1-(y+b*d*scale)/h)
   }
   index.push(i,i+1,i+2,i,i+2,i+3)
 }
 const geo=new BufferGeometry();
 geo.setAttribute('position',new Float32BufferAttribute(positions,3));
 geo.setAttribute('uv',new Float32BufferAttribute(uv,2));
 geo.setIndex(index);geo.computeVertexNormals();
 const map=new CanvasTexture(canvas);map.colorSpace=SRGBColorSpace;map.anisotropy=4;
 const floor=new Mesh(geo,new MeshStandardMaterial({map,roughness:.89}));
 floor.userData.own=true;floor.receiveShadow=true;root.add(floor)
}
