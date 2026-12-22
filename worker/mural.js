// Incluído no Worker por scripts/pages.mjs. A chave de revisão fica só no D1.
const bairrosMural=/* bairros mural */{};
const wallJSON=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store'}});
const wallSchema=`CREATE TABLE IF NOT EXISTS mural_v1(
 id TEXT PRIMARY KEY, revisao TEXT UNIQUE NOT NULL, bairro TEXT NOT NULL, rua TEXT NOT NULL,
 tipo TEXT NOT NULL, criado INTEGER NOT NULL, estado TEXT NOT NULL, origem TEXT NOT NULL)`;
async function cleanWall(env){
 const items=await env.DB.prepare("SELECT id FROM mural_v1 WHERE criado<=unixepoch()-604800 OR estado='remover' LIMIT 50").all();
 for(const {id} of items.results){
  await env.BUCKET.delete('chuva/'+id);
  await env.DB.prepare('DELETE FROM mural_v1 WHERE id=?').bind(id).run();
 }
}
async function wallRequest(req,env,url){
 const {DB:db,BUCKET:bucket}=env;
 const path=url.pathname.slice('/api/mural/'.length);
 const area=url.searchParams.get('bairro');
 const method=req.method;
 const validArea=Object.hasOwn(bairrosMural,area);
 const get=(query,...params)=>db.prepare(query).bind(...params).first();
 const same=req.headers.get('origin')===url.origin;
 const now=Math.floor(Date.now()/1000);
 if(!bucket||!db)return reply(503);
 if(method==='GET'&&path==='lista'){
  if(!validArea)return reply(400);
  try{
   const rows=await db.prepare("SELECT id,rua,criado,tipo FROM mural_v1 WHERE bairro=? AND estado='publicado' AND criado>? ORDER BY criado DESC LIMIT 12").bind(area,now-604800).all();
   return wallJSON(rows.results);
  }catch(e){if(/no such table.*mural_v1/i.test(e.message))return wallJSON([]);throw e}
 }
 if(method==='GET'&&/^[0-9a-f-]{36}$/.test(path)){
  const rec=await get("SELECT tipo FROM mural_v1 WHERE id=? AND estado='publicado' AND criado>?",path,now-604800);
  if(!rec)return reply(404);
  return wallMedia(bucket,path,rec.tipo);
 }
 if(method!=='POST'||!same)return reply(403);
 if(path==='revisao'){
  const key=req.headers.get('X-MV-Revisao')||'';
  if(!/^[0-9a-f-]{36}$/.test(key))return reply(403);
  const item=await get("SELECT id,tipo,rua,bairro,criado,estado FROM mural_v1 WHERE revisao=? AND estado IN ('pendente','publicado') AND criado>?",key,now-604800);
  if(!item)return reply(404);
  switch(req.headers.get('X-MV-Acao')){
   case 'ver':return wallJSON(item);
   case 'midia':return wallMedia(bucket,item.id,item.tipo);
   case 'publicar':
    await db.prepare("UPDATE mural_v1 SET estado='publicado' WHERE id=? AND estado='pendente'").bind(item.id).run();
    return reply(204);
   case 'remover':
    await db.prepare("UPDATE mural_v1 SET estado='remover' WHERE id=?").bind(item.id).run();
    await cleanWall(env);return reply(204);
   default:return reply(400);
  }
 }
 if(path!=='enviar'||!validArea||req.headers.get('X-MV-Autorizo')!=='sim')return reply(400);
 const invite=await invited(req,env);
 if(!invite)return reply(403);
 const street=decodeURIComponent(req.headers.get('X-MV-Rua')||'').trim();
 if(!/^[\p{L}\p{M} .'-]{0,64}$/u.test(street))return reply(400);
 const size=Number(req.headers.get('content-length')),type=req.headers.get('content-type');
 if(!Number.isInteger(size)||size<16||size>8*1024*1024)return reply(413);
 if(!['image/jpeg','video/mp4','video/webm'].includes(type))return reply(415);
 const bytes=new Uint8Array(await req.arrayBuffer());
 if(bytes.length!==size)return reply(400);
 const magic=String.fromCharCode(...bytes.slice(0,12));
 if(!(type==='image/jpeg'?magic.startsWith('\xff\xd8\xff'):type==='video/webm'?magic.startsWith('\x1a\x45\xdf\xa3'):magic.slice(4,8)==='ftyp'))return reply(415);
 await maintenance(db);
 await db.prepare(wallSchema).run();
 await cleanWall(env);
 const id=crypto.randomUUID(),secret=crypto.randomUUID(),[,origin]=await fingerprint(db,invite);
 const insert=await db.prepare(`INSERT INTO mural_v1 SELECT ?,?,?,?,?,?,'enviando',?
 WHERE (SELECT COUNT(*) FROM mural_v1)<50 AND (SELECT COUNT(*) FROM mural_v1 WHERE origem=?)<3`)
 .bind(id,secret,area,street,type,now,origin,origin).run();
 if(!insert.meta.changes)return reply(429);
 try{
  await bucket.put('chuva/'+id,bytes);
  await db.prepare("UPDATE mural_v1 SET estado='pendente' WHERE id=?").bind(id).run();
  return reply(201);
 }catch{
  await db.prepare("UPDATE mural_v1 SET estado='remover' WHERE id=?").bind(id).run();
  return reply(503);
 }
}
async function wallMedia(bucket,id,type){
 const file=await bucket.get('chuva/'+id);
 if(!file)return reply(404);
 return new Response(file.body,{headers:{'Content-Type':type,'X-Content-Type-Options':'nosniff','Cache-Control':'private,no-store','Content-Security-Policy':"default-src 'none'; sandbox",'Cross-Origin-Resource-Policy':'same-origin'}});
}
