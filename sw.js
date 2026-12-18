/* Planche — service worker : appli disponible hors ligne + réception des partages Android */
const VERSION='planche-v1';
const SHELL=['./','./index.html','./manifest.webmanifest','./fonts/fonts.css','./fonts/inter.woff2','./fonts/intertight.woff2','./icons/icon-192.png','./icons/icon-512.png','./icons/maskable-512.png','./icons/apple-touch-icon.png','./icons/favicon-32.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VERSION&&k!=='planche-share').map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const req=e.request,url=new URL(req.url);
  if(url.origin!==location.origin)return; // images externes, etc. : réseau normal
  if(req.method==='POST'&&url.pathname.endsWith('/share')){e.respondWith(receiveShare(req));return}
  if(req.method!=='GET')return;
  if(req.mode==='navigate'){
    // réseau d'abord (pour recevoir les mises à jour), sinon la version en cache
    e.respondWith(fetch(req).then(r=>{const cp=r.clone();caches.open(VERSION).then(c=>c.put('./index.html',cp));return r}).catch(()=>caches.match('./index.html')));
    return}
  e.respondWith(caches.match(req,{ignoreSearch:true}).then(hit=>hit||fetch(req).then(r=>{if(r.ok){const cp=r.clone();caches.open(VERSION).then(c=>c.put(req,cp))}return r})));
});
async function receiveShare(req){
  try{
    const fd=await req.formData();
    const c=await caches.open('planche-share');
    for(const k of await c.keys())await c.delete(k);
    const files=fd.getAll('images').filter(f=>f&&f.size);
    let i=0;for(const f of files)await c.put(`./__share/img/${i++}`,new Response(f,{headers:{'content-type':f.type||'image/jpeg'}}));
    const meta={title:fd.get('title')||'',text:fd.get('text')||'',url:fd.get('url')||'',count:files.length,t:Date.now()};
    await c.put('./__share/meta',new Response(JSON.stringify(meta),{headers:{'content-type':'application/json'}}));
  }catch(err){}
  return Response.redirect('./?partage=1',303);
}
