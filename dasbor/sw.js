/* Service worker dasbor Kertas Kerja PRK v3.7.0 di subfolder /dasbor/.
   Hanya aset statis milik aplikasi sendiri yang disimpan.
   Respons API backend dan data perkara TIDAK PERNAH di-cache. */
'use strict';

var VERSI_CACHE = 'kertas-kerja-prk-dasbor-v3.7.0';
var ASET_STATIS = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './css/style.css?v=3.7.0',
  './js/config.js?v=3.7.0',
  './js/api.js?v=3.7.0',
  './js/sistem.js?v=3.7.0',
  './js/excel-parser.js?v=3.7.0',
  './js/analytics.js?v=3.7.0',
  './js/app.js?v=3.7.0'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(VERSI_CACHE)
      .then(function (cache) { return cache.addAll(ASET_STATIS); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (key) {
          return (key.indexOf('kertas-kerja-prk-') === 0 && key !== VERSI_CACHE) ? caches.delete(key) : null;
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;

  var url;
  try { url = new URL(request.url); } catch (e) { return; }

  // Backend GAS dan semua asal lain selalu langsung ke jaringan.
  if (url.origin !== self.location.origin) return;
  if (url.hostname === 'script.google.com') return;
  // Hanya tangani wilayah /dasbor/; root adalah landing page.
  if (url.pathname.indexOf(new URL(self.registration.scope).pathname) !== 0) return;

  // Navigasi: jaringan dulu agar HTML versi baru tidak tertahan cache.
  // Cache hanya cadangan saat luring.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(function (response) {
          var salinan = response.clone();
          caches.open(VERSI_CACHE).then(function (cache) { cache.put('./index.html', salinan); });
          return response;
        })
        .catch(function () { return caches.match('./index.html'); })
    );
    return;
  }

  // Aset statis sendiri: cache dulu, lalu perbarui di latar.
  // Berkas berversi query berubah tiap rilis, cache lama dibuang saat aktivasi.
  event.respondWith(
    caches.match(request).then(function (cached) {
      var jaringan = fetch(request).then(function (response) {
        if (response && response.ok) {
          var salinan = response.clone();
          caches.open(VERSI_CACHE).then(function (cache) { cache.put(request, salinan); });
        }
        return response;
      });
      return cached || jaringan;
    })
  );
});
