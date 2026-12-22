'use strict';
const $=id=>document.getElementById(id);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const mvGrupo=(()=>{
 let code='',session=crypto.randomUUID().replaceAll('-','');
 const match=/^#teste=([a-f0-9]{24})$/.exec(location.hash);
 if(match){code='grupo-'+match[1];history.replaceState(history.state,'',location.pathname+location.search)}
 try{
  code=code||sessionStorage.getItem('mvGrupo')||'';
  if(code){
   session=sessionStorage.getItem('mvSessao')||session;
   sessionStorage.setItem('mvGrupo',code);
   sessionStorage.setItem('mvSessao',session);
  }
 }catch{}
 return {code,session};
})();
const query=new URLSearchParams(location.search),slug=query.get('cidade');
if(!['rio','sg'].includes(slug)){location.replace('index.html');throw Error('Município ausente')}
const city=MUNICIPIOS[slug],rio=slug==='rio',baseKey='mv_regional_v1_'+city.code;
const get=k=>{try{return localStorage.getItem(k)}catch{return null}};
const save=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
const exp=query.get('exp')==='cobertura'||(!query.has('exp')&&get('mv_exp_cobertura')==='1');
if(query.has('exp'))save('mv_exp_cobertura',exp?'1':'0');
const tz='America/Sao_Paulo',stamp=t=>new Date(t).toLocaleString('pt-BR',{timeZone:tz,day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
const iso=t=>new Date(t-10800000).toISOString().slice(0,16);
const n=(v,min=0,max=Infinity)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max?v:null;
const fmt=(v,unit=' mm',dec=1)=>Number.isFinite(v)?v.toLocaleString('pt-BR',{maximumFractionDigits:dec})+unit:'—';
const km=(a,b)=>MVCobertura.km(a,b);
const sections={inicio:'Início',previsao:'Previsão',mapa:'Mapa',alertas:'Alertas',vento:'Vento',relatorio:'Relatório',dados:'Dados'};
const selectPage=()=>Object.hasOwn(sections,location.hash.slice(1))?location.hash.slice(1):'inicio';
let page=selectPage(),area=city.areas.find(a=>a.id===(query.get('bairro')||get(baseKey)))||city.areas.find(a=>a.n==='Centro');
let state={},weather=null,weatherId=0,loading=false,forecastLoading=false,day=0,station=null;
const links={
 local:rio?'https://cor.rio/':'https://www.pmsg.rj.gov.br/defesa-civil-2/rota-segura-e-ponto-de-apoio/',
 inmet:'https://alertas2.inmet.gov.br/',cem:'https://mapainterativo.cemaden.gov.br/',
 regional:'https://painelcemadenrj.defesacivil.rj.gov.br/monitoramento/v2/mapa/',
 praia:'https://www.inea.rj.gov.br/ar-agua-e-solo/balneabilidade-das-praias/'
};
const link=(href,text)=>'<a target="_blank" rel="noopener noreferrer" href="'+href+'">'+text+'</a>';
const officialLinks=()=>link(links.local,rio?'COR.Rio':'Defesa Civil de São Gonçalo')+' · '+link(links.inmet,'INMET');
const box=(title,body,wide=false)=>'<section class="box'+(wide?' wide':'')+'"><h2>'+title+'</h2>'+body+'</section>';
$('city').value=slug;
$('city').onchange=e=>{
 const v=e.target.value; e.target.value=slug;
 const url=new URL(v==='nit'?'index.html':'regional.html',location.href);
 if(v!=='nit')url.searchParams.set('cidade',v);
 if(exp)url.searchParams.set('exp','cobertura');
 url.hash=page;location.assign(url.href);
};
$('area').replaceChildren(...city.areas.map(a=>new Option(a.n,a.id)));
$('area').value=area.id;
$('area').onchange=e=>pick(e.target.value);
function fontSize(big){
 document.documentElement.classList.toggle('big',big);
 $('zoom').setAttribute('aria-pressed',String(big));
 save('mv_cidades_grande',big?'1':'0');
}
fontSize(get('mv_cidades_grande')==='1');
$('zoom').onclick=()=>fontSize(!document.documentElement.classList.contains('big'));
$('tabs').onclick=e=>{const b=e.target.closest('[data-tab]');if(b)location.hash=b.dataset.tab};
window.onhashchange=()=>{page=selectPage();render();scrollTo(0,0)};
function pick(id){
 const b=city.areas.find(x=>x.id===id);if(!b)return;
 area=b;station=null;day=0;$('area').value=id;save(baseKey,id);
 const u=new URL(location.href);u.searchParams.set('bairro',id);
 try{history.replaceState(null,'',u.href)}catch{}
 loadWeather();
}
function parseReading(s){
 const a=/^(\d{2})\/(\d{2})\/(\d{2}|\d{4}) (\d{2}):(\d{2})$/.exec(s);
 if(!a)return NaN;
 const str=(a[3].length===2?'20':'')+a[3]+'-'+a[2]+'-'+a[1]+'T'+a[4]+':'+a[5];
 const t=Date.parse(str+':00Z');
 return Number.isFinite(t)&&new Date(t).toISOString().startsWith(str)?t:NaN;
}
function gauges(raw){
 if(!Array.isArray(raw))throw Error();
 const byId=new Map();
 for(const x of raw){
  if(x?.uf!=='RJ'||String(x.codibge)!==city.code||+x.tipoestacao!==1)continue;
  const t=parseReading(x.datahoraUltimovalor);
  if(!Number.isFinite(t)||t>Date.now()+120000||byId.get(Number(x.idestacao))?.lidaMs>=t)continue;
  byId.set(Number(x.idestacao),{lidaMs:t,mm1h:n(typeof x.acc1hr==='string'&&/^\d+(?:\.\d+)?$/.test(x.acc1hr.trim())?Number(x.acc1hr):x.acc1hr),six:n(x.acc6hr),daily:n(x.acc24hr),four:n(x.acc96hr)});
 }
 return city.stations.map(s=>({...s,...byId.get(Number(s.id))}));
}
function alertTime(a,side){
 const full=a[side],date=a['data_'+side],clock=a['hora_'+side];
 let str=typeof full==='string'&&/^\d{4}-\d\d-\d\d[ T]\d\d:\d\d/.test(full)?full.replace(' ','T'):null;
 if(!str&&/^\d{4}-\d\d-\d\d/.test(date)&&/^\d\d:\d\d/.test(clock))str=date.slice(0,10)+'T'+clock;
 if(!str)return null;
 const t=Date.parse(str+(/Z$|[+-]\d\d:?\d\d$/.test(str)?'':'-03:00'));
 return Number.isFinite(t)?t:null;
}
function warnings(raw){
 if(!Array.isArray(raw?.hoje)||!Array.isArray(raw.futuro??[]))throw Error();
 let list=[],uncertain=false;
 for(const a of [...raw.hoje,...(raw.futuro||[])]){
  if(!a||String(a.encerrado).toLowerCase()==='true')continue;
  const codes=String(a.geocodes??'').match(/\b\d{7}\b/g)||[];
  if(!codes.length){uncertain=true;continue}
  if(!codes.includes(city.code))continue;
  list.push({desc:String(a.descricao||'Aviso meteorológico'),sev:String(a.severidade||''),start:alertTime(a,'inicio'),end:alertTime(a,'fim')});
 }
 return {list,uncertain};
}
function stage(raw){
 if(!/^Estágio [1-5]$/.test(raw?.estagio)||!Number.isFinite(Date.parse(raw.inicio))||Date.parse(raw.inicio)>Date.now()+120000)throw Error();
 return {title:raw.estagio,since:Date.parse(raw.inicio),level:+raw.estagio.slice(-1)};
}
function policy(now=Date.now()){
 const fresh=o=>o&&o.at<=now+120000&&now-o.at<15*60000;
 const cor=rio&&fresh(state.cor)?state.cor.data:null;
 const info=fresh(state.inmet)?state.inmet.data:null;
 const notices=(info?.list||[]).filter(a=>a.end==null||a.end>=now);
 const rows=(state.cemaden?.data||city.stations).map(x=>({...x,d:km(area,x),valid:fresh(state.cemaden)&&Number.isFinite(x.lidaMs)&&now-x.lidaMs<=3600000&&now>=x.lidaMs-120000}));
 const usable=rows.filter(x=>x.valid&&Number.isFinite(x.mm1h)).sort((a,b)=>a.d-b.d);
 const nearby=usable.filter(x=>x.d<=2);
 const coverage=exp?MVCobertura.avaliar(area,usable,now):null;
 let high=!!(cor?.level>=2||notices.length);
 const heavy=usable.filter(x=>x.mm1h>=10);
 const uncertain=!info||info.uncertain||!cor;
 let warning=high||heavy.length>0;
 const hour=iso(now).slice(0,13),wx=weather&&iso(weather.at).slice(0,13)===hour&&now-weather.at<3600000&&weather.at<=now+120000?weather:null;
 const backups=['cor','inmet','cemaden'].map(k=>state[k]).filter(x=>x?.saved&&mvRecente(x.at,now)&&
  (x.color||(!('color' in x)&&x.previous&&x.previous!=='Estágio 1')));
 const saved=backups.sort((a,b)=>Number(b.color==='vermelho')-Number(a.color==='vermelho')||b.at-a.at)[0];
 const savedStage=state.cor?.saved&&mvRecente(state.cor.at,now)?state.cor.previous:null;
 const color=mvMaisGrave(mvNivel(cor?.level??-1,[],usable.map(x=>x.mm1h)),mvCorInmet(notices,now),saved?(saved.color==='vermelho'?'vermelho':'amarelo'):'');
 high=high||!!saved;warning=warning||!!color;
 return {color,fromSaved:!!saved,savedAt:saved?.at,savedStage,now,rows,usable,nearby,coverage,notices,info,cor,high,heavy,warning,uncertain,wx};
}
function official(P){
 const status=rio?(P.cor?'COR.Rio · '+P.cor.title+' desde '+stamp(P.cor.since)+' · consulta '+stamp(state.cor.at):'Estágio do Rio sem confirmação'):'Estágio municipal de São Gonçalo sem integração automática';
 const lines=P.notices.map(a=>'<p><b>INMET · '+esc(a.desc)+' · '+esc(a.sev)+'</b><br>'+(!a.start||!a.end?'Vigência incompleta. Confira a fonte oficial.':(a.start>P.now?'Previsto de ':'Em vigor de ')+stamp(a.start)+' até '+stamp(a.end))+'</p>').join('');
 const inmet=!P.info||P.info.uncertain?'Consulta do INMET incompleta.':P.notices.length?'':'Nenhum aviso identificado pelo código municipal na consulta do INMET.';
 const saved=['cor','inmet'].filter(k=>state[k]?.saved&&mvRecente(state[k].at,P.now)).map(k=>k.toUpperCase()+' '+stamp(state[k].at)+(state[k].previous?' ('+esc(state[k].previous)+')':'')).join(' · ');
 return '<h2>'+city.name+' · '+(P.high?'Atenção às informações oficiais':'Situação oficial')+'</h2><p>'+status+'</p>'+lines+'<p>'+inmet+' '+officialLinks()+'</p>'+
 (saved?'<p>Consulta anterior, sem confirmação atual · '+saved+'.</p>':'')+
 (P.warning?'<b>Pancadas de verão podem superar a previsão. Siga a orientação oficial.</b>':'');
}
async function json(url){
 const c=new AbortController(),to=setTimeout(()=>c.abort(),18000);
 try{const r=await fetch(url,{signal:c.signal,cache:'no-store',referrerPolicy:'no-referrer'});if(!r.ok)throw Error();return await r.json()}finally{clearTimeout(to)}
}
async function regionalData(path,direct){
 if(location.protocol==='file:')return json(direct);
 try{return await json('/api/regional/'+path)}
 catch{return json(direct)}
}
const sources={cemaden:['https://resources.cemaden.gov.br/graficos/interativo/getJson2.php?uf=RJ',gauges],inmet:['https://apiprevmet3.inmet.gov.br/avisos/ativos',warnings],cor:['https://appcor.cor-rio.work/estagio_cidade',stage]};
async function loadSource(key){
 const [direct,parse]=sources[key],storage=baseKey+'_'+key;
 try{
  const raw=await regionalData(key,direct);
  const data=parse(raw);
  if(key==='cemaden'&&!data.some(x=>x.lidaMs))throw Error();
  const at=Date.now();
  const color=key==='cor'?mvNivel(data.level,[],[]):key==='inmet'?mvCorInmet(data.list.filter(a=>a.end==null||a.end>=at),at):mvNivel(-1,[],data.filter(x=>at-x.lidaMs<=3600000).map(x=>x.mm1h));
  state[key]={data,at};save(storage,JSON.stringify({at,color,previous:key==='cor'?data.title:key==='inmet'?data.list.map(a=>a.desc+' · '+a.sev).join(', '):null}));
 }catch{
  let old;try{old=JSON.parse(get(storage))}catch{}
  state[key]=old&&mvRecente(old.at,Date.now())?{...old,saved:true,data:null}:null;
 }
 render();
}
const current='temperature_2m,apparent_temperature,weather_code,is_day,relative_humidity_2m,wind_speed_10m,wind_gusts_10m';
const hourly='precipitation_probability,precipitation,temperature_2m,wind_speed_10m,wind_gusts_10m,weather_code,is_day';
const daily='weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,uv_index_max';
function weatherUrl(b){
 return 'https://api.open-meteo.com/v1/forecast?'+new URLSearchParams({latitude:b.lat,longitude:b.lon,current,hourly,daily,timezone:'America/Sao_Paulo',forecast_days:'7'}).toString().replaceAll('%2C',',');
}
async function loadWeather(){
 const id=++weatherId,b=area;if(weather?.bairro!==b.id)weather=null;forecastLoading=true;render();
 try{
  const d=await regionalData('previsao/'+b.id,weatherUrl(b));
  if(id!==weatherId)return;
  const at=Date.parse(d.current.time+'-03:00');
  if(!Number.isFinite(at)||d.utc_offset_seconds!==-10800||!Array.isArray(d.hourly?.time)||!Array.isArray(d.daily?.time)||!Number.isFinite(d.latitude)||!Number.isFinite(d.longitude)||km(b,{lat:d.latitude,lon:d.longitude})>40)throw Error();
  weather={...d,at,bairro:b.id};
 }catch{}finally{if(id===weatherId){forecastLoading=false;render()}}
}
async function refresh(){
 if(loading)return;loading=true;$('retry').disabled=true;
 await Promise.allSettled([loadWeather(),...['inmet','cemaden',...(rio?['cor']:[])].map(loadSource)]);
 loading=false;$('retry').disabled=false;render();
}
function condition(c,night=false){
 if(c===0)return night?'Céu limpo':'Céu aberto';
 if([1,2,3].includes(c))return ['','Poucas nuvens','Parcialmente nublado','Nublado'][c];
 if([45,48].includes(c))return 'Neblina';
 if([51,53,55,56,57].includes(c))return 'Garoa';
 if([61,63,65,66,67,80,81,82].includes(c))return 'Chuva';
 return [95,96,99].includes(c)?'Trovoadas':'Condição indisponível';
}
const missing=()=>forecastLoading?'Consultando o modelo…':'Modelo indisponível ou desatualizado.';
function reading(x){return esc(x.nome)+' · '+fmt(x.mm1h)+' na última hora · leitura '+stamp(x.lidaMs)+(Date.now()-x.lidaMs>1200000?' · atrasada':'')}
function summary(P){
 const nearby=P.nearby[0],next=P.usable[0];
 if(!nearby&&loading&&!state.cemaden)return 'Consultando os pluviômetros…';
 const remote=next?' Estação mais próxima com dados, a '+fmt(next.d,' km')+' do ponto de referência do bairro · '+reading(next)+'. Essa medição vale apenas para a estação.':' Nenhuma estação com leitura válida de 1 h no município nesta consulta.';
 return (nearby?reading(nearby)+' · '+fmt(nearby.d,' km')+' do ponto de referência.':'Chuva local inconclusiva. Sem leitura válida em até 2 km.'+remote)+
 (P.heavy.length?' Maior valor da rede local em 1 h · '+reading([...P.heavy].sort((a,b)=>b.mm1h-a.mm1h)[0])+'.':'');
}
function coverage(P){
 if(!P.coverage)return '';
 return '<p><b>Estimativa experimental</b><br>'+esc(MVCobertura.textoCobertura(P.coverage,area.n,{ativo:P.high,texto:'Confira o aviso oficial acima.'}))+'</p>';
}
const avatar='<svg viewBox="0 0 190 172" aria-hidden="true" class="brAvatar">\n<defs><linearGradient id="porcelain" x2=".25" y2="1"><stop stop-color="#fff"/><stop offset=".6" stop-color="#ddfcfa"/><stop offset="1" stop-color="#6cc7c7"/></linearGradient><linearGradient id="lens" x2=".3" y2="1"><stop stop-color="#247783"/><stop offset=".6" stop-color="#0b3648"/><stop offset="1" stop-color="#041e30"/></linearGradient></defs>\n<g fill="none" stroke="#7deae4"><circle cx="95" cy="86" r="78" opacity=".3" stroke-dasharray="2 6"/><circle cx="95" cy="86" r="65" opacity=".22"/><ellipse cx="95" cy="149" rx="36" ry="5" opacity=".6"/></g>\n<g class="fly"><path d="M122 49l12-22" stroke="#afebe7" stroke-width="5"/><circle cx="135" cy="23" r="8" fill="#ffca70"/>\n<path d="M49 122C8 119 9 65 45 62C50 26 97 15 118 45C139 39 154 52 155 69C185 80 176 122 144 122H110L93 136L89 122Z" fill="url(#porcelain)" stroke="#f6fffe" stroke-width="2"/>\n<rect x="43" y="59" width="105" height="54" rx="27" fill="url(#lens)" stroke="#71cbca" stroke-width="3"/>\n<path d="M57 73Q68 62 100 66" stroke="#a4fffa" opacity=".4" stroke-linecap="round" stroke-width="3" fill="none"/>\n<g class="eyes" fill="#8ffff2"><rect x="69" y="76" width="10" height="16" rx="5"/><rect x="112" y="76" width="10" height="16" rx="5"/></g><path d="M88 94Q95 102 103 94" stroke="#96fff6" stroke-width="3" fill="none" stroke-linecap="round"/>\n<path fill="#ffd987" d="M32 32l3 8 8 3-8 3-3 8-3-8-8-3 8-3zm119 87 3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/></g></svg>';

function brisa(P,q){
 const prefix=P.high?'Confira primeiro os avisos oficiais '+(rio?'do Rio de Janeiro':'de São Gonçalo')+'. ':P.uncertain?'Informações oficiais incompletas. ':'';
 if(q==='agora')return prefix+summary(P);
 if(q==='vento'){
  const w=P.wx?.current;
  if(!w)return prefix+missing();
  const avg=n(w.wind_speed_10m),gust=n(w.wind_gusts_10m);
  return prefix+'Modelo para '+esc(area.n)+' · vento médio '+fmt(avg,' km/h',0)+' e rajada '+fmt(gust,' km/h',0)+'. '+(avg===null||gust===null?'Há dados indisponíveis. ':'')+'Rajadas são picos de curta duração.';
 }
 const nearby=P.nearby[0];
 const local=!nearby?'Chuva local inconclusiva. Sem leitura válida em até 2 km. ':P.now-nearby.lidaMs>1200000?'A leitura mais próxima está atrasada. ':nearby.mm1h>0?'Houve chuva registrada na última hora em '+esc(nearby.nome)+'. ':'';
 const caution=P.warning?'A previsão pode subestimar pancadas. Consulte os comunicados antes de sair. ':'';
 if(q==='sair'&&P.warning)return prefix+caution+summary(P);
 if(!P.wx)return prefix+caution+local+missing();
 const h=P.wx.hourly;
 // Cada valor descreve a hora que termina no instante indicado.
 const end=Math.ceil((P.now+7200000)/3600000)*3600000;
 const slots=[];
 for(let t=(Math.floor(P.now/3600000)+1)*3600000;t<=end;t+=3600000){
  const i=h.time.indexOf(iso(t));
  slots.push({t,p:n(h.precipitation_probability?.[i],0,100),mm:n(h.precipitation?.[i])});
 }
 if(slots.some(s=>s.p===null))return prefix+caution+local+'Previsão incompleta para as próximas 2 h. Confira os horários disponíveis.';
 const top=Math.max(...slots.map(s=>s.p));
 const wet=slots.find(s=>s.mm>0);
 const interval=wet?' O modelo indica chuva entre '+iso(wet.t-3600000).slice(11)+' e '+iso(wet.t).slice(11)+'.':'';
 const detail='Próximas 2 h · maior chance por faixa horária de '+fmt(top,'%')+'.'+interval;
 const advice=q==='sair'&&!P.warning?(wet||top>=50?' Leve guarda-chuva e confira os avisos antes de sair.':' Confira os avisos e as condições locais antes de sair.'):'';
 return prefix+caution+local+detail+advice;
}
function guide(P){
 const options=[['sair','Posso sair agora?'],['agora','Choveu perto?'],['modelo','Próximas 2 h'],['vento','E o vento?']];
 return `<article class="wide guide"><div class="guideArt" aria-hidden="true">${avatar}</div><div><div class="guideName">Brisa <span>Guia do tempo</span></div>
 <h2>${esc(area.n)}</h2><p role="status">${brisa(P,question)}</p>
 <div class="questions" role="group" aria-label="Pergunte à Brisa">${options.map(([k,t])=>`<button data-ask="${k}" aria-pressed="${question===k}">${t}</button>`).join('')}</div>
 <small>Resumo automático · Cemaden, INMET e Open-Meteo${rio?', com COR.Rio':''}</small></div></article>`;
}

function skyIcon(code,light){
 const sun='<circle cx="18" cy="17" r="8" fill="#ffc343"/><path d="M18 3v3m0 22v3M4 17h3m22 0h3M8 7l2 2m16 16 2 2M8 27l2-2M26 9l2-2" stroke="#b87505"/>';
 const moon='<path fill="#5266ac" d="M21 5a12 12 0 1 0 9 19A14 14 0 0 1 21 5"/>';
 const cloud='<path fill="#fff" stroke="#537989" d="M10 27a6 6 0 1 1 1-12 9 9 0 0 1 17 2 5 5 0 1 1 0 10Z"/>';
 const sky=light===1?sun:light===0?moon:'';
 const label=condition(code,light===0);
 let icon=cloud;
 if(code===0)icon=sky;
 else if(code===1||code===2)icon=sky+cloud;
 else if(label==='Trovoadas')icon+='<path fill="#e19900" d="M19 22h6l-5 6h4l-10 9 3-7h-4Z"/>';
 else if(label==='Chuva'||label==='Garoa')icon+='<path stroke="#0077b8" d="M14 30l-2 4m9-4-2 4'+(label==='Chuva'?'m9-4-2 4':'')+'"/>';
 else if(label==='Neblina')icon+='<path stroke="#537989" d="M6 31h21M10 35h20"/>';
 else if(code!==3)icon='';
 return '<svg class="sky" viewBox="0 0 38 38" aria-hidden="true" stroke-width="2" stroke-linecap="round">'+icon+'</svg><span class="skyLabel">'+label+'</span>';
}
function hourCard(h,t,i,wind){
 const time=esc(t.slice(11,16));
 if(wind)return '<div class="hour">'+time+'<strong>'+fmt(n(h.wind_speed_10m?.[i]),' km/h',0)+'</strong>Rajada<br>'+fmt(n(h.wind_gusts_10m?.[i]),' km/h',0)+'</div>';
 const chance=n(h.precipitation_probability?.[i],0,100);
 return '<div class="hour weatherHour">'+time+skyIcon(h.weather_code?.[i],h.is_day?.[i])+
 '<strong>'+fmt(n(h.temperature_2m?.[i],-80,70),'°',0)+'</strong>'+
 '<span class="chance">Chuva '+fmt(chance,'%')+'</span><span class="meter" aria-hidden="true">'+
 (chance===null?'':'<i style="width:'+chance+'%"></i>')+'</span>'+fmt(n(h.precipitation?.[i]))+'</div>';
}
function forecast(P,wind=false,full=false){
 if(!P.wx)return box(wind?'Vento':'Previsão','<p>'+missing()+'</p>',true);
 const h=P.wx.hourly,d=P.wx.daily;
 const rows=h.time.map((t,i)=>[t,i]).filter(([t])=>full?t.slice(0,10)===d.time[day]&&t>=iso(P.now).slice(0,13):t>=iso(P.now).slice(0,13)).slice(0,full?24:12);
 const rail=rows.map(([t,i])=>hourCard(h,t,i,wind)).join('');
 const week=d.time.slice(0,7).map((t,i)=>{
  const label=new Date(t+'T12:00:00-03:00').toLocaleDateString('pt-BR',{timeZone:tz,weekday:'short',day:'2-digit',month:'2-digit'});
  return '<div class="line"><button data-day="'+i+'" aria-pressed="'+(day===i)+'">'+label+'</button><b>'+condition(d.weather_code?.[i])+'</b><span>'+fmt(n(d.temperature_2m_min?.[i],-80,70),'°',0)+' / '+fmt(n(d.temperature_2m_max?.[i],-80,70),'°',0)+'</span><span>'+fmt(n(d.precipitation_probability_max?.[i],0,100),'%')+' · '+fmt(n(d.precipitation_sum?.[i]))+'</span><small>UV '+fmt(n(d.uv_index_max?.[i]),'')+'</small></div>';
 }).join('');
 return box(wind?'Vento e rajadas':full?'Previsão horária · '+esc(d.time[day]?.slice(5).split('-').reverse().join('/')):'Próximas horas',
 '<p class="muted">Modelo Open-Meteo · '+stamp(P.wx.at)+' · '+esc(area.n)+(wind?'':' · temperatura, chance e volume de chuva')+'</p><div class="rail" tabindex="0" role="region" aria-label="Previsão por hora" data-key="'+esc([area.id,page,d.time[day],rows[0]?.[0]].join('|'))+'">'+(rail||'Sem horário disponível')+'</div>',true)+
 (full?box('Sete dias · selecione uma data',week+'<p class="muted">Modelo · mínima, máxima, maior chance de chuva, volume diário e índice UV. As chances não se somam.</p><p>'+link(links.praia,'Balneabilidade no INEA')+' · '+link('https://www.marinha.mil.br/chm/dados-do-smm/avisos-de-mau-tempo','Avisos da Marinha')+'</p>',true):'');
}
let question='sair';
function home(P){
 const w=P.wx?.current;
 return '<div class="hero">'+(w?skyIcon(w.weather_code,w.is_day):'')+'<div class="tag">'+city.name+' · modelo</div><h1>'+esc(area.n)+'</h1>'+
 (w?'<div class="value">'+fmt(n(w.temperature_2m,-80,70),'°C')+'</div><h2>'+condition(w.weather_code,w.is_day===0)+'</h2><p>Sensação '+fmt(n(w.apparent_temperature,-90,85),'°')+' · Umidade '+fmt(n(w.relative_humidity_2m,0,100),'%')+'</p><small>Open-Meteo · '+stamp(P.wx.at)+'</small>':missing())+'</div>'+
 box('Chuva medida · Cemaden','<p>'+summary(P)+'</p>'+coverage(P)+'<small>'+P.usable.length+' de '+city.stations.length+' estações com leitura válida de 1 h no município.</small>')+
 guide(P)+forecast(P);
}
function stationTable(P){
 return '<div class="scroller"><table><thead><tr><th>Estação</th><th>Leitura</th><th>1 h</th><th>6 h</th><th>24 h</th><th>96 h</th></tr></thead><tbody>'+[...P.rows].sort((a,b)=>a.d-b.d).map(x=>'<tr><td>'+esc(x.nome)+'<small>'+fmt(x.d,' km')+'</small></td><td>'+(x.lidaMs?stamp(x.lidaMs)+(x.valid?(P.now-x.lidaMs>1200000?' · atrasada':''):' · vencida'):'Indisponível')+'</td>'+['mm1h','six','daily','four'].map(k=>'<td>'+fmt(x.valid?x[k]:null)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div><p class="muted">Distância ao ponto do bairro. Traço indica valor ausente ou vencido. Horários de Brasília.</p>';
}
function mapForecast(P){
 if(!P.wx)return '<p>'+esc(area.n)+' · '+missing()+'</p>';
 const h=P.wx.hourly,i=h.time.findIndex(t=>t.slice(0,13)===iso(P.now).slice(0,13));
 const chance=i<0?null:n(h.precipitation_probability?.[i],0,100);
 return '<p class="mapForecast"><a href="#previsao">Previsão · '+esc(area.n)+'</a> · '+fmt(n(P.wx.current.temperature_2m,-80,70),' °C')+
 (chance===null?'':' · '+fmt(chance,'%',0)+' de chance de chuva às '+esc(h.time[i].slice(11,16)))+'<br><small>Modelo Open-Meteo · '+stamp(P.wx.at)+'</small></p>';
}

const periods={mm1h:1,six:6,daily:24,four:96};
let period='mm1h',scale=1;
function map(P){
 const hours=periods[period];
 const value=x=>x?.valid?n(x[period]):null;
 const ranked=P.rows.filter(x=>value(x)!==null).sort((a,b)=>value(b)-value(a)||a.d-b.d);
 const nearest=ranked.find(x=>x.d<=2);
 const selected=P.rows.find(x=>x.id===station);
 const focus=selected||nearest;
 const [cx,cy]=(selected||area).xy;
 const w=1036/scale,h=(city.h+36)/scale;
 const origin=(v,size,max)=>Math.max(-18,Math.min(max+18-size,v-size/2));
 const view=[origin(cx,w,1000),origin(cy,h,city.h),w,h].join(' ');
 const path=b=>{
  const level=exp?MVCobertura.avaliar(b,P.usable,P.now).nivel:null;
  return `<path data-nivel="${level||''}" data-b="${b.id}" class="${b.id===area.id?'chosen':''}" d="${b.d}"><title>${esc(b.n)}</title></path>`;
 };
 const dot=x=>{
  const v=value(x),color=v===null?'#708396':v===0?'white':v<10?'#22bcec':'#1847ae';
  const r=(rio?13:16)/Math.sqrt(scale);
  return `<g transform="translate(${x.xy.join(' ')})">${focus===x?`<circle r="${r*1.55}" fill="none" stroke="#102f40" stroke-width="${r*.22}" pointer-events="none"/>`:''}<circle data-id="${x.id}" r="${r}" fill="${color}" style="stroke:#11394c;stroke-width:${r*.14}"><title>${esc(x.nome)} · ${v===null?'Sem leitura':fmt(v)} em ${hours} h</title></circle>${v===null?`<path d="M${-r*.5} ${r*.5}l${r} ${-r}" stroke="white" stroke-width="${r*.2}" pointer-events="none"/>`:''}</g>`;
 };
 const buttons=Object.entries(periods).map(([key,num])=>`<button data-period="${key}" aria-pressed="${key===period}">${num} h</button>`).join('');
 const options=[...P.rows].sort((a,b)=>a.d-b.d).map(x=>`<option value="${x.id}" ${selected===x?'selected':''}>${esc(x.nome)} · ${fmt(x.d,' km')}</option>`).join('');
 const details=focus?`<strong>${esc(focus.nome)}</strong><span>${fmt(focus.d,' km')} do ponto de referência de ${esc(area.n)}</span>
 <b>${value(focus)===null?'Sem dado válido':fmt(value(focus))} em ${hours} h</b>
 <span>${focus.lidaMs?'Leitura de '+stamp(focus.lidaMs)+(!focus.valid?' · vencida':P.now-focus.lidaMs>1200000?' · atrasada':''):'Sem leitura'}</span>`:
 `<strong>${esc(area.n)}</strong><span>${loading&&!state.cemaden?'Consultando estações…':'Chuva local inconclusiva. Sem leitura válida de '+hours+' h em até 2 km do ponto de referência.'}</span>`;
 const peak=ranked[0];
 const cur=P.wx?.current;
 const metrics=cur?`<div class="conditions">${[['Umidade',n(cur.relative_humidity_2m,0,100),'%'],['Vento',n(cur.wind_speed_10m),' km/h'],['Rajada',n(cur.wind_gusts_10m),' km/h']].map(([name,v,u])=>`<span>${name}<b>${fmt(v,u,0)}</b></span>`).join('')}</div>`:'';
 return box('Chuva registrada · '+city.name,`<div class="atlas">
 <div class="plot">
 <div class="range" role="group" aria-label="Período de chuva acumulada">${buttons}</div>
 <div class="locationBar"><b>${esc(area.n)}</b><span>${focus?esc(focus.nome)+' · '+(value(focus)===null?'Sem dado':fmt(value(focus))):'Sem leitura próxima'}</span></div>
 <div class="canvas">
 <svg id="map" style="--ratio:${1036/(city.h+36)}" aria-label="Bairros e pluviômetros de ${city.name}, acumulado de ${hours} h" viewBox="${view}">${city.areas.filter(b=>b.id!==area.id).map(path).join('')}${path(area)}
 <circle cx="${area.xy[0]}" cy="${area.xy[1]}" r="${6/Math.sqrt(scale)}" fill="#803607" pointer-events="none"/>${P.rows.filter(x=>x!==focus).map(dot).join('')}${focus?dot(focus):''}</svg>
 <div class="magnify"><button data-scale="out" aria-label="Afastar" ${scale===1?'disabled':''}>−</button><button data-scale="all">Cidade</button><button data-scale="in" aria-label="Aproximar" ${scale===4?'disabled':''}>+</button></div>
 </div>
 <div class="key"><span>0 mm</span><span>Acima de 0 e abaixo de 10 mm</span><span>10 mm ou mais</span><span>Sem dado</span></div>
 <p class="mapNote">Toque em um bairro ou ponto. O zoom acompanha a seleção. As cores indicam volumes nas estações, sem interpolação ou classificação de risco.</p>
 ${exp?'<p>Cobertura experimental de 1 h · verde escuro indica alta, verde claro moderada e cinza insuficiente. Contorno laranja no bairro selecionado.</p>':''}
 </div>
 <div class="inspector">
 <label>Estação do Cemaden<select id="gauge"><option value="">Mais próxima em até 2 km</option>${options}</select></label>
 <div class="measured">${details}</div>
 <p class="mapNote">${ranked.length} de ${P.rows.length} estações com dado válido em ${hours} h. ${peak&&value(peak)>0?`Maior volume medido em ${hours} h · <button class="peak" data-id="${peak.id}">${esc(peak.nome)} · ${fmt(value(peak))}</button>`:''}</p>
 ${coverage(P)}
 <div class="model">${mapForecast(P)}${metrics}</div>
 </div></div><small>IBGE · Censo 2022 · limites simplificados. Horários de Brasília.</small>`,true)+box('Pluviômetros por distância',stationTable(P),true);
}

function report(P){
 return box('Relatório · '+esc(area.n)+' / '+city.name,'<p>Consulta · '+stamp(P.now)+'</p>'+official(P)+'<h3>Medição</h3><p>'+summary(P)+'</p>'+coverage(P)+'<h3>Previsão do modelo</h3><p>'+(P.wx?'Open-Meteo · '+stamp(P.wx.at)+' · '+fmt(n(P.wx.current.temperature_2m,-80,70),'°C')+' · '+condition(P.wx.current.weather_code,P.wx.current.is_day===0):missing())+'</p><button id="print">Imprimir ou salvar PDF</button> <button id="copy">Copiar resumo</button>',true)+box('Medições · Cemaden',stationTable(P),true);
}
function data(P){
 return box('Fontes e limites','<p>'+link(links.cem,'Cemaden')+' · '+P.usable.length+' leituras válidas de 1 h entre '+city.stations.length+' estações cadastradas. Acima de 20 min a leitura é atrasada. Acima de 60 min fica fora dos cálculos.</p><p>'+link('https://open-meteo.com/','Open-Meteo')+' · modelo em ponto de referência do bairro, sem precisão de rua.</p><p>IBGE · '+city.areas.length+' bairros da malha de 2022. A cobertura experimental considera distância, idade e concordância das leituras. Não mede risco de inundação.</p><p>'+officialLinks()+'</p><p>'+link(links.regional,'Monitoramento estadual')+'</p><button id="experiment">'+(exp?'Desligar':'Ativar')+' cobertura experimental</button>',true)+box('Estações · '+city.name,stationTable(P),true);
}
function render(){
 const P=policy();
 document.body.dataset.view=page;window.mvResumo?.();
 window.muralUpdate?.();
 document.title=area.n+' · '+city.name+' | Malha Viva';
 $('notice').className=P.color==='vermelho'?'alert':P.color==='amarelo'?'yellow':'';
 document.body.classList.toggle('mapOpen',page==='mapa');
 const expanded=$('notice').querySelector('details')?.open;
 const saved=P.fromSaved;
 const brief=[saved?'Consulta anterior, sem confirmação atual':'',P.cor?.title||P.savedStage||'',...Array.from(new Set(P.notices.map(a=>a.desc+' · '+a.sev)),name=>{const group=P.notices.filter(a=>a.desc+' · '+a.sev===name);return (group.every(a=>a.start>P.now)?'Previsto · ':'')+name+(group.length>1?' ('+group.length+' avisos)':'')})].filter(Boolean).join(' · ')||(!P.info||P.info.uncertain?'Consulta do INMET incompleta':'Informações oficiais');
 $('notice').innerHTML=page==='mapa'?'<details '+(expanded?'open':'')+'><summary>'+esc(brief)+' · Ver detalhes</summary><div>'+official(P)+'</div></details>':official(P);
 $('update').textContent=loading?'Consultando as fontes…':(state.cemaden?.data?'Cemaden · consulta '+stamp(state.cemaden.at):'Cemaden sem atualização'+(state.cemaden?.saved?' · última consulta '+stamp(state.cemaden.at):''))+' · Brasília';
 $('tabs').querySelectorAll('button').forEach(b=>b.dataset.tab===page?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
 const views={inicio:home,previsao:p=>guide(p)+forecast(p,false,true),vento:p=>forecast(p,true),mapa:map,relatorio:report,dados:data,
 alertas:p=>box('Canais oficiais · '+city.name,'<p>'+officialLinks()+'</p><p>'+link(links.regional,'Cemaden-RJ · riscos hidrológicos e deslizamentos')+'</p><p>'+link('https://www.inea.rj.gov.br/ar-agua-e-solo/alerta-de-cheias/','INEA · alerta de cheias')+'</p><p>'+(rio?'O estágio do COR indica impacto na rotina da cidade e pode ter outras causas além da chuva.':'Consulte a Defesa Civil municipal para confirmar estágio, sirenes e pontos de apoio.')+'</p><p>O INMET é consultado pelo código IBGE '+city.code+'. Horários em Brasília.</p>',true)};
 const before=document.querySelector('.rail[data-key]');
 const offset=before?.scrollLeft;
 const active=document.activeElement;
 const control=active?.dataset?.ask?'[data-ask="'+active.dataset.ask+'"]':active?.dataset?.day?'[data-day="'+active.dataset.day+'"]':page!=='mapa'?null:active?.dataset?.period?'[data-period="'+active.dataset.period+'"]':active?.dataset?.scale?'[data-scale="'+active.dataset.scale+'"]':active?.id==='gauge'?'#gauge':null;
 $('panel').className='grid';$('panel').innerHTML=views[page](P);
 if(control)document.querySelector(control)?.focus({preventScroll:true});
 const after=document.querySelector('.rail[data-key]');
 if(before&&after&&before.dataset.key===after.dataset.key)after.scrollLeft=offset;
}
$('panel').onchange=e=>{
 if(e.target.id==='gauge'){station=Number(e.target.value)||null;render()}
};
$('panel').onclick=async e=>{
 const el=e.target.closest('button,[data-id],[data-b]');if(!el)return;
 if(el.dataset.b)return pick(el.dataset.b);
 if(el.dataset.id)station=+el.dataset.id;
 if(Object.hasOwn(periods,el.dataset.period))period=el.dataset.period;
 if(el.dataset.scale)scale=el.dataset.scale==='all'?1:Math.min(4,Math.max(1,scale*(el.dataset.scale==='in'?2:.5)));
 if(el.dataset.ask)question=el.dataset.ask;
 if(el.dataset.day)day=+el.dataset.day;
 if(el.id==='print')return window.print();
 if(el.id==='copy'){
  const t=el.closest('section').innerText.split('Imprimir ou')[0];
  try{await navigator.clipboard.writeText(t);el.textContent='Copiado'}catch{window.prompt('Copie o relatório',t)}return;
 }
 if(el.id==='experiment'){const u=new URL(location.href);u.searchParams.set('exp',exp?'off':'cobertura');location.assign(u);return}
 render();
 if(el.dataset.day)document.querySelector('.rail[data-key]')?.closest('section')?.scrollIntoView({block:'start'});
};
$('share').onclick=async()=>{
 const u=new URL('regional.html',location.href);u.searchParams.set('cidade',slug);u.searchParams.set('bairro',area.id);u.hash=page;
 if(u.protocol==='file:'||['127.0.0.1','localhost'].includes(u.hostname)){window.alert('Abra em um endereço público para compartilhar.');return}
 try{if(navigator.share)await navigator.share({title:document.title,url:u.href});else{await navigator.clipboard.writeText(u.href);$('share').textContent='Copiado'}}catch(e){if(e.name!=='AbortError')window.prompt('Copie o link',u.href)}
};
$('retry').onclick=refresh;
setInterval(()=>{if(!document.hidden)refresh()},600000);
setInterval(()=>{if(!document.hidden)render()},60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){render();refresh()}});
window.addEventListener('online',refresh);
refresh();

const privateInvite=mvGrupo.code;
$('rate').hidden=!privateInvite;
$('rate').onclick=()=>{$('response').textContent='';$('opinion').showModal()};
$('dismiss').onclick=()=>$('opinion').close();
$('rateForm').onsubmit=async e=>{
 e.preventDefault();if(!privateInvite)return;const f=e.currentTarget,d=Object.fromEntries(new FormData(f));
 d.cidade=slug;d.nota=Number(d.nota);d.tela=selectPage();
 $('sendScore').disabled=true;$('response').textContent='Enviando…';
 try{const res=await fetch('/api/opiniao',{method:'POST',headers:{'Content-Type':'application/json','X-MV-Convite':privateInvite,'X-MV-Sessao':mvGrupo.session},body:JSON.stringify(d),signal:AbortSignal.timeout(12000)});
 if(res.status===403){$('response').textContent='Convite indisponível ou revogado.';return}
 if(res.status===429){$('response').textContent='Limite diário alcançado. Tente amanhã.';return}
 if(res.status!==201)throw Error();
 f.reset();$('response').textContent='Avaliação recebida. Obrigado por ajudar!';
 }catch{$('response').textContent='Não foi possível confirmar o envio. Tente mais tarde.'}
 finally{$('sendScore').disabled=false}
};

document.querySelectorAll('.mvCities button').forEach(b=>{
 b.setAttribute('aria-pressed',String(b.dataset.city===$('city').value));
 b.onclick=()=>{if(b.dataset.city!==$('city').value){$('city').value=b.dataset.city;$('city').dispatchEvent(new Event('change'))}};
});
