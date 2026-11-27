// Служебный скрипт офлайн-режима сайта catis-tools.
// ВАЖНО: при любом изменении файлов сайта поднимать версию в CACHE
// (catis-v1 → catis-v2 …) — иначе на устройствах останется старая копия списка.
const CACHE = 'catis-v2';

// Все файлы сайта. Новая страница или картинка — дописать сюда.
const ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icon-180.png',
  'icon-192.png',
  'icon-512.png',
  'catis_reading_iphone_8.html',
  'catis_app_inventory.html',
  'catis_smart_test.html',
  'catis_trainer.html'
];

// Установка: скачать всё в кэш, минуя кэш браузера.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

// Активация: удалить кэши прежних версий и сразу взять страницы под управление.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Запросы: отдать из кэша сразу, а в фоне сходить в сеть и обновить кэш
// (stale-while-revalidate). Нет сети — остаётся кэш.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: true });
      const fromNet = fetch(req, { cache: 'no-cache' })
        .then((res) => {
          if (res && res.ok) cache.put(req, res.clone());
          return res;
        })
        .catch(() => null);

      if (cached) { event.waitUntil(fromNet); return cached; }
      const res = await fromNet;
      if (res) return res;
      // Сети нет и в кэше нет: для перехода по страницам — стартовая.
      if (req.mode === 'navigate') {
        const home = await cache.match('index.html');
        if (home) return home;
      }
      return new Response('Нет сети, и этой страницы нет в сохранённой копии.', {
        status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    })
  );
});
