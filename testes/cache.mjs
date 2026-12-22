import {version} from '../scripts/cache.mjs';
import {cpSync,mkdtempSync,readFileSync,appendFileSync,rmSync} from 'node:fs';
import assert from 'node:assert/strict';
import {tmpdir} from 'node:os';
const root=mkdtempSync(tmpdir()+'/mv-cache-');
try{
 cpSync('dist/client',root,{recursive:true});
 const sw=readFileSync('web/sw.js','utf8'),id=version(root,sw);
 assert.equal(readFileSync(root+'/sw.js','utf8'),sw.replace('__BUILD__',id));
 assert.equal(version(root,sw),id);
 appendFileSync(root+'/cidades/mais.js','\n');
 assert.notEqual(version(root,sw),id);
 console.log('OK · cache',id,'estável para mesmo conteúdo e diferente após mudança no JS gerado');
}finally{rmSync(root,{recursive:true,force:true})}
