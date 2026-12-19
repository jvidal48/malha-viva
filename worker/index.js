// O proxy precisa substituir CF-Connecting-IP. Não usar X-Forwarded-For do cliente.
async function maintenance(db){
 for(const sql of [
  'CREATE TABLE IF NOT EXISTS opinioes (id INTEGER PRIMARY KEY, dia TEXT DEFAULT CURRENT_DATE, nota INTEGER, tela TEXT, texto TEXT)',
  'CREATE TABLE IF NOT EXISTS opinioes_v2 (id INTEGER PRIMARY KEY, dia TEXT DEFAULT CURRENT_DATE, nota INTEGER, tela TEXT, texto TEXT, origem TEXT)',
  'CREATE INDEX IF NOT EXISTS por_origem ON opinioes_v2(dia,origem)',
  'CREATE TABLE IF NOT EXISTS sais (dia TEXT PRIMARY KEY, sal TEXT NOT NULL)',
  "DELETE FROM opinioes WHERE dia<=date('now','-30 days')",
  "DELETE FROM opinioes_v2 WHERE dia<=date('now','-30 days')",
  'UPDATE opinioes_v2 SET origem=NULL WHERE dia<CURRENT_DATE AND origem IS NOT NULL',
  'DELETE FROM sais WHERE dia<CURRENT_DATE'
 ])await db.prepare(sql).run();
}
async function fingerprint(db,ip){
 await db.prepare('INSERT OR IGNORE INTO sais VALUES(CURRENT_DATE,hex(randomblob(32)))').run();
 const {dia,sal}=await db.prepare('SELECT dia,sal FROM sais WHERE dia=CURRENT_DATE').first();
 const bytes=new TextEncoder();
 const key=await crypto.subtle.importKey('raw',bytes.encode(sal),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const hash=await crypto.subtle.sign('HMAC',key,bytes.encode(ip));
 return [dia,Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')];
}
const reply=(status)=>new Response(null,{status,headers:{'Cache-Control':'no-store'}});
export default {async scheduled(event,env){await maintenance(env.DB)},
async fetch(req,env,ctx){
 if(req.method==='GET'&&env.DB&&ctx?.waitUntil&&['/','/index.html'].includes(new URL(req.url).pathname))
   ctx.waitUntil(maintenance(env.DB));
 const url=new URL(req.url);
 if(url.pathname!='/api/opiniao')return env.ASSETS?env.ASSETS.fetch(req):reply(404);
 if(req.method!=='POST')return reply(405);
 if(req.headers.get('origin')!==url.origin||req.headers.get('content-type')!=='application/json')return reply(403);
 if(Number(req.headers.get('content-length')||9999)>4096)return reply(413);
 const data=await req.json().catch(()=>null);
 if(!data||!Number.isInteger(data.nota)||data.nota<1||data.nota>5||typeof data.texto!=='string'||data.texto.length>600||data.website!==''||!['inicio','mapa','alertas','previsao','vento','dados','relatorio'].includes(data.tela))return reply(400);
 try{
 const ip=req.headers.get('CF-Connecting-IP');
 if(!ip)return reply(503);
 await maintenance(env.DB);
 const [dia,origem]=await fingerprint(env.DB,ip);
 // Verificação e inserção atômicas, inclusive ao virar o dia UTC.
 const res=await env.DB.prepare(`INSERT INTO opinioes_v2(nota,tela,texto,origem)
 SELECT ?,?,?,? WHERE CURRENT_DATE=?
 AND (SELECT COUNT(*) FROM opinioes_v2 WHERE dia=CURRENT_DATE AND origem=?)<5
 AND (SELECT COUNT(*) FROM opinioes_v2 WHERE dia=CURRENT_DATE)
    +(SELECT COUNT(*) FROM opinioes WHERE dia=CURRENT_DATE)<300`)
 .bind(data.nota,data.tela,data.texto.trim(),origem,dia,origem).run();
 return reply(res.meta.changes?201:429);
 }catch{return reply(503)}
}}
