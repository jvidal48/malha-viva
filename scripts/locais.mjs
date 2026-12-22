import fs from 'node:fs';
const html=fs.readFileSync('index.html','utf8');
const cut=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const {bairros,STC}=Function(cut('const MAPD={','// Vento: Open-Meteo')+cut('const BAIRD=', '// Limites de bairros')+cut('let MGEO=null','function bairroAt')+';return {bairros:mapGeo().bairros,STC}')();
const slugs=JSON.parse(cut('const districts=',',population2010=').split('=')[1]);
const cities=JSON.parse(fs.readFileSync('cidades/malhas.js','utf8').trim().slice('const MUNICIPIOS='.length,-1));
export const locations=[...bairros.map((b,i)=>['nit-'+slugs[i][0],b.name,'nit',b.cy,b.cx]),...Object.entries(cities).flatMap(([key,c])=>c.areas.map(b=>[b.id,b.n,key,b.lat,b.lon]))];
export const gauges=STC;
if(locations.length!==324||locations.some(x=>!Number.isFinite(x[3])||!Number.isFinite(x[4])))throw Error('Malha inválida');
