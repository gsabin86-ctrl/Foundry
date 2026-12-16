// Keep the creator's site as the isolated frame source. The CNC Toolbase
// page adds navigation and attribution for visitors outside the shop.
export const vf2={
 author:'https://github.com/neka-nat',
 project:'https://github.com/neka-nat/haasvf2-web',
 hosted:'https://haasvf2-web.vercel.app/',
 page:globalThis.location?.protocol==='file:'?'https://cnctoolbase.com/HaasSim/':'/HaasSim/'
};
