import {Mesh,MeshBasicMaterial,DoubleSide,PlaneGeometry} from 'three';

// Integrate each wire over the pixel footprint. When several wires fall in
// one pixel use the average coverage, even at grazing angles. A shared
// material also avoids a separate texture (or hundreds of rods) per panel.
const wire=new MeshBasicMaterial({color:0x142331,transparent:true,opacity:.94,side:DoubleSide,depthWrite:false,forceSinglePass:true});
wire.onBeforeCompile=shader=>{
 shader.vertexShader='varying vec2 gridPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n gridPoint=position.xy/vec2(.065,.071);');
 shader.fragmentShader='varying vec2 gridPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 width=max(fwidth(gridPoint),vec2(.0001));
   vec2 wireWidth=vec2(.078,.070);
   vec2 gap=abs(fract(gridPoint)-.5);
   vec2 covered=clamp((width+wireWidth)*.5-gap,vec2(0.),min(width,wireWidth))/width;
   covered=mix(covered,wireWidth,smoothstep(vec2(.22),vec2(.70),width));
   diffuseColor.a*=1.-(1.-covered.x)*(1.-covered.y);
 `)
};
export function meshPanel(b,x,z,w,bottom,top,side=false){
 const screen=new Mesh(new PlaneGeometry(w,top-bottom),wire);
 screen.position.set(x+b.dx,(bottom+top)/2,z+b.dz);
 if(side)screen.rotation.y=Math.PI/2;
 b.root.add(screen)
}
