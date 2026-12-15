// Illustrative shop programs, not machine settings. A cut's length in
// drawing millimetres and feed in mm/min set a lower bound on its time.
// Tool changes, indexing, transfers and retrieval keep their own durations.
export function timeCuts(blocks,sheetSeconds,handling=0){
 let fixed=0,cut=0;
 for(const b of blocks){
   if(b.rate)cut+=b.length*60/b.rate;
   else fixed+=b.seconds
 }
 const cycle=Math.max(sheetSeconds,Math.ceil(fixed+cut+handling));
 const scale=(cycle-handling-fixed)/cut;
 let t=0;
 for(const b of blocks){
   b.start=t;
   if(b.rate){
     b.rate/=scale;
     b.seconds=b.length*60/b.rate
   }
   b.end=t+=b.seconds
 }
 blocks.at(-1).end=cycle-handling;
 return cycle
}
export const materialRate=m=>[1.2,1,1.3,.78][m.material]??1;
export function chapters(blocks,duration){
 const scale=duration/blocks.at(-1).end;
 return blocks.filter(b=>b.chapter).map(b=>[b.chapter,b.start*scale,(b.start+b.seconds*.48)*scale])
}
