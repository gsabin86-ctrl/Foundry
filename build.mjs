import {build} from 'esbuild';
import fs from 'node:fs';
const read=n=>fs.readFileSync(n,'utf8').replaceAll('\r\n','\n');
const compiled=await build({entryPoints:['src/app.js'],write:false,loader:{'.wav':'base64'},bundle:true,minify:true,legalComments:'none',target:'es2022'});
const css=['style','cinema','workspace','roster','transport','purchase','mill-panel','shop-audio','air-demo','fpv'].map(name=>read('src/'+name+'.css')).join('\n');
const file=read('src/app.html').replace('/*CSS*/',()=>css).replace('/*APP*/',()=>compiled.outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script')).replace('LICENSES',()=>'\nThree.js\n'+read(fs.existsSync('node_modules/three/LICENSE')?'node_modules/three/LICENSE':'../node_modules/three/LICENSE')+'\nLucide\n'+read('src/lucide-license.txt'));
const html=file.replace(/[ \t]+$/gm,'').trimEnd()+'\n';
fs.writeFileSync('Foundry.html',html);console.log('Built standalone app',html.length);
