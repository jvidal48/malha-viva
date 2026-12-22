// Use arquivos UTC da branch data em history/2026-12-19.jsonl até 2026-12-22.jsonl.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const cutoff='2026-12-22T14:15:45+00:00';
const lines=[19,20,21,22].flatMap(d=>fs.readFileSync((process.argv[2]||'history')+'/2026-12-'+d+'.jsonl','utf8').trim().split('\n')).filter(l=>JSON.parse(l).coletado<=cutoff);
const reduced=lines.map(line=>{
 const {coletado,fontes:f}=JSON.parse(line);
 const alerts=f.avisos_inmet.dados?.avisos?.filter(x=>x.quando==='hoje').map(({severidade,hora_inicio,hora_fim,inicio,fim,encerrado,data_inicio,data_fim})=>({severidade,hora_inicio,hora_fim,inicio,fim,encerrado,data_inicio,data_fim}));
 const values=(f.pluviometros.dados?.estacoes||[]).filter(x=>x.idade_min!=null&&x.idade_min<=60&&x.idade_min>=0&&x.mm1h!=null).map(x=>x.mm1h);
 return JSON.stringify([coletado,f.estagio.dados?.estagio,alerts,values]);
});
assert.equal(reduced.join('\n')+'\n',fs.readFileSync('evidencias/serie.ndjson','utf8'));
console.log('OK · série reproduzida a partir de',lines.length,'coletas');
const src=fs.readFileSync('dist/server/index.js','utf8');
const score=Function(src.slice(src.indexOf('const areasPlus='),src.indexOf('async function accuracy'))+';return scoreDay')();
const results=[19,20,21].map(d=>score(lines,'2026-12-'+d));
console.log('Comparação parcial de 19 a 21/12 · pares válidos, sem extrapolação');
for(const [i,k] of ['ECMWF','GFS','ICON'].entries()){
 const sum=x=>results.reduce((s,r)=>s+r.result[i][x],0);
 console.log(k,sum('total'),'pares',sum('hits'),'de',sum('rain'),'chuvas,',sum('falseAlarm'),'falsos alarmes,',sum('total')-sum('correct'),'erros vs',sum('rain'),'erros se nunca chove');
}
