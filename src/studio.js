import * as T from 'three';

// Capture the hall once. The shape of a specular highlight comes from the
// strip lights, windows and cabinets around it, even with the roof hidden.
export function shopReflections(renderer){
 const stage=new T.Scene(),box=new T.BoxGeometry(),materials=[];
 function panel(x,y,z,w,h,d,tint,intensity=1,tilt=0){
   const mat=new T.MeshBasicMaterial({color:new T.Color(tint).multiplyScalar(intensity)});
   const mesh=new T.Mesh(box,mat);
   mesh.position.set(x,y,z);mesh.rotation.x=tilt;mesh.scale.set(w,h,d);
   materials.push(mat);stage.add(mesh)
 }
 stage.background=new T.Color(0x536273);
 panel(0,-2,0,23,.1,27,0xaeb6be,.78);
 panel(0,6,0,23,.1,27,0x8b929a,.65);
 for(const s of [-1,1]){
   panel(s*10,2,0,.2,9,25,0xa3abb1);
   panel(0,2,s*12,23,9,.2,0x7e888d);
   for(let i=-5;i<=5;i++){
     panel(s*9.84,2.85,i*2.17,.1,2.19,2.05,0xd6e9ff,s<0?2.9:1.1);
     panel(i*1.76,.63,s*11.76,.035,5.1,.26,0x283340);
     panel(s*8,-.61,i*2.04,1,2.78,1.96,i%3?0x36414a:0xdce1e6,.72)
   }
 }
 for(let i=-2;i<=2;i++){
   const x=i*3.62-.46;
   panel(x,5.64,0,.117,.63,24,0x1d2734);
   for(const z of [-9,-4.5,0,4.5,9]){
     panel(x,5.17,z,.82,.21,3.92,0x515863);
     for(const dx of [-.196,.196])panel(x+dx,5.04,z,.256,.065,3.75,0xfafaff,10.4)
   }
 }
 // Warm task lights in the foreground, cool skylights along the back.
 for(let j=-1;j<=1;j++){
   panel(j*3.65,2.92,4.51,3.28,.34,.08,0xffefdb,5.17,-.52);
   panel(j*3.47,2.06,-5.3,2.91,.54,.12,0xdeedff,6.5,.44)
 }
 const pmrem=new T.PMREMGenerator(renderer);
 const env=pmrem.fromScene(stage,.012,.12,50);
 pmrem.dispose();materials.forEach(m=>m.dispose());box.dispose();
 return env.texture
}
