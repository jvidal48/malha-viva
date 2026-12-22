// Banco efêmero isolado. Nenhuma credencial e nenhuma requisição externa.
import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import app from '../dist/server/index.js';
const db=new DatabaseSync(':memory:');
const DB={prepare(sql){
 const stmt=db.prepare(sql);
 const bind=(...args)=>({run:()=>({meta:stmt.run(...args)})});
 return {...bind(),bind};
}};
const origin='https://local.invalid';
function evento(city,kind){
 const body=JSON.stringify({city,kind});
 const req=new Request(origin+'/api/mais/evento',{method:'POST',headers:{origin,'Content-Type':'application/json','Content-Length':String(Buffer.byteLength(body))},body});
 return app.fetch(req,{DB});
}
assert.equal((await evento('nit','abertura')).status,204);
assert.equal(db.prepare('SELECT SUM(n) total FROM mv_stats').get().total,1);
db.exec("UPDATE mv_stats SET n=9999; INSERT INTO mv_stats VALUES(date('now','-3 hours','-1 day'),'nit','rota',5000)");
const hits=await Promise.all(['sg','rio','nit'].map(city=>evento(city,'rota')));
assert.deepEqual(hits.map(r=>r.status).sort(),[204,429,429]);
assert.equal(db.prepare("SELECT sum(n) AS total FROM mv_stats WHERE day=date('now','-3 hours')").get().total,10000);
assert.deepEqual(db.prepare("pragma table_info(mv_stats)").all().map(x=>x.name),['day','city','kind','n']);
assert.equal((await evento('nit','abertura')).status,429);
db.close();
console.log('OK · 10.000 eventos por dia de Brasília, soma global das três cidades, HTTP 429 no excedente, sem IP');
