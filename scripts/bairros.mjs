import fs from 'node:fs';
const raw=fs.readFileSync(new URL('../cidades/malhas.js',import.meta.url),'utf8');
const cities=JSON.parse(raw.trim().slice('const MUNICIPIOS='.length,-1));
export const pontos=Object.fromEntries(Object.values(cities).flatMap(c=>c.areas.map(b=>[b.id,[b.lat,b.lon]])));
