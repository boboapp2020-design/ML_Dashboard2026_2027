/* Service worker ของแอปบนมือถือ (ML Dashboard)
   - หน้าเว็บ: network-first → ได้เวอร์ชันล่าสุดเสมอเมื่อมีเน็ต, ไม่มีเน็ตใช้สำเนาล่าสุด
   - รูป/ไอคอน/ฟอนต์/ไลบรารี: cache-first
   - ข้อมูลจาก Apps Script: ไม่แตะ (หน้าเว็บมี cache ของตัวเองใน localStorage อยู่แล้ว) */
const CACHE = 'ml-dash-v1';
const SHELL = ['./', './index.html', './manifest.webmanifest', './assets/logo.png',
               './assets/app-icon-192.png', './assets/app-icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if(req.method !== 'GET') return;
  const url = new URL(req.url);
  if(/script\.google(usercontent)?\.com$/.test(url.hostname)) return; // ข้อมูลสด ไม่ cache

  if(req.mode === 'navigate'){
    e.respondWith(
      fetch(req).then(r => {
        const copy = r.clone();
        caches.open(CACHE).then(c => c.put('./index.html', copy));
        return r;
      }).catch(() => caches.match('./index.html'))
    );
    return;
  }

  const sameOrigin = url.origin === self.location.origin;
  const staticCdn = /(fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net|unpkg\.com)$/.test(url.hostname);
  if(!sameOrigin && !staticCdn) return;
  e.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(r => {
      if(r && (r.ok || r.type === 'opaque')){
        const copy = r.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
      }
      return r;
    }))
  );
});
