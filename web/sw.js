// The Pages workflow replaces DEV with the git SHA so every web edit redeploys the shell.
const VERSION='DEV';
const CACHE='lokify-hybrid-'+VERSION;
const scope=new URL(self.registration.scope);
const files=['./','index.html','manifest.json','styles/main.css','main.js','ui.js','player.js','bridge/native-bridge.js','assets/icons.js','assets/icon.png','assets/icon-192.png','assets/icon-512.png','assets/PaytoneOne-Regular.ttf','assets/fluent-f.woff','assets/fluent-r.woff','data/sources.js','data/catalog.js','data/config.js','pages/home.js','pages/search.js','pages/settings.js','pages/library.js','pages/data-library.js','pages/data-library.html'];
const staticURLs=new Set(files.map(x=>new URL(x,scope).href));
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll(files.map(x=>new Request(new URL(x,scope),{cache:'reload'}))))));
self.addEventListener('message',event=>{if(event.data==='ACTIVATE')event.waitUntil(self.skipWaiting());});
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  await Promise.all((await caches.keys()).filter(k=>k.startsWith('lokify-hybrid-')&&k!==CACHE).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname)||req.headers.has('range'))return;
  const shell=req.mode==='navigate'&&[scope.pathname,scope.pathname+'index.html'].includes(url.pathname);
  const feed=url.pathname.startsWith(scope.pathname+'data/')&&url.pathname.endsWith('.json');
  if(!shell&&!feed&&!staticURLs.has(url.href))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    const key=shell?new URL('index.html',scope).href:req;
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),3500);
    try{
      const res=await fetch(req,{cache:'no-cache',signal:controller.signal});
      if(res.ok){await cache.put(key,res.clone());return res;}
      return await cache.match(key)??res;
    }catch{
      const saved=await cache.match(key);
      if(saved)return saved;
      return new Response('Offline',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
    }finally{clearTimeout(timeout);}
  })());
});
