// Service worker: guarda os ficheiros da app para ela abrir sem internet.
// Quando publicares uma versão nova, muda VERSION — o telemóvel deita fora a cache antiga.
// (Os teus registos não estão aqui: ficam no localStorage e nunca passam pela rede.)

const VERSION = 'orc-3.18-2026-12-13';

const FILES = [
  './',
  'index.html',
  'css/app.css',
  'js/app.js',
  'js/actions.js',
  'js/calc.js',
  'js/charts.js',
  'js/entry.js',
  'js/lock.js',
  'js/icons.js',
  'js/router.js',
  'js/store.js',
  'js/ui.js',
  'js/util.js',
  'js/views/inicio.js',
  'js/views/movimentos.js',
  'js/views/investimentos.js',
  'js/views/mais.js',
  'js/views/compras.js',
  'js/views/cartao.js',
  'js/views/orcamentos.js',
  'js/views/graficos.js',
  'js/views/contas.js',
  'js/views/categorias.js',
  'js/views/regulares.js',
  'js/views/metas.js',
  'js/views/rendimentos.js',
  'js/views/etiquetas.js',
  'js/views/pessoas.js',
  'js/views/resumo.js',
  'manifest.webmanifest',
  'icon.png',
  'icon-192.png',
  'sc-despesa.png',
  'sc-saldo.png',
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(VERSION)
      .then(cache => cache.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) event.respondWith(networkFirst(req));
  else if (/(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) event.respondWith(cacheFirst(req));
});

/** Com rede: a versão mais recente (e atualiza a cache). Sem rede ou rede lenta (4 s): a cópia guardada. */
async function networkFirst(req) {
  const cache = await caches.open(VERSION);
  const nav = req.mode === 'navigate';
  const key = nav ? './' : req;
  const network = (nav ? fetch(req) : fetch(req, { cache: 'no-cache' })).then(res => {
    if (res.ok && !res.redirected) cache.put(key, res.clone());
    return res;
  });
  try {
    return await Promise.race([network, new Promise((_, reject) => setTimeout(() => reject(new Error('lento')), 4000))]);
  } catch {
    const saved = await cache.match(key, { ignoreSearch: true });
    return saved || network;
  }
}

/** Tipos de letra: guardados de vez na primeira vez. */
async function cacheFirst(req) {
  const cache = await caches.open(VERSION);
  const saved = await cache.match(req);
  if (saved) return saved;
  const res = await fetch(req);
  if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
  return res;
}
