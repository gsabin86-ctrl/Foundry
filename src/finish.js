import * as T from 'three';

// Contact shading for the close cameras. Reconstruct the local surface from
// linearized eye-space depth so the sampling radius has a physical scale.
export function closeFinish(renderer){
 const size=new T.Vector2();
 const hdr=renderer.extensions.has('EXT_color_buffer_float');
 if(!hdr)return (scene,camera)=>renderer.render(scene,camera);
 const target=new T.WebGLRenderTarget(1,1,{
   type:T.HalfFloatType,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),
   samples:Math.min(renderer.capabilities.maxSamples,4)
 });
 const pass=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const mat=new T.ShaderMaterial({
   depthWrite:false,depthTest:false,
   uniforms:{
     source:{value:target.texture},depthMap:{value:target.depthTexture},
     texel:{value:new T.Vector2()},lens:{value:new T.Vector2()},
     limits:{value:new T.Vector2()},radius:{value:.17},focus:{value:new T.Vector2()}
   },
   vertexShader:`varying vec2 uv0;
     void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}`,
   fragmentShader:`varying vec2 uv0;
   uniform sampler2D source;
   uniform highp sampler2D depthMap;
   uniform vec2 texel,lens,limits,focus;
   uniform float radius;
   vec3 eye(vec2 uv){
     float z=texture2D(depthMap,uv).r;
     float d=limits.x*limits.y/(limits.y-z*(limits.y-limits.x));
     return vec3((uv*2.-1.)*lens*d,-d);
   }
   vec3 shortest(vec3 a,vec3 b){return abs(a.z)<abs(b.z)?a:b;}
   void main(){
     vec3 p=eye(uv0);
     vec3 vx=shortest(eye(uv0+vec2(texel.x,0.))-p,p-eye(uv0-vec2(texel.x,0.)));
     vec3 vy=shortest(eye(uv0+vec2(0.,texel.y))-p,p-eye(uv0-vec2(0.,texel.y)));
     vec3 n=normalize(cross(vx,vy));
     // A stationary spiral avoids screen-space grain crawling over moving
     // edges. At a distance the contact radius becomes too small to sample.
     vec2 v=vec2(.8,.6);
     vec2 extent=min(vec2(.108),radius/(-2.*p.z*lens));
     float occlusion=0.;
     float coverage=smoothstep(2.,7.,extent.y/texel.y);
     if(coverage>0.)for(int i=0;i<14;i++){
       float a=(float(i)+.9)/14.;
       vec2 coord=uv0+v*extent*(.025+a*a*.975);
       vec3 d=eye(coord)-p;
       float len=length(d);
       occlusion+=max(0.,dot(n,d)/max(.0001,len)-.072)*(1.-smoothstep(.0,radius*1.38,len));
       v=mat2(-.73737,.67549,-.67549,-.73737)*v;
     }
     occlusion*=coverage;
     vec3 color=texture2D(source,uv0).rgb;
     // Keep both the tool and stock sharp. Roll off clutter behind the
     // active work envelope without bleeding it over the silhouette.
     float coc=smoothstep(.38,1.78,(-p.z-focus.x)/focus.y)*(1.-smoothstep(9.,19.,focus.x));
     if(coc>.01){
       vec3 sum=color;
       float weight=1.;
       for(int i=0;i<13;i++){
         float a=(float(i)+.65)/13.;
         vec2 coord=uv0+v*texel*sqrt(a)*coc*min(6.,.0042/texel.y);
         float valid=smoothstep(.18,.62,(-eye(coord).z-focus.x)/focus.y);
         sum+=texture2D(source,coord).rgb*valid;
         weight+=valid;
         v=mat2(-.73737,.67549,-.67549,-.73737)*v;
       }
       color=sum/weight;
     }
     float shade=smoothstep(.0,1.,min(1.,occlusion/7.));
     color*=max(.24,1.-.142*occlusion-.203*shade);
     vec2 edge=uv0-.5;
     color*=1.032-dot(edge,edge)*.49;
     color*=vec3(1.065,1.,.961);
     color*=.94+.077*smoothstep(.014,.38,max(max(color.r,color.g),color.b));
     gl_FragColor=vec4(color,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
   }`
 });
 pass.add(new T.Mesh(new T.PlaneGeometry(2,2),mat));
 return (scene,camera,walk=false,distance=camera.far,depth=1)=>{
   renderer.getDrawingBufferSize(size);
   const k=Math.min(1,1920/size.x,1160/size.y);
   size.multiplyScalar(k).round();
   target.setSize(size.x,size.y);
   const u=mat.uniforms,t=Math.tan(camera.fov*Math.PI/360);
   u.texel.value.set(1/size.x,1/size.y);u.lens.value.set(t*camera.aspect,t);
   u.limits.value.set(camera.near,camera.far);u.radius.value=walk?.335:.135;
   u.focus.value.set(distance,depth);
   renderer.setRenderTarget(target);renderer.render(scene,camera);
   renderer.setRenderTarget(null);renderer.render(pass,cam)
 }
}

// Break up specular reflections with fine feed marks in workpiece space.
// Fade the pattern below a pixel instead of introducing an aliasing shimmer.
export function groundMetal(mat,turned=false){
 mat.customProgramCacheKey=()=>turned?'turned':'ground';
 mat.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 stockPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n stockPoint=position;');
   shader.fragmentShader='varying vec3 stockPoint;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
     #include <roughnessmap_fragment>
     float u=${turned?'stockPoint.x':'stockPoint.x + .08 * (stockPoint.z+stockPoint.y) + 1.88 * pow(abs(stockPoint.z+stockPoint.y),2.)'};
     float pitch=u*2450.;
     float face=sin(pitch)*.55+sin(pitch*1.49+.439)*.45;
     float vis=1.-smoothstep(.8,4.25,fwidth(pitch));
     float noiseVal=(sin(pitch*.227)+.45*sin(pitch*.535))*(1.-smoothstep(1.5,7.,fwidth(pitch)));
     roughnessFactor=clamp(roughnessFactor+face*vis*.069+noiseVal*.018,.16,.65);
     diffuseColor.rgb*=1.+.057*face*vis+.017*noiseVal;
   `)
 };
 return mat
}
