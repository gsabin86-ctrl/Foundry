// Dimensions in mm, half angles in degrees. The machine references and
// dimensional tables are linked in README.md. A job changes the bores only.
function sleeve(name,head,shank,length,angle=16){
 return {name,head,shank,length,angle}
}

// Both spindles accept the same collet family on these configurations.
// The 8 mm game class uses SL-10 tooling. Its seat clearance is estimated.
// Lift is extra Y1 travel for the axial tools to clear the pickup nose.
export const swissWorkholding={
 sl8: {collet:sleeve('TF15',21,15,64),guide:sleeve('TD10',20.5,16,59),through:16,lift:0},
 sl12:{collet:sleeve('TF16',21,16,64),guide:sleeve('SD125R',21.8,18,60,30),through:20,lift:0},
 sl20:{collet:sleeve('TF25',35,25,77),guide:sleeve('TD25NS',34,28,82),through:26,lift:6.5},
 sl32:{collet:sleeve('TF37SP',47,36.98,92),guide:sleeve('TD32',48,42,82),through:39,lift:12.5},
 sl38:{collet:sleeve('TF43',53,42.95,92),guide:sleeve('STM38',54,48,82),through:39,lift:15.5}
};

// Machine-local feeder position and physical base width in metres.
// Preserve the 12-foot magazine on compact and large Swiss enclosures.
export const swissFeeder={x:-3.27,width:3.79};
export const feederSpan=spec=>spec.w/2-swissFeeder.x+swissFeeder.width/2;
