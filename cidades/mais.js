'use strict';
const nit=!!document.getElementById('areaPick'),cityKey=nit?'nit':slug;
const cities={nit:'Niterói',rio:'Rio de Janeiro',sg:'São Gonçalo'};
const ids=Object.keys(places).sort((a,b)=>places[a][0].localeCompare(places[b][0],'pt-BR'));
const current=()=>nit?home.area<0?null:'nit-'+districts[home.area][0]:area.id;
const root=document.getElementById('mvPlus'),by=id=>root.querySelector('#'+id);
const api='/api/mais/',hour=3600000;
const fmt=t=>new Date(t).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:'America/Sao_Paulo'});
const iso=t=>new Date(t-3*hour).toISOString().slice(0,16);
const title=id=>places[id][0]+' · '+cities[places[id][1]];
const href=id=>places[id][1]==='nit'?'/?bairro='+id.slice(4)+'#mapa':'/regional?cidade='+places[id][1]+'&bairro='+id+'#mapa';
const valid=id=>Object.hasOwn(places,id);
function add(el,tag,str){const e=document.createElement(tag);if(str!==undefined)e.textContent=str;el.append(e);return e}
function button(el,t,fn){const b=add(el,'button',t);b.type='button';b.onclick=fn;return b}
function post(path,data,headers={}){return fetch(api+path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(data),keepalive:true})}
const logged=new Set();
function metric(kind){if(!logged.has(kind)){logged.add(kind);post('evento',{city:cityKey,kind}).catch(()=>{})}}
metric('abertura');
window.mvFailure=metric;
async function json(path){
 const r=await fetch(api+path,{signal:AbortSignal.timeout(17000)});
 if(!r.ok)throw Error();
 return r.json();
}
async function fallbackPoint(key){
 const [, ,lat,lon]=places[key];
 const common={latitude:lat.toFixed(4),longitude:lon.toFixed(4),timezone:'America/Sao_Paulo',forecast_days:'2',wind_speed_unit:'kmh'};
 const get=async url=>{
  const r=await fetch(url,{referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10000)});
  if(!r.ok)throw Error();
  const v=await r.json();
  if(v.utc_offset_seconds!==-10800||!(Math.hypot(v.latitude-lat,v.longitude-lon)<.45)||!Array.isArray(v.hourly?.time))throw Error();
  return v.hourly;
 };
 try{
  return await get('https://api.open-meteo.com/v1/forecast?'+new URLSearchParams({...common,hourly:'temperature_2m,precipitation_probability,precipitation,wind_gusts_10m,wind_speed_850hPa,wind_direction_850hPa'}).toString().replaceAll('%2C',','));
 }catch{
  if(places[key][1]!=='nit')return get('/api/regional/previsao/'+key);
  if(nit)return get(weeklyUrl(districts.findIndex(d=>'nit-'+d[0]===key)));
  return get('https://api.open-meteo.com/v1/forecast?'+new URLSearchParams({...common,hourly:'temperature_2m,precipitation_probability,precipitation,wind_gusts_10m'}));
 }
}
const cache=new Map();
async function forecastFor(keys){
 const path='tempo/'+keys.join(',');
 const item=cache.get(path);
 if(item&&Date.now()-item.at<600000&&iso(item.at).slice(0,13)===iso(Date.now()).slice(0,13))return item.data;
 let data;
 try{data=await json(path)}catch{
  data=await Promise.all(keys.map(k=>fallbackPoint(k).catch(()=>null)));
  if(data.every(v=>!v))throw Error();
  if(data.some(v=>!v)){metric('rota');return data.map(v=>v||{time:[]})}
 }
 if(!Array.isArray(data)||data.length!==keys.length)throw Error();
 cache.set(path,{data,at:Date.now()});return data
}
function options(s,blank){
 if(blank)s.add(new Option(blank,''));
 for(const [code,name] of Object.entries(cities)){
 const group=add(s,'optgroup');group.label=name;
 for(const key of ids.filter(id=>places[id][1]===code))group.append(new Option(places[key][0],key));
 }
}
root.innerHTML=`<div class="plusMenu" role="group" aria-label="Recursos do Malha Viva"></div>
<div class="plusPane" hidden>
<button class="xClose" aria-label="Fechar painel">Fechar</button>
<div id="mvTrip"><h2>Minha rota</h2>
<p>Compare o tempo nos bairros no horário em que pretende passar. Você escolhe a parada e a duração do percurso.</p>
<div class="plusFields"><label>Origem<select id="mvFrom"></select></label><label>Parada no meio<select id="mvVia"></select></label><label>Destino<select id="mvTo"></select></label>
<label>Saída<select id="mvStart"></select></label><label>Duração<select id="mvDuration"></select></label></div>
<button id="mvGo">Consultar percurso</button><button id="mvSwap">Inverter sentido</button>
<div id="mvResult" role="status"></div><h3>Pergunte à Brisa</h3>
<form id="mvQuestion"><label>Use os bairros da rota<input maxlength="120" id="mvText" placeholder="Vai chover no destino às 18h?" required></label><button>Perguntar</button></form>
<div id="mvAnswer" role="status"></div>
<small>Previsão por ponto do Open-Meteo. Não cobre cada rua nem identifica caminhos seguros. Consulte os avisos oficiais de cada cidade.</small></div>
<div id="mvFav"><h2>Meus favoritos</h2><div class="plusFields"><label>Identificação<select id="mvTag"><option>Casa</option><option>Trabalho</option><option>Outro</option></select></label><label>Bairro<select id="mvSavePlace"></select></label></div>
<button id="mvSave">Salvar favorito</button><div id="mvSaved" role="status"></div><small>Até 10 bairros neste navegador. Casa e Trabalho aceitam um bairro cada.</small></div>
<div id="mvArrival"><h2>Chuva chegando?</h2><p id="mvEta" role="status"></p><button id="mvRefresh">Recalcular</button><small>Experimental. Projeção a partir de pluviômetros e vento estimado. Uma pancada pode mudar de direção ou se formar sobre o bairro. Confira os avisos oficiais.</small></div>
<div id="mvCommunity"><h2>Mapa colaborativo</h2><p>Relatos revisados da comunidade em <b id="mvCity"></b>. Os registros expiram 3 horas após o envio.</p><div id="mvGraphic"></div><div id="mvReports"></div>
<button id="mvReload">Atualizar relatos</button><div id="mvReportForm"></div><small>A ausência de relatos não indica passagem livre. Não se exponha para registrar uma ocorrência. Use os canais oficiais em emergências.</small></div>
<div id="mvScore"><h2>Precisão dos modelos · Niterói</h2><p>Últimos 30 dias completos, no horário de Brasília. Comparação experimental com os pluviômetros da Defesa Civil. Rio e São Gonçalo ainda não têm arquivo equivalente.</p>
<div id="mvStats" role="status"></div><button id="mvRecheck">Atualizar comparação</button>
<details><summary>Como calculamos</summary><p>Consideramos chuva a partir de 0,1 mm em uma hora. Para cada ponto do modelo, usamos a estação mais próxima em até 2 km e uma leitura na hora cheia. A última previsão arquivada de 1 a 2 horas antes do fim dessa hora é comparada com o volume medido. Só entram pares completos para os três modelos. Uma estação conta uma vez por hora.</p><p>A detecção de chuva considera apenas as horas em que choveu. Falso alarme é uma previsão de chuva sem registro na estação. O erro médio absoluto compara os volumes em milímetros. Dados ausentes não são zeros.</p></details></div></div>`;
const panels=[['mvArrival','Chuva chegando'],['mvTrip','Minha rota'],['mvFav','Favoritos'],['mvCommunity','Relatos'],['mvScore','Precisão']];
let opened='',lastPlace,epoch=0;
const pane=root.querySelector('.plusPane');
function openView(id){
 opened=id;pane.hidden=!id;
 for(const [key] of panels){by(key).hidden=id!==key;by('btn'+key).setAttribute('aria-expanded',String(key===id))}
 if(id==='mvFav')showFavorites();
 if(id==='mvArrival')arrival();
 if(id==='mvCommunity')community();
 if(id==='mvScore')score();
}
for(const [key,label] of panels){const b=button(root.querySelector('.plusMenu'),label,()=>openView(opened===key?'':key));b.id='btn'+key;b.setAttribute('aria-controls',key);b.setAttribute('aria-expanded','false')}
root.querySelector('.xClose').onclick=()=>{const prev=opened;openView('');by('btn'+prev)?.focus()};
for(const id of ['mvFrom','mvVia','mvTo','mvSavePlace'])options(by(id),id==='mvVia'?'Sem parada':'Escolha o bairro');
for(const m of [0,30,60,90,120,180,240,360,480,720])by('mvStart').add(new Option(m?'Daqui a '+m+' min':'Agora',m));
for(const m of [15,30,45,60,90,120,180])by('mvDuration').add(new Option(m+' min',m));
by('mvDuration').value='30';
const value=(v,unit)=>Number.isFinite(v)?Number(v.toFixed(1)).toLocaleString('pt-BR')+unit:'indisponível';
function point(h,t){
 const start=Math.floor(t/hour)*hour,i=h.time.indexOf(iso(start)),j=h.time.indexOf(iso(start+hour));
 const p=h.precipitation_probability?.[j],mm=h.precipitation?.[j],gust=h.wind_gusts_10m?.[j],temp=h.temperature_2m?.[i];
 return {time:fmt(start)+'–'+fmt(start+hour),p:p>=0&&p<=100&&Number.isFinite(p)?p:null,mm:mm>=0?mm:null,gust:gust>=0?gust:null,temp}
}
function describe(v){return 'Chuva '+value(v.p,'%')+' · volume '+value(v.mm,' mm')+' · temperatura '+value(v.temp,' °C')+' · rajada '+value(v.gust,' km/h')}
let tripId=0;
function resetTrip(){tripId++;by('mvResult').replaceChildren();by('mvAnswer').replaceChildren()}
by('mvTrip').onchange=e=>{if(e.target.tagName==='SELECT')resetTrip()};
by('mvSwap').onclick=()=>{const a=by('mvFrom'),b=by('mvTo');[a.value,b.value]=[b.value,a.value];resetTrip()};
async function route(question=''){
 const out=by(question?'mvAnswer':'mvResult'),token=++tripId;
 const from=by('mvFrom').value,to=by('mvTo').value,via=by('mvVia').value;
 const q=question.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 const single=q&&!/rota|percurso|trajeto|caminho/.test(q);
 let start=Date.now()+Number(by('mvStart').value)*60000;
 const relative=q.match(/daqui a (\d{1,2})\s*(?:h|hora)/);
 const period=!relative&&q.match(/(?:as |a |para |^)(\d{1,2})(?:h|:)?(\d{2})?\b|\b(\d{1,2})(?:h|:)(\d{2})?\b/);
 if(relative){if(+relative[1]>24){out.textContent='Consulte até 24 horas à frente.';return}start=Date.now()+Number(relative[1])*hour}
 else if(period){
 const hh=Number(period[1]||period[3]),mm=Number(period[2]||period[4]||0);
 if(hh>23||mm>59){out.textContent='Informe um horário válido, como 18h30.';return}
 start=Date.parse(iso(Date.now()).slice(0,10)+'T'+String(hh).padStart(2,'0')+':'+String(mm).padStart(2,'0')+':00-03:00');
 if(q.includes('amanha')||start+60000<Date.now()&&!q.includes('hoje'))start+=24*hour;
 if(start+60000<Date.now()){out.textContent='Esse horário de hoje já passou.';return}
 }else if(q.includes('amanha'))start+=24*hour;
 const favorite=favorites.find(f=>f.tag!=='Outro'&&q.includes(f.tag.toLowerCase()));
 const named=ids.filter(id=>q.includes(places[id][0].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''))).sort((a,b)=>places[b][0].length-places[a][0].length);
 const matches=named.filter(k=>places[k][0]===places[named[0]][0]);
 const chosen=matches.find(k=>[from,to,via].includes(k))||matches.find(k=>places[k][1]===cityKey)||named[0];
 const keys=single?[favorite?.id||chosen||(/destino|chegada/.test(q)?to:/parada/.test(q)?via:from)]:via?[from,via,to]:[from,to];
 if(keys.some(k=>!valid(k))){out.textContent='Escolha os bairros mencionados acima.';return}
 if(start+(!single?Number(by('mvDuration').value)*60000:0)>=Date.parse(iso(Date.now()).slice(0,10)+'T00:00:00-03:00')+47*hour){out.textContent='O horário ultrapassa a previsão disponível. Escolha uma saída mais cedo.';return}
 if(!single&&from===to){out.textContent='Escolha um destino diferente da origem.';return}
 if(q&&!/chuva|chover|vento|rajada|calor|temperatura|tempo|rota|trajeto|percurso|caminho|sair|frio|garoa/.test(q)){out.textContent='Posso consultar chuva, temperatura, rajada ou o percurso. Exemplo: “Como estará a rota às 18h?”';return}
 out.textContent='Consultando a previsão…';
 try{
 const list=await forecastFor(keys);
 if(token!==tripId)return;
 out.replaceChildren();
 add(out,'p','Brisa · '+(single?'consulta por bairro':'previsão ao longo do percurso')+' · Brasília');
 keys.forEach((key,i)=>{
 const t=start+(single?0:Number(by('mvDuration').value)*60000*i/(keys.length-1));
 const v=point(list[i],t),card=add(out,'article');
 const a=add(card,'a',title(key));a.href=href(key);
 add(card,'strong',(iso(t).slice(0,10)!==iso(Date.now()).slice(0,10)?iso(t).slice(5,10).split('-').reverse().join('/')+' · ':'')+fmt(t));
 add(card,'p','Faixa '+v.time+' · '+describe(v));
 if(question) add(card,'small',/vento|rajada/.test(q)?'Rajada prevista de '+value(v.gust,' km/h')+'.':/temperatura|frio|calor/.test(q)?'Temperatura prevista de '+value(v.temp,' °C')+'.':!Number.isFinite(v.p)?'Falta a chance de chuva nesta faixa.':v.p>=50||v.mm>0?'O modelo indica possibilidade de chuva. Leve guarda-chuva.':'A previsão não descarta pancadas.');
 });
 add(out,'small','Consulta às '+fmt(Date.now())+'. Confira os avisos e as condições de cada local antes de sair.');
 }catch{if(token===tripId)out.textContent='Não foi possível obter a previsão. Tente de novo.';metric('rota')}
}
by('mvGo').onclick=()=>route();
by('mvQuestion').onsubmit=e=>{e.preventDefault();route(by('mvText').value.trim())};
let favorites=[];
try{favorites=JSON.parse(localStorage.getItem('mvPlaces')||'[]').filter(x=>valid(x.id)&&['Casa','Trabalho','Outro'].includes(x.tag)).slice(0,10)}catch{}
let favRound=0;
function saveFav(list){try{localStorage.setItem('mvPlaces',JSON.stringify(list));favorites=list;showFavorites()}catch{by('mvSaved').textContent='O navegador bloqueou o armazenamento local.'}}
by('mvSave').onclick=()=>{
 const id=by('mvSavePlace').value,tag=by('mvTag').value;
 if(!valid(id)){by('mvSaved').textContent='Escolha um bairro.';return}
 const next=favorites.filter(f=>f.id!==id&&(tag==='Outro'||tag!==f.tag));
 if(next.length>=10){add(by('mvSaved'),'p','Limite de 10 favoritos. Remova um para continuar.');return}
 saveFav([...next,{id,tag}]);
};
async function showFavorites(){
 const el=by('mvSaved'),turn=++favRound;el.replaceChildren();
 if(!favorites.length){add(el,'p','Escolha um bairro para acompanhar a previsão.');return}
 add(el,'small','Previsão por hora · Open-Meteo · consulta às '+fmt(Date.now()));
 const entries=favorites.map(f=>{
 const card=add(el,'article'),a=add(card,'a',f.tag+' · '+title(f.id));a.href=href(f.id);
 const detail=add(card,'p','Consultando…');
 for(const [field,text] of [['mvFrom','Usar como origem'],['mvTo','Usar como destino']])button(card,text,()=>{by(field).value=f.id;resetTrip();openView('mvTrip')});
 button(card,'Remover',()=>saveFav(favorites.filter(x=>x.id!==f.id)));
 return detail;
 });
 for(let i=0;i<favorites.length;i+=3){
 if(turn!==favRound)return;
 const batch=favorites.slice(i,i+3);
 try{const list=await forecastFor(batch.map(f=>f.id));list.forEach((h,j)=>entries[i+j].textContent=describe(point(h,Date.now())))}
 catch{batch.forEach((_,j)=>entries[i+j].textContent='Previsão indisponível.');metric('previsao')}
 }
}
function drift(target,points,speed,direction,now){
 const [, ,lat,lon]=target;
 const validPoints=points.filter(x=>Number.isFinite(x.mm1h)&&x.mm1h>=0&&now-x.lidaMs<=1200000&&now>=x.lidaMs);
 const dist=x=>Math.hypot((x.lat-lat)*111.32,(x.lon-lon)*102.55);
 const close=validPoints.filter(x=>dist(x)<=2);
 if(!close.length)return 'Sem leitura dos últimos 20 minutos em até 2 km. Não dá para estimar a chegada.';
 if(close.some(x=>x.mm1h>0))return 'Há chuva registrada na última hora perto do bairro. Isso não confirma chuva neste momento.';
 if(!Number.isFinite(speed)||speed<3||!Number.isFinite(direction))return 'Vento insuficiente ou indisponível para projetar o deslocamento.';
 const rad=direction*Math.PI/180;
 const estimates=[];
 for(const x of validPoints){
  if(x.mm1h<.5)continue;
  const east=(x.lon-lon)*102.55,north=(x.lat-lat)*111.32;
  const along=east*Math.sin(rad)+north*Math.cos(rad),cross=Math.abs(east*Math.cos(rad)-north*Math.sin(rad));
  const minutes=along*60/speed-(now-x.lidaMs)/60000;
  if(cross<=2&&minutes>=5&&minutes<=120)estimates.push(minutes);
 }
 if(estimates.length<2)return 'Faltam duas estações com chuva na direção de onde vem o vento. Não dá para estimar quando a chuva chega.';
 estimates.sort((a,b)=>a-b);
 const i=estimates.findIndex((v,j)=>j&&v-estimates[j-1]<=30);
 if(i<1)return 'Os tempos projetados pelas estações divergem. Sem estimativa confiável.';
 return 'Possível chegada entre '+fmt(now+Math.max(0,estimates[i-1]-10)*60000)+' e '+fmt(now+(estimates[i]+10)*60000)+'. Projeção com duas estações e vento a 850 hPa. Não é radar.';
}
let round=0;
async function arrival(){
 const token=++round,id=current(),out=by('mvEta');
 if(!id){out.textContent='Escolha um bairro no topo para consultar a chegada.';return}
 const prefix=title(id)+' · ';
 if(nit){
  if(NC.demo||NC.play){out.textContent='Saia da simulação para ver a estimativa real.';return}
  try{const e=computeEta()[home.area];out.textContent=prefix+(policy().caution?'Confira os avisos oficiais. ':'')+etaText(e)}catch{out.textContent=prefix+'Sem dados suficientes.'}
  return;
 }
 out.textContent='Calculando…';
 try{
 const [h]=await forecastFor([id]);
 if(token!==round||id!==current())return;
 const P=policy(),i=h.time.findIndex(t=>t.slice(0,13)===iso(Date.now()).slice(0,13));
 out.textContent=prefix+(P.warning?'Confira os avisos oficiais. ':'')+drift(places[id],P.usable,h.wind_speed_850hPa?.[i],h.wind_direction_850hPa?.[i],Date.now());
 }catch{if(token===round)out.textContent=prefix+'Dados insuficientes para projetar.';metric('previsao')}
}
by('mvRefresh').onclick=arrival;
const types=['Alagamento','Trânsito interrompido','Árvore caída'];
function drawReports(rows){
 const host=by('mvGraphic');host.replaceChildren();
 const g=nit?mapGeo():city,w=nit?g.W:1000,h=nit?g.H:g.h;
 const paths=nit?g.bairros.map((b,i)=>['nit-'+districts[i][0],b.d,g.px(b.cx,b.cy)]):g.areas.map(b=>[b.id,b.d,b.xy]);
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
 svg.setAttribute('viewBox',[-18,-18,w+36,h+36].join(' '));svg.setAttribute('aria-label','Relatos por bairro. Lista abaixo do mapa.');svg.setAttribute('role','img');
 const markers=[];
 for(const [key,d,xy] of paths){
  const count=rows.filter(x=>x.area===key).length;
  const p=document.createElementNS(ns,'path');p.setAttribute('d',d);p.setAttribute('fill',count?'#f9ad5b':key===current()?'#58b6aa':'#c0dadb');p.setAttribute('stroke','#fff');p.setAttribute('fill-rule','evenodd');
  const t=document.createElementNS(ns,'title');t.textContent=title(key)+' · '+count;p.append(t);svg.append(p);
  if(count){
   const circle=document.createElementNS(ns,'circle');circle.setAttribute('cx',xy[0]);circle.setAttribute('cy',xy[1]);circle.setAttribute('r',w/65);circle.setAttribute('fill','#a73814');circle.setAttribute('stroke','#fff');markers.push(circle);
  }
  p.onclick=()=>{by('mvReports').querySelector('[data-loc="'+key+'"]')?.scrollIntoView({block:'center'})};
 }
 svg.append(...markers);host.append(svg);add(host,'small','Laranja · bairro com relato. Verde · bairro selecionado. Posição aproximada, sem localização de rua.');
}
async function community(){
 const turn=++epoch,el=by('mvReports');
 by('mvCity').textContent=cities[cityKey];el.textContent='Consultando…';by('mvGraphic').replaceChildren();
 try{
 const rows=(await json('relatos')).filter(x=>places[x.area]?.[1]===cityKey&&types[x.kind]&&Date.now()/1000-x.at<10800);
 if(turn!==epoch)return;
 drawReports(rows);el.replaceChildren();
 if(!rows.length)add(el,'p','Nenhum relato publicado nas últimas 3 h.');
 for(const r of rows){
 const e=add(el,'article');e.dataset.loc=r.area;
 add(e,'b',types[r.kind]+' · '+fmt(r.at*1000));add(e,'a',title(r.area)).href=href(r.area);
 }
 }catch{if(turn===epoch)el.textContent='Relatos indisponíveis. Consulte os avisos oficiais.'}
}
by('mvReload').onclick=community;
const form=by('mvReportForm');
if(privateInvite){
 const label=add(form,'label','Ocorrência no bairro selecionado'),s=add(label,'select');types.forEach((t,i)=>s.add(new Option(t,i)));
 const note=add(form,'p');
 const send=button(form,'Enviar para moderação',async()=>{
 const area=current();if(!area){note.textContent='Escolha um bairro.';return}
 if(!confirm('Enviar para revisão e publicação por até 3 horas? '+types[s.value]+' · '+title(area)))return;
 send.disabled=true;
 try{
 const r=await post('relatos',{area,kind:+s.value},{'X-MV-Convite':privateInvite,'X-MV-Sessao':mvGrupo.session});
 note.textContent=r.status===201?'Relato enviado para revisão.':r.status===429?'Limite atingido.':'Envio não confirmado. Confira o convite.';
 }catch{note.textContent='Falha de conexão.'}finally{send.disabled=false}
 });
 add(form,'small','Enviamos apenas bairro e categoria. O horário e um identificador diário do convite ficam registrados para controle de envios por até 24 h e até a limpeza seguinte.');
}else add(form,'p','Nesta fase, o envio de relatos é por convite.');
let scoreDate='';
async function score(){
 const end=iso(Date.now()).slice(0,10);
 if(scoreDate===end)return;
 scoreDate=end;
 const out=by('mvStats'),b=by('mvRecheck');b.disabled=true;
 const days=Array.from({length:30},(_,i)=>iso(Date.now()-(30-i)*24*hour).slice(0,10));
 let done=0,partial=0;
 const results=[];
 async function load(day){
  try{const d=await json('dia/'+day);if(d.partial)partial++;if(d.slots)results.push(d)}catch{partial++}
  out.textContent='Verificando o histórico · '+(++done)+' de 30 dias';
 }
 const queue=days.slice();
 await Promise.all([1,2,3].map(async()=>{while(queue.length)await load(queue.shift())}));
 b.disabled=false;out.replaceChildren();
 const br=d=>d.split('-').reverse().join('/');
 add(out,'p',br(days[0])+' a '+br(days[29])+' · '+results.length+' de 30 dias com pares válidos · '+results.reduce((a,d)=>a+d.slots,0)+' de 720 horas com alguma comparação.');
 if(partial){metric('historico');add(out,'p',partial+' dias com falha de consulta. Os resultados podem estar incompletos.')}
 if(!results.length){add(out,'p','Sem amostra comparável. Nenhuma taxa foi calculada.');return}
 const pct=(a,b)=>b?(100*a/b).toLocaleString('pt-BR',{maximumFractionDigits:1})+'%':'sem amostra';
 const list=add(out,'div');list.className='plusFields';
 ['ECMWF IFS','GFS','ICON'].forEach((label,i)=>{
 const sum=k=>results.reduce((a,d)=>a+d.result[i][k],0),card=add(list,'article');
 add(card,'b',label);add(card,'h3',sum('total')+' pares estação/hora');
 if(!sum('total')){add(card,'p','Sem pares comparáveis.');return}
 add(card,'p','Detectou '+sum('hits')+' de '+sum('rain')+' casos de chuva · '+pct(sum('hits'),sum('rain')));
 add(card,'p','“Nunca chove” detectaria 0 de '+sum('rain')+' chuvas e daria 0 falsos alarmes. Erros totais · modelo '+(sum('total')-sum('correct'))+' × referência '+sum('rain')+'.');
 add(card,'p',sum('falseAlarm')+' falsos alarmes · erro médio absoluto de '+(sum('err')/sum('total')).toFixed(2).replace('.',',')+' mm');
 });
 add(out,'small','A comparação usa os mesmos pares. Cada chuva perdida e cada falso alarme contam como um erro.');
}
by('mvRecheck').onclick=()=>{scoreDate='';score()};
function sync(){
 const id=current();
 if(id!==lastPlace){lastPlace=id;by('mvFrom').value=id||'';by('mvSavePlace').value=id||'';resetTrip();if(opened==='mvCommunity')community()}
 if(opened==='mvArrival')arrival()
}
window.mvSync=sync;
sync();
if(!by('mvFrom').value)by('mvFrom').value=favorites.find(x=>x.tag==='Casa')?.id||'';
by('mvTo').value=favorites.find(x=>x.tag==='Trabalho')?.id||'';
document.getElementById('mvCheck')?.addEventListener('click',()=>{openView('mvScore');root.scrollIntoView({block:'start'})});
root.addEventListener('keydown',e=>{if(e.key==='Escape'&&opened)root.querySelector('.xClose').click()});
setInterval(()=>{if(document.hidden)return;if(opened==='mvArrival')arrival();if(opened==='mvCommunity')community();if(opened==='mvFav')showFavorites()},60000);

