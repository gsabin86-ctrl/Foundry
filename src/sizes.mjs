// Capacities in mm, enclosure dimensions in metres. The Swiss plan sizes
// exclude the external feeder, service access and chip handling. Window
// heights, prices and loads are for the game. See README for references.
function profile(id,label,w,d,h,amps,flow,k,capacity){
 return {id,label,w,d,h,amps,flow,price:k*1000,...capacity}
}
function swiss(n,w,d,h,amps,flow,k){
 return profile('sl'+n,n+' mm',w,d,h,amps,flow,k,{bar:n})
}
function turn(n,bar,w,d,h,amps,flow,k){
 return profile('tc'+n,n+'″ chuck',w,d,h,amps,flow,k,{chuck:n,bar})
}
function mill(label,travel,w,d,h,amps,flow,k){
 return profile(label.toLowerCase().replace('-',''),label,w,d,h,amps,flow,k,{travel})
}
export const sizes={
 swiss:[
   swiss(8,1.865,.795,2.17,14,3,108),swiss(12,1.84,.97,2.20,17,4,128),
   swiss(20,2.12,1.22,2.23,21,5,157),swiss(32,2.52,1.382,2.28,26,6,190),
   swiss(38,2.52,1.382,2.28,31,7,225)
 ],
 turn:[
   turn(6,41,2.99,1.73,2.05,26,3,86),turn(8,64,3.15,1.8,2.12,32,4,115),
   turn(10,76,3.28,1.96,2.25,41,5,149),
   profile('tcTwin','8″ twin',3.51,2.641,2.497,86,18,429,{chuck:8,bar:65,twin:true})
 ],
 mill:[
   mill('VF-1',[508,406,508],2.46,2.12,2.62,29,4,73),
   mill('VF-2',[762,406,508],2.62,2.14,2.72,34,4,88),
   mill('VF-3',[1016,508,635],2.96,2.22,2.83,39,5,111),
   mill('VF-4',[1270,508,635],3.25,2.29,2.91,44,5,132),
   mill('VF-5',[1270,660,635],3.47,2.39,2.99,52,6,162),
   mill('VF-6',[1626,813,762],3.8,2.50,3.12,64,7,204)
 ],
 jet:[profile('wj55100','OMAX 55100',4.60,2.44,3.05,74,4,245,{travel:[2540,1390,203],table:[3200,1650],emptyKg:3611,operatingKg:9592,rapid:180})],
 five:[
   mill('UMC-500',[610,406,406],2.83,2.39,2.83,46,4,285),
   mill('UMC-750',[762,508,508],3.15,2.44,2.95,55,5,332),
   mill('UMC-1000',[1016,635,635],3.56,2.5,3.07,65,6,394)
 ]
};
export const defaults={swiss:'sl32',turn:'tc8',mill:'vf2',five:'umc500',jet:'wj55100'};
export function machineSize(m){
 const kind=typeof m==='string'?m:m.kind,id=m.size??defaults[kind];
 const spec=sizes[kind]?.find(s=>s.id===id);
 if(!spec)throw Error('Unknown machine size for '+kind);
 return spec
}
export function envelopeLabel(s){
 if(s.twin)return 'Two 8″ chucks · upper and lower 12-station turrets · Ø65 mm max';
 if(s.travel)return 'X / Y / Z travel · '+s.travel.join(' × ')+' mm';
 return (s.chuck?'Bar through spindle':'Guide bushing capacity')+' · Ø'+s.bar+' mm max'
}
export function fitsMachine(m,part){
 const s=machineSize(m),g=part.geometry;
 if(part.kind!==m.kind)return false;
 if(s.travel)return g.width<=s.travel[0]&&g.height<=s.travel[1]&&g.thickness<=s.travel[2];
 return g.mm<=s.bar&&(!s.chuck||g.mm>=(m.jawMin??0)&&g.mm<=(m.jawMax??s.bar))
}
