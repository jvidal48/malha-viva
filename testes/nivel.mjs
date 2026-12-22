import '../cidades/nivel.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const Y='amarelo',R='vermelho';
for(const [rank,sev,mm,expected] of [[1,'',0,''],[2,'',null,Y],[2,'',0,Y],[2,'',.49,Y],[2,'',.5,R],[3,'',null,R],[4,'',0,R],[1,'Perigo Potencial',0,Y],[1,'PERIGO',0,R],[0,'Grande Perigo',0,R],[0,'',9.99,''],[-1,'',10,R],[2,'Perigo Potencial',15,R]])assert.equal(mvNivel(rank,[sev],[null,mm]),expected);
console.log('13 cenários de nível OK');
if(process.argv[2]){
 const rows=fs.readFileSync(process.argv[2],'utf8').trim().split('\n').map(l=>JSON.parse(l));
 const start=Date.parse('2026-12-19T03:00Z'),end=Date.parse(rows.at(-1)[0]);
 const totals={amarelo:0,vermelho:0,semCor:0,inconclusivo:0};
 let n=0;
 for(const [i,[time,stage,warnings,gauges]] of rows.entries()){
 const t=Date.parse(time);
 if(t<start||t>=end)continue;
 const minutes=Math.min(15,(Date.parse(rows[i+1][0])-t)/60000);
 const rank=['NORMAL','VIGILÂNCIA','ATENÇÃO','ALERTA','ALERTA MÁXIMO'].indexOf(stage);
 const color=mvNivel(rank,(warnings||[]).map(a=>a.severidade),gauges);
 const category=color||(rank<0||!warnings||!gauges.length?'inconclusivo':'semCor');
 totals[category]+=minutes;n++;
 }
 const total=(end-start)/60000,seen=Object.values(totals).reduce((a,b)=>a+b);
 console.log(n,'intervalos até',rows.at(-1)[0]);
 for(const [k,v] of Object.entries({...totals,lacunas:total-seen}))console.log(k,v.toFixed(1),'min', (100*v/total).toFixed(2)+'% da janela',k==='lacunas'?'':(100*v/seen).toFixed(2)+'% observado');
}
