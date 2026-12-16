// Representative game settings. The drawing uses millimetres, rapid limits
// use inches/min and each cutting feed is inches per workpiece revolution.
import {machineSize} from './sizes.mjs';
import {pressureCut} from './fluids.mjs';

const inch=25.4;
const ipm=metres=>metres*1000/inch;
function swiss(rpm,subRPM,travel,y2,x1=travel){
 const rapidIPM=ipm(travel);
 return {rpm,subRPM,rapidIPM,axes:{
   X1:ipm(x1),Y1:rapidIPM,Z1:rapidIPM,X2:rapidIPM,Y2:ipm(y2),Z2:rapidIPM
 }}
}
const lathe=(rpm,rapidIPM)=>({rpm,subRPM:0,rapidIPM,axes:{X:rapidIPM,Z:rapidIPM}});
const limits={
 // Star SL-10 with revolving guide approximates the 8 mm class. The
 // other references are SW-12RII, SR-20RIV, SR-32JIII B and SR-38 B.
 sl8:swiss(15000,12000,35,15),
 sl12:swiss(15000,15000,35,15,24),
 sl20:swiss(10000,10000,35,15),
 sl32:swiss(8000,8000,35,24),
 sl38:swiss(7000,7000,36,24),
 // Haas ST-10, ST-20 and ST-30, standard two-axis configurations.
 tc6:lathe(6000,1200),tc8:lathe(4000,945),tc10:lathe(3400,945),
 // Opposed 8-inch spindles. W is right-headstock travel.
 tcTwin:{rpm:5000,subRPM:5000,rapidIPM:ipm(36),
   axes:{X:ipm(30),Z:ipm(36),X2:ipm(24),Z2:ipm(36),W:ipm(30)}}
};
export function turnLimits(m){
 const spec=limits[machineSize(m).id];
 if(!spec)throw Error('Turning limits require a lathe');
 return spec
}

// Each row contains [surface ft/min, inches/rev] by alloy in catalogue
// order: 6061, 303, C360, Ti-6Al-4V. Use the lighter loads for a Swiss
// profile insert, small-bore bar or narrow cutoff blade. Based on the
// Kyocera small parts and Haas turning, boring and cutoff ranges.
const tiny={
 rough:[[1120,.0038],[390,.0032],[630,.0038],[180,.0024]],
 finish:[[1400,.0018],[475,.0014],[650,.0016],[220,.0012]],
 bore:[[850,.0024],[365,.0017],[570,.0021],[155,.0014]],
 idFinish:[[960,.0014],[425,.0010],[630,.0012],[185,.0009]],
 cutoff:[[850,.0023],[290,.0018],[545,.0026],[120,.0013]]
};
const standard={
 rough:[[1450,.0100],[490,.0080],[900,.0090],[180,.0060]],
 finish:[[1720,.0045],[590,.0038],[1100,.0040],[230,.0030]],
 bore:[[1475,.0060],[525,.0050],[790,.0055],[165,.0040]],
 idFinish:[[1650,.0030],[585,.0025],[940,.0028],[195,.0020]],
 cutoff:[[1000,.0065],[335,.0035],[840,.0060],[145,.0025]]
};
// Titan carbide drill feeds converted from two cutting lips, reamer
// feeds per revolution and a three-land rear countersink. The two
// large drills use Cobra's jobber carbide ranges (2020 catalogue p. 123).
const axial={
 small:[[250,.0060],[175,.0036],[300,.0054],[200,.0032]], // 5.4 / 5.8 mm
 pilot:[[250,.0090],[175,.0056],[300,.0062],[200,.0050]], // 8 mm
 drill:[[250,.0110],[175,.0072],[300,.0076],[200,.0070]], // 9.8 mm
 core18:[[560,.0150],[82,.0080],[470,.0115],[65,.0060]],
 core25:[[560,.0170],[82,.0100],[470,.0140],[65,.0070]],
 ream:[[245,.0090],[80,.0060],[245,.0100],[90,.0050]],
 chamfer:[[380,.0045],[110,.0036],[215,.0045],[75,.0030]]
};

export function turnRate(m,op,diameterMM,finish=false){
 const tool=m.kind==='swiss'?tiny:standard;
 const {type}=op;
 let row;
 switch(type){
   case 'od': row=finish?tool.finish:tool.rough;break;
   case 'bore': row=finish?tool.idFinish:tool.bore;break;
   case 'cutoff': row=tool.cutoff;break;
   case 'drill':
     row=diameterMM<=6.35?axial.small:diameterMM<=9.525?axial.pilot:
       diameterMM<=12.7?axial.drill:diameterMM<=19.05?axial.core18:axial.core25;
     break;
   case 'pilot': case 'ream': case 'chamfer': row=axial[type];break;
   default: throw Error('Unknown turning operation')
 }
 // Standalone geometry previews can omit the grade. Production work
 // orders always pass the selected material, including grade zero.
 const [targetSFM,baseIpr]=row[m.material??1];
 const pump=pressureCut(m,type,finish),ipr=baseIpr*(pump?.factor??1);
 const spec=turnLimits(m);
 // Stock diameter sets the cutoff speed. The blade width is axial.
 // Both spindles must match at pickup. Only the sub drives back work.
 const cap=type==='chamfer'?spec.subRPM:type==='cutoff'&&spec.subRPM?
   Math.min(spec.rpm,spec.subRPM):spec.rpm;
 const feetPerRev=Math.PI*diameterMM/(12*inch);
 const rpm=Math.min(cap,Math.round(targetSFM/feetPerRev));
 return {ipr,rpm,rate:ipr*rpm*inch,sfm:rpm*feetPerRev,targetSFM,pressure:pump?.mode}
}
