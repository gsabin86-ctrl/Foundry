import {drawing} from './workpieces.mjs';

// Orthographic views from the same nominal surfaces as the 3D program.
const n=v=>Math.round(100*v)/100;
const path=pts=>'M'+pts.map(([x,y])=>n(x)+' '+n(y)).join('L')+'Z';
const center=(x,y,a,b)=>`<path d="M${x} ${y}H${a}M${(x+a)/2} ${2*y-b}V${b}" stroke="#e6c279" stroke-width=".7" stroke-dasharray="6 2 1 2"/>`;
function turning(g){
 const s=Math.min(133/g.lengthMM,81/g.diameterMM),w=s*g.lengthMM,l=88-w/2,r=s*g.diameterMM/2;
 const points=g.form.map(([x,f])=>[l+x*w,62-f*s*g.mm/2]);
 const hole=s*g.boreMM/2,c=s*g.edge/g.scale;
 let body=`<path d="${path([...points,...points.slice().reverse().map(([x,y])=>[x,124-y])])}" fill="#224660" stroke="#ceecff"/>`;
 if(hole)body+=`<path d="M${l} ${62-hole}h${w-c}l${c} ${-c}M${l} ${62+hole}h${w-c}l${c} ${c}" stroke="#65decc" stroke-dasharray="3 2"/>`;
 if(c)body+=`<path d="M${l+w} ${62-hole-c}l8 -18h28" stroke="#65decc"/><text x="${l+w+24}" y="${39-hole-c}">C${n(g.edge/g.scale)}</text>`;
 for(let i=1;i<points.length-1;i++){
   const [x,y]=points[i];
   if(g.form[i][1]===g.form[i+1][1])body+=`<path d="M${x} ${y}V${124-y}" stroke="#80b4ce"/>`
 }
 body+=center(10,62,166,66);
 body+=`<circle cx="216" cy="62" r="${r}" stroke="#ceecff" fill="#224660"/>`;
 let last=0;
 for(const [,ratio] of g.form){
   const rr=ratio*g.mm*s/2;
   if(rr-last>.7&&rr<r-.1){last=rr;body+=`<circle cx="216" cy="62" r="${rr}" stroke="#94ccdf"/>`}
 }
 if(hole)body+=`<circle cx="216" cy="62" r="${hole}" stroke="#65decc" fill="#101f30"/>`;
 return body+center(171,62,261,107)+`<text x="88" y="117">L ${g.lengthMM} · OD ${g.diameterMM}</text><text x="216" y="117">${hole?'Ø'+g.boreMM+' THRU':'SOLID'}</text>`
}
function milling(g){
 const s=.69,h=g.height*s/2,w=g.width*s/2,hole=g.holes[0];
 let body=`<rect x="${82-w}" y="${62-h}" width="${2*w}" height="${2*h}" fill="#224660" stroke="#ceecff"/>`;
 const line=ring=>path(ring.map(([x,y])=>[82+s*x,62-s*y]));
 for(const v of g.cuts){
   body+=`<path d="${line(v.outline)+(v.island?line(v.island):'')}" stroke="#65decc" fill="#0f2434" fill-rule="evenodd"/>`
 }
 const d=Math.abs(hole.angle),a=d*Math.PI/180,k=1.7,r=k*hole.diameter/(2*Math.cos(a)),dx=k*hole.depth*Math.sin(a),dy=k*hole.depth*Math.cos(a);
 const bottom=hole.point*k,rx=r*Math.cos(a)**2,ry=r*Math.cos(a)*Math.sin(a);
 return body+center(12,62,152,108)+`<text x="82" y="117">${g.width} × ${g.height} × ${g.thickness}</text>
  <path d="M169 33h87v68h-87Z" fill="#224660" stroke="#ceecff"/>
  <path d="${path([[210-r,33],[210-rx+dx,33+dy-bottom+ry],[210+dx,33+dy],[210+rx+dx,33+dy-bottom-ry],[210+r,33]])}" fill="#0f2434" stroke="#65decc"/>
  <path d="M${210-dx*.22} ${33-dy*.22}L${210+dx*1.4} ${33+dy*1.4}" stroke="#e6c279" stroke-dasharray="6 2 1 2"/>
  <text x="213" y="20">${g.holes.length}× Ø${hole.diameter} · ${d}°</text>
  <text x="213" y="117">DEPTH ${hole.depth}</text>`
}
function waterjet(g){
 const [w,h,t]=g.finished,s=Math.min(136/w,86/h);
 const line=ring=>path(ring.map(([x,y])=>[82+s*x,62-s*y]));
 const elevation=86/w,left=167;
 let section='';
 for(const {x,y,diameter} of g.holes)if(Math.abs(y)<diameter/2){
   const dx=Math.sqrt((diameter/2)**2-y*y);
   for(const side of [-1,1])section+='M'+n(210+(x+side*dx)*elevation)+' 51v22'
 }
 return `<path d="${g.contours.map(line).join('')}" fill-rule="evenodd" stroke="#65decc" fill="#224660"/>
  ${center(9,62,155,108)}
  <text x="82" y="117">${w} × ${h} × ${t}</text>
  <text x="210" y="30">${g.note}</text>
  <path d="M${left} 56h86v12h-86Z" stroke="#ceecff" fill="#224660"/>
  <path d="${section}" stroke="#65decc" stroke-dasharray="3 2"/>
  <text x="210" y="92">THRU · ${t} PLATE</text>
  <text x="210" y="117">KERF ${g.kerf}</text>`
}
export function printView(m){
 const a=drawing(m),g=a.geometry;
 return `<figure class="drawing"><div><b>${a.code}</b><span>${a.round?'PROFILE  /  END':a.kind==='jet'?'WATERJET  /  THRU':'PLAN  /  DRILL'} &nbsp; · &nbsp; mm</span></div>
 <svg viewBox="0 10 270 114" role="img" aria-label="${a.name}, ${a.size}" fill="none" text-anchor="middle">${a.round?turning(g):a.kind==='jet'?waterjet(g):milling(g)}</svg>
 <figcaption>${a.stock}${a.round?' · 12 ft':''}</figcaption></figure>`
}
