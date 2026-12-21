/**
 * app.js
 * Pengendali utama UI Dashboard Kertas Kerja Perkara PTUN Palembang.
 * - Keamanan DOM: semua data di-escape dengan escapeHtml(), semua interaksi via event delegation
 * - KPI, Grafik Chart.js, Insight & Audit QC 100% dinamis
 * - Modal Detail Timeline Lengkap (seluruh kolom Excel)
 * - CRUD Perkara & Sinkronisasi Import Excel (Upsert / Replace) untuk Admin
 */

(function () {
  var STAGE_META = {
    Banding: {
      label: 'Banding',
      shortLabel: 'Banding',
      color: '#2563EB',
      bgLight: 'bg-blue-50',
      textDark: 'text-blue-700',
      icon: 'arrow-up-right',
    },
    Kasasi: {
      label: 'Kasasi',
      shortLabel: 'Kasasi',
      color: '#7C3AED',
      bgLight: 'bg-purple-50',
      textDark: 'text-purple-700',
      icon: 'landmark',
    },
    PK: {
      label: 'Peninjauan Kembali (PK)',
      shortLabel: 'PK',
      color: '#D97706',
      bgLight: 'bg-amber-50',
      textDark: 'text-amber-700',
      icon: 'file-search',
    },
    Eksekusi: {
      label: 'Eksekusi',
      shortLabel: 'Eksekusi',
      color: '#059669',
      bgLight: 'bg-emerald-50',
      textDark: 'text-emerald-700',
      icon: 'gavel',
    },
  };

  var MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

  // Definisi form field lengkap per tahapan (100% sesuai kolom Excel)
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
          { key: 'tglPemberitahuanKontraMemori', label: 'Tgl Pemberitahuan Kontra Memori', type: 'text', placeholder: 'YYYY-MM-DD' },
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
  var isPreviewOverride = false; // True bila user menerapkan preview file Excel lokal
  var lastSourceLabel = 'Preview Lokal';
  var lastSyncText = '';
  var activeYearFilter = 'ALL'; // Default 'ALL' agar 64 data (termasuk 2 Eksekusi 2025) tampil utuh
  var activeTrendYear = (window.APP_CONFIG && window.APP_CONFIG.DEFAULT_YEAR) || 2026;
  var activeStageFilter = 'ALL';
  var activeStatusFilter = 'ALL';
  var searchQuery = '';
  var doughnutMode = 'status';

  var currentModalCase = null;
  var editingCase = null;
  var deletingCase = null;
  var pendingImportResult = null;
  var pendingImportFileName = '';

  var chartStackedBar = null;
  var chartDoughnut = null;
  var chartMonthlyTrend = null;
  var chartDuration = null;

  // =========================================================================
  // UTILITAS KEAMANAN & FORMAT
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

  function showToast(message, type) {
    var container = document.getElementById('toastContainer');
    var toast = document.createElement('div');
    var cls = type === 'error'
      ? 'bg-rose-600 text-white border-rose-300'
      : type === 'warning'
      ? 'bg-amber-600 text-white border-amber-300'
      : 'bg-navy-900 text-white border-emerald-400';
    toast.className = 'flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border-l-4 text-xs font-medium transition-all duration-300 ' + cls;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(function () {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      setTimeout(function () { toast.remove(); }, 300);
    }, 4000);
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
    if (activeYearFilter === 'ALL') return allCases;
    var targetY = String(activeYearFilter);
    return allCases.filter(function (c) {
      return (c.daftar && c.daftar.slice(0, 4) === targetY) || (c.putus && c.putus.slice(0, 4) === targetY);
    });
  }

  // =========================================================================
  // STATUS KONEKSI & AUTH UI
  // =========================================================================
  function updateConnectionUI() {
    var live = window.API.isLiveMode();
    var dot = document.getElementById('connDot');
    var txt = document.getElementById('connText');
    var btn = document.getElementById('btnConnBadge');
    var banner = document.getElementById('previewBanner');
    var badge = document.getElementById('dataSourceBadge');
    var latTxt = document.getElementById('tableLatencyText');
    var resetBtn = document.getElementById('btnResetPreview');

    if (live && !isPreviewOverride) {
      dot.className = 'w-2 h-2 rounded-full bg-emerald-400';
      txt.textContent = 'Live Google Sheets';
      btn.className = 'no-print inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/20 text-emerald-200 border border-emerald-400/40 hover:bg-emerald-500/30 transition-colors cursor-pointer';
      banner.classList.add('hidden');
      var meta = window.API.getLastMeta();
      var msInfo = meta.ms != null ? ' • ' + meta.ms + ' ms' + (meta.cached ? ' (cache)' : '') : '';
      badge.textContent = 'Sumber: Google Sheets' + (lastSyncText ? ' • ' + lastSyncText : '');
      latTxt.textContent = 'Tersambung Live ke Google Sheets' + msInfo;
    } else if (isPreviewOverride) {
      dot.className = 'w-2 h-2 rounded-full bg-sky-400';
      txt.textContent = 'Preview File Excel';
      btn.className = 'no-print inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-500/20 text-sky-200 border border-sky-400/40 hover:bg-sky-500/30 transition-colors cursor-pointer';
      banner.classList.add('hidden');
      badge.textContent = 'Sumber: ' + lastSourceLabel + ' (Preview Lokal)';
      latTxt.textContent = 'Perubahan file lokal belum tersimpan ke Google Sheets';
    } else {
      dot.className = 'w-2 h-2 rounded-full bg-amber-400';
      txt.textContent = 'Mode Preview Lokal';
      btn.className = 'no-print inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/20 text-amber-200 border border-amber-400/40 hover:bg-amber-500/30 transition-colors cursor-pointer';
      banner.classList.remove('hidden');
      badge.textContent = 'Sumber: Data Bawaan 2026 (' + allCases.length + ' Perkara)';
      latTxt.textContent = 'Mode Preview Lokal — hubungkan URL GAS untuk database Google Sheets';
    }

    if (isPreviewOverride) resetBtn.classList.remove('hidden');
    else resetBtn.classList.add('hidden');
  }

  function updateAuthUI() {
    var logged = isAdmin();
    var user = window.API.getUser();

    document.getElementById('btnOpenLogin').classList.toggle('hidden', logged);
    document.getElementById('adminToolbar').classList.toggle('hidden', !logged);
    document.getElementById('btnAddCaseTable').classList.toggle('hidden', !logged);
    document.getElementById('thAdminActions').classList.toggle('hidden', !logged);

    if (logged && user) {
      document.getElementById('adminNameBadge').textContent = user.username || 'Admin';
      document.getElementById('adminModalSubtitle').textContent = 'Masuk sebagai ' + (user.nama || user.username) + ' (' + user.username + ')';
    } else {
      document.getElementById('adminModalSubtitle').textContent = 'Hubungkan Google Apps Script REST API';
    }

    document.querySelectorAll('.admin-only-tab').forEach(function (el) {
      el.classList.toggle('hidden', !logged);
    });
    renderTable();
  }

  // =========================================================================
  // MUAT DATA DARI SERVER / FALLBACK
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
        refreshDashboard();
        updateConnectionUI();
      })
      .catch(function (err) {
        showToast(err.message || 'Gagal memuat data dari Google Sheets.', 'error');
        if (allCases.length === 0) {
          allCases = (window.SEED_FALLBACK_CASES || []).slice();
          populateYearSelectors();
          refreshDashboard();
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
    if (years.indexOf(Number(activeTrendYear)) === -1) {
      activeTrendYear = years[0];
    }
    tf.innerHTML = years.map(function (y) {
      return '<option value="' + y + '">' + y + '</option>';
    }).join('');
    tf.value = String(activeTrendYear);

    var titleYear = activeYearFilter === 'ALL' ? activeTrendYear : activeYearFilter;
    document.getElementById('monthlyTrendTitle').textContent = 'Tren Perkara Masuk Bulanan Tahun ' + titleYear + ' (Jan–Des)';
    document.getElementById('monthlyTrendSubtitle').textContent = 'Berdasarkan tanggal pendaftaran/akta upaya hukum di tahun ' + titleYear;
  }

  // =========================================================================
  // RENDER KPI, STAGE CARDS & INSIGHTS/QC DINAMIS
  // =========================================================================
  function renderKPIs(metrics) {
    document.getElementById('kpiTotal').textContent = metrics.total;
    document.getElementById('kpiSelesai').textContent = metrics.selesai;
    document.getElementById('kpiSelesaiPct').textContent = formatNumberID(metrics.pctSelesai, 1) + '%';
    document.getElementById('kpiSelesaiBar').style.width = metrics.pctSelesai + '%';

    document.getElementById('kpiProses').textContent = metrics.proses;
    document.getElementById('kpiProsesPct').textContent = formatNumberID(metrics.pctProses, 1) + '%';
    document.getElementById('kpiProsesBar').style.width = metrics.pctProses + '%';

    var container = document.getElementById('stageCardsContainer');
    container.innerHTML = window.Analytics.STAGES.map(function (st) {
      var m = metrics.byStage[st];
      var meta = STAGE_META[st];
      var isActive = activeStageFilter === st;
      var activeCls = isActive
        ? 'ring-2 ring-navy-900 border-navy-900 shadow-md'
        : 'border-slate-200/80 hover:border-slate-300 hover:shadow-md shadow-sm';
      var durHtml = st === 'Eksekusi'
        ? '<div class="flex items-center justify-between text-[11px] text-slate-500 pt-2.5 mt-2.5 border-t border-slate-100">' +
            '<span>' + escapeHtml(m.extraNote || 'Eksekusi') + '</span>' +
            '<span class="font-semibold text-navy-900">Rata-rata ' + formatNumberID(m.avgKirim, 1) + ' hr</span>' +
          '</div>'
        : '<div class="grid grid-cols-2 gap-2 pt-2.5 mt-2.5 border-t border-slate-100 text-[11px]">' +
            '<div><span class="text-slate-400 block">Kirim Berkas</span><span class="font-bold text-navy-900">' + formatNumberID(m.avgKirim, 1) + ' hari</span></div>' +
            '<div><span class="text-slate-400 block">Rata-rata Putus</span><span class="font-bold text-navy-900">' + formatNumberID(m.avgPutus, 1) + ' hari</span></div>' +
          '</div>';

      return '<button type="button" data-card-stage="' + st + '" class="stage-card text-left bg-white rounded-2xl p-4 border transition-all duration-200 cursor-pointer print-break-inside ' + activeCls + '">' +
        '<div class="flex items-center justify-between mb-2">' +
          '<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold ' + meta.bgLight + ' ' + meta.textDark + '">' +
            '<i data-lucide="' + meta.icon + '" class="w-3.5 h-3.5"></i>' +
            escapeHtml(meta.shortLabel) +
          '</span>' +
          '<span class="text-xs font-bold text-emerald-600">' + formatNumberID(m.pctSelesai, 1) + '%</span>' +
        '</div>' +
        '<div class="flex items-baseline gap-1.5">' +
          '<span class="text-2xl font-extrabold text-navy-900">' + m.total + '</span>' +
          '<span class="text-xs text-slate-500">Perkara</span>' +
        '</div>' +
        '<div class="flex items-center gap-2 mt-1.5 text-[11px]">' +
          '<span class="text-emerald-700 font-semibold">' + m.selesai + ' ' + (st === 'Eksekusi' ? 'Selesai' : 'Putus') + '</span>' +
          '<span class="text-slate-300">&bull;</span>' +
          '<span class="text-amber-600 font-semibold">' + m.proses + ' Proses</span>' +
        '</div>' +
        durHtml +
      '</button>';
    }).join('');

    document.getElementById('tabCountALL').textContent = metrics.total;
    document.getElementById('tabCountBanding').textContent = metrics.byStage.Banding.total;
    document.getElementById('tabCountKasasi').textContent = metrics.byStage.Kasasi.total;
    document.getElementById('tabCountPK').textContent = metrics.byStage.PK.total;
    document.getElementById('tabCountEksekusi').textContent = metrics.byStage.Eksekusi.total;

    // Insight 1: Keterkaitan lintas tahapan dinamis
    var linksList = document.getElementById('insightLinksList');
    var bTotal = metrics.byStage.Banding.total;
    var b2kPct = bTotal ? (metrics.bandingToKasasiCount / bTotal) * 100 : 0;
    var liHtml = '<li class="flex items-start gap-2">' +
      '<span class="mt-1 w-1.5 h-1.5 rounded-full bg-blue-600 shrink-0"></span>' +
      '<span><strong class="text-navy-900">' + metrics.bandingToKasasiCount + ' dari ' + bTotal + ' perkara Banding (' + formatNumberID(b2kPct, 1) + '%)</strong> berlanjut ke tingkat <strong class="text-purple-700">Kasasi</strong>.</span>' +
    '</li>';
    if (metrics.parallelLinks.length > 0) {
      metrics.parallelLinks.slice(0, 4).forEach(function (pl) {
        var stText = pl.stages.join(' &amp; ');
        liHtml += '<li class="flex items-start gap-2">' +
          '<span class="mt-1 w-1.5 h-1.5 rounded-full bg-blue-600 shrink-0"></span>' +
          '<span><button type="button" data-open-no="' + escapeHtml(pl.noPerkara) + '" data-open-stage="' + escapeHtml(pl.stages[0]) + '" class="font-bold text-navy-900 hover:text-blue-600 underline decoration-dotted cursor-pointer">' + escapeHtml(pl.noPerkara) + '</button> tercatat paralel di tahapan <strong>' + stText + '</strong>.</span>' +
        '</li>';
      });
    } else {
      liHtml += '<li class="flex items-start gap-2"><span class="mt-1 w-1.5 h-1.5 rounded-full bg-slate-300 shrink-0"></span><span>Tidak ada perkara paralel lintas PK/Eksekusi pada filter aktif.</span></li>';
    }
    linksList.innerHTML = liHtml;

    // Insight 2: Menunggu Berkas Kembali dinamis
    var waitList = metrics.waitingReturn;
    var waitText = document.getElementById('insightWaitingText');
    var waitBadges = document.getElementById('insightWaitingBadges');
    if (waitList.length === 0) {
      waitText.innerHTML = 'Seluruh perkara yang sudah putus telah menerima kembali berkas atau diberitahukan.';
      waitBadges.innerHTML = '<span class="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">Aman — 0 Tertunda</span>';
    } else {
      var kasCount = metrics.waitingKasasi.length;
      var infoLabel = kasCount === waitList.length ? kasCount + ' Perkara Kasasi' : waitList.length + ' Perkara (' + kasCount + ' Kasasi)';
      waitText.innerHTML = '<strong class="text-navy-900">' + escapeHtml(infoLabel) + '</strong> sudah diputus namun belum tercatat tanggal terima berkas kembali / pemberitahuan:';
      waitBadges.innerHTML = waitList.map(function (c) {
        var shortNo = String(c.noPerkara).replace('/PTUN.PLG', '');
        return '<button type="button" data-open-id="' + escapeHtml(c.id) + '" class="px-2 py-1 rounded-lg text-[11px] font-semibold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 transition-colors cursor-pointer" title="' + escapeHtml(c.stage + ' — ' + c.noPerkara) + '">' + escapeHtml(shortNo) + '</button>';
      }).join('');
    }

    // Insight 3: Temuan Audit QC dinamis
    var qcFindings = metrics.qcFindings;
    var qcBadge = document.getElementById('qcCountBadge');
    var qcList = document.getElementById('insightQcList');
    qcBadge.textContent = qcFindings.length;
    if (qcFindings.length === 0) {
      qcBadge.className = 'px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200';
      qcList.innerHTML = '<li class="text-emerald-700 font-medium">Tidak ditemukan anomali nomor urut atau kronologi tanggal. Data bersih!</li>';
    } else {
      qcBadge.className = 'px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200';
      qcList.innerHTML = qcFindings.map(function (f, i) {
        var lbl = String.fromCharCode(97 + (i % 26));
        return '<li class="flex items-start gap-2">' +
          '<span class="font-bold text-rose-600 shrink-0">(' + lbl + ')</span>' +
          '<button type="button" data-open-id="' + escapeHtml(f.caseId) + '" class="text-left hover:text-rose-700 transition-colors cursor-pointer">' +
            '<span class="font-semibold text-navy-900">' + escapeHtml(f.title) + ':</span> ' + escapeHtml(f.message) +
          '</button>' +
        '</li>';
      }).join('');
    }

    refreshIcons();
  }

  // =========================================================================
  // GRAFIK CHART.JS
  // =========================================================================
  function renderCharts(metrics) {
    if (typeof Chart === 'undefined') return;
    var stages = window.Analytics.STAGES;

    // 1. Stacked Bar
    var ctxStacked = document.getElementById('chartStackedBar').getContext('2d');
    if (chartStackedBar) chartStackedBar.destroy();
    chartStackedBar = new Chart(ctxStacked, {
      type: 'bar',
      data: {
        labels: stages,
        datasets: [
          {
            label: 'Putus / Selesai',
            data: stages.map(function (s) { return metrics.byStage[s].selesai; }),
            backgroundColor: '#059669',
            borderRadius: 6,
            barPercentage: 0.55,
          },
          {
            label: 'Dalam Proses',
            data: stages.map(function (s) { return metrics.byStage[s].proses; }),
            backgroundColor: '#D97706',
            borderRadius: 6,
            barPercentage: 0.55,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { usePointStyle: true, padding: 14, font: { family: 'Inter', size: 11 } } },
        },
        scales: {
          x: { stacked: true, grid: { display: false }, ticks: { font: { family: 'Inter', size: 11, weight: '600' } } },
          y: { stacked: true, beginAtZero: true, grid: { color: '#F1F5F9' }, ticks: { stepSize: 5, font: { family: 'Inter', size: 11 } } },
        },
      },
    });

    // 2. Doughnut
    renderDoughnutChart(metrics);

    // 3. Monthly Trend
    var ctxMonthly = document.getElementById('chartMonthlyTrend').getContext('2d');
    if (chartMonthlyTrend) chartMonthlyTrend.destroy();
    chartMonthlyTrend = new Chart(ctxMonthly, {
      type: 'bar',
      data: {
        labels: MONTHS_ID,
        datasets: [
          { label: 'Banding', data: metrics.monthly.Banding, backgroundColor: '#2563EB', borderRadius: 4 },
          { label: 'Kasasi', data: metrics.monthly.Kasasi, backgroundColor: '#7C3AED', borderRadius: 4 },
          { label: 'PK', data: metrics.monthly.PK, backgroundColor: '#D97706', borderRadius: 4 },
          { label: 'Eksekusi', data: metrics.monthly.Eksekusi, backgroundColor: '#059669', borderRadius: 4 },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { usePointStyle: true, padding: 14, font: { family: 'Inter', size: 11 } } },
          tooltip: {
            mode: 'index',
            intersect: false,
            callbacks: {
              footer: function (items) {
                var sum = items.reduce(function (a, i) { return a + i.parsed.y; }, 0);
                return 'Total Masuk: ' + sum + ' Perkara';
              },
            },
          },
        },
        scales: {
          x: { stacked: true, grid: { display: false }, ticks: { font: { family: 'Inter', size: 11 } } },
          y: { stacked: true, beginAtZero: true, grid: { color: '#F1F5F9' }, ticks: { stepSize: 2, font: { family: 'Inter', size: 11 } } },
        },
      },
    });

    // 4. Duration Horizontal Bar
    var ctxDur = document.getElementById('chartDuration').getContext('2d');
    if (chartDuration) chartDuration.destroy();
    chartDuration = new Chart(ctxDur, {
      type: 'bar',
      data: {
        labels: stages,
        datasets: [
          {
            label: 'Kirim Berkas / Penetapan (Hari)',
            data: stages.map(function (s) { return Number(metrics.byStage[s].avgKirim.toFixed(1)); }),
            backgroundColor: '#2563EB',
            borderRadius: 6,
          },
          {
            label: 'Total s.d. Putus (Hari)',
            data: stages.map(function (s) { return Number(metrics.byStage[s].avgPutus.toFixed(1)); }),
            backgroundColor: '#0F172A',
            borderRadius: 6,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { usePointStyle: true, padding: 14, font: { family: 'Inter', size: 11 } } },
        },
        scales: {
          x: { beginAtZero: true, grid: { color: '#F1F5F9' }, ticks: { font: { family: 'Inter', size: 11 } } },
          y: { grid: { display: false }, ticks: { font: { family: 'Inter', size: 11, weight: '600' } } },
        },
      },
    });
  }

  function renderDoughnutChart(metrics) {
    if (typeof Chart === 'undefined') return;
    var ctxDoughnut = document.getElementById('chartDoughnut').getContext('2d');
    if (chartDoughnut) chartDoughnut.destroy();

    var isStatus = doughnutMode === 'status';
    var labels = isStatus ? ['Putus / Selesai', 'Dalam Proses'] : window.Analytics.STAGES;
    var values = isStatus
      ? [metrics.selesai, metrics.proses]
      : window.Analytics.STAGES.map(function (s) { return metrics.byStage[s].total; });
    var bgColors = isStatus
      ? ['#059669', '#D97706']
      : ['#2563EB', '#7C3AED', '#D97706', '#059669'];

    chartDoughnut = new Chart(ctxDoughnut, {
      type: 'doughnut',
      data: {
        labels: labels,
        datasets: [{
          data: values,
          backgroundColor: bgColors,
          borderWidth: 2,
          borderColor: '#FFFFFF',
          hoverOffset: 6,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '64%',
        plugins: {
          legend: { position: 'bottom', labels: { usePointStyle: true, padding: 14, font: { family: 'Inter', size: 11 } } },
          tooltip: {
            callbacks: {
              label: function (ctx) {
                var val = ctx.parsed;
                var total = ctx.dataset.data.reduce(function (a, b) { return a + b; }, 0);
                var pct = total ? ((val / total) * 100).toFixed(1).replace('.', ',') : '0,0';
                return ' ' + ctx.label + ': ' + val + ' (' + pct + '%)';
              },
            },
          },
        },
      },
    });
  }

  // =========================================================================
  // FILTER & TABEL DATA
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
        ? 'stage-tab px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer bg-navy-900 text-white shadow-sm'
        : 'stage-tab px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer bg-slate-100 text-slate-600 hover:bg-slate-200';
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
        ? '<span class="font-bold text-navy-900">' + durPutus + ' hr</span>'
        : durKirim !== null
        ? '<span class="text-slate-500">' + durKirim + ' hr <span class="text-[10px]">(kirim)</span></span>'
        : '<span class="text-slate-400">-</span>';

      var statusBadge = c.status === 'Putus / Selesai'
        ? '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap"><span class="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></span>Putus / Selesai</span>'
        : '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 whitespace-nowrap"><span class="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"></span>Dalam Proses</span>';

      var adminTd = showAdmin
        ? '<td class="py-2.5 px-2.5 text-center whitespace-nowrap no-print" data-stop-row="1">' +
            '<div class="inline-flex items-center gap-1">' +
              '<button type="button" data-edit-id="' + escapeHtml(c.id) + '" class="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 cursor-pointer" title="Edit perkara"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>' +
              '<button type="button" data-del-id="' + escapeHtml(c.id) + '" class="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer" title="Hapus perkara"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>' +
            '</div>' +
          '</td>'
        : '';

      return '<tr data-open-id="' + escapeHtml(c.id) + '" class="hover:bg-slate-50/90 transition-colors cursor-pointer group align-top">' +
        '<td class="py-2.5 px-2.5 text-center text-slate-400 font-medium whitespace-nowrap">' + (idx + 1) + '</td>' +
        '<td class="py-2.5 px-2.5 whitespace-nowrap"><span class="inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-bold ' + meta.bgLight + ' ' + meta.textDark + '">' + escapeHtml(c.stage) + '</span></td>' +
        '<td class="py-2.5 px-2.5 font-bold text-navy-900 break-words max-w-[160px] group-hover:text-blue-600 transition-colors">' + escapeHtml(c.noPerkara) + '</td>' +
        '<td class="py-2.5 px-2.5 whitespace-normal break-words max-w-[190px] leading-snug" title="' + escapeHtml(c.pemohon) + '">' + escapeHtml(c.pemohon) + '</td>' +
        '<td class="py-2.5 px-2.5 whitespace-nowrap text-slate-600">' + escapeHtml(window.Analytics.formatDateID(c.daftar)) + '</td>' +
        '<td class="py-2.5 px-2.5 whitespace-normal break-words max-w-[150px] text-slate-600 font-medium leading-snug">' + escapeHtml(c.noUpaya || '-') + '</td>' +
        '<td class="py-2.5 px-2.5 whitespace-nowrap text-slate-600">' + escapeHtml(window.Analytics.formatDateID(c.putus)) + '</td>' +
        '<td class="py-2.5 px-2.5 whitespace-nowrap text-center">' + durDisplay + '</td>' +
        '<td class="py-2.5 px-3 whitespace-normal break-words min-w-[165px] max-w-[210px]">' +
          '<div class="flex flex-col gap-1 items-start">' + statusBadge +
          '<span class="text-[11px] text-slate-500 leading-snug break-words" title="' + escapeHtml(c.tahap) + '">' + escapeHtml(c.tahap) + '</span></div>' +
        '</td>' +
        adminTd +
      '</tr>';
    }).join('');

    refreshIcons();
  }

  function refreshDashboard() {
    var scoped = getCasesForYearFilter();
    var trendY = activeYearFilter === 'ALL' ? activeTrendYear : Number(activeYearFilter);
    var metrics = window.Analytics.computeMetrics(scoped, trendY);
    renderKPIs(metrics);
    renderCharts(metrics);
    updateStageTabsUI();
    renderTable();
  }

  // =========================================================================
  // MODAL 1: DETAIL TIMELINE LENGKAP
  // =========================================================================
  function buildFullTimelineSteps(c) {
    var d = c.detail || {};
    var fmt = function (val) {
      var s = String(val === null || val === undefined ? '' : val).trim();
      if (!s || s === '-') return '-';
      // Jika multi-baris tampilkan apa adanya dengan pemisah rapi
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

    // Eksekusi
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

    // Peringatan QC khusus perkara ini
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

    // Keterkaitan lintas tahapan
    var related = allCases.filter(function (x) {
      return x.noPerkara.trim() === c.noPerkara.trim() && x.id !== c.id;
    });
    var relContainer = document.getElementById('modalRelatedContainer');
    var relTags = document.getElementById('modalRelatedTags');
    if (related.length > 0) {
      relContainer.classList.remove('hidden');
      relTags.innerHTML = related.map(function (r) {
        var rm = STAGE_META[r.stage] || STAGE_META.Banding;
        return '<button type="button" data-open-id="' + escapeHtml(r.id) + '" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-white hover:bg-blue-100 text-navy-900 border border-blue-200 transition-colors cursor-pointer">' +
          '<span class="w-2 h-2 rounded-full" style="background-color:' + rm.color + '"></span>' +
          'Lihat Tahap ' + escapeHtml(r.stage) + ' (' + escapeHtml(r.status) + ')' +
        '</button>';
      }).join('');
    } else {
      relContainer.classList.add('hidden');
    }

    var steps = buildFullTimelineSteps(c);
    document.getElementById('modalTimeline').innerHTML = steps.map(function (s) {
      var dotCls = s.done ? 'bg-emerald-500' : 'bg-slate-300';
      var badgeCls = s.done ? 'text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md' : 'text-slate-400';
      var noteHtml = s.note ? '<p class="text-[11px] text-slate-500 mt-0.5 whitespace-pre-line">' + escapeHtml(s.note) + '</p>' : '';
      return '<div class="relative">' +
        '<span class="absolute -left-[31px] top-0.5 w-3.5 h-3.5 rounded-full border-2 border-white shadow-sm ' + dotCls + '"></span>' +
        '<div class="flex items-start justify-between gap-2">' +
          '<p class="text-xs font-bold text-navy-900">' + escapeHtml(s.title) + '</p>' +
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
            '<textarea rows="3" data-detail-key="' + f.key + '" placeholder="' + escapeHtml(f.placeholder || '') + '" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500">' + escapeHtml(val) + '</textarea>' +
          '</div>';
        }
        return '<div class="' + spanCls + '">' +
          '<label class="block text-[11px] font-semibold text-slate-600 mb-1">' + escapeHtml(f.label) + '</label>' +
          '<input type="text" data-detail-key="' + f.key + '" value="' + escapeHtml(val) + '" placeholder="' + escapeHtml(f.placeholder || '') + '" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500" />' +
        '</div>';
      }).join('');
      return '<div class="p-4 rounded-xl bg-slate-50/80 border border-slate-200/80 space-y-3">' +
        '<p class="text-xs font-bold text-navy-900">' + escapeHtml(sec.title) + '</p>' +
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

    // Hitung field ringkasan untuk kompatibilitas & mode lokal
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
        // Perbarui UI dari _sesudah (1 panggilan HTTP!)
        var sesudah = res && Array.isArray(res.sesudah) ? res.sesudah[0] : null;
        if (sesudah && sesudah.ok && sesudah.data && Array.isArray(sesudah.data.cases)) {
          allCases = sesudah.data.cases;
          lastSyncText = sesudah.data.lastSync || '';
          isPreviewOverride = false;
          populateYearSelectors();
          refreshDashboard();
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
          refreshDashboard();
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
      return '<div class="p-3 rounded-xl border border-slate-200 bg-white">' +
        '<span class="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold ' + meta.bgLight + ' ' + meta.textDark + '">' + escapeHtml(meta.shortLabel) + '</span>' +
        '<p class="text-xl font-extrabold text-navy-900 mt-1.5">' + s.total + '</p>' +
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
    document.getElementById('statusFilter').value = 'ALL';
    isPreviewOverride = true;
    lastSourceLabel = pendingImportFileName;
    populateYearSelectors();
    refreshDashboard();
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
          refreshDashboard();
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
        (active ? 'bg-navy-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200');
    });
    document.querySelectorAll('.admin-tab-pane').forEach(function (p) {
      p.classList.toggle('hidden', p.id !== 'atab-' + tabId);
    });
    if (tabId === 'users' && isAdmin()) loadAdminUsers();
    if (tabId === 'audit' && isAdmin()) loadAuditLogs();
  }

  function loadAdminServerInfo() {
    window.API.call('admin.info', {}, { silent: true })
      .then(function (info) {
        document.getElementById('adminSheetMeta').textContent =
          (info.spreadsheetName || 'Spreadsheet') + ' • Total ' + info.counts.total + ' perkara • Versi cache: ' + (info.cacheVersion || '-');
        var lnk = document.getElementById('adminSheetLink');
        lnk.href = info.spreadsheetUrl || '#';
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
            '<td class="py-2 px-3 font-bold text-navy-900">' + escapeHtml(u.username) + '</td>' +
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

  function loadAuditLogs() {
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
            '<td class="py-2 px-2.5 font-semibold text-navy-900">' + escapeHtml(l.username) + '</td>' +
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
        refreshDashboard();
        updateConnectionUI();
      }
    });

    // Ping warmup ringan bila Live Mode
    window.API.warmUp();

    // Muat data awal
    updateAuthUI();
    updateConnectionUI();
    loadData({ force: false });

    // Delegasi klik global aman (tanpa inline onclick string)
    document.body.addEventListener('click', function (e) {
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
      var cardStage = e.target.closest('[data-card-stage]');
      if (cardStage) {
        var st = cardStage.getAttribute('data-card-stage');
        activeStageFilter = activeStageFilter === st ? 'ALL' : st;
        refreshDashboard();
        document.getElementById('tableSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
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

    // Header actions
    document.getElementById('btnConnBadge').addEventListener('click', function () { openAdminModal('koneksi'); });
    document.getElementById('btnBannerSetup').addEventListener('click', function () { openAdminModal('koneksi'); });
    document.getElementById('btnOpenAdminPanel').addEventListener('click', function () { openAdminModal('koneksi'); });
    document.getElementById('btnPrint').addEventListener('click', function () { window.print(); });
    document.getElementById('btnExportCsv').addEventListener('click', exportFilteredCSV);
    document.getElementById('btnOpenLogin').addEventListener('click', openLoginModal);
    document.getElementById('btnAddCaseTop').addEventListener('click', function () { openCaseForm(null); });
    document.getElementById('btnAddCaseTable').addEventListener('click', function () { openCaseForm(null); });

    document.getElementById('btnRefresh').addEventListener('click', function () {
      isPreviewOverride = false;
      var opts = window.API.isLiveMode() ? { force: true, hardRefresh: isAdmin(), resetOverride: true } : { resetOverride: true };
      loadData(opts).then(function () {
        showToast(window.API.isLiveMode() ? 'Data disegarkan dari Google Sheets.' : 'Data preview dikembalikan ke bawaan.', 'success');
      });
    });

    document.getElementById('btnResetPreview').addEventListener('click', function () {
      isPreviewOverride = false;
      loadData({ force: false, resetOverride: true }).then(function () {
        showToast('Preview file Excel direset.', 'success');
      });
    });

    document.getElementById('btnLogout').addEventListener('click', function () {
      window.API.logout().then(function () {
        updateAuthUI();
        showToast('Anda telah keluar dari sesi Admin.', 'success');
      });
    });

    // Filter controls
    document.querySelectorAll('.stage-tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeStageFilter = btn.getAttribute('data-stage');
        refreshDashboard();
      });
    });
    document.getElementById('statusFilter').addEventListener('change', function (e) {
      activeStatusFilter = e.target.value;
      renderTable();
    });
    document.getElementById('searchInput').addEventListener('input', function (e) {
      searchQuery = e.target.value;
      renderTable();
    });
    document.getElementById('yearFilter').addEventListener('change', function (e) {
      activeYearFilter = e.target.value;
      var titleYear = activeYearFilter === 'ALL' ? activeTrendYear : activeYearFilter;
      document.getElementById('monthlyTrendTitle').textContent = 'Tren Perkara Masuk Bulanan Tahun ' + titleYear + ' (Jan–Des)';
      document.getElementById('monthlyTrendSubtitle').textContent = 'Berdasarkan tanggal pendaftaran/akta upaya hukum di tahun ' + titleYear;
      refreshDashboard();
    });
    document.getElementById('trendYearSelect').addEventListener('change', function (e) {
      activeTrendYear = Number(e.target.value);
      activeYearFilter = 'ALL';
      document.getElementById('yearFilter').value = 'ALL';
      document.getElementById('monthlyTrendTitle').textContent = 'Tren Perkara Masuk Bulanan Tahun ' + activeTrendYear + ' (Jan–Des)';
      document.getElementById('monthlyTrendSubtitle').textContent = 'Berdasarkan tanggal pendaftaran/akta upaya hukum di tahun ' + activeTrendYear;
      refreshDashboard();
    });

    // Doughnut toggle
    document.getElementById('btnDoughnutStatus').addEventListener('click', function () {
      doughnutMode = 'status';
      this.className = 'px-2.5 py-1 rounded-md bg-white text-navy-900 shadow-sm transition-all cursor-pointer';
      document.getElementById('btnDoughnutTahap').className = 'px-2.5 py-1 rounded-md text-slate-500 hover:text-navy-900 transition-all cursor-pointer';
      renderDoughnutChart(window.Analytics.computeMetrics(getCasesForYearFilter(), activeTrendYear));
    });
    document.getElementById('btnDoughnutTahap').addEventListener('click', function () {
      doughnutMode = 'stage';
      this.className = 'px-2.5 py-1 rounded-md bg-white text-navy-900 shadow-sm transition-all cursor-pointer';
      document.getElementById('btnDoughnutStatus').className = 'px-2.5 py-1 rounded-md text-slate-500 hover:text-navy-900 transition-all cursor-pointer';
      renderDoughnutChart(window.Analytics.computeMetrics(getCasesForYearFilter(), activeTrendYear));
    });

    // Upload Excel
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

    // Ganti Sandi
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

    // Tambah Admin Baru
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

    document.getElementById('btnRefreshAudit').addEventListener('click', loadAuditLogs);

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
      }
    });
  });
})();
