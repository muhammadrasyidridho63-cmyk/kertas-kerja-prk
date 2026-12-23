/* Pembersih service worker lama Kertas Kerja PRK di root.
   Root sekarang landing page; dasbor dan PWA-nya berada di /dasbor/.
   Berkas ini hanya memperbarui registrasi lama scope root, menghapus cache
   statis lama v3.5.0, lalu membatalkan registrasi dirinya sendiri.
   Tidak menyentuh localStorage/session, data pengguna, backend, atau
   registrasi service worker dasbor scope /dasbor/. */
'use strict';

self.addEventListener('install', function (event) {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.delete('kertas-kerja-prk-v3.5.0')
      .catch(function () { return false; })
      .then(function () { return self.registration.unregister(); })
      .then(function () { return self.clients.claim(); })
  );
});

// Selama masa peralihan singkat, semua permintaan diteruskan ke jaringan.
self.addEventListener('fetch', function (event) {
  event.respondWith(fetch(event.request));
});
