// A primeira inserção do dia executa a limpeza na mesma transação SQLite.
const schema=[
  'CREATE TABLE IF NOT EXISTS opinioes (id INTEGER PRIMARY KEY, dia TEXT DEFAULT CURRENT_DATE, nota INTEGER, tela TEXT, texto TEXT)',
  'CREATE TABLE IF NOT EXISTS opinioes_v2 (id INTEGER PRIMARY KEY, dia TEXT DEFAULT CURRENT_DATE, nota INTEGER, tela TEXT, texto TEXT, origem TEXT)',
  'CREATE INDEX IF NOT EXISTS por_origem ON opinioes_v2(dia,origem)',
  'CREATE TABLE IF NOT EXISTS sais (dia TEXT PRIMARY KEY, sal TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS manutencao (dia TEXT PRIMARY KEY)',
  `CREATE TRIGGER IF NOT EXISTS limpeza_diaria AFTER INSERT ON manutencao BEGIN
    DELETE FROM opinioes WHERE dia<=date(NEW.dia,'-30 days');
    DELETE FROM opinioes_v2 WHERE dia<=date(NEW.dia,'-30 days');
    UPDATE opinioes_v2 SET origem=NULL WHERE dia<NEW.dia AND origem IS NOT NULL;
    DELETE FROM sais WHERE dia<NEW.dia;
    DELETE FROM manutencao WHERE dia<NEW.dia;
    INSERT OR IGNORE INTO sais VALUES(NEW.dia,hex(randomblob(32)));
  END`
];
async function maintenance(db){
 try{
  const last=await db.prepare("SELECT dia FROM manutencao WHERE dia=CURRENT_DATE").first();
  if(last)return last.dia;
 }catch(e){
  if(!/no such table.*manutencao/i.test(e.message))throw e;
  for(const sql of schema)await db.prepare(sql).run();
 }
 await db.prepare('INSERT OR IGNORE INTO manutencao VALUES(CURRENT_DATE)').run();
 return (await db.prepare('SELECT dia FROM manutencao WHERE dia=CURRENT_DATE').first()).dia;
}
async function invited(req,env){
 const code=req.headers.get('X-MV-Convite')||'';
 if(/^grupo-[a-f0-9]{24}$/.test(code)){
  const session=req.headers.get('X-MV-Sessao')||'';
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code));
  if(Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')==='3e45a52f2c13435dc74779144e3183b2a36d80b4fb709285cdea859fb6d927ae'&&/^[0-9a-f]{32}$/.test(session))return 'grupo-'+session;
  return null;
 }
 if(!/^[a-f0-9]{64}$/.test(code))return null;
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code));
 const id=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
 return (env.MV_CONVITES||'').split(',').includes(id)?id:null;
}
async function fingerprint(db,invite){
 const {dia,sal}=await db.prepare('SELECT dia,sal FROM sais WHERE dia=CURRENT_DATE').first();
 const bytes=new TextEncoder();
 const key=await crypto.subtle.importKey('raw',bytes.encode(sal),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const hash=await crypto.subtle.sign('HMAC',key,bytes.encode(invite));
 return [dia,Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')];
}
const reply=(status)=>new Response(null,{status,headers:{'Cache-Control':'no-store'}});
export default {async scheduled(event,env){await maintenance(env.DB);if(env.BUCKET){await cleanPlus(env.DB);await cleanWall(env)}},
async fetch(req,env){
 const url=new URL(req.url);
 if(url.pathname.startsWith('/api/mais/')){try{return await extra(req,env,url)}catch{return reply(503)}}
 if(url.pathname==='/api/chuva-niteroi'){
  if(req.method!=='GET'||url.search)return reply(400);
  return Response.json(await hourlyHistory(Date.now()),{headers:{'Cache-Control':'public, max-age=120'}});
 }
 if(url.pathname.startsWith('/api/mural/')){
  try{return await wallRequest(req,env,url)}catch{return reply(503)}
 }
 if(url.pathname.startsWith('/api/regional/')){
  const fontes=new Map([
   ['cemaden','https://resources.cemaden.gov.br/graficos/interativo/getJson2.php?uf=RJ'],
   ['cor','https://appcor.cor-rio.work/estagio_cidade'],
   ['inmet','https://apiprevmet3.inmet.gov.br/avisos/ativos']
  ]);
const current='temperature_2m,apparent_temperature,weather_code,is_day,relative_humidity_2m,wind_speed_10m,wind_gusts_10m';
const hourly='precipitation_probability,precipitation,temperature_2m,wind_speed_10m,wind_gusts_10m,weather_code,is_day';
const daily='weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,uv_index_max';
function weatherUrl(b){
 return 'https://api.open-meteo.com/v1/forecast?'+new URLSearchParams({latitude:b.lat,longitude:b.lon,current,hourly,daily,timezone:'America/Sao_Paulo',forecast_days:'7'}).toString().replaceAll('%2C',',');
}
  const id=/^\/api\/regional\/previsao\/(\d{10})$/.exec(url.pathname)?.[1];
  const point=id&&(env.PONTOS_MV||/* pontos locais */{})[id];
  const alvo=point?weatherUrl({lat:point[0],lon:point[1]}):fontes.get(url.pathname.slice('/api/regional/'.length));
  if(!alvo||url.search)return reply(404);
  if(req.method!=='GET')return reply(405);
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),9500);
  let failure='conexao';
  try{
   const r=await fetch(alvo,{redirect:'manual',signal:controller.signal});
   if(!r.ok){failure='http-'+r.status;throw Error()}
   failure='formato';
   const data=await r.json();
   if(alvo===fontes.get('cemaden')){
    if(!Array.isArray(data))throw Error();
    return Response.json(data.filter(x=>x?.uf==='RJ'&&[3304904,3304557].includes(+x.codibge)&&+x.tipoestacao===1),{headers:{'Cache-Control':'public, max-age=120'}});
   }
   return Response.json(data,{headers:{'Cache-Control':'no-store'}});
  }catch(e){
   const motivo=controller.signal.aborted?'tempo':failure;
   console.error('regional',point?'previsao':url.pathname.split('/').pop(),motivo,e.name);
   return Response.json({erro:'Fonte indisponível',motivo},{status:503,headers:{'Cache-Control':'no-store'}})
  }finally{clearTimeout(timer)}
 }
 // Pulso idempotente. Só o relógio do D1 determina o dia. Sem acesso aos registros.
 if(url.pathname==='/api/manutencao'){
  if(req.method!=='POST')return reply(405);
  if(url.search||Number(req.headers.get('content-length')||0)>0||req.headers.get('X-MV-Rotina')!=='diaria')return reply(400);
  try{
   const dia=await maintenance(env.DB);
   if(env.BUCKET){await cleanPlus(env.DB);await cleanWall(env)}
   return Response.json({dia},{headers:{'Cache-Control':'no-store'}});
  }catch{return reply(503)}
 }
 if(url.pathname!='/api/opiniao')return env.ASSETS?env.ASSETS.fetch(req):reply(404);
 if(req.method!=='POST')return reply(405);
 if(req.headers.get('origin')!==url.origin||req.headers.get('content-type')!=='application/json')return reply(403);
 const invite=await invited(req,env);
 if(!invite)return reply(403);
 if(Number(req.headers.get('content-length')||9999)>4096)return reply(413);
 const data=await req.json().catch(()=>null);
 if(!data||!Number.isInteger(data.nota)||data.nota<1||data.nota>5||typeof data.texto!=='string'||data.texto.length>600||data.website!==''||!['inicio','mapa','alertas','previsao','vento','dados','relatorio'].includes(data.tela))return reply(400);
 try{
 await maintenance(env.DB);
 const [dia,origem]=await fingerprint(env.DB,invite);
 // Verificação e inserção atômicas, inclusive ao virar o dia UTC.
 const res=await env.DB.prepare(`INSERT INTO opinioes_v2(nota,tela,texto,origem)
 SELECT ?,?,?,? WHERE CURRENT_DATE=?
 AND (SELECT COUNT(*) FROM opinioes_v2 WHERE dia=CURRENT_DATE AND origem=?)<5
 AND (SELECT COUNT(*) FROM opinioes_v2 WHERE dia=CURRENT_DATE)
    +(SELECT COUNT(*) FROM opinioes WHERE dia=CURRENT_DATE)<300`)
 .bind(data.nota,data.tela,(data.cidade && ["rio","sg","nit"].includes(data.cidade)?"["+data.cidade+"] ":"")+data.texto.trim(),origem,dia,origem).run();
 return reply(res.meta.changes?201:429);
 }catch{return reply(503)}
}}
async function hourlyHistory(now){
 const hour=3600000;
 const days=[...new Set([now-6*hour,now].map(t=>new Date(t).toISOString().slice(0,10)))];
 const series=new Map();
 const chunks=await Promise.allSettled(days.map(async day=>{
  const response=await fetch('https://raw.githubusercontent.com/jvidal48/malha-viva/data/history/'+day+'.jsonl',{signal:AbortSignal.timeout(8500),cf:{cacheTtl:180,cacheEverything:true}});
  if(!response.ok)throw Error();
  return response.text();
 }));
 for(const chunk of chunks){
  if(chunk.status!=='fulfilled')continue;
  for(const line of chunk.value.split('\n')){
   if(!line)continue;
   let data;
   try{data=JSON.parse(line).fontes.pluviometros}catch{continue}
   if(!data?.ok||!Array.isArray(data.dados?.estacoes))continue;
   for(const x of data.dados.estacoes){
    const t=Date.parse(x.lida);
    if(!Number.isFinite(t)||t<now-6*hour||t>now+120000||!Number.isFinite(x.mm1h)||x.mm1h<0||!x.nome)continue;
    if(!series.has(x.nome))series.set(x.nome,new Map());
    series.get(x.nome).set(t,x.mm1h);
   }
  }
 }
 return [...series].map(([name,points])=>[name,[...points]]);
}
