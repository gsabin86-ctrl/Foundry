import {Color,MathUtils} from 'three';
import {onShift} from './shift.mjs';

// The room follows shop time in Build, Walk and Cinema. Work lights and
// unlit textures (signs, screens, glazing) would otherwise stay at noon.
export function hallLighting(view){
 const {scene,sky,sun,fill,el}=view;
 const materials=new Map(),tint=new Color(),mix=MathUtils.lerp;
 let level=0,dirty=true;
 function record(m){
   if(!m||m.userData.beacon||materials.has(m))return;
   if(m.isMeshBasicMaterial||m.isSpriteMaterial)materials.set(m,m.color.clone());
   else if(m.emissiveIntensity&&m.emissive?.getHex())materials.set(m,m.emissiveIntensity)
 }
 function restore(){
   for(const [m,base] of materials){
     if(base.isColor)m.color.copy(base);else m.emissiveIntensity=base
   }
   materials.clear();dirty=true
 }
 function set(amount){
   const dark=view.dark;
   scene.userData.night=amount;
   el.classList.toggle('afterHours',amount>.5);
   sky.intensity=mix(dark?.91:1.17,.149,amount);
   sun.intensity=mix(dark?1.46:1.58,.047,amount);
   fill.intensity=mix(dark?.59:.76,.069,amount);
   sky.color.set(dark?0xd5e9ff:0xf6fbff).lerp(tint.set(0x94b7e8),amount);
   sky.groundColor.set(dark?0x889dc1:0xd6e2f5).lerp(tint.set(0x42577c),amount);
   scene.environmentIntensity=mix(dark?.414:.468,.026,amount);
   if((view.walk||view.fpv)&&scene.background)scene.background.set(dark?0x101923:0xd1e1ed).lerp(tint.set(0x050a13),amount);
   for(const {cover} of view.engines?.values()||[])cover.signal.night(amount);
   if(dirty||!amount)restore();
   if(amount){
     if(!materials.size)view.world.traverse(({material:m})=>Array.isArray(m)?m.forEach(record):record(m));
     tint.setRGB(mix(1,.007,amount),mix(1,.014,amount),mix(1,.026,amount));
     for(const [m,base] of materials){
       if(base.isColor)m.color.copy(base).multiply(tint);
       else m.emissiveIntensity=base*mix(1,.011,amount)
     }
   }
   dirty=false
 }
 function update(snap=false){
   const next=Number(!!view.plan&&!onShift(view.plan.shop));
   if(!snap&&!dirty&&level===next)return;
   level=snap?next:level+MathUtils.clamp(next-level,-view.delta,view.delta);
   set(MathUtils.smoothstep(level,0,1))
 }
 return {update,restore,invalidate(){dirty=true},studio(){level=0;set(0)}}
}
