import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import app from '../dist/server/index.js';
import fs from 'node:fs';
const db=new DatabaseSync(':memory:');
const env={DB:{prepare(q){const s=db.prepare(q);return {first:()=>s.get(),run:()=>s.run(),bind:(...a)=>({run:()=>({meta:s.run(...a)})})}}}};
const origin='https://example.org';
import {randomBytes,createHash} from 'node:crypto';
const a=randomBytes(32).toString('hex'),b=randomBytes(32).toString('hex');
env.MV_CONVITES=[a,b].map(i=>createHash('sha256').update(i).digest('hex')).join(',');
async function submit(nota,texto='Teste',invite=a,header=''){
 const body=JSON.stringify({nota,texto,tela:'inicio',website:''});
 return (await app.fetch(new Request(origin+'/api/opiniao',{method:'POST',headers:{origin,'X-MV-Convite':invite,'CF-Connecting-IP':header,'content-type':'application/json','content-length':String(Buffer.byteLength(body))},body}),env)).status
}
const before=()=>db.prepare("select count(*) n from sqlite_master where type='table'").get().n;
await app.fetch(new Request(origin),env,{waitUntil(){throw Error('manutenção no GET')}});
assert.equal(before(),0);
for(const [i,input] of ['192.0.2.1','192.0.2.2'].entries()){
 const status=await submit(5,'Teste local','',input);
 assert.equal(status,403);
 console.log('LOCAL · POST',i+1,'· CF-Connecting-IP sintético',i+1,'· sem convite · HTTP',status);
}
assert.equal(before(),0);
console.log('LOCAL · GET e ambos os POSTs públicos não criaram tabelas');
assert.equal(await submit(5),201);assert.equal(await submit(0),400);assert.equal(await submit(6),400);assert.equal(await submit(3,'a'.repeat(601)),400);
assert.equal(db.prepare('select count(*) n from opinioes_v2').get().n,1);
for(let n=1;n<5;n++)assert.equal(await submit(4),201);
assert.equal(await submit(4,'Teste',a,'192.0.2.2'),429);
assert.equal(await submit(4,'Outra',b),201);
assert.equal(await submit(4,'Convite não cadastrado',randomBytes(32).toString('hex')),403);
assert.match(db.prepare('select origem from opinioes_v2').get().origem,/^[0-9a-f]{64}$/);
db.exec("INSERT INTO opinioes_v2(dia,origem) VALUES(date('now','-30 days'),'old'),(date('now','-1 day'),'yesterday')");
await app.scheduled(null,env);
assert.equal(db.prepare("SELECT count(*) n FROM opinioes_v2 WHERE origem='old'").get().n,1);
db.exec("UPDATE manutencao SET dia=date('now','-1 day')");
await app.scheduled(null,env);
assert.equal(db.prepare('SELECT count(*) n FROM opinioes_v2 WHERE dia<CURRENT_DATE AND origem IS NULL').get().n,1);
assert.equal(db.prepare("SELECT count(*) n FROM opinioes_v2 WHERE origem='old'").get().n,0);
db.exec("WITH RECURSIVE n(x) AS (VALUES(1) UNION ALL SELECT x+1 FROM n WHERE x<294) INSERT INTO opinioes(nota) SELECT 4 FROM n");
assert.equal(await submit(4,'Outra',b),429);
console.log('OK: 5 por convite, 429 independente do cabeçalho, outro convite, expurgo diário, teto 300 com legado');
const html=await (await app.fetch(new Request(origin),env)).text();
assert.equal(html,fs.readFileSync('index.html','utf8'));
const js=html.split('<script>')[1].split('</script>')[0];new Function(js);
const extract=(a,b)=>js.slice(js.indexOf(a),js.indexOf(b,js.indexOf(a)));
const test=new Function('records',`return (async()=>{let G;const GURL='',GSNAP={rows:[]},limpa=String,repaint=()=>{},trendPush=()=>{},getJson=async()=>({features:records.map(attributes=>({attributes}))});
${extract('const AGE_CFG','const rowAge')}
${extract('function sixHours','// ===== Agora')}
await tryGauges();return G})()`);
const gauge=(age,value)=>({dt_data:new Date(Date.now()-(age+180)*60000).toISOString().slice(0,16).replace(/(....)-(..)-(..)T/,'$3/$2/$1 '),tx_estacao:'Centro',fl_pp1h:value});
for(const [age,v,live] of [[5,0,true],[35,2,true],[65,2,false],[4,null,false],[2,-1,false],[-8,1,false],[10,' ',false]]){
 const g=await test([gauge(age,v)]);
 assert.equal(g.live&&g.rows.some(row=>row[1]!=null),live);
 if(age===65)assert.equal(g.old.length,1);
 if(age===4)assert.equal(g.rows[0][1],null);
}
console.log('OK: página, formulário, gravação, horários e leituras');
const districts=JSON.parse(js.match(/const districts=(\[.*?\]),population2010=/)[1]);
const names=js.match(/const BAIRD=\{"names":"([^"]+)/)[1].split('|').map(x=>x.split('~')[0]);
assert.equal(names.length,52);
assert.equal(districts.length,names.length);
for(const [i,name] of names.entries()){
 const slug=name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z]+/g,'-').replace('bairro-de-fatima','fatima').replace('vital-brazil','vital-brasil');
 assert.equal(districts[i][0],slug);
 assert(districts[i][1]>0);
}
assert.equal(districts.reduce((s,a)=>s+a[1],0),481749);
assert.equal(districts[names.indexOf('Maria Paula')][1],6427);
const prev=fs.readFileSync('index.html','utf8');
assert(prev.includes('SIMULAÇÃO · CHUVA FICTÍCIA'));
console.log('OK: 52 perfis associados ao bairro correto, população e identificação da simulação');
const codeFn=new Function('WX',extract('const isNight=','const ARR=')+';return WCODE')({at:'22:00',daylight:0});
for(const hour of ['22','23','00','01','03','04']){
 for(const code of [0,1,2,3,45,51,61,71,80,95,99]){
  const [svg,label]=codeFn(code,hour,0);
  assert(svg.includes('weather night'));assert(!svg.includes('#ffc363'));assert.notEqual(label,'Sol');
  if(code>=95)assert(svg.includes('M25 28'));
 }
}
assert.equal(codeFn(0,'18',1)[1],'Sol');assert.equal(codeFn(0,'18',0)[1],'Céu limpo');
assert.equal(codeFn(0,'00',null)[1],'Céu limpo');assert.equal(codeFn(0,'12',1)[1],'Sol');
console.log('OK: noite, meia-noite, trovoadas e transição ao entardecer');
const agg=new Function(extract('function aggregateModels','function modelView')+';return aggregateModels')();
const pairs={dry:[[0,0,0,0],[0,0,0,0]],missing:[[null,0,0,0],[0,0,0,0]],rain:[[1,0,0,0],[0,0,0,0]]};
assert.equal(agg(pairs,['missing'],2),null);
assert.equal(agg(pairs,Object.keys(pairs),2).n,2);
assert.equal(agg(pairs,Object.keys(pairs),2).wet,1);
const readWeek=new Function('Date',extract('function readForecast','function weeklyUrl')+';return readForecast')(class extends Date{static now(){return Date.parse('2026-12-19T01:00Z')}});
const hours=Array.from({length:168},(_,i)=>new Date(Date.UTC(2026,11,18,i)).toISOString().slice(0,16));
const fixture={hourly:{time:hours},daily:{time:hours.filter((_,i)=>i%24===0).map(t=>t.slice(0,10))},current:{time:hours[22]}};
for(const field of 'temperature_2m apparent_temperature relative_humidity_2m precipitation_probability precipitation weather_code is_day wind_speed_10m wind_direction_10m wind_gusts_10m'.split(' ')){
 fixture.hourly[field]=hours.map(()=>0);fixture.current[field]=0;
}
for(const field of 'temperature_2m_min temperature_2m_max precipitation_sum precipitation_probability_max weather_code'.split(' '))fixture.daily[field]=Array(7).fill(0);
assert.equal(readWeek(fixture).days.length,7);
assert.deepEqual(readWeek(fixture).h.t.slice(0,3),['22','23','00']);
fixture.hourly.precipitation_probability[25]=null;
assert.throws(()=>readWeek(fixture),/incompletas/);
fixture.current.time=hours[1];
assert.throws(()=>readWeek(fixture),/validade/);
console.log('OK: sete dias, virada de data, validade, modelos incompletos e chuva zero');
const summarize=new Function('nb','f1',extract('function explain(','function guide(')+';return explain')(Math.round,String);
const example={t:hours.slice(0,24).map(t=>t.slice(11,13)),pp:Array(24).fill(65),temp:Array(24).fill(27),hum:Array(24).fill(75),app:Array(24).fill(29),g:Array(24).fill(30),w:Array(24).fill(15),mm:Array(24).fill(0)};
example.pp[1]=99;example.pp[18]=70;example.pp[19]=5;example.pp[20]=9;example.temp[16]=31;example.g[17]=40;
assert.equal(summarize(example,'rain',15)[2],18);
assert.equal(summarize(example,'gap',15)[2],19);
assert.equal(summarize(example,'temp',15)[2],16);
assert.equal(summarize(example,'wind',15)[2],17);
assert.equal(summarize(example,'gap',23)[2],23);
example.pp[18]=null;
assert.equal(summarize(example,'rain'),null);
console.log('OK: Brisa, quatro perguntas, horas passadas, fim do dia e dados ausentes');
const mapChecks=new Function('Date','BWX','has','f1',extract('const MET=','const districts=')+';'+extract('const AGE_CFG','const has=')+';'+extract('const rowAge','const ageTxt')+';return {bwx,metVal,metCls,formatMetric,mapRainUsable,officialMapText,modelMapReady,setAt:t=>mapModelAt=t}')(
 class extends Date {static now(){return Date.parse('2026-12-18T20:15:00Z')}},
 '26,,29,17,90,32;0,0,0,0,0,0',
 n=>n!=null&&Number.isFinite(n),String
);
assert.equal(mapChecks.metVal('hum',mapChecks.bwx(0)),null);
assert.equal(mapChecks.metVal('surface',mapChecks.bwx(0)),17);
assert.equal(mapChecks.metVal('gust',mapChecks.bwx(0)),32);
assert.equal(mapChecks.formatMetric('hum',mapChecks.bwx(1).u),'0%');
assert.equal(mapChecks.formatMetric('hum',mapChecks.bwx(0).u),'Sem dados');
assert.equal(mapChecks.mapRainUsable(['Morro da Penha',0,4.2,78.6,Date.parse('2026-12-18T14:00:00-03:00')],true),false);
assert.equal(mapChecks.mapRainUsable(['Morro da Penha',0,4.2,78.6,Date.parse('2026-12-18T17:05:00-03:00')],true),true);
assert.equal(mapChecks.mapRainUsable(['Centro',0,0,0,null],false),false);
assert.equal(mapChecks.officialMapText(false,[]),'INMET indisponível');
assert.equal(mapChecks.officialMapText(true,[]),'INMET: nenhum aviso para hoje');
assert.equal(mapChecks.officialMapText(true,[{today:true}]),'INMET: 1 aviso para hoje');
assert.equal(mapChecks.modelMapReady(),false);
mapChecks.setAt(Date.parse('2026-12-18T19:30:00Z'));assert.equal(mapChecks.modelMapReady(),true);
mapChecks.setAt(Date.parse('2026-12-18T19:00:00Z'));assert.equal(mapChecks.modelMapReady(),false);
console.log('OK: cinco camadas, rajada ≠ vento médio, zero ≠ ausente, chuva histórica e INMET indisponível');
const scaleFor=new Function(extract('function colorScale','function atlasSetup')+';return colorScale')();
for(const [key,lo,hi] of [['temp',26.5,27.5],['hum',96,100],['surface',2,3.3],['gust',14.8,16.9]]){
 const bins=scaleFor(key,lo,hi);
 assert.equal(bins.length,5);
 assert.ok(bins.every((n,i)=>Number.isFinite(n)&&(!i||n>bins[i-1])));
 if(key==='hum')assert.ok(bins.at(-1)<=100);
 if(key==='temp')assert.ok(bins[4]-bins[0]>=4);
}
console.log('OK: escalas do mapa, vento médio, umidade e intervalos estreitos de temperatura');
const classify=new Function(extract('const AGE_CFG','const rowAge')+';return m=>ageCls(m,"pluv")')();
assert.deepEqual([20,20.01,60,60.01,360,360.01].map(classify),['atual','atrasada','atrasada','vencida','vencida','descartada']);
const lone24=await test([{...gauge(4,null),fl_pp24h:3,fl_pp96h:null}]);
assert.deepEqual(lone24.rows[0].slice(1,4),[null,3,null]);
const expired=await test([gauge(90,2),gauge(370,4)]);
assert.equal(expired.live,true);assert.equal(expired.rows.length,0);
assert.equal(expired.old.length,1);assert.equal(expired.stale,1);
const oldOnly=await test([gauge(370,1)]);
assert.deepEqual(oldOnly.rows,[]);assert.deepEqual(oldOnly.old,[]);
const dedupe=new Function('G','STC','mapRainUsable',extract('function stationPts','const IDW=')+';return stationPts()');
assert.equal(dedupe({rows:[['a',1,0,0,1],['b',0,0,0,2]],live:true},{a:[-23,-43],b:[-23,-43]},()=>true)[0].v,0);
assert.equal(dedupe({rows:[['a',1,0,0,1],['b',1,0,0,2]],live:true},{a:[-23,-43],b:[-23,-43]},()=>true).length,1);
console.log('OK: limites de idade, 24 h isolado, descarte total e deduplicação');
const advice=new Function(extract('function outingAdvice','function renderOuting')+';return outingAdvice')();
const clearBin={mm:0,pp:0,code:0,end:'01:00'},wetBin={...clearBin,pp:70,end:'00:00'};
const dryCase={verified:true,mm:0,confident:true,bins:[clearBin,clearBin]};
for(const [patch,want] of [
 [{warning:true},'Consulte os alertas antes de sair'],
 [{mm:null},'Dados insuficientes para orientar'],
 [{bins:[{...clearBin,code:95},clearBin]},'Há previsão de trovoadas. Consulte os alertas'],
 [{verified:false},'Confira os avisos oficiais antes de sair'],
 [{bins:[wetBin,clearBin]},'Melhor esperar até 00:00 e conferir de novo'],
 [{mm:1},'Leve guarda-chuva'],
 [{},'Modelo sem chuva nas próximas 2 h. Confira os alertas antes de sair.'],
 [{confident:false},'Poucos dados locais. Confira antes de sair']
]){
 assert.equal(advice({...dryCase,...patch}),want);
 console.log('OK cartão · '+want);
}
const tick=()=>app.fetch(new Request(origin+'/api/manutencao',{method:'POST',headers:{'X-MV-Rotina':'diaria'}}),env);
assert.equal((await app.fetch(new Request(origin+'/api/manutencao'),env)).status,405);
assert.equal((await tick()).status,200);
assert.equal((await tick()).status,200);
assert.equal(db.prepare('SELECT count(*) n FROM manutencao').get().n,1);
console.log('OK · rotina diária idempotente e sem GET');
const bodyless=await app.fetch(new Request(origin+'/api/manutencao',{method:'POST',body:'',headers:{'Content-Length':'0','X-MV-Rotina':'diaria'}}),env);
assert.equal(bodyless.status,200);
assert.equal((await bodyless.json()).dia,db.prepare('SELECT CURRENT_DATE AS dia').get().dia);
console.log('OK · POST de manutenção com corpo vazio e data do D1 simulado');
const ix=Function(js.match(/const MIDX=\{[^}]+\}/)[0]+';return MIDX')();
assert.deepEqual(Object.keys(ix),['h1','h6','h24','h96']);
assert.deepEqual([...html.matchAll(/name="mv" value="(h\d+)"/g)].map(m=>m[1]),Object.keys(ix));
const six=Function(extract('function sixHours','function time6')+';return sixHours')();
const end6=Date.parse('2026-12-21T01:00:00Z'),H6=3600000;
const hist6=Array.from({length:5},(_,i)=>[end6-H6*(i+1),i]);
const row6=['A',3,18,60,end6];
assert.deepEqual(six(row6,hist6,end6),[13,end6]);
assert.deepEqual(six(row6,[...hist6,hist6[0]],end6),[13,end6]);
assert.deepEqual(six(row6,hist6.slice(1),end6),[null,null]);
assert.deepEqual(six(row6,hist6,end6+H6+1),[null,null]);
assert.deepEqual(six(['A',0,0,0,end6],hist6.map(([t])=>[t,0]),end6),[0,end6]);
assert.deepEqual(six(row6,hist6.map(([t,v])=>[t+60000,v]),end6),[null,null]);
assert.deepEqual(six(row6,[...hist6.slice(1),[end6-H6,null]],end6),[null,null]);
assert.deepEqual(six(['A',null,0,0,end6],hist6,end6),[null,null]);
assert.deepEqual(six(row6,[...hist6.slice(1),[end6-H6,-1]],end6),[null,null]);
console.log('OK Niterói · soma exata de 6 h, virada do dia, repetição, lacunas, atraso e zero');
