import fs from 'node:fs';
const html=fs.readFileSync('index.html','utf8');
const p='dist/server/index.js';
fs.writeFileSync(p,'const page='+JSON.stringify(html)+';\n'+fs.readFileSync(p,'utf8').replace('const url=new URL(req.url);',`const url=new URL(req.url);
 if(url.pathname==='/'||url.pathname==='/index.html')return new Response(page,{headers:{'content-type':'text/html;charset=UTF-8','cache-control':'no-cache'}});`));
