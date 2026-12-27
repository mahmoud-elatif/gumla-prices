/* ============================================================
   جدول أسعار جملة أونلاين — Service Worker
   ============================================================
   إيه اللي بيحصل هنا؟
   1) أول مرة التطبيق يفتح، بنحفظ نسخة من ملفاته في الكاش (ذاكرة المتصفح).
   2) بعد كده لو النت قطع، التطبيق بيفتح من الكاش عادي.
   3) البيانات نفسها مش هنا — دي في localStorage جوه المتصفح.
   ملاحظة: لما نغيّر نسخة التطبيق، بنغيّر VERSION عشان الكاش القديم يتمسح.
   ============================================================ */

const VERSION = 'gumla-v1';
const CACHE = 'gumla-cache-' + VERSION;

// ملفات التطبيق الأساسية (نسبية عشان تشتغل على GitHub Pages في أي مسار)
const SHELL = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-512-maskable.png',
  './apple-touch-icon.png'
];

// تثبيت: نحفظ ملفات التطبيق
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

// تنشيط: نمسح الكاشات القديمة
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// الجلب: استراتيجية لكل نوع طلب
self.addEventListener('fetch', event => {
  const req = event.request;
  if(req.method !== 'GET') return;

  const url = new URL(req.url);

  // صفحات التطبيق: نحاول النت الأول (عشان التحديثات)، ولو مفيش نت نرجع من الكاش
  if(req.mode === 'navigate'){
    event.respondWith(
      fetch(req)
        .then(res => {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put('./index.html', copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match('./index.html').then(r => r || caches.match('./')))
    );
    return;
  }

  // ملفات نفس الموقع (أيقونات، مانيفست…): من الكاش الأول
  if(url.origin === self.location.origin){
    event.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
        return res;
      }).catch(() => hit))
    );
    return;
  }

  // مكتبات من الإنترنت (إكسيل والتصوير): بنحفظها أول مرة، وبعد كده من الكاش
  event.respondWith(
    caches.match(req).then(hit => {
      const network = fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
        return res;
      }).catch(() => hit);
      return hit || network;
    })
  );
});
