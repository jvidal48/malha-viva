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
export default {async scheduled(event,env){await maintenance(env.DB)},
async fetch(req,env){
 const url=new URL(req.url);
 // Pulso idempotente. Só o relógio do D1 determina o dia. Sem acesso aos registros.
 if(url.pathname==='/api/manutencao'){
  if(req.method!=='POST')return reply(405);
  if(url.search||Number(req.headers.get('content-length')||0)>0||req.headers.get('X-MV-Rotina')!=='diaria')return reply(400);
  try{
   const dia=await maintenance(env.DB);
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
 .bind(data.nota,data.tela,data.texto.trim(),origem,dia,origem).run();
 return reply(res.meta.changes?201:429);
 }catch{return reply(503)}
}}
