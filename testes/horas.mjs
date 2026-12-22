// Previsão sintética, sem chamadas de rede. Executar da raiz do projeto.
import vm from 'node:vm';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
for(const slug of ['rio','sg']){
 let rail=null;
 const panel={set innerHTML(value){
   const key=value.match(/data-key="([^"]+)"/)?.[1];
   rail=key?{dataset:{key},scrollLeft:0}:null;
   this.html=value;
 }};
 const el={dataset:{},classList:{toggle(){}},querySelectorAll:()=>[],querySelector:()=>null,replaceChildren(){},setAttribute(){}};
 const document={...el,documentElement:el,body:el,getElementById:id=>id==='panel'?panel:el,querySelector:()=>rail};
 const ctx=vm.createContext({document,crypto:{randomUUID},location:{search:'?cidade='+slug,hash:'#inicio'},window:{},URLSearchParams,Option:class{},MVCobertura:{km:()=>10}});
 const run=code=>vm.runInContext(code,ctx);
 run(fs.readFileSync('cidades/nivel.js','utf8'));
 run(fs.readFileSync('cidades/malhas.js','utf8'));
 run(fs.readFileSync('cidades/regional.js','utf8').split("$('retry').onclick")[0]);
 run(`Date.now=()=>Date.parse('2026-12-20T17:00:00-03:00');
 weather={at:Date.now(),current:{},daily:{time:['2026-12-20','2026-12-21']},
 hourly:{time:Array.from({length:12},(_,i)=>iso(Date.now()+3600000*i)),weather_code:[0,2,61,95,null,3,45,0],is_day:[1,1,0,0,0,0,0,0],precipitation_probability:[0,30,80,95,null]}};
 render()`);
 assert.equal(panel.html.match(/weatherHour/g).length,12);
 for(const text of ['Chuva 0%','Chuva 80%','Chuva —','Trovoadas','Neblina','<circle','Condição indisponível'])assert.ok(panel.html.includes(text),text);
 rail.scrollLeft=250;
 run('render()');
 assert.equal(rail.scrollLeft,250);
 run("page='previsao';day=1;render()");
 assert.equal(rail.scrollLeft,0);
 assert.match(panel.html,/00:00.*Céu limpo/);
  assert.doesNotMatch(panel.html.split('weatherHour').at(-1),/<circle/);
 run("page='vento';render()");
 assert.match(panel.html,/Rajada/);
 run("weather=null;page='inicio';render()");
 assert.equal(rail,null);
 console.log('OK',slug,'· início, meia-noite, ausência de dados, vento e posição da faixa');
 run(`weather={at:Date.now(),current:{wind_speed_10m:12,wind_gusts_10m:40},hourly:{time:['2026-12-20T18:00','2026-12-20T19:00'],precipitation_probability:[0,80],precipitation:[0,2]}}`);
 assert.match(run("brisa({...policy(),wx:weather},'modelo')"),/80%.*18:00 e 19:00/);
 assert.match(run("brisa({...policy(),wx:weather},'vento')"),/12 km.h.*40 km.h/);
 assert.match(run("brisa({...policy(),wx:weather,warning:true,high:true},'sair')"),/avisos oficiais.*subestimar/);
 run('weather.hourly.time.pop()');
 assert.match(run("brisa({...policy(),wx:weather},'modelo')"),/incompleta/);
 run(`weather=null;page='mapa';
 state.cemaden={at:Date.now(),data:city.stations.map((x,i)=>({...x,lidaMs:Date.now()-(i===1?3700000:60000),mm1h:i===0?null:0,six:i===0?0:null,daily:i===0?11:null,four:i===0?24:i===1?80:null}))};
 station=city.stations[0].id;render()`);
 const click=dataset=>panel.onclick({target:{closest:()=>({dataset})}});
 assert.match(panel.html,/Sem dado válido em 1 h/);
 for(const [period,expected] of [['six','0 mm em 6 h'],['daily','11 mm em 24 h'],['four','24 mm em 96 h']]){
  await click({period});
  assert.ok(panel.html.includes(expected),expected);
  assert.equal(panel.html.match(/<circle data-id=/g).length,run('city.stations.length'));
 }
 assert.doesNotMatch(panel.html,/80 mm/);
 await click({scale:'in'});
 assert.match(panel.html,/viewBox="[^"]+ 518 /);
 await click({scale:'in'});
 assert.match(panel.html,/viewBox="[^"]+ 259 /);
 await click({scale:'all'});
 assert.match(panel.html,/viewBox="-18 -18 1036 /);
 panel.onchange({target:{id:'gauge',value:run('city.stations[1].id')}});
 assert.match(panel.html,/Sem dado válido em 96 h/);
 panel.onchange({target:{id:'gauge',value:''}});
 assert.match(panel.html,/Chuva local inconclusiva/);
 run('state={};render()');
 assert.match(panel.html,/0 de \d+ estações/);
 console.log('OK',slug,'· quatro períodos, zoom, estação, dados vencidos e ausentes');
}
