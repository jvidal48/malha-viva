const areasPlus=/* areas */{},coordsPlus=/* gauges */{};
const modelsPlus=['ecmwf_ifs025','gfs_seamless','icon_seamless'];
const categories=['Alagamento','Trânsito interrompido','Árvore caída'];
const hours=3600000;
const encoded=(v,ttl)=>Response.json(v,{headers:{'Cache-Control':ttl?'public, max-age='+ttl:'no-store'}});
const dayISO=t=>new Date(t).toISOString().slice(0,10);
const zoneDay=t=>dayISO(t-3*hours);
function scoreDay(lines,day){
 const actual=new Map(),pred=new Map();
 for(const line of lines){
  let packet;
  try{packet=JSON.parse(line)}catch{continue}
  const at=Date.parse(packet?.coletado),sources=packet?.fontes;
  if(!Number.isFinite(at)||!sources)continue;
  if(sources.pluviometros?.ok)for(const x of sources.pluviometros.dados?.estacoes||[]){
   const t=Date.parse(x.lida);
   if(t%hours!==0||zoneDay(t)!==day||at<t||at-t>hours||!Number.isFinite(x.mm1h)||x.mm1h<0)continue;
   actual.set(x.nome+'|'+t,x.mm1h);
  }
  if(!sources.modelos?.ok)continue;
  const m=sources.modelos.dados;
  for(const [j,date] of (m?.horas||[]).entries()){
   const t=Date.parse(date+'-03:00');
   if(!Number.isFinite(t)||zoneDay(t)!==day||t-at<hours||t-at>=2*hours)continue;
   for(const [i,[y,x]] of m.pontos.entries()){
    if(!Number.isFinite(y)||!Number.isFinite(x))continue;let nearest='',d=2;
    for(const [name,[lat,lon]] of Object.entries(coordsPlus)){
     const r=Math.hypot((lat-y)*111.32,(lon-x)*102.55);
     if(r<d){nearest=name;d=r}
    }
    const id=nearest+'|'+t,values=modelsPlus.map(k=>m.mm?.[k]?.[i]?.[j]);
    if(!nearest||values.some(v=>!Number.isFinite(v)||v<0)||pred.get(id)?.at>=at)continue;
    pred.set(id,{values,at,t});
   }
  }
 }
 const result=modelsPlus.map(()=>({hits:0,rain:0,correct:0,total:0,err:0,falseAlarm:0})),times=new Set();
 for(const [id,{values,t}] of pred){
  if(!actual.has(id))continue;
  times.add(t);
  const real=actual.get(id),wet=real>=.1;
  values.forEach((v,i)=>{
   const a=result[i],yes=v>=.1;
   a.total++;a.correct+=Number(wet===yes);a.rain+=Number(wet);a.hits+=Number(wet&&yes);a.falseAlarm+=Number(!wet&&yes);a.err+=Math.abs(real-v);
  });
 }
 return {day,result,slots:times.size};
}
async function accuracy(day){
 const start=Date.parse(day+'T03:00:00Z'),now=Date.now();
 if(!Number.isFinite(start)||zoneDay(start)!==day||start>now||start<now-31*24*hours)return reply(400);
 const lines=[];
 let loaded=0,partial=false;
 for(const date of [day,dayISO(start+24*hours)]){
  if(date>dayISO(now))continue;
  try{
   const r=await fetch('https://raw.githubusercontent.com/jvidal48/malha-viva/data/history/'+date+'.jsonl',{cf:{cacheEverything:true,cacheTtl:date===dayISO(now)?300:21600},signal:AbortSignal.timeout(9000)});
   if(!r.ok){if(r.status!==404)partial=true;continue}
   lines.push(...(await r.text()).split('\n'));loaded++;
  }catch{partial=true}
 }
 return encoded({...scoreDay(lines,day),partial,loaded},partial?60:day===zoneDay(now)?300:21600);
}
async function routeWeather(ids){
 const points=ids.map(x=>Object.hasOwn(areasPlus,x)&&areasPlus[x]);
 if(points.some(x=>!x)||points.length>3)return reply(400);
 const params=new URLSearchParams({latitude:points.map(x=>x[2].toFixed(4)).join(','),longitude:points.map(x=>x[3].toFixed(4)).join(','),timezone:'America/Sao_Paulo',forecast_days:'2',hourly:'temperature_2m,precipitation_probability,precipitation,wind_gusts_10m,wind_speed_850hPa,wind_direction_850hPa'});
 const r=await fetch('https://api.open-meteo.com/v1/forecast?'+params.toString().replaceAll('%2C',','),{signal:AbortSignal.timeout(9500),cf:{cacheTtl:600,cacheEverything:true}});
 if(!r.ok)return reply(503);
 const raw=await r.json(),list=Array.isArray(raw)?raw:[raw];
 if(list.length!==ids.length||list.some((v,i)=>v.utc_offset_seconds!==-10800||!Array.isArray(v.hourly?.time)||!(Math.hypot(v.latitude-points[i][2],v.longitude-points[i][3])<.45)))return reply(503);
 return encoded(list.map(x=>x.hourly),300);
}
const opsTables=[
 'CREATE TABLE IF NOT EXISTS mv_stats(day TEXT,city TEXT,kind TEXT,n INTEGER,PRIMARY KEY(day,city,kind))',
 'CREATE TABLE IF NOT EXISTS mv_reports(id TEXT PRIMARY KEY,area TEXT,kind INTEGER,at INTEGER,state TEXT,origin TEXT)',
 wallSchema];
