const cacheName='camp-shell-6';
const files=['/','/index.html','/style.css','/bootstrap.min.css','/icons.js','/dm.woff2','/app.js','/control.js','/portal.js','/rescue.jpg','/supply.jpg','/leaflet.css','/leaflet.js','/tools.js','/words.js','/jsqr.js','/pako.js','/upng-js.js','/qrcode-generator.js','/xlsx.js'];
self.addEventListener('install',event=>event.waitUntil(caches.open(cacheName).then(c=>c.addAll(files)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(event.request.method==='GET'&&url.origin===location.origin&&files.includes(url.pathname))
 event.respondWith(fetch(event.request).catch(()=>caches.match(url.pathname)));
});
