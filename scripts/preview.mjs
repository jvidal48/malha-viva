import {pontos} from './bairros.mjs';
import {execFile} from 'node:child_process';
// Prévia local, apenas arquivos públicos e consultas meteorológicas permitidas.
import http from 'node:http';
import fs from 'node:fs/promises';
import worker from '../worker/index.js';
import {extname} from 'node:path';
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.png':'image/png','.jpg':'image/jpeg','.mp4':'video/mp4'};
const port=Number(process.env.PORT||3000);
http.createServer(async(req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1:'+port);
 try{
  if(url.pathname.startsWith('/api/regional/')){
   const r=await worker.fetch(new Request(url,{method:req.method}),{PONTOS_MV:pontos});
   res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text());return;
  }
  let path=url.pathname==='/'?'/index.html':url.pathname;
  if(!/^\/(index\.html|regional\.html|cidades\/(regional\.(css|js)|malhas\.js)|experimental\/cobertura\.js|comparar\.html|midia\/[\w.-]+)$/.test(path))throw Error();
  if(path.startsWith('/midia/')||path==='/comparar.html')path='/web'+path;
  const body=await fs.readFile(new URL('..'+path,import.meta.url));
  res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream'});res.end(body);
 }catch{res.writeHead(404);res.end()}
}).listen(port,'127.0.0.1',()=>{
 const address='http://127.0.0.1:'+port;
 console.log('Malha Viva · '+address);
 if(process.platform==='win32'&&process.argv.includes('--abrir'))execFile('explorer.exe',[address],()=>{});
});
