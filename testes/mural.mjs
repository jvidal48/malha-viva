import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import app from '../dist/server/index.js';
import {randomBytes,createHash} from 'node:crypto';
const db=new DatabaseSync(':memory:'),files=new Map();
const token=randomBytes(32).toString('hex');
const env={
 MV_CONVITES:createHash('sha256').update(token).digest('hex'),
 BUCKET:{put:(id,v)=>files.set(id,v),get:id=>({body:files.get(id)}),delete:id=>files.delete(id)},
 DB:{prepare(q){
  const s=db.prepare(q);
  function bound(...args){return {first:()=>s.get(...args),all:()=>({results:s.all(...args)}),run:()=>({meta:s.run(...args)})}}
  return {...bound(),bind:bound};
 }}
};
const site='https://local.invalid';
const call=(p,init)=>app.fetch(new Request(site+'/api/mural/'+p,init),env);
const jpg=Buffer.concat([Buffer.from('ffd8ff','hex'),Buffer.alloc(15)]);
const send=(more={},body=jpg)=>call('enviar?bairro=nit-icarai',{method:'POST',headers:{origin:site,'X-MV-Autorizo':'sim','content-type':'image/jpeg','content-length':String(body.length),'X-MV-Convite':token,...more},body});
const list=async(id='nit-icarai')=>(await call('lista?bairro='+id)).json();
assert.deepEqual(await list(),[]);
assert.equal((await send({'X-MV-Convite':''})).status,403);
assert.equal((await send({origin:'https://other.invalid'})).status,403);
assert.equal((await send({'X-MV-Rua':'Rua%20123'})).status,400);
assert.equal((await send({},Buffer.alloc(42))).status,415);
assert.equal((await send({'content-length':String(9*1024*1024)})).status,413);
assert.equal((await send()).status,201);
assert.deepEqual(await list(),[]);
const row=db.prepare('SELECT * FROM mural_v1').get();
const review=(act,key=row.revisao)=>call('revisao',{method:'POST',headers:{origin:site,'X-MV-Acao':act,'X-MV-Revisao':key}});
assert.equal((await call(row.id)).status,404);
assert.equal((await review('publicar',row.id)).status,404);
assert.equal((await review('midia')).status,200);
assert.equal((await review('publicar')).status,204);
assert.equal((await list()).length,1);
assert.equal((await list())[0].revisao,undefined);
assert.deepEqual(await list('nit-centro'),[]);
assert.equal((await call(row.id)).status,200);
assert.equal((await review('remover')).status,204);
assert.equal(files.size,0);
const movie=Buffer.concat([Buffer.from('0000ftypisom'),Buffer.alloc(24)]);
assert.equal((await send({'content-type':'video/mp4'},movie)).status,201);
for(let i=0;i<2;i++)assert.equal((await send()).status,201);
assert.equal((await send()).status,429);
db.exec("UPDATE mural_v1 SET criado=unixepoch()-604801,estado='publicado'");
assert.deepEqual(await list(),[]);
await app.scheduled(null,env);
assert.equal(files.size,0);
console.log('OK mural · convite, formatos, revisão privada, exibição, remoção, expiração, limite e isolamento por bairro');
