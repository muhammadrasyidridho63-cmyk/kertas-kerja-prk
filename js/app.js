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
          { key: 'aktaPemohon', label: 'Akta Banding / Pemohon Banding (boleh multi-baris)', type: 'textarea', full: true, placeholder: '15 Januari 2026\nLiyanto' },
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
          { key: 'noPerkaraUpaya', label: 'Nomor Perkara Banding', type: 'text', placeholder: 'Contoh: 8/B/2026/PT.TUN.PLG' },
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
          { key: 'noPerkaraUpaya', label: 'Nomor Perkara Kasasi', type: 'text', placeholder: 'Contoh: 314 K/TUN/2026' },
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
          { key: 'noPerkaraUpaya', label: 'Nomor Putusan PK', type: 'text', placeholder: 'Contoh: 114 PK/TUN/2026' },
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
          { key: 'statusAsli', label: 'Keterangan / Status Akhir', type: 'text', placeholder: 'Selesai / Dalam Proses' },
        ],
      },
    ],
  };

  // =========================================================================
  // STATE APLIKASI
  // =========================================================================
  var allCases = [];
  var isPreviewOverride = false;
  var lastSourceLabel = 'Preview Lokal';
  var lastSyncText = '';
  var activeView = 'dashboard'; // 'dashboard' | 'cases' | 'qc' | 'audit'
  var activeYearFilter = 'ALL';
  var activeTrendYear = (window.APP_CONFIG && window.APP_CONFIG.DEFAULT_YEAR) || 2026;
  var activeStageFilter = 'ALL';
  var activeStatusFilter = 'ALL';
  var searchQuery = '';
  var doughnutMode = 'stage'; // 'stage' (default 4 warna seperti referensi) | 'status'

  var currentModalCase = null;
  var editingCase = null;
  var deletingCase = null;
  var pendingImportResult = null;
  var pendingImportFileName = '';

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

  function isAdmin() {
    return !!(window.API.getToken() && window.API.getUser());
  }

  function getCasesForYearFilter() {
    var base = allCases;
    if (activeYearFilter !== 'ALL') {
      var targetY = String(activeYearFilter);
      base = base.filter(function (c) {
        return (c.daftar && c.daftar.slice(0, 4) === targetY) || (c.putus && c.putus.slice(0, 4) === targetY);
      });
    }
    return base;
  }

  function getDashboardScopedCases() {
    var base = getCasesForYearFilter();
    if (activeStatusFilter !== 'ALL') {
      base = base.filter(function (c) { return c.status === activeStatusFilter; });
    }
    return base;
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
    activeView = viewName;
    if (viewName === 'cases' && stageOpt !== undefined) {
      activeStageFilter = stageOpt;
    }

    ['dashboard', 'cases', 'qc', 'audit'].forEach(function (v) {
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
    } else if (viewName === 'dashboard') {
      refreshDashboard();
    } else if (viewName === 'qc') {
      renderQcWorkspace();
    } else if (viewName === 'audit') {
      renderAuditWorkspace();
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
      txt.textContent = 'Live Google Sheets';
      btn.className = 'no-print inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors cursor-pointer';
      latTxt.textContent = 'Tersambung Live ke Google Sheets • ' + msInfo;
      footerInfo.textContent = 'Live Google Sheets' + (lastSyncText ? ' • Sinkron: ' + lastSyncText : '');

      promoDot.className = 'w-2 h-2 rounded-full bg-emerald-300';
      promoTitle.textContent = 'Google Sheets Live';
      promoDesc.textContent = 'Database aktif (' + allCases.length + ' perkara • ' + msInfo + '). Kelola koneksi & cache server.';
      promoBtnText.textContent = 'Pengaturan Server';
    } else if (isPreviewOverride) {
      dot.className = 'w-2 h-2 rounded-full bg-sky-500';
      txt.textContent = 'Preview File Excel';
      btn.className = 'no-print inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 text-sky-700 border border-sky-200 hover:bg-sky-100 transition-colors cursor-pointer';
      latTxt.textContent = 'Pratinjau lokal dari ' + lastSourceLabel + ' (belum disimpan ke Google Sheets)';
      footerInfo.textContent = 'Preview File Lokal: ' + lastSourceLabel;

      promoDot.className = 'w-2 h-2 rounded-full bg-sky-200';
      promoTitle.textContent = 'Preview File Excel';
      promoDesc.textContent = 'Menampilkan ' + allCases.length + ' perkara dari ' + lastSourceLabel + '.';
      promoBtnText.textContent = 'Atur Koneksi API';
    } else {
      dot.className = 'w-2 h-2 rounded-full bg-amber-500';
      txt.textContent = 'Mode Preview Lokal';
      btn.className = 'no-print inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 transition-colors cursor-pointer';
      latTxt.textContent = 'Mode Preview Lokal (64 data 2026) — hubungkan URL GAS untuk database Google Sheets';
      footerInfo.textContent = 'Mode Preview Lokal • Google Sheets REST API v2.0';

      promoDot.className = 'w-2 h-2 rounded-full bg-amber-300';
      promoTitle.textContent = 'Hubungkan Google Sheets';
      promoDesc.textContent = 'Sambungkan URL Web App GAS untuk simpan permanen, CRUD Admin, & sinkronisasi Excel.';
      promoBtnText.textContent = 'Atur Koneksi API';
    }

    resetBtn.classList.toggle('hidden', !isPreviewOverride);
  }

  function updateAuthUI() {
    var logged = isAdmin();
    var user = window.API.getUser();

    var avatarEl = document.getElementById('profileAvatar');
    var nameEl = document.getElementById('profileName');
    var roleEl = document.getElementById('profileRole');
    var ddTitle = document.getElementById('ddTitle');
    var ddSub = document.getElementById('ddSub');
    var greeting = document.getElementById('greetingHeading');

    if (logged && user) {
      var displayName = user.nama || user.username || 'Administrator';
      avatarEl.textContent = initialsOf(displayName);
      avatarEl.className = 'w-8 h-8 rounded-full bg-[#0FA4A4] text-white text-xs font-bold flex items-center justify-center shrink-0';
      nameEl.textContent = displayName;
      roleEl.textContent = 'Admin PTUN.PLG';
      ddTitle.textContent = displayName;
      ddSub.textContent = 'Sesi Admin Aktif (' + (user.username || 'admin') + ')';
      greeting.textContent = 'Selamat datang, ' + displayName;
      document.getElementById('adminModalSubtitle').textContent = 'Masuk sebagai ' + displayName + ' (' + user.username + ')';
    } else {
      avatarEl.textContent = 'PB';
      avatarEl.className = 'w-8 h-8 rounded-full bg-[#0B1F3A] text-white text-xs font-bold flex items-center justify-center shrink-0';
      nameEl.textContent = 'Mode Publik';
      roleEl.textContent = 'Login Admin';
      ddTitle.textContent = 'Akses Publik / Pimpinan';
      ddSub.textContent = 'Masuk sebagai Admin untuk CRUD';
      greeting.textContent = 'Dashboard Kertas Kerja Perkara';
      document.getElementById('adminModalSubtitle').textContent = 'Hubungkan Google Apps Script REST API';
    }

    document.getElementById('ddLogin').classList.toggle('hidden', logged);
    document.getElementById('ddLogout').classList.toggle('hidden', !logged);
    document.getElementById('btnAddCaseTable').classList.toggle('hidden', !logged);
    document.getElementById('thAdminActions').classList.toggle('hidden', !logged);

    document.querySelectorAll('.admin-only-tab').forEach(function (el) {
      el.classList.toggle('hidden', !logged);
    });

    if (activeView === 'cases') renderTable();
    if (activeView === 'audit') renderAuditWorkspace();
  }

  // =========================================================================
  // MUAT DATA & FILTER TAHUN
  // =========================================================================
  function loadData(opts) {
    var o = opts || {};
    return window.API.fetchPerkaraList(o)
      .then(function (data) {
        if (!data || !Array.isArray(data.cases)) return;
        allCases = data.cases;
        if (o.resetOverride) isPreviewOverride = false;
        lastSyncText = data.lastSync || '';
        populateYearSelectors();
        refreshAllViews();
        updateConnectionUI();
      })
      .catch(function (err) {
        showToast(err.message || 'Gagal memuat data dari Google Sheets.', 'error');
        if (allCases.length === 0) {
          allCases = (window.SEED_FALLBACK_CASES || []).slice();
          populateYearSelectors();
          refreshAllViews();
        }
        updateConnectionUI();
      });
  }

  function populateYearSelectors() {
    var yearSet = {};
    allCases.forEach(function (c) {
      if (window.Analytics.isValidDateStr(c.daftar)) yearSet[c.daftar.slice(0, 4)] = true;
      if (window.Analytics.isValidDateStr(c.putus)) yearSet[c.putus.slice(0, 4)] = true;
    });
    var years = Object.keys(yearSet).map(Number).sort(function (a, b) { return b - a; });
    if (years.length === 0) years = [2026];

    var yf = document.getElementById('yearFilter');
    var prevYf = activeYearFilter;
    yf.innerHTML = '<option value="ALL">Semua Data (' + allCases.length + ')</option>' +
      years.map(function (y) { return '<option value="' + y + '">Tahun ' + y + '</option>'; }).join('');
    yf.value = (prevYf !== 'ALL' && years.indexOf(Number(prevYf)) !== -1) ? String(prevYf) : 'ALL';
    activeYearFilter = yf.value;

    var tf = document.getElementById('trendYearSelect');
    if (years.indexOf(Number(activeTrendYear)) === -1) activeTrendYear = years[0];
    tf.innerHTML = years.map(function (y) { return '<option value="' + y + '">' + y + '</option>'; }).join('');
    tf.value = String(activeTrendYear);
  }

  function refreshAllViews() {
    var fullYearMetrics = window.Analytics.computeMetrics(getCasesForYearFilter(), activeYearFilter === 'ALL' ? activeTrendYear : Number(activeYearFilter));

    // Sidebar counts & notification bell (selalu tampilkan angka penuh periode aktif)
    document.getElementById('navBadgeBanding').textContent = fullYearMetrics.byStage.Banding.total;
    document.getElementById('navBadgeKasasi').textContent = fullYearMetrics.byStage.Kasasi.total;
    document.getElementById('navBadgePK').textContent = fullYearMetrics.byStage.PK.total;
    document.getElementById('navBadgeEksekusi').textContent = fullYearMetrics.byStage.Eksekusi.total;
    document.getElementById('navBadgeAll').textContent = fullYearMetrics.total;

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
    else if (activeView === 'qc') renderQcWorkspace();
  }

  // =========================================================================
  // RENDER VIEW 1: DASHBOARD UTAMA (GAYA REFERENSI)
  // =========================================================================
  function refreshDashboard() {
    var scoped = getDashboardScopedCases();
    var trendY = activeYearFilter === 'ALL' ? activeTrendYear : Number(activeYearFilter);
    var m = window.Analytics.computeMetrics(scoped, trendY);

    // 1. 4 Kartu KPI + Ring Gauge
    document.getElementById('kpiTotal').textContent = m.total;
    document.getElementById('kpiTotalSub').textContent =
      m.byStage.Banding.total + ' Bnd • ' + m.byStage.Kasasi.total + ' Kas • ' + m.byStage.PK.total + ' PK • ' + m.byStage.Eksekusi.total + ' Eks';

    document.getElementById('kpiProses').textContent = m.proses;
    document.getElementById('kpiProsesSub').textContent = formatNumberID(m.pctProses, 1) + '% aktif berjalan';

    document.getElementById('kpiSelesai').textContent = m.selesai;
    document.getElementById('kpiSelesaiSub').textContent = 'Rata-rata putus ' + formatNumberID(m.overallAvgPutus, 1) + ' hr';

    document.getElementById('kpiRatePct').textContent = formatNumberID(m.pctSelesai, 1) + '%';
    document.getElementById('kpiRateSub').textContent = m.selesai + ' / ' + m.total + ' Perkara';

    var ringCirc = 2 * Math.PI * 24; // 150.796
    var ringOffset = ringCirc * (1 - Math.min(100, Math.max(0, m.pctSelesai)) / 100);
    document.getElementById('kpiRingArc').setAttribute('stroke-dashoffset', ringOffset.toFixed(1));

    // 2. 5-Chevron Pipeline Tahapan Perkara
    renderPipelineBoard(m);

    // 3. Progres Penyelesaian (Semicircle Gauge + Mini Monthly Bar)
    document.getElementById('progTotal').textContent = m.total + ' Perkara';
    document.getElementById('progSelesai').textContent = m.selesai + ' Perkara';
    document.getElementById('progProses').textContent = m.proses + ' Perkara';
    document.getElementById('semiGaugeText').textContent = Math.round(m.pctSelesai) + '%';

    var semiLen = Math.PI * 80; // 251.327
    var semiOffset = semiLen * (1 - Math.min(100, Math.max(0, m.pctSelesai)) / 100);
    document.getElementById('semiGaugeArc').setAttribute('stroke-dashoffset', semiOffset.toFixed(1));

    document.getElementById('miniMonthlyLabel').textContent = 'Masuk per Bulan (' + trendY + ')';
    document.getElementById('miniMonthlyPeak').textContent = m.peakMonth.count > 0 ? ('Puncak: ' + m.peakMonth.label + ' (' + m.peakMonth.count + ')') : '-';
    renderMiniMonthlyChart(m);

    // 4. Komposisi Perkara (Doughnut + Legend + Rasio Banding->Kasasi)
    renderDoughnutWidget(m);
    var bTot = m.byStage.Banding.total;
    var b2kPct = bTot ? (m.bandingToKasasiCount / bTot) * 100 : 0;
    document.getElementById('ratioB2kVal').textContent = formatNumberID(b2kPct, 1) + '%';
    document.getElementById('ratioB2kSub').textContent = m.bandingToKasasiCount + ' dari ' + bTot + ' Banding';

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
        : '<p class="text-[11px] text-slate-400 px-2 py-4 text-center">Tidak ada perkara</p>';

      var moreBtn = rem > 0
        ? '<button type="button" data-jump-view="' + col.jumpView + '" data-jump-stage="' + col.jumpStage + '" class="no-print text-[10.5px] font-semibold text-slate-500 hover:text-[#0FA4A4] px-1.5 pt-1 text-left cursor-pointer">+' + rem + ' lainnya</button>'
        : '';

      return '<div class="flex flex-col min-w-0">' +
        '<button type="button" data-jump-view="' + col.jumpView + '" data-jump-stage="' + col.jumpStage + '" class="pipeline-chevron ' + col.cls + ' text-left cursor-pointer" style="background-color:' + col.bg + '">' +
          '<p class="text-[11.5px] font-bold leading-tight truncate">' + escapeHtml(col.title) + '</p>' +
          '<p class="text-[10px] text-white/85 mt-0.5 tabular-nums">' + col.count + ' Perkara</p>' +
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
          label: 'Perkara Masuk',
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
              label: function (ctx) { return ' ' + ctx.parsed.y + ' Perkara'; },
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
    document.getElementById('doughnutCenterLbl').textContent = 'Total Perkara';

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
    var items = m.actionItems;
    badge.textContent = items.length;

    if (items.length === 0) {
      badge.className = 'px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200';
      list.innerHTML = '<div class="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-800 text-center font-medium">Semua berkas &amp; pemeriksaan QC bersih (0 tindak lanjut).</div>';
      return;
    }

    badge.className = 'px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-rose-50 text-[#F05A4A] border border-rose-200';
    list.innerHTML = items.slice(0, 4).map(function (it) {
      var isQc = it.kind === 'QC';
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
              label: function (c) { return ' Kumulatif: ' + c.parsed.y + ' Perkara'; },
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
  function getFilteredCases() {
    var base = getCasesForYearFilter();
    var q = searchQuery.trim().toLowerCase();
    return base.filter(function (c) {
      if (activeStageFilter !== 'ALL' && c.stage !== activeStageFilter) return false;
      if (activeStatusFilter !== 'ALL' && c.status !== activeStatusFilter) return false;
      if (q) {
        var hay = (c.noPerkara + ' ' + c.pemohon + ' ' + c.noUpaya + ' ' + c.tahap + ' ' + c.stage).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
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
    document.getElementById('tableSummaryText').textContent = 'Menampilkan ' + filtered.length + ' dari ' + yearCases.length + ' perkara';

    if (filtered.length === 0) {
      tbody.innerHTML = '';
      emptyState.classList.remove('hidden');
      return;
    }
    emptyState.classList.add('hidden');

    tbody.innerHTML = filtered.map(function (c, idx) {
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
              '<button type="button" data-edit-id="' + escapeHtml(c.id) + '" class="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#2E7CF6] cursor-pointer" title="Edit perkara"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>' +
              '<button type="button" data-del-id="' + escapeHtml(c.id) + '" class="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-[#F05A4A] cursor-pointer" title="Hapus perkara"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>' +
            '</div>' +
          '</td>'
        : '';

      return '<tr data-open-id="' + escapeHtml(c.id) + '" class="hover:bg-[#F4F7FA]/80 transition-colors cursor-pointer group align-top">' +
        '<td class="py-2.5 px-3 text-center text-slate-400 font-medium whitespace-nowrap tabular-nums">' + (idx + 1) + '</td>' +
        '<td class="py-2.5 px-2.5 whitespace-nowrap"><span class="inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-bold ' + meta.bgLight + ' ' + meta.textDark + '">' + escapeHtml(c.stage) + '</span></td>' +
        '<td class="py-2.5 px-2.5 font-bold text-[#10203A] break-words max-w-[165px] group-hover:text-[#0FA4A4] transition-colors">' + escapeHtml(c.noPerkara) + '</td>' +
        '<td class="py-2.5 px-2.5 whitespace-normal break-words max-w-[195px] leading-snug" title="' + escapeHtml(c.pemohon) + '">' + escapeHtml(c.pemohon) + '</td>' +
        '<td class="py-2.5 px-2.5 whitespace-nowrap text-slate-600 tabular-nums">' + escapeHtml(window.Analytics.formatDateID(c.daftar)) + '</td>' +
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
  // RENDER VIEW 3: AUDIT & QC WORKSPACE
  // =========================================================================
  function renderQcWorkspace() {
    var m = window.Analytics.computeMetrics(getCasesForYearFilter(), activeTrendYear);
    var sumBadge = document.getElementById('qcViewSummary');
    sumBadge.textContent = m.qcFindings.length + ' Temuan QC • ' + m.waitingReturn.length + ' Tunggu Berkas';

    var fList = document.getElementById('qcViewFindingsList');
    if (m.qcFindings.length === 0) {
      fList.innerHTML = '<li class="p-3 rounded-xl bg-emerald-50 text-emerald-700 font-medium">Tidak ada anomali QC terdeteksi. Data bersih!</li>';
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
      '<p class="font-bold text-[#0B6F78]">Banding → Kasasi: ' + m.bandingToKasasiCount + ' dari ' + bTot + ' (' + b2kPct + '%)</p>' +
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
  function renderAuditWorkspace() {
    var loggedLive = isAdmin() && window.API.isLiveMode();
    document.getElementById('auditViewAuthPrompt').classList.toggle('hidden', loggedLive);
    document.getElementById('auditViewTableWrap').classList.toggle('hidden', !loggedLive);
    if (!loggedLive) return;

    var tbody = document.getElementById('auditViewTbody');
    tbody.innerHTML = '<tr><td colspan="5" class="py-8 text-center text-slate-400">Memuat riwayat AUDIT_LOG...</td></tr>';
    window.API.call('admin.audit.list', { limit: 100 }, { silent: true })
      .then(function (res) {
        var logs = res.logs || [];
        if (logs.length === 0) {
          tbody.innerHTML = '<tr><td colspan="5" class="py-8 text-center text-slate-400">Belum ada aktivitas tercatat.</td></tr>';
          return;
        }
        tbody.innerHTML = logs.map(function (l) {
          return '<tr class="hover:bg-[#F4F7FA]/60">' +
            '<td class="py-2.5 px-4 whitespace-nowrap text-slate-500 tabular-nums">' + escapeHtml(l.waktu) + '</td>' +
            '<td class="py-2.5 px-3 font-bold text-[#10203A]">' + escapeHtml(l.username) + '</td>' +
            '<td class="py-2.5 px-3"><span class="px-2 py-0.5 rounded-md bg-[#EDFBFB] text-[#0B6F78] font-bold text-[10.5px]">' + escapeHtml(l.aksi) + '</span></td>' +
            '<td class="py-2.5 px-3 font-medium text-slate-700">' + escapeHtml(l.tahapan + (l.noPerkara && l.noPerkara !== '-' ? ' • ' + l.noPerkara : '')) + '</td>' +
            '<td class="py-2.5 px-4 text-slate-600">' + escapeHtml(l.ringkasan) + '</td>' +
          '</tr>';
        }).join('');
      })
      .catch(function (err) {
        tbody.innerHTML = '<tr><td colspan="5" class="py-6 text-center text-rose-600">' + escapeHtml(err.message) + '</td></tr>';
      });
  }

  // =========================================================================
  // MODAL 1: DETAIL TIMELINE LENGKAP
  // =========================================================================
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
    document.getElementById('modalCaseNumber').textContent = c.noPerkara;
    document.getElementById('modalPemohon').textContent = 'Pemohon / Jenis: ' + c.pemohon;

    var qcAll = window.Analytics.detectQcFindings(allCases);
    var myQc = qcAll.filter(function (f) { return f.caseId === c.id || (f.stage === c.stage && f.noPerkara === c.noPerkara && f.type === 'DUP_NO'); });
    var qcBox = document.getElementById('modalQcAlert');
    if (myQc.length > 0) {
      qcBox.classList.remove('hidden');
      qcBox.innerHTML = '<p class="font-bold flex items-center gap-1.5"><i data-lucide="alert-triangle" class="w-3.5 h-3.5"></i>Catatan Audit Data (QC)</p>' +
        myQc.map(function (q) { return '<p>&bull; ' + escapeHtml(q.message) + '</p>'; }).join('');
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

    var modal = document.getElementById('caseModal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    refreshIcons();
  }

  function closeCaseModal() {
    var modal = document.getElementById('caseModal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    currentModalCase = null;
  }

  // =========================================================================
  // MODAL 2: FORM TAMBAH / EDIT PERKARA (ADMIN)
  // =========================================================================
  function triggerAddCaseFlow() {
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

  function openCaseForm(caseToEdit) {
    editingCase = caseToEdit || null;
    document.getElementById('caseFormError').classList.add('hidden');
    var stageSel = document.getElementById('cfStage');

    if (editingCase) {
      document.getElementById('caseFormTitle').textContent = 'Edit Perkara — ' + editingCase.noPerkara;
      stageSel.value = editingCase.stage;
      stageSel.disabled = true;
      document.getElementById('cfNo').value = editingCase.no !== undefined ? String(editingCase.no) : '';
      document.getElementById('cfNoPerkara').value = editingCase.noPerkara || '';
      renderDynamicFormFields(editingCase.stage, editingCase.detail);
    } else {
      var defStage = activeStageFilter !== 'ALL' ? activeStageFilter : 'Banding';
      document.getElementById('caseFormTitle').textContent = 'Tambah Perkara Baru';
      stageSel.value = defStage;
      stageSel.disabled = false;
      document.getElementById('cfNo').value = '';
      document.getElementById('cfNoPerkara').value = '';
      renderDynamicFormFields(defStage, {});
    }

    var modal = document.getElementById('caseFormModal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    refreshIcons();
  }

  function closeCaseForm() {
    var modal = document.getElementById('caseFormModal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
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
      var lines = (detail.aktaPemohon || '').split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
      pemohon = lines.filter(function (l) { return parseT(l) === '-'; }).join(' / ') || '-';
      kirim = parseT(detail.tglKirimBerkas);
      putus = parseT(detail.tglPutusan);
      noUpaya = detail.noPerkaraUpaya || '-';
      status = isIso(putus) ? 'Putus / Selesai' : 'Dalam Proses';
      tahap = detail.statusAsli || (isIso(putus) ? 'Sudah Putus (Menunggu Berkas Kembali)' : (isIso(kirim) ? 'Berkas Dikirim' : 'Pernyataan ' + stage));
    } else if (stage === 'PK') {
      pemohon = detail.pemohonAsli || '-';
      daftar = parseT(detail.tglAktaPk);
      kirim = parseT(detail.tglKirimBerkas);
      putus = parseT(detail.tglPutusan);
      noUpaya = detail.noPerkaraUpaya || '-';
      status = isIso(putus) ? 'Putus / Selesai' : 'Dalam Proses';
      tahap = detail.statusAsli || (isIso(putus) ? 'Pemberitahuan Putusan PK' : (isIso(kirim) ? 'Berkas Dikirim ke MA' : 'Pernyataan PK'));
    } else {
      pemohon = detail.jenisPerkara || '-';
      daftar = parseT(detail.tglPermohonan);
      kirim = parseT(detail.tglPenetapan);
      var sp = parseT(detail.tglSuratPresidenDpr);
      noUpaya = isIso(sp) ? 'Surat Presiden/DPR: ' + sp : '-';
      var done = (detail.statusAsli || '').toLowerCase().indexOf('selesai') !== -1 || isIso(kirim);
      putus = done ? kirim : '-';
      status = done ? 'Putus / Selesai' : 'Dalam Proses';
      tahap = detail.statusAsli || (done ? 'Selesai' : 'Dalam Proses');
    }

    return {
      id: editingCase ? editingCase.id : undefined,
      oldNoPerkara: editingCase ? editingCase.noPerkara : undefined,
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
  }

  function handleCaseFormSubmit(e) {
    e.preventDefault();
    var errBox = document.getElementById('caseFormError');
    errBox.classList.add('hidden');
    var payload = collectCaseFormPayload();
    if (!payload.noPerkara) {
      errBox.textContent = 'Nomor Perkara wajib diisi.';
      errBox.classList.remove('hidden');
      return;
    }

    var btn = document.getElementById('btnSubmitCaseForm');
    btn.disabled = true;

    var reqPromise = editingCase
      ? window.API.updatePerkara(payload)
      : window.API.createPerkara(payload);

    reqPromise
      .then(function (res) {
        btn.disabled = false;
        closeCaseForm();
        var sesudah = res && Array.isArray(res.sesudah) ? res.sesudah[0] : null;
        if (sesudah && sesudah.ok && sesudah.data && Array.isArray(sesudah.data.cases)) {
          allCases = sesudah.data.cases;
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
        errBox.textContent = err.message || 'Gagal menyimpan perkara.';
        errBox.classList.remove('hidden');
      });
  }

  // =========================================================================
  // MODAL 3: HAPUS PERKARA (ADMIN)
  // =========================================================================
  function openDeleteModal(c) {
    deletingCase = c;
    document.getElementById('deleteModalText').innerHTML =
      'Anda akan menghapus perkara <strong>' + escapeHtml(c.noPerkara) + '</strong> pada sheet <strong>' + escapeHtml(c.stage.toUpperCase()) + '</strong> dari database Google Sheets. Tindakan ini tercatat di AUDIT_LOG.';
    var modal = document.getElementById('deleteModal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    refreshIcons();
  }

  function closeDeleteModal() {
    var modal = document.getElementById('deleteModal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    deletingCase = null;
  }

  function confirmDelete() {
    if (!deletingCase) return;
    var btn = document.getElementById('btnConfirmDelete');
    btn.disabled = true;
    window.API.deletePerkara({
      id: deletingCase.id,
      stage: deletingCase.stage,
      noPerkara: deletingCase.noPerkara,
    })
      .then(function (res) {
        btn.disabled = false;
        closeDeleteModal();
        closeCaseModal();
        var sesudah = res && Array.isArray(res.sesudah) ? res.sesudah[0] : null;
        if (sesudah && sesudah.ok && sesudah.data && Array.isArray(sesudah.data.cases)) {
          allCases = sesudah.data.cases;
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
            var parsed = window.ExcelParser.parseWorkbookToCases(wb);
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

    var warnBox = document.getElementById('importWarningsBox');
    if (parsed.warnings.length > 0) {
      warnBox.classList.remove('hidden');
      warnBox.innerHTML = '<p class="font-bold">Catatan Sheet:</p>' + parsed.warnings.map(function (w) { return '<p>&bull; ' + escapeHtml(w) + '</p>'; }).join('');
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
    document.getElementById('importAuthHint').classList.toggle('hidden', canSync);

    var modal = document.getElementById('importModal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    refreshIcons();
  }

  function closeImportModal() {
    var modal = document.getElementById('importModal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    pendingImportResult = null;
  }

  function applyImportPreviewLocal() {
    if (!pendingImportResult) return;
    allCases = pendingImportResult.cases;
    activeYearFilter = 'ALL';
    activeTrendYear = pendingImportResult.dominantYear || 2026;
    activeStageFilter = 'ALL';
    activeStatusFilter = 'ALL';
    searchQuery = '';
    document.getElementById('searchInput').value = '';
    document.getElementById('globalSearchInput').value = '';
    document.getElementById('statusFilter').value = 'ALL';
    document.getElementById('statusFilterTop').value = 'ALL';
    isPreviewOverride = true;
    lastSourceLabel = pendingImportFileName;
    populateYearSelectors();
    refreshAllViews();
    updateConnectionUI();
    closeImportModal();
    showToast('Preview lokal diterapkan: ' + allCases.length + ' perkara dari ' + pendingImportFileName + '.', 'success');
  }

  function syncImportToGoogleSheets() {
    if (!pendingImportResult) return;
    var modeRadio = document.querySelector('input[name="importMode"]:checked');
    var mode = modeRadio ? modeRadio.value : 'upsert';
    var stages = pendingImportResult.detectedSheets.map(function (s) { return s.stage; });
    var btn = document.getElementById('btnSyncToSheets');
    btn.disabled = true;

    window.API.importBatch(mode, pendingImportResult.cases, stages)
      .then(function (res) {
        btn.disabled = false;
        closeImportModal();
        var sesudah = res && Array.isArray(res.sesudah) ? res.sesudah[0] : null;
        if (sesudah && sesudah.ok && sesudah.data && Array.isArray(sesudah.data.cases)) {
          allCases = sesudah.data.cases;
          lastSyncText = sesudah.data.lastSync || '';
          isPreviewOverride = false;
          populateYearSelectors();
          refreshAllViews();
          updateConnectionUI();
        } else {
          loadData({ force: true, resetOverride: true });
        }
        showToast((res && res.data && res.data.message) || 'Sinkronisasi Excel ke Google Sheets selesai!', 'success');
      })
      .catch(function (err) {
        btn.disabled = false;
        showToast(err.message || 'Gagal menyinkronkan file Excel ke Google Sheets.', 'error');
      });
  }

  // =========================================================================
  // MODAL 5: LOGIN ADMIN
  // =========================================================================
  function openLoginModal() {
    document.getElementById('loginError').classList.add('hidden');
    document.getElementById('loginModeWarning').classList.toggle('hidden', window.API.isLiveMode());
    var modal = document.getElementById('loginModal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    document.getElementById('loginUsername').focus();
    refreshIcons();
  }

  function closeLoginModal() {
    var modal = document.getElementById('loginModal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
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
    btn.disabled = true;

    window.API.login(u, p)
      .then(function (data) {
        btn.disabled = false;
        document.getElementById('loginPassword').value = '';
        closeLoginModal();
        updateAuthUI();
        showToast('Selamat datang, ' + (data.user.nama || data.user.username) + '!', 'success');
      })
      .catch(function (err) {
        btn.disabled = false;
        errEl.textContent = err.message || 'Gagal masuk.';
        errEl.classList.remove('hidden');
      });
  }

  // =========================================================================
  // MODAL 6: PANEL ADMIN & KONEKSI API
  // =========================================================================
  function openAdminModal(defaultTab) {
    document.getElementById('cfgGasUrlInput').value = window.API.getConfiguredUrl();
    document.getElementById('connTestResult').classList.add('hidden');
    switchAdminTab(defaultTab || 'koneksi');

    var showInfo = isAdmin() && window.API.isLiveMode();
    document.getElementById('adminServerInfoBox').classList.toggle('hidden', !showInfo);
    if (showInfo) loadAdminServerInfo();

    var modal = document.getElementById('adminModal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    refreshIcons();
  }

  function closeAdminModal() {
    var modal = document.getElementById('adminModal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  function switchAdminTab(tabId) {
    document.querySelectorAll('.admin-tab').forEach(function (b) {
      var active = b.getAttribute('data-atab') === tabId;
      b.className = 'admin-tab px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ' +
        (b.classList.contains('admin-only-tab') ? 'admin-only-tab ' : '') +
        (b.classList.contains('admin-only-tab') && !isAdmin() ? 'hidden ' : '') +
        (active ? 'bg-[#0B1F3A] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200');
    });
    document.querySelectorAll('.admin-tab-pane').forEach(function (p) {
      p.classList.toggle('hidden', p.id !== 'atab-' + tabId);
    });
    if (tabId === 'users' && isAdmin()) loadAdminUsers();
    if (tabId === 'audit' && isAdmin()) loadAuditLogsModal();
  }

  function loadAdminServerInfo() {
    window.API.call('admin.info', {}, { silent: true })
      .then(function (info) {
        document.getElementById('adminSheetMeta').textContent =
          (info.spreadsheetName || 'Spreadsheet') + ' • Total ' + info.counts.total + ' perkara • Versi cache: ' + (info.cacheVersion || '-');
        document.getElementById('adminSheetLink').href = info.spreadsheetUrl || '#';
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
    window.API.call('admin.audit.list', { limit: 60 }, { silent: true })
      .then(function (res) {
        var logs = res.logs || [];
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
            '<td class="py-2 px-2.5 text-slate-600">' + escapeHtml(l.ringkasan) + '</td>' +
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
    var filtered = getFilteredCases();
    if (filtered.length === 0) {
      showToast('Tidak ada data untuk diekspor.', 'error');
      return;
    }
    var headers = ['No', 'Tahapan', 'Nomor Perkara', 'Pemohon / Jenis', 'Tgl Daftar', 'Tgl Kirim / Penetapan', 'No. Upaya Hukum / Info', 'Tgl Putus', 'Durasi (Hari)', 'Status', 'Tahap Terakhir'];
    var rows = filtered.map(function (c, idx) {
      var dur = window.Analytics.diffDays(c.daftar, c.putus);
      if (dur === null) dur = window.Analytics.diffDays(c.daftar, c.kirim);
      if (dur === null) dur = '-';
      return [idx + 1, c.stage, c.noPerkara, c.pemohon, c.daftar, c.kirim, c.noUpaya, c.putus, dur, c.status, c.tahap]
        .map(function (v) { return '"' + String(v === null || v === undefined ? '' : v).replace(/"/g, '""') + '"'; }).join(',');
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
    showToast('Berhasil mengekspor ' + filtered.length + ' perkara ke CSV.', 'success');
  }

  function triggerRefreshData() {
    isPreviewOverride = false;
    var opts = window.API.isLiveMode() ? { force: true, hardRefresh: isAdmin(), resetOverride: true } : { resetOverride: true };
    loadData(opts).then(function () {
      showToast(window.API.isLiveMode() ? 'Data disegarkan dari Google Sheets.' : 'Data preview dikembalikan ke bawaan.', 'success');
    });
  }

  // =========================================================================
  // INISIALISASI & EVENT DELEGATION
  // =========================================================================
  window.addEventListener('DOMContentLoaded', function () {
    window.API.onAuthExpired(function (msg) {
      updateAuthUI();
      showToast(msg || 'Sesi Admin berakhir. Silakan masuk kembali.', 'warning');
    });
    window.API.onBackgroundRefresh(function (data) {
      if (!isPreviewOverride && data && Array.isArray(data.cases)) {
        allCases = data.cases;
        lastSyncText = data.lastSync || '';
        populateYearSelectors();
        refreshAllViews();
        updateConnectionUI();
      }
    });

    window.API.warmUp();
    updateAuthUI();
    updateConnectionUI();
    loadData({ force: false });

    // Delegasi klik global aman (tanpa inline onclick)
    document.body.addEventListener('click', function (e) {
      // Tutup dropdown profil bila klik di luar
      var dd = document.getElementById('profileDropdown');
      if (dd && !dd.classList.contains('hidden') && !e.target.closest('#btnProfileMenu') && !e.target.closest('#profileDropdown')) {
        dd.classList.add('hidden');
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

    // Profile dropdown
    document.getElementById('btnProfileMenu').addEventListener('click', function (e) {
      e.stopPropagation();
      document.getElementById('profileDropdown').classList.toggle('hidden');
      refreshIcons();
    });
    document.getElementById('ddLogin').addEventListener('click', function () {
      document.getElementById('profileDropdown').classList.add('hidden');
      openLoginModal();
    });
    document.getElementById('ddAdminPanel').addEventListener('click', function () {
      document.getElementById('profileDropdown').classList.add('hidden');
      openAdminModal('koneksi');
    });
    document.getElementById('ddLogout').addEventListener('click', function () {
      document.getElementById('profileDropdown').classList.add('hidden');
      window.API.logout().then(function () {
        updateAuthUI();
        showToast('Anda telah keluar dari sesi Admin.', 'success');
      });
    });

    // Global Search & Ctrl+K
    var gSearch = document.getElementById('globalSearchInput');
    gSearch.addEventListener('input', function (e) {
      searchQuery = e.target.value;
      document.getElementById('searchInput').value = searchQuery;
      if (searchQuery.trim().length >= 1 && activeView !== 'cases') {
        switchView('cases', 'ALL');
        gSearch.focus();
      } else if (activeView === 'cases') {
        renderTable();
      }
    });
    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        gSearch.focus();
        gSearch.select();
      }
    });

    // Filter controls (Dashboard & Cases view sinkron)
    document.getElementById('yearFilter').addEventListener('change', function (e) {
      activeYearFilter = e.target.value;
      refreshAllViews();
    });
    document.getElementById('trendYearSelect').addEventListener('change', function (e) {
      activeTrendYear = Number(e.target.value);
      activeYearFilter = 'ALL';
      document.getElementById('yearFilter').value = 'ALL';
      refreshAllViews();
    });
    document.getElementById('statusFilterTop').addEventListener('change', function (e) {
      activeStatusFilter = e.target.value;
      document.getElementById('statusFilter').value = activeStatusFilter;
      refreshAllViews();
    });
    document.getElementById('statusFilter').addEventListener('change', function (e) {
      activeStatusFilter = e.target.value;
      document.getElementById('statusFilterTop').value = activeStatusFilter;
      renderTable();
    });
    document.getElementById('searchInput').addEventListener('input', function (e) {
      searchQuery = e.target.value;
      document.getElementById('globalSearchInput').value = searchQuery;
      renderTable();
    });

    document.querySelectorAll('.stage-tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeStageFilter = btn.getAttribute('data-stage');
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
      renderDoughnutWidget(window.Analytics.computeMetrics(getDashboardScopedCases(), activeTrendYear));
    });
    document.getElementById('btnDoughnutStatus').addEventListener('click', function () {
      doughnutMode = 'status';
      this.className = 'px-2 py-1 rounded-md bg-white text-[#10203A] shadow-xs cursor-pointer';
      document.getElementById('btnDoughnutTahap').className = 'px-2 py-1 rounded-md text-slate-500 hover:text-[#10203A] cursor-pointer';
      renderDoughnutWidget(window.Analytics.computeMetrics(getDashboardScopedCases(), activeTrendYear));
    });

    // Audit view buttons
    document.getElementById('btnAuditViewRefresh').addEventListener('click', renderAuditWorkspace);
    document.getElementById('btnAuditViewLogin').addEventListener('click', openLoginModal);

    // Upload Excel & Import Modal
    document.getElementById('excelUpload').addEventListener('change', handleExcelFileChange);
    document.getElementById('btnCloseImportModal').addEventListener('click', closeImportModal);
    document.getElementById('btnCancelImport').addEventListener('click', closeImportModal);
    document.getElementById('btnApplyPreview').addEventListener('click', applyImportPreviewLocal);
    document.getElementById('btnSyncToSheets').addEventListener('click', syncImportToGoogleSheets);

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

    // Modal Panel Admin & Koneksi
    document.getElementById('btnCloseAdminModal').addEventListener('click', closeAdminModal);
    document.getElementById('btnCloseAdminFooter').addEventListener('click', closeAdminModal);
    document.querySelectorAll('.admin-tab').forEach(function (b) {
      b.addEventListener('click', function () { switchAdminTab(b.getAttribute('data-atab')); });
    });

    document.getElementById('btnTestConn').addEventListener('click', function () {
      var u = document.getElementById('cfgGasUrlInput').value.trim();
      var box = document.getElementById('connTestResult');
      box.className = 'p-3 rounded-xl text-xs font-medium bg-slate-100 text-slate-600';
      box.textContent = 'Menguji koneksi ke ' + u + '...';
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
      var u = document.getElementById('cfgGasUrlInput').value.trim();
      window.API.setOverrideUrl(u);
      window.API.clearSession();
      isPreviewOverride = false;
      updateAuthUI();
      closeAdminModal();
      loadData({ force: true, resetOverride: true }).then(function () {
        showToast(u ? 'URL API disimpan & data dimuat dari Google Sheets.' : 'URL override dikosongkan, kembali ke Mode Preview Lokal.', 'success');
      });
    });

    document.getElementById('btnClearOverrideConn').addEventListener('click', function () {
      window.API.setOverrideUrl('');
      document.getElementById('cfgGasUrlInput').value = window.API.getConfiguredUrl();
      showToast('Override URL browser direset ke konfigurasi config.js.', 'success');
    });

    document.getElementById('btnClearServerCache').addEventListener('click', function () {
      window.API.call('cache.clear', {})
        .then(function (r) {
          window.API.clearSwrCache();
          showToast(r.message || 'Cache server dibersihkan.', 'success');
          loadData({ force: true });
        })
        .catch(function (err) { showToast(err.message, 'error'); });
    });

    document.getElementById('changePasswordForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var msgBox = document.getElementById('cpMessage');
      var oldP = document.getElementById('cpOld').value;
      var newP = document.getElementById('cpNew').value;
      var cfmP = document.getElementById('cpConfirm').value;
      if (newP !== cfmP) {
        msgBox.className = 'p-3 rounded-xl text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200';
        msgBox.textContent = 'Konfirmasi kata sandi baru tidak cocok.';
        msgBox.classList.remove('hidden');
        return;
      }
      window.API.call('auth.changePassword', { oldPassword: oldP, newPassword: newP })
        .then(function (r) {
          if (r.token) window.API.saveSession(r.token, window.API.getUser());
          msgBox.className = 'p-3 rounded-xl text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200';
          msgBox.textContent = r.message || 'Kata sandi diperbarui.';
          msgBox.classList.remove('hidden');
          document.getElementById('changePasswordForm').reset();
        })
        .catch(function (err) {
          msgBox.className = 'p-3 rounded-xl text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200';
          msgBox.textContent = err.message;
          msgBox.classList.remove('hidden');
        });
    });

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

    // Tutup modal klik backdrop atau tombol Escape
    ['caseModal', 'caseFormModal', 'deleteModal', 'importModal', 'loginModal', 'adminModal'].forEach(function (mid) {
      document.getElementById(mid).addEventListener('click', function (e) {
        if (e.target.id === mid) {
          document.getElementById(mid).classList.add('hidden');
          document.getElementById(mid).classList.remove('flex');
        }
      });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        ['caseModal', 'caseFormModal', 'deleteModal', 'importModal', 'loginModal', 'adminModal'].forEach(function (mid) {
          document.getElementById(mid).classList.add('hidden');
          document.getElementById(mid).classList.remove('flex');
        });
        document.getElementById('profileDropdown').classList.add('hidden');
        closeMobileSidebar();
      }
    });
  });
})();
