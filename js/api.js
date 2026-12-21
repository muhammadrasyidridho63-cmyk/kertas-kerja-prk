/**
 * api.js
 * Klien REST API untuk backend Google Apps Script (gas-pro-api + gas-scale-turbo2).
 * - Selalu POST dengan Content-Type: text/plain;charset=utf-8 (tanpa preflight OPTIONS)
 * - SWR cache + snapshot sessionStorage untuk F5 instan
 * - _sesudah untuk operasi tulis + refresh dalam 1 perjalanan HTTP
 * - Mode Preview Lokal otomatis bila GAS_API_URL belum diisi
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

  function getConfiguredUrl() {
    var override = '';
    try {
      override = String(localStorage.getItem(URL_OVERRIDE_KEY) || '').trim();
    } catch (e) { /* ignore */ }
    if (override) return override;
    var cfgUrl = (window.APP_CONFIG && window.APP_CONFIG.GAS_API_URL) ? String(window.APP_CONFIG.GAS_API_URL).trim() : '';
    return cfgUrl;
  }

  function setOverrideUrl(url) {
    var clean = String(url || '').trim();
    try {
      if (clean) localStorage.setItem(URL_OVERRIDE_KEY, clean);
      else localStorage.removeItem(URL_OVERRIDE_KEY);
    } catch (e) { /* ignore */ }
    clearSwrCache();
  }

  function hasOverrideUrl() {
    try {
      return !!String(localStorage.getItem(URL_OVERRIDE_KEY) || '').trim();
    } catch (e) {
      return false;
    }
  }

  function isLiveMode() {
    var u = getConfiguredUrl();
    return /^https?:\/\//i.test(u);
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

  function callRaw(action, payload, opts) {
    var o = opts || {};
    var url = o.customUrl || getConfiguredUrl();
    if (!url) {
      return Promise.reject(new ApiError('NO_API_URL', 'URL Web App Google Apps Script belum dikonfigurasi.'));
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
            throw new ApiError('BAD_JSON', 'Respons bukan JSON. Pastikan URL berakhiran /exec dan akses disetel "Siapa saja" (Anyone).');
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
            ? 'Server tidak merespons (batas waktu 45 detik).'
            : ((err && err.message) || 'Gagal terhubung ke server Google Apps Script.');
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
        if (er.code === 'AUTH_REQUIRED' && action !== 'auth.login' && action !== 'auth.logout') {
          clearSession();
          if (typeof onAuthExpiredCb === 'function') onAuthExpiredCb(er.message);
        }
        throw new ApiError(er.code, er.message, er.fields);
      }

      // Tangkap hasil _sesudah perkara.list untuk 0 panggilan ekstra setelah tulis
      if (o.sesudah && Array.isArray(res.sesudah)) {
        writeEpoch++;
        for (var i = 0; i < o.sesudah.length; i++) {
          if (o.sesudah[i][0] === 'perkara.list' && res.sesudah[i] && res.sesudah[i].ok) {
            var d = res.sesudah[i].data;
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
      var sep = u.indexOf('?') === -1 ? '?' : '&';
      fetch(u + sep + 'w=init', { mode: 'no-cors' }).catch(function () { /* ignore */ });
    } catch (e) { /* ignore */ }
  }

  function fetchPerkaraList(opts) {
    var o = opts || {};
    if (!isLiveMode()) {
      var fallbackCases = (window.SEED_FALLBACK_CASES || []).map(function (c) {
        return JSON.parse(JSON.stringify(c));
      });
      return Promise.resolve({
        cases: fallbackCases,
        source: 'preview',
        lastSync: '',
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

  window.API = {
    ApiError: ApiError,
    getConfiguredUrl: getConfiguredUrl,
    setOverrideUrl: setOverrideUrl,
    hasOverrideUrl: hasOverrideUrl,
    isLiveMode: isLiveMode,
    getToken: getToken,
    getUser: getUser,
    saveSession: saveSession,
    clearSession: clearSession,
    clearSwrCache: clearSwrCache,
    getLastMeta: function () { return Object.assign({}, lastMeta); },
    onAuthExpired: function (fn) { onAuthExpiredCb = fn; },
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
    importBatch: function (mode, cases, stages) {
      return callRaw('perkara.importBatch', { mode: mode, cases: cases, stages: stages }, {
        fullResponse: true,
        timeoutMs: 60000,
        sesudah: [['perkara.list', { _fresh: true }]],
      });
    },
  };
})();