async function initPlus(db){for(const sql of opsTables)await db.prepare(sql).run()}
async function cleanPlus(db){
 await initPlus(db);
 await db.prepare("DELETE FROM mv_reports WHERE at<=unixepoch()-86400").run();
 await db.prepare("DELETE FROM mv_stats WHERE day<date('now','-3 hours','-29 days')").run();
}
// Teto por dia de Brasília. A condição e a escrita formam uma única instrução D1.
const dailyEventLimit=10000;
async function stat(db,city,kind){
 const query=`INSERT INTO mv_stats(day,city,kind,n)
 SELECT date('now','-3 hours'),?,?,1
 WHERE (SELECT COALESCE(SUM(n),0) FROM mv_stats WHERE day=date('now','-3 hours')) < ?
 ON CONFLICT(day,city,kind) DO UPDATE SET n=n+1`;
 const write=()=>db.prepare(query).bind(city,kind,dailyEventLimit).run();
 try{return await write()}catch(e){
  if(!/no such table.*mv_stats/i.test(e.message))throw e;
  await initPlus(db);
  return write();
 }
}
async function ops(req,env){
 const key=env.MV_OPS_2026;
 if(!key||req.headers.get('Authorization')!=='Bearer '+key||req.method!=='POST')return reply(403);
 return runOps(await req.json(),env);
}
async function runOps({action,id},env){
 const db=env.DB;
 await initPlus(db);
 const rows=async sql=>(await db.prepare(sql).all()).results.map(r=>r.area?{...r,local:areasPlus[r.area]?.slice(0,2).join(' · ')||r.area}:r);
 if(action==='painel'){
  let votes=[];
  try{votes=await rows("SELECT dia,nota,tela,substr(texto,1,5) as cidade FROM opinioes_v2 WHERE dia>date('now','-30 days') ORDER BY id DESC")}catch(e){if(!String(e).includes('no such table'))throw e}
  return encoded({stats:await rows("SELECT * FROM mv_stats WHERE day>=date('now','-3 hours','-29 days') ORDER BY day DESC"),votes:votes.map(v=>({...v,cidade:['[nit]','[rio]','[sg] '].includes(v.cidade)?v.cidade:'—'})),reports:await rows("SELECT id,area,kind,at,state FROM mv_reports WHERE at>unixepoch()-86400 ORDER BY at DESC"),media:await rows("SELECT id,bairro as area,tipo,rua,criado as at,estado as state FROM mural_v1 WHERE estado IN ('publicado','pendente') AND criado>unixepoch()-604800 ORDER BY criado DESC")});
 }
 if(!/^[a-f0-9-]{36}$/.test(id))return reply(400);
 if(action==='aprovar'||action==='excluir'){
  await db.prepare(action==='aprovar'?"UPDATE mv_reports SET state='publicado' WHERE id=? AND state='pendente' AND at>unixepoch()-10800":"DELETE FROM mv_reports WHERE id=?").bind(id).run();
  return reply(204);
 }
 const rec=await db.prepare("SELECT tipo FROM mural_v1 WHERE id=? AND estado IN ('pendente','publicado') AND criado>unixepoch()-604800").bind(id).first();
 if(!rec)return reply(404);
 if(action==='ver')return wallMedia(env.BUCKET,id,rec.tipo);
 if(action==='publicar')await db.prepare("UPDATE mural_v1 SET estado='publicado' WHERE id=?").bind(id).run();
 else if(action==='remover'){await db.prepare("UPDATE mural_v1 SET estado='remover' WHERE id=?").bind(id).run();await cleanWall(env)}
 else return reply(400);
 return reply(204);
}
async function extra(req,env,url){
 const path=url.pathname.slice('/api/mais/'.length),db=env.DB;
 if(path==='painel')return signedPanel(req,env);
 if(path==='ops')return ops(req,env);
 if(req.method==='GET'){
  if(/^dia\/\d{4}-\d{2}-\d{2}$/.test(path))return accuracy(path.slice(4));
  if(/^tempo\/[a-z0-9,-]{1,150}$/.test(path))return routeWeather(path.slice(6).split(','));
  if(path==='relatos'){
   try{return encoded((await db.prepare("SELECT area,kind,at FROM mv_reports WHERE state='publicado' AND at>unixepoch()-10800 ORDER BY at DESC LIMIT 100").all()).results)}
   catch(e){if(String(e).includes('no such table'))return encoded([]);throw e}
  }
 }
 if(req.method!=='POST'||req.headers.get('origin')!==url.origin||req.headers.get('content-type')!=='application/json'||Number(req.headers.get('content-length')||9999)>400)return reply(403);
 const {area,kind,city}=await req.json();
 if(path==='evento'&&['nit','rio','sg'].includes(city)&&['abertura','previsao','medicao','avisos','rota','historico'].includes(kind)){const result=await stat(db,city,kind);return reply(result.meta.changes?204:429)}
 if(path!=='relatos'||!Object.hasOwn(areasPlus,area)||!Number.isInteger(kind)||!categories[kind])return reply(400);
 const user=await invited(req,env);
 if(!user)return reply(403);
 await maintenance(db);await cleanPlus(db);
 const [,origin]=await fingerprint(db,user);
 const r=await db.prepare("INSERT INTO mv_reports SELECT ?,?,?,unixepoch(),'pendente',? WHERE (SELECT COUNT(*) FROM mv_reports WHERE origin=?)<5 AND (SELECT COUNT(*) FROM mv_reports)<300").bind(crypto.randomUUID(),area,kind,origin,origin).run();
 return reply(r.meta.changes?201:429);
}

