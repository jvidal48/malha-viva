const version='malha-publico-__BUILD__';
const files=['/','/regional','/privacidade.html','/cidades/nivel.js','/cidades/resumo.css','/cidades/regional.js','/cidades/malhas.js','/cidades/comum.css','/cidades/regional.css','/cidades/mural.js','/cidades/mais.js','/experimental/cobertura.js','/app.webmanifest','/mv192.png','/mv512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(files))));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith('malha-publico-')&&k!==version)await caches.delete(k);
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(u.origin!==self.location.origin||e.request.method!=='GET')return;
 const path=({'/index.html':'/','/regional.html':'/regional'})[u.pathname]||u.pathname;
 if(!files.includes(path))return;
 e.respondWith(fetch(e.request).catch(()=>caches.open(version).then(c=>c.match(path))));
});
