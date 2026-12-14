// Metres along the north wall between the Receiving door and tool crib.
// A 1.32 m rack bay plus its share of the clear forklift approach.
export const rackPitch=1.32,levels=3;
export const warehouseColumns=p=>Math.max(1,1+Math.floor((p.width*.1524-12.18)/rackPitch));
export const warehouseSlots=p=>warehouseColumns(p)*levels;
export const warehouseSpot=(p,slot)=>({
 x:-10.78-Math.floor(slot/levels)*rackPitch,y:.17+slot%levels*.85,z:-p.depth*.1524+.895
});
export const rackCode=slot=>'W'+String(slot+1).padStart(2,'0');
export const warehouseArea=p=>Math.ceil(warehouseColumns(p)*rackPitch*4.5/.3048**2);
