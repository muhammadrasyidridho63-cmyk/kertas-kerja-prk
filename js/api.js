/**
 * api.js
 * Klien REST API untuk backend Google Apps Script (gas-pro-api + gas-scale-turbo2).
 * - Selalu POST dengan Content-Type: text/plain;charset=utf-8 (tanpa preflight OPTIONS)
 * - SWR cache + snapshot sessionStorage untuk F5 instan
 * - _sesudah untuk operasi tulis + refresh dalam 1 perjalanan HTTP
 * - Mode data contoh anonim bila GAS_API_URL belum diisi; berkas contoh
 *   dimuat malas (lazy) hanya pada mode itu, tidak di halaman publik live
 */

(function () {
  var URL_OVERRIDE_KEY = 'ptun_gas_url_override';
  var TOKEN_KEY = 'ptun_admin_token';
  var USER_KEY = 'ptun_admin_user';
  var SWR_KEY = 'ptun_swr_perkara';
  var WARM_KEY = 'ptun_warm_init';
  var STALE_MS = 30000;

  var READ_ACTIONS = {
    'app.ping': true,
    'perkara.list': true,
    'auth.me': true,
    'admin.info': true,
    'admin.yearFiles.list': true,
    'admin.audit.list': true,
    'admin.users.list': true,
  };

  function ApiError(code, message, fields) {
    this.name = 'ApiError';
    this.code = code || 'SERVER_ERROR';
    this.message = message || 'Terjadi kesalahan saat menghubungi server.';
    this.fields = fields || null;
  }
  ApiError.prototype = Object.create(Error.prototype);

  function wait(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  function hashSimple(str) {
    var h = 5381;
    for (var i = 0; i < str.length; i++) {
      h = ((h << 5) + h + str.charCodeAt(i)) | 0;
    }
    return h;
  }

  function setProgress(state) {
    var bar = document.getElementById('topProgressBar');
    if (!bar) return;
    if (state === 'start') {
      bar.classList.remove('done');
      bar.classList.add('active');
    } else {
      bar.classList.remove('active');
      bar.classList.add('done');
      setTimeout(function () { bar.classList.remove('done'); }, 260);
    }
  }

  var activeRequests = 0;
  function progressStart(silent) {
    if (silent) return;
    activeRequests++;
    if (activeRequests === 1) setProgress('start');
  }
  function progressEnd(silent) {
    if (silent) return;
    activeRequests = Math.max(0, activeRequests - 1);
    if (activeRequests === 0) setProgress('done');
  }

  // Keamanan P1: backend hanya boleh di host resmi Apps Script.
  // Override lama yang tidak memenuhi syarat diabaikan dan dibersihkan,
  // agar username, kata sandi, dan token tidak pernah terkirim ke host lain.
  function isValidGasUrl(url) {
    var clean = String(url || '').trim();
    if (!clean) return false;
    try {
      var parsed = new URL(clean);
      return parsed.protocol === 'https:' &&
        parsed.hostname === 'script.google.com' &&
        !parsed.username &&
        !parsed.password &&
        /\/exec\/?$/.test(parsed.pathname);
    } catch (e) {
      return false;
    }
  }

  function getOverrideUrl() {
    var override = '';
    try {
      override = String(localStorage.getItem(URL_OVERRIDE_KEY) || '').trim();
    } catch (e) { /* ignore */ }
    if (!override) return '';
    if (!isValidGasUrl(override)) {
      try { localStorage.removeItem(URL_OVERRIDE_KEY); } catch (e) { /* ignore */ }
      clearSwrCache();
      return '';
    }
    return override;
  }

  function getConfiguredUrl() {
    var override = getOverrideUrl();
    if (override) return override;
    var cfgUrl = (window.APP_CONFIG && window.APP_CONFIG.GAS_API_URL) ? String(window.APP_CONFIG.GAS_API_URL).trim() : '';
    return cfgUrl;
  }

  // Mengembalikan true bila tersimpan/direset, false bila URL ditolak.
  function setOverrideUrl(url) {
    var clean = String(url || '').trim();
    if (clean && !isValidGasUrl(clean)) return false;
    try {
      if (clean) localStorage.setItem(URL_OVERRIDE_KEY, clean);
      else localStorage.removeItem(URL_OVERRIDE_KEY);
    } catch (e) { /* ignore */ }
    clearSwrCache();
    return true;
  }

  function hasOverrideUrl() {
    return !!getOverrideUrl();
  }

  function isLiveMode() {
    return isValidGasUrl(getConfiguredUrl());
  }

  function getToken() {
    try {
      return sessionStorage.getItem(TOKEN_KEY) || '';
    } catch (e) {
      return '';
    }
  }

  function getUser() {
    try {
      var raw = sessionStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function saveSession(token, user) {
    try {
      if (token) sessionStorage.setItem(TOKEN_KEY, token);
      if (user) sessionStorage.setItem(USER_KEY, JSON.stringify(user));
    } catch (e) { /* ignore */ }
  }

  function clearSession() {
    try {
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(USER_KEY);
    } catch (e) { /* ignore */ }
  }

  // Perbarui sebagian data pengguna tersimpan tanpa menghapus token,
  // misalnya tanda wajibGantiSandi dari backend.
  function perbaruiUserTersimpan(patch) {
    var user = getUser();
    if (!user || !patch || typeof patch !== 'object') return user;
    var baru = Object.assign({}, user, patch);
    saveSession(getToken(), baru);
    return baru;
  }

  var PESAN_WAJIB_GANTI_SANDI = 'Kata sandi sementara Anda wajib diganti terlebih dahulu. ' +
    'Anda tetap bisa melihat dashboard, tetapi belum bisa mengubah data. ' +
    'Silakan buka form Ganti Sandi untuk membuat kata sandi baru.';

  // SWR Cache khusus daftar perkara
  var swrCache = null;
  var inflightList = null;
  var writeEpoch = 0;

  function loadSwrFromSession() {
    try {
      var raw = sessionStorage.getItem(SWR_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (parsed && parsed.data && Array.isArray(parsed.data.cases)) {
        bersihkanMetaPublik(parsed.data);
        return parsed;
      }
    } catch (e) { /* ignore */ }
    return null;
  }

  function saveSwrToSession(entry) {
    try {
      sessionStorage.setItem(SWR_KEY, JSON.stringify(entry));
    } catch (e) { /* ignore */ }
  }

  function clearSwrCache() {
    swrCache = null;
    inflightList = null;
    writeEpoch++;
    try {
      sessionStorage.removeItem(SWR_KEY);
    } catch (e) { /* ignore */ }
  }

  var lastMeta = {
    ms: null,
    cached: false,
    version: '',
    error: null,
  };

  var onAuthExpiredCb = null;
  var onBgRefreshCb = null;
  var onPasswordChangeRequiredCb = null;

  // Respons perkara.list bersifat publik: jangan pernah menyimpan atau
  // memakai spreadsheetId/url file tahun darinya, walau backend lama
  // masih mengirimnya. Tautan file untuk admin diambil lewat admin.info.
  function bersihkanMetaPublik(data) {
    if (!data || typeof data !== 'object' || !Array.isArray(data.yearFiles)) return data;
    data.yearFiles = data.yearFiles.map(function (f) {
      var src = f && typeof f === 'object' ? f : {};
      return {
        tahun: src.tahun,
        namaFile: src.namaFile || '',
        total: src.total || 0,
        counts: src.counts || {},
        error: src.error || '',
      };
    });
    return data;
  }

  // Data contoh anonim hanya dimuat saat backend belum terhubung,
  // supaya halaman publik live tidak ikut mengunduhnya.
  var dataContohPromise = null;
  function muatDataContoh() {
    if (Array.isArray(window.SEED_FALLBACK_CASES)) {
      return Promise.resolve(window.SEED_FALLBACK_CASES);
    }
    if (dataContohPromise) return dataContohPromise;
    dataContohPromise = new Promise(function (resolve) {
      var s = document.createElement('script');
      s.src = 'js/seed-fallback.js?v=3.5.0';
      s.onload = function () {
        resolve(Array.isArray(window.SEED_FALLBACK_CASES) ? window.SEED_FALLBACK_CASES : []);
      };
      s.onerror = function () { resolve([]); };
      document.head.appendChild(s);
    });
    return dataContohPromise;
  }

  function callRaw(action, payload, opts) {
    var o = opts || {};
    var url = o.customUrl || getConfiguredUrl();
    if (!url) {
      return Promise.reject(new ApiError('NO_API_URL', 'URL Web App Google Apps Script belum dikonfigurasi.'));
    }
    if (!isValidGasUrl(url)) {
      return Promise.reject(new ApiError('URL_TIDAK_VALID', 'URL backend ditolak karena bukan URL Web App Google Apps Script yang sah (host script.google.com dan berakhiran /exec).'));
    }

    var reqBody = {
      action: action,
      token: o.tokenOverride !== undefined ? o.tokenOverride : getToken(),
      payload: Object.assign({}, payload || {}),
    };
    if (o.sesudah) {
      reqBody.payload._sesudah = o.sesudah;
    }

    progressStart(!!o.silent);

    function send(attempt) {
      var ctrl = window.AbortController ? new AbortController() : null;
      var timer = setTimeout(function () {
        if (ctrl) ctrl.abort();
      }, o.timeoutMs || 45000);
      var canRetry = !!READ_ACTIONS[action] || action === 'batch';

      return fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // WAJIB text/plain agar bebas CORS preflight
        body: JSON.stringify(reqBody),
        redirect: 'follow',
        signal: ctrl ? ctrl.signal : undefined,
      })
        .then(function (resp) {
          clearTimeout(timer);
          if (!resp.ok) throw new Error('HTTP ' + resp.status);
          return resp.text();
        })
        .then(function (text) {
          var parsed;
          try {
            parsed = JSON.parse(text);
          } catch (e) {
            throw new ApiError('BAD_JSON', getToken() ? 'Respons server tidak terbaca. Admin: pastikan URL berakhiran /exec dan akses Web App disetel "Siapa saja".' : 'Koneksi ke server bermasalah. Silakan coba lagi sebentar lagi.');
          }
          if (!parsed.ok && parsed.error && parsed.error.code === 'SERVER_BUSY' && attempt < 2) {
            return wait(700 * (attempt + 1)).then(function () { return send(attempt + 1); });
          }
          return parsed;
        })
        .catch(function (err) {
          clearTimeout(timer);
          if (err instanceof ApiError && err.code === 'BAD_JSON') throw err;
          if (canRetry && attempt < 2) {
            return wait(600 * (attempt + 1)).then(function () { return send(attempt + 1); });
          }
          var msg = (err && err.name === 'AbortError')
            ? 'Server belum merespons. Silakan coba lagi sebentar lagi.'
            : (getToken()
              ? ('Gagal terhubung ke server. Detail untuk Admin: ' + ((err && err.message) || 'koneksi gagal') + '.')
              : 'Koneksi ke server bermasalah. Silakan coba lagi sebentar lagi.');
          throw new ApiError('NETWORK_ERROR', msg);
        });
    }

    return send(0).then(function (res) {
      progressEnd(!!o.silent);
      if (res.tokenBaru) {
        saveSession(res.tokenBaru, getUser());
      }
      lastMeta.ms = res.ms != null ? res.ms : null;
      lastMeta.cached = !!res.cached;
      lastMeta.version = res.v || '';
      lastMeta.error = null;

      if (!res.ok) {
        var er = res.error || {};
        if (er.code === 'PASSWORD_CHANGE_REQUIRED') {
          // Akun sandi sementara: tandai sesi tersimpan dan arahkan ke
          // form Ganti Sandi lewat callback. Pesan teknis backend diganti
          // pesan Bahasa Indonesia yang jelas untuk pengguna.
          perbaruiUserTersimpan({ wajibGantiSandi: true });
          if (action !== 'auth.changePassword' && typeof onPasswordChangeRequiredCb === 'function') {
            onPasswordChangeRequiredCb(PESAN_WAJIB_GANTI_SANDI);
          }
          throw new ApiError(er.code, PESAN_WAJIB_GANTI_SANDI, er.fields);
        }
        if (er.code === 'AUTH_REQUIRED' && action !== 'auth.login' && action !== 'auth.logout' && !o.tanganiAuthSendiri) {
          clearSession();
          if (typeof onAuthExpiredCb === 'function') onAuthExpiredCb(er.message);
        }
        throw new ApiError(er.code, er.message, er.fields);
      }

      // Ganti sandi berhasil: bersihkan tanda wajib ganti di sesi
      // tersimpan agar pengguna bisa langsung bekerja lagi. Data user
      // atau token baru dari backend ikut disimpan bila dikirim.
      if (action === 'auth.changePassword') {
        var dataSandi = (res.data && typeof res.data === 'object') ? res.data : {};
        var patchSandi = { wajibGantiSandi: false };
        if (dataSandi.user && typeof dataSandi.user === 'object') {
          patchSandi = Object.assign({}, dataSandi.user, { wajibGantiSandi: false });
        }
        perbaruiUserTersimpan(patchSandi);
        if (dataSandi.token) saveSession(dataSandi.token, getUser());
      }

      // Tangkap hasil _sesudah perkara.list untuk 0 panggilan ekstra setelah tulis
      if (action === 'perkara.list') bersihkanMetaPublik(res.data);
      if (o.sesudah && Array.isArray(res.sesudah)) {
        writeEpoch++;
        for (var i = 0; i < o.sesudah.length; i++) {
          if (o.sesudah[i][0] === 'perkara.list' && res.sesudah[i] && res.sesudah[i].ok) {
            var d = bersihkanMetaPublik(res.sesudah[i].data);
            swrCache = { data: d, time: Date.now(), hash: hashSimple(JSON.stringify(d)) };
            saveSwrToSession(swrCache);
          }
        }
      }

      return o.fullResponse ? res : res.data;
    }, function (err) {
      progressEnd(!!o.silent);
      lastMeta.error = err.message || 'Error jaringan';
      throw err;
    });
  }

  function pingUrl(targetUrl) {
    var clean = String(targetUrl || getConfiguredUrl() || '').trim();
    if (!clean) return Promise.reject(new ApiError('VALIDATION', 'Masukkan URL Web App terlebih dahulu.'));
    if (!isValidGasUrl(clean)) {
      return Promise.reject(new ApiError('URL_TIDAK_VALID', 'URL ditolak. Gunakan URL Web App Google Apps Script dengan host script.google.com dan berakhiran /exec.'));
    }
    var sep = clean.indexOf('?') === -1 ? '?' : '&';
    return fetch(clean + sep + 'ping=1', { method: 'GET', redirect: 'follow' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.text();
      })
      .then(function (txt) {
        try {
          var obj = JSON.parse(txt);
          if (!obj.ok) throw new Error((obj.error && obj.error.message) || 'Respons ping gagal.');
          return obj.data;
        } catch (e) {
          throw new ApiError('BAD_JSON', 'URL tidak mengembalikan JSON valid. Pastikan deploy Web App dengan akses "Siapa saja" (Anyone).');
        }
      });
  }

  function warmUp() {
    if (!isLiveMode()) return;
    try {
      var last = Number(sessionStorage.getItem(WARM_KEY) || 0);
      if (Date.now() - last < 240000) return;
      sessionStorage.setItem(WARM_KEY, String(Date.now()));
      var u = getConfiguredUrl();
      if (!isValidGasUrl(u)) return;
      var sep = u.indexOf('?') === -1 ? '?' : '&';
      fetch(u + sep + 'w=init', { mode: 'no-cors' }).catch(function () { /* ignore */ });
    } catch (e) { /* ignore */ }
  }

  function fetchPerkaraList(opts) {
    var o = opts || {};
    if (!isLiveMode()) {
      return muatDataContoh().then(function (contoh) {
        return {
          cases: contoh.map(function (c) {
            return JSON.parse(JSON.stringify(c));
          }),
          source: 'preview',
          lastSync: '',
        };
      });
    }

    if (!swrCache) {
      swrCache = loadSwrFromSession();
    }

    // Jika tidak paksa refresh & ada cache: kembalikan segera lalu revalidasi di latar bila basi
    if (swrCache && !o.force && !o.hardRefresh) {
      var age = Date.now() - (swrCache.time || 0);
      if (age > STALE_MS) {
        revalidasiLatar();
      }
      return Promise.resolve(Object.assign({}, swrCache.data, { source: 'live', fromCache: true }));
    }

    return ambilDariJaringan(!!o.force, !!o.hardRefresh, !!o.silent);
  }

  function revalidasiLatar() {
    if (inflightList) return inflightList;
    return ambilDariJaringan(false, false, true).catch(function () { return null; });
  }

  function ambilDariJaringan(fresh, hardRefresh, silent) {
    if (inflightList && !fresh && !hardRefresh) return inflightList;
    var ep = writeEpoch;
    var payload = {};
    if (fresh) payload._fresh = true;
    if (hardRefresh) payload._hardRefresh = true;

    inflightList = callRaw('perkara.list', payload, { silent: silent })
      .then(function (data) {
        inflightList = null;
        if (ep !== writeEpoch && silent) return null;
        var h = hashSimple(JSON.stringify(data));
        var changed = !swrCache || swrCache.hash !== h;
        swrCache = { data: data, time: Date.now(), hash: h };
        saveSwrToSession(swrCache);
        if (silent && changed && typeof onBgRefreshCb === 'function') {
          onBgRefreshCb(Object.assign({}, data, { source: 'live', fromCache: false }));
        }
        return Object.assign({}, data, { source: 'live', fromCache: false });
      })
      .catch(function (err) {
        inflightList = null;
        throw err;
      });
    return inflightList;
  }

  // Validasi sesi tersimpan tanpa memblokir tampilan publik.
  // Hasil: { status: 'terverifikasi' | 'kedaluwarsa' | 'belum-terverifikasi' | 'tidak-ada', user, message }
  // Sesi hanya dibersihkan bila server menyatakan sesi tidak sah atau akun
  // nonaktif. Kegagalan jaringan tidak menghapus sesi.
  function validateSession() {
    var tokenAwal = getToken();
    if (!tokenAwal || !getUser() || !isLiveMode()) {
      return Promise.resolve({ status: 'tidak-ada', user: null, message: '' });
    }
    return callRaw('auth.me', {}, { silent: true, tanganiAuthSendiri: true })
      .then(function (data) {
        if (getToken() !== tokenAwal) {
          return { status: 'belum-terverifikasi', user: getUser(), message: 'Sesi berubah saat pemeriksaan.' };
        }
        var user = null;
        if (data && typeof data === 'object') {
          user = (data.user && typeof data.user === 'object') ? data.user : data;
          if (!user || (!user.username && !user.nama)) user = getUser();
        }
        var aktif = user ? user.aktif : undefined;
        var nonaktif = aktif !== undefined && aktif !== null && aktif !== '' &&
          !(aktif === true || aktif === 1 || String(aktif).toUpperCase() === 'YA' || String(aktif).toUpperCase() === 'AKTIF');
        if (nonaktif) {
          clearSession();
          return { status: 'kedaluwarsa', user: null, message: 'Akun Admin tidak aktif.' };
        }
        if (user && (user.username || user.nama)) saveSession(getToken(), user);
        if (data && data.user && typeof data.user === 'object' && 'wajibGantiSandi' in data.user) {
          perbaruiUserTersimpan({ wajibGantiSandi: !!data.user.wajibGantiSandi });
        }
        return { status: 'terverifikasi', user: getUser(), message: '' };
      })
      .catch(function (err) {
        if (getToken() !== tokenAwal) {
          return { status: 'belum-terverifikasi', user: getUser(), message: 'Sesi berubah saat pemeriksaan.' };
        }
        var code = String((err && err.code) || '').toUpperCase();
        var sesiTidakSah = ['AUTH_REQUIRED', 'AUTH_EXPIRED', 'SESSION_EXPIRED', 'UNAUTHORIZED', 'USER_INACTIVE', 'ACCOUNT_DISABLED', 'AKUN_NONAKTIF'].indexOf(code) !== -1;
        if (sesiTidakSah) {
          clearSession();
          return { status: 'kedaluwarsa', user: null, message: (err && err.message) || 'Sesi Admin berakhir.' };
        }
        return {
          status: 'belum-terverifikasi',
          user: getUser(),
          message: (err && err.message) || 'Jaringan bermasalah saat memeriksa sesi.',
        };
      });
  }

  window.API = {
    ApiError: ApiError,
    getConfiguredUrl: getConfiguredUrl,
    isValidGasUrl: isValidGasUrl,
    setOverrideUrl: setOverrideUrl,
    hasOverrideUrl: hasOverrideUrl,
    validateSession: validateSession,
    isLiveMode: isLiveMode,
    getToken: getToken,
    getUser: getUser,
    saveSession: saveSession,
    clearSession: clearSession,
    clearSwrCache: clearSwrCache,
    getLastMeta: function () { return Object.assign({}, lastMeta); },
    onAuthExpired: function (fn) { onAuthExpiredCb = fn; },
    onPasswordChangeRequired: function (fn) { onPasswordChangeRequiredCb = fn; },
    perbaruiUserTersimpan: perbaruiUserTersimpan,
    onBackgroundRefresh: function (fn) { onBgRefreshCb = fn; },
    call: callRaw,
    pingUrl: pingUrl,
    warmUp: warmUp,
    fetchPerkaraList: fetchPerkaraList,
    login: function (username, password) {
      return callRaw('auth.login', { username: username, password: password })
        .then(function (data) {
          saveSession(data.token, data.user);
          return data;
        });
    },
    logout: function () {
      var tk = getToken();
      clearSession();
      if (isLiveMode() && tk) {
        return callRaw('auth.logout', {}, { tokenOverride: tk, silent: true }).catch(function () { return null; });
      }
      return Promise.resolve(null);
    },
    createPerkara: function (obj) {
      return callRaw('perkara.create', obj, { fullResponse: true, sesudah: [['perkara.list', { _fresh: true }]] });
    },
    updatePerkara: function (obj) {
      return callRaw('perkara.update', obj, { fullResponse: true, sesudah: [['perkara.list', { _fresh: true }]] });
    },
    deletePerkara: function (obj) {
      return callRaw('perkara.delete', obj, { fullResponse: true, sesudah: [['perkara.list', { _fresh: true }]] });
    },
    importBatch: function (mode, cases, stages, targetYear) {
      var payload = { mode: mode, cases: cases, stages: stages };
      if (targetYear) payload.targetYear = Number(targetYear);
      return callRaw('perkara.importBatch', payload, {
        fullResponse: true,
        timeoutMs: 90000,
        sesudah: [['perkara.list', { _fresh: true }]],
      });
    },
    listYearFiles: function () {
      return callRaw('admin.yearFiles.list', {});
    },
    createYearFile: function (tahun, spreadsheetId) {
      return callRaw('admin.yearFiles.create', { tahun: Number(tahun), spreadsheetId: String(spreadsheetId || '').trim() }, {
        fullResponse: true,
        timeoutMs: 60000,
        sesudah: [['perkara.list', { _fresh: true }]],
      });
    },
    migrateYearFiles: function (dryRun) {
      if (dryRun) {
        return callRaw('admin.yearFiles.migrate', { dryRun: true }, { timeoutMs: 60000 });
      }
      return callRaw('admin.yearFiles.migrate', { dryRun: false }, {
        fullResponse: true,
        timeoutMs: 90000,
        sesudah: [['perkara.list', { _fresh: true }]],
      });
    },
  };
})();