// Entrada compacta. Mantém os controles originais e usa as mesmas medições.
const topBox=document.createElement('div');
topBox.id='mvTop';
topBox.innerHTML=`<button id="mvBanner" aria-label="Abrir avisos oficiais"></button>
<section id="mvQuick">
<div class="mvBrand">Malha Viva <span></span></div>
<label>Bairro<select id="mvDistrict"></select></label>
<div id="mvOffline"></div>
<div class="mvLine" id="mvRain"><b id="mvRainText"></b><small><span id="mvRainData"></span> <a id="mvRainSource" href="https://cor.rio/forte-ou-muito-forte-fraca-moderada-voce-sabe-como-a-meteorologia-classifica-a-intensidade-da-chuva/" target="_blank" rel="noopener noreferrer" title="Em 1 h, fraca abaixo de 5 mm, moderada de 5 a menos de 25 mm e forte a partir de 25 mm. Acima de 50 mm, o COR.Rio classifica como muito forte." hidden>Faixas do COR.Rio</a></small></div>
<div class="mvLine"><b>Próximas 2 h · previsão</b><span id="mvNext"></span></div>
<div class="mvLine" id="mvAction"><b>O que fazer</b><span></span></div>
</section>
<nav id="mvNav" aria-label="Principal"></nav>
<div id="mvMore" hidden></div>
<div id="mvSms" hidden><a href="sms:40199">Receber alertas oficiais por SMS</a><p>Envie o CEP de interesse para 40199. <a href="https://www.gov.br/pt-br/servicos/solicitar-cadastro-para-recebimento-de-avisos-e-alertas-de-desastres">Instruções no gov.br</a></p></div>`;
document.body.prepend(topBox);
topBox.before(document.getElementById('mvBanner'));
topBox.insertAdjacentHTML('afterbegin',`<div id="mvHelp" hidden><a href="tel:199">Ligar 199</a><a href="tel:193">Ligar 193</a><a id="mvSupport">Pontos de apoio</a></div>`);
const el=id=>document.getElementById(id);
const support=el('mvSupport');
support.href=nit?'#mapa':rio?'https://www.arcgis.com/apps/mapviewer/index.html?url=https%3A%2F%2Fpgeo3.rio.rj.gov.br%2Farcgis%2Frest%2Fservices%2FDefesa_Civil%2FDefesa_Civil%2FFeatureServer%2F1':links.local;
if(nit)support.onclick=e=>{
 e.preventDefault();navigate('mapa');
 const layer=document.querySelector('[data-ly=apo]');
 layer.checked=true;layer.dispatchEvent(new Event('change'));
};
else {support.target='_blank';support.rel='noopener noreferrer'}
const more=el('mvMore'),nav=el('mvNav'),district=el('mvDistrict'),original=el(nit?'areaPick':'area');
district.innerHTML=original.innerHTML;
district.onchange=()=>{original.value=district.value;original.dispatchEvent(new Event('change'));refreshSummary()};
more.append(el('tabs'));
more.insertAdjacentHTML('beforeend','<a href="/privacidade.html">Privacidade dos eventos</a>');
topBox.append(root);
el('mvQuick').after(document.querySelector('.mvCities'));
function navigate(key){
 more.hidden=true;
 openView('');
 if(key==='mais')more.hidden=false;
 else if(key==='rota')openView('mvTrip');
 else if(nit)showPg(key);
 else location.hash=key;
 refreshSummary();
 window.scrollTo(0,0);
}
el('mvBanner').onclick=()=>navigate('alertas');
for(const [key,title] of Object.entries({inicio:'Início',mapa:'Mapa',rota:'Rota',alertas:'Alertas',mais:'Mais'})){
 const b=button(nav,title,()=>{if(key==='mais'&&!more.hidden){more.hidden=true;refreshSummary()}else navigate(key)});
 b.dataset.key=key;
}
more.onclick=e=>{if(e.target.closest('button')){more.hidden=true;openView('');refreshSummary()}};
function refreshSummary(){
 const view=document.body.dataset.view||'inicio',P=policy();
 const active=opened==='mvTrip'?'rota':!more.hidden||opened?'mais':view;
 nav.querySelectorAll('button').forEach(b=>b.setAttribute('aria-current',b.dataset.key===active?'page':'false'));
 el('mvQuick').hidden=active!=='inicio';
 document.body.classList.toggle('mvCompact',active==='inicio');
 el('mvSms').hidden=active!=='alertas';
 el('mvHelp').hidden=P.color!=='vermelho'&&active!=='alertas';
 root.querySelector('.plusMenu').hidden=more.hidden;
 const notices=nit?P.warns:P.notices;
 const levels=[...new Set(notices.map(a=>{
 const start=nit?a.t0:a.start;
 return (a.sev||a.desc)+(start>P.now?(mvHojeFuturo(start,P.now)?' a partir das '+fmt(start):' · previsto para '+new Date(start).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'})):'');
 }))];
 const stage=nit?(P.stageHigh?'Defesa Civil · '+G.stage:''):P.cor||P.savedStage?'COR · '+(P.cor?.title||P.savedStage):'';
 const previous=P.fromSaved?'Último aviso salvo às '+fmt(P.savedAt)+', sem confirmação':'';
 const banner=el('mvBanner');
 const desc=[previous,stage,levels.length?'INMET · '+levels.join(' / '):''].filter(Boolean).join(' · ');
 banner.textContent=desc|| (P.heavy.length?'Chuva atingiu o limite de alerta do Malha Viva':(nit?P.live:P.info&&!P.info.uncertain)?'Consultar avisos oficiais':'Avisos sem confirmação · consultar');
 banner.title=banner.textContent;banner.setAttribute('aria-label',banner.textContent+' · abrir alertas');
 banner.dataset.color=P.color;
 document.body.dataset.nivel=P.color;
 district.value=original.value;
 const rows=nit?P.measured:P.usable;
 const lastReading=Math.max(0,...rows.map(x=>nit?x[4]:x.lidaMs));
 const cacheKey='mvLast_'+cityKey;
 let lastData=lastReading;
 try{if(lastReading)localStorage.setItem(cacheKey,String(lastReading));else lastData=Number(localStorage.getItem(cacheKey))}catch{}
 el('mvOffline').textContent=(!navigator.onLine?'Sem rede · ':'')+(lastData?(lastReading?'Leitura mais recente da rede · ':'Última leitura salva · ')+new Date(lastData).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'Sem horário de leitura disponível');
 topBox.querySelector('.mvBrand span').textContent=cities[cityKey]+(nit?'':' · em teste · '+rows.length+'/'+city.stations.length+' com leitura de 1 h');
 const local=nit?localGauges(mapGeo().bairros[home.area]):P.nearby;
 // Só descreva a última hora com leituras de até 20 minutos. Entre as próximas,
 // use a mais perto com chuva, para um zero não encobrir outra medição positiva.
 const recent=local.filter(x=>P.now-(nit?x.at:x.lidaMs)<=1200000);
 const reading=recent.find(x=>(nit?x.v:x.mm1h)>0)||recent[0];
 const mm=reading&&(nit?reading.v:reading.mm1h);
 const intensity=mm>=25?'forte':mm>=5?'moderada':'fraca';
 const noArea=nit&&home.area<0;
 el('mvRainText').textContent=noArea?'Selecione seu bairro':!reading?'Não temos medição perto de você agora':
  mm===0?'Nenhuma chuva medida perto de você na última hora':'Choveu perto de você na última hora · Chuva '+intensity;
 const station=reading||local[0];
 el('mvRainData').textContent=noArea?'Veja a chuva medida na última hora.':!station?'Sem medição em até 2 km do centro do bairro.':
  (reading?'':'Leitura atrasada · ')+(nit?station.n:station.nome)+' · '+(nit?station.v:station.mm1h).toLocaleString('pt-BR',{maximumFractionDigits:10})+' mm em 1 h · '+fmt(nit?station.at:station.lidaMs)+(mm>50?' · Muito forte na escala do COR.Rio.':mm>0?' ·':'');
 el('mvRainSource').hidden=!(mm>0);
 let forecast;
 if(nit){
 forecast=home.area<0?'Selecione um bairro.':el('outForecast').textContent;
 }else{
 const h=P.wx?.hourly,pp=[];
 if(h)for(let t=Math.floor(P.now/hour)*hour+hour;t<=Math.ceil((P.now+2*hour)/hour)*hour;t+=hour)pp.push(h.precipitation_probability?.[h.time.indexOf(iso(t))]);
 forecast=pp.length&&pp.every(p=>Number.isFinite(p)&&p>=0&&p<=100)?'Maior chance por hora · '+Math.max(...pp)+'%':'Previsão local indisponível';
 }
 el('mvNext').textContent=forecast;
 const future=notices.some(a=>mvHojeFuturo(nit?a.t0:a.start,P.now));
 const wet=rows.some(x=>(nit?x[1]:x.mm1h)>0);
 // A cor considera a rede municipal. A afirmação de tempo seco exige cobertura local.
 const dry=!wet&&local.some(x=>(nit?x.v:x.mm1h)===0&&P.now-(nit?x.at:x.lidaMs)<=1200000);
 const red='Não atravesse alagamentos. Afaste-se de encostas. Ligue 199.';
 let advice='Confira os avisos e as condições locais antes de sair.';
 if(!navigator.onLine)advice='Sem conexão. '+(P.color==='vermelho'?red:'Consulte a Defesa Civil por outro canal.');
 else if(P.color==='vermelho')advice=red;
 else if(P.fromSaved)advice='Aviso sem confirmação. Consulte a Defesa Civil antes de sair.';
 else if(future)advice='Aviso previsto para hoje. Confira o horário e as orientações oficiais antes de sair.';
 else if(P.color==='amarelo')advice=dry?'Aviso em vigor, sem chuva medida agora. Confira antes de sair.':wet?'Aviso em vigor e chuva registrada. Siga as orientações oficiais.':'Aviso em vigor. Sem medição local recente. Confira antes de sair.';
 el('mvAction').lastElementChild.textContent=advice;
}
window.mvResumo=refreshSummary;
new MutationObserver(refreshSummary).observe(document.body,{attributes:true,attributeFilter:['data-view']});
if(nit)for(const id of ['outGauge','outForecast','outArea'])new MutationObserver(refreshSummary).observe(el(id),{childList:true,subtree:true});
for(const name of ['online','offline'])window.addEventListener(name,refreshSummary);
root.addEventListener('click',refreshSummary);
el('mvCheck')?.addEventListener('click',refreshSummary);
refreshSummary();
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
if(nit)el('outPick').onclick=()=>{navigate('inicio');district.focus()};
