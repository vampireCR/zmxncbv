/* Apple Book service worker — versioned shell + stale-while-revalidate. */
const CACHE='applebook-shell-v46';
const CORE=['./','./index.html','./styles.css','./chronicle.css','./manifest.webmanifest','./assets/icon-192.png','./assets/icon-512.png','./cloud.js','./applebook-snow.js','./applebook-chronicle.js','./applebook-tg.js','./applebook-tg-panels.js','./applebook-tg-layouts-ui.js','./applebook-tg-social.js','./applebook-tg-shell.js','./applebook-tg-css-scope.js','./applebook-tg-icons.js','./applebook-tg-builtin-layouts.js','./applebook-tg-blogs.js','./applebook-tg-profile.js','./applebook-tg-power.js','./applebook-tg.css','./applebook-virtual-integration.js','./applebook-xss-guard.js','./applebook-refinement.js','./applebook-theme.js','./applebook-upgrade.js','./applebook-delight.js','./applebook-chat-polish.js','./applebook-tools.js','./applebook-winter.js','./applebook-polish.js','./applebook-polish.css','./applebook-e2ee.js','./applebook-virtual-list.js','./applebook-push.js'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('applebook-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const req=e.request,u=new URL(req.url);
 if(req.method!=='GET'||u.origin!==self.location.origin)return;
 // Navigation: network-first so deployments and dynamic shell changes are visible.
 if(req.mode==='navigate'){
  e.respondWith(fetch(req).then(r=>{if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put('./index.html',copy));}return r;}).catch(()=>caches.match('./index.html')));return;
 }
 // Static same-origin assets: stale-while-revalidate; never cache non-OK responses.
 e.respondWith(caches.open(CACHE).then(async c=>{
  const cached=await c.match(req);
  const update=fetch(req).then(r=>{if(r.ok&&r.type==='basic')c.put(req,r.clone());return r;}).catch(()=>null);
  if(cached){e.waitUntil(update);return cached;}
  return (await update)||(await c.match(req,{ignoreSearch:true}))||Response.error();
 }));
});

self.addEventListener('push', event => {
  let data = {}; try { data = event.data ? event.data.json() : {}; } catch (_) {}
  const title = String(data.title || 'Apple Book').slice(0, 80);
  const body = String(data.body || 'You received a new notification.').slice(0, 160);
  const url = typeof data.url === 'string' && data.url.startsWith('/') ? data.url : '/';
  event.waitUntil(self.registration.showNotification(title, { body, icon: './assets/icon-192.png', badge: './assets/icon-192.png', tag: 'applebook-message', renotify: false, data: { url } }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/', self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const client of list) if (new URL(client.url).origin === self.location.origin) { client.navigate(target); return client.focus(); }
    return self.clients.openWindow(target);
  }));
});
