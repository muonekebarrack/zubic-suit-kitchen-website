const C='zubic-suite-v6';
const CORE=['/','/manifest.webmanifest?v=6','/assets/logo.png?v=6','/assets/logo-bike.png?v=6','/assets/icon-192.png?v=6','/assets/icon-512.png?v=6','/assets/favicon.png?v=6','/assets/assistant-avatar.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(CORE)));self.skipWaiting();});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>clients.claim()));});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);
 if(u.pathname.startsWith('/api/'))return; // orders always live from server
 e.respondWith(fetch(e.request).then(r=>{const copy=r.clone();caches.open(C).then(c=>c.put(e.request,copy));return r;}).catch(()=>caches.match(e.request)));});
