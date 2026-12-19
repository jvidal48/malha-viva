import fs from 'node:fs';
import assert from 'node:assert/strict';
const app=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
function part(x,y){const i=app.indexOf(x);assert(i>0&&app.indexOf(y,i)>i);return app.slice(i,app.indexOf(y,i))}
const {g,STC,idw,KX}=new Function(part('const MAPD=', 'let WIND=')+part('const BAIRD=', 'function bairroAt')+';const KX=Math.cos(22.9*Math.PI/180);'+part('const IDW=', 'function dll(')+';return {g:mapGeo(),STC,idw,KX}')();
const hubs=g.bairros;
assert.equal(hubs.length,52);
function old(pts,lon,lat){
 let sw=0,sv=0,dm=1e9;
 for(const q of pts){const d=Math.hypot((lon-q.lon)*KX*111.32,(lat-q.lat)*111.32);if(d<dm)dm=d;if(d<0.3)return{v:q.v,d};const w=1/(d*d*d);sw+=w;sv+=w*q.v;}
 return{v:sw?sv/sw:0,d:dm};
}
function count(name,fn){
 const [lat,lon]=STC[name];
 return hubs.filter(b=>{const f=fn([{n:name,lat,lon,v:2.4}],b.cx,b.cy);return fn===old?f.d<=5&&f.v>=.3:f.v>=.5}).length;
}
const cases=Object.keys(STC).map(name=>[name,count(name,old),count(name,idw)]);
console.log(cases.sort((a,b)=>b[1]-a[1]).slice(0,3));
const synthetic='sintético';
STC[synthetic]=[-22.906,-43.088];
assert.equal(count(synthetic,old),39);
assert.equal(count('Travessa Beltrão',old),38);
console.log('Sintético (antes/depois)',count(synthetic,old),count(synthetic,idw),'Máximo novo nas 30 posições',Math.max(...cases.map(x=>x[2])));
const at=(km,v)=>({lon:0,lat:km/111.32,v});
const assess=(a,project=false)=>idw(a,0,0,project).v;
assert.equal(assess([]),null);
assert.equal(assess([at(0,null)]),null);
assert.equal(assess([at(.1,0)]),0);
assert.equal(assess([at(.1,2.4)]),2.4);
assert.equal(assess([at(.1,2.4)],true),null);
assert.equal(assess([at(.31,2.4)]),2.4);
assert.equal(assess([at(.4,2.4),at(2.01,2.4)]),2.4);
assert.match(idw([at(.4,2.4),at(.5,0)],0,0).confidence,/divergentes/);
assert.equal(idw([at(1,20),at(2,20)],0,0).confidence,'normal');
assert.equal(idw([at(2,20)],0,0).v,20);
assert.ok(count(synthetic,idw)<39);
assert.equal(assess([at(.4,0),at(.5,0)]),0);
assert.equal(assess([at(.5,.5),at(-.5,.5)]),.5);
assert.equal(assess([at(.5,2),at(-1,1)],true),17/9);
const compute=new Function('mapGeo','stationPts','steerVec','NC','WIND','KX',
 part('const IDW=','function valAt')+part('function computeEta','function confOf')+';return computeEta')(
 ()=>g,()=>points,()=>({spd:10,e:10,n:0}),{steer:true},{live:true},KX);
let points;
for(const name of [...cases.map(x=>x[0]),synthetic]){
 const [lat,lon]=STC[name];
 points=[{lat,lon,v:2.4}];
 const result=compute();
 assert.equal(result.length,52);
 assert.equal(result.filter(e=>e.state==='coming').length,0);
 assert.equal(result.filter(e=>e.state==='now').length,count(name,idw));
 for(const e of result){
  const b=hubs[e.i],d=Math.hypot((b.cx-lon)*KX*111.32,(b.cy-lat)*111.32);
  assert.equal(e.state,d<=2?'now':'unknown');
  const storm=idw([{lat,lon,v:20}],b.cx,b.cy);
  assert.equal(storm.v,d<=2?20:null);
  assert.equal(storm.confidence,d<=2?'baixa confiança, 1 estação':'sem dado');
  if(d>2)assert.equal(idw([{lat,lon,v:0}],b.cx,b.cy).v,null);
 }
}
const {cx,cy}=hubs[0];
points=[{lat:cy,lon:cx,v:0},{lat:cy+.001,lon:cx,v:0},{lat:cy,lon:cx-.013,v:2.4},{lat:cy,lon:cx-.014,v:2.4}];
assert.equal(compute()[0].state,'coming');
console.log('OK: IDW, controles positivos, 30 estações + ponto sintético, 52 centros e chegada');
