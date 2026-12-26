const CACHE = 'aarem-v22';

const PRECACHE = [
  '/',
  '/auth/login',
  '/manifest.json',
  '/logo.svg',
];

// ── Install: pre-cache shell ────────────────────────────────────────────────
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(PRECACHE).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

// ── Activate: remove old caches ─────────────────────────────────────────────
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('aarem-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// ── Fetch strategy ──────────────────────────────────────────────────────────
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;

  const url = new URL(e.request.url);

  // Do not cache course assets or hand a different account a previous user's files.
  if (url.pathname === '/learn/units' || url.pathname.startsWith('/learn/units/')) return;

  // API + Supabase: network only (no caching)
  if (url.pathname.startsWith('/api/') || url.hostname.includes('supabase')) return;

  // Next.js client navigation/prefetch is a fetch(), not a document navigation.
  // A saved Flight response can refer to chunks from a previous deployment.
  // Always fetch it fresh, including when an old response exists in CacheStorage.
  const flight = e.request.headers.has('RSC') ||
    e.request.headers.has('Next-Router-Prefetch') ||
    e.request.headers.has('Next-Router-State-Tree') ||
    (e.request.headers.get('Accept') || '').includes('text/x-component') ||
    url.searchParams.has('_rsc');
  if (flight) {
    e.respondWith(fetch(e.request, { cache: 'no-store' }));
    return;
  }

  // الفيديو والصوت (مثل مقطع فهيم /media/elephant.mp4): للشبكة مباشرة — سفاري يطلبهما
  // بأجزاء (Range) ونسخة كاملة مخزّنة تمنع تشغيلهما على الآيفون والآيباد
  if (e.request.headers.has('range') || e.request.destination === 'video' || e.request.destination === 'audio') return;

  // Navigation (HTML pages): NETWORK ONLY — الصفحات لا تُخزَّن أبداً في كاش الـSW.
  // فقط عند انقطاع الإنترنت فعلياً نعرض الهيكل المخزَّن مسبقاً كي لا تظهر شاشة خطأ.
  if (e.request.mode === 'navigate') {
    e.respondWith(
      fetch(e.request).catch(() => caches.match('/'))
    );
    return;
  }

  // Static assets (hashed, immutable): cache-first → network fallback
  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) return cached;
      return fetch(e.request).then(res => {
        const type = res.headers.get('Content-Type') || '';
        if (res.ok && res.type !== 'opaque' && !/^text\/(?:x-component|html)\b/i.test(type)) {
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone));
        }
        return res;
      }).catch(() => cached);
    })
  );
});

// ── skipWaiting message (triggered by update banner) ────────────────────────
self.addEventListener('message', e => {
  if (e.data === 'skipWaiting') {
    self.skipWaiting();
  }
});
