
export function chapters(blocks,duration){
 const scale=duration/blocks.at(-1).end;
 return blocks.filter(b=>b.chapter).map(b=>[b.chapter,b.start*scale,(b.start+b.seconds*.48)*scale])
}
