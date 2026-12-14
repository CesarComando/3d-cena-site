'use strict';
const prefix='3d-cena-'+self.registration.scope+'-';
const cacheName=prefix+'v3';
const assets=['./','./index.html','./style.css','./ui.js','./model.js','./data.js','./app.js','./bambu.js',
  './paste.js','./pictures.js','./folder.js','./mesh.js','./logo.svg','./layers.svg','./icon-192.png','./icon-512.png','./manifest.webmanifest','./examples.csv'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheName);
  await cache.addAll(assets.map(path=>new Request(path,{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==cacheName)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||!request.url.startsWith(self.registration.scope))return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    return await cache.match(request,{ignoreSearch:true})||fetch(request);
  })());
});
