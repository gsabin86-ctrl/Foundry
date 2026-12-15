// Illustrative list prices. Floors saved before shop transport became a
// purchase keep their existing belts without a charge or a resale credit.
export const cartPrice=450,mainBeltPrice=48000,branchPrice=12000;
export const cellTransportPrice=mode=>mode==='cart'?cartPrice:mode==='belt'?branchPrice:0;
export const transportCost=(p,mode=p.shop.transport)=>
  (mode==='belt'?mainBeltPrice:0)+p.bays.length*cellTransportPrice(mode);
