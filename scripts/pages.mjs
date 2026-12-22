import {locations as list} from './locais.mjs';
import {pontos} from './bairros.mjs';
const regional=Object.fromEntries(['cidades/nivel.js','cidades/resumo.css','regional.html','cidades/malhas.js','cidades/regional.js','cidades/regional.css','cidades/comum.css','cidades/mural.js','experimental/cobertura.js'].map(path=>['/'+path,[fs.readFileSync(path,'utf8'),({'html':'text/html','css':'text/css','js':'text/javascript'})[path.split('.').pop()]]]));
import fs from 'node:fs';
regional['/telas']=regional['/telas.html']=[fs.readFileSync('web/telas.html','utf8'),'text/html'];
regional['/regional']=regional['/regional.html'];
const bundle='(()=>{const places='+JSON.stringify(Object.fromEntries(list.map(([k,...v])=>[k,v])))+';\n'+fs.readFileSync('cidades/mais.js','utf8')+'})();';
regional['/cidades/mais.js']=[bundle,'text/javascript'];
fs.writeFileSync('dist/client/cidades/mais.js',bundle);
const html=fs.readFileSync('index.html','utf8');
const p='dist/server/index.js';
const ids=JSON.parse(html.split('const districts=')[1].split(',population2010=')[0]);
const mural=fs.readFileSync('worker/mural.js','utf8').replace('/* bairros mural */{}',JSON.stringify(Object.fromEntries([...ids.map(([slug])=>'nit-'+slug),...Object.keys(pontos)].map(id=>[id,true]))));
fs.writeFileSync(p,mural+'\nconst arquivos='+JSON.stringify(regional)+';\nconst page='+JSON.stringify(html)+';\n'+fs.readFileSync(p,'utf8').replace('/* pontos locais */{}',JSON.stringify(pontos)).replace('const url=new URL(req.url);',`const url=new URL(req.url);
 if(Object.hasOwn(arquivos,url.pathname)){const [body,type]=arquivos[url.pathname];return new Response(body,{headers:{'content-type':type+';charset=UTF-8','cache-control':'no-cache'}})}
 if(url.pathname==='/'||url.pathname==='/index.html')return new Response(page,{headers:{'content-type':'text/html;charset=UTF-8','cache-control':'no-cache'}});`));
import {locations,gauges} from './locais.mjs';
const catalog=Object.fromEntries(locations.map(([k,...v])=>[k,v]));
const plus=fs.readFileSync('worker/plus.js','utf8').replace('/* areas */{}',JSON.stringify(catalog)).replace('/* gauges */{}',JSON.stringify(gauges));
fs.appendFileSync(p,'\n'+plus);

import {buildCache} from './cache.mjs';
buildCache('dist/client');