// A página privada emite autorizações por operação. Nenhuma chave permanente vai ao navegador.
async function signedPanel(req,env){
 const privateOrigin='https://malha-viva-administracao.grandmandrill16.chatgpt.site';
 if(req.headers.get('Origin')!==privateOrigin)return reply(403);
 const cors={'Access-Control-Allow-Origin':privateOrigin,'Vary':'Origin','Cache-Control':'no-store','Cross-Origin-Resource-Policy':'same-site'};
 const reject=status=>new Response(null,{status,headers:cors});
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{...cors,'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'content-type,x-mv-proof','Access-Control-Max-Age':'600'}});
 if(!env.MV_OPS_2026||req.method!=='POST'||req.headers.get('content-type')!=='application/json'||Number(req.headers.get('content-length')||0)>512)return reject(403);
 const proof=req.headers.get('X-MV-Proof');
 if(!proof||proof.length!==44)return reject(403);
 const body=await req.text();
 if(body.length>512)return reject(403);
 let data;
 try{
  const enc=new TextEncoder();
  const key=await crypto.subtle.importKey('raw',enc.encode(env.MV_OPS_2026),{name:'HMAC',hash:'SHA-256'},false,['verify']);
  if(!await crypto.subtle.verify('HMAC',key,Uint8Array.from(atob(proof),c=>c.charCodeAt(0)),enc.encode('mv-ops-v1:'+body)))return reject(403);
  data=JSON.parse(body);
  if(!Number.isSafeInteger(data.expires)||data.expires<=Date.now()||data.expires>Date.now()+65000)return reject(403);
 }catch{return reject(403)}
 try{
  const r=await runOps(data,env);
  const h=new Headers(r.headers);
  for(const [k,v] of Object.entries(cors))h.set(k,v);
  return new Response(r.body,{status:r.status,headers:h});
 }catch{return reject(503)}
}
