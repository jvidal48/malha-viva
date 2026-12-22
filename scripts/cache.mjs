import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
export function version(root,source){
 const files=JSON.parse(source.match(/^const files=(\[.*\]);$/m)[1].replaceAll("'",'"'));
 const digest=createHash('sha256').update(source);
 for(const url of files){
  const path=({'/':'/index.html','/regional':'/regional.html'})[url]||url;
  const bytes=readFileSync(root+path);
  digest.update(JSON.stringify([path,bytes.length])).update(bytes);
 }
 return digest.digest('hex').slice(0,24);
}
export function buildCache(root){
 const source=readFileSync('web/sw.js','utf8');
 writeFileSync(root+'/sw.js',source.replace('__BUILD__',version(root,source)));
}
