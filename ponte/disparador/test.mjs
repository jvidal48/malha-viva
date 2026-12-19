import fs from 'node:fs';
import assert from 'node:assert/strict';
const kv=new Map();
let triggers=[],status=200,calls=0,held=false;
const props={getProperty:k=>kv.get(k),setProperty:(k,v)=>kv.set(k,v)};
const env={
 PropertiesService:{getScriptProperties:()=>props},
 LockService:{getScriptLock:()=>({tryLock:()=>held=true,releaseLock:()=>held=false})},
 UrlFetchApp:{fetch:(url,opt)=>{
   assert.equal(url,'https://api.github.com/repos/jvidal48/malha-viva/actions/workflows/ponte.yml/dispatches');
   assert.equal(opt.followRedirects,false);
   assert.equal(opt.headers.Authorization,'Bearer '+kv.get('MV_GITHUB_TOKEN'));
   assert.deepEqual(JSON.parse(opt.payload),{ref:'main'});
   calls++;return {getResponseCode:()=>status};
 }},
 ScriptApp:{getProjectTriggers:()=>triggers.slice(),deleteTrigger:t=>triggers.splice(triggers.indexOf(t),1),
 newTrigger:name=>({timeBased:()=>({everyMinutes:m=>({create:()=>{assert.equal(m,10);triggers.push({getHandlerFunction:()=>name})}})})})},
 console:{log:()=>{}}
};
const a=new Function(...Object.keys(env),fs.readFileSync(new URL('Code.gs',import.meta.url),'utf8')+';return {parar,instalar,disparar}')(...Object.values(env));
assert.throws(a.disparar,/Configure/);
kv.set('MV_GITHUB_TOKEN','simulação');
assert.throws(a.instalar,/manualmente/);
status=403;assert.throws(a.disparar,/403/);assert.equal(held,false);
status=200;a.disparar();a.disparar();assert.equal(calls,2);
kv.delete('MV_ULTIMO_OK');status=204;a.disparar();
a.instalar();a.instalar();assert.equal(triggers.length,1);
a.parar();assert.equal(triggers.length,0);
console.log('OK: simulação local, sem chamadas ao GitHub');
