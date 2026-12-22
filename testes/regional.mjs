// Executar após bash scripts/build.sh
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {pontos} from '../scripts/bairros.mjs';
const src=fs.readFileSync('dist/server/index.js','utf8');
const worker=(await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'))).default;
const get=(path,method='GET')=>worker.fetch(new Request('https://local.invalid/'+path,{method}),{});
for(const path of ['regional.html','cidades/regional.js','cidades/regional.css','cidades/malhas.js','experimental/cobertura.js']){
 assert.equal(await (await get(path)).text(),fs.readFileSync(path,'utf8'));
}
let seen;
globalThis.fetch=async url=>{
 seen=new URL(url);
 return Response.json(seen.hostname==='resources.cemaden.gov.br'?[3304557,3304904,3303302].map(codibge=>({codibge,tipoestacao:1,uf:'RJ'})):{});};
for(const [id,[lat,lon]] of Object.entries(pontos)){
 assert.equal((await get('api/regional/previsao/'+id)).status,200);
 assert.equal(seen.hostname,'api.open-meteo.com');
 assert.equal(+seen.searchParams.get('latitude'),lat);
 assert.equal(+seen.searchParams.get('longitude'),lon);
}
assert.equal((await (await get('api/regional/cemaden')).json()).length,2);
for(const bad of ['cor?url=x','previsao/3303302000','previsao/x','foo'])assert.equal((await get('api/regional/'+bad)).status,404);
assert.equal((await get('api/regional/cor','POST')).status,405);
console.log('OK arquivos regionais, coordenadas dos 272 bairros, filtros e rotas restritas');
const ui=fs.readFileSync('cidades/regional.js','utf8');
const extract=(start,end)=>ui.slice(ui.indexOf(start),ui.indexOf(end,ui.indexOf(start)));
const fallback=Function('json','location',extract('async function regionalData','const sources=')+';return regionalData');
const calls=[];
const load=fallback(async url=>{calls.push(url);if(url.startsWith('/'))throw Error('503');return 7},{protocol:'https:'});
assert.equal(await load('inmet','https://example.org'),7);
assert.deepEqual(calls,['/api/regional/inmet','https://example.org']);
const summary=Function('reading','fmt','loading',extract('function summary(P)','function coverage(P)')+';return summary')(x=>x.nome,(x,u)=>x+u,false);
assert.match(summary({nearby:[],usable:[{nome:'Arsenal',d:8}],heavy:[]}),/inconclusiva.*8 km.*Arsenal.*apenas para a estação/);
assert.match(summary({nearby:[],usable:[],heavy:[]}),/Nenhuma estação/);
console.log('OK falha do servidor, falta de medição local e estação distante');
for(const path of ['telas','telas.html','regional','cidades/mural.js','cidades/comum.css']){
 assert.equal((await get(path)).status,200,path);
}
