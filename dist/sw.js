const cacheName = 'ascon-lab-v1';
const shell = ['./','./index.html','./style.css','./app.js','./ascon.js','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(shell)));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(name => name.startsWith('ascon-lab-') && name!==cacheName).map(name => caches.delete(name))
  )));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if(event.request.method!=='GET'||url.origin!==self.location.origin) return;
  if(event.request.mode==='navigate') {
    event.respondWith(fetch(event.request).catch(()=>caches.match('./index.html')));
  } else if(shell.some(asset=>new URL(asset,self.registration.scope).href===url.href)) {
    event.respondWith(caches.match(event.request).then(response=>response??fetch(event.request)));
  }
});
