import * as T from 'three';

// One reflective surface over the steel slats. Small ripples propagate
// from the actual strike position and attenuate towards the catcher wall.
function surface(root){
 const point=new T.Vector2();
 const uniforms={clockS:{value:0},activeJet:{value:0},strike:{value:point}};
 const material=new T.MeshStandardMaterial({color:0x608186,roughness:.21,metalness:.52,
   opacity:.73,transparent:true,depthWrite:false});
 material.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,uniforms);
   shader.vertexShader='varying vec2 pool;\n'+shader.vertexShader.replace('#include <begin_vertex>',
     '#include <begin_vertex>\n pool=position.xy;');
   shader.fragmentShader='varying vec2 pool;uniform float clockS,activeJet;uniform vec2 strike;\n'+shader.fragmentShader.replace(
     '#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec2 delta=pool-strike;
        float dist=length(delta);
        float wave=sin(146.*dist-clockS*25.)*.05+sin(221.*dist-clockS*18.)*.025;
        float energy=activeJet*exp(-dist*3.)*(1.-smoothstep(.004,.016,fwidth(dist)));
        vec2 gradient=wave*delta/max(.01,dist)*energy;
        gradient.x+=.014*sin(pool.y*18.+15.*pool.x+clockS);
        gradient.y+=.021*sin(18.*pool.x-21.*pool.y+clockS*1.6);
        normal=normalize(normal+(viewMatrix*vec4(gradient.x,0.,-gradient.y,0.)).xyz);
        diffuseColor.rgb+=.08*energy;`)
 };
 const o=new T.Mesh(new T.PlaneGeometry(3.21,1.655),material);
 o.rotation.x=-Math.PI/2;o.position.set(.45,.946,.085);o.userData.own=true;
 o.receiveShadow=true;root.add(o);
 return (x,z,time,on)=>{
   point.set(x-o.position.x,o.position.z-z);
   uniforms.clockS.value=time;uniforms.activeJet.value=on?1:0
 }
}
function spatter(root){
 const geo=new T.SphereGeometry(.0006,5,4);
 const mat=new T.MeshStandardMaterial({color:0xd4eafb,metalness:.24,roughness:.16,transparent:true,opacity:.71,depthWrite:false});
 const drops=new T.InstancedMesh(geo,mat,112);
 drops.userData.own=true;drops.frustumCulled=false;root.add(drops);
 const dummy=new T.Object3D(),seeds=[];
 for(let i=0;i<drops.count;i++){
   const angle=i*2.39996,flight=.042+.104*(i*.3142%1),speed=.066+.55*(i*.618%1);
   seeds.push({u:Math.cos(angle)*speed,v:Math.sin(angle)*speed,flight,size:.23+.78*(i*.738%1)})
 }
 return (seconds,on)=>{
   drops.visible=on;if(!on)return;
   seeds.forEach(({u,v,flight,size},i)=>{
     const t=(seconds+i*.138)%flight;
     dummy.position.set(t*u,4.905*t*(flight-t),t*v);
     dummy.scale.set(size,size*(1+Math.abs(flight-2*t)*7),size);
     dummy.updateMatrix();drops.setMatrixAt(i,dummy.matrix)
   });
   drops.instanceMatrix.needsUpdate=true
 }
}
export function jetWater(root,top){
 const pool=surface(root),emitter=new T.Group();
 root.add(emitter);
 const splash=spatter(emitter);
 const line=new T.Mesh(new T.CylinderGeometry(.00041,.0005,1,12),
   new T.MeshBasicMaterial({color:0xe6fafb}));
 const foam=new T.Mesh(new T.SphereGeometry(.0021,14,7),
   new T.MeshStandardMaterial({color:0xcfdfe7,transparent:true,opacity:.83,roughness:.4,depthWrite:false}));
 line.userData.own=foam.userData.own=true;
 emitter.add(line,foam);
 return (x,y,z,t,on)=>{
   pool(x,z,t,on);
   emitter.visible=on;
   if(!on)return;
   emitter.position.set(x,top,z);
   line.scale.y=Math.max(.0001,y-top);line.position.y=line.scale.y/2;
   foam.scale.set(1+.16*Math.sin(43*t),.43,1+.25*Math.sin(t*39));splash(t,on)
 }
}
