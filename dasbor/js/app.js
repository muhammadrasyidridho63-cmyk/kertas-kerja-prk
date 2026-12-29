/**
 * app.js
 * Pengendali utama UI Dashboard Kertas Kerja Perkara PTUN Palembang
 * (Modern SaaS Sidebar Layout + SPA Views + Google Sheets REST API).
 * - Seluruh data melewati escapeHtml(); seluruh aksi memakai event delegation data-*
 * - KPI + SVG Ring Gauge + 5-Chevron Pipeline + Semicircle Gauge + Mini Monthly Bar
 * - Doughnut Center-Numeral + Leaderboard Durasi + Tindak Lanjut QC + Horizontal Timeline + Dashed Area Chart
 * - CRUD Perkara 1-call (_sesudah) + Sinkronisasi Import Excel (Upsert/Replace) + Audit Log
 */

(function () {
  var STAGE_META = {
    Banding: {
      label: 'Banding',
      shortLabel: 'Banding',
      mono: 'BN',
      color: '#0FA4A4',
      bgLight: 'bg-[#EDFBFB]',
      textDark: 'text-[#0B6F78]',
      icon: 'arrow-up-right',
    },
    Kasasi: {
      label: 'Kasasi',
      shortLabel: 'Kasasi',
      mono: 'KS',
      color: '#2E7CF6',
      bgLight: 'bg-blue-50',
      textDark: 'text-blue-700',
      icon: 'landmark',
    },
    PK: {
      label: 'Peninjauan Kembali (PK)',
      shortLabel: 'PK',
      mono: 'PK',
      color: '#0D2B52',
      bgLight: 'bg-slate-100',
      textDark: 'text-[#0D2B52]',
      icon: 'file-search',
    },
    Eksekusi: {
      label: 'Eksekusi',
      shortLabel: 'Eksekusi',
      mono: 'EK',
      color: '#10B981',
      bgLight: 'bg-emerald-50',
      textDark: 'text-emerald-700',
      icon: 'gavel',
    },
  };

  var MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

  // Definisi form lengkap semua kolom Excel per tahapan
  var FORM_SECTIONS = {
    Banding: [
      {
        title: '1. Pendaftaran & Pemohon',
        fields: [
          { key: 'aktaPemohon', label: 'Akta Banding / Pemohon Banding (boleh multi-baris)', type: 'textarea', full: true, placeholder: '5 Januari 2026\nPemohon Contoh A' },
          { key: 'tglPemberitahuanPernyataan', label: 'Tgl Pemberitahuan Pernyataan Banding', type: 'text', placeholder: '2026-01-15 atau multi-baris' },
        ],
      },
      {
        title: '2. Memori, Kontra Memori & Inzage',
        fields: [
          { key: 'tglTerimaMemori', label: 'Tgl Terima Memori Banding', type: 'text', placeholder: 'YYYY-MM-DD' },
          { key: 'tglPemberitahuanMemori', label: 'Tgl Pemberitahuan Memori Banding', type: 'text', placeholder: 'YYYY-MM-DD' },
          { key: 'tglTerimaKontraMemori', label: 'Tgl Terima Kontra Memori Banding', type: 'text', placeholder: 'YYYY-MM-DD' },
          { key: 'tglPemberitahuanKontraMemori', label: 'Tgl Pemberitahuan Kontra Memori', type: 'text', placeholder: 'YYYY-MM-DD' },
          { key: 'tglInzage', label: 'Inzage', type: 'text', placeholder: 'YYYY-MM-DD' },
          { key: 'tglKirimBerkas', label: 'Tgl Pengiriman Berkas', type: 'text', placeholder: 'YYYY-MM-DD' },
        ],
      },
      {
        title: '3. Putusan & Pengembalian Berkas',
        fields: [
          { key: 'noPerkaraUpaya', label: 'Nomor Perkara Banding', type: 'text', placeholder: 'Contoh: XXX/B/TAHUN/PT.TUN.PLG' },
          { key: 'tglPutusan', label: 'Tgl Putusan Banding', type: 'text', placeholder: 'YYYY-MM-DD' },
          { key: 'tglTerimaKembali', label: 'Tgl Penerimaan Kembali Berkas', type: 'text', placeholder: 'YYYY-MM-DD' },
          { key: 'tglPemberitahuanPutusan', label: 'Tgl Pemberitahuan Putusan', type: 'text', placeholder: 'YYYY-MM-DD' },
          { key: 'statusAsli', label: 'Status Banding', type: 'text', full: true, placeholder: 'Contoh: Pemberitahuan Putusan Banding' },
        ],
      },
    ],
    Kasasi: [
      {
        title: '1. Pendaftaran & Pemohon',
        fields: [
          { key: 'aktaPemohon', label: 'Akta Pemohon Kasasi (boleh multi-baris)', type: 'textarea', full: true, placeholder: '27 Januari 2026\nNama Pemohon' },
          { key: 'tglPemberitahuanPernyataan', label: 'Tgl Pemberitahuan Permohonan Kasasi', type: 'text', placeholder: 'YYYY-MM-DD' },
        ],
      },
      {
        title: '2. Memori, Kontra Memori & Kirim Berkas',
        fields: [
          { key: 'tglTerimaMemori', label: 'Tgl Terima Memori Kasasi', type: 'text', placeholder: 'YYYY-MM-DD' },
          { key: 'tglPemberitahuanMemori', label: 'Tgl Pemberitahuan Memori Kasasi', type: 'text', placeholder: 'YYYY-MM-DD' },
          { key: 'tglTerimaKontraMemori', label: 'Tgl Terima Kontra Memori Kasasi', type: 'text', placeholder: 'YYYY-MM-DD' },
          { key: 'tglPemberitahuanKontraMemori', label: 'Tgl Pemberitahuan Kontra Memori Kasasi', type: 'text', placeholder: 'YYYY-MM-DD' },
          { key: 'tglKirimBerkas', label: 'Tgl Pengiriman Berkas ke MA', type: 'text', placeholder: 'YYYY-MM-DD' },
        ],
      },
      {
        title: '3. Putusan & Pengembalian Berkas',
        fields: [
          { key: 'noPerkaraUpaya', label: 'Nomor Perkara Kasasi', type: 'text', placeholder: 'Contoh: XXX K/TUN/TAHUN' },
          { key: 'tglPutusan', label: 'Tgl Putusan Kasasi', type: 'text', placeholder: 'YYYY-MM-DD' },
          { key: 'tglTerimaKembali', label: 'Tgl Penerimaan Kembali Berkas', type: 'text', placeholder: 'YYYY-MM-DD' },
          { key: 'tglPemberitahuanPutusan', label: 'Tgl Pemberitahuan Putusan', type: 'text', placeholder: 'YYYY-MM-DD' },
          { key: 'statusAsli', label: 'Status Kasasi', type: 'text', full: true, placeholder: 'Contoh: Pemberitahuan Putusan Kasasi' },
        ],
      },
    ],
    PK: [
      {
        title: '1. Pendaftaran & Pemohon PK',
        fields: [
          { key: 'pemohonAsli', label: 'Pemohon PK', type: 'text', full: true, placeholder: 'Nama Pemohon PK' },
          { key: 'tglAktaPk', label: 'Tgl Akta PK', type: 'text', placeholder: 'YYYY-MM-DD' },
          { key: 'tglPemberitahuanPernyataan', label: 'Tgl Pemberitahuan Permohonan PK', type: 'text', placeholder: 'YYYY-MM-DD' },
        ],
      },
      {
        title: '2. Memori, Kontra Memori, Novum & Kirim',
        fields: [
          { key: 'tglTerimaMemori', label: 'Tgl Tanda Terima Memori PK', type: 'text', placeholder: 'YYYY-MM-DD' },
          { key: 'tglPemberitahuanMemori', label: 'Tgl Pemberitahuan Memori PK', type: 'text', placeholder: 'YYYY-MM-DD' },
          { key: 'tglTerimaKontraMemori', label: 'Tgl Tanda Terima Kontra Memori PK', type: 'text', placeholder: 'YYYY-MM-DD' },
          { key: 'tglPemberitahuanKontraMemori', label: 'Tgl Pemberitahuan Kontra Memori PK', type: 'text', placeholder: 'YYYY-MM-DD' },
          { key: 'tglSumpahNovum', label: 'Tgl Sumpah Novum (jika ada)', type: 'text', placeholder: 'YYYY-MM-DD atau -' },
          { key: 'tglKirimBerkas', label: 'Tgl Pengiriman Berkas PK', type: 'text', placeholder: 'YYYY-MM-DD' },
        ],
      },
      {
        title: '3. Putusan, Pengembalian & Arsip PK',
        fields: [
          { key: 'noPerkaraUpaya', label: 'Nomor Putusan PK', type: 'text', placeholder: 'Contoh: XXX PK/TUN/TAHUN' },
          { key: 'tglPutusan', label: 'Tgl Putusan PK', type: 'text', placeholder: 'YYYY-MM-DD' },
          { key: 'tglTerimaKembali', label: 'Tgl Penerimaan Berkas PK', type: 'text', placeholder: 'YYYY-MM-DD' },
          { key: 'tglPemberitahuanPutusan', label: 'Tgl Pemberitahuan Putusan PK', type: 'text', placeholder: 'YYYY-MM-DD' },
          { key: 'tglPengarsipan', label: 'Tgl Pengarsipan PK', type: 'text', placeholder: 'YYYY-MM-DD' },
          { key: 'statusAsli', label: 'Status PK', type: 'text', placeholder: 'Contoh: Pemberitahuan Putusan PK' },
        ],
      },
    ],
    Eksekusi: [
      {
        title: '1. Klasifikasi & BHT',
        fields: [
          { key: 'jenisPerkara', label: 'Jenis Perkara (mis. Tanah / KIP)', type: 'text', placeholder: 'Tanah atau KIP' },
          { key: 'tglSkBht', label: 'Tgl Surat Keterangan BHT', type: 'text', placeholder: 'YYYY-MM-DD' },
          { key: 'tglPemberitahuanBht', label: 'Tgl Pemberitahuan Putusan BHT', type: 'text', placeholder: 'YYYY-MM-DD' },
        ],
      },
      {
        title: '2. Permohonan & Penetapan Eksekusi',
        fields: [
          { key: 'tglPermohonan', label: 'Tgl Permohonan Eksekusi', type: 'text', placeholder: 'YYYY-MM-DD' },
          { key: 'tglPanggilan', label: 'Tgl Panggilan ke Para Pihak', type: 'text', placeholder: 'YYYY-MM-DD atau multi-baris' },
          { key: 'tglPenetapan', label: 'Tgl Penetapan Eksekusi', type: 'text', placeholder: 'YYYY-MM-DD' },
          { key: 'tglTeguran', label: 'Tgl Teguran', type: 'text', placeholder: 'YYYY-MM-DD atau -' },
        ],
      },
      {
        title: '3. Media Massa, Presiden/DPR & Keterangan',
        fields: [
          { key: 'tglPenetapanMedia', label: 'Tgl Penetapan Pengumuman Media', type: 'text', placeholder: 'YYYY-MM-DD atau -' },
          { key: 'tglPengumumanMedia', label: 'Tgl Pengumuman Media Massa', type: 'text', placeholder: 'YYYY-MM-DD atau -' },
          { key: 'tglSuratPresidenDpr', label: 'Tgl Surat Ketua ke Presiden/DPR', type: 'text', placeholder: 'YYYY-MM-DD atau -' },
          { key: 'statusAsli', label: 'Status Akhir Eksekusi (Selesai hanya bila eksplisit)', type: 'text', placeholder: 'Selesai / Dalam Proses' },
        ],
      },
    ],
  };

  // =========================================================================
  // KONFIGURASI DEFAULT HEADER & FOOTER (BRANDING)
  // =========================================================================
  var BRANDING_STORAGE_KEY = 'ptun_branding_settings';
  var DEFAULT_BRANDING = {
    brandTitle: 'PTUN.PLG',
    brandSub: 'Kertas Kerja Perkara',
    logoUrl: '',
    headerTitle: 'Dasbor Kertas Kerja Perkara',
    headerSubtitle: 'Ringkasan eksekutif perkara Banding, Kasasi, PK & Eksekusi — PTUN Palembang.',
    showAdminGreeting: true,
    showGlobalSearch: true,
    footerLeft: '© 2026 Pengadilan Tata Usaha Negara Palembang (PTUN.PLG) — Sistem Monitoring Kertas Kerja Perkara',
    footerRight: '',
    footerLinkLabel: '',
    footerLinkUrl: '',
    showFooter: true,
  };

  // =========================================================================
  // STATE APLIKASI
  // =========================================================================
  var allCases = [];
  var serverModeArsip = 'tunggal'; // 'tunggal' | 'per_tahun'
  var serverYearFiles = [];
  var serverLegacyRowCount = 0;
  var branding = loadLocalBranding();
  var isPreviewOverride = false;
  var lastSourceLabel = 'Pratinjau Lokal';
  var lastSyncText = '';
  var activeView = 'dashboard'; // 'dashboard' | 'cases' | 'carryover' | 'qc' | 'audit'
  var activeYearFilter = 'ALL';
  var activeCarryoverYear = null;
  var activeCarryoverStatus = 'unsettled'; // 'unsettled' (default) | 'settled' | 'all'
  var activeCarryoverStage = 'ALL';
  var carryoverSearchQuery = '';
  var altCarryoverJumpYear = null;
  var activeTrendYear = (window.APP_CONFIG && window.APP_CONFIG.DEFAULT_YEAR) || 2026;
  var activeStageFilter = 'ALL';
  var activeStatusFilter = 'ALL';
  var searchQuery = '';
  var activeSortKey = null; // B-05: kunci sortir tabel Semua Perkara
  var activeSortDir = 1; // 1 = naik, -1 = turun
  var dataLoadState = 'loading'; // B-09: 'loading' | 'ready' | 'error'
  var dataLoadError = '';
  var doughnutMode = 'stage'; // 'stage' (default 4 warna seperti referensi) | 'status'
  var sesiStatus = 'publik'; // 'publik' | 'memeriksa' | 'terverifikasi' | 'belum-terverifikasi'
  var tablePage = 1;
  var TABLE_PAGE_SIZE = 25;
  var metricsCache = { sumber: null, hasil: {} };

  var currentModalCase = null;
  var editingCase = null;
  var deletingCase = null;
  var pendingImportResult = null;
  var pendingImportFileName = '';
  var peringatanImporSistem = []; // SYS-02/03: peringatan impor menunggu konfirmasi
  var hasilPencocokanTk1 = null; // SYS-01: hasil pencocokan TK1 (read-only)
  var recordsTk1Terakhir = null; // SYS-01: record TK1 untuk hitung ulang saat data berubah
  var konfirmasiFormPerkara = null; // SYS-02: pilihan nomor yang sudah dikonfirmasi admin
  var logAuditTerakhir = null; // SYS-08: log audit yang sudah dimuat (filter riwayat per perkara di klien)
  var diffImporTerakhir = null; // SYS-08: diff impor yang sedang ditampilkan, belum ditulis
  var snapshotImporTerakhir = null; // SYS-08: tanda tangan diff snapshot yang sudah diunduh
  // SYS-08 P2-4: kunci idempotensi impor STABIL per konteks impor
  // (mode + tahun tujuan + tahapan + isi file). Kunci disimpan di
  // sessionStorage agar retry sesudah timeout DAN sesudah reload halaman
  // (file yang sama dipilih lagi) memakai kunci yang sama, sehingga
  // server mengenali impor yang mungkin sudah diterapkan dan tidak
  // menerapkannya dua kali. Konteks dihitung dari JSON stabil (urutan
  // kunci objek tidak berpengaruh). Kunci hanya diganti bila konteks
  // berubah secara sah, dan hanya direset sesudah sukses terkonfirmasi
  // atau galat definitif server sebelum mutasi (lihat
  // galatImporBolehResetKunci). Timeout/gangguan jaringan TIDAK mereset.
  // Menutup modal tidak meresetnya. sessionStorage (bukan localStorage)
  // agar kunci tidak hidup lebih lama dari sesi tab.
  var KUNCI_IDEMPOTENSI_STORAGE = 'kertasKerja.kunciIdempotensiImpor.v1';
  var kunciIdempotensiImpor = null;
  function stringifyStabilImpor(v) {
    if (v === null || v === undefined) return 'null';
    if (Array.isArray(v)) {
      return '[' + v.map(function (x) { return stringifyStabilImpor(x); }).join(',') + ']';
    }
    if (typeof v === 'object') {
      var bagian = [];
      Object.keys(v).sort().forEach(function (k) {
        if (v[k] === undefined || typeof v[k] === 'function') return;
        bagian.push(JSON.stringify(k) + ':' + stringifyStabilImpor(v[k]));
      });
      return '{' + bagian.join(',') + '}';
    }
    return JSON.stringify(v);
  }
  function muatKunciIdempotensiImpor() {
    if (kunciIdempotensiImpor) return kunciIdempotensiImpor;
    try {
      if (typeof sessionStorage !== 'undefined' && sessionStorage) {
        var mentah = sessionStorage.getItem(KUNCI_IDEMPOTENSI_STORAGE);
        if (mentah) {
          var obj = JSON.parse(mentah);
          if (obj && obj.konteks && obj.kunci) kunciIdempotensiImpor = obj;
        }
      }
    } catch (e) { /* sessionStorage tidak tersedia: pakai memori saja */ }
    return kunciIdempotensiImpor;
  }
  function simpanKunciIdempotensiImpor() {
    try {
      if (typeof sessionStorage !== 'undefined' && sessionStorage) {
        if (kunciIdempotensiImpor) {
          sessionStorage.setItem(KUNCI_IDEMPOTENSI_STORAGE,
            JSON.stringify(kunciIdempotensiImpor));
        } else {
          sessionStorage.removeItem(KUNCI_IDEMPOTENSI_STORAGE);
        }
      }
    } catch (e) { /* abaikan: kunci memori tetap dipakai sesi ini */ }
  }
  function kunciIdempotensiImporStabil(mode, targetYear, stages, kasusImpor) {
    var teksKasus = '';
    try { teksKasus = stringifyStabilImpor(kasusImpor || []); } catch (e) { teksKasus = ''; }
    var hash = 5381;
    var hash2 = 2166136261;
    for (var i = 0; i < teksKasus.length; i++) {
      var kode = teksKasus.charCodeAt(i);
      hash = ((hash << 5) + hash + kode) >>> 0;
      hash2 = ((hash2 ^ kode) * 16777619) >>> 0;
    }
    var konteks = [mode, targetYear, (stages || []).slice().sort().join(','),
      (kasusImpor || []).length, hash.toString(36), hash2.toString(36)].join('|');
    muatKunciIdempotensiImpor();
    if (!kunciIdempotensiImpor || kunciIdempotensiImpor.konteks !== konteks) {
      kunciIdempotensiImpor = {
        konteks: konteks,
        kunci: 'impor-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10),
      };
      simpanKunciIdempotensiImpor();
    }
    return kunciIdempotensiImpor.kunci;
  }
  function resetKunciIdempotensiImpor() {
    kunciIdempotensiImpor = null;
    simpanKunciIdempotensiImpor();
  }
  // Galat yang BOLEH mereset kunci: server menjawab definitif bahwa
  // permintaan ini ditolak sebelum mutasi data (validasi/duplikat/
  // cadangan gagal), atau backend menandai fields.amanUlang untuk batch
  // GAGAL sebelum commit. Timeout/jaringan (NETWORK_ERROR), SERVER_BUSY,
  // CONFLICT, FORBIDDEN, dan galat sesi TIDAK mereset: percobaan
  // sebelumnya mungkin sudah diterapkan server, jadi kunci yang sama
  // harus dipertahankan agar retry dikenali sebagai duplikat idempoten.
  function galatImporBolehResetKunci(err) {
    if (err && err.fields && err.fields.amanUlang === true) return true;
    var code = String((err && err.code) || '').toUpperCase();
    return code === 'VALIDATION' || code === 'DUPLICATE' || code === 'BACKUP_FAILED' ||
      code === 'VARIAN_NOMOR' || code === 'NOMOR_TIDAK_VALID' ||
      code === 'STATUS_TIDAK_DIKENAL' || code === 'TONGAK_BELUM_LENGKAP' ||
      code === 'KRONOLOGI_TIDAK_VALID';
  }

  var chartMiniMonthly = null;
  var chartDoughnut = null;
  var chartAreaTrend = null;

  // =========================================================================
  // UTILITAS
  // =========================================================================
  function escapeHtml(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatNumberID(num, decimals) {
    var dec = decimals === undefined ? 1 : decimals;
    if (num === null || num === undefined || isNaN(num)) return '-';
    return num.toFixed(dec).replace('.', ',');
  }

  function initialsOf(name) {
    var parts = String(name || 'PB').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'PB';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }

  function showToast(message, type) {
    var container = document.getElementById('toastContainer');
    var toast = document.createElement('div');
    var cls = type === 'error'
      ? 'bg-[#F05A4A] text-white border-rose-200'
      : type === 'warning'
      ? 'bg-amber-600 text-white border-amber-200'
      : 'bg-[#0B1F3A] text-white border-[#0FA4A4]';
    toast.className = 'flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border-l-4 text-xs font-medium transition-all duration-300 ' + cls;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(function () {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      setTimeout(function () { toast.remove(); }, 300);
    }, 3800);
  }

  function refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }

  // Tunda render pencarian sampai pengguna berhenti mengetik sebentar.
  function debounce(fn, jedaMs) {
    var timer = null;
    return function () {
      var konteks = this;
      var args = arguments;
      clearTimeout(timer);
      timer = setTimeout(function () { fn.apply(konteks, args); }, jedaMs || 250);
    };
  }

  // Metrik yang sama dalam satu siklus render dihitung sekali saja.
  // Cache dibuang otomatis saat array allCases diganti data baru.
  function hitungMetrik(cases, trendYear) {
    if (metricsCache.sumber !== allCases) metricsCache = { sumber: allCases, hasil: {} };
    var kunci = [cases.length, activeYearFilter, activeStatusFilter, trendYear,
      window.Analytics.getTodayIsoLocal(), // aging tidak basi lewat tengah malam
      cases.length ? cases[0].id : '', cases.length ? cases[cases.length - 1].id : ''].join('|');
    if (!metricsCache.hasil[kunci]) {
      metricsCache.hasil[kunci] = window.Analytics.computeMetrics(cases, trendYear);
    }
    return metricsCache.hasil[kunci];
  }

  // Pengelola modal bersama: fokus awal, Escape, dan kembalikan fokus.
  var modalPemicu = {};
  var modalTerbuka = [];
  function bukaModal(id, pemilihFokus) {
    var modal = document.getElementById(id);
    if (!modal) return;
    if (modalTerbuka.indexOf(id) === -1) modalPemicu[id] = document.activeElement;
    modal.classList.remove('hidden');
    if (id !== 'loginModal') modal.classList.add('flex');
    if (modalTerbuka.indexOf(id) === -1) modalTerbuka.push(id);
    setTimeout(function () {
      var tujuan = pemilihFokus ? modal.querySelector(pemilihFokus) : null;
      if (!tujuan) tujuan = modal.querySelector('[data-autofocus], input:not([type="hidden"]), select, textarea, button:not([disabled])');
      if (tujuan) tujuan.focus();
    }, 30);
  }
  function tutupModal(id) {
    var modal = document.getElementById(id);
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    modalTerbuka = modalTerbuka.filter(function (x) { return x !== id; });
    var pemicu = modalPemicu[id];
    delete modalPemicu[id];
    if (pemicu && document.contains(pemicu) && typeof pemicu.focus === 'function') pemicu.focus();
  }
  function modalTeratas() {
    for (var i = modalTerbuka.length - 1; i >= 0; i--) {
      var el = document.getElementById(modalTerbuka[i]);
      if (el && !el.classList.contains('hidden')) return el;
    }
    return null;
  }

  function isAdmin() {
    return !!(window.API.getToken() && window.API.getUser());
  }

  // SYS-04: selaraskan status Eksekusi baris masuk (backend/impor/pratinjau)
  // tanpa mengubah data sumber. Penetapan saja tidak otomatis selesai.
  function normalisasiKasusMasuk(cases) {
    if (window.Sistem && typeof window.Sistem.terapkanAturanEksekusi === 'function') {
      return window.Sistem.terapkanAturanEksekusi(cases || []);
    }
    return cases || [];
  }

  // Gerbang P0: aksi admin tidak boleh jalan di Mode Publik.
  function requireAdmin(aksi) {
    if (isAdmin()) return true;
    showToast('Masuk sebagai Admin terlebih dahulu untuk ' + aksi + '.', 'warning');
    openLoginModal();
    return false;
  }

  // P1: pratinjau lokal Excel hanya-baca. Sinkronisasi/edit/hapus tidak
  // boleh berjalan dari data pratinjau karena diff/snapshot akan
  // dihitung dari keadaan yang bukan server (baris server di luar
  // pratinjau bisa terhapus tanpa tampil Hapus pada mode Ganti Isi).
  function gerbangTulisPreview(aksi) {
    var hasil = window.Sistem
      ? window.Sistem.bolehTulisDariDataTermuat({ isPreviewOverride: isPreviewOverride })
      : { boleh: !isPreviewOverride, alasan: 'Segarkan data server terlebih dahulu.' };
    if (hasil.boleh) return true;
    showToast('Tidak bisa ' + aksi + ' dari pratinjau lokal. ' + hasil.alasan, 'warning');
    return false;
  }

  // Sandi sementara wajib ganti (kontrak backend Bima): login dan auth.me
  // dapat membawa user.wajibGantiSandi, dan aksi tulis ditolak backend
  // dengan kode PASSWORD_CHANGE_REQUIRED. Pengguna tetap boleh melihat
  // dashboard dan keluar, hanya mengubah data yang menunggu ganti sandi.
  var PESAN_WAJIB_GANTI_SANDI = 'Kata sandi sementara Anda wajib diganti terlebih dahulu. ' +
    'Anda tetap bisa melihat dashboard, tetapi belum bisa mengubah data. ' +
    'Silakan buat kata sandi baru pada form Ganti Sandi ini.';

  function wajibGantiSandi() {
    var user = window.API.getUser();
    if (!user) return false;
    return user.wajibGantiSandi === true || user.wajibGantiSandi === 1 ||
      String(user.wajibGantiSandi).toLowerCase() === 'true';
  }

  function perbaruiBannerWajibGantiSandi() {
    var banner = document.getElementById('wajibGantiSandiBanner');
    if (banner) banner.classList.toggle('hidden', !(isAdmin() && wajibGantiSandi()));
  }

  function bukaFormGantiSandi(pesan) {
    if (!isAdmin()) return;
    openAdminModal('sandi');
    showFormMsg(document.getElementById('cpMessage'), 'warning', pesan || PESAN_WAJIB_GANTI_SANDI);
    var lama = document.getElementById('cpOld');
    if (lama) lama.focus();
  }

  function arahkanWajibGantiSandi(pesan) {
    updateAuthUI();
    showToast(pesan || PESAN_WAJIB_GANTI_SANDI, 'warning');
    bukaFormGantiSandi(pesan);
  }

  // Tampilkan URL GAS termasker: host + 6 karakter terakhir ID deployment.
  function maskGasUrl(url) {
    var u = String(url || '').trim();
    if (!u) return 'belum terhubung';
    var host = '';
    var tail = '';
    try {
      var parsed = new URL(u);
      host = parsed.host;
      var seg = parsed.pathname.split('/').filter(Boolean);
      var idSeg = seg.length >= 2 ? seg[seg.length - 2] : (seg[0] || '');
      tail = idSeg.slice(-6);
    } catch (e) {
      var m = u.match(/^https?:\/\/([^/]+)\/(.+)$/i);
      if (!m) return 'URL tersimpan (termasker)';
      host = m[1];
      tail = m[2].replace(/\/exec.*$/i, '').slice(-6);
    }
    return host + '/\u2026' + tail + '/exec';
  }

  // =========================================================================
  // PENGATURAN BRANDING HEADER & FOOTER (LOCALSTORAGE + GOOGLE SHEETS)
  // =========================================================================
  // Hanya skema http/https dengan host yang sah yang boleh menjadi href/src.
  // Skema berbahaya dari data server (javascript:, data:, dan sejenisnya)
  // tidak pernah lolos menjadi tautan yang bisa diklik.
  function isValidHttpUrl(url) {
    var clean = String(url || '').trim();
    if (!clean) return false;
    try {
      var parsed = new URL(clean);
      return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && !!parsed.hostname;
    } catch (e) {
      return false;
    }
  }

  // Kontrak cek bentrok update (kompatibel mundur):
  // server boleh mengirim versi/hash baris pada tiap perkara dengan nama
  // versiBaris, hashBaris, rowVersion, rowHash, atau _versiBaris.
  // Frontend menyimpannya apa adanya di objek perkara dan mengirim kembali
  // sebagai versiBaris (plus nama aslinya bila berbeda) saat update.
  // Backend lama yang tidak mengirim field ini tetap bekerja seperti biasa.
  var FIELD_VERSI_BARIS = ['versiBaris', 'hashBaris', 'rowVersion', 'rowHash', '_versiBaris'];
  function ambilVersiBaris(c) {
    if (!c || typeof c !== 'object') return null;
    for (var i = 0; i < FIELD_VERSI_BARIS.length; i++) {
      var v = c[FIELD_VERSI_BARIS[i]];
      if (v !== undefined && v !== null && String(v) !== '') {
        return { nama: FIELD_VERSI_BARIS[i], nilai: v };
      }
    }
    return null;
  }
  // P2-3: payload hapus membawa versiBaris baris yang dibuka admin,
  // sama seperti update, agar backend menolak hapus basi (CONFLICT)
  // bila baris berubah sesudah daftar dimuat. Baris tanpa versi (backend
  // lama) tetap dikirim tanpa field itu demi kompatibilitas.
  function buatPayloadHapusPerkara(c, sumberHapus, alasanHapus, ringkasanHapus) {
    var payload = {
      id: c.id,
      stage: c.stage,
      noPerkara: c.noPerkara,
      tahunBuku: c.tahunBuku,
      sumberVerifikasi: sumberHapus,
      alasanHapus: alasanHapus,
      ringkasanPerubahan: ringkasanHapus,
    };
    var versi = ambilVersiBaris(c);
    if (versi) {
      payload.versiBaris = versi.nilai;
      if (versi.nama !== 'versiBaris') payload[versi.nama] = versi.nilai;
    }
    return payload;
  }
  function apakahGalatBentrok(err) {
    var code = String((err && err.code) || '').toUpperCase();
    if (['CONFLICT', 'VERSION_CONFLICT', 'ROW_CONFLICT', 'BENTROK', 'DATA_BENTROK', 'STALE_DATA', 'VERSI_BENTROK'].indexOf(code) !== -1) return true;
    var msg = String((err && err.message) || '').toLowerCase();
    return msg.indexOf('bentrok') !== -1 ||
      msg.indexOf('sudah diubah') !== -1 ||
      msg.indexOf('versi data') !== -1 ||
      msg.indexOf('data terbaru') !== -1 && msg.indexOf('muat ulang') !== -1;
  }

  function sanitizeBranding(obj) {
    var src = obj && typeof obj === 'object' ? obj : {};
    return {
      brandTitle: String(src.brandTitle !== undefined && src.brandTitle !== null ? src.brandTitle : DEFAULT_BRANDING.brandTitle).trim().slice(0, 60) || DEFAULT_BRANDING.brandTitle,
      brandSub: String(src.brandSub !== undefined && src.brandSub !== null ? src.brandSub : DEFAULT_BRANDING.brandSub).trim().slice(0, 80),
      logoUrl: String(src.logoUrl !== undefined && src.logoUrl !== null ? src.logoUrl : DEFAULT_BRANDING.logoUrl).trim().slice(0, 300),
      headerTitle: String(src.headerTitle !== undefined && src.headerTitle !== null ? src.headerTitle : DEFAULT_BRANDING.headerTitle).trim().slice(0, 120) || DEFAULT_BRANDING.headerTitle,
      headerSubtitle: String(src.headerSubtitle !== undefined && src.headerSubtitle !== null ? src.headerSubtitle : DEFAULT_BRANDING.headerSubtitle).trim().slice(0, 200),
      showAdminGreeting: src.showAdminGreeting === undefined ? DEFAULT_BRANDING.showAdminGreeting : !!src.showAdminGreeting,
      showGlobalSearch: src.showGlobalSearch === undefined ? DEFAULT_BRANDING.showGlobalSearch : !!src.showGlobalSearch,
      footerLeft: String(src.footerLeft !== undefined && src.footerLeft !== null ? src.footerLeft : DEFAULT_BRANDING.footerLeft).trim().slice(0, 220),
      footerRight: String(src.footerRight !== undefined && src.footerRight !== null ? src.footerRight : DEFAULT_BRANDING.footerRight).trim().slice(0, 160),
      footerLinkLabel: String(src.footerLinkLabel !== undefined && src.footerLinkLabel !== null ? src.footerLinkLabel : DEFAULT_BRANDING.footerLinkLabel).trim().slice(0, 60),
      footerLinkUrl: String(src.footerLinkUrl !== undefined && src.footerLinkUrl !== null ? src.footerLinkUrl : DEFAULT_BRANDING.footerLinkUrl).trim().slice(0, 300),
      showFooter: src.showFooter === undefined ? DEFAULT_BRANDING.showFooter : !!src.showFooter,
    };
  }

  function loadLocalBranding() {
    try {
      var raw = localStorage.getItem(BRANDING_STORAGE_KEY);
      if (raw) return sanitizeBranding(JSON.parse(raw));
    } catch (e) { /* ignore */ }
    return sanitizeBranding(DEFAULT_BRANDING);
  }

  function saveLocalBranding(obj) {
    try {
      localStorage.setItem(BRANDING_STORAGE_KEY, JSON.stringify(obj));
    } catch (e) { /* ignore */ }
  }

  function applyLogoElement(wrapEl, iconWrapEl, imgEl, url) {
    var clean = String(url || '').trim();
    var seq = 0;
    if (imgEl) {
      seq = Number(imgEl.dataset.logoSeq || 0) + 1;
      imgEl.dataset.logoSeq = String(seq);
    }

    function showCustom() {
      if (iconWrapEl) iconWrapEl.classList.add('hidden');
      if (imgEl) imgEl.classList.remove('hidden');
      if (wrapEl) wrapEl.classList.add('has-custom-logo');
    }

    function showFallback() {
      if (imgEl) {
        imgEl.onload = null;
        imgEl.onerror = null;
        imgEl.classList.add('hidden');
        imgEl.removeAttribute('src');
      }
      if (iconWrapEl) iconWrapEl.classList.remove('hidden');
      if (wrapEl) wrapEl.classList.remove('has-custom-logo');
    }

    if (isValidHttpUrl(clean) && imgEl) {
      imgEl.onload = function () {
        if (Number(imgEl.dataset.logoSeq || 0) !== seq) return;
        showCustom();
      };
      imgEl.onerror = function () {
        if (Number(imgEl.dataset.logoSeq || 0) !== seq) return;
        showFallback();
      };
      imgEl.src = clean;
      if (imgEl.complete && imgEl.naturalWidth > 0) {
        showCustom();
      }
    } else {
      showFallback();
    }
  }

  function getAutoFooterSyncText() {
    if (window.API.isLiveMode() && !isPreviewOverride) {
      return 'Google Sheets langsung' + (lastSyncText ? ' • Sinkron: ' + lastSyncText : '');
    }
    if (isPreviewOverride) {
      return 'Pratinjau berkas lokal: ' + lastSourceLabel;
    }
    return 'Mode Data Contoh Anonim • Google Sheets REST API v2.0';
  }

  function applyBrandingUI() {
    var b = branding || DEFAULT_BRANDING;

    // 1. Brand Sidebar
    var sbTitle = document.getElementById('sidebarBrandTitle');
    var sbSub = document.getElementById('sidebarBrandSub');
    if (sbTitle) sbTitle.textContent = b.brandTitle;
    if (sbSub) {
      sbSub.textContent = b.brandSub;
      sbSub.classList.toggle('hidden', !b.brandSub);
    }
    applyLogoElement(
      document.getElementById('sidebarLogoWrap'),
      document.getElementById('sidebarLogoIconWrap'),
      document.getElementById('sidebarLogoImg'),
      b.logoUrl
    );
    applyLogoElement(
      document.getElementById('loginHeroLogoWrap'),
      document.getElementById('loginHeroLogoIconWrap'),
      document.getElementById('loginHeroLogoImg'),
      b.logoUrl
    );
    var loginHeroTitle = document.getElementById('loginHeroBrandTitle');
    var loginHeroSub = document.getElementById('loginHeroBrandSub');
    if (loginHeroTitle) loginHeroTitle.textContent = b.brandTitle;
    if (loginHeroSub) {
      loginHeroSub.textContent = b.brandSub;
      loginHeroSub.classList.toggle('hidden', !b.brandSub);
    }

    // 2. Top Utility Bar (Global Search)
    var gSearchWrap = document.getElementById('globalSearchWrap');
    if (gSearchWrap) gSearchWrap.classList.toggle('hidden', !b.showGlobalSearch);

    // 3. Header Dashboard (Judul & Subjudul)
    var greeting = document.getElementById('greetingHeading');
    var greetingSub = document.getElementById('greetingSub');
    var logged = isAdmin();
    var user = window.API.getUser();
    if (greeting) {
      if (logged && user && b.showAdminGreeting) {
        greeting.textContent = 'Selamat datang, ' + (user.nama || user.username || 'Administrator');
      } else {
        greeting.textContent = b.headerTitle;
      }
    }
    if (greetingSub) {
      greetingSub.textContent = b.headerSubtitle;
      greetingSub.classList.toggle('hidden', !b.headerSubtitle);
    }
    document.title = b.headerTitle + ' — ' + b.brandTitle;

    // 4. Footer Aplikasi
    var footerEl = document.getElementById('appFooter');
    var footerLeftEl = document.getElementById('footerLeftText');
    var footerLinkA = document.getElementById('footerLinkAnchor');
    var footerLinkTxt = document.getElementById('footerLinkText');
    var footerRightEl = document.getElementById('footerSyncInfo');

    if (footerEl) footerEl.classList.toggle('hidden', !b.showFooter);
    if (footerLeftEl) footerLeftEl.textContent = b.footerLeft;
    if (footerLinkA && footerLinkTxt) {
      if (b.footerLinkLabel && isValidHttpUrl(b.footerLinkUrl)) {
        footerLinkTxt.textContent = b.footerLinkLabel;
        footerLinkA.href = b.footerLinkUrl;
        footerLinkA.classList.remove('hidden');
      } else {
        footerLinkA.classList.add('hidden');
        footerLinkA.href = '#';
      }
    }
    if (footerRightEl) {
      footerRightEl.textContent = b.footerRight || getAutoFooterSyncText();
    }
  }

  function syncBrandingFromServer(serverBranding) {
    if (!serverBranding || typeof serverBranding !== 'object') return;
    branding = sanitizeBranding(serverBranding);
    saveLocalBranding(branding);
    applyBrandingUI();
  }

  function getCasesForYearFilter() {
    var base = allCases;
    if (activeYearFilter !== 'ALL') {
      var targetY = Number(activeYearFilter);
      base = base.filter(function (c) {
        return window.Analytics.isInYearWorkload(c, targetY);
      });
    }
    return base;
  }

  function getDefaultCarryoverYear() {
    var years = window.Analytics.getAvailableWorkloadYears(allCases);
    var curY = new Date().getFullYear();
    if (window.Analytics.computeCarryoverSummary(allCases, curY).unsettled.length > 0) {
      return curY;
    }
    for (var i = 0; i < years.length; i++) {
      if (window.Analytics.computeCarryoverSummary(allCases, years[i]).all.length > 0) {
        return years[i];
      }
    }
    return years[0] || curY;
  }

  function getEffectiveCarryoverYear() {
    if (activeYearFilter !== 'ALL') return Number(activeYearFilter);
    if (activeCarryoverYear !== null && !isNaN(Number(activeCarryoverYear))) return Number(activeCarryoverYear);
    return getDefaultCarryoverYear();
  }

  function getDashboardScopedCases() {
    var base = getCasesForYearFilter();
    if (activeStatusFilter !== 'ALL') {
      base = base.filter(function (c) { return c.status === activeStatusFilter; });
    }
    return base;
  }

  // SYS-06: satu pintu label cakupan agar Dasbor, Semua Perkara, Sisa
  // Tahun Lalu, Audit & QC, Pencocokan TK1, cetak (label ikut tercetak),
  // dan ekspor CSV memakai definisi tahun yang sama dan dinamis.
  function labelCakupanAktif(casesFilter) {
    if (!window.Sistem || !window.Sistem.labelCakupan) return null;
    var unik = {};
    (casesFilter || []).forEach(function (c) {
      var k = window.Sistem.kunciNomor(c.noPerkara);
      if (k) unik[k] = true;
    });
    return window.Sistem.labelCakupan(allCases, {
      filterTahun: activeYearFilter,
      jumlahBarisFilter: (casesFilter || []).length,
      jumlahNomorUnikFilter: Object.keys(unik).length,
    });
  }
  function isiDefinisiTahun() {
    if (!window.Sistem || !window.Sistem.definisiTahun) return;
    var html = window.Sistem.definisiTahun().map(function (d) {
      return '<p><strong class="text-[#10203A]">' + escapeHtml(d.istilah) + ':</strong> ' +
        escapeHtml(d.penjelasan) + '</p>';
    }).join('');
    document.querySelectorAll('.definisi-tahun-isi').forEach(function (el) {
      el.innerHTML = html;
    });
  }

  // =========================================================================
  // NAVIGASI SPA & SIDEBAR DRAWER
  // =========================================================================
  function openMobileSidebar() {
    document.getElementById('appSidebar').classList.remove('-translate-x-full');
    document.getElementById('mobileSidebarBackdrop').classList.remove('hidden');
  }

  function closeMobileSidebar() {
    document.getElementById('appSidebar').classList.add('-translate-x-full');
    document.getElementById('mobileSidebarBackdrop').classList.add('hidden');
  }

  function switchView(viewName, stageOpt) {
    // SYS-01: Pencocokan TK1 khusus admin; publik tidak bisa membuka view
    // ini walaupun memanggil navigasinya secara paksa.
    if (viewName === 'pencocokan' && !requireAdmin('membuka Pencocokan TK1')) {
      viewName = 'dashboard';
    }
    activeView = viewName;
    if (viewName === 'cases' && stageOpt !== undefined) {
      activeStageFilter = stageOpt;
    }

    ['dashboard', 'cases', 'carryover', 'qc', 'audit', 'pencocokan'].forEach(function (v) {
      var el = document.getElementById('view-' + v);
      if (el) el.classList.toggle('hidden', v !== viewName);
    });

    // Update highlight tombol sidebar
    document.querySelectorAll('#appSidebar [data-nav-view]').forEach(function (btn) {
      var bv = btn.getAttribute('data-nav-view');
      var bs = btn.getAttribute('data-nav-stage');
      var isAct = (bv === viewName) && (bv !== 'cases' || bs === activeStageFilter);
      btn.classList.toggle('active', isAct);
    });

    if (viewName === 'cases') {
      var titleMap = {
        ALL: 'Semua Data Perkara',
        Banding: 'Data Perkara Banding',
        Kasasi: 'Data Perkara Kasasi',
        PK: 'Data Perkara Peninjauan Kembali (PK)',
        Eksekusi: 'Data Perkara Eksekusi',
      };
      document.getElementById('casesViewTitle').textContent = titleMap[activeStageFilter] || 'Eksplorasi Data Perkara';
      updateStageTabsUI();
      renderTable();
    } else if (viewName === 'carryover') {
      renderCarryoverWorkspace();
    } else if (viewName === 'dashboard') {
      refreshDashboard();
    } else if (viewName === 'qc') {
      renderQcWorkspace();
    } else if (viewName === 'audit') {
      renderAuditWorkspace();
    } else if (viewName === 'pencocokan') {
      renderPencocokanTk1();
    }

    closeMobileSidebar();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    refreshIcons();
  }

  // =========================================================================
  // STATUS KONEKSI & AUTH UI
  // =========================================================================
  function updateConnectionUI() {
    var live = window.API.isLiveMode();
    var dot = document.getElementById('connDot');
    var txt = document.getElementById('connText');
    var btn = document.getElementById('btnConnBadge');
    var latTxt = document.getElementById('tableLatencyText');
    var footerInfo = document.getElementById('footerSyncInfo');
    var resetBtn = document.getElementById('btnResetPreview');

    var promoDot = document.getElementById('sidebarPromoDot');
    var promoTitle = document.getElementById('sidebarPromoTitle');
    var promoDesc = document.getElementById('sidebarPromoDesc');
    var promoBtnText = document.getElementById('sidebarPromoBtnText');

    if (live && !isPreviewOverride) {
      var meta = window.API.getLastMeta();
      var msInfo = meta.ms != null ? meta.ms + ' ms' + (meta.cached ? ' (cache)' : '') : 'aktif';
      dot.className = 'w-2 h-2 rounded-full bg-emerald-500';
      txt.textContent = window.API.hasOverrideUrl() ? 'Google Sheets langsung • backend pengganti' : 'Google Sheets langsung';
      btn.className = 'no-print inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors cursor-pointer';
      latTxt.textContent = 'Tersambung Live ke Google Sheets • ' + msInfo;
      footerInfo.textContent = (branding && branding.footerRight) ? branding.footerRight : getAutoFooterSyncText();

      promoDot.className = 'w-2 h-2 rounded-full bg-emerald-300';
      promoTitle.textContent = 'Google Sheets Live';
      promoDesc.textContent = 'Database aktif (' + allCases.length + ' baris tahapan • ' + msInfo + ').' + (window.API.hasOverrideUrl() ? ' Perhatian: memakai backend override dari browser ini.' : ' Kelola koneksi & cache server.');
      promoBtnText.textContent = 'Pengaturan Server';
    } else if (isPreviewOverride) {
      dot.className = 'w-2 h-2 rounded-full bg-sky-500';
      txt.textContent = 'Pratinjau berkas Excel';
      btn.className = 'no-print inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 text-sky-700 border border-sky-200 hover:bg-sky-100 transition-colors cursor-pointer';
      latTxt.textContent = 'Pratinjau lokal dari ' + lastSourceLabel + ' (belum disimpan ke Google Sheets)';
      footerInfo.textContent = (branding && branding.footerRight) ? branding.footerRight : getAutoFooterSyncText();

      promoDot.className = 'w-2 h-2 rounded-full bg-sky-200';
      promoTitle.textContent = 'Pratinjau berkas Excel';
      promoDesc.textContent = 'Menampilkan ' + allCases.length + ' baris tahapan dari ' + lastSourceLabel + '.';
      promoBtnText.textContent = 'Atur Koneksi API';
    } else {
      dot.className = 'w-2 h-2 rounded-full bg-amber-500';
      txt.textContent = 'Mode Data Contoh';
      btn.className = 'no-print inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 transition-colors cursor-pointer';
      latTxt.textContent = dataLoadState === 'ready'
        ? 'Menampilkan data contoh anonim (' + allCases.length + ' baris tahapan), bukan data riil — hubungkan URL GAS untuk database Google Sheets'
        : 'Menampilkan data contoh anonim, bukan data riil — hubungkan URL GAS untuk database Google Sheets';
      footerInfo.textContent = (branding && branding.footerRight) ? branding.footerRight : getAutoFooterSyncText();

      promoDot.className = 'w-2 h-2 rounded-full bg-amber-300';
      promoTitle.textContent = 'Hubungkan Google Sheets';
      promoDesc.textContent = 'Saat ini yang tampil data contoh anonim. Sambungkan URL Web App GAS untuk data riil, simpan permanen, CRUD Admin, & sinkronisasi Excel.';
      promoBtnText.textContent = 'Atur Koneksi API';
    }

    resetBtn.classList.toggle('hidden', !isPreviewOverride);
  }

  function perbaruiPeringatanOverride() {
    var box = document.getElementById('overrideWarning');
    if (!box) return;
    if (window.API.hasOverrideUrl()) {
      box.textContent = 'Peringatan: aplikasi memakai backend override dari browser ini (' + maskGasUrl(window.API.getConfiguredUrl()) + '), bukan URL bawaan config.js. Login dan token hanya dikirim ke host script.google.com. Bila Anda tidak mengenali pengaturan ini, klik Reset Override Browser.';
      box.classList.remove('hidden');
    } else {
      box.textContent = '';
      box.classList.add('hidden');
    }
  }

  // Periksa sesi tersimpan di latar tanpa memblokir tampilan publik.
  function validasiSesiAwal() {
    if (!isAdmin() || !window.API.isLiveMode()) {
      sesiStatus = isAdmin() ? 'belum-terverifikasi' : 'publik';
      updateAuthUI();
      return;
    }
    sesiStatus = 'memeriksa';
    updateAuthUI();
    window.API.validateSession().then(function (hasil) {
      if (hasil.status === 'terverifikasi') {
        sesiStatus = 'terverifikasi';
        updateAuthUI();
        if (wajibGantiSandi()) arahkanWajibGantiSandi();
      } else if (hasil.status === 'kedaluwarsa') {
        sesiStatus = 'publik';
        updateAuthUI();
        showToast('Sesi Admin berakhir atau akun tidak aktif. Anda kini dalam Mode Publik, silakan masuk kembali bila perlu.', 'warning');
      } else if (hasil.status === 'belum-terverifikasi') {
        sesiStatus = 'belum-terverifikasi';
        updateAuthUI();
        showToast('Sesi Admin belum bisa diverifikasi karena jaringan bermasalah. Anda tetap masuk sementara, coba segarkan halaman bila menu Admin tidak bekerja.', 'warning');
      }
    });
  }

  // Tautan Buka Dasbor dari landing page memakai ?login=1 agar menu login
  // langsung muncul satu kali. Parameter dibersihkan dari URL sebelum modal
  // dibuka, jadi refresh tidak membuka modal berulang. Bila sesi admin
  // sudah ada, modal tidak dibuka.
  function bukaLoginDariParameterAwal() {
    var adaParameterLogin = false;
    try {
      var url = new URL(window.location.href);
      if (url.searchParams.get('login') !== '1') return;
      adaParameterLogin = true;
      url.searchParams.delete('login');
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    } catch (e) {
      return;
    }
    if (adaParameterLogin && !isAdmin()) openLoginModal();
  }

  function updateAuthUI() {
    var logged = isAdmin();
    var user = window.API.getUser();

    // Tombol Masuk Admin di sisi bawah sidebar. Saat sudah login,
    // tombol itu berganti status admin + tombol Keluar di tempat yang sama.
    var btnLoginSidebar = document.getElementById('btnSidebarLogin');
    var statusAdminSidebar = document.getElementById('sidebarAdminStatus');
    var namaAdminSidebar = document.getElementById('sidebarAdminName');

    if (logged && user) {
      var displayName = user.nama || user.username || 'Administrator';
      if (namaAdminSidebar) {
        namaAdminSidebar.textContent = displayName + (wajibGantiSandi()
          ? ' • wajib ganti sandi'
          : sesiStatus === 'belum-terverifikasi' ? ' • belum terverifikasi' : ' • Admin');
        namaAdminSidebar.title = 'Sesi Admin Aktif (' + (user.username || 'admin') + ')';
      }
      document.getElementById('adminModalSubtitle').textContent = 'Masuk sebagai ' + displayName + ' (' + user.username + ')';
    } else {
      document.getElementById('adminModalSubtitle').textContent = 'Hubungkan Google Apps Script REST API';
    }
    if (btnLoginSidebar) btnLoginSidebar.classList.toggle('hidden', logged);
    if (statusAdminSidebar) {
      statusAdminSidebar.classList.toggle('hidden', !logged);
      statusAdminSidebar.classList.toggle('flex', logged);
    }

    applyBrandingUI();

    document.getElementById('btnAddCaseTable').classList.toggle('hidden', !logged);
    document.getElementById('thAdminActions').classList.toggle('hidden', !logged);
    // P0: pengaturan, ekspor, dan impor hanya tampil untuk admin.
    ['btnNavSettings', 'btnSidebarPromo', 'qaExportCsv', 'btnExportCsv', 'qaImportExcel', 'btnNavPencocokan', 'btnExportCsvQc'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.classList.toggle('hidden', !logged);
    });
    var topImport = document.getElementById('btnTopImportExcel');
    if (topImport) {
      topImport.classList.toggle('hidden', !logged);
      topImport.classList.toggle('sm:flex', logged);
    }

    document.querySelectorAll('.admin-only-tab').forEach(function (el) {
      el.classList.toggle('hidden', !logged);
    });

    perbaruiBannerWajibGantiSandi();
    if (activeView === 'cases') renderTable();
    if (activeView === 'audit') renderAuditWorkspace();
    // SYS-01: tidak login -> hasil pencocokan selalu dibersihkan; bila
    // sedang berada di view Pencocokan TK1, kembali ke dasbor.
    if (!logged) {
      hasilPencocokanTk1 = null;
      recordsTk1Terakhir = null;
      logAuditTerakhir = null; // SYS-08: riwayat admin tidak tertinggal untuk publik
      auditCursorBerikutnya = null;
      ['batchImporList', 'batchImporDetail', 'auditViewTbody'].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) el.innerHTML = '';
      });
      try { localStorage.removeItem('ptun_ringkasan_perubahan_lokal'); } catch (e) {}
      if (activeView === 'pencocokan') switchView('dashboard');
    }
    if (activeView === 'qc') renderQcWorkspace();
  }

  // =========================================================================
  // MUAT DATA & FILTER TAHUN
  // =========================================================================
  // B-09: banner keadaan data. Awal = "Memuat data…", gagal = pesan jelas;
  // tidak pernah menampilkan 0 perkara seolah database kosong.
  function setDataLoadBanner() {
    var banner = document.getElementById('dataLoadBanner');
    if (!banner) return;
    var text = document.getElementById('dataLoadBannerText');
    var retry = document.getElementById('btnRetryLoadData');
    var baseCls = 'no-print crm-card px-4 py-3 flex items-center justify-between gap-3 text-xs font-semibold ';
    if (dataLoadState === 'ready') {
      banner.classList.add('hidden');
      return;
    }
    banner.classList.remove('hidden');
    if (dataLoadState === 'error') {
      banner.className = baseCls + 'text-rose-700 border-rose-200 bg-rose-50';
      text.textContent = allCases.length > 0
        ? 'Gagal menyegarkan data dari backend (' + dataLoadError + '). Menampilkan data terakhir yang berhasil dimuat.'
        : 'Gagal memuat data dari backend: ' + dataLoadError + ' — data belum tampil, ini bukan berarti 0 perkara. Periksa koneksi lalu coba lagi.';
      if (retry) retry.classList.remove('hidden');
    } else {
      banner.className = baseCls + 'text-slate-600';
      text.textContent = 'Memuat data…';
      if (retry) retry.classList.add('hidden');
    }
  }

  function syncServerArchiveMeta(data) {
    if (!data || typeof data !== 'object') return;
    if (data.modeArsip) serverModeArsip = data.modeArsip;
    if (Array.isArray(data.yearFiles)) {
      // Meta dari perkara.list publik tidak boleh membawa ID/URL spreadsheet.
      // Simpan hanya field tampilan; tautan admin diambil lewat admin.info.
      serverYearFiles = data.yearFiles.map(function (f) {
        var src = f && typeof f === 'object' ? f : {};
        return {
          tahun: src.tahun,
          namaFile: src.namaFile || '',
          total: src.total || 0,
          counts: src.counts || {},
          error: src.error || '',
        };
      });
    }
    if (data.legacyRowCount !== undefined) serverLegacyRowCount = Number(data.legacyRowCount) || 0;
  }

  function loadData(opts) {
    var o = opts || {};
    if (allCases.length === 0) {
      dataLoadState = 'loading';
      setDataLoadBanner();
    }
    return window.API.fetchPerkaraList(o)
      .then(function (data) {
        if (!data || !Array.isArray(data.cases)) {
          throw new Error('Respons backend tidak berisi daftar perkara yang valid.');
        }
        allCases = normalisasiKasusMasuk(data.cases);
        syncServerArchiveMeta(data);
        if (o.resetOverride) isPreviewOverride = false;
        lastSyncText = data.lastSync || '';
        if (data.branding) syncBrandingFromServer(data.branding);
        dataLoadState = 'ready';
        dataLoadError = '';
        setDataLoadBanner();
        populateYearSelectors();
        refreshAllViews();
        updateConnectionUI();
        return true;
      })
      .catch(function (err) {
        // B-09: error tidak ditelan menjadi data seed/angka 0.
        dataLoadState = 'error';
        dataLoadError = (err && err.message) || 'Backend tidak terjangkau.';
        showToast('Gagal memuat data: ' + dataLoadError, 'error');
        setDataLoadBanner();
        updateConnectionUI();
        return false;
      });
  }

  function populateYearSelectors() {
    // Filter beban tahun: Sisa Tahun Sebelumnya (< Y yg belum putus sebelum Y) + Masuk/Putus tahun Y.
    var years = window.Analytics.getAvailableWorkloadYears(allCases);
    var trendYearSet = {};
    allCases.forEach(function (c) {
      if (window.Analytics.isValidDateStr(c.daftar)) {
        trendYearSet[c.daftar.slice(0, 4)] = true; // tren "masuk" = tanggal daftar
      }
    });
    var trendYears = Object.keys(trendYearSet).map(Number).sort(function (a, b) { return b - a; });
    if (trendYears.length === 0) trendYears = years;

    var optionsHtml = '<option value="ALL">Semua tahun (' + allCases.length + ' baris tahapan)</option>' +
      years.map(function (y) {
        var coCount = window.Analytics.computeCarryoverSummary(allCases, y).all.length;
        var label = coCount > 0
          ? ('Beban ' + y + ' (' + coCount + ' sisa + masuk)')
          : ('Beban ' + y);
        return '<option value="' + y + '">' + label + '</option>';
      }).join('');
    var prevYf = activeYearFilter;
    var resolved = (prevYf !== 'ALL' && years.indexOf(Number(prevYf)) !== -1) ? String(prevYf) : 'ALL';
    activeYearFilter = resolved;
    // Select dashboard dan Semua Perkara selalu sinkron (makna sama).
    ['yearFilter', 'casesYearFilter'].forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      el.innerHTML = optionsHtml;
      el.value = resolved;
    });

    // Dropdown tahun acuan khusus halaman Sisa Tahun Lalu
    var coSelect = document.getElementById('carryoverYearFilter');
    if (coSelect) {
      if (activeCarryoverYear !== null && years.indexOf(Number(activeCarryoverYear)) === -1) {
        activeCarryoverYear = null;
      }
      var effCoYear = getEffectiveCarryoverYear();
      coSelect.innerHTML = years.map(function (y) {
        var coSum = window.Analytics.computeCarryoverSummary(allCases, y);
        return '<option value="' + y + '">Masuk ' + y + ' (Sisa ≤ ' + (y - 1) + ': ' + coSum.unsettled.length + ' blm putus)</option>';
      }).join('');
      coSelect.value = String(effCoYear);
    }

    var tf = document.getElementById('trendYearSelect');
    if (trendYears.indexOf(Number(activeTrendYear)) === -1) activeTrendYear = trendYears[0];
    tf.innerHTML = trendYears.map(function (y) { return '<option value="' + y + '">' + y + '</option>'; }).join('');
    tf.value = String(activeTrendYear);
  }

  function updateCarryoverSidebarBadge() {
    var coYear = getEffectiveCarryoverYear();
    var coSum = window.Analytics.computeCarryoverSummary(allCases, coYear);
    var badge = document.getElementById('navBadgeCarryover');
    if (badge) badge.textContent = coSum.unsettled.length;
    var navBtn = document.getElementById('btnNavCarryover');
    if (navBtn) {
      navBtn.title = 'Sisa perkara terdaftar ≤ ' + (coYear - 1) + ' yang belum putus untuk tahun acuan ' + coYear +
        ' (' + coSum.unsettled.length + ' belum putus dari ' + coSum.all.length + ' total sisa)';
    }
    var coSelect = document.getElementById('carryoverYearFilter');
    if (coSelect && coSelect.value !== String(coYear)) {
      coSelect.value = String(coYear);
    }
  }

  function refreshAllViews() {
    var fullYearMetrics = hitungMetrik(getCasesForYearFilter(), activeYearFilter === 'ALL' ? activeTrendYear : Number(activeYearFilter));

    // Sidebar counts & notification bell (selalu tampilkan angka penuh periode aktif)
    document.getElementById('navBadgeBanding').textContent = fullYearMetrics.byStage.Banding.total;
    document.getElementById('navBadgeKasasi').textContent = fullYearMetrics.byStage.Kasasi.total;
    document.getElementById('navBadgePK').textContent = fullYearMetrics.byStage.PK.total;
    document.getElementById('navBadgeEksekusi').textContent = fullYearMetrics.byStage.Eksekusi.total;
    document.getElementById('navBadgeAll').textContent = fullYearMetrics.total;
    updateCarryoverSidebarBadge();

    var alertTotal = fullYearMetrics.actionItems.length;
    document.getElementById('navBadgeQc').textContent = alertTotal;
    var bellBadge = document.getElementById('bellBadgeCount');
    bellBadge.textContent = alertTotal;
    bellBadge.classList.toggle('hidden', alertTotal === 0);

    document.getElementById('tabCountALL').textContent = fullYearMetrics.total;
    document.getElementById('tabCountBanding').textContent = fullYearMetrics.byStage.Banding.total;
    document.getElementById('tabCountKasasi').textContent = fullYearMetrics.byStage.Kasasi.total;
    document.getElementById('tabCountPK').textContent = fullYearMetrics.byStage.PK.total;
    document.getElementById('tabCountEksekusi').textContent = fullYearMetrics.byStage.Eksekusi.total;

    if (activeView === 'dashboard') refreshDashboard();
    else if (activeView === 'cases') renderTable();
    else if (activeView === 'carryover') renderCarryoverWorkspace();
    else if (activeView === 'qc') renderQcWorkspace();
  }

  // =========================================================================
  // RENDER VIEW 1: DASHBOARD UTAMA (GAYA REFERENSI)
  // =========================================================================
  function refreshDashboard() {
    var scoped = getDashboardScopedCases();
    var trendY = activeYearFilter === 'ALL' ? activeTrendYear : Number(activeYearFilter);
    var m = hitungMetrik(scoped, trendY);

    // SYS-06: label cakupan dinamis dari data/filter (menyempurnakan
    // v3.5.4): tahun buku utama mengikuti data yang dimuat, arsip
    // pra-2025 tidak diklaim masuk statistik utama, sisa lama dibedakan.
    var scopeNote = document.getElementById('scopeNote');
    if (scopeNote) {
      var labelCakupan = labelCakupanAktif(scoped);
      scopeNote.textContent = labelCakupan
        ? labelCakupan.teksRingkas + ' ' + labelCakupan.teksFilter
        : '';
      scopeNote.title = 'Tahun register berbeda dari tahun buku/file dan beban tahun. ' +
        'Buka panel definisi tahun di bawah label ini.';
    }

    // 1. 4 Kartu KPI + Ring Gauge
    document.getElementById('kpiTotal').textContent = m.total;
    var kpiTotalSub = document.getElementById('kpiTotalSub');
    kpiTotalSub.textContent =
      m.byStage.Banding.total + ' Banding • ' + m.byStage.Kasasi.total + ' Kasasi • ' + m.byStage.PK.total + ' PK • ' + m.byStage.Eksekusi.total + ' Eksekusi • ' + m.uniqueCaseCount + ' nomor unik';
    kpiTotalSub.title = 'Total adalah baris tahapan (satu nomor perkara bisa muncul di beberapa tahapan); ' + m.uniqueCaseCount + ' nomor perkara unik pada cakupan filter ini.';

    document.getElementById('kpiProses').textContent = m.proses;
    document.getElementById('kpiProsesSub').textContent = formatNumberID(m.pctProses, 1) + '% aktif berjalan';

    document.getElementById('kpiSelesai').textContent = m.selesai;
    document.getElementById('kpiSelesaiSub').textContent = 'Rata-rata putus ' + formatNumberID(m.overallAvgPutus, 1) + ' hr';

    document.getElementById('kpiRatePct').textContent = formatNumberID(m.pctSelesai, 1) + '%';
    document.getElementById('kpiRateSub').textContent = m.selesai + ' / ' + m.total + ' baris tahapan selesai';

    var ringCirc = 2 * Math.PI * 24; // 150.796
    var ringOffset = ringCirc * (1 - Math.min(100, Math.max(0, m.pctSelesai)) / 100);
    document.getElementById('kpiRingArc').setAttribute('stroke-dashoffset', ringOffset.toFixed(1));

    // 2. 5-Chevron Pipeline Tahapan Perkara
    renderPipelineBoard(m);

    // 3. Progres Penyelesaian (Semicircle Gauge + Mini Monthly Bar)
    document.getElementById('progTotal').textContent = m.total + ' baris (' + m.uniqueCaseCount + ' nomor unik)';
    document.getElementById('progMasukTrendLabel').textContent = 'Masuk (daftar) ' + trendY + ' saja';
    document.getElementById('progMasukTrend').textContent = m.masukTrendYearCount + ' baris';

    var coYearDash = activeYearFilter === 'ALL' ? getEffectiveCarryoverYear() : Number(activeYearFilter);
    var coDash = window.Analytics.computeCarryoverSummary(allCases, coYearDash);
    var progCoLabel = document.getElementById('progCarryoverLabel');
    var progCoVal = document.getElementById('progCarryoverVal');
    var progCoBtn = document.getElementById('progCarryoverBtn');
    if (progCoLabel && progCoVal) {
      progCoLabel.textContent = 'Sisa ≤ ' + (coYearDash - 1) + ' (acuan ' + coYearDash + ')';
      progCoVal.textContent = coDash.all.length === 0
        ? '0 baris'
        : coDash.settledInYear.length > 0
          ? (coDash.unsettled.length + ' blm putus / ' + coDash.all.length + ' sisa')
          : (coDash.unsettled.length + ' belum putus');
      if (progCoBtn) {
        progCoBtn.title = 'Klik untuk membuka menu Sisa Tahun Lalu (Acuan ' + coYearDash + '): ' +
          coDash.unsettled.length + ' belum putus, ' + coDash.settledInYear.length + ' putus di ' + coYearDash + '.';
      }
    }

    document.getElementById('progSelesai').textContent = m.selesai + ' baris';
    document.getElementById('progProses').textContent = m.proses + ' baris';
    document.getElementById('semiGaugeText').textContent = Math.round(m.pctSelesai) + '%';

    var semiLen = Math.PI * 80; // 251.327
    var semiOffset = semiLen * (1 - Math.min(100, Math.max(0, m.pctSelesai)) / 100);
    document.getElementById('semiGaugeArc').setAttribute('stroke-dashoffset', semiOffset.toFixed(1));

    document.getElementById('miniMonthlyLabel').textContent = 'Baris tahapan masuk (tgl daftar) per Bulan (' + trendY + ')';
    document.getElementById('miniMonthlyPeak').textContent = m.peakMonth.count > 0 ? ('Puncak: ' + m.peakMonth.label + ' (' + m.peakMonth.count + ')') : '-';
    renderMiniMonthlyChart(m);

    // 4. Komposisi Perkara (Doughnut + Legend + Rasio Banding->Kasasi)
    renderDoughnutWidget(m);
    var bTot = m.byStage.Banding.total;
    var b2kPct = bTot ? (m.bandingToKasasiCount / bTot) * 100 : 0;
    document.getElementById('ratioB2kVal').textContent = formatNumberID(b2kPct, 1) + '%';
    document.getElementById('ratioB2kSub').textContent = m.bandingToKasasiCount + ' nomor unik dari ' + bTot + ' baris Banding';
    document.getElementById('ratioB2kRecon').textContent =
      'Rekonsiliasi cakupan filter dashboard ini: total ' + m.kasasiTotalRows + ' baris Kasasi = ' +
      m.kasasiLinkedRows + ' terhubung ke Banding + ' + m.kasasiUnlinkedRows +
      ' tanpa baris Banding pada cakupan ini (bandingnya di luar cakupan filter, tidak tercatat di kertas kerja ini, atau format nomornya berbeda).';

    // 5. Kinerja & Durasi Tahapan (Leaderboard)
    renderStageLeaderboard(m);

    // 6. Tindak Lanjut & Audit QC (Reminders)
    renderRemindersWidget(m);

    // 7. Aktivitas & Perkara Terbaru (Horizontal 5-node Timeline)
    renderRecentTimeline(m);

    // 8. Tren & Rata-Rata Durasi (Dashed Teal Area Chart)
    document.getElementById('areaYearBadge').textContent = String(trendY);
    document.getElementById('trendAvgPutus').textContent = formatNumberID(m.overallAvgPutus, 1) + ' hr';
    document.getElementById('trendAvgKirim').textContent = formatNumberID(m.overallAvgKirim, 1) + ' hr';
    document.getElementById('trendPeakLabel').textContent = m.peakMonth.count > 0 ? (m.peakMonth.label + ' (' + m.peakMonth.count + ')') : '-';
    renderAreaTrendChart(m);

    refreshIcons();
  }

  function renderPipelineBoard(m) {
    var board = document.getElementById('pipelineBoard');
    var columns = [
      {
        title: 'Banding',
        bg: '#0FA4A4',
        mono: 'BN',
        count: m.byStage.Banding.total,
        sub: m.byStage.Banding.selesai + ' Putus • ' + m.byStage.Banding.proses + ' Proses',
        items: m.byStage.Banding.items.slice().reverse(),
        jumpView: 'cases',
        jumpStage: 'Banding',
        cls: 'first',
      },
      {
        title: 'Kasasi',
        bg: '#2E7CF6',
        mono: 'KS',
        count: m.byStage.Kasasi.total,
        sub: m.byStage.Kasasi.selesai + ' Putus • ' + m.byStage.Kasasi.proses + ' Proses',
        items: m.byStage.Kasasi.items.slice().reverse(),
        jumpView: 'cases',
        jumpStage: 'Kasasi',
        cls: '',
      },
      {
        title: 'PK',
        bg: '#0D2B52',
        mono: 'PK',
        count: m.byStage.PK.total,
        sub: m.byStage.PK.selesai + ' Putus • ' + m.byStage.PK.proses + ' Proses',
        items: m.byStage.PK.items.slice().reverse(),
        jumpView: 'cases',
        jumpStage: 'PK',
        cls: '',
      },
      {
        title: 'Tunggu Berkas',
        bg: '#F05A4A',
        mono: 'MB',
        count: m.waitingReturn.length,
        sub: m.waitingReturn.length > 0 ? 'Putus • Tunggu Kembali' : 'Semua Sudah Kembali',
        items: m.waitingReturn,
        jumpView: 'qc',
        jumpStage: '',
        cls: '',
      },
      {
        title: 'Eksekusi',
        bg: '#0D9488',
        mono: 'EK',
        count: m.byStage.Eksekusi.total,
        sub: m.byStage.Eksekusi.selesai + ' Selesai • ' + m.byStage.Eksekusi.proses + ' Proses',
        items: m.byStage.Eksekusi.items.slice().reverse(),
        jumpView: 'cases',
        jumpStage: 'Eksekusi',
        cls: 'last',
      },
    ];

    board.innerHTML = columns.map(function (col) {
      var top3 = col.items.slice(0, 3);
      var rem = Math.max(0, col.items.length - 3);
      var cardsHtml = top3.length > 0
        ? top3.map(function (c) {
            var shortNo = String(c.noPerkara || '').replace('/PTUN.PLG', '');
            return '<button type="button" data-open-id="' + escapeHtml(c.id) + '" class="w-full text-left p-1.5 rounded-xl hover:bg-[#F4F7FA] border border-transparent hover:border-[#E6ECF2] transition-all flex items-center gap-2 cursor-pointer group">' +
              '<span class="w-6 h-6 rounded-full text-white text-[9.5px] font-bold flex items-center justify-center shrink-0" style="background-color:' + col.bg + '">' + col.mono + '</span>' +
              '<div class="min-w-0 flex-1">' +
                '<p class="text-[11px] font-bold text-[#10203A] truncate group-hover:text-[#0FA4A4]">' + escapeHtml(shortNo) + '</p>' +
                '<p class="text-[10px] text-slate-500 truncate">' + escapeHtml(c.pemohon) + '</p>' +
              '</div>' +
            '</button>';
          }).join('')
        : '<p class="text-[11px] text-slate-400 px-2 py-4 text-center">Tidak ada baris tahapan</p>';

      var moreBtn = rem > 0
        ? '<button type="button" data-jump-view="' + col.jumpView + '" data-jump-stage="' + col.jumpStage + '" class="no-print text-[10.5px] font-semibold text-slate-500 hover:text-[#0FA4A4] px-1.5 pt-1 text-left cursor-pointer">+' + rem + ' lainnya</button>'
        : '';

      return '<div class="flex flex-col min-w-0">' +
        '<button type="button" data-jump-view="' + col.jumpView + '" data-jump-stage="' + col.jumpStage + '" class="pipeline-chevron ' + col.cls + ' text-left cursor-pointer" style="background-color:' + col.bg + '">' +
          '<p class="text-[11.5px] font-bold leading-tight truncate">' + escapeHtml(col.title) + '</p>' +
          '<p class="text-[10px] text-white/85 mt-0.5 tabular-nums">' + col.count + ' baris tahapan</p>' +
        '</button>' +
        '<div class="px-1.5 py-1.5 mt-1.5 mb-1 rounded-lg bg-[#F8FAFC] border border-[#E6ECF2] text-[10px] font-semibold text-[#10203A] truncate" title="' + escapeHtml(col.sub) + '">' +
          escapeHtml(col.sub) +
        '</div>' +
        '<div class="space-y-1 flex-1">' + cardsHtml + '</div>' +
        moreBtn +
      '</div>';
    }).join('');
  }

  function renderMiniMonthlyChart(m) {
    if (typeof Chart === 'undefined') return;
    var canvas = document.getElementById('chartMiniMonthly');
    if (!canvas) return;
    if (chartMiniMonthly) chartMiniMonthly.destroy();

    var vals = m.monthlyTotal;
    var maxV = Math.max.apply(null, vals.concat([1]));
    var colors = vals.map(function (v, idx) {
      if (v === 0) return '#E8EEF5';
      if (idx === m.peakMonth.monthIndex) return '#0B6F78';
      return v >= maxV * 0.6 ? '#0FA4A4' : '#5FD0CB';
    });

    chartMiniMonthly = new Chart(canvas.getContext('2d'), {
      type: 'bar',
      data: {
        labels: MONTHS_ID,
        datasets: [{
          label: 'Baris Tahapan Masuk (daftar)',
          data: vals,
          backgroundColor: colors,
          borderRadius: 4,
          barPercentage: 0.68,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: function (ctx) { return ' ' + ctx.parsed.y + ' baris tahapan'; },
            },
          },
        },
        scales: {
          x: { grid: { display: false }, border: { display: false }, ticks: { font: { family: 'Inter', size: 9.5 }, color: '#64748B' } },
          y: { beginAtZero: true, grid: { color: '#F1F5F9' }, border: { display: false }, ticks: { maxTicksLimit: 4, font: { family: 'Inter', size: 9.5 }, color: '#94A3B8' } },
        },
      },
    });
  }

  function renderDoughnutWidget(m) {
    if (typeof Chart === 'undefined') return;
    var canvas = document.getElementById('chartDoughnut');
    if (!canvas) return;
    if (chartDoughnut) chartDoughnut.destroy();

    var isStage = doughnutMode === 'stage';
    var labels = isStage ? ['Banding', 'Kasasi', 'PK', 'Eksekusi'] : ['Putus / Selesai', 'Dalam Proses'];
    var values = isStage
      ? [m.byStage.Banding.total, m.byStage.Kasasi.total, m.byStage.PK.total, m.byStage.Eksekusi.total]
      : [m.selesai, m.proses];
    var colors = isStage
      ? ['#0FA4A4', '#2E7CF6', '#F05A4A', '#0D2B52']
      : ['#0FA4A4', '#F05A4A'];

    document.getElementById('doughnutCenterVal').textContent = m.total;
    document.getElementById('doughnutCenterLbl').textContent = 'Baris Tahapan';

    chartDoughnut = new Chart(canvas.getContext('2d'), {
      type: 'doughnut',
      data: {
        labels: labels,
        datasets: [{
          data: values,
          backgroundColor: colors,
          borderWidth: 2,
          borderColor: '#FFFFFF',
          hoverOffset: 4,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '69%',
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: function (ctx) {
                var val = ctx.parsed;
                var pct = m.total ? ((val / m.total) * 100).toFixed(1).replace('.', ',') : '0,0';
                return ' ' + ctx.label + ': ' + val + ' (' + pct + '%)';
              },
            },
          },
        },
      },
    });

    var legendEl = document.getElementById('doughnutCustomLegend');
    legendEl.innerHTML = labels.map(function (lbl, i) {
      var v = values[i];
      var pct = m.total ? formatNumberID((v / m.total) * 100, 1) : '0,0';
      return '<div class="flex items-center justify-between gap-2">' +
        '<span class="flex items-center gap-2 min-w-0">' +
          '<span class="w-2.5 h-2.5 rounded-full shrink-0" style="background-color:' + colors[i] + '"></span>' +
          '<span class="text-slate-600 truncate font-medium">' + escapeHtml(lbl) + '</span>' +
        '</span>' +
        '<span class="font-bold text-[#10203A] whitespace-nowrap tabular-nums">' + v + ' <span class="text-[10.5px] font-medium text-slate-400">(' + pct + '%)</span></span>' +
      '</div>';
    }).join('');
  }

  function renderStageLeaderboard(m) {
    var container = document.getElementById('stageLeaderboard');
    var rows = window.Analytics.STAGES.map(function (st) {
      var stM = m.byStage[st];
      var meta = STAGE_META[st];
      var durVal = st === 'Eksekusi' ? stM.avgKirim : stM.avgPutus;
      var pct = Math.round(stM.pctSelesai);
      return '<button type="button" data-jump-view="cases" data-jump-stage="' + st + '" class="w-full text-left group cursor-pointer">' +
        '<div class="flex items-center gap-3">' +
          '<div class="w-8 h-8 rounded-full text-white flex items-center justify-center shrink-0 shadow-xs" style="background-color:' + meta.color + '">' +
            '<i data-lucide="' + meta.icon + '" class="w-4 h-4"></i>' +
          '</div>' +
          '<div class="flex-1 min-w-0">' +
            '<div class="flex items-center justify-between gap-2 text-xs mb-1">' +
              '<span class="font-bold text-[#10203A] group-hover:text-[#0FA4A4] truncate">' + escapeHtml(meta.shortLabel) + ' <span class="font-normal text-slate-400">(' + stM.selesai + '/' + stM.total + ')</span></span>' +
              '<span class="font-semibold text-slate-600 tabular-nums shrink-0">' + formatNumberID(durVal, 1) + ' hr</span>' +
            '</div>' +
            '<div class="flex items-center gap-2.5">' +
              '<div class="flex-1 h-2 rounded-full bg-[#EDF2F7] overflow-hidden">' +
                '<div class="h-full rounded-full transition-all duration-500" style="width:' + pct + '%;background-color:' + meta.color + '"></div>' +
              '</div>' +
              '<span class="text-[11px] font-bold text-[#10203A] w-9 text-right tabular-nums">' + pct + '%</span>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</button>';
    });

    // Baris ke-5: paralel lintas tahapan jika ada
    if (m.parallelLinks.length > 0) {
      var pl = m.parallelLinks[0];
      rows.push(
        '<div class="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px]">' +
          '<span class="text-slate-500 flex items-center gap-1.5"><i data-lucide="git-branch" class="w-3.5 h-3.5 text-[#0FA4A4]"></i>Paralel ' + escapeHtml(pl.stages.join(' & ')) + ':</span>' +
          '<button type="button" data-open-no="' + escapeHtml(pl.noPerkara) + '" data-open-stage="' + escapeHtml(pl.stages[0]) + '" class="font-bold text-[#0FA4A4] hover:underline cursor-pointer">' + escapeHtml(pl.noPerkara) + '</button>' +
        '</div>'
      );
    }

    container.innerHTML = rows.join('');
  }

  function renderRemindersWidget(m) {
    var list = document.getElementById('remindersList');
    var badge = document.getElementById('remindersBadge');
    var items = m.actionItems.slice();
    // SYS-07: ringkasan aging pemantauan internal di dasbor.
    if (m.aging && (m.aging.ringkasan.mendesak + m.aging.ringkasan.sangatLama +
        m.aging.ringkasan.perhatian) > 0) {
      var rAging = m.aging.ringkasan;
      var terlama = m.aging.daftar[0];
      items.unshift({
        kind: 'AGING',
        tag: 'AGING',
        caseId: terlama ? terlama.caseId : '',
        noPerkara: terlama ? terlama.noPerkara : '',
        subtitle: rAging.perhatian + ' Perhatian • ' + rAging.mendesak +
          ' Mendesak • ' + rAging.sangatLama + ' Sangat lama (ambang internal)',
        detail: '',
      });
    }
    badge.textContent = items.length;

    if (items.length === 0) {
      badge.className = 'px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200';
      list.innerHTML = '<div class="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-800 text-center font-medium">Semua berkas &amp; pemeriksaan QC bersih (0 tindak lanjut).</div>';
      return;
    }

    badge.className = 'px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-rose-50 text-[#F05A4A] border border-rose-200';
    list.innerHTML = items.slice(0, 4).map(function (it) {
      var isQc = it.kind === 'QC' || it.kind === 'AGING';
      var tagCls = isQc ? 'text-[#F05A4A] bg-rose-50' : 'text-amber-700 bg-amber-50';
      var iconBg = isQc ? '#F05A4A' : '#0FA4A4';
      var iconName = isQc ? 'alert-triangle' : 'inbox';
      var shortNo = String(it.noPerkara || '').replace('/PTUN.PLG', '');
      return '<div data-open-id="' + escapeHtml(it.caseId) + '" class="flex items-center justify-between gap-2.5 p-2 rounded-xl hover:bg-[#F4F7FA] transition-colors cursor-pointer group">' +
        '<div class="flex items-center gap-2.5 min-w-0">' +
          '<span class="px-2 py-1 rounded-lg text-[10px] font-bold shrink-0 w-14 text-center ' + tagCls + '">' + escapeHtml(it.tag) + '</span>' +
          '<span class="w-7 h-7 rounded-full text-white flex items-center justify-center shrink-0" style="background-color:' + iconBg + '"><i data-lucide="' + iconName + '" class="w-3.5 h-3.5"></i></span>' +
          '<div class="min-w-0">' +
            '<p class="text-xs font-bold text-[#10203A] truncate group-hover:text-[#0FA4A4]">' + escapeHtml(shortNo) + '</p>' +
            '<p class="text-[11px] text-slate-500 truncate">' + escapeHtml(it.subtitle) + '</p>' +
          '</div>' +
        '</div>' +
        '<span class="w-7 h-7 rounded-lg bg-[#F4F7FA] group-hover:bg-[#EDFBFB] text-slate-500 group-hover:text-[#0FA4A4] flex items-center justify-center shrink-0">' +
          '<i data-lucide="chevron-right" class="w-3.5 h-3.5"></i>' +
        '</span>' +
      '</div>';
    }).join('');
  }

  function renderRecentTimeline(m) {
    var track = document.getElementById('recentTimelineTrack');
    var acts = m.recentActivities;
    if (acts.length === 0) {
      track.innerHTML = '<p class="col-span-5 text-xs text-slate-400 text-center py-6">Belum ada data aktivitas perkara.</p>';
      return;
    }

    var nodePalette = ['#0FA4A4', '#0D2B52', '#F05A4A', '#2E7CF6', '#0D9488'];
    track.innerHTML = acts.map(function (a, idx) {
      var bg = nodePalette[idx % nodePalette.length];
      var meta = STAGE_META[a.stage] || STAGE_META.Banding;
      var shortNo = String(a.noPerkara || '').replace('/PTUN.PLG', '');
      return '<button type="button" data-open-id="' + escapeHtml(a.caseId) + '" class="relative z-10 flex sm:flex-col items-center sm:items-center gap-3 sm:gap-2 text-left sm:text-center p-2 rounded-xl hover:bg-[#F4F7FA] transition-colors cursor-pointer group">' +
        '<span class="w-11 h-11 rounded-full text-white flex items-center justify-center shadow-sm ring-4 ring-white shrink-0" style="background-color:' + bg + '">' +
          '<i data-lucide="' + meta.icon + '" class="w-4 h-4"></i>' +
        '</span>' +
        '<div class="min-w-0">' +
          '<p class="text-xs font-bold text-[#10203A] group-hover:text-[#0FA4A4] truncate max-w-[140px]">' + escapeHtml(a.eventLabel) + '</p>' +
          '<p class="text-[11px] font-medium text-slate-600 truncate max-w-[140px]">' + escapeHtml(shortNo) + '</p>' +
          '<p class="text-[10.5px] text-slate-400 mt-0.5">' + escapeHtml(window.Analytics.formatDateID(a.date)) + '</p>' +
        '</div>' +
      '</button>';
    }).join('');
  }

  function renderAreaTrendChart(m) {
    if (typeof Chart === 'undefined') return;
    var canvas = document.getElementById('chartAreaTrend');
    if (!canvas) return;
    if (chartAreaTrend) chartAreaTrend.destroy();

    var ctx = canvas.getContext('2d');
    var grad = ctx.createLinearGradient(0, 0, 0, 140);
    grad.addColorStop(0, 'rgba(15, 164, 164, 0.25)');
    grad.addColorStop(1, 'rgba(15, 164, 164, 0.01)');

    // Tampilkan tren kumulatif atau bulanan per kuartal/bulan
    var cumulative = [];
    var acc = 0;
    m.monthlyTotal.forEach(function (v) { acc += v; cumulative.push(acc); });

    chartAreaTrend = new Chart(ctx, {
      type: 'line',
      data: {
        labels: MONTHS_ID,
        datasets: [{
          label: 'Akumulasi Masuk',
          data: cumulative,
          borderColor: '#0FA4A4',
          backgroundColor: grad,
          borderWidth: 2,
          borderDash: [4, 3],
          fill: true,
          tension: 0.35,
          pointRadius: 2.5,
          pointHoverRadius: 5,
          pointBackgroundColor: '#0FA4A4',
          pointBorderColor: '#FFFFFF',
          pointBorderWidth: 1.5,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: function (c) { return ' Kumulatif: ' + c.parsed.y + ' baris tahapan'; },
            },
          },
        },
        scales: {
          x: { grid: { display: false }, border: { display: false }, ticks: { maxTicksLimit: 6, font: { family: 'Inter', size: 9 }, color: '#64748B' } },
          y: { beginAtZero: true, grid: { color: '#F1F5F9' }, border: { display: false }, ticks: { maxTicksLimit: 4, font: { family: 'Inter', size: 9 }, color: '#94A3B8' } },
        },
      },
    });
  }

  // =========================================================================
  // RENDER VIEW 2: TABEL EKSPLORASI PERKARA
  // =========================================================================
  // B-02: angka polos hanya cocok sebagai SEGMEN nomor perkara
  // ("23" cocok pada 23/G/TAHUN, tidak cocok pada 123/... atau tanggal).
  // Teks (nama dsb.) tetap substring, nama majemuk ber-'/' dicocokkan
  // per bagian; kueri menyerupai nomor sebagai urutan segmen utuh.
  function matchesSearch(c, q) {
    if (/^\d+$/.test(q)) {
      var target = q.replace(/^0+(?=\d)/, '');
      var segments = String(c.noPerkara || '').toLowerCase().split(/[^a-z0-9]+/);
      return segments.some(function (seg) {
        return /^\d+$/.test(seg) && seg.replace(/^0+(?=\d)/, '') === target;
      });
    }
    if (q.indexOf('/') !== -1) {
      // Hanya kueri yang menyerupai nomor yang masuk cabang nomor: diawali
      // angka ("23/G", "23/G/TAHUN"), atau segmen-segmen tanpa spasi dengan
      // minimal satu segmen angka murni ("UP/23/2026", "G/2026"). Kueri teks
      // ber-'/' lain (nama majemuk "alpha / beta", teks tahap) dicocokkan
      // per bagian di bawah, bukan sebagai nomor.
      var qSegments = q.split('/').map(function (seg) { return seg.trim(); })
        .filter(function (seg) { return seg; });
      var looksLikeNumber = /^\d/.test(q) || (qSegments.length > 0 &&
        qSegments.every(function (seg) { return /^[a-z0-9.-]+$/.test(seg); }) &&
        qSegments.some(function (seg) { return /^\d+$/.test(seg); }));
      if (looksLikeNumber) {
        // Nomor lengkap/sebagian: cocok sebagai urutan segmen utuh, sehingga
        // "23/G/TAHUN" tidak ikut mencocokkan "123/G/TAHUN", dan kueri nomor
        // tidak kembali menjadi substring nama/tanggal.
        return [c.noPerkara, c.noUpaya].some(function (field) {
          var f = String(field || '').toLowerCase();
          var idx = f.indexOf(q);
          while (idx !== -1) {
            var beforeOk = idx === 0 || f.charAt(idx - 1) === '/' || f.charAt(idx - 1) === ' ';
            var after = f.charAt(idx + q.length);
            var afterOk = after === '' || after === '/' || after === ' ';
            if (beforeOk && afterOk) return true;
            idx = f.indexOf(q, idx + 1);
          }
          return false;
        });
      }
      // Teks ber-'/': tiap bagian kueri harus substring bidang teks yang
      // sama, sehingga "alpha / beta" cocok pada nama majemuk
      // "Dummy Alpha / Dummy Beta" (bukan substring literal utuh), tanpa
      // mencampur bagian dari bidang berbeda. Bila tidak, literal substring
      // lama di bawah tetap berlaku (mis. kode huruf pada nomor upaya).
      if (qSegments.length === 0) {
        return [c.pemohon, c.tahap, c.stage].some(function (field) {
          return String(field || '').indexOf('/') !== -1;
        });
      }
      var textMatch = [c.pemohon, c.tahap, c.stage].some(function (field) {
        var f = String(field || '').toLowerCase();
        return qSegments.every(function (part) { return f.indexOf(part) !== -1; });
      });
      if (textMatch) return true;
    }
    var hay = (c.noPerkara + ' ' + c.pemohon + ' ' + c.noUpaya + ' ' + c.tahap + ' ' + c.stage).toLowerCase();
    return hay.indexOf(q) !== -1;
  }

  // B-05: nilai sortir per kolom; kosong/tidak valid selalu di akhir.
  function caseSortValue(c, key) {
    if (key === 'durasi') {
      var d = window.Analytics.diffDays(c.daftar, c.putus);
      if (d === null) d = window.Analytics.diffDays(c.daftar, c.kirim);
      return d;
    }
    if (key === 'daftar' || key === 'putus') {
      return window.Analytics.isValidDateStr(c[key]) ? c[key] : null;
    }
    if (key === 'status') return String((c.status || '') + ' ' + (c.tahap || '')).toLowerCase();
    var v = String(c[key] === null || c[key] === undefined ? '' : c[key]).trim().toLowerCase();
    return v && v !== '-' ? v : null;
  }

  function sortCases(list) {
    if (!activeSortKey) return list;
    return list.slice().sort(function (a, b) {
      var va = caseSortValue(a, activeSortKey);
      var vb = caseSortValue(b, activeSortKey);
      if (va === null && vb === null) return 0;
      if (va === null) return 1;
      if (vb === null) return -1;
      var cmp = (typeof va === 'number' && typeof vb === 'number')
        ? va - vb
        : String(va).localeCompare(String(vb), 'id', { numeric: true });
      return cmp * activeSortDir;
    });
  }

  function updateSortIndicators() {
    document.querySelectorAll('[data-sort-ind]').forEach(function (el) {
      var key = el.getAttribute('data-sort-ind');
      el.textContent = key === activeSortKey ? (activeSortDir === 1 ? '▲' : '▼') : '';
    });
    document.querySelectorAll('[data-sort-th]').forEach(function (th) {
      var key = th.getAttribute('data-sort-th');
      if (key === activeSortKey) th.setAttribute('aria-sort', activeSortDir === 1 ? 'ascending' : 'descending');
      else th.removeAttribute('aria-sort');
    });
  }

  function getFilteredCases() {
    var base = getCasesForYearFilter();
    var q = searchQuery.trim().toLowerCase();
    var filtered = base.filter(function (c) {
      if (activeStageFilter !== 'ALL' && c.stage !== activeStageFilter) return false;
      if (activeStatusFilter !== 'ALL' && c.status !== activeStatusFilter) return false;
      if (q && !matchesSearch(c, q)) return false;
      return true;
    });
    return sortCases(filtered);
  }

  function updateStageTabsUI() {
    document.querySelectorAll('.stage-tab').forEach(function (btn) {
      var st = btn.getAttribute('data-stage');
      btn.className = st === activeStageFilter
        ? 'stage-tab px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer bg-[#0B1F3A] text-white shadow-xs'
        : 'stage-tab px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer bg-[#F4F7FA] text-slate-600 hover:bg-slate-200';
    });
  }

  function renderTable() {
    var yearCases = getCasesForYearFilter();
    var filtered = getFilteredCases();
    var tbody = document.getElementById('tableBody');
    var emptyState = document.getElementById('emptyState');
    var showAdmin = isAdmin();

    document.getElementById('exportCount').textContent = filtered.length;
    var casesScopeNote = document.getElementById('casesScopeNote');
    if (casesScopeNote) {
      var labelCases = labelCakupanAktif(yearCases);
      casesScopeNote.textContent = labelCases
        ? labelCases.teksRingkas + ' ' + labelCases.teksFilter
        : '';
    }
    updateSortIndicators();
    var totalHalaman = Math.max(1, Math.ceil(filtered.length / TABLE_PAGE_SIZE));
    if (tablePage > totalHalaman) tablePage = totalHalaman;
    if (tablePage < 1) tablePage = 1;
    var awalHalaman = (tablePage - 1) * TABLE_PAGE_SIZE;
    var halamanIni = filtered.slice(awalHalaman, awalHalaman + TABLE_PAGE_SIZE);
    var infoHalaman = document.getElementById('tablePageInfo');
    if (infoHalaman) infoHalaman.textContent = 'Halaman ' + tablePage + ' dari ' + totalHalaman;
    var btnPrev = document.getElementById('btnTablePrev');
    var btnNext = document.getElementById('btnTableNext');
    if (btnPrev) btnPrev.disabled = tablePage <= 1;
    if (btnNext) btnNext.disabled = tablePage >= totalHalaman;

    document.getElementById('tableSummaryText').textContent = dataLoadState === 'loading' && allCases.length === 0
      ? 'Memuat data…'
      : dataLoadState === 'error' && allCases.length === 0
        ? 'Data gagal dimuat dari server — bukan 0 perkara.'
        : filtered.length === 0
          ? 'Menampilkan 0 dari ' + yearCases.length + ' baris tahapan'
          : 'Menampilkan ' + (awalHalaman + 1) + '–' + (awalHalaman + halamanIni.length) + ' dari ' + filtered.length + ' baris hasil saringan (' + yearCases.length + ' baris tahapan)';

    if (filtered.length === 0) {
      tbody.innerHTML = '';
      emptyState.classList.remove('hidden');
      return;
    }
    emptyState.classList.add('hidden');

    tbody.innerHTML = halamanIni.map(function (c, idxHalaman) {
      var idx = awalHalaman + idxHalaman;
      var meta = STAGE_META[c.stage] || STAGE_META.Banding;
      var durPutus = window.Analytics.diffDays(c.daftar, c.putus);
      var durKirim = window.Analytics.diffDays(c.daftar, c.kirim);
      var durDisplay = durPutus !== null
        ? '<span class="font-bold text-[#10203A] tabular-nums">' + durPutus + ' hr</span>'
        : durKirim !== null
        ? '<span class="text-slate-500 tabular-nums">' + durKirim + ' hr <span class="text-[10px]">(kirim)</span></span>'
        : '<span class="text-slate-400">-</span>';

      var statusBadge = c.status === 'Putus / Selesai'
        ? '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap"><span class="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></span>Putus / Selesai</span>'
        : '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 whitespace-nowrap"><span class="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"></span>Dalam Proses</span>';

      var adminTd = showAdmin
        ? '<td class="py-2.5 px-2.5 text-center whitespace-nowrap no-print" data-stop-row="1">' +
            '<div class="inline-flex items-center gap-1">' +
              '<button type="button" data-edit-id="' + escapeHtml(c.id) + '" class="p-2 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#2E7CF6] cursor-pointer tombol-ikon-sentuh" title="Ubah perkara" aria-label="Ubah perkara ' + escapeHtml(c.noPerkara) + '"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>' +
              '<button type="button" data-del-id="' + escapeHtml(c.id) + '" class="p-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-[#F05A4A] cursor-pointer tombol-ikon-sentuh" title="Hapus perkara" aria-label="Hapus perkara ' + escapeHtml(c.noPerkara) + '"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>' +
            '</div>' +
          '</td>'
        : '';

      var isCarryoverRow = activeYearFilter !== 'ALL' && window.Analytics.isCarryoverForYear(c, Number(activeYearFilter));
      var daftarOriginChip = isCarryoverRow
        ? '<br><span class="inline-flex items-center mt-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">Sisa ' + escapeHtml(window.Analytics.getDateYear(c.daftar)) + '</span>'
        : '';

      return '<tr data-open-id="' + escapeHtml(c.id) + '" class="hover:bg-[#F4F7FA]/80 transition-colors cursor-pointer group align-top">' +
        '<td class="py-2.5 px-3 text-center text-slate-400 font-medium whitespace-nowrap tabular-nums">' + (idx + 1) + '</td>' +
        '<td class="py-2.5 px-2.5 whitespace-nowrap"><span class="inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-bold ' + meta.bgLight + ' ' + meta.textDark + '">' + escapeHtml(c.stage) + '</span></td>' +
        '<td class="py-2.5 px-2.5 font-bold text-[#10203A] break-words max-w-[165px] group-hover:text-[#0FA4A4] transition-colors">' + escapeHtml(c.noPerkara) + '</td>' +
        '<td class="py-2.5 px-2.5 whitespace-normal break-words max-w-[195px] leading-snug" title="' + escapeHtml(c.pemohon) + '">' + escapeHtml(c.pemohon) + '</td>' +
        '<td class="py-2.5 px-2.5 whitespace-nowrap text-slate-600 tabular-nums">' + escapeHtml(window.Analytics.formatDateID(c.daftar)) + daftarOriginChip + '</td>' +
        '<td class="py-2.5 px-2.5 whitespace-normal break-words max-w-[155px] text-slate-600 font-medium leading-snug">' + escapeHtml(c.noUpaya || '-') + '</td>' +
        '<td class="py-2.5 px-2.5 whitespace-nowrap text-slate-600 tabular-nums">' + escapeHtml(window.Analytics.formatDateID(c.putus)) + '</td>' +
        '<td class="py-2.5 px-2.5 whitespace-nowrap text-center">' + durDisplay + '</td>' +
        '<td class="py-2.5 px-3 whitespace-normal break-words min-w-[165px] max-w-[215px]">' +
          '<div class="flex flex-col gap-1 items-start">' + statusBadge +
          '<span class="text-[11px] text-slate-500 leading-snug break-words" title="' + escapeHtml(c.tahap) + '">' + escapeHtml(c.tahap) + '</span></div>' +
        '</td>' +
        adminTd +
      '</tr>';
    }).join('');

    refreshIcons();
  }

  // =========================================================================
  // RENDER VIEW 2B: SISA TAHUN SEBELUMNYA (CARRYOVER)
  // =========================================================================
  function renderCarryoverWorkspace() {
    var coYear = getEffectiveCarryoverYear();
    var sum = window.Analytics.computeCarryoverSummary(allCases, coYear);
    var todayIso = window.Analytics.getTodayIsoLocal();

    var coSelect = document.getElementById('carryoverYearFilter');
    if (coSelect) coSelect.value = String(coYear);

    document.getElementById('carryoverViewTitle').textContent = 'Sisa Tahun Sebelumnya (Acuan ' + coYear + ')';
    document.getElementById('carryoverViewSub').textContent =
      'Perkara terdaftar tahun ≤ ' + (coYear - 1) + ' yang belum putus sebelum 1 Jan ' + coYear + ' dan terbawa menjadi beban kerja tahun ' + coYear + '.';
    document.getElementById('btnCoJumpDashboardText').textContent = 'Lihat Beban ' + coYear + ' di Dasbor';
    var carryoverScopeNote = document.getElementById('carryoverScopeNote');
    if (carryoverScopeNote) {
      var labelCo = window.Sistem && window.Sistem.labelCakupan
        ? window.Sistem.labelCakupan(allCases, {
            filterTahun: String(coYear),
            jumlahBarisFilter: sum.all.length,
            jumlahNomorUnikFilter: Object.keys(sum.all.reduce(function (acc, c) {
              var k = window.Sistem.kunciNomor(c.noPerkara);
              if (k) acc[k] = true;
              return acc;
            }, {})).length,
          })
        : null;
      carryoverScopeNote.textContent = labelCo
        ? 'Sisa tahun lalu memakai tanggal daftar tahapan (bukan tahun register, bukan tahun buku/file). ' +
          labelCo.teksRingkas
        : '';
    }

    // 3 Kartu KPI Sisa
    document.getElementById('coKpiUnsettledLabel').textContent = 'Belum Putus di Tahun ' + coYear;
    document.getElementById('coKpiUnsettled').textContent = sum.unsettled.length;
    document.getElementById('coKpiUnsettledSub').textContent =
      sum.byStageUnsettled.Banding + ' Banding • ' + sum.byStageUnsettled.Kasasi + ' Kasasi • ' + sum.byStageUnsettled.PK + ' PK • ' + sum.byStageUnsettled.Eksekusi + ' Eksekusi';

    document.getElementById('coKpiSettledLabel').textContent = 'Putus di Tahun ' + coYear;
    document.getElementById('coKpiSettled').textContent = sum.settledInYear.length;
    var pctResolved = sum.all.length ? (sum.settledInYear.length / sum.all.length) * 100 : 0;
    document.getElementById('coKpiSettledSub').textContent =
      sum.all.length ? (formatNumberID(pctResolved, 1) + '% sisa selesai di ' + coYear) : 'Belum ada sisa diselesaikan';

    document.getElementById('coKpiTotalLabel').textContent = 'Total Sisa Masuk ' + coYear;
    document.getElementById('coKpiTotal').textContent = sum.all.length;
    var originKeys = Object.keys(sum.byOriginYear).sort();
    document.getElementById('coKpiTotalSub').textContent = originKeys.length
      ? originKeys.map(function (yr) { return sum.byOriginYear[yr] + ' dari ' + yr; }).join(' • ')
      : 'Tidak ada sisa dari ≤ ' + (coYear - 1);

    // Highlight kartu KPI & tab status aktif
    var cardMap = {
      unsettled: document.getElementById('coCardUnsettled'),
      settled: document.getElementById('coCardSettled'),
      all: document.getElementById('coCardAll'),
    };
    Object.keys(cardMap).forEach(function (k) {
      if (!cardMap[k]) return;
      cardMap[k].classList.toggle('ring-2', k === activeCarryoverStatus);
      cardMap[k].classList.toggle('ring-[#0FA4A4]/50', k === activeCarryoverStatus);
    });

    document.getElementById('coTabUnsettled').textContent = sum.unsettled.length;
    document.getElementById('coTabSettledLabel').textContent = 'Putus di ' + coYear;
    document.getElementById('coTabSettled').textContent = sum.settledInYear.length;
    document.getElementById('coTabAll').textContent = sum.all.length;

    document.querySelectorAll('.co-status-tab').forEach(function (btn) {
      var st = btn.getAttribute('data-co-status');
      btn.className = st === activeCarryoverStatus
        ? 'co-status-tab px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer bg-[#0B1F3A] text-white shadow-xs'
        : 'co-status-tab px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer bg-[#F4F7FA] text-slate-600 hover:bg-slate-200';
    });

    // Saring daftar berdasarkan status, tahapan, dan pencarian
    var sourceList = activeCarryoverStatus === 'unsettled'
      ? sum.unsettled
      : activeCarryoverStatus === 'settled'
        ? sum.settledInYear
        : sum.all;

    var q = carryoverSearchQuery.trim().toLowerCase();
    var filtered = sourceList.filter(function (c) {
      if (activeCarryoverStage !== 'ALL' && c.stage !== activeCarryoverStage) return false;
      if (q && !matchesSearch(c, q)) return false;
      return true;
    });

    var tbody = document.getElementById('carryoverTableBody');
    var emptyEl = document.getElementById('carryoverEmptyState');
    var altJumpWrap = document.getElementById('carryoverAltJumpWrap');

    var statusTextMap = {
      unsettled: 'Belum Putus di ' + coYear,
      settled: 'Putus di ' + coYear,
      all: 'Semua Sisa Masuk ' + coYear,
    };
    document.getElementById('carryoverTableSummary').textContent =
      'Menampilkan ' + filtered.length + ' dari ' + sum.all.length + ' baris sisa tahun ≤ ' + (coYear - 1) + ' (' + statusTextMap[activeCarryoverStatus] + ')';

    if (filtered.length === 0) {
      tbody.innerHTML = '';
      emptyEl.classList.remove('hidden');

      altCarryoverJumpYear = null;
      var altCount = 0;
      if (sum.all.length === 0) {
        var availYears = window.Analytics.getAvailableWorkloadYears(allCases);
        for (var yi = 0; yi < availYears.length; yi++) {
          var candY = availYears[yi];
          if (candY === coYear) continue;
          var candSum = window.Analytics.computeCarryoverSummary(allCases, candY);
          if (candSum.unsettled.length > 0) {
            altCarryoverJumpYear = candY;
            altCount = candSum.unsettled.length;
            break;
          }
        }
        document.getElementById('carryoverEmptyTitle').textContent =
          'Tidak ada sisa perkara dari tahun ≤ ' + (coYear - 1) + ' untuk tahun ' + coYear;
        document.getElementById('carryoverEmptyDesc').textContent = altCarryoverJumpYear
          ? ('Seluruh perkara terdaftar ≤ ' + (coYear - 1) + ' sudah putus sebelum tahun ' + coYear + '. Saat ini terdapat ' + altCount + ' perkara belum putus yang menjadi sisa tahun lalu pada acuan tahun ' + altCarryoverJumpYear + '.')
          : ('Seluruh perkara dari tahun ≤ ' + (coYear - 1) + ' telah diputus sebelum tahun ' + coYear + '.');
        if (altCarryoverJumpYear) {
          document.getElementById('btnCarryoverAltJumpText').textContent =
            'Lihat Sisa Masuk ' + altCarryoverJumpYear + ' (' + altCount + ' belum putus)';
          altJumpWrap.classList.remove('hidden');
        } else {
          altJumpWrap.classList.add('hidden');
        }
      } else {
        document.getElementById('carryoverEmptyTitle').textContent = 'Tidak ada perkara yang sesuai filter';
        document.getElementById('carryoverEmptyDesc').textContent =
          'Coba ubah tab status (Belum Putus / Putus di ' + coYear + ' / Semua Sisa), tahapan, atau kata kunci pencarian.';
        altJumpWrap.classList.add('hidden');
      }
      refreshIcons();
      return;
    }

    emptyEl.classList.add('hidden');
    altJumpWrap.classList.add('hidden');

    tbody.innerHTML = filtered.map(function (c, idx) {
      var meta = STAGE_META[c.stage] || STAGE_META.Banding;
      var dYear = window.Analytics.getDateYear(c.daftar);
      var pYear = window.Analytics.getDateYear(c.putus);
      var coStatus = window.Analytics.getCarryoverYearStatus(c, coYear);

      var durDisplay = '';
      if (pYear !== null) {
        var durPutus = window.Analytics.diffDays(c.daftar, c.putus);
        durDisplay = durPutus !== null
          ? '<span class="font-bold text-[#10203A] tabular-nums">' + durPutus + ' hr</span><div class="text-[10px] text-slate-400">s.d. putus</div>'
          : '<span class="text-slate-400">-</span>';
      } else {
        var durBerjalan = window.Analytics.diffDays(c.daftar, todayIso);
        durDisplay = durBerjalan !== null
          ? '<span class="font-bold text-amber-700 tabular-nums">' + durBerjalan + ' hr</span><div class="text-[10px] text-amber-600">berjalan</div>'
          : '<span class="text-slate-400">-</span>';
      }

      var statusBadge = '';
      if (coStatus === 'settled') {
        statusBadge = '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap"><span class="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></span>Putus di ' + coYear + '</span>';
      } else if (pYear !== null && pYear > coYear) {
        statusBadge = '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 whitespace-nowrap"><span class="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"></span>Belum Putus di ' + coYear + ' (Putus ' + pYear + ')</span>';
      } else {
        statusBadge = '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 whitespace-nowrap"><span class="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"></span>Belum Putus (Proses)</span>';
      }

      return '<tr data-open-id="' + escapeHtml(c.id) + '" class="hover:bg-[#F4F7FA]/80 transition-colors cursor-pointer group align-top">' +
        '<td class="py-2.5 px-3 text-center text-slate-400 font-medium whitespace-nowrap tabular-nums">' + (idx + 1) + '</td>' +
        '<td class="py-2.5 px-2.5 whitespace-nowrap"><span class="inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-bold ' + meta.bgLight + ' ' + meta.textDark + '">' + escapeHtml(c.stage) + '</span></td>' +
        '<td class="py-2.5 px-2.5 whitespace-nowrap"><span class="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200 tabular-nums">Sisa ' + escapeHtml(dYear || '-') + '</span></td>' +
        '<td class="py-2.5 px-2.5 font-bold text-[#10203A] break-words max-w-[165px] group-hover:text-[#0FA4A4] transition-colors">' + escapeHtml(c.noPerkara) + '</td>' +
        '<td class="py-2.5 px-2.5 whitespace-normal break-words max-w-[195px] leading-snug" title="' + escapeHtml(c.pemohon) + '">' + escapeHtml(c.pemohon) + '</td>' +
        '<td class="py-2.5 px-2.5 whitespace-nowrap text-slate-600 tabular-nums">' + escapeHtml(window.Analytics.formatDateID(c.daftar)) + '</td>' +
        '<td class="py-2.5 px-2.5 whitespace-nowrap text-slate-600 tabular-nums">' + escapeHtml(window.Analytics.formatDateID(c.putus)) + '</td>' +
        '<td class="py-2.5 px-2.5 whitespace-nowrap text-center">' + durDisplay + '</td>' +
        '<td class="py-2.5 px-3 whitespace-normal break-words min-w-[175px] max-w-[225px]">' +
          '<div class="flex flex-col gap-1 items-start">' + statusBadge +
          '<span class="text-[11px] text-slate-500 leading-snug break-words" title="' + escapeHtml(c.tahap) + '">' + escapeHtml(c.tahap) + '</span></div>' +
        '</td>' +
      '</tr>';
    }).join('');

    refreshIcons();
  }

  // =========================================================================
  // RENDER VIEW 3: AUDIT & QC WORKSPACE
  // =========================================================================
  // =========================================================================
  // SYS-05/07: PANEL QC KELENGKAPAN + AGING (di dalam Audit & QC)
  // Publik hanya membaca dan membuka detail; edit + ekspor CSV QC khusus
  // admin. Tidak ada menu/akses tulis baru untuk publik.
  // =========================================================================
  function kartuRingkasanQc(label, nilai, sub) {
    return '<div class="p-3 rounded-xl border border-[#E6ECF2] bg-[#F8FAFC]">' +
      '<p class="text-[10.5px] font-semibold text-slate-500 leading-snug">' + escapeHtml(label) + '</p>' +
      '<p class="text-xl font-extrabold text-[#10203A] mt-1 tabular-nums">' + escapeHtml(nilai) + '</p>' +
      (sub ? '<p class="text-[10.5px] text-slate-500 mt-0.5 leading-snug">' + escapeHtml(sub) + '</p>' : '') +
      '</div>';
  }
  function tombolEditAdmin(caseId, noPerkara) {
    if (!isAdmin() || !caseId) return '';
    return '<button type="button" data-edit-id="' + escapeHtml(caseId) +
      '" class="no-print shrink-0 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#2E7CF6] text-[10.5px] font-bold cursor-pointer" ' +
      'aria-label="Edit ' + escapeHtml(noPerkara) + '">Edit</button>';
  }
  function renderPanelQcSistem(m, casesCakupan) {
    var ringkasanEl = document.getElementById('qcSysRingkasan');
    if (!ringkasanEl || !m.qcKelengkapan) return;
    var r = m.qcKelengkapan.ringkasan;
    var perTahun = Object.keys(r.pemohonKosongPerTahunBuku).sort().map(function (y) {
      return y + ': ' + r.pemohonKosongPerTahunBuku[y];
    }).join(' • ');
    ringkasanEl.innerHTML = [
      kartuRingkasanQc('Pemohon kosong', r.pemohonKosong,
        'Banding ' + r.pemohonKosongPerTahapan.Banding + ' • Kasasi ' +
        r.pemohonKosongPerTahapan.Kasasi + ' • PK ' + r.pemohonKosongPerTahapan.PK +
        ' • Eksekusi ' + r.pemohonKosongPerTahapan.Eksekusi +
        (perTahun ? ' | Tahun buku ' + perTahun : '')),
      kartuRingkasanQc('Pemohon berbeda antar-tahapan', r.pemohonBerbeda, 'Nomor sama, nama berbeda'),
      kartuRingkasanQc('Tanpa tahapan sebelumnya', r.tanpaTahapanSebelumnya, 'Pada cakupan filter ini'),
      kartuRingkasanQc('Duplikat nomor + tahapan', r.duplikatNomorTahapan,
        r.barisDuplikatNomorTahapan + ' baris terkait'),
      kartuRingkasanQc('Selesai, tonggak akhir belum', r.selesaiTonggakBelum,
        'Dari ' + r.selesai + ' baris selesai'),
      kartuRingkasanQc('Total cakupan', r.totalBaris + ' baris',
        r.selesai + ' selesai • ' + r.proses + ' proses'),
    ].join('');

    // Pilihan tahun buku filter mengikuti data cakupan (dinamis).
    var tahunSelect = document.getElementById('qcFilterTahunBuku');
    if (tahunSelect) {
      var terpilih = tahunSelect.value || 'ALL';
      var tahunAda = {};
      (casesCakupan || []).forEach(function (c) {
        var y = window.Sistem.tahunBukuBaris(c);
        if (y) tahunAda[y] = true;
      });
      tahunSelect.innerHTML = '<option value="ALL">Semua tahun buku</option>' +
        Object.keys(tahunAda).sort().map(function (y) {
          return '<option value="' + y + '">Tahun buku ' + y + '</option>';
        }).join('');
      tahunSelect.value = tahunAda[terpilih] ? terpilih : 'ALL';
    }

    var filter = {
      kategori: (document.getElementById('qcFilterKategori') || {}).value || 'ALL',
      stage: (document.getElementById('qcFilterTahapan') || {}).value || 'ALL',
      tahunBuku: tahunSelect ? tahunSelect.value : 'ALL',
      cari: (document.getElementById('qcCariTemuan') || {}).value || '',
    };
    var temuan = window.Sistem.saringTemuanQc(m.qcKelengkapan.temuan, filter);
    document.getElementById('qcSysInfo').textContent =
      'Menampilkan ' + temuan.length + ' dari ' + r.totalTemuan +
      ' temuan kelengkapan pada cakupan ini.' +
      (isAdmin() ? '' : ' Masuk sebagai admin untuk edit dan ekspor CSV QC.');
    var listEl = document.getElementById('qcSysTemuanList');
    listEl.innerHTML = temuan.length ? temuan.slice(0, 200).map(function (t) {
      return '<li class="p-3 rounded-xl bg-amber-50/60 border border-amber-100 flex items-start gap-2">' +
        '<button type="button" data-open-id="' + escapeHtml(t.caseId) +
        '" class="flex-1 min-w-0 text-left cursor-pointer group">' +
        '<p class="font-bold text-[#10203A] group-hover:text-amber-700">' +
        escapeHtml(t.label + ' — ' + t.noPerkara + ' (' + t.stage +
          (t.tahunBuku ? ', tahun buku ' + t.tahunBuku : '') + ')') + '</p>' +
        '<p class="text-[11px] text-slate-600 mt-0.5 leading-relaxed">' +
        escapeHtml(t.pesan) + '</p></button>' +
        tombolEditAdmin(t.caseId, t.noPerkara) + '</li>';
    }).join('') + (temuan.length > 200
      ? '<li class="p-2 text-[11px] text-slate-500">…dan ' + (temuan.length - 200) +
        ' temuan lain. Persempit filter atau ekspor CSV QC (admin) untuk daftar penuh.</li>'
      : '')
      : '<li class="p-3 rounded-xl bg-emerald-50 text-emerald-700 font-medium">Tidak ada temuan kelengkapan pada filter ini.</li>';

    // SYS-07 aging + checklist, urut paling lama.
    var ambangEl = document.getElementById('qcAmbangAging');
    if (ambangEl) ambangEl.textContent = window.Sistem.teksAmbangAging();
    var agingEl = document.getElementById('qcAgingRingkasan');
    var agingListEl = document.getElementById('qcAgingList');
    if (m.aging && agingEl && agingListEl) {
      var ra = m.aging.ringkasan;
      agingEl.innerHTML = [
        kartuRingkasanQc('Dalam Proses', ra.totalProses, 'Acuan ' + ra.tanggalAcuan),
        kartuRingkasanQc('Perhatian', ra.perhatian, 'Melewati ambang awal'),
        kartuRingkasanQc('Mendesak', ra.mendesak, 'Perlu tindak lanjut'),
        kartuRingkasanQc('Sangat lama', ra.sangatLama, 'Prioritas pemeriksaan'),
        kartuRingkasanQc('Checklist melompat', ra.checklistLompat,
          'Item kosong sebelum tonggak terjauh'),
        kartuRingkasanQc('Tanpa tanggal', ra.tanpaTanggal,
          'Tonggak terakhir tidak terbaca'),
      ].join('');
      var tampil = m.aging.daftar.filter(function (h) {
        return h.kategori !== 'Normal' || h.checklistLompat.length;
      }); // termasuk kategori Tanpa tanggal
      agingListEl.innerHTML = tampil.length ? tampil.map(function (h) {
        var warna = h.kategori === 'Sangat lama'
          ? 'bg-rose-100 text-rose-800 border-rose-200'
          : h.kategori === 'Mendesak'
            ? 'bg-amber-100 text-amber-800 border-amber-200'
            : 'bg-yellow-50 text-yellow-800 border-yellow-200';
        var sisa = h.checklistSisa.map(function (i) { return i.label; }).join(', ');
        var lompat = h.checklistLompat.length
          ? ' Checklist melompat: ' + h.checklistLompat.map(function (i) { return i.label; }).join(', ') + '.'
          : '';
        return '<li class="p-3 rounded-xl bg-[#F8FAFC] border border-[#E6ECF2] flex items-start gap-2">' +
          '<button type="button" data-open-id="' + escapeHtml(h.caseId) +
          '" class="flex-1 min-w-0 text-left cursor-pointer group">' +
          '<p class="font-bold text-[#10203A] group-hover:text-[#0FA4A4]">' +
          escapeHtml(h.noPerkara + ' (' + h.stage + ') — ' + h.tahap) +
          ' <span class="inline-flex px-1.5 py-0.5 rounded-md border text-[10px] font-bold ' +
          warna + '">' + escapeHtml(h.kategori) + ' • ' +
          (h.umurHari === null ? 'tanpa tanggal' : h.umurHari + ' hari') + '</span></p>' +
          '<p class="text-[11px] text-slate-600 mt-0.5 leading-relaxed">' +
          escapeHtml('Tonggak terakhir: ' +
            (h.tonggakTerakhir
              ? h.tonggakTerakhir.label + ' ' + window.Analytics.formatDateID(h.tonggakTerakhir.tanggal)
              : 'tidak ada tanggal sah') +
            '. Checklist belum lengkap: ' + (sisa || 'tidak ada') + '.' + lompat) +
          '</p></button>' + tombolEditAdmin(h.caseId, h.noPerkara) + '</li>';
      }).join('')
        : '<li class="p-3 rounded-xl bg-emerald-50 text-emerald-700 font-medium">Tidak ada baris Dalam Proses melewati ambang Perhatian pada cakupan ini.</li>';
    }
  }

  // Ekspor CSV QC khusus admin; sel formula dinetralkan di sistem.js.
  function exportCsvQc() {
    if (!requireAdmin('mengekspor CSV QC')) return;
    var casesCakupan = getCasesForYearFilter();
    var m = hitungMetrik(casesCakupan, activeTrendYear);
    if (!m.qcKelengkapan) return;
    var filter = {
      kategori: (document.getElementById('qcFilterKategori') || {}).value || 'ALL',
      stage: (document.getElementById('qcFilterTahapan') || {}).value || 'ALL',
      tahunBuku: (document.getElementById('qcFilterTahunBuku') || {}).value || 'ALL',
      cari: (document.getElementById('qcCariTemuan') || {}).value || '',
    };
    var temuan = window.Sistem.saringTemuanQc(m.qcKelengkapan.temuan, filter);
    var label = labelCakupanAktif(casesCakupan);
    var csv = window.Sistem.buatCsvQc(temuan,
      label ? label.teksRingkas + ' ' + label.teksFilter : '');
    var blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'qc-kelengkapan-kertas-kerja-prk.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    showToast('Berhasil mengekspor ' + temuan.length + ' temuan QC ke CSV.', 'success');
  }

  function renderQcWorkspace() {
    var casesCakupanQc = getCasesForYearFilter();
    var m = hitungMetrik(casesCakupanQc, activeTrendYear);
    var qcScopeNote = document.getElementById('qcScopeNote');
    if (qcScopeNote) {
      var labelQc = labelCakupanAktif(casesCakupanQc);
      qcScopeNote.textContent = labelQc
        ? labelQc.teksRingkas + ' ' + labelQc.teksFilter +
          ' Temuan lintas tahapan dinilai pada cakupan filter ini.'
        : '';
    }
    renderPanelQcSistem(m, casesCakupanQc);
    var sumBadge = document.getElementById('qcViewSummary');
    sumBadge.textContent = m.qcFindings.length + ' Temuan QC • ' + m.completionNotes.length + ' Perlu Dilengkapi/Verifikasi • ' + m.waitingReturn.length + ' Tunggu Berkas';

    var fList = document.getElementById('qcViewFindingsList');
    if (m.qcFindings.length === 0) {
      fList.innerHTML = '<li class="p-3 rounded-xl bg-emerald-50 text-emerald-700 font-medium">Tidak ada anomali pada aturan QC yang diperiksa (lihat definisi di atas) dalam cakupan filter tahun daftar/putus aktif. Ini bukan jaminan seluruh checklist/data lengkap.</li>';
    } else {
      fList.innerHTML = m.qcFindings.map(function (f) {
        return '<li class="p-3 rounded-xl bg-rose-50/60 border border-rose-100">' +
          '<button type="button" data-open-id="' + escapeHtml(f.caseId) + '" class="w-full text-left cursor-pointer group">' +
            '<p class="font-bold text-[#10203A] group-hover:text-[#F05A4A]">' + escapeHtml(f.title) + '</p>' +
            '<p class="text-[11px] text-slate-600 mt-0.5 leading-relaxed">' + escapeHtml(f.message) + '</p>' +
          '</button>' +
        '</li>';
      }).join('');
    }

    var cList = document.getElementById('qcViewCompletionList');
    if (m.completionNotes.length === 0) {
      cList.innerHTML = '<li class="p-3 rounded-xl bg-emerald-50 text-emerald-700 font-medium">Tidak ada catatan perlu dilengkapi/verifikasi pada cakupan ini.</li>';
    } else {
      cList.innerHTML = m.completionNotes.map(function (n) {
        return '<li class="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80">' +
          '<button type="button" data-open-id="' + escapeHtml(n.caseId) + '" class="w-full text-left cursor-pointer group">' +
            '<p class="font-bold text-[#10203A] group-hover:text-amber-700">' + escapeHtml(n.title) + '</p>' +
            '<p class="text-[11px] text-slate-600 mt-0.5 leading-relaxed">' + escapeHtml(n.message) + '</p>' +
          '</button>' +
        '</li>';
      }).join('');
    }

    var wList = document.getElementById('qcViewWaitingList');
    if (m.waitingReturn.length === 0) {
      wList.innerHTML = '<p class="p-3 rounded-xl bg-emerald-50 text-emerald-700 font-medium">Semua perkara putus telah diterima kembali berkasnya.</p>';
    } else {
      wList.innerHTML = m.waitingReturn.map(function (w) {
        return '<button type="button" data-open-id="' + escapeHtml(w.id) + '" class="w-full text-left p-3 rounded-xl bg-amber-50/70 hover:bg-amber-100/70 border border-amber-200/80 transition-colors cursor-pointer flex items-center justify-between gap-2">' +
          '<div class="min-w-0">' +
            '<p class="font-bold text-[#10203A] truncate">' + escapeHtml(w.noPerkara) + '</p>' +
            '<p class="text-[11px] text-slate-600 truncate">' + escapeHtml(w.stage + ' • Putus ' + window.Analytics.formatDateID(w.putus)) + '</p>' +
          '</div>' +
          '<span class="text-[10.5px] font-bold text-amber-800 shrink-0">Detail →</span>' +
        '</button>';
      }).join('');
    }

    var lList = document.getElementById('qcViewLinksList');
    var bTot = m.byStage.Banding.total;
    var b2kPct = bTot ? formatNumberID((m.bandingToKasasiCount / bTot) * 100, 1) : '0,0';
    var html = '<li class="p-3 rounded-xl bg-[#EDFBFB] border border-[#CBEFEE]">' +
      '<p class="font-bold text-[#0B6F78]">Banding → Kasasi: ' + m.bandingToKasasiCount + ' nomor unik dari ' + bTot + ' baris Banding (' + b2kPct + '%)</p>' +
      '<p class="text-[11px] text-slate-600 mt-1 leading-relaxed">Rekonsiliasi cakupan filter tahun ini: total ' + m.kasasiTotalRows + ' baris Kasasi = ' + m.kasasiLinkedRows + ' terhubung ke Banding + ' + m.kasasiUnlinkedRows + ' tanpa baris Banding pada cakupan ini (bandingnya di luar cakupan filter, tidak tercatat di kertas kerja ini, atau format nomornya berbeda).</p>' +
      '<div class="flex flex-wrap gap-1.5 mt-2">' +
      m.bandingToKasasiNums.slice(0, 10).map(function (noP) {
        var shortN = noP.replace('/PTUN.PLG', '');
        return '<button type="button" data-open-no="' + escapeHtml(noP) + '" data-open-stage="Kasasi" class="px-2 py-0.5 rounded-md bg-white hover:bg-[#0FA4A4] hover:text-white text-[10.5px] font-semibold text-[#10203A] border border-[#CBEFEE] transition-colors cursor-pointer">' + escapeHtml(shortN) + '</button>';
      }).join('') +
      (m.bandingToKasasiNums.length > 10 ? '<span class="text-[10.5px] text-slate-500 self-center">+' + (m.bandingToKasasiNums.length - 10) + ' lainnya</span>' : '') +
      '</div></li>';

    m.parallelLinks.forEach(function (pl) {
      html += '<li class="p-3 rounded-xl bg-[#F4F7FA] border border-[#E6ECF2]">' +
        '<p class="font-bold text-[#10203A]">Paralel ' + escapeHtml(pl.stages.join(' & ')) + '</p>' +
        '<button type="button" data-open-no="' + escapeHtml(pl.noPerkara) + '" data-open-stage="' + escapeHtml(pl.stages[0]) + '" class="mt-1 text-xs font-bold text-[#0FA4A4] hover:underline cursor-pointer">' + escapeHtml(pl.noPerkara) + ' →</button>' +
      '</li>';
    });
    lList.innerHTML = html;
    refreshIcons();
  }

  // =========================================================================
  // RENDER VIEW 4: LOG AKTIVITAS (AUDIT_LOG)
  // =========================================================================
  // SYS-08 v3.7.1: filter + paginasi cursor Log Aktivitas dan panel
  // batch impor/undo. Backend lama tetap aman: filter yang tidak dikenal
  // diabaikan server lama dan panel batch menampilkan pesan fallback.
  var auditCursorBerikutnya = null;
  var auditFilterAktif = {};
  function bacaFilterAudit() {
    function nilai(id) {
      var el = document.getElementById(id);
      return el ? el.value.trim() : '';
    }
    var f = { limit: 50 };
    if (nilai('auditFilterNo')) f.noPerkara = nilai('auditFilterNo');
    if (nilai('auditFilterTahapan')) f.tahapan = nilai('auditFilterTahapan');
    if (nilai('auditFilterAksi')) f.aksi = nilai('auditFilterAksi');
    if (nilai('auditFilterAktor')) f.aktor = nilai('auditFilterAktor');
    if (nilai('auditFilterDari')) f.tanggalDari = nilai('auditFilterDari');
    if (nilai('auditFilterSampai')) f.tanggalSampai = nilai('auditFilterSampai');
    return f;
  }
  function barisAuditHtml(l) {
    var tambahan = '';
    if (l.sumberVerifikasi) {
      tambahan += '<br><span class="text-slate-500">Sumber: ' + escapeHtml(l.sumberVerifikasi) +
        (l.catatanSumber ? ' — ' + escapeHtml(l.catatanSumber) : '') + '</span>';
    }
    if (l.batchId) {
      tambahan += '<br><span class="text-slate-500">Batch: ' + escapeHtml(l.batchId) + '</span>';
    }
    return '<tr class="hover:bg-[#F4F7FA]/60">' +
      '<td class="py-2.5 px-4 whitespace-nowrap text-slate-500 tabular-nums">' + escapeHtml(l.waktu) + '</td>' +
      '<td class="py-2.5 px-3 font-bold text-[#10203A]">' + escapeHtml(l.username) + '</td>' +
      '<td class="py-2.5 px-3"><span class="px-2 py-0.5 rounded-md bg-[#EDFBFB] text-[#0B6F78] font-bold text-[10.5px]">' + escapeHtml(l.aksi) + '</span></td>' +
      '<td class="py-2.5 px-3 font-medium text-slate-700">' + escapeHtml(l.tahapan + (l.noPerkara && l.noPerkara !== '-' ? ' • ' + l.noPerkara : '')) + '</td>' +
      '<td class="py-2.5 px-4 text-slate-600">' + escapeHtml(l.ringkasan) + tambahan + '</td>' +
    '</tr>';
  }
  function renderAuditWorkspace(halamanBerikutnya) {
    var loggedLive = isAdmin() && window.API.isLiveMode();
    document.getElementById('auditViewAuthPrompt').classList.toggle('hidden', loggedLive);
    document.getElementById('auditViewTableWrap').classList.toggle('hidden', !loggedLive);
    var filterBox = document.getElementById('auditFilterBox');
    if (filterBox) filterBox.classList.toggle('hidden', !loggedLive);
    var batchBox = document.getElementById('batchImporBox');
    if (batchBox) batchBox.classList.toggle('hidden', !loggedLive);
    if (!loggedLive) return;

    var tbody = document.getElementById('auditViewTbody');
    var info = document.getElementById('auditFilterInfo');
    var btnBerikutnya = document.getElementById('btnAuditBerikutnya');
    if (!halamanBerikutnya) {
      auditFilterAktif = bacaFilterAudit();
      auditCursorBerikutnya = null;
      tbody.innerHTML = '<tr><td colspan="5" class="py-8 text-center text-slate-400">Memuat riwayat AUDIT_LOG...</td></tr>';
    }
    var payload = Object.assign({}, auditFilterAktif);
    if (halamanBerikutnya && auditCursorBerikutnya) payload.cursor = auditCursorBerikutnya;
    window.API.call('admin.audit.list', payload, { silent: true })
      .then(function (res) {
        var logs = res.logs || [];
        if (!halamanBerikutnya) logAuditTerakhir = logs;
        var backendBaru = !!res.filter;
        auditCursorBerikutnya = backendBaru ? (res.nextCursor || null) : null;
        if (info) {
          info.textContent = backendBaru
            ? ('Menampilkan ' + logs.length + ' dari ' + (res.total != null ? res.total : logs.length) +
               ' log yang cocok dengan filter' + (res.adaBerikutnya ? '; masih ada halaman berikutnya.' : '.'))
            : 'Backend yang terpasang belum mendukung filter/paginasi audit (perlu v2.4.0); menampilkan log terakhir tanpa filter.';
        }
        if (btnBerikutnya) btnBerikutnya.classList.toggle('hidden', !auditCursorBerikutnya);
        if (!logs.length && !halamanBerikutnya) {
          tbody.innerHTML = '<tr><td colspan="5" class="py-8 text-center text-slate-400">Belum ada aktivitas tercatat untuk filter ini.</td></tr>';
          return;
        }
        var html = logs.map(barisAuditHtml).join('');
        if (halamanBerikutnya) tbody.innerHTML += html;
        else tbody.innerHTML = html;
      })
      .catch(function (err) {
        tbody.innerHTML = '<tr><td colspan="5" class="py-6 text-center text-rose-600">' + escapeHtml(err.message) + '</td></tr>';
      });
  }

  function muatBatchImpor() {
    if (!requireAdmin('melihat batch impor')) return;
    var list = document.getElementById('batchImporList');
    var detail = document.getElementById('batchImporDetail');
    if (!list) return;
    list.innerHTML = '<p class="text-slate-500">Memuat daftar batch impor…</p>';
    if (detail) detail.innerHTML = '';
    window.API.call('admin.importBatch.list', { limit: 20 }, { silent: true })
      .then(function (res) {
        var batches = res.batches || [];
        if (!batches.length) {
          list.innerHTML = '<p class="text-slate-500">Belum ada batch impor tercatat. Batch pertama akan muncul sesudah impor Excel berikutnya.</p>';
          return;
        }
        list.innerHTML = batches.map(function (b) {
          return '<div class="flex flex-wrap items-center gap-2 border border-[#E6ECF2] rounded-xl px-3 py-2">' +
            '<span class="font-bold text-[#10203A]">' + escapeHtml(b.batchId) + '</span>' +
            '<span>' + escapeHtml(b.waktu) + ' • ' + escapeHtml(b.username) + ' • ' +
            escapeHtml(b.mode) + ' • Tahun ' + escapeHtml(b.tahunBuku) + ' • ' +
            escapeHtml((b.tahapan || []).join(', ')) + '</span>' +
            '<span>tambah ' + b.jumlahTambah + ', ubah ' + b.jumlahUbah +
            ', hapus ' + b.jumlahHapus + ', tetap ' + b.jumlahTetap + '</span>' +
            '<span class="px-2 py-0.5 rounded-md bg-slate-100 font-bold">' + escapeHtml(b.status) + '</span>' +
            '<button type="button" data-batch-pratinjau="' + escapeHtml(b.batchId) +
            '" class="px-2.5 py-1 rounded-lg bg-white border border-slate-300 font-semibold cursor-pointer">Pratinjau</button>' +
            (b.dapatDiundo
              ? '<button type="button" data-batch-undo="' + escapeHtml(b.batchId) +
                '" class="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer">Undo Batch</button>'
              : '<span class="text-slate-400">' + escapeHtml(b.alasanTidakDapatDiundo || '') + '</span>') +
          '</div>';
        }).join('');
        list.querySelectorAll('[data-batch-pratinjau]').forEach(function (btn) {
          btn.addEventListener('click', function () { pratinjauBatchImpor(btn.getAttribute('data-batch-pratinjau')); });
        });
        list.querySelectorAll('[data-batch-undo]').forEach(function (btn) {
          btn.addEventListener('click', function () { undoBatchImporUi(btn.getAttribute('data-batch-undo')); });
        });
      })
      .catch(function (err) {
        list.innerHTML = '<p class="text-amber-800">Daftar batch belum tersedia: ' +
          escapeHtml(err.message) +
          ' Bila backend masih versi lama, undo batch belum ada; gunakan snapshot pra-impor unduhan dan restore manual.</p>';
      });
  }

  function pratinjauBatchImpor(batchId) {
    var detail = document.getElementById('batchImporDetail');
    if (!detail) return;
    detail.innerHTML = '<p class="text-slate-500">Memuat pratinjau batch ' + escapeHtml(batchId) + '…</p>';
    window.API.call('admin.importBatch.get', { batchId: batchId }, { silent: true })
      .then(function (res) {
        var b = res.batch || {};
        var html = '<p class="font-bold text-[#10203A]">Pratinjau ' + escapeHtml(b.batchId) +
          ' — ' + escapeHtml(b.mode) + ' Tahun ' + escapeHtml(b.tahunBuku) +
          ' (' + escapeHtml(b.status) + ')</p>' +
          '<p>Sumber: ' + escapeHtml(b.sumberVerifikasi || '-') +
          (b.catatanSumber ? ' — ' + escapeHtml(b.catatanSumber) : '') +
          '. Terdampak: ' + res.totalTerdampak + ' nomor+tahapan' +
          (res.daftarTerpotong ? ' (daftar ditampilkan sebagian)' : '') + '.</p>';
        if (res.peringatan) html += '<p class="text-amber-800">' + escapeHtml(res.peringatan) + '</p>';
        html += '<ul class="list-disc pl-5 space-y-1">' + (res.daftarTerdampak || []).map(function (d) {
          return '<li><strong>' + escapeHtml(d.jenis) + '</strong> ' + escapeHtml(d.stage) +
            ' ' + escapeHtml(d.noPerkara) +
            (d.sebelum ? ' — sebelum: ' + escapeHtml(d.sebelum.pemohon || '-') + ', ' + escapeHtml(d.sebelum.status || '') : '') +
            (d.sesudah ? ' — sesudah: ' + escapeHtml(d.sesudah.pemohon || '-') + ', ' + escapeHtml(d.sesudah.status || '') : '') +
            '</li>';
        }).join('') + '</ul>';
        detail.innerHTML = html;
      })
      .catch(function (err) {
        detail.innerHTML = '<p class="text-rose-600">' + escapeHtml(err.message) + '</p>';
      });
  }

  function undoBatchImporUi(batchId) {
    if (!requireAdmin('meng-undo batch impor')) return;
    if (gerbangTulisPreview && isPreviewOverride) {
      showToast('Undo batch tidak bisa dari pratinjau lokal. Segarkan data server terlebih dahulu.', 'warning');
      return;
    }
    var alasan = window.prompt(
      'Undo batch ' + batchId + ' akan memulihkan snapshot server sebelum impor ' +
      'hanya untuk baris terdampak, dan ditolak bila data itu sudah berubah sesudah impor. ' +
      'Isi alasan undo (wajib, tercatat di Log Aktivitas):', '');
    if (alasan === null) return;
    if (!alasan.trim()) { showToast('Alasan undo wajib diisi.', 'warning'); return; }
    if (!window.confirm('Yakin undo batch ' + batchId + '? Cadangan file tahun dibuat sebelum undo.')) return;
    function kirimUndo(konfirmasiVarian) {
      return window.API.call('admin.importBatch.undo',
        { batchId: batchId, konfirmasi: true, alasanUndo: alasan.trim(),
          konfirmasiVarian: konfirmasiVarian ? true : undefined },
        { timeoutMs: 90000, sesudah: [['perkara.list', { _fresh: true }]] });
    }
    kirimUndo(false).catch(function (err) {
      // Server hanya memblokir undo yang memperkenalkan kembali nomor
      // dan menciptakan pasangan varian TF/PU/KI baru; tawarkan
      // konfirmasi eksplisit lalu kirim ulang (batch yang sama, undo
      // tetap idempoten di server).
      if (err && /varian/i.test(err.message || '') &&
          window.confirm((err.message || '') +
            '\n\nLanjutkan undo dengan konfirmasi eksplisit varian tersebut?')) {
        return kirimUndo(true);
      }
      throw err;
    })
      .then(function (res) {
        showToast((res && res.message) || 'Undo batch selesai.', 'success');
        muatBatchImpor();
        renderAuditWorkspace(false);
        loadData({ force: true, resetOverride: true });
      })
      .catch(function (err) {
        showToast(err.message || 'Undo batch gagal.', 'error');
        muatBatchImpor();
      });
  }

  // =========================================================================
  // MODAL 1: DETAIL TIMELINE LENGKAP
  // =========================================================================
  // =========================================================================
  // SYS-01: PENCOCOKAN TK1/SIPP (KHUSUS ADMIN, READ-ONLY)
  // Mengunggah ekspor cetak_form, memparse di browser, lalu mencocokkan
  // terhadap allCases yang sedang dimuat. Tidak ada panggilan API tulis
  // dan nama para pihak tidak disimpan/ditampilkan/diekspor.
  // =========================================================================
  function handleTk1FileChange(e) {
    var input = e.target;
    if (!requireAdmin('memakai Pencocokan TK1')) { input.value = ''; return; }
    var file = input.files && input.files[0];
    if (!file) return;
    var errBox = document.getElementById('tk1Error');
    errBox.classList.add('hidden');
    window.ExcelParser.ensureSheetJSLoaded()
      .then(function () {
        var reader = new FileReader();
        reader.onerror = function () {
          errBox.textContent = 'Gagal membaca file TK1 dari perangkat.';
          errBox.classList.remove('hidden');
          input.value = '';
        };
        reader.onload = function (ev) {
          try {
            var wb = XLSX.read(new Uint8Array(ev.target.result), { type: 'array', cellDates: false });
            var namaSheet = wb.SheetNames.indexOf('cetak_form') !== -1 ? 'cetak_form' : wb.SheetNames[0];
            var rows = XLSX.utils.sheet_to_json(wb.Sheets[namaSheet], { header: 1, defval: '', raw: true });
            var records = window.Sistem.parseTk1Rows(rows);
            if (records.length === 0) throw new Error('Tidak ada perkara logis terbaca dari file TK1.');
            recordsTk1Terakhir = records;
            hasilPencocokanTk1 = window.Sistem.cocokkanTk1(records, allCases);
            document.getElementById('tk1FileInfo').textContent =
              file.name + ' • sheet ' + namaSheet + ' • ' + records.length +
              ' perkara TK1 dicocokkan dengan ' + allCases.length + ' baris tahapan dasbor yang sedang dimuat.';
            renderPencocokanTk1();
            showToast('Pencocokan TK1 selesai: ' + hasilPencocokanTk1.ringkasan.cocokTahapanTerakhir +
              ' cocok tahapan terakhir dari ' + records.length + ' perkara TK1.', 'success');
          } catch (err) {
            hasilPencocokanTk1 = null;
            recordsTk1Terakhir = null;
            errBox.textContent = 'Gagal memproses file TK1: ' + err.message;
            errBox.classList.remove('hidden');
            renderPencocokanTk1();
          } finally {
            input.value = '';
          }
        };
        reader.readAsArrayBuffer(file);
      })
      .catch(function (err) {
        errBox.textContent = err.message;
        errBox.classList.remove('hidden');
        input.value = '';
      });
  }

  function renderPencocokanTk1() {
    if (!isAdmin()) return;
    if (recordsTk1Terakhir && window.Sistem) {
      hasilPencocokanTk1 = window.Sistem.cocokkanTk1(recordsTk1Terakhir, allCases);
    }
    var info = document.getElementById('tk1DasborInfo');
    if (info) info.textContent = allCases.length + ' baris tahapan dasbor yang sedang dimuat';
    var tk1ScopeNote = document.getElementById('tk1ScopeNote');
    if (tk1ScopeNote) {
      var labelTk1 = labelCakupanAktif(allCases);
      tk1ScopeNote.textContent = labelTk1
        ? labelTk1.teksRingkas +
          ' Pada pencocokan ini, arsip pra-2025 adalah register TK1 sebelum 2025 yang sudah ' +
          'pemberitahuan putusan/pencabutan dan belum ada di dasbor; kelompok itu tidak masuk statistik utama.'
        : '';
    }
    var ringkasanEl = document.getElementById('tk1Ringkasan');
    var hasilWrap = document.getElementById('tk1HasilWrap');
    var luarWrap = document.getElementById('tk1DasborLuarWrap');
    if (!hasilPencocokanTk1) {
      ringkasanEl.classList.add('hidden');
      hasilWrap.classList.add('hidden');
      luarWrap.classList.add('hidden');
      return;
    }
    var r = hasilPencocokanTk1.ringkasan;
    var kartu = [
      ['Perkara TK1', r.totalTk1],
      ['Cocok Tahapan Terakhir', r.cocokTahapanTerakhir],
      ['Status Rinci Selaras', r.statusSelaras],
      ['Status Rinci Perlu Dicek', r.statusPerluDicek],
      ['Arsip Pra-2025', r.arsipPra2025],
      ['Belum Ada di Dasbor', r.belumAdaDiDasbor],
      ['Di Luar Cakupan Dasbor', r.diLuarCakupan],
      ['Nomor Dasbor di Luar TK1', r.nomorDasborDiLuarTk1],
      ['Varian TF/PU/KI', r.varianTf],
    ];
    if (r.dasborLebihLanjut) kartu.push(['Dasbor Lebih Lanjut', r.dasborLebihLanjut]);
    if (r.dasborBelumNaik) kartu.push(['Dasbor Belum Naik Tahapan', r.dasborBelumNaik]);
    if (r.bedaJalur) kartu.push(['Beda Jalur Tahapan', r.bedaJalur]);
    if (r.adaRiwayat) kartu.push(['Ada Riwayat di Dasbor', r.adaRiwayat]);
    ringkasanEl.innerHTML = kartu.map(function (k) {
      return '<div class="p-3 rounded-xl border border-[#E6ECF2] bg-white">' +
        '<p class="text-[10px] font-bold uppercase tracking-wider text-slate-500">' + escapeHtml(k[0]) + '</p>' +
        '<p class="text-xl font-extrabold text-[#10203A] mt-1 tabular-nums">' + k[1] + '</p></div>';
    }).join('');
    ringkasanEl.classList.remove('hidden');

    var filter = document.getElementById('tk1FilterKategori');
    var nilaiFilter = filter.value || 'ALL';
    var kategoriAda = {};
    hasilPencocokanTk1.hasil.forEach(function (h) {
      kategoriAda[h.kategori] = true;
      if (h.substatus) kategoriAda[h.substatus] = true;
    });
    filter.innerHTML = '<option value="ALL">Semua kategori</option>' +
      Object.keys(kategoriAda).sort().map(function (k) {
        return '<option value="' + escapeHtml(k) + '">' + escapeHtml(k) + '</option>';
      }).join('');
    filter.value = kategoriAda[nilaiFilter] ? nilaiFilter : 'ALL';

    hasilWrap.classList.remove('hidden');
    renderTabelTk1();

    var luar = hasilPencocokanTk1.dasborDiLuarTk1;
    document.getElementById('tk1DasborLuarList').innerHTML = luar.length
      ? luar.map(function (d) {
          return '<li><strong class="text-[#10203A]">' + escapeHtml(d.nomorPerkara) + '</strong> — ' +
            escapeHtml(d.tahapanTerakhirDasbor) + ' • ' + escapeHtml(d.statusAsliTerakhirDasbor || '-') +
            ' • ' + d.jumlahBarisDasbor + ' baris tahapan</li>';
        }).join('')
      : '<li>Tidak ada. Semua nomor dasbor ditemukan pada file TK1.</li>';
    luarWrap.classList.remove('hidden');
    refreshIcons();
  }

  function renderTabelTk1() {
    if (!hasilPencocokanTk1) return;
    var kategori = document.getElementById('tk1FilterKategori').value;
    var cari = window.Sistem.kunciNomor(document.getElementById('tk1CariNomor').value);
    var daftar = hasilPencocokanTk1.hasil.filter(function (h) {
      var cocokKategori = kategori === 'ALL' || h.kategori === kategori || h.substatus === kategori;
      var cocokCari = !cari || window.Sistem.kunciNomor(h.nomorPerkara).indexOf(cari) !== -1;
      return cocokKategori && cocokCari;
    });
    document.getElementById('tk1TabelInfo').textContent =
      'Menampilkan ' + daftar.length + ' dari ' + hasilPencocokanTk1.hasil.length + ' perkara TK1.';
    document.getElementById('tk1Tbody').innerHTML = daftar.length
      ? daftar.map(function (h) {
          var sub = h.substatus
            ? '<br><span class="inline-flex mt-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold ' +
              (h.substatus === window.Sistem.SUBSTATUS.SELARAS
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-amber-50 text-amber-700 border border-amber-200') + '">' + escapeHtml(h.substatus) + '</span>'
            : '';
          var varian = h.varianTf && h.varianTf.length
            ? '<br><span class="text-[11px] font-semibold text-rose-600">Varian TF/PU/KI di dasbor: ' +
              escapeHtml(h.varianTf.join(', ')) + '</span>'
            : '';
          return '<tr class="hover:bg-slate-50">' +
            '<td class="py-2.5 px-4 font-semibold text-[#10203A] whitespace-nowrap">' + escapeHtml(h.nomorPerkara) +
              '<br><span class="text-[11px] font-normal text-slate-500">Register ' + escapeHtml(h.tglRegister || '-') + '</span></td>' +
            '<td class="py-2.5 px-3">' + escapeHtml(h.tahapanTk1 || '-') +
              '<br><span class="text-[11px] text-slate-500">' + escapeHtml(h.statusTk1 || '-') + '</span></td>' +
            '<td class="py-2.5 px-3 font-semibold">' + escapeHtml(h.kategori) + sub + '</td>' +
            '<td class="py-2.5 px-3">' + escapeHtml(h.tahapanTerakhirDasbor || '—') +
              '<br><span class="text-[11px] text-slate-500">' +
              escapeHtml(h.statusAsliTahapanSama || h.statusAsliTerakhirDasbor || '-') + '</span></td>' +
            '<td class="py-2.5 px-4 text-slate-600">' + escapeHtml(h.catatan) + varian + '</td></tr>';
        }).join('')
      : '<tr><td colspan="5" class="py-6 px-4 text-center text-slate-500">Tidak ada hasil untuk filter/pencarian ini.</td></tr>';
  }

  function exportCsvPencocokanTk1() {
    if (!requireAdmin('mengekspor hasil Pencocokan TK1')) return;
    if (!hasilPencocokanTk1) {
      showToast('Unggah file TK1 terlebih dahulu sebelum ekspor CSV.', 'warning');
      return;
    }
    var csv = window.Sistem.buatCsvPencocokan(hasilPencocokanTk1);
    var blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'hasil-pencocokan-tk1.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function buildFullTimelineSteps(c) {
    var d = c.detail || {};
    var fmt = function (val) {
      var s = String(val === null || val === undefined ? '' : val).trim();
      if (!s || s === '-') return '-';
      if (s.indexOf('\n') !== -1) return s;
      return window.Analytics.formatDateID(s);
    };
    var hasVal = function (val) {
      var s = String(val === null || val === undefined ? '' : val).trim();
      return s !== '' && s !== '-';
    };

    if (c.stage === 'Banding') {
      return [
        { title: 'Akta Banding / Pemohon', date: fmt(c.daftar), done: hasVal(d.aktaPemohon) || hasVal(c.daftar), note: d.aktaPemohon || c.pemohon },
        { title: 'Pemberitahuan Pernyataan Banding', date: fmt(d.tglPemberitahuanPernyataan), done: hasVal(d.tglPemberitahuanPernyataan), note: '' },
        { title: 'Terima Memori Banding', date: fmt(d.tglTerimaMemori), done: hasVal(d.tglTerimaMemori), note: '' },
        { title: 'Pemberitahuan Memori Banding', date: fmt(d.tglPemberitahuanMemori), done: hasVal(d.tglPemberitahuanMemori), note: '' },
        { title: 'Terima Kontra Memori Banding', date: fmt(d.tglTerimaKontraMemori), done: hasVal(d.tglTerimaKontraMemori), note: '' },
        { title: 'Pemberitahuan Kontra Memori Banding', date: fmt(d.tglPemberitahuanKontraMemori), done: hasVal(d.tglPemberitahuanKontraMemori), note: '' },
        { title: 'Inzage (Pemeriksaan Berkas)', date: fmt(d.tglInzage), done: hasVal(d.tglInzage), note: '' },
        { title: 'Pengiriman Berkas ke PT.TUN', date: fmt(d.tglKirimBerkas || c.kirim), done: hasVal(d.tglKirimBerkas || c.kirim), note: hasVal(d.noPerkaraUpaya || c.noUpaya) ? 'No. Banding: ' + (d.noPerkaraUpaya || c.noUpaya) : '' },
        { title: 'Putusan Banding', date: fmt(d.tglPutusan || c.putus), done: hasVal(d.tglPutusan || c.putus), note: '' },
        { title: 'Penerimaan Kembali Berkas', date: fmt(d.tglTerimaKembali), done: hasVal(d.tglTerimaKembali), note: '' },
        { title: 'Pemberitahuan Putusan Banding', date: fmt(d.tglPemberitahuanPutusan), done: hasVal(d.tglPemberitahuanPutusan), note: '' },
        { title: 'Status Akhir', date: c.status, done: c.status === 'Putus / Selesai', note: c.tahap },
      ];
    }

    if (c.stage === 'Kasasi') {
      return [
        { title: 'Akta Permohonan / Pemohon Kasasi', date: fmt(c.daftar), done: hasVal(d.aktaPemohon) || hasVal(c.daftar), note: d.aktaPemohon || c.pemohon },
        { title: 'Pemberitahuan Permohonan Kasasi', date: fmt(d.tglPemberitahuanPernyataan), done: hasVal(d.tglPemberitahuanPernyataan), note: '' },
        { title: 'Terima Memori Kasasi', date: fmt(d.tglTerimaMemori), done: hasVal(d.tglTerimaMemori), note: '' },
        { title: 'Pemberitahuan Memori Kasasi', date: fmt(d.tglPemberitahuanMemori), done: hasVal(d.tglPemberitahuanMemori), note: '' },
        { title: 'Terima Kontra Memori Kasasi', date: fmt(d.tglTerimaKontraMemori), done: hasVal(d.tglTerimaKontraMemori), note: '' },
        { title: 'Pemberitahuan Kontra Memori Kasasi', date: fmt(d.tglPemberitahuanKontraMemori), done: hasVal(d.tglPemberitahuanKontraMemori), note: '' },
        { title: 'Pengiriman Berkas ke MA', date: fmt(d.tglKirimBerkas || c.kirim), done: hasVal(d.tglKirimBerkas || c.kirim), note: hasVal(d.noPerkaraUpaya || c.noUpaya) ? 'No. Kasasi: ' + (d.noPerkaraUpaya || c.noUpaya) : '' },
        { title: 'Putusan Kasasi', date: fmt(d.tglPutusan || c.putus), done: hasVal(d.tglPutusan || c.putus), note: '' },
        { title: 'Penerimaan Kembali Berkas', date: fmt(d.tglTerimaKembali), done: hasVal(d.tglTerimaKembali), note: '' },
        { title: 'Pemberitahuan Putusan Kasasi', date: fmt(d.tglPemberitahuanPutusan), done: hasVal(d.tglPemberitahuanPutusan), note: '' },
        { title: 'Status Akhir', date: c.status, done: c.status === 'Putus / Selesai', note: c.tahap },
      ];
    }

    if (c.stage === 'PK') {
      return [
        { title: 'Akta Permohonan PK', date: fmt(d.tglAktaPk || c.daftar), done: hasVal(d.tglAktaPk || c.daftar), note: 'Pemohon: ' + (d.pemohonAsli || c.pemohon) },
        { title: 'Pemberitahuan Permohonan PK', date: fmt(d.tglPemberitahuanPernyataan), done: hasVal(d.tglPemberitahuanPernyataan), note: '' },
        { title: 'Tanda Terima Memori PK', date: fmt(d.tglTerimaMemori), done: hasVal(d.tglTerimaMemori), note: '' },
        { title: 'Pemberitahuan Tanda Terima Memori PK', date: fmt(d.tglPemberitahuanMemori), done: hasVal(d.tglPemberitahuanMemori), note: '' },
        { title: 'Tanda Terima Kontra Memori PK', date: fmt(d.tglTerimaKontraMemori), done: hasVal(d.tglTerimaKontraMemori), note: '' },
        { title: 'Pemberitahuan Kontra Memori PK', date: fmt(d.tglPemberitahuanKontraMemori), done: hasVal(d.tglPemberitahuanKontraMemori), note: '' },
        { title: 'Sumpah Novum (jika ada)', date: fmt(d.tglSumpahNovum), done: hasVal(d.tglSumpahNovum), note: '' },
        { title: 'Pengiriman Berkas PK ke MA', date: fmt(d.tglKirimBerkas || c.kirim), done: hasVal(d.tglKirimBerkas || c.kirim), note: hasVal(d.noPerkaraUpaya || c.noUpaya) ? 'No. PK: ' + (d.noPerkaraUpaya || c.noUpaya) : '' },
        { title: 'Putusan PK', date: fmt(d.tglPutusan || c.putus), done: hasVal(d.tglPutusan || c.putus), note: '' },
        { title: 'Penerimaan Berkas PK', date: fmt(d.tglTerimaKembali), done: hasVal(d.tglTerimaKembali), note: '' },
        { title: 'Pemberitahuan Putusan PK', date: fmt(d.tglPemberitahuanPutusan), done: hasVal(d.tglPemberitahuanPutusan), note: '' },
        { title: 'Pengarsipan PK', date: fmt(d.tglPengarsipan), done: hasVal(d.tglPengarsipan), note: '' },
        { title: 'Status Akhir', date: c.status, done: c.status === 'Putus / Selesai', note: c.tahap },
      ];
    }

    return [
      { title: 'Surat Keterangan BHT', date: fmt(d.tglSkBht), done: hasVal(d.tglSkBht), note: 'Jenis: ' + (d.jenisPerkara || c.pemohon) },
      { title: 'Pemberitahuan Putusan BHT', date: fmt(d.tglPemberitahuanBht), done: hasVal(d.tglPemberitahuanBht), note: '' },
      { title: 'Permohonan Eksekusi', date: fmt(d.tglPermohonan || c.daftar), done: hasVal(d.tglPermohonan || c.daftar), note: '' },
      { title: 'Panggilan ke Para Pihak', date: fmt(d.tglPanggilan), done: hasVal(d.tglPanggilan), note: '' },
      { title: 'Penetapan Eksekusi', date: fmt(d.tglPenetapan || c.kirim), done: hasVal(d.tglPenetapan || c.kirim), note: '' },
      { title: 'Teguran', date: fmt(d.tglTeguran), done: hasVal(d.tglTeguran), note: '' },
      { title: 'Penetapan Pengumuman Media Massa', date: fmt(d.tglPenetapanMedia), done: hasVal(d.tglPenetapanMedia), note: '' },
      { title: 'Pengumuman di Media Massa Cetak', date: fmt(d.tglPengumumanMedia), done: hasVal(d.tglPengumumanMedia), note: '' },
      { title: 'Surat Ketua ke Presiden & DPR', date: fmt(d.tglSuratPresidenDpr), done: hasVal(d.tglSuratPresidenDpr), note: '' },
      { title: 'Keterangan / Status Akhir', date: c.status, done: c.status === 'Putus / Selesai', note: c.tahap },
    ];
  }

  function findCaseById(id) {
    return allCases.find(function (c) { return c.id === id; }) || null;
  }

  // =========================================================================
  // SYS-08: sumber verifikasi disimpan permanen backend v2.4.0 dan
  // riwayat per perkara memakai filter admin.audit.list. Catatan lokal
  // browser hanya cadangan untuk backend lama.
  // =========================================================================
  var KUNCI_LOG_LOKAL = 'ptun_ringkasan_perubahan_lokal';
  function bacaLogLokal() {
    try {
      var raw = localStorage.getItem(KUNCI_LOG_LOKAL);
      var daftar = raw ? JSON.parse(raw) : [];
      return Array.isArray(daftar) ? daftar : [];
    } catch (e) { return []; }
  }
  function catatLogLokal(entri) {
    try {
      var daftar = bacaLogLokal();
      daftar.unshift(entri);
      localStorage.setItem(KUNCI_LOG_LOKAL, JSON.stringify(daftar.slice(0, 50)));
    } catch (e) { /* penyimpanan lokal penuh/diblokir: abaikan */ }
  }
  function renderRiwayatModal(c) {
    var wrap = document.getElementById('modalRiwayatWrap');
    var list = document.getElementById('modalRiwayatList');
    if (!wrap || !list) return;
    if (!isAdmin()) { wrap.classList.add('hidden'); return; }
    wrap.classList.remove('hidden');
    function htmlLog(l) {
      return '<p><span class="font-semibold text-[#10203A]">' + escapeHtml(l.waktu) +
        '</span> • ' + escapeHtml(l.username) + ' • ' + escapeHtml(l.aksi) +
        (l.tahapanTidakTercatat
          ? ' • <span class="text-amber-700 font-semibold">tahapan tidak tercatat di log</span>'
          : '') +
        '<br><span class="text-slate-600">' + escapeHtml(l.ringkasan) + '</span>' +
        (l.sumberVerifikasi
          ? '<br><span class="text-slate-500">Sumber verifikasi: ' + escapeHtml(l.sumberVerifikasi) +
            (l.catatanSumber ? ' — ' + escapeHtml(l.catatanSumber) : '') + '</span>'
          : '') +
        (l.batchId ? '<br><span class="text-slate-500">Batch: ' + escapeHtml(l.batchId) + '</span>' : '') +
        '</p>';
    }
    function tampilkan(logsServer, dariFilterServer) {
      var lokal = bacaLogLokal().filter(function (x) {
        return window.Sistem &&
          window.Sistem.kunciNomor(x.noPerkara) === window.Sistem.kunciNomor(c.noPerkara) &&
          x.stage === c.stage;
      });
      var html = '';
      if (logsServer.length) {
        html += logsServer.slice(0, 20).map(htmlLog).join('');
      }
      if (lokal.length) {
        html += '<p class="font-semibold text-[#10203A] pt-1">Catatan lokal browser ini ' +
          '(cadangan; sumber resmi ada pada Log Aktivitas server):</p>' +
          lokal.slice(0, 10).map(function (x) {
            return '<p><span class="font-semibold text-[#10203A]">' + escapeHtml(x.waktu) +
              '</span><br><span class="text-slate-600">' + escapeHtml(x.ringkasan) + '</span></p>';
          }).join('');
      }
      list.innerHTML = html ||
        '<p class="text-slate-500">Belum ada riwayat untuk perkara ini' +
        (dariFilterServer ? ' pada Log Aktivitas server.' : ' pada log yang sudah dimuat maupun catatan lokal.') +
        '</p>';
    }
    if (window.API.isLiveMode()) {
      list.innerHTML = '<p class="text-slate-500">Memuat riwayat dari Log Aktivitas…</p>';
      window.API.call('admin.audit.list',
        { noPerkara: c.noPerkara, tahapan: c.stage, limit: 100 }, { silent: true })
        .then(function (res) {
          if (!currentModalCase || currentModalCase.id !== c.id) return;
          if (res.filter) {
            tampilkan(res.logs || [], true);
          } else {
            // Backend lama mengabaikan filter: saring di klien seperti v3.7.0.
            logAuditTerakhir = res.logs || [];
            tampilkan(window.Sistem
              ? window.Sistem.riwayatPerkara(logAuditTerakhir, c) : [], false);
          }
        })
        .catch(function () {
          if (!currentModalCase || currentModalCase.id !== c.id) return;
          tampilkan(window.Sistem
            ? window.Sistem.riwayatPerkara(logAuditTerakhir || [], c) : [], false);
        });
    } else {
      tampilkan(window.Sistem
        ? window.Sistem.riwayatPerkara(logAuditTerakhir || [], c) : [], false);
    }
  }
  function renderChecklistModal(c) {
    var box = document.getElementById('modalChecklistAging');
    var sumberBox = document.getElementById('modalSumberVerifikasi');
    if (box && window.Sistem) {
      var cek = window.Sistem.ringkasChecklist(c);
      var agingSatu = window.Sistem.agingPerkara([c], window.Analytics.getTodayIsoLocal());
      var h = agingSatu.daftar[0];
      var html = '<p class="font-bold text-[#10203A]">Checklist ' + escapeHtml(c.stage) + '</p>' +
        '<p>' + cek.daftar.map(function (i) {
          return (i.selesai ? '✓ ' : '○ ') + escapeHtml(i.label);
        }).join(' • ') + '</p>';
      if (h) {
        html += '<p>Aging pemantauan internal: <strong>' + escapeHtml(h.kategori) + '</strong>' +
          (h.umurHari === null ? '' : ' (' + h.umurHari + ' hari sejak tonggak terakhir' +
            (h.tonggakTerakhir ? ' ' + escapeHtml(h.tonggakTerakhir.label) + ' ' +
              escapeHtml(window.Analytics.formatDateID(h.tonggakTerakhir.tanggal)) : '') + ')') +
          '. Ambang internal, bukan tenggat hukum resmi.</p>';
      }
      box.innerHTML = html;
      box.classList.remove('hidden');
    }
    if (sumberBox) {
      var det = c.detail || {};
      var sumber = c.sumberVerifikasi || det.sumberVerifikasi || '';
      if (sumber) {
        sumberBox.innerHTML = '<p><strong class="text-[#10203A]">Sumber verifikasi terakhir:</strong> ' +
          escapeHtml(sumber) + '</p>';
        sumberBox.classList.remove('hidden');
      } else {
        sumberBox.classList.add('hidden');
      }
    }
  }

  function openCaseModalById(id) {
    var c = findCaseById(id);
    if (!c) return;
    currentModalCase = c;

    var meta = STAGE_META[c.stage] || STAGE_META.Banding;
    var stageBadge = document.getElementById('modalStageBadge');
    stageBadge.textContent = meta.label;
    stageBadge.className = 'px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wide ' + meta.bgLight + ' ' + meta.textDark;

    var statusBadge = document.getElementById('modalStatusBadge');
    statusBadge.textContent = c.status;
    statusBadge.className = c.status === 'Putus / Selesai'
      ? 'px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
      : 'px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-300 border border-amber-400/30';

    document.getElementById('modalNoUrutBadge').textContent = 'No. ' + (c.no !== undefined && c.no !== '' ? c.no : '-');
    var yrFileBadge = document.getElementById('modalYearFileBadge');
    if (yrFileBadge) {
      if (c.tahunBuku) {
        yrFileBadge.textContent = 'File ' + c.tahunBuku;
        yrFileBadge.classList.remove('hidden');
      } else {
        yrFileBadge.classList.add('hidden');
      }
    }
    document.getElementById('modalCaseNumber').textContent = c.noPerkara;
    document.getElementById('modalPemohon').textContent = 'Pemohon / Jenis: ' + c.pemohon;

    var qcAll = window.Analytics.detectQcFindings(allCases);
    var myQc = qcAll.filter(function (f) { return f.caseId === c.id || (f.stage === c.stage && f.noPerkara === c.noPerkara && f.type === 'DUP_NO'); });
    var myNotes = window.Analytics.detectCompletionNotes(allCases).filter(function (n) {
      return n.caseId === c.id ||
        (n.type === 'NAME_DIFF' && window.Analytics.normalizeNoPerkara(n.noPerkara) === window.Analytics.normalizeNoPerkara(c.noPerkara));
    });
    var qcBox = document.getElementById('modalQcAlert');
    if (myQc.length > 0 || myNotes.length > 0) {
      qcBox.classList.remove('hidden');
      qcBox.innerHTML =
        (myQc.length > 0
          ? '<p class="font-bold flex items-center gap-1.5"><i data-lucide="alert-triangle" class="w-3.5 h-3.5"></i>Temuan Audit Data (QC)</p>' +
            myQc.map(function (q) { return '<p>&bull; ' + escapeHtml(q.message) + '</p>'; }).join('')
          : '') +
        (myNotes.length > 0
          ? '<p class="font-bold mt-1">Perlu dilengkapi / perlu verifikasi (bukan anomali QC)</p>' +
            myNotes.map(function (n) { return '<p>&bull; ' + escapeHtml(n.message) + '</p>'; }).join('')
          : '');
    } else {
      qcBox.classList.add('hidden');
    }

    var related = allCases.filter(function (x) {
      return x.noPerkara.trim() === c.noPerkara.trim() && x.id !== c.id;
    });
    var relContainer = document.getElementById('modalRelatedContainer');
    var relTags = document.getElementById('modalRelatedTags');
    if (related.length > 0) {
      relContainer.classList.remove('hidden');
      relTags.innerHTML = related.map(function (r) {
        var rm = STAGE_META[r.stage] || STAGE_META.Banding;
        return '<button type="button" data-open-id="' + escapeHtml(r.id) + '" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-white hover:bg-[#EDFBFB] text-[#10203A] border border-[#CBEFEE] transition-colors cursor-pointer">' +
          '<span class="w-2 h-2 rounded-full" style="background-color:' + rm.color + '"></span>' +
          'Lihat Tahap ' + escapeHtml(r.stage) + ' (' + escapeHtml(r.status) + ')' +
        '</button>';
      }).join('');
    } else {
      relContainer.classList.add('hidden');
    }

    var steps = buildFullTimelineSteps(c);
    document.getElementById('modalTimeline').innerHTML = steps.map(function (s) {
      var dotCls = s.done ? 'bg-[#0FA4A4]' : 'bg-slate-300';
      var badgeCls = s.done ? 'text-[#0B6F78] bg-[#EDFBFB] px-2 py-0.5 rounded-md' : 'text-slate-400';
      var noteHtml = s.note ? '<p class="text-[11px] text-slate-500 mt-0.5 whitespace-pre-line">' + escapeHtml(s.note) + '</p>' : '';
      return '<div class="relative">' +
        '<span class="absolute -left-[31px] top-0.5 w-3.5 h-3.5 rounded-full border-2 border-white shadow-sm ' + dotCls + '"></span>' +
        '<div class="flex items-start justify-between gap-2">' +
          '<p class="text-xs font-bold text-[#10203A]">' + escapeHtml(s.title) + '</p>' +
          '<span class="text-[11px] font-semibold text-right whitespace-pre-line shrink-0 ' + badgeCls + '">' + escapeHtml(s.date) + '</span>' +
        '</div>' +
        noteHtml +
      '</div>';
    }).join('');

    var isEks = c.stage === 'Eksekusi';
    var dur1 = window.Analytics.diffDays(c.daftar, c.kirim);
    var dur2 = window.Analytics.diffDays(c.daftar, c.putus);
    document.getElementById('modalDur1Label').textContent = isEks ? 'Durasi s.d. Penetapan' : 'Durasi Kirim Berkas';
    document.getElementById('modalDur1Val').textContent = dur1 !== null ? dur1 + ' Hari' : '-';
    document.getElementById('modalDur2Label').textContent = isEks ? 'Total Durasi Penyelesaian' : 'Total Durasi s.d. Putus';
    document.getElementById('modalDur2Val').textContent = dur2 !== null ? dur2 + ' Hari' : 'Dalam Proses';
    document.getElementById('modalTahapNote').textContent = c.tahap;

    document.getElementById('modalAdminActions').classList.toggle('hidden', !isAdmin());
    renderChecklistModal(c);
    renderRiwayatModal(c);

    bukaModal('caseModal', '#btnCloseModal');
    refreshIcons();
  }

  function closeCaseModal() {
    tutupModal('caseModal');
    currentModalCase = null;
  }

  // =========================================================================
  // MODAL 2: FORM TAMBAH / EDIT PERKARA (ADMIN)
  // =========================================================================
  function triggerAddCaseFlow() {
    if (!gerbangTulisPreview('menambahkan perkara')) return;
    if (!isAdmin()) {
      showToast('Masuk sebagai Admin terlebih dahulu untuk menambahkan perkara.', 'warning');
      openLoginModal();
      return;
    }
    openCaseForm(null);
  }

  function renderDynamicFormFields(stage, detailObj) {
    var d = detailObj || {};
    var sections = FORM_SECTIONS[stage] || FORM_SECTIONS.Banding;
    var container = document.getElementById('caseFormDynamicFields');
    container.innerHTML = sections.map(function (sec) {
      var fieldsHtml = sec.fields.map(function (f) {
        var val = d[f.key] !== undefined && d[f.key] !== null ? String(d[f.key]) : '';
        var spanCls = f.full ? 'sm:col-span-2' : '';
        if (f.key === 'statusAsli' && window.Sistem) {
          // SYS-03: pilihan terkontrol; nilai lama di luar daftar tetap
          // tampil sebagai opsi "(nilai lama)" terpilih agar tidak hilang.
          var opsi = window.Sistem.opsiStatus(stage, val);
          var alias = window.Sistem.normalisasiStatus(val);
          var catatanAlias = (val && alias !== val)
            ? '<p class="text-[11px] text-amber-700 mt-1">Nilai lama ini dipetakan sebagai &quot;' +
              escapeHtml(alias) + '&quot; untuk pencocokan TK1. Data lama tidak diubah otomatis; ' +
              'pilih status terkontrol bila ingin menyelaraskannya.</p>'
            : '';
          return '<div class="' + spanCls + '">' +
            '<label class="block text-[11px] font-semibold text-slate-600 mb-1">' + escapeHtml(f.label) + '</label>' +
            '<select data-detail-key="statusAsli" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-[#0FA4A4]/30 focus:border-[#0FA4A4]">' +
            '<option value=""' + (val ? '' : ' selected') + '>— Otomatis dari tanggal —</option>' +
            opsi.map(function (o) {
              return '<option value="' + escapeHtml(o.nilai) + '"' + (o.terpilih ? ' selected' : '') + '>' +
                escapeHtml(o.label) + '</option>';
            }).join('') +
            '</select>' + catatanAlias + '</div>';
        }
        if (f.type === 'textarea') {
          return '<div class="' + spanCls + '">' +
            '<label class="block text-[11px] font-semibold text-slate-600 mb-1">' + escapeHtml(f.label) + '</label>' +
            '<textarea rows="3" data-detail-key="' + f.key + '" placeholder="' + escapeHtml(f.placeholder || '') + '" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-[#0FA4A4]/30 focus:border-[#0FA4A4]">' + escapeHtml(val) + '</textarea>' +
          '</div>';
        }
        return '<div class="' + spanCls + '">' +
          '<label class="block text-[11px] font-semibold text-slate-600 mb-1">' + escapeHtml(f.label) + '</label>' +
          '<input type="text" data-detail-key="' + f.key + '" value="' + escapeHtml(val) + '" placeholder="' + escapeHtml(f.placeholder || '') + '" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-[#0FA4A4]/30 focus:border-[#0FA4A4]" />' +
        '</div>';
      }).join('');
      return '<div class="p-4 rounded-xl bg-[#F4F7FA] border border-[#E6ECF2] space-y-3">' +
        '<p class="text-xs font-bold text-[#10203A]">' + escapeHtml(sec.title) + '</p>' +
        '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">' + fieldsHtml + '</div>' +
      '</div>';
    }).join('');
  }

  function perbaruiPetunjukNomor() {
    var hint = document.getElementById('cfNoPerkaraHint');
    var input = document.getElementById('cfNoPerkara');
    if (!hint || !input || !window.Sistem) return;
    var nilai = input.value.trim();
    var usulan = window.Sistem.usulanNormalisasiNomor(nilai);
    var pesan = [];
    if (nilai && usulan && usulan !== nilai &&
        !(editingCase && nilai === editingCase.noPerkara)) {
      pesan.push('Usulan normalisasi: ' + usulan + ' (diminta konfirmasi saat simpan; nomor resmi tidak diubah diam-diam).');
    }
    if (nilai) {
      var varian = window.Sistem.cariVarianTf(nilai, allCases).filter(function (c) {
        return !editingCase || c.id !== editingCase.id;
      });
      if (varian.length) {
        pesan.push('Peringatan varian TF/PU/KI: nomor mirip "' + varian[0].noPerkara +
          '" sudah ada di dasbor dan hanya berbeda unsur TF/PU/KI.');
      }
    }
    hint.textContent = pesan.join(' ');
    hint.classList.toggle('hidden', pesan.length === 0);
  }

  function openCaseForm(caseToEdit) {
    if (!gerbangTulisPreview(caseToEdit ? 'mengedit perkara' : 'menambahkan perkara')) return;
    editingCase = caseToEdit || null;
    konfirmasiFormPerkara = null;
    // SYS-08: pilihan sumber verifikasi selalu mulai kosong agar admin
    // memilih sadar untuk perubahan kali ini.
    var sumberSel = document.getElementById('cfSumberVerifikasi');
    if (sumberSel && window.Sistem) {
      sumberSel.innerHTML = '<option value="">— Pilih sumber verifikasi —</option>' +
        window.Sistem.SUMBER_VERIFIKASI.map(function (x) {
          return '<option value="' + escapeHtml(x) + '">' + escapeHtml(x) + '</option>';
        }).join('');
      sumberSel.value = '';
    }
    var catatanEl = document.getElementById('cfCatatanPerubahan');
    if (catatanEl) catatanEl.value = '';
    document.getElementById('caseFormError').classList.add('hidden');
    var stageSel = document.getElementById('cfStage');

    var yrInput = document.getElementById('cfTahunBuku');
    if (editingCase) {
      document.getElementById('caseFormTitle').textContent = 'Edit Perkara — ' + editingCase.noPerkara;
      stageSel.value = editingCase.stage;
      stageSel.disabled = true;
      if (yrInput) yrInput.value = editingCase.tahunBuku ? String(editingCase.tahunBuku) : '';
      document.getElementById('cfNo').value = editingCase.no !== undefined ? String(editingCase.no) : '';
      document.getElementById('cfNoPerkara').value = editingCase.noPerkara || '';
      renderDynamicFormFields(editingCase.stage, editingCase.detail);
    } else {
      var defStage = activeStageFilter !== 'ALL' ? activeStageFilter : 'Banding';
      document.getElementById('caseFormTitle').textContent = 'Tambah Perkara Baru';
      stageSel.value = defStage;
      stageSel.disabled = false;
      if (yrInput) yrInput.value = activeYearFilter !== 'ALL' ? String(activeYearFilter) : '';
      document.getElementById('cfNo').value = '';
      document.getElementById('cfNoPerkara').value = '';
      renderDynamicFormFields(defStage, {});
    }

    perbaruiPetunjukNomor();
    bukaModal('caseFormModal');
    refreshIcons();
  }

  function closeCaseForm() {
    tutupModal('caseFormModal');
    editingCase = null;
  }

  function collectCaseFormPayload() {
    var stage = document.getElementById('cfStage').value;
    var no = document.getElementById('cfNo').value.trim();
    var noPerkara = document.getElementById('cfNoPerkara').value.trim();
    var detail = {};
    document.querySelectorAll('#caseFormDynamicFields [data-detail-key]').forEach(function (el) {
      detail[el.getAttribute('data-detail-key')] = el.value.trim();
    });

    var parseT = window.ExcelParser.parseTanggalTeks;
    var isIso = window.ExcelParser.isValidIso;
    var daftar = '-';
    var kirim = '-';
    var putus = '-';
    var pemohon = '-';
    var noUpaya = '-';
    var status = 'Dalam Proses';
    var tahap = 'Dalam Proses';

    if (stage === 'Banding' || stage === 'Kasasi') {
      daftar = parseT(detail.aktaPemohon);
      if (daftar === '-') daftar = parseT(detail.tglPemberitahuanPernyataan);
      // Satu pintu dengan parser Excel: hanya baris yang murni tanggal yang
      // dibuang, sehingga baris campuran "tanggal + nama" tidak ikut terbuang.
      pemohon = window.ExcelParser.ekstrakPemohonBersih(detail.aktaPemohon || '');
      kirim = parseT(detail.tglKirimBerkas);
      putus = parseT(detail.tglPutusan);
      noUpaya = detail.noPerkaraUpaya || '-';
      status = isIso(putus) ? 'Putus / Selesai' : 'Dalam Proses';
      // SYS-03: tahap turunan memakai istilah terkontrol yang sama dengan
      // excel-parser.js (bukan lagi "Berkas Dikirim" generik).
      if (detail.statusAsli) tahap = detail.statusAsli;
      else if (isIso(parseT(detail.tglPemberitahuanPutusan))) tahap = 'Pemberitahuan Putusan ' + stage;
      else if (isIso(parseT(detail.tglTerimaKembali))) tahap = stage === 'Banding' ? 'Berkas Kembali dari PT.TUN' : 'Berkas Kembali dari MA';
      else if (isIso(putus)) tahap = 'Sudah Putus (Menunggu Berkas Kembali)';
      else if (isIso(kirim)) tahap = stage === 'Banding' ? 'Berkas Dikirim ke PT.TUN' : 'Berkas Dikirim ke MA';
      else if (isIso(parseT(detail.tglInzage))) tahap = 'Inzage';
      else if (isIso(parseT(detail.tglTerimaMemori)) || isIso(parseT(detail.tglTerimaKontraMemori))) tahap = 'Memori / Kontra Memori';
      else tahap = 'Pernyataan ' + stage;
    } else if (stage === 'PK') {
      pemohon = detail.pemohonAsli || '-';
      daftar = parseT(detail.tglAktaPk);
      kirim = parseT(detail.tglKirimBerkas);
      putus = parseT(detail.tglPutusan);
      noUpaya = detail.noPerkaraUpaya || '-';
      status = isIso(putus) ? 'Putus / Selesai' : 'Dalam Proses';
      if (detail.statusAsli) tahap = detail.statusAsli;
      else if (isIso(parseT(detail.tglPengarsipan))) tahap = 'Pemberitahuan & Arsip PK';
      else if (isIso(parseT(detail.tglPemberitahuanPutusan))) tahap = 'Pemberitahuan Putusan PK';
      else if (isIso(parseT(detail.tglTerimaKembali))) tahap = 'Berkas Kembali dari MA';
      else if (isIso(putus)) tahap = 'Sudah Putus (Menunggu Berkas Kembali)';
      else if (isIso(kirim)) tahap = 'Berkas Dikirim ke MA';
      else if (isIso(parseT(detail.tglTerimaMemori)) || isIso(parseT(detail.tglTerimaKontraMemori))) tahap = 'Memori / Kontra Memori';
      else tahap = 'Pernyataan PK';
    } else {
      pemohon = detail.jenisPerkara || '-';
      daftar = parseT(detail.tglPermohonan);
      kirim = parseT(detail.tglPenetapan);
      var sp = parseT(detail.tglSuratPresidenDpr);
      noUpaya = isIso(sp) ? 'Surat Presiden/DPR: ' + sp : '-';
      // SYS-04: tanggal penetapan saja TIDAK otomatis Putus/Selesai.
      var turunanEks = window.Sistem
        ? window.Sistem.turunkanEksekusi(detail.statusAsli, kirim, daftar)
        : { status: 'Dalam Proses', tahap: detail.statusAsli || 'Dalam Proses', selesai: false };
      putus = turunanEks.selesai ? kirim : '-';
      status = turunanEks.status;
      tahap = turunanEks.tahap;
    }

    var yrEl = document.getElementById('cfTahunBuku');
    var yrVal = yrEl ? yrEl.value.trim() : '';
    var tahunBukuNum = yrVal && /^\d{4}$/.test(yrVal) ? Number(yrVal) : undefined;

    var payload = {
      id: editingCase ? editingCase.id : undefined,
      oldNoPerkara: editingCase ? editingCase.noPerkara : undefined,
      oldTahunBuku: editingCase ? editingCase.tahunBuku : undefined,
      tahunBuku: tahunBukuNum,
      stage: stage,
      no: no,
      noPerkara: noPerkara,
      pemohon: pemohon,
      daftar: daftar,
      kirim: kirim,
      noUpaya: noUpaya,
      putus: putus,
      status: status,
      tahap: tahap,
      detail: detail,
    };
    // SYS-08: sumber verifikasi diteruskan bersama payload. Backend lama
    // boleh mengabaikan field ini; ringkasan juga dicatat lokal sesudah
    // simpan berhasil (lihat handleCaseFormSubmit).
    var sumberEl = document.getElementById('cfSumberVerifikasi');
    var catatanPerubahanEl = document.getElementById('cfCatatanPerubahan');
    payload.sumberVerifikasi = sumberEl ? sumberEl.value : '';
    payload.catatanPerubahan = catatanPerubahanEl ? catatanPerubahanEl.value.trim() : '';
    var versi = editingCase ? ambilVersiBaris(editingCase) : null;
    if (versi) {
      payload.versiBaris = versi.nilai;
      if (versi.nama !== 'versiBaris') payload[versi.nama] = versi.nilai;
    }
    return payload;
  }

  function tampilkanGalatForm(pesan) {
    var errBox = document.getElementById('caseFormError');
    errBox.textContent = pesan;
    errBox.classList.remove('hidden');
  }

  // SYS-02: panel konfirmasi eksplisit. Nomor resmi tidak diubah diam-diam:
  // admin memilih memakai usulan normalisasi atau tetap tulisan sendiri,
  // dan mengakui peringatan varian/duplikat tahapan sebelum simpan lanjut.
  function tampilkanKonfirmasiForm(peringatan, usulan, nomorTulisan) {
    var errBox = document.getElementById('caseFormError');
    errBox.innerHTML = '';
    var judul = document.createElement('p');
    judul.className = 'font-bold';
    judul.textContent = 'Periksa sebelum menyimpan:';
    errBox.appendChild(judul);
    peringatan.forEach(function (w) {
      var baris = document.createElement('p');
      baris.textContent = '• ' + w.pesan;
      errBox.appendChild(baris);
    });
    var tombolWrap = document.createElement('div');
    tombolWrap.className = 'flex flex-wrap gap-2 mt-2';
    function buatTombol(label, nomorFinal, utama) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = utama
        ? 'px-3 py-1.5 rounded-lg bg-[#0FA4A4] hover:bg-[#0D8A91] text-white text-[11px] font-semibold cursor-pointer'
        : 'px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-[11px] font-semibold cursor-pointer';
      btn.textContent = label;
      btn.addEventListener('click', function () {
        document.getElementById('cfNoPerkara').value = nomorFinal;
        konfirmasiFormPerkara = {
          nomor: nomorFinal,
          kunciPeringatan: peringatan.map(function (w) { return w.kunci; }),
        };
        errBox.classList.add('hidden');
        perbaruiPetunjukNomor();
        var form = document.getElementById('caseForm');
        if (form.requestSubmit) form.requestSubmit();
        else handleCaseFormSubmit({ preventDefault: function () {} });
      });
      tombolWrap.appendChild(btn);
    }
    if (usulan && usulan !== nomorTulisan) {
      buatTombol('Pakai usulan ' + usulan + ' & simpan', usulan, true);
      buatTombol('Simpan dengan nomor tulisan saya', nomorTulisan, false);
    } else {
      buatTombol('Saya paham, tetap simpan', nomorTulisan, true);
    }
    var btnBatal = document.createElement('button');
    btnBatal.type = 'button';
    btnBatal.className = 'px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-[11px] font-semibold cursor-pointer';
    btnBatal.textContent = 'Batal, periksa lagi';
    btnBatal.addEventListener('click', function () { errBox.classList.add('hidden'); });
    tombolWrap.appendChild(btnBatal);
    errBox.appendChild(tombolWrap);
    errBox.classList.remove('hidden');
  }

  function handleCaseFormSubmit(e) {
    e.preventDefault();
    if (!gerbangTulisPreview('menyimpan perkara')) return;
    var errBox = document.getElementById('caseFormError');
    errBox.classList.add('hidden');
    var payload = collectCaseFormPayload();
    if (!payload.noPerkara) {
      tampilkanGalatForm('Nomor Perkara wajib diisi.');
      return;
    }

    if (window.Sistem) {
      // SYS-08: sumber verifikasi wajib untuk baris baru dan perubahan
      // status/tanggal penting. Edit tanpa perubahan penting boleh kosong.
      var payloadBanding = Object.assign({}, payload);
      if (editingCase && payloadBanding.tahunBuku === undefined) {
        payloadBanding.tahunBuku = editingCase.tahunBuku;
      }
      var perubahan = window.Sistem.perubahanPenting(editingCase, payloadBanding);
      var galatSumber = window.Sistem.validasiSumberVerifikasi(
        payload.sumberVerifikasi, payload.catatanPerubahan, perubahan.length > 0);
      if (galatSumber) {
        tampilkanGalatForm(galatSumber + (perubahan.length
          ? ' Perubahan ini menyentuh ' +
            (editingCase ? 'status/tanggal penting (' +
              perubahan.map(function (x) { return x.label; }).join(', ') + ')'
              : 'baris tahapan baru') +
            '. Sumber dicatat pada ringkasan perubahan agar asal data dapat ditelusuri.'
          : ''));
        var sumberFokus = document.getElementById(
          payload.sumberVerifikasi ? 'cfCatatanPerubahan' : 'cfSumberVerifikasi');
        if (sumberFokus) sumberFokus.focus();
        return;
      }
      payload.ringkasanPerubahan = window.Sistem.ringkasanPerubahan(
        editingCase, payloadBanding, payload.sumberVerifikasi, payload.catatanPerubahan);
      // SYS-03: tonggak wajib sesuai status terkontrol yang dipilih.
      var parseT = window.ExcelParser.parseTanggalTeks;
      var det = payload.detail || {};
      // Status efektif: pilihan terkontrol ATAU tahap turunan jalur
      // "Otomatis dari tanggal" (payload.tahap), agar tonggak tidak bisa
      // dilewati hanya dengan mengosongkan status.
      var galatTonggak = window.Sistem.validasiTonggak(
        payload.stage, det.statusAsli || payload.tahap, {
        tglPutusan: parseT(det.tglPutusan),
        tglPemberitahuanPutusan: parseT(det.tglPemberitahuanPutusan),
        tglKirimBerkas: parseT(det.tglKirimBerkas),
      });
      if (galatTonggak.length) {
        tampilkanGalatForm(galatTonggak.join(' '));
        return;
      }
      // SYS-02: duplikat persis dicegah; tahapan sama diperingatkan keras.
      var dup = window.Sistem.periksaDuplikat(payload, allCases, editingCase ? editingCase.id : null);
      if (dup.persis.length) {
        tampilkanGalatForm('Duplikat dicegah: perkara ' + payload.noPerkara + ' pada tahapan ' +
          payload.stage + ' dengan pemohon dan nomor upaya yang sama sudah tercatat. ' +
          'Periksa baris yang ada sebelum menambah baris baru.');
        return;
      }
      var peringatan = [];
      var usulan = window.Sistem.usulanNormalisasiNomor(payload.noPerkara);
      var nomorSamaDenganLama = editingCase && payload.noPerkara === editingCase.noPerkara;
      if (usulan && usulan !== payload.noPerkara && !nomorSamaDenganLama) {
        peringatan.push({
          kunci: 'usulan:' + usulan,
          pesan: 'Usulan normalisasi nomor: "' + payload.noPerkara + '" menjadi "' + usulan +
            '". Nomor resmi tidak diubah tanpa pilihan Anda.',
        });
      }
      var varian = window.Sistem.cariVarianTf(payload.noPerkara, allCases).filter(function (c) {
        return !editingCase || c.id !== editingCase.id;
      });
      if (varian.length) {
        peringatan.push({
          kunci: 'varian:' + window.Sistem.kunciNomor(varian[0].noPerkara),
          pesan: 'Peringatan varian TF/PU/KI: nomor mirip "' + varian[0].noPerkara +
            '" (' + varian[0].stage + ') sudah ada di dasbor dan hanya berbeda unsur TF/PU/KI. ' +
            'Pastikan ini bukan perkara yang sama dengan penulisan berbeda.',
        });
      }
      if (dup.tahapanSama.length) {
        peringatan.push({
          kunci: 'dup-tahapan:' + payload.stage + ':' + window.Sistem.kunciNomor(payload.noPerkara),
          pesan: 'Nomor ' + payload.noPerkara + ' sudah tercatat ' + dup.tahapanSama.length +
            ' kali pada tahapan ' + payload.stage + ' dengan pemohon/nomor upaya berbeda ' +
            '(mis. baris pencabutan). Lanjutkan hanya bila baris tambahan ini memang sah.',
        });
      }
      var sudahDikonfirmasi = konfirmasiFormPerkara &&
        konfirmasiFormPerkara.nomor === payload.noPerkara &&
        peringatan.every(function (w) {
          return konfirmasiFormPerkara.kunciPeringatan.indexOf(w.kunci) !== -1;
        });
      if (peringatan.length && !sudahDikonfirmasi) {
        tampilkanKonfirmasiForm(peringatan, nomorSamaDenganLama ? '' : usulan, payload.noPerkara);
        return;
      }
      // SYS-02 backend v2.5.0: konfirmasi varian yang sudah diberikan
      // admin di panel peringatan diteruskan sebagai flag eksplisit,
      // agar server tidak menolak VARIAN_NOMOR untuk varian yang sama.
      // Backend lama mengabaikan field tambahan ini.
      if (konfirmasiFormPerkara && konfirmasiFormPerkara.nomor === payload.noPerkara &&
          konfirmasiFormPerkara.kunciPeringatan.some(function (k) {
            return k.indexOf('varian:') === 0;
          })) {
        payload.konfirmasiVarian = true;
      }
    }

    var btn = document.getElementById('btnSubmitCaseForm');
    btn.disabled = true;

    var reqPromise = editingCase
      ? window.API.updatePerkara(payload)
      : window.API.createPerkara(payload);

    reqPromise
      .then(function (res) {
        btn.disabled = false;
        // SYS-08: catat ringkasan lokal (batasannya dinyatakan di form).
        catatLogLokal({
          waktu: new Date().toLocaleString('id-ID'),
          noPerkara: payload.noPerkara,
          stage: payload.stage,
          sumberVerifikasi: payload.sumberVerifikasi || '',
          ringkasan: payload.ringkasanPerubahan || '',
        });
        closeCaseForm();
        var sesudah = res && Array.isArray(res.sesudah) ? res.sesudah[0] : null;
        if (sesudah && sesudah.ok && sesudah.data && Array.isArray(sesudah.data.cases)) {
          allCases = normalisasiKasusMasuk(sesudah.data.cases);
          syncServerArchiveMeta(sesudah.data);
          lastSyncText = sesudah.data.lastSync || '';
          isPreviewOverride = false;
          populateYearSelectors();
          refreshAllViews();
          updateConnectionUI();
        } else {
          loadData({ force: true });
        }
        showToast((res && res.data && res.data.message) || 'Perkara berhasil disimpan ke Google Sheets.', 'success');
      })
      .catch(function (err) {
        btn.disabled = false;
        if (editingCase && apakahGalatBentrok(err)) {
          // Isian formulir tidak disentuh. Pengguna ditawari memuat data
          // terbaru, lalu memeriksa isian sebelum menyimpan lagi.
          errBox.innerHTML = '';
          var teks = document.createElement('span');
          teks.textContent = 'Data perkara ini sudah diubah pengguna lain sejak Anda membuka formulir, jadi perubahan Anda belum disimpan agar tidak menimpa data terbaru. Isian formulir Anda tetap utuh. Muat data terbaru, periksa isian Anda, lalu simpan lagi.';
          var btnMuat = document.createElement('button');
          btnMuat.type = 'button';
          btnMuat.className = 'ml-2 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold cursor-pointer';
          btnMuat.textContent = 'Muat Data Terbaru';
          btnMuat.addEventListener('click', function () {
            btnMuat.disabled = true;
            btnMuat.textContent = 'Memuat…';
            var idEdit = editingCase ? editingCase.id : null;
            loadData({ force: true }).then(function (ok) {
              if (!ok) {
                teks.textContent = 'Gagal memuat data terbaru karena jaringan bermasalah. Isian formulir Anda tetap utuh, coba muat lagi sebentar lagi.';
                btnMuat.disabled = false;
                btnMuat.textContent = 'Muat Data Terbaru';
                return;
              }
              var terbaru = idEdit ? findCaseById(idEdit) : null;
              if (terbaru) {
                // Perbarui acuan versi ke data terbaru tanpa mengubah isian.
                editingCase = terbaru;
                teks.textContent = 'Data terbaru sudah dimuat. Isian formulir Anda tetap utuh, silakan periksa lalu klik simpan lagi bila sudah sesuai.';
              } else {
                teks.textContent = 'Data terbaru sudah dimuat, tetapi perkara ini tidak ditemukan lagi. Isian formulir Anda tetap utuh, periksa daftar perkara sebelum menyimpan.';
              }
              btnMuat.remove();
            });
          });
          errBox.appendChild(teks);
          errBox.appendChild(btnMuat);
          errBox.classList.remove('hidden');
          showToast('Penyimpanan ditolak karena data sudah berubah. Isian formulir Anda tetap utuh.', 'warning');
          return;
        }
        if (err && String(err.code || '').toUpperCase() === 'VARIAN_NOMOR') {
          // Varian yang tidak terlihat di data termuat (mis. tahun lain):
          // tampilkan kandidat dari server dan minta konfirmasi eksplisit,
          // lalu simpan ulang dengan flag konfirmasiVarian.
          var kandidat = (err.fields && err.fields.kandidat) || [];
          tampilkanKonfirmasiForm([{
            kunci: 'varian:' + (kandidat.length ? kandidat[0].noPerkara : payload.noPerkara),
            pesan: err.message || 'Nomor ini varian TF/PU/KI dari nomor yang sudah tercatat.',
          }], '', payload.noPerkara);
          return;
        }
        errBox.textContent = err.message || 'Gagal menyimpan perkara.';
        errBox.classList.remove('hidden');
      });
  }

  // =========================================================================
  // MODAL 3: HAPUS PERKARA (ADMIN)
  // =========================================================================
  function openDeleteModal(c) {
    if (!gerbangTulisPreview('menghapus perkara')) return;
    deletingCase = c;
    var sumberHapusSel = document.getElementById('deleteSumberVerifikasi');
    if (sumberHapusSel && window.Sistem) {
      sumberHapusSel.innerHTML = '<option value="">— Pilih sumber verifikasi —</option>' +
        window.Sistem.SUMBER_VERIFIKASI.map(function (x) {
          return '<option value="' + escapeHtml(x) + '">' + escapeHtml(x) + '</option>';
        }).join('');
      sumberHapusSel.value = '';
    }
    var alasanHapusEl = document.getElementById('deleteAlasan');
    if (alasanHapusEl) alasanHapusEl.value = '';
    var fileLabel = c.tahunBuku ? (' (File Tahun ' + escapeHtml(c.tahunBuku) + ')') : '';
    document.getElementById('deleteModalText').innerHTML =
      'Anda akan menghapus perkara <strong>' + escapeHtml(c.noPerkara) + '</strong> pada sheet <strong>' + escapeHtml(c.stage.toUpperCase()) + '</strong>' + fileLabel + ' dari database Google Sheets. Tindakan ini tercatat di AUDIT_LOG.';
    bukaModal('deleteModal', '#btnCancelDelete');
    refreshIcons();
  }

  function closeDeleteModal() {
    tutupModal('deleteModal');
    deletingCase = null;
  }

  function confirmDelete() {
    if (!deletingCase) return;
    if (!gerbangTulisPreview('menghapus perkara')) return;
    var sumberHapus = (document.getElementById('deleteSumberVerifikasi') || {}).value || '';
    var alasanHapus = ((document.getElementById('deleteAlasan') || {}).value || '').trim();
    var galatHapus = window.Sistem
      ? window.Sistem.validasiSumberVerifikasi(sumberHapus, alasanHapus, true) : '';
    if (galatHapus || !alasanHapus) {
      showToast(galatHapus || 'Isi alasan hapus terlebih dahulu.', 'warning');
      var fokusHapus = document.getElementById(sumberHapus ? 'deleteAlasan' : 'deleteSumberVerifikasi');
      if (fokusHapus) fokusHapus.focus();
      return;
    }
    var perkaraDihapus = deletingCase;
    var ringkasanHapus = 'Hapus ' + perkaraDihapus.noPerkara + ' (' + perkaraDihapus.stage +
      '). Sumber verifikasi: ' + sumberHapus + '. Alasan: ' + alasanHapus;
    var btn = document.getElementById('btnConfirmDelete');
    btn.disabled = true;
    window.API.deletePerkara(buatPayloadHapusPerkara(
      perkaraDihapus, sumberHapus, alasanHapus, ringkasanHapus))
      .then(function (res) {
        btn.disabled = false;
        catatLogLokal({
          waktu: new Date().toLocaleString('id-ID'),
          noPerkara: perkaraDihapus.noPerkara,
          stage: perkaraDihapus.stage,
          sumberVerifikasi: sumberHapus,
          ringkasan: ringkasanHapus,
        });
        closeDeleteModal();
        closeCaseModal();
        var sesudah = res && Array.isArray(res.sesudah) ? res.sesudah[0] : null;
        if (sesudah && sesudah.ok && sesudah.data && Array.isArray(sesudah.data.cases)) {
          allCases = normalisasiKasusMasuk(sesudah.data.cases);
          syncServerArchiveMeta(sesudah.data);
          lastSyncText = sesudah.data.lastSync || '';
          isPreviewOverride = false;
          populateYearSelectors();
          refreshAllViews();
          updateConnectionUI();
        } else {
          loadData({ force: true });
        }
        showToast((res && res.data && res.data.message) || 'Perkara berhasil dihapus.', 'success');
      })
      .catch(function (err) {
        btn.disabled = false;
        showToast(err.message || 'Gagal menghapus perkara.', 'error');
      });
  }

  // =========================================================================
  // MODAL 4: IMPORT EXCEL & SINKRONISASI
  // =========================================================================
  function handleExcelFileChange(e) {
    var input = e.target;
    if (!requireAdmin('mengimpor file Excel')) { input.value = ''; return; }
    var file = input.files && input.files[0];
    if (!file) return;

    window.ExcelParser.ensureSheetJSLoaded()
      .then(function () {
        var reader = new FileReader();
        reader.onerror = function () {
          showToast('Gagal membaca file Excel dari perangkat.', 'error');
          input.value = '';
        };
        reader.onload = function (ev) {
          try {
            var data = new Uint8Array(ev.target.result);
            var wb = XLSX.read(data, { type: 'array', cellDates: false });
            var parsed = window.ExcelParser.parseWorkbookToCases(wb, file.name);
            if (parsed.cases.length === 0) {
              showToast('Tidak ditemukan baris perkara valid pada sheet BANDING/KASASI/PK/EKSEKUSI.', 'error');
              return;
            }
            openImportModal(parsed, file.name);
          } catch (err) {
            showToast('Gagal memproses file Excel: ' + err.message, 'error');
          } finally {
            input.value = '';
          }
        };
        reader.readAsArrayBuffer(file);
      })
      .catch(function (err) {
        showToast(err.message, 'error');
        input.value = '';
      });
  }

  function updateImportTargetYearHint() {
    var inp = document.getElementById('importTargetYear');
    var hint = document.getElementById('importTargetFileHint');
    if (!inp || !hint) return;
    var yr = Number(inp.value);
    if (!yr || yr < 2000 || yr > 2100) {
      hint.textContent = 'Masukkan 4 digit tahun yang valid (mis. 2025, 2026, 2027).';
      return;
    }
    var ex = serverYearFiles.find(function (f) { return Number(f.tahun) === yr; });
    if (ex) {
      hint.textContent = 'Target: ' + ex.namaFile + ' (sudah ada di Drive • ' + ex.total + ' baris saat ini). File tahun lain tidak tersentuh.';
    } else {
      hint.textContent = 'Target: 🗃️ Kertas Kerja Perkara ' + yr + ' — PTUN Palembang (file Google Sheets baru akan otomatis dibuat di Drive; file tahun lain tetap terpisah).';
    }
    if (pendingImportResult) renderDiffImpor();
  }

  // =========================================================================
  // SYS-08: DIFF IMPOR + SNAPSHOT PRA-IMPOR + PEMBATALAN SEBELUM COMMIT
  // Pratinjau tidak menulis apa pun. Diff mengikuti mode yang sudah ada:
  // upsert tidak pernah mengklaim hapus; replace menampilkan baris lama
  // cakupan tahun tujuan+tahapan terdeteksi yang akan terhapus.
  // =========================================================================
  function modeImporAktif() {
    var radio = document.querySelector('input[name="importMode"]:checked');
    return radio ? radio.value : 'upsert';
  }
  function tahunTargetImpor() {
    var yrInput = document.getElementById('importTargetYear');
    var yr = yrInput ? Number(yrInput.value) : 0;
    return yr >= 2000 && yr <= 2100 ? yr : null;
  }
  function perbaruiStatusSnapshotImpor() {
    var statusEl = document.getElementById('importSnapshotStatus');
    var btnSnapshot = document.getElementById('btnUnduhSnapshotImpor');
    var btnSync = document.getElementById('btnSyncToSheets');
    var tanda = diffImporTerakhir && window.Sistem
      ? window.Sistem.tandaTanganDiffImpor(diffImporTerakhir) : '';
    var sesuai = !!(snapshotImporTerakhir && tanda &&
      snapshotImporTerakhir.tandaTangan === tanda);
    if (statusEl) {
      statusEl.textContent = !diffImporTerakhir
        ? 'Snapshot belum dapat diunduh: diff belum valid.'
        : sesuai
          ? 'Snapshot pra-impor sudah diunduh dan sesuai diff final ini (' +
            snapshotImporTerakhir.jumlahBaris + ' baris, ' +
            snapshotImporTerakhir.diunduhPada + ').'
          : 'Snapshot pra-impor WAJIB diunduh untuk diff final ini sebelum sinkronisasi' +
            (snapshotImporTerakhir
              ? '; snapshot sebelumnya tidak berlaku karena mode/tahun/tahapan/diff berubah.'
              : '.');
    }
    if (btnSnapshot) btnSnapshot.disabled = !diffImporTerakhir;
    if (btnSync) btnSync.disabled = !diffImporTerakhir || !sesuai;
    return sesuai;
  }
  function renderDiffImpor() {
    var box = document.getElementById('importDiffBox');
    if (!box) return;
    if (!pendingImportResult || !window.Sistem) {
      box.classList.add('hidden');
      diffImporTerakhir = null;
      perbaruiStatusSnapshotImpor();
      return;
    }
    if (isPreviewOverride) {
      // P1: diff dari pratinjau lokal menyesatkan (bukan keadaan server).
      diffImporTerakhir = null;
      box.innerHTML = '<p class="text-xs font-bold text-rose-700">Diff impor tidak dihitung dari pratinjau lokal</p>' +
        '<p class="text-[11px] text-slate-600 leading-relaxed">Data yang tampil adalah pratinjau lokal Excel ' +
        '(hanya-baca), bukan data server. Baris server di luar pratinjau bisa terhapus pada mode ' +
        'Ganti Isi tanpa tampil sebagai Hapus. Batalkan impor ini, segarkan data server ' +
        '(tombol Atur Ulang Pratinjau atau Segarkan), lalu unggah ulang file impor.</p>';
      box.classList.remove('hidden');
      perbaruiStatusSnapshotImpor();
      return;
    }
    var stages = pendingImportResult.detectedSheets.map(function (x) { return x.stage; });
    var diff = window.Sistem.diffImpor(pendingImportResult.cases, allCases, {
      mode: modeImporAktif(),
      targetYear: tahunTargetImpor(),
      stages: stages,
    });
    if (diff.valid === false) {
      diffImporTerakhir = null;
      box.innerHTML = '<p class="text-xs font-bold text-rose-700">Diff impor tidak valid</p>' +
        '<p class="text-[11px] text-slate-600 leading-relaxed">' +
        escapeHtml(diff.alasanTidakValid) +
        ' Unduhan snapshot dan sinkronisasi dinonaktifkan sampai tahun tujuan benar.</p>';
      box.classList.remove('hidden');
      perbaruiStatusSnapshotImpor();
      return;
    }
    diffImporTerakhir = diff;
    var r = diff.ringkasan;
    var labelKategori = {
      tambah: 'Tambah', ubah: 'Ubah', hapus: 'Hapus (Replace)',
      tetap: 'Tetap ada (tidak dihapus)', tidakBerubah: 'Tidak berubah',
    };
    var warnaKategori = {
      tambah: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      ubah: 'bg-amber-50 text-amber-800 border-amber-200',
      hapus: 'bg-rose-50 text-rose-700 border-rose-200',
      tetap: 'bg-slate-100 text-slate-600 border-slate-200',
      tidakBerubah: 'bg-slate-50 text-slate-500 border-slate-200',
    };
    var menarik = diff.entri.filter(function (e) {
      return e.kategori === 'hapus' || e.kategori === 'ubah' || e.kategori === 'tambah';
    });
    box.innerHTML =
      '<p class="text-xs font-bold text-[#10203A]">Diff impor sebelum diterapkan ' +
      '(pratinjau, belum ada yang ditulis)</p>' +
      '<p class="text-[11px] text-slate-600 leading-relaxed">' + escapeHtml(diff.catatanMode) +
      ' Cakupan diff: file tahun buku ' + escapeHtml(diff.targetYear || '-') +
      ', tahapan ' + escapeHtml(stages.join(', ')) + '; ' + r.diLuarCakupan +
      ' baris dasbor lain di luar cakupan tidak tersentuh.' +
      (r.lamaTanpaTahunBuku
        ? ' Perhatian: ' + r.lamaTanpaTahunBuku + ' baris tahapan terdeteksi tanpa tahun buku ' +
          'tidak dimasukkan diff karena file tujuannya tidak dapat dipastikan dari frontend.'
        : '') + '</p>' +
      '<div class="grid grid-cols-2 sm:grid-cols-5 gap-2">' +
      [['Tambah', r.tambah], ['Ubah', r.ubah], ['Hapus', r.hapus],
       ['Tetap ada', r.tetap], ['Tidak berubah', r.tidakBerubah]].map(function (x) {
        return '<div class="p-2.5 rounded-xl border border-[#E6ECF2] bg-[#F8FAFC] text-center">' +
          '<p class="text-lg font-extrabold text-[#10203A] tabular-nums">' + x[1] + '</p>' +
          '<p class="text-[10.5px] font-semibold text-slate-500">' + x[0] + '</p></div>';
      }).join('') + '</div>' +
      (r.duplikatDalamFile
        ? '<p class="text-[11px] font-semibold text-rose-700">Peringatan: ' +
          r.duplikatDalamFile + ' kelompok nomor+tahapan ganda di dalam file impor.</p>'
        : '') +
      (menarik.length
        ? '<ul class="space-y-1.5 max-h-[260px] overflow-y-auto pr-1">' +
          menarik.slice(0, 60).map(function (e) {
            var detailBeda = e.perubahan.length
              ? '<br><span class="text-slate-500">' + e.perubahan.slice(0, 6).map(function (b) {
                  return escapeHtml(b.label + ': "' + b.sebelum + '" → "' + b.sesudah + '"');
                }).join('; ') +
                (e.perubahan.length > 6 ? '; …dan ' + (e.perubahan.length - 6) + ' field lain' : '') +
                '</span>'
              : '';
            var qc = e.peringatanQc.length
              ? '<br><span class="text-rose-700">QC: ' + escapeHtml(e.peringatanQc.join(' ')) + '</span>'
              : '';
            return '<li class="p-2.5 rounded-xl border border-[#E6ECF2] text-[11px] text-slate-700">' +
              '<span class="inline-flex px-1.5 py-0.5 rounded-md border text-[10px] font-bold ' +
              warnaKategori[e.kategori] + '">' + labelKategori[e.kategori] + '</span> ' +
              '<strong class="text-[#10203A]">' + escapeHtml(e.noPerkara) + '</strong> (' +
              escapeHtml(e.stage) + ')' + detailBeda + qc + '</li>';
          }).join('') + '</ul>' +
          (menarik.length > 60
            ? '<p class="text-[11px] text-slate-500">…dan ' + (menarik.length - 60) +
              ' baris tambah/ubah/hapus lain. Ringkasan angka di atas adalah total penuh.</p>'
            : '')
        : '<p class="text-[11px] text-emerald-700 font-medium">Tidak ada baris tambah/ubah/hapus pada diff ini.</p>');
    box.classList.remove('hidden');
    perbaruiStatusSnapshotImpor();
    refreshIcons();
  }
  function unduhSnapshotImpor() {
    if (!requireAdmin('mengunduh snapshot pra-impor')) return;
    if (!gerbangTulisPreview('mengunduh snapshot pra-impor')) return;
    if (!pendingImportResult || !window.Sistem) return;
    renderDiffImpor();
    if (!diffImporTerakhir) {
      showToast('Diff impor belum valid; perbaiki tahun tujuan/data server terlebih dahulu.', 'warning');
      return;
    }
    var stages = pendingImportResult.detectedSheets.map(function (x) { return x.stage; });
    var snapshot = window.Sistem.snapshotPraImpor(allCases, {
      mode: modeImporAktif(),
      targetYear: tahunTargetImpor(),
      stages: stages,
      diambilPada: new Date().toISOString(),
    });
    if (snapshot.valid === false) {
      showToast(snapshot.alasanTidakValid, 'warning');
      return;
    }
    snapshot.tandaTanganDiff = window.Sistem.tandaTanganDiffImpor(diffImporTerakhir);
    var blob = new Blob([JSON.stringify(snapshot, null, 2)],
      { type: 'application/json;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'snapshot-pra-impor-' + (snapshot.tahunBukuTujuan || 'tahun') + '-' +
      snapshot.modeImpor + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    snapshotImporTerakhir = {
      tandaTangan: snapshot.tandaTanganDiff,
      mode: snapshot.modeImpor,
      targetYear: snapshot.tahunBukuTujuan,
      stages: snapshot.tahapan.slice(),
      jumlahBaris: snapshot.jumlahBaris,
      diunduhPada: new Date().toLocaleString('id-ID'),
    };
    perbaruiStatusSnapshotImpor();
    showToast('Snapshot pra-impor diunduh: ' + snapshot.jumlahBaris +
      ' baris cakupan tahun ' + snapshot.tahunBukuTujuan +
      (snapshot.jumlahTanpaTahunBuku
        ? ' (termasuk ' + snapshot.jumlahTanpaTahunBuku +
          ' baris tanpa tahun buku bertanda khusus)' : '') + '.', 'success');
  }

  function openImportModal(parsed, fileName) {
    pendingImportResult = parsed;
    pendingImportFileName = fileName;
    document.getElementById('importFileName').textContent = fileName + ' • ' + parsed.cases.length + ' perkara terdeteksi';

    var grid = document.getElementById('importSummaryGrid');
    grid.innerHTML = window.Analytics.STAGES.map(function (st) {
      var s = parsed.summaryByStage[st];
      var meta = STAGE_META[st];
      return '<div class="p-3 rounded-xl border border-[#E6ECF2] bg-white">' +
        '<span class="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold ' + meta.bgLight + ' ' + meta.textDark + '">' + escapeHtml(meta.shortLabel) + '</span>' +
        '<p class="text-xl font-extrabold text-[#10203A] mt-1.5 tabular-nums">' + s.total + '</p>' +
        '<p class="text-[11px] text-slate-500">' + s.selesai + ' Putus &bull; ' + s.proses + ' Proses</p>' +
      '</div>';
    }).join('');

    var allWarnings = (parsed.warnings || []).slice();
    // SYS-02/03: usulan normalisasi, varian TF/PU/KI, nomor ganda dalam
    // file, dan tonggak wajib ditampilkan sebagai peringatan. Nomor dan
    // status file TIDAK diubah otomatis; sinkronisasi minta konfirmasi.
    peringatanImporSistem = window.Sistem ? window.Sistem.periksaImpor(parsed.cases, allCases) : [];
    peringatanImporSistem.slice(0, 8).forEach(function (p) { allWarnings.push(p); });
    if (peringatanImporSistem.length > 8) {
      allWarnings.push('…dan ' + (peringatanImporSistem.length - 8) + ' peringatan sistem lain sejenis.');
    }
    var yrKeys = parsed.yearBreakdown ? Object.keys(parsed.yearBreakdown).sort() : [];
    if (yrKeys.length > 1) {
      allWarnings.push('File Excel memuat tanggal dari beberapa tahun (' + yrKeys.map(function (y) { return y + ': ' + parsed.yearBreakdown[y] + ' brs'; }).join(', ') + '). Pastikan Tahun File Tujuan di bawah sudah sesuai.');
    }

    var warnBox = document.getElementById('importWarningsBox');
    if (allWarnings.length > 0) {
      warnBox.classList.remove('hidden');
      warnBox.innerHTML = '<p class="font-bold">Catatan Sheet:</p>' + allWarnings.map(function (w) { return '<p>&bull; ' + escapeHtml(w) + '</p>'; }).join('');
    } else {
      warnBox.classList.add('hidden');
    }

    var qcFindings = window.Analytics.detectQcFindings(parsed.cases);
    var qcBox = document.getElementById('importQcBox');
    if (qcFindings.length > 0) {
      qcBox.classList.remove('hidden');
      qcBox.innerHTML = '<p class="font-bold">Temuan QC pada File Excel (' + qcFindings.length + '):</p>' +
        qcFindings.slice(0, 6).map(function (f) { return '<p>&bull; ' + escapeHtml(f.message) + '</p>'; }).join('');
    } else {
      qcBox.classList.add('hidden');
    }

    var canSync = window.API.isLiveMode() && isAdmin();
    document.getElementById('btnSyncToSheets').classList.toggle('hidden', !canSync);
    document.getElementById('importModeBox').classList.toggle('hidden', !canSync);
    document.getElementById('importYearTargetBox').classList.toggle('hidden', !canSync);
    document.getElementById('importAuthHint').classList.toggle('hidden', canSync);
    var snapshotBox = document.getElementById('importSnapshotBox');
    if (snapshotBox) snapshotBox.classList.toggle('hidden', !canSync);
    var konfirmasiSnapshot = document.getElementById('importKonfirmasiSnapshot');
    if (konfirmasiSnapshot) konfirmasiSnapshot.checked = false;
    snapshotImporTerakhir = null;

    var yrInput = document.getElementById('importTargetYear');
    if (yrInput) {
      yrInput.value = String(parsed.dominantYear || new Date().getFullYear());
      updateImportTargetYearHint();
    }
    renderDiffImpor();

    bukaModal('importModal', '#btnCancelImport');
    refreshIcons();
  }

  function closeImportModal() {
    tutupModal('importModal');
    pendingImportResult = null;
    diffImporTerakhir = null;
    snapshotImporTerakhir = null;
  }

  function applyImportPreviewLocal() {
    if (!pendingImportResult) return;
    allCases = normalisasiKasusMasuk(pendingImportResult.cases);
    activeYearFilter = 'ALL';
    activeCarryoverYear = null;
    activeCarryoverStatus = 'unsettled';
    activeCarryoverStage = 'ALL';
    carryoverSearchQuery = '';
    var coSearchReset = document.getElementById('carryoverSearchInput');
    if (coSearchReset) coSearchReset.value = '';
    var coStageReset = document.getElementById('carryoverStageFilter');
    if (coStageReset) coStageReset.value = 'ALL';
    activeTrendYear = pendingImportResult.dominantYear || 2026;
    activeStageFilter = 'ALL';
    activeStatusFilter = 'ALL';
    searchQuery = '';
    document.getElementById('searchInput').value = '';
    document.getElementById('globalSearchInput').value = '';
    document.getElementById('statusFilter').value = 'ALL';
    document.getElementById('statusFilterTop').value = 'ALL';
    isPreviewOverride = true;
    dataLoadState = 'ready';
    dataLoadError = '';
    setDataLoadBanner();
    lastSourceLabel = pendingImportFileName;
    populateYearSelectors();
    refreshAllViews();
    updateConnectionUI();
    closeImportModal();
    showToast('Pratinjau lokal diterapkan (hanya-baca): ' + allCases.length +
      ' baris tahapan dari ' + pendingImportFileName +
      '. Edit/hapus/sinkronisasi impor ditolak sampai data server dimuat ulang ' +
      '(Atur Ulang Pratinjau atau Segarkan).', 'success');
  }

  function syncImportToGoogleSheets() {
    if (!pendingImportResult) return;
    if (!requireAdmin('menyinkronkan impor Excel')) return;
    if (!gerbangTulisPreview('menyinkronkan impor Excel')) return;
    var mode = modeImporAktif();
    var stages = pendingImportResult.detectedSheets.map(function (s) { return s.stage; });
    var targetYear = tahunTargetImpor();
    if (!targetYear) {
      showToast('Masukkan 4 digit Tahun File Spreadsheet yang valid sebelum menyimpan. ' +
        'Diff dan snapshot dinonaktifkan sampai tahun tujuan benar.', 'error');
      renderDiffImpor();
      return;
    }
    renderDiffImpor();
    if (!diffImporTerakhir) {
      showToast('Diff impor belum valid; sinkronisasi dibatalkan sebelum ada yang ditulis.', 'warning');
      return;
    }
    if (!perbaruiStatusSnapshotImpor()) {
      showToast('Unduh snapshot pra-impor yang sesuai diff final ini terlebih dahulu. ' +
        'Belum ada data yang ditulis.', 'warning');
      return;
    }
    var konfirmasiSnapshot = document.getElementById('importKonfirmasiSnapshot');
    if (!konfirmasiSnapshot || !konfirmasiSnapshot.checked) {
      showToast('Periksa diff impor dan centang konfirmasi snapshot pra-impor terlebih dahulu. ' +
        'Belum ada data yang ditulis.', 'warning');
      return;
    }

    var btn = document.getElementById('btnSyncToSheets');
    btn.disabled = true;
    var tandaSnapshot = snapshotImporTerakhir.tandaTangan;
    var kasusImpor = pendingImportResult.cases;
    var imporDicoba = false; // P2-4: reset kunci hanya bila impor benar dikirim

    // P1: muat ulang data live dan hitung ulang diff final terhadap
    // keadaan server segar. Bila diff berubah, snapshot lama tidak
    // berlaku dan sinkronisasi berhenti sebelum commit.
    loadData({ force: true, resetOverride: true }).then(function (ok) {
      if (!ok || isPreviewOverride) {
        btn.disabled = false;
        showToast('Gagal memuat ulang data server; sinkronisasi dibatalkan sebelum ada yang ditulis.', 'error');
        return null;
      }
      if (!pendingImportResult) { btn.disabled = false; return null; }
      peringatanImporSistem = window.Sistem
        ? window.Sistem.periksaImpor(kasusImpor, allCases) : [];
      renderDiffImpor();
      if (!diffImporTerakhir ||
          window.Sistem.tandaTanganDiffImpor(diffImporTerakhir) !== tandaSnapshot) {
        btn.disabled = false;
        if (konfirmasiSnapshot) konfirmasiSnapshot.checked = false;
        perbaruiStatusSnapshotImpor();
        showToast('Data server berubah sejak snapshot diunduh, jadi diff final berbeda dan ' +
          'snapshot lama tidak berlaku. Periksa diff terbaru, unduh snapshot baru, lalu sinkronkan lagi. ' +
          'Belum ada data yang ditulis.', 'warning');
        return null;
      }
      var rDiff = diffImporTerakhir.ringkasan;
      var lanjut = window.confirm(
        'Diff final terhadap data server segar, mode ' +
        (mode === 'replace' ? 'Ganti Isi (Replace)' : 'Gabung/Perbarui (Upsert)') +
        ' file tahun ' + targetYear + ': tambah ' + rDiff.tambah + ', ubah ' + rDiff.ubah +
        ', hapus ' + rDiff.hapus + ', tetap ada ' + rDiff.tetap +
        ', tidak berubah ' + rDiff.tidakBerubah + '. ' +
        (peringatanImporSistem.length
          ? 'Ada ' + peringatanImporSistem.length + ' peringatan sistem pada file impor ' +
            '(usulan normalisasi nomor, varian TF/PU/KI, nomor ganda, dan/atau tonggak belum lengkap). ' +
            'Nomor dan status file tidak diubah otomatis. '
          : '') +
        'Backend v2.5.0 menyimpan snapshot server, menyediakan undo batch aman, dan memvalidasi nomor/status/tonggak (SYS-02 s.d. SYS-04); pada backend lama snapshot unduhan tetap jadi cadangan manual. Terapkan impor ini sekarang?');
      if (!lanjut) {
        btn.disabled = false;
        perbaruiStatusSnapshotImpor();
        return null;
      }
      // SYS-08: kirim sumber + ringkasan diff + kunci idempotensi.
      // Backend lama mengabaikan field tambahan ini dengan aman.
      // SYS-02 backend v2.5.0: flag konfirmasiVarian diteruskan bila
      // peringatan varian sudah dikonfirmasi pada dialog diff final.
      // Bila server tetap menjawab VARIAN_NOMOR (varian yang hanya
      // terlihat server, mis. tahun buku tujuan belum termuat), admin
      // diminta konfirmasi eksplisit lalu impor dikirim ulang dengan
      // flag + kunci idempotensi yang sama, jadi tidak dobel terapkan.
      imporDicoba = true;
      var kunciImporIni = kunciIdempotensiImporStabil(mode, targetYear, stages, kasusImpor);
      function kirimImpor(konfirmasiVarian) {
        return window.API.call('perkara.importBatch', {
          mode: mode,
          cases: kasusImpor,
          stages: stages,
          targetYear: targetYear,
          sumberVerifikasi: 'Kertas kerja Excel',
          catatanSumber: 'Impor Excel dari dasbor (diff final diperiksa admin).',
          ringkasanPerubahan: 'Impor ' + mode + ' File Tahun ' + targetYear +
            ': tambah ' + rDiff.tambah + ', ubah ' + rDiff.ubah + ', hapus ' + rDiff.hapus +
            ', tetap ' + rDiff.tetap + ', tidak berubah ' + rDiff.tidakBerubah + '.',
          kunciIdempotensi: kunciImporIni,
          konfirmasiVarian: konfirmasiVarian ? true : undefined,
        }, { fullResponse: true, timeoutMs: 90000, sesudah: [['perkara.list', { _fresh: true }]] });
      }
      var adaPeringatanVarian = peringatanImporSistem.some(function (p) {
        return /varian/i.test(p);
      });
      return kirimImpor(adaPeringatanVarian).catch(function (err) {
        if (!err || String(err.code || '').toUpperCase() !== 'VARIAN_NOMOR' ||
            adaPeringatanVarian) {
          throw err;
        }
        var kandidat = (err.fields && err.fields.kandidat) || [];
        var lanjutVarian = window.confirm(
          (err.message || 'Nomor impor adalah varian TF/PU/KI dari nomor yang sudah tercatat.') +
          (kandidat.length
            ? '\nKandidat tercatat: ' + kandidat.map(function (k) {
                return k.noPerkara + ' (' + k.stage + ')';
              }).join('; ') + '.'
            : '') +
          '\n\nBelum ada data yang ditulis. Lanjutkan impor dengan konfirmasi ' +
          'eksplisit bahwa ini memang perkara berbeda?');
        if (!lanjutVarian) throw err;
        return kirimImpor(true);
      });
    }).then(function (res) {
      if (!res) return;
      // Sukses terkonfirmasi server (termasuk duplikat idempoten):
      // sesi impor selesai, kunci berikutnya boleh baru.
      resetKunciIdempotensiImpor();
      btn.disabled = false;
      closeImportModal();
      var sesudah = res && Array.isArray(res.sesudah) ? res.sesudah[0] : null;
      if (sesudah && sesudah.ok && sesudah.data && Array.isArray(sesudah.data.cases)) {
        allCases = normalisasiKasusMasuk(sesudah.data.cases);
        syncServerArchiveMeta(sesudah.data);
        lastSyncText = sesudah.data.lastSync || '';
        isPreviewOverride = false;
        populateYearSelectors();
        refreshAllViews();
        updateConnectionUI();
      } else {
        loadData({ force: true, resetOverride: true });
      }
      showToast(((res && res.data && res.data.message) || 'Sinkronisasi Excel ke Google Sheets selesai!') +
        (res && res.data && res.data.batchId ? ' Batch: ' + res.data.batchId + ' (undo dari Log Aktivitas).' : ''), 'success');
    }).catch(function (err) {
      btn.disabled = false;
      // P2-4: galat definitif sebelum mutasi boleh mereset kunci agar
      // retry sesudah perbaikan tidak macet; timeout/jaringan dan galat
      // ambigu lain mempertahankan kunci yang sama (termasuk di
      // sessionStorage) agar impor tidak diterapkan dua kali.
      if (imporDicoba && galatImporBolehResetKunci(err)) {
        resetKunciIdempotensiImpor();
      }
      perbaruiStatusSnapshotImpor();
      showToast(err.message || 'Gagal menyinkronkan file Excel ke Google Sheets.', 'error');
    });
  }

  // =========================================================================
  // MODAL 5: LOGIN ADMIN
  // =========================================================================
  function openLoginModal() {
    document.getElementById('loginError').classList.add('hidden');
    var forgotHint = document.getElementById('loginForgotHint');
    if (forgotHint) forgotHint.classList.add('hidden');
    var statusInfo = document.getElementById('loginStatusInfo');
    if (statusInfo) statusInfo.classList.add('hidden');
    var live = window.API.isLiveMode();
    document.getElementById('loginModeWarning').classList.toggle('hidden', live);
    var connPill = document.getElementById('loginConnPill');
    if (connPill) {
      connPill.innerHTML = live
        ? '<span class="w-2 h-2 rounded-full bg-emerald-500"></span><span class="text-emerald-700 font-semibold">Google Sheets langsung</span>'
        : '<span class="w-2 h-2 rounded-full bg-amber-400"></span><span>Mode Data Contoh Anonim</span>';
    }
    setPwVisibility('loginPassword', false);
    bukaModal('loginModal', '#loginUsername');
    document.getElementById('loginModal').scrollTop = 0;
    document.body.classList.add('overflow-hidden');
    applyBrandingUI();
    refreshIcons();
    var uInput = document.getElementById('loginUsername');
    if (uInput) uInput.focus();
  }

  function closeLoginModal() {
    tutupModal('loginModal');
    document.body.classList.remove('overflow-hidden');
  }

  function handleLoginSubmit(e) {
    e.preventDefault();
    var errEl = document.getElementById('loginError');
    errEl.classList.add('hidden');
    if (!window.API.isLiveMode()) {
      errEl.textContent = 'Hubungkan URL Web App Google Apps Script (/exec) terlebih dahulu.';
      errEl.classList.remove('hidden');
      return;
    }
    var u = document.getElementById('loginUsername').value.trim();
    var p = document.getElementById('loginPassword').value;
    var btn = document.getElementById('btnSubmitLogin');
    var btnLabel = btn.querySelector('span');
    var origText = btnLabel ? btnLabel.textContent : 'Masuk';
    btn.disabled = true;
    btn.classList.add('opacity-75');
    if (btnLabel) btnLabel.textContent = 'Memproses...';

    function resetBtn() {
      btn.disabled = false;
      btn.classList.remove('opacity-75');
      if (btnLabel) btnLabel.textContent = origText;
    }

    window.API.login(u, p)
      .then(function (data) {
        resetBtn();
        document.getElementById('loginPassword').value = '';
        closeLoginModal();
        sesiStatus = 'terverifikasi';
        updateAuthUI();
        if (wajibGantiSandi()) {
          arahkanWajibGantiSandi();
        } else {
          showToast('Selamat datang, ' + (data.user.nama || data.user.username) + '!', 'success');
        }
      })
      .catch(function (err) {
        resetBtn();
        errEl.textContent = err.message || 'Gagal masuk.';
        errEl.classList.remove('hidden');
      });
  }

  // =========================================================================
  // MODAL 6: PANEL ADMIN & KONEKSI API
  // =========================================================================
  function openAdminModal(defaultTab) {
    if (!requireAdmin('membuka Pengaturan')) return;
    var cfgInput = document.getElementById('cfgGasUrlInput');
    cfgInput.value = '';
    cfgInput.placeholder = 'Kosongkan untuk memakai URL saat ini';
    var maskedEl = document.getElementById('cfgGasUrlMasked');
    if (maskedEl) maskedEl.textContent = 'URL saat ini: ' + maskGasUrl(window.API.getConfiguredUrl()) + ' (termasker).';
    perbaruiPeringatanOverride();
    document.getElementById('connTestResult').classList.add('hidden');
    switchAdminTab(defaultTab || 'koneksi');

    var showInfo = isAdmin() && window.API.isLiveMode() && !wajibGantiSandi();
    document.getElementById('adminServerInfoBox').classList.toggle('hidden', !showInfo);
    if (showInfo) loadAdminServerInfo();

    bukaModal('adminModal', defaultTab === 'sandi' ? '#cpOld' : '#btnCloseAdminModal');
    refreshIcons();
  }

  function closeAdminModal() {
    tutupModal('adminModal');
  }

  function switchAdminTab(tabId) {
    if (!requireAdmin('membuka Pengaturan')) { closeAdminModal(); return; }
    var adminOnly = ['header', 'footer', 'sandi', 'users', 'audit'];
    if (adminOnly.indexOf(tabId) !== -1 && !isAdmin()) tabId = 'koneksi';
    document.querySelectorAll('.admin-tab').forEach(function (b) {
      var active = b.getAttribute('data-atab') === tabId;
      var isOnly = b.classList.contains('admin-only-tab');
      b.className = 'admin-tab inline-flex items-center gap-1.5 whitespace-nowrap px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ' +
        (isOnly ? 'admin-only-tab ' : '') +
        (isOnly && !isAdmin() ? 'hidden ' : '') +
        (active ? 'bg-[#0B1F3A] text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200');
    });
    document.querySelectorAll('.admin-tab-pane').forEach(function (p) {
      p.classList.toggle('hidden', p.id !== 'atab-' + tabId);
    });
    if (tabId === 'users') loadAdminUsers();
    if (tabId === 'audit') loadAuditLogsModal();
    if (tabId === 'header') populateHeaderForm();
    if (tabId === 'footer') populateFooterForm();
    if (tabId === 'sandi') resetPasswordForm();
    refreshIcons();
  }

  // ---------- Pesan form (sukses/gagal/info) ----------
  function showFormMsg(el, type, text) {
    if (!el) return;
    var cls = type === 'error'
      ? 'bg-rose-50 text-rose-700 border border-rose-200'
      : type === 'warning'
      ? 'bg-amber-50 text-amber-800 border border-amber-200'
      : 'bg-emerald-50 text-emerald-700 border border-emerald-200';
    el.className = 'p-3 rounded-xl text-xs font-medium ' + cls;
    el.textContent = text;
    el.classList.remove('hidden');
  }

  // ---------- TAB HEADER ----------
  function populateHeaderForm() {
    var b = branding;
    document.getElementById('hdMessage').classList.add('hidden');
    document.getElementById('hdBrandTitle').value = b.brandTitle;
    document.getElementById('hdBrandSub').value = b.brandSub;
    document.getElementById('hdLogoUrl').value = b.logoUrl;
    document.getElementById('hdHeaderTitle').value = b.headerTitle;
    document.getElementById('hdHeaderSubtitle').value = b.headerSubtitle;
    document.getElementById('hdShowGreeting').checked = !!b.showAdminGreeting;
    document.getElementById('hdShowSearch').checked = !!b.showGlobalSearch;
    updateHeaderPreview();
  }

  function readHeaderForm() {
    return {
      brandTitle: document.getElementById('hdBrandTitle').value.trim(),
      brandSub: document.getElementById('hdBrandSub').value.trim(),
      logoUrl: document.getElementById('hdLogoUrl').value.trim(),
      headerTitle: document.getElementById('hdHeaderTitle').value.trim(),
      headerSubtitle: document.getElementById('hdHeaderSubtitle').value.trim(),
      showAdminGreeting: document.getElementById('hdShowGreeting').checked,
      showGlobalSearch: document.getElementById('hdShowSearch').checked,
    };
  }

  function updateHeaderPreview() {
    var f = readHeaderForm();
    document.getElementById('prevBrandTitle').textContent = f.brandTitle || DEFAULT_BRANDING.brandTitle;
    document.getElementById('prevBrandSub').textContent = f.brandSub;
    document.getElementById('prevHeaderTitle').textContent = f.headerTitle || DEFAULT_BRANDING.headerTitle;
    document.getElementById('prevHeaderSub').textContent = f.headerSubtitle;
    applyLogoElement(
      document.getElementById('prevLogoWrap'),
      document.getElementById('prevLogoIconWrap'),
      document.getElementById('prevLogoImg'),
      f.logoUrl
    );
  }

  // ---------- TAB FOOTER ----------
  function populateFooterForm() {
    var b = branding;
    document.getElementById('ftMessage').classList.add('hidden');
    document.getElementById('ftLeft').value = b.footerLeft;
    document.getElementById('ftRight').value = b.footerRight;
    document.getElementById('ftLinkLabel').value = b.footerLinkLabel;
    document.getElementById('ftLinkUrl').value = b.footerLinkUrl;
    document.getElementById('ftShowFooter').checked = !!b.showFooter;
    updateFooterPreview();
  }

  function readFooterForm() {
    return {
      footerLeft: document.getElementById('ftLeft').value.trim(),
      footerRight: document.getElementById('ftRight').value.trim(),
      footerLinkLabel: document.getElementById('ftLinkLabel').value.trim(),
      footerLinkUrl: document.getElementById('ftLinkUrl').value.trim(),
      showFooter: document.getElementById('ftShowFooter').checked,
    };
  }

  function updateFooterPreview() {
    var f = readFooterForm();
    document.getElementById('prevFooterLeft').textContent = f.footerLeft;
    document.getElementById('prevFooterRight').textContent = f.footerRight || getAutoFooterSyncText();
    var lnk = document.getElementById('prevFooterLink');
    var showLink = !!f.footerLinkLabel && isValidHttpUrl(f.footerLinkUrl);
    lnk.textContent = f.footerLinkLabel;
    lnk.classList.toggle('hidden', !showLink);
    var bar = document.getElementById('prevFooterBar');
    bar.style.opacity = f.showFooter ? '1' : '0.35';
    var badge = document.getElementById('prevFooterVisBadge');
    badge.textContent = f.showFooter ? 'Tampil' : 'Disembunyikan';
    badge.className = 'px-2 py-0.5 rounded-full text-[10px] font-bold ' + (f.showFooter ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-200 text-slate-600');
  }

  // ---------- SIMPAN BRANDING (lokal 0 ms + Google Sheets) ----------
  function saveBranding(partial, msgEl, btn) {
    if (!isAdmin()) {
      showFormMsg(msgEl, 'error', 'Masuk sebagai Admin terlebih dahulu untuk menyimpan pengaturan tampilan.');
      showToast('Masuk sebagai Admin terlebih dahulu untuk menyimpan pengaturan tampilan.', 'warning');
      openLoginModal();
      return Promise.resolve(false);
    }
    var merged = sanitizeBranding(Object.assign({}, branding, partial));
    if (merged.logoUrl && !isValidHttpUrl(merged.logoUrl)) {
      showFormMsg(msgEl, 'error', 'URL logo harus diawali http:// atau https://');
      return Promise.resolve(false);
    }
    if (merged.footerLinkUrl && !isValidHttpUrl(merged.footerLinkUrl)) {
      showFormMsg(msgEl, 'error', 'URL tautan footer harus diawali http:// atau https://');
      return Promise.resolve(false);
    }
    branding = merged;
    saveLocalBranding(branding);
    applyBrandingUI();

    if (!(window.API.isLiveMode() && isAdmin())) {
      showFormMsg(msgEl, 'success', 'Tersimpan di browser ini. Hubungkan Google Sheets + login Admin agar berlaku di semua perangkat.');
      return Promise.resolve(true);
    }
    if (btn) btn.disabled = true;
    return window.API.call('admin.branding.save', branding)
      .then(function (r) {
        if (btn) btn.disabled = false;
        if (r && r.branding) {
          branding = sanitizeBranding(r.branding);
          saveLocalBranding(branding);
          applyBrandingUI();
        }
        window.API.clearSwrCache();
        showFormMsg(msgEl, 'success', (r && r.message) || 'Pengaturan tersimpan ke Google Sheets.');
        showToast('Tampilan diperbarui & disimpan ke Google Sheets.', 'success');
        return true;
      })
      .catch(function (err) {
        if (btn) btn.disabled = false;
        if (err && (err.code === 'NOT_FOUND' || err.code === 'UNKNOWN_ACTION' || /tidak dikenal|not found/i.test(err.message || ''))) {
          showFormMsg(msgEl, 'warning', 'Tersimpan di browser ini. Agar tersimpan permanen ke Google Sheets, perbarui berkas 04_PerkaraService.gs & 05_ApiRouter.gs di Apps Script lalu Deploy ulang.');
        } else {
          showFormMsg(msgEl, 'warning', 'Tersimpan di browser, tapi gagal ke Google Sheets: ' + (err.message || 'error'));
        }
        return true;
      });
  }

  // ---------- TAB GANTI SANDI ----------
  function evaluatePassword(pw, confirmPw) {
    var rules = {
      len: pw.length >= 8,
      kase: /[a-z]/.test(pw) && /[A-Z]/.test(pw),
      num: /\d/.test(pw),
      match: pw.length > 0 && pw === confirmPw,
    };
    var score = 0;
    if (pw.length >= 8) score++;
    if (rules.kase) score++;
    if (rules.num) score++;
    if (/[^A-Za-z0-9]/.test(pw) && pw.length >= 12) score++;
    if (pw.length > 0 && score === 0) score = 1;
    return { rules: rules, score: pw.length === 0 ? 0 : score };
  }

  function setRule(id, ok) {
    var el = document.getElementById(id);
    if (!el) return;
    el.className = 'flex items-center gap-1.5 font-medium ' + (ok ? 'text-emerald-700' : 'text-slate-400');
    var dot = el.querySelector('span');
    if (dot) dot.className = 'w-2 h-2 rounded-full ' + (ok ? 'bg-emerald-500' : 'bg-slate-300');
  }

  function updatePasswordMeter() {
    var pw = document.getElementById('cpNew').value;
    var cf = document.getElementById('cpConfirm').value;
    var ev = evaluatePassword(pw, cf);
    var palette = ['bg-slate-200', 'bg-rose-500', 'bg-amber-500', 'bg-blue-500', 'bg-emerald-500'];
    var labels = ['Belum diisi', 'Lemah', 'Cukup', 'Kuat', 'Sangat Kuat'];
    var labelCls = ['text-slate-400', 'text-rose-600', 'text-amber-600', 'text-blue-600', 'text-emerald-600'];
    var bars = document.querySelectorAll('#pwStrengthBars span');
    bars.forEach(function (s, i) {
      s.className = 'rounded-full transition-colors duration-300 ' + (i < ev.score ? palette[ev.score] : 'bg-slate-200');
    });
    var lbl = document.getElementById('pwStrengthLabel');
    lbl.textContent = labels[ev.score];
    lbl.className = 'font-bold ' + labelCls[ev.score];
    setRule('pwRuleLen', ev.rules.len);
    setRule('pwRuleCase', ev.rules.kase);
    setRule('pwRuleNum', ev.rules.num);
    setRule('pwRuleMatch', ev.rules.match);
    return ev;
  }

  function setPwVisibility(inputId, visible) {
    var input = document.getElementById(inputId);
    var btn = document.querySelector('[data-toggle-pw="' + inputId + '"]');
    if (!input) return;
    input.type = visible ? 'text' : 'password';
    if (btn) {
      btn.innerHTML = '<i data-lucide="' + (visible ? 'eye-off' : 'eye') + '" class="w-4 h-4"></i>';
    }
  }

  function resetPasswordForm() {
    var user = window.API.getUser() || {};
    document.getElementById('cpAccountBadge').textContent = '@' + (user.username || 'admin');
    document.getElementById('changePasswordForm').reset();
    document.getElementById('cpMessage').classList.add('hidden');
    document.getElementById('btnCopyNewPass').classList.add('hidden');
    ['cpOld', 'cpNew', 'cpConfirm'].forEach(function (id) { setPwVisibility(id, false); });
    updatePasswordMeter();
  }

  function generateStrongPassword(len) {
    var upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    var lower = 'abcdefghijkmnopqrstuvwxyz';
    var digits = '23456789';
    var symbols = '!@#$%*?-_+';
    var all = upper + lower + digits + symbols;
    var n = len || 14;
    var buf = new Uint32Array(n + 4);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(buf);
    } else {
      var seed = Date.now();
      for (var k = 0; k < buf.length; k++) {
        seed = (seed * 1103515245 + 12345) >>> 0;
        buf[k] = seed;
      }
    }
    var chars = [
      upper[buf[0] % upper.length],
      lower[buf[1] % lower.length],
      digits[buf[2] % digits.length],
      symbols[buf[3] % symbols.length],
    ];
    for (var i = 4; i < n; i++) chars.push(all[buf[i] % all.length]);
    for (var j = chars.length - 1; j > 0; j--) {
      var r = buf[(j + 4) % buf.length] % (j + 1);
      var t = chars[j]; chars[j] = chars[r]; chars[r] = t;
    }
    return chars.join('');
  }

  function renderAdminYearFilesUI(info) {
    syncServerArchiveMeta(info);
    var modeBadge = document.getElementById('adminArchiveModeBadge');
    var folderLink = document.getElementById('adminFolderLink');
    var migrateBox = document.getElementById('adminMigrateBox');
    var migrateDesc = document.getElementById('adminMigrateDesc');
    var countEl = document.getElementById('adminYearFilesCount');
    var listEl = document.getElementById('adminYearFilesList');

    var files = Array.isArray(info.yearFiles) ? info.yearFiles : [];
    var isMulti = info.modeArsip === 'per_tahun' && files.length > 0;

    if (modeBadge) {
      if (isMulti) {
        modeBadge.textContent = 'File Terpisah Per Tahun (' + files.length + ' file)';
        modeBadge.className = 'px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800';
      } else {
        modeBadge.textContent = '1 File Induk (Belum Dipisah)';
        modeBadge.className = 'px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800';
      }
    }

    if (folderLink) {
      if (isValidHttpUrl(info.rootFolderUrl)) {
        folderLink.href = info.rootFolderUrl;
        folderLink.classList.remove('hidden');
      } else {
        folderLink.classList.add('hidden');
      }
    }

    if (migrateBox) {
      var showMigrate = !isMulti && Number(info.legacyRowCount || 0) > 0;
      migrateBox.classList.toggle('hidden', !showMigrate);
      if (showMigrate && migrateDesc) {
        migrateDesc.textContent = 'Terdapat ' + info.legacyRowCount + ' baris perkara tergabung di Spreadsheet induk. Klik tombol di bawah untuk memecahnya otomatis menjadi file Google Sheets terpisah per tahun di Drive (arsip di file induk tidak dihapus).';
      }
    }

    if (countEl) countEl.textContent = files.length + ' file';
    if (listEl) {
      if (files.length === 0) {
        listEl.innerHTML = '<p class="text-[11px] text-slate-500 italic">Belum ada file terpisah per tahun. Klik "Pisahkan ke File Per Tahun Sekarang" atau import Excel / buat file tahun di bawah.</p>';
      } else {
        listEl.innerHTML = files.map(function (f) {
          var errBadge = f.error ? '<span class="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold">Gagal buka</span>' : '';
          var c = f.counts || {};
          var sub = (f.total || 0) + ' baris (' + (c.Banding || 0) + ' Bnd • ' + (c.Kasasi || 0) + ' Kas • ' + (c.PK || 0) + ' PK • ' + (c.Eksekusi || 0) + ' Eks)';
          return '<div class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-[#E6ECF2]">' +
            '<div class="min-w-0">' +
              '<div class="flex items-center gap-1.5 flex-wrap">' +
                '<span class="px-2 py-0.5 rounded-md bg-[#0B1F3A] text-white text-[10px] font-bold tabular-nums">' + escapeHtml(f.tahun) + '</span>' +
                '<span class="font-semibold text-[#10203A] truncate">' + escapeHtml(f.namaFile) + '</span>' +
                errBadge +
              '</div>' +
              '<p class="text-[10.5px] text-slate-500 mt-0.5 tabular-nums">' + escapeHtml(sub) + '</p>' +
            '</div>' +
            (isValidHttpUrl(f.url)
              ? '<a href="' + escapeHtml(f.url) + '" target="_blank" rel="noopener" class="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EDFBFB] hover:bg-[#D2F4F3] text-[#0B6F78] text-[11px] font-semibold">' +
                  '<span>Buka</span><i data-lucide="external-link" class="w-3 h-3"></i>' +
                '</a>'
              : '<span class="shrink-0 inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-100 text-slate-400 text-[11px] font-semibold" title="Tautan file tidak tersedia">Tanpa tautan</span>') +
          '</div>';
        }).join('');
      }
    }
    refreshIcons();
  }

  function loadAdminServerInfo() {
    window.API.call('admin.info', {}, { silent: true })
      .then(function (info) {
        document.getElementById('adminSheetMeta').textContent =
          (info.spreadsheetName || 'Spreadsheet') + ' • Total ' + info.counts.total + ' perkara • API v' + (info.version || '-') + ' • Cache: ' + (info.cacheVersion || '-');
        var sheetLink = document.getElementById('adminSheetLink');
        if (sheetLink) {
          if (isValidHttpUrl(info.spreadsheetUrl)) {
            sheetLink.href = info.spreadsheetUrl;
            sheetLink.classList.remove('hidden');
          } else {
            sheetLink.href = '#';
            sheetLink.classList.add('hidden');
          }
        }
        renderAdminYearFilesUI(info);
      })
      .catch(function () { /* ignore */ });
  }

  function loadAdminUsers() {
    var tbody = document.getElementById('adminUsersTbody');
    tbody.innerHTML = '<tr><td colspan="5" class="py-4 text-center text-slate-400">Memuat daftar admin...</td></tr>';
    window.API.call('admin.users.list', {}, { silent: true })
      .then(function (res) {
        var me = (window.API.getUser() || {}).username;
        tbody.innerHTML = (res.users || []).map(function (u) {
          var isActive = String(u.aktif).toUpperCase() === 'YA';
          var statusBadge = isActive
            ? '<span class="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">Aktif</span>'
            : '<span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 font-semibold">Nonaktif</span>';
          var toggleBtn = u.username === me
            ? '<span class="text-slate-400 text-[10px]">Anda</span>'
            : '<button type="button" data-toggle-user="' + escapeHtml(u.username) + '" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer">' + (isActive ? 'Nonaktifkan' : 'Aktifkan') + '</button>';
          return '<tr>' +
            '<td class="py-2 px-3 font-bold text-[#10203A]">' + escapeHtml(u.username) + '</td>' +
            '<td class="py-2 px-3">' + escapeHtml(u.nama) + '</td>' +
            '<td class="py-2 px-3 text-slate-500">' + escapeHtml(u.terakhirLogin || '-') + '</td>' +
            '<td class="py-2 px-3 text-center">' + statusBadge + '</td>' +
            '<td class="py-2 px-3 text-center">' + toggleBtn + '</td>' +
          '</tr>';
        }).join('');
      })
      .catch(function (err) {
        tbody.innerHTML = '<tr><td colspan="5" class="py-4 text-center text-rose-600">' + escapeHtml(err.message) + '</td></tr>';
      });
  }

  function loadAuditLogsModal() {
    var tbody = document.getElementById('auditLogTbody');
    tbody.innerHTML = '<tr><td colspan="5" class="py-4 text-center text-slate-400">Memuat riwayat...</td></tr>';
    window.API.call('admin.audit.list', { limit: 100 }, { silent: true })
      .then(function (res) {
        var logs = res.logs || [];
        logAuditTerakhir = logs;
        if (logs.length === 0) {
          tbody.innerHTML = '<tr><td colspan="5" class="py-4 text-center text-slate-400">Belum ada aktivitas tercatat.</td></tr>';
          return;
        }
        tbody.innerHTML = logs.map(function (l) {
          return '<tr>' +
            '<td class="py-2 px-2.5 whitespace-nowrap text-slate-500">' + escapeHtml(l.waktu) + '</td>' +
            '<td class="py-2 px-2.5 font-semibold text-[#10203A]">' + escapeHtml(l.username) + '</td>' +
            '<td class="py-2 px-2.5"><span class="px-1.5 py-0.5 rounded bg-slate-100 font-semibold">' + escapeHtml(l.aksi) + '</span></td>' +
            '<td class="py-2 px-2.5">' + escapeHtml(l.tahapan + (l.noPerkara && l.noPerkara !== '-' ? ' / ' + l.noPerkara : '')) + '</td>' +
            '<td class="py-2 px-2.5 text-slate-600">' + escapeHtml(l.ringkasan) + (l.sumberVerifikasi ? '<br><span class="text-slate-500">Sumber: ' + escapeHtml(l.sumberVerifikasi) + '</span>' : '') + (l.batchId ? '<br><span class="text-slate-500">Batch: ' + escapeHtml(l.batchId) + '</span>' : '') + '</td>' +
          '</tr>';
        }).join('');
      })
      .catch(function (err) {
        tbody.innerHTML = '<tr><td colspan="5" class="py-4 text-center text-rose-600">' + escapeHtml(err.message) + '</td></tr>';
      });
  }

  // =========================================================================
  // EXPORT CSV
  // =========================================================================
  function exportFilteredCSV() {
    if (!requireAdmin('mengekspor CSV')) return;
    var filtered = getFilteredCases();
    if (filtered.length === 0) {
      showToast('Tidak ada data untuk diekspor.', 'error');
      return;
    }
    // SYS-06: ekspor memakai label cakupan yang sama (tahun buku/file,
    // tahun register, beban tahun filter) dan sel formula dinetralkan.
    var labelEkspor = labelCakupanAktif(filtered);
    var cakupanEkspor = (labelEkspor
      ? labelEkspor.teksRingkas + ' ' + labelEkspor.teksFilter : '') +
      ' Baris diekspor: ' + filtered.length + '. Filter aktif: beban tahun ' +
      activeYearFilter + ', tahapan ' + activeStageFilter + ', status ' +
      activeStatusFilter + (searchQuery.trim()
        ? ', cari "' + searchQuery.trim() + '"' : '') + '.';
    var headers = ['No', 'Tahapan', 'Nomor Perkara', 'Pemohon / Jenis', 'Tgl Daftar Tahapan', 'Tgl Kirim / Penetapan', 'No. Upaya Hukum / Info', 'Tgl Putus', 'Durasi (Hari)', 'Status', 'Tahap Terakhir', 'Tahun Buku/File', 'Tahun Register', 'Cakupan Filter'];
    var rows = filtered.map(function (c, idx) {
      var dur = window.Analytics.diffDays(c.daftar, c.putus);
      if (dur === null) dur = window.Analytics.diffDays(c.daftar, c.kirim);
      if (dur === null) dur = '-';
      return [idx + 1, c.stage, c.noPerkara, c.pemohon, c.daftar, c.kirim, c.noUpaya, c.putus, dur, c.status, c.tahap,
        window.Sistem ? (window.Sistem.tahunBukuBaris(c) || '') : (c.tahunBuku || ''),
        window.Sistem ? (window.Sistem.tahunRegisterNomor(c.noPerkara) || '') : '',
        cakupanEkspor]
        .map(function (v) {
          var teksSel = String(v === null || v === undefined ? '' : v);
          if (/^[ \t\r\n\uFEFF]*[=+\-@]/.test(teksSel)) teksSel = "'" + teksSel;
          return '"' + teksSel.replace(/"/g, '""') + '"';
        }).join(',');
    });
    var csv = '\uFEFF' + [headers.join(',')].concat(rows).join('\n');
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'Kertas_Kerja_Perkara_' + (activeYearFilter === 'ALL' ? activeTrendYear : activeYearFilter) + '_PTUN_PLG.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Berhasil mengekspor ' + filtered.length + ' baris tahapan ke CSV.', 'success');
  }

  function triggerRefreshData() {
    isPreviewOverride = false;
    var opts = window.API.isLiveMode() ? { force: true, hardRefresh: isAdmin(), resetOverride: true } : { resetOverride: true };
    loadData(opts).then(function (ok) {
      if (ok) showToast(window.API.isLiveMode() ? 'Data disegarkan dari Google Sheets.' : 'Data contoh anonim dikembalikan ke bawaan.', 'success');
    });
  }

  // =========================================================================
  // INISIALISASI & EVENT DELEGATION
  // =========================================================================
  window.addEventListener('DOMContentLoaded', function () {
    // PWA: cache hanya aset statis sendiri. Respons API/data perkara
    // tidak pernah disimpan service worker.
    if ('serviceWorker' in navigator && /^https?:$/.test(window.location.protocol)) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('sw.js?v=3.7.3-dasbor', { scope: './' })
          .then(function (reg) { if (reg && reg.update) reg.update(); })
          .catch(function () { /* PWA bersifat peningkatan, aplikasi tetap jalan tanpa service worker. */ });
      });
    }
    window.API.onAuthExpired(function (msg) {
      sesiStatus = 'publik';
      updateAuthUI();
      showToast(msg || 'Sesi Admin berakhir. Silakan masuk kembali.', 'warning');
    });
    window.API.onPasswordChangeRequired(function (msg) {
      // Aksi tulis ditolak backend. Banner dan form Ganti Sandi dibuka;
      // toast pesan yang sama ditampilkan pemanggil aksi dari err.message.
      updateAuthUI();
      bukaFormGantiSandi(msg);
    });
    var btnBukaGantiSandi = document.getElementById('btnBukaGantiSandi');
    if (btnBukaGantiSandi) {
      btnBukaGantiSandi.addEventListener('click', function () { bukaFormGantiSandi(); });
    }
    window.API.onBackgroundRefresh(function (data) {
      if (!isPreviewOverride && data && Array.isArray(data.cases)) {
        allCases = normalisasiKasusMasuk(data.cases);
        dataLoadState = 'ready';
        dataLoadError = '';
        setDataLoadBanner();
        lastSyncText = data.lastSync || '';
        if (data.branding) syncBrandingFromServer(data.branding);
        populateYearSelectors();
        refreshAllViews();
        updateConnectionUI();
      }
    });

    window.API.warmUp();
    isiDefinisiTahun();
    setDataLoadBanner();
    applyBrandingUI();
    updateAuthUI();
    updateConnectionUI();
    validasiSesiAwal();
    bukaLoginDariParameterAwal();
    loadData({ force: false });

    // Delegasi klik global aman (tanpa inline onclick)
    document.body.addEventListener('click', function (e) {
      var coStatusBtn = e.target.closest('[data-co-status]');
      if (coStatusBtn) {
        activeCarryoverStatus = coStatusBtn.getAttribute('data-co-status');
        renderCarryoverWorkspace();
        return;
      }

      var navBtn = e.target.closest('[data-nav-view]');
      if (navBtn) {
        switchView(navBtn.getAttribute('data-nav-view'), navBtn.getAttribute('data-nav-stage') || undefined);
        return;
      }

      var jumpView = e.target.closest('[data-jump-view]');
      if (jumpView) {
        var jv = jumpView.getAttribute('data-jump-view');
        var js = jumpView.getAttribute('data-jump-stage');
        switchView(jv, js || undefined);
        return;
      }

      var jumpStatus = e.target.closest('[data-jump-status]');
      if (jumpStatus) {
        activeStatusFilter = jumpStatus.getAttribute('data-jump-status');
        document.getElementById('statusFilter').value = activeStatusFilter;
        document.getElementById('statusFilterTop').value = activeStatusFilter;
        switchView('cases', 'ALL');
        return;
      }

      var stopEl = e.target.closest('[data-stop-row]');
      var editBtn = e.target.closest('[data-edit-id]');
      if (editBtn) {
        e.stopPropagation();
        var ec = findCaseById(editBtn.getAttribute('data-edit-id'));
        if (ec) openCaseForm(ec);
        return;
      }
      var delBtn = e.target.closest('[data-del-id]');
      if (delBtn) {
        e.stopPropagation();
        var dc = findCaseById(delBtn.getAttribute('data-del-id'));
        if (dc) openDeleteModal(dc);
        return;
      }
      if (stopEl) return;

      var openIdEl = e.target.closest('[data-open-id]');
      if (openIdEl) {
        openCaseModalById(openIdEl.getAttribute('data-open-id'));
        return;
      }
      var openNoEl = e.target.closest('[data-open-no]');
      if (openNoEl) {
        var noP = openNoEl.getAttribute('data-open-no');
        var stP = openNoEl.getAttribute('data-open-stage');
        var found = allCases.find(function (c) { return c.noPerkara === noP && c.stage === stP; });
        if (found) openCaseModalById(found.id);
        return;
      }
      var toggleUserBtn = e.target.closest('[data-toggle-user]');
      if (toggleUserBtn) {
        var uname = toggleUserBtn.getAttribute('data-toggle-user');
        window.API.call('admin.users.toggle', { username: uname })
          .then(function (r) {
            showToast(r.message, 'success');
            loadAdminUsers();
          })
          .catch(function (err) { showToast(err.message, 'error'); });
      }
    });

    // Mobile drawer
    document.getElementById('btnOpenSidebar').addEventListener('click', openMobileSidebar);
    document.getElementById('btnCloseSidebar').addEventListener('click', closeMobileSidebar);
    document.getElementById('mobileSidebarBackdrop').addEventListener('click', closeMobileSidebar);

    // Sidebar actions
    document.getElementById('btnNavSettings').addEventListener('click', function () { closeMobileSidebar(); openAdminModal('koneksi'); });
    document.getElementById('qaPlusIcon').addEventListener('click', function () { closeMobileSidebar(); triggerAddCaseFlow(); });
    document.getElementById('qaAddCase').addEventListener('click', function () { closeMobileSidebar(); triggerAddCaseFlow(); });
    document.getElementById('qaRefresh').addEventListener('click', function () { closeMobileSidebar(); triggerRefreshData(); });
    document.getElementById('qaExportCsv').addEventListener('click', function () { closeMobileSidebar(); exportFilteredCSV(); });
    document.getElementById('qaPrint').addEventListener('click', function () { closeMobileSidebar(); window.print(); });
    document.getElementById('btnSidebarPromo').addEventListener('click', function () { closeMobileSidebar(); openAdminModal('koneksi'); });

    // Top bar actions
    document.getElementById('btnTopAddCase').addEventListener('click', triggerAddCaseFlow);
    document.getElementById('btnRefresh').addEventListener('click', triggerRefreshData);
    document.getElementById('btnBellQc').addEventListener('click', function () { switchView('qc'); });
    document.getElementById('btnConnBadge').addEventListener('click', function () { openAdminModal('koneksi'); });
    document.getElementById('btnResetPreview').addEventListener('click', function () {
      isPreviewOverride = false;
      loadData({ force: false, resetOverride: true }).then(function () {
        showToast('Preview file Excel direset.', 'success');
      });
    });

    // Masuk Admin dari bawah sidebar membuka modal login yang sudah ada.
    document.getElementById('btnSidebarLogin').addEventListener('click', function () { closeMobileSidebar(); openLoginModal(); });
    document.getElementById('btnSidebarLogout').addEventListener('click', function () {
      window.API.logout().then(function () {
        sesiStatus = 'publik';
        updateAuthUI();
        showToast('Anda telah keluar dari sesi Admin.', 'success');
      });
    });

    // Global Search & Ctrl+K
    var gSearch = document.getElementById('globalSearchInput');
    gSearch.addEventListener('input', debounce(function (e) {
      searchQuery = e.target.value;
      tablePage = 1;
      document.getElementById('searchInput').value = searchQuery;
      if (searchQuery.trim().length >= 1 && activeView !== 'cases') {
        switchView('cases', 'ALL');
        gSearch.focus();
      } else if (activeView === 'cases') {
        renderTable();
      }
    }, 250));
    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        gSearch.focus();
        gSearch.select();
      }
    });

    // Filter controls (Dashboard & Cases view sinkron)
    function onYearFilterChange(e) {
      tablePage = 1;
      activeYearFilter = e.target.value;
      activeCarryoverYear = activeYearFilter === 'ALL' ? null : Number(activeYearFilter);
      ['yearFilter', 'casesYearFilter'].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) el.value = activeYearFilter;
      });
      refreshAllViews();
    }
    document.getElementById('yearFilter').addEventListener('change', onYearFilterChange);
    document.getElementById('casesYearFilter').addEventListener('change', onYearFilterChange);

    var coYearEl = document.getElementById('carryoverYearFilter');
    if (coYearEl) {
      coYearEl.addEventListener('change', function (e) {
        activeCarryoverYear = Number(e.target.value);
        if (activeYearFilter !== 'ALL') {
          activeYearFilter = String(activeCarryoverYear);
          ['yearFilter', 'casesYearFilter'].forEach(function (id) {
            var el = document.getElementById(id);
            if (el) el.value = activeYearFilter;
          });
          refreshAllViews();
        } else {
          updateCarryoverSidebarBadge();
          renderCarryoverWorkspace();
        }
      });
    }
    var coStageEl = document.getElementById('carryoverStageFilter');
    if (coStageEl) {
      coStageEl.addEventListener('change', function (e) {
        activeCarryoverStage = e.target.value;
        renderCarryoverWorkspace();
      });
    }
    var coSearchEl = document.getElementById('carryoverSearchInput');
    if (coSearchEl) {
      coSearchEl.addEventListener('input', debounce(function (e) {
        carryoverSearchQuery = e.target.value;
        renderCarryoverWorkspace();
      }, 250));
    }
    var btnCoJumpDash = document.getElementById('btnCoJumpDashboard');
    if (btnCoJumpDash) {
      btnCoJumpDash.addEventListener('click', function () {
        var targetY = String(getEffectiveCarryoverYear());
        activeYearFilter = targetY;
        activeCarryoverYear = Number(targetY);
        ['yearFilter', 'casesYearFilter'].forEach(function (id) {
          var el = document.getElementById(id);
          if (el) el.value = targetY;
        });
        refreshAllViews();
        switchView('dashboard');
      });
    }
    var btnCoAltJump = document.getElementById('btnCarryoverAltJump');
    if (btnCoAltJump) {
      btnCoAltJump.addEventListener('click', function () {
        if (!altCarryoverJumpYear) return;
        activeCarryoverYear = altCarryoverJumpYear;
        activeCarryoverStatus = 'unsettled';
        if (activeYearFilter !== 'ALL') {
          activeYearFilter = String(altCarryoverJumpYear);
          ['yearFilter', 'casesYearFilter'].forEach(function (id) {
            var el = document.getElementById(id);
            if (el) el.value = activeYearFilter;
          });
          refreshAllViews();
        } else {
          updateCarryoverSidebarBadge();
          renderCarryoverWorkspace();
        }
      });
    }
    document.getElementById('btnRetryLoadData').addEventListener('click', function () {
      loadData({ force: true }).then(function (ok) {
        if (ok) showToast('Data berhasil dimuat.', 'success');
      });
    });
    document.querySelectorAll('.sort-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var key = btn.getAttribute('data-sort-key');
        if (activeSortKey === key) activeSortDir = -activeSortDir;
        else { activeSortKey = key; activeSortDir = 1; }
        tablePage = 1;
        renderTable();
      });
    });
    document.getElementById('trendYearSelect').addEventListener('change', function (e) {
      activeTrendYear = Number(e.target.value);
      activeYearFilter = 'ALL';
      document.getElementById('yearFilter').value = 'ALL';
      document.getElementById('casesYearFilter').value = 'ALL';
      refreshAllViews();
    });
    document.getElementById('statusFilterTop').addEventListener('change', function (e) {
      activeStatusFilter = e.target.value;
      tablePage = 1;
      document.getElementById('statusFilter').value = activeStatusFilter;
      refreshAllViews();
    });
    document.getElementById('statusFilter').addEventListener('change', function (e) {
      activeStatusFilter = e.target.value;
      tablePage = 1;
      document.getElementById('statusFilterTop').value = activeStatusFilter;
      renderTable();
    });
    document.getElementById('searchInput').addEventListener('input', debounce(function (e) {
      searchQuery = e.target.value;
      tablePage = 1;
      document.getElementById('globalSearchInput').value = searchQuery;
      renderTable();
    }, 250));
    document.getElementById('btnTablePrev').addEventListener('click', function () {
      if (tablePage > 1) { tablePage--; renderTable(); }
    });
    document.getElementById('btnTableNext').addEventListener('click', function () {
      tablePage++; renderTable();
    });

    document.querySelectorAll('.stage-tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeStageFilter = btn.getAttribute('data-stage');
        tablePage = 1;
        switchView('cases', activeStageFilter);
      });
    });

    document.getElementById('btnAddCaseTable').addEventListener('click', triggerAddCaseFlow);
    document.getElementById('btnExportCsv').addEventListener('click', exportFilteredCSV);

    // Doughnut toggle
    document.getElementById('btnDoughnutTahap').addEventListener('click', function () {
      doughnutMode = 'stage';
      this.className = 'px-2 py-1 rounded-md bg-white text-[#10203A] shadow-xs cursor-pointer';
      document.getElementById('btnDoughnutStatus').className = 'px-2 py-1 rounded-md text-slate-500 hover:text-[#10203A] cursor-pointer';
      renderDoughnutWidget(hitungMetrik(getDashboardScopedCases(), activeTrendYear));
    });
    document.getElementById('btnDoughnutStatus').addEventListener('click', function () {
      doughnutMode = 'status';
      this.className = 'px-2 py-1 rounded-md bg-white text-[#10203A] shadow-xs cursor-pointer';
      document.getElementById('btnDoughnutTahap').className = 'px-2 py-1 rounded-md text-slate-500 hover:text-[#10203A] cursor-pointer';
      renderDoughnutWidget(hitungMetrik(getDashboardScopedCases(), activeTrendYear));
    });

    // SYS-01 Pencocokan TK1 (khusus admin, read-only)
    document.getElementById('tk1Upload').addEventListener('change', handleTk1FileChange);
    document.getElementById('tk1FilterKategori').addEventListener('change', renderTabelTk1);
    document.getElementById('tk1CariNomor').addEventListener('input', debounce(renderTabelTk1, 200));
    document.getElementById('btnTk1ExportCsv').addEventListener('click', exportCsvPencocokanTk1);
    document.getElementById('cfNoPerkara').addEventListener('input', debounce(perbaruiPetunjukNomor, 250));

    // SYS-05/07 panel QC: filter + ekspor CSV QC khusus admin
    ['qcFilterKategori', 'qcFilterTahapan', 'qcFilterTahunBuku'].forEach(function (id) {
      var elQc = document.getElementById(id);
      if (elQc) elQc.addEventListener('change', renderQcWorkspace);
    });
    var qcCari = document.getElementById('qcCariTemuan');
    if (qcCari) qcCari.addEventListener('input', debounce(renderQcWorkspace, 200));
    var btnExportQc = document.getElementById('btnExportCsvQc');
    if (btnExportQc) btnExportQc.addEventListener('click', exportCsvQc);

    // Audit view buttons
    document.getElementById('btnAuditViewRefresh').addEventListener('click', function () { renderAuditWorkspace(false); });
    document.getElementById('btnAuditViewLogin').addEventListener('click', openLoginModal);
    var btnAuditFilter = document.getElementById('btnAuditFilterTerapkan');
    if (btnAuditFilter) btnAuditFilter.addEventListener('click', function () { renderAuditWorkspace(false); });
    var btnAuditReset = document.getElementById('btnAuditFilterReset');
    if (btnAuditReset) btnAuditReset.addEventListener('click', function () {
      ['auditFilterNo', 'auditFilterTahapan', 'auditFilterAksi', 'auditFilterAktor',
       'auditFilterDari', 'auditFilterSampai'].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) el.value = '';
      });
      renderAuditWorkspace(false);
    });
    var btnAuditBerikutnya = document.getElementById('btnAuditBerikutnya');
    if (btnAuditBerikutnya) btnAuditBerikutnya.addEventListener('click', function () { renderAuditWorkspace(true); });
    var btnBatchMuat = document.getElementById('btnBatchImporMuat');
    if (btnBatchMuat) btnBatchMuat.addEventListener('click', muatBatchImpor);

    // Upload Excel & Import Modal
    document.getElementById('excelUpload').addEventListener('change', handleExcelFileChange);
    document.getElementById('btnCloseImportModal').addEventListener('click', closeImportModal);
    document.getElementById('btnCancelImport').addEventListener('click', closeImportModal);
    document.getElementById('btnApplyPreview').addEventListener('click', applyImportPreviewLocal);
    document.getElementById('btnSyncToSheets').addEventListener('click', syncImportToGoogleSheets);
    var btnSnapshotImpor = document.getElementById('btnUnduhSnapshotImpor');
    if (btnSnapshotImpor) btnSnapshotImpor.addEventListener('click', unduhSnapshotImpor);
    document.querySelectorAll('input[name="importMode"]').forEach(function (radio) {
      radio.addEventListener('change', renderDiffImpor);
    });

    // Modal Detail
    document.getElementById('btnCloseModal').addEventListener('click', closeCaseModal);
    document.getElementById('btnCloseModalFooter').addEventListener('click', closeCaseModal);
    document.getElementById('btnModalEdit').addEventListener('click', function () {
      if (currentModalCase) {
        var c = currentModalCase;
        closeCaseModal();
        openCaseForm(c);
      }
    });
    document.getElementById('btnModalDelete').addEventListener('click', function () {
      if (currentModalCase) openDeleteModal(currentModalCase);
    });

    // Modal Form Tambah/Edit
    document.getElementById('cfStage').addEventListener('change', function (e) {
      if (!editingCase) renderDynamicFormFields(e.target.value, {});
    });
    document.getElementById('caseForm').addEventListener('submit', handleCaseFormSubmit);
    document.getElementById('btnCloseCaseForm').addEventListener('click', closeCaseForm);
    document.getElementById('btnCancelCaseForm').addEventListener('click', closeCaseForm);

    // Modal Hapus
    document.getElementById('btnCancelDelete').addEventListener('click', closeDeleteModal);
    document.getElementById('btnConfirmDelete').addEventListener('click', confirmDelete);

    // Modal Login
    document.getElementById('btnCloseLogin').addEventListener('click', closeLoginModal);
    document.getElementById('loginForm').addEventListener('submit', handleLoginSubmit);
    document.getElementById('btnLoginOpenConn').addEventListener('click', function () {
      closeLoginModal();
      openAdminModal('koneksi');
    });
    document.getElementById('btnLoginGuestMode').addEventListener('click', closeLoginModal);
    function toggleLoginForgot() {
      var hint = document.getElementById('loginForgotHint');
      if (hint) hint.classList.toggle('hidden');
    }
    document.getElementById('btnLoginForgot').addEventListener('click', toggleLoginForgot);
    var btnLoginForgotText = document.getElementById('btnLoginForgotText');
    if (btnLoginForgotText) btnLoginForgotText.addEventListener('click', toggleLoginForgot);
    var btnLoginPing = document.getElementById('btnLoginPing');
    if (btnLoginPing) {
      btnLoginPing.addEventListener('click', function () {
        var box = document.getElementById('loginStatusInfo');
        if (!box) return;
        var u = window.API.getConfiguredUrl();
        if (!u) {
          box.className = 'p-3 rounded-xl text-[11.5px] font-medium bg-amber-50 text-amber-800 border border-amber-200';
          box.textContent = 'Backend Google Apps Script belum terhubung. Hubungi Administrator untuk memeriksa pengaturan koneksi.';
          box.classList.remove('hidden');
          return;
        }
        box.className = 'p-3 rounded-xl text-[11.5px] font-medium bg-slate-100 text-slate-600';
        box.textContent = 'Menguji koneksi server Google Sheets...';
        box.classList.remove('hidden');
        window.API.pingUrl(u)
          .then(function (data) {
            box.className = 'p-3 rounded-xl text-[11.5px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200';
            box.textContent = 'Server online! ' + (data.app || 'PTUN Palembang') + ' (v' + (data.versi || '-') + ').';
          })
          .catch(function (err) {
            box.className = 'p-3 rounded-xl text-[11.5px] font-medium bg-rose-50 text-rose-700 border border-rose-200';
            box.textContent = 'Server belum merespons: ' + (err.message || 'error');
          });
      });
    }
    document.getElementById('loginModal').addEventListener('click', function (e) {
      if (e.target.id === 'loginModal' || e.target.id === 'loginModalOverlay') {
        closeLoginModal();
        return;
      }
      var tg = e.target.closest('[data-toggle-pw]');
      if (!tg) return;
      var id = tg.getAttribute('data-toggle-pw');
      var inp = document.getElementById(id);
      if (!inp) return;
      setPwVisibility(id, inp.type === 'password');
      refreshIcons();
    });

    // Modal Panel Admin & Koneksi
    document.getElementById('btnCloseAdminModal').addEventListener('click', closeAdminModal);
    document.getElementById('btnCloseAdminFooter').addEventListener('click', closeAdminModal);
    document.querySelectorAll('.admin-tab').forEach(function (b) {
      b.addEventListener('click', function () { switchAdminTab(b.getAttribute('data-atab')); });
    });

    document.getElementById('btnTestConn').addEventListener('click', function () {
      if (!requireAdmin('menguji koneksi server')) return;
      var u = document.getElementById('cfgGasUrlInput').value.trim() || window.API.getConfiguredUrl();
      var box = document.getElementById('connTestResult');
      if (!window.API.isValidGasUrl(u)) {
        box.className = 'p-3 rounded-xl text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200';
        box.textContent = 'URL ditolak. Gunakan URL Web App Google Apps Script dengan host script.google.com dan berakhiran /exec.';
        box.classList.remove('hidden');
        return;
      }
      box.className = 'p-3 rounded-xl text-xs font-medium bg-slate-100 text-slate-600';
      box.textContent = 'Menguji koneksi ke ' + maskGasUrl(u) + '...';
      box.classList.remove('hidden');
      window.API.pingUrl(u)
        .then(function (data) {
          box.className = 'p-3 rounded-xl text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200';
          box.textContent = 'Berhasil terhubung! ' + (data.app || '') + ' (v' + (data.versi || '-') + ') • Server online.';
        })
        .catch(function (err) {
          box.className = 'p-3 rounded-xl text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200';
          box.textContent = 'Gagal: ' + err.message;
        });
    });

    document.getElementById('btnSaveConn').addEventListener('click', function () {
      if (!requireAdmin('menyimpan pengaturan koneksi')) return;
      var u = document.getElementById('cfgGasUrlInput').value.trim();
      if (!u) {
        showToast('URL saat ini tetap dipakai (' + maskGasUrl(window.API.getConfiguredUrl()) + '). Isi kolom hanya bila mengganti URL.', 'warning');
        return;
      }
      if (!window.API.isValidGasUrl(u) || !window.API.setOverrideUrl(u)) {
        showToast('URL ditolak. Gunakan URL Web App Google Apps Script dengan host script.google.com dan berakhiran /exec.', 'error');
        return;
      }
      window.API.clearSession();
      sesiStatus = 'publik';
      isPreviewOverride = false;
      updateAuthUI();
      closeAdminModal();
      loadData({ force: true, resetOverride: true }).then(function () {
        showToast('URL API disimpan & data dimuat dari Google Sheets.', 'success');
      });
    });

    document.getElementById('btnClearOverrideConn').addEventListener('click', function () {
      if (!requireAdmin('mereset pengaturan koneksi')) return;
      window.API.setOverrideUrl('');
      document.getElementById('cfgGasUrlInput').value = '';
      var maskedEl2 = document.getElementById('cfgGasUrlMasked');
      if (maskedEl2) maskedEl2.textContent = 'URL saat ini: ' + maskGasUrl(window.API.getConfiguredUrl()) + ' (termasker).';
      perbaruiPeringatanOverride();
      updateConnectionUI();
      showToast('Override URL browser direset ke konfigurasi config.js.', 'success');
    });

    document.getElementById('btnClearServerCache').addEventListener('click', function () {
      if (!requireAdmin('membersihkan cache server')) return;
      window.API.call('cache.clear', {})
        .then(function (r) {
          window.API.clearSwrCache();
          showToast(r.message || 'Cache server dibersihkan.', 'success');
          loadData({ force: true });
        })
        .catch(function (err) { showToast(err.message, 'error'); });
    });

    // ---------- Ganti Sandi: toggle mata, meter kekuatan, generator, salin ----------
    document.getElementById('atab-sandi').addEventListener('click', function (e) {
      var tg = e.target.closest('[data-toggle-pw]');
      if (!tg) return;
      var id = tg.getAttribute('data-toggle-pw');
      var inp = document.getElementById(id);
      setPwVisibility(id, inp.type === 'password');
      refreshIcons();
    });
    document.getElementById('cpNew').addEventListener('input', updatePasswordMeter);
    document.getElementById('cpConfirm').addEventListener('input', updatePasswordMeter);
    document.getElementById('btnGenStrongPass').addEventListener('click', function () {
      var pw = generateStrongPassword(14);
      document.getElementById('cpNew').value = pw;
      document.getElementById('cpConfirm').value = pw;
      setPwVisibility('cpNew', true);
      setPwVisibility('cpConfirm', true);
      document.getElementById('btnCopyNewPass').classList.remove('hidden');
      updatePasswordMeter();
      refreshIcons();
      showToast('Sandi kuat dibuat. Salin & simpan di tempat aman sebelum disimpan.', 'success');
    });
    document.getElementById('btnCopyNewPass').addEventListener('click', function () {
      var val = document.getElementById('cpNew').value;
      if (!val) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(val)
          .then(function () { showToast('Sandi baru disalin ke clipboard.', 'success'); })
          .catch(function () { showToast('Gagal menyalin. Salin manual dari kolom sandi.', 'warning'); });
      } else {
        var inp = document.getElementById('cpNew');
        inp.select();
        try { document.execCommand('copy'); showToast('Sandi baru disalin.', 'success'); } catch (er) { showToast('Salin manual dari kolom sandi.', 'warning'); }
      }
    });

    document.getElementById('changePasswordForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var msgBox = document.getElementById('cpMessage');
      var oldP = document.getElementById('cpOld').value;
      var newP = document.getElementById('cpNew').value;
      var ev = updatePasswordMeter();
      if (!ev.rules.len) { showFormMsg(msgBox, 'error', 'Kata sandi baru minimal 8 karakter.'); return; }
      if (!ev.rules.match) { showFormMsg(msgBox, 'error', 'Konfirmasi kata sandi baru tidak cocok.'); return; }
      if (oldP === newP) { showFormMsg(msgBox, 'error', 'Kata sandi baru harus berbeda dari sandi lama.'); return; }
      if (!window.API.isLiveMode()) { showFormMsg(msgBox, 'error', 'Hubungkan Google Sheets (URL GAS) terlebih dahulu.'); return; }
      var btn = document.getElementById('btnSubmitChangePass');
      btn.disabled = true;
      btn.classList.add('opacity-60');
      window.API.call('auth.changePassword', { oldPassword: oldP, newPassword: newP })
        .then(function (r) {
          if (r && r.token) window.API.saveSession(r.token, window.API.getUser());
          // api.js sudah membersihkan tanda wajibGantiSandi di sesi
          // tersimpan. Verifikasi sesi untuk memastikan pengguna bisa
          // langsung bekerja lagi, atau perlu masuk ulang bila backend
          // mencabut sesi lama tanpa memberi token baru.
          return window.API.validateSession().then(function (hasil) {
            btn.disabled = false;
            btn.classList.remove('opacity-60');
            resetPasswordForm();
            if (hasil.status === 'kedaluwarsa') {
              sesiStatus = 'publik';
              updateAuthUI();
              closeAdminModal();
              openLoginModal();
              var errLogin = document.getElementById('loginError');
              if (errLogin) {
                errLogin.textContent = 'Kata sandi berhasil diganti. Sesi lama sudah tidak berlaku, silakan masuk kembali dengan kata sandi baru Anda.';
                errLogin.classList.remove('hidden');
              }
              showToast('Kata sandi berhasil diganti. Silakan masuk kembali dengan kata sandi baru Anda.', 'success');
              return;
            }
            sesiStatus = hasil.status === 'terverifikasi' ? 'terverifikasi' : sesiStatus;
            updateAuthUI();
            if (wajibGantiSandi()) {
              showFormMsg(msgBox, 'warning', 'Kata sandi sudah diganti, tetapi server masih menandai akun ini wajib ganti sandi. Coba keluar lalu masuk kembali, atau hubungi Administrator bila tetap muncul.');
              showToast('Kata sandi diganti, tetapi tanda wajib ganti masih aktif di server.', 'warning');
              return;
            }
            var pesanSukses = (r && r.message) || 'Kata sandi berhasil diperbarui.';
            if (hasil.status === 'belum-terverifikasi') {
              pesanSukses += ' Sesi belum bisa diverifikasi karena jaringan bermasalah, coba segarkan halaman bila menu Admin tidak bekerja.';
            }
            showFormMsg(msgBox, 'success', pesanSukses);
            showToast('Kata sandi Admin berhasil diperbarui. Anda kini bisa mengubah data.', 'success');
          });
        })
        .catch(function (err) {
          btn.disabled = false;
          btn.classList.remove('opacity-60');
          showFormMsg(msgBox, 'error', err.message || 'Gagal memperbarui kata sandi.');
        });
    });

    // ---------- Header & Footer: live preview + simpan + reset ----------
    var hdForm = document.getElementById('headerSettingsForm');
    hdForm.addEventListener('input', debounce(updateHeaderPreview, 200));
    hdForm.addEventListener('change', updateHeaderPreview);
    hdForm.addEventListener('submit', function (e) {
      e.preventDefault();
      saveBranding(readHeaderForm(), document.getElementById('hdMessage'), document.getElementById('btnSaveHeader'));
    });
    document.getElementById('btnResetHeader').addEventListener('click', function () {
      var d = DEFAULT_BRANDING;
      saveBranding({
        brandTitle: d.brandTitle, brandSub: d.brandSub, logoUrl: d.logoUrl,
        headerTitle: d.headerTitle, headerSubtitle: d.headerSubtitle,
        showAdminGreeting: d.showAdminGreeting, showGlobalSearch: d.showGlobalSearch,
      }, document.getElementById('hdMessage'), document.getElementById('btnSaveHeader')).then(populateHeaderFormKeepMsg);
    });

    var ftForm = document.getElementById('footerSettingsForm');
    ftForm.addEventListener('input', debounce(updateFooterPreview, 200));
    ftForm.addEventListener('change', updateFooterPreview);
    ftForm.addEventListener('submit', function (e) {
      e.preventDefault();
      saveBranding(readFooterForm(), document.getElementById('ftMessage'), document.getElementById('btnSaveFooter'));
    });
    document.getElementById('btnResetFooter').addEventListener('click', function () {
      var d = DEFAULT_BRANDING;
      saveBranding({
        footerLeft: d.footerLeft, footerRight: d.footerRight,
        footerLinkLabel: d.footerLinkLabel, footerLinkUrl: d.footerLinkUrl, showFooter: d.showFooter,
      }, document.getElementById('ftMessage'), document.getElementById('btnSaveFooter')).then(populateFooterFormKeepMsg);
    });

    function populateHeaderFormKeepMsg() {
      var m = document.getElementById('hdMessage');
      var keep = m.className; var txt = m.textContent;
      populateHeaderForm();
      m.className = keep; m.textContent = txt;
    }
    function populateFooterFormKeepMsg() {
      var m = document.getElementById('ftMessage');
      var keep = m.className; var txt = m.textContent;
      populateFooterForm();
      m.className = keep; m.textContent = txt;
    }

    document.getElementById('addUserForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var uname = document.getElementById('auUsername').value.trim();
      var nama = document.getElementById('auNama').value.trim();
      var pass = document.getElementById('auPassword').value;
      window.API.call('admin.users.create', { username: uname, nama: nama, password: pass })
        .then(function (r) {
          showToast(r.message, 'success');
          document.getElementById('addUserForm').reset();
          loadAdminUsers();
        })
        .catch(function (err) { showToast(err.message, 'error'); });
    });

    document.getElementById('btnRefreshAudit').addEventListener('click', loadAuditLogsModal);

    // Import target year live hint
    var impYrInput = document.getElementById('importTargetYear');
    if (impYrInput) {
      impYrInput.addEventListener('input', updateImportTargetYearHint);
      impYrInput.addEventListener('change', updateImportTargetYearHint);
    }

    // Migrasi 1 klik dari Spreadsheet induk ke file terpisah per tahun
    var btnMigrate = document.getElementById('btnMigrateYearFiles');
    if (btnMigrate) {
      btnMigrate.addEventListener('click', function () {
        var msgEl = document.getElementById('adminMigrateMsg');
        btnMigrate.disabled = true;
        btnMigrate.classList.add('opacity-60');
        showFormMsg(msgEl, 'warning', 'Memecah data ke file Google Sheets per tahun di Drive… Mohon tunggu.');
        window.API.migrateYearFiles(false)
          .then(function (res) {
            btnMigrate.disabled = false;
            btnMigrate.classList.remove('opacity-60');
            var sesudah = res && Array.isArray(res.sesudah) ? res.sesudah[0] : null;
            if (sesudah && sesudah.ok && sesudah.data && Array.isArray(sesudah.data.cases)) {
              allCases = normalisasiKasusMasuk(sesudah.data.cases);
              syncServerArchiveMeta(sesudah.data);
              lastSyncText = sesudah.data.lastSync || '';
              populateYearSelectors();
              refreshAllViews();
              updateConnectionUI();
            } else {
              loadData({ force: true });
            }
            var m = (res && res.data && res.data.message) || 'Migrasi ke file per tahun selesai!';
            showFormMsg(msgEl, 'success', m);
            showToast(m, 'success');
            loadAdminServerInfo();
          })
          .catch(function (err) {
            btnMigrate.disabled = false;
            btnMigrate.classList.remove('opacity-60');
            showFormMsg(msgEl, 'error', err.message || 'Gagal menjalankan migrasi file per tahun.');
          });
      });
    }

    // Form tambah / hubungkan file Google Sheets per tahun
    var yfForm = document.getElementById('yearFileCreateForm');
    if (yfForm) {
      yfForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var msgEl = document.getElementById('yfFormMsg');
        var yrVal = Number(document.getElementById('yfTahunInput').value);
        var sidVal = document.getElementById('yfSheetIdInput').value.trim();
        if (!yrVal || yrVal < 2000 || yrVal > 2100) {
          showFormMsg(msgEl, 'error', 'Masukkan 4 digit tahun yang valid (mis. 2027).');
          return;
        }
        var btn = document.getElementById('btnCreateYearFile');
        btn.disabled = true;
        btn.classList.add('opacity-60');
        window.API.createYearFile(yrVal, sidVal)
          .then(function (res) {
            btn.disabled = false;
            btn.classList.remove('opacity-60');
            yfForm.reset();
            var sesudah = res && Array.isArray(res.sesudah) ? res.sesudah[0] : null;
            if (sesudah && sesudah.ok && sesudah.data && Array.isArray(sesudah.data.cases)) {
              allCases = normalisasiKasusMasuk(sesudah.data.cases);
              syncServerArchiveMeta(sesudah.data);
              lastSyncText = sesudah.data.lastSync || '';
              populateYearSelectors();
              refreshAllViews();
              updateConnectionUI();
            }
            var m = (res && res.data && res.data.message) || ('File tahun ' + yrVal + ' siap.');
            showFormMsg(msgEl, 'success', m);
            showToast(m, 'success');
            loadAdminServerInfo();
          })
          .catch(function (err) {
            btn.disabled = false;
            btn.classList.remove('opacity-60');
            showFormMsg(msgEl, 'error', err.message || 'Gagal membuat/menghubungkan file tahun.');
          });
      });
    }

    // Tutup modal klik backdrop, tombol Escape, dan jaga fokus di modal teratas
    ['caseModal', 'caseFormModal', 'deleteModal', 'importModal', 'adminModal'].forEach(function (mid) {
      document.getElementById(mid).addEventListener('click', function (e) {
        if (e.target.id === mid) tutupModal(mid);
      });
    });
    document.addEventListener('keydown', function (e) {
      var teratas = modalTeratas();
      if (e.key === 'Escape') {
        if (teratas) {
          if (teratas.id === 'loginModal') closeLoginModal();
          else tutupModal(teratas.id);
        } else {
          closeMobileSidebar();
        }
        return;
      }
      if (e.key === 'Tab' && teratas) {
        var fokusabel = Array.prototype.slice.call(teratas.querySelectorAll(
          'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )).filter(function (el) { return el.offsetParent !== null; });
        if (!fokusabel.length) return;
        var pertama = fokusabel[0];
        var terakhir = fokusabel[fokusabel.length - 1];
        if (e.shiftKey && document.activeElement === pertama) { e.preventDefault(); terakhir.focus(); }
        else if (!e.shiftKey && document.activeElement === terakhir) { e.preventDefault(); pertama.focus(); }
      }
    });
  });
})();
