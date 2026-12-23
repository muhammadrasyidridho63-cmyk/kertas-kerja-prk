/**
 * sistem.js — Logika murni SYS-01 s.d. SYS-08 Kertas Kerja PRK (Frontend v3.7.0).
 *
 * SYS-01 Pencocokan TK1/SIPP (parser cetak_form + klasifikasi, read-only).
 * SYS-02 Validasi/normalisasi nomor perkara, varian TF/PU/KI, duplikat.
 * SYS-03 Status tahapan terkontrol + validasi tonggak wajib.
 * SYS-04 Aturan selesai Eksekusi (penetapan saja tidak otomatis selesai).
 * SYS-05 QC kelengkapan pemohon dan lintas tahapan + ekspor CSV QC.
 * SYS-06 Label cakupan dan definisi tahun (register/buku/beban/arsip).
 * SYS-07 Aging Dalam Proses + checklist per tahapan (ambang internal).
 * SYS-08 Sumber verifikasi, riwayat per perkara, diff impor, snapshot.
 *
 * Berkas ini tidak menyentuh DOM, jaringan, atau API tulis. Di browser ia
 * menjadi window.Sistem; di Node ia diekspor lewat module.exports agar
 * logikanya bisa dites tanpa DOM (lihat folder tes/ pada paket rilis).
 */
(function (global) {
  'use strict';

  var TAHAPAN = ['Banding', 'Kasasi', 'PK', 'Eksekusi'];
  var URUTAN_TAHAPAN = { Banding: 1, Kasasi: 2, PK: 3, Eksekusi: 4 };
  var PETA_TAHAPAN_TK1 = { 'Peninjauan Kembali': 'PK' };

  // ---------------------------------------------------------------------
  // Util dasar
  // ---------------------------------------------------------------------
  function teks(val) {
    return String(val === null || val === undefined ? '' : val).trim();
  }
  function adaNilai(val) {
    var s = teks(val);
    return s !== '' && s !== '-';
  }
  // Kunci pencocokan nomor: huruf besar, semua spasi dibuang.
  // Sama persis dengan norm_case pada pencocokan.py yang sudah terverifikasi.
  function kunciNomor(val) {
    return teks(val).replace(/\s+/g, '').toUpperCase();
  }
  function rapikanSpasi(val) {
    return teks(val).replace(/\s+/g, ' ');
  }

  // Tanggal dari sel Excel bisa berupa Date, serial Excel, ISO, atau
  // teks DD/MM/YYYY. Hasil selalu ISO YYYY-MM-DD atau '' bila tidak dikenal.
  function tanggalIso(val) {
    if (val === null || val === undefined || val === '' || val === '-') return '';
    if (val instanceof Date && !isNaN(val.getTime())) {
      return val.getUTCFullYear() + '-' + pad2(val.getUTCMonth() + 1) + '-' + pad2(val.getUTCDate());
    }
    if (typeof val === 'number' && val > 20000 && val < 80000) {
      var d = new Date(Date.UTC(1899, 11, 30) + Math.round(val) * 86400000);
      return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
    }
    var s = teks(val);
    var m = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) return m[1] + '-' + pad2(Number(m[2])) + '-' + pad2(Number(m[3]));
    m = s.match(/(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
    if (m) return m[3] + '-' + pad2(Number(m[2])) + '-' + pad2(Number(m[1]));
    return '';
  }
  function pad2(n) { return String(n).padStart(2, '0'); }
  // Validasi kalender sungguhan untuk tonggak wajib (SYS-03) dan derivasi
  // penetapan (SYS-04): 2026-02-30 / 2026-13-01 ditolak. Dibatasi ke
  // fungsi ini saja; tanggalIso() tetap menormalkan format lama apa adanya
  // agar jalur baca lain tidak menolak tanggal lama yang sah.
  function tanggalValid(val) {
    var iso = tanggalIso(val);
    var m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return false;
    var d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    return d.getUTCFullYear() === Number(m[1]) &&
      d.getUTCMonth() === Number(m[2]) - 1 &&
      d.getUTCDate() === Number(m[3]);
  }

  // ---------------------------------------------------------------------
  // SYS-02: normalisasi nomor perkara (usulan, bukan ubah diam-diam)
  // ---------------------------------------------------------------------
  // Nomor KI khusus (mis. 009/VII/KI.Prov.SUMSEL-PS-A/2025) dan nomor lama
  // (mis. 41/G/2017/PTUN-PLG) tidak boleh diubah paksa: untuk nomor KI,
  // kapitalisasi unsur resmi dipertahankan, hanya spasi yang dirapikan.
  function apakahNomorKiKhusus(val) {
    var s = teks(val).toUpperCase();
    return s.indexOf('KI.') !== -1 || s.indexOf('/KI/') !== -1 || s.indexOf('KI-PROV') !== -1;
  }
  function usulanNormalisasiNomor(val) {
    var s = rapikanSpasi(val).replace(/\s*\/\s*/g, '/');
    if (!s) return '';
    if (apakahNomorKiKhusus(s)) return s;
    return s.toUpperCase();
  }

  // Unsur TF/PU/KI sebagai segmen tersendiri di antara garis miring.
  function kunciTanpaUnsurVarian(val) {
    return kunciNomor(val).split('/').filter(function (seg) {
      return seg !== 'TF' && seg !== 'PU' && seg !== 'KI';
    }).join('/');
  }
  function punyaUnsurVarian(val) {
    return kunciNomor(val).split('/').some(function (seg) {
      return seg === 'TF' || seg === 'PU' || seg === 'KI';
    });
  }
  // Cari nomor lain yang hanya berbeda unsur TF/PU/KI (salah satu arah).
  // daftar: array string nomor atau array objek {noPerkara,...}.
  function cariVarianTf(nomor, daftar) {
    var kunci = kunciNomor(nomor);
    var kunciPolos = kunciTanpaUnsurVarian(nomor);
    if (!kunci) return [];
    return (daftar || []).filter(function (item) {
      var lain = typeof item === 'string' ? item : (item && item.noPerkara);
      if (!lain) return false;
      var kLain = kunciNomor(lain);
      if (kLain === kunci) return false; // sama persis bukan varian
      return kunciTanpaUnsurVarian(lain) === kunciPolos &&
        (punyaUnsurVarian(nomor) || punyaUnsurVarian(lain));
    });
  }

  function normalisasiPemohon(val) {
    return teks(val).toLowerCase().replace(/\s+/g, ' ');
  }
  // Periksa duplikat terhadap baris dasbor yang ada.
  // - persis: nomor+tahapan+pemohon+nomor upaya sama -> cegah simpan.
  // - tahapanSama: nomor+tahapan sama tetapi pemohon/upaya berbeda
  //   (mis. baris pencabutan kedua yang sah) -> peringatan keras.
  function periksaDuplikat(kandidat, daftar, abaikanId) {
    var kunci = kunciNomor(kandidat.noPerkara);
    var hasil = { persis: [], tahapanSama: [] };
    (daftar || []).forEach(function (c) {
      if (!c || c.stage !== kandidat.stage) return;
      if (abaikanId && c.id === abaikanId) return;
      if (kunciNomor(c.noPerkara) !== kunci) return;
      var pemohonSama = normalisasiPemohon(c.pemohon) === normalisasiPemohon(kandidat.pemohon);
      var upayaSama = kunciNomor(c.noUpaya) === kunciNomor(kandidat.noUpaya);
      // Pemohon kosong/'-' tidak cukup kuat untuk mencegah simpan (50 baris
      // snapshot pemohonnya kosong): turun jadi peringatan keras agar baris
      // pencabutan sah kedua tetap bisa disimpan setelah konfirmasi.
      var pemohonTerisi = adaNilai(c.pemohon) && adaNilai(kandidat.pemohon);
      if (pemohonSama && upayaSama && pemohonTerisi) hasil.persis.push(c);
      else hasil.tahapanSama.push(c);
    });
    return hasil;
  }

  // ---------------------------------------------------------------------
  // SYS-03: status tahapan terkontrol
  // Daftar dari status yang benar-benar dipakai snapshot dasbor
  // 2026-12-23 14.18 WIB + status turunan yang ada di kode frontend
  // (excel-parser.js / app.js) + Pencabutan Perkara Banding/PK mengikuti
  // pola Pencabutan Perkara Kasasi yang ada di snapshot (tanpa tonggak
  // wajib baru: pencabutan tidak selalu melewati putusan/pemberitahuan).
  // Nilai lama di luar daftar tidak dibuang:
  // opsiStatus() menambahkannya sebagai opsi "nilai lama" terpilih.
  // ---------------------------------------------------------------------
  var STATUS_TERKONTROL = {
    Banding: [
      'Pernyataan Banding',
      'Memori / Kontra Memori',
      'Inzage',
      'Berkas Dikirim ke PT.TUN',
      'Sudah Putus (Menunggu Berkas Kembali)',
      'Berkas Kembali dari PT.TUN',
      'Pemberitahuan Putusan Banding',
      'Pencabutan Perkara Banding',
    ],
    Kasasi: [
      'Pernyataan Kasasi',
      'Memori / Kontra Memori',
      'Berkas Dikirim ke MA',
      'Sudah Putus (Menunggu Berkas Kembali)',
      'Berkas Kembali dari MA',
      'Pemberitahuan Putusan Kasasi',
      'Pencabutan Perkara Kasasi',
    ],
    PK: [
      'Pernyataan PK',
      'Memori / Kontra Memori',
      'Berkas Dikirim ke MA',
      'Sudah Putus (Menunggu Berkas Kembali)',
      'Berkas Kembali dari MA',
      'Pemberitahuan Putusan PK',
      'Pemberitahuan & Arsip PK',
      'Pencabutan Perkara PK',
    ],
    Eksekusi: [
      'Permohonan Eksekusi',
      'Penetapan Eksekusi',
      'Dalam Proses',
      'Selesai',
    ],
  };

  // Ejaan lama yang dipetakan untuk pencocokan/tampilan pemetaan saja.
  // Data lama tidak diubah otomatis karenanya.
  var ALIAS_STATUS = {
    'Pemberitahuan Putus Kasasi': 'Pemberitahuan Putusan Kasasi',
    'Pemberitahuan Putus Banding': 'Pemberitahuan Putusan Banding',
    'Pemberitahuan Putus PK': 'Pemberitahuan Putusan PK',
  };
  function normalisasiStatus(val) {
    var s = rapikanSpasi(val);
    return ALIAS_STATUS[s] || s;
  }
  function apakahStatusTerkontrol(stage, val) {
    var s = rapikanSpasi(val);
    return (STATUS_TERKONTROL[stage] || []).indexOf(s) !== -1;
  }
  // Opsi <select> status: daftar terkontrol + nilai lama (legacy) bila ada.
  function opsiStatus(stage, nilaiSaatIni) {
    var daftar = (STATUS_TERKONTROL[stage] || []).slice();
    var nilai = rapikanSpasi(nilaiSaatIni);
    var opsi = daftar.map(function (s) {
      return { nilai: s, label: s, terpilih: s === nilai, lama: false };
    });
    if (nilai && daftar.indexOf(nilai) === -1) {
      opsi.unshift({
        nilai: nilai,
        label: nilai + ' (nilai lama)',
        terpilih: true,
        lama: true,
      });
    }
    return opsi;
  }

  // Validasi tonggak wajib. detail berisi tanggal yang sudah terparse
  // (ISO atau '-'): tglPutusan, tglPemberitahuanPutusan, tglKirimBerkas.
  // Mengembalikan array pesan Bahasa Indonesia; kosong berarti lolos.
  function validasiTonggak(stage, statusAsli, detail) {
    var d = detail || {};
    var status = normalisasiStatus(statusAsli);
    var pesan = [];
    var label = stage === 'PK' ? 'PK' : stage;
    if (/^Pemberitahuan/.test(status)) {
      if (!tanggalValid(d.tglPutusan)) {
        pesan.push('Status "' + status + '" memerlukan Tanggal Putusan ' + label +
          '. Isi tanggal putusan terlebih dahulu sebelum menyimpan.');
      }
      if (!tanggalValid(d.tglPemberitahuanPutusan)) {
        pesan.push('Status "' + status + '" memerlukan Tanggal Pemberitahuan Putusan ' + label +
          '. Isi tanggal pemberitahuan putusan terlebih dahulu sebelum menyimpan.');
      }
    }
    if (/^Berkas Dikirim/.test(status) && !tanggalValid(d.tglKirimBerkas)) {
      pesan.push('Status "' + status + '" memerlukan Tanggal Pengiriman Berkas ' + label +
        '. Isi tanggal kirim berkas terlebih dahulu sebelum menyimpan.');
    }
    if (/^Sudah Putus \(Menunggu Berkas Kembali\)/.test(status) && !tanggalValid(d.tglPutusan)) {
      pesan.push('Status "' + status + '" memerlukan Tanggal Putusan ' + label +
        '. Isi tanggal putusan terlebih dahulu sebelum menyimpan.');
    }
    return pesan;
  }

  // ---------------------------------------------------------------------
  // SYS-04: aturan selesai Eksekusi
  // Tanggal penetapan saja TIDAK membuat Eksekusi Putus/Selesai. Selesai
  // hanya bila status akhir eksplisit memakai istilah selesai terkontrol.
  // ---------------------------------------------------------------------
  function apakahStatusSelesaiEksekusi(val) {
    var s = rapikanSpasi(val).toLowerCase();
    if (!s) return false;
    if (/^belum\b/.test(s) || s.indexOf('belum selesai') !== -1) return false;
    return s === 'selesai' ||
      s.indexOf('selesai ') === 0 ||
      s.indexOf('selesai(') === 0 ||
      s === 'eksekusi selesai' ||
      s.indexOf('menyatakan selesai') !== -1;
  }
  // Turunkan status ringkas + tahap rinci Eksekusi dari status asli dan
  // tanggal penetapan/permohonan. Penetapan ada tetapi belum selesai ->
  // Dalam Proses dengan tahap rinci "Penetapan Eksekusi".
  function turunkanEksekusi(statusAsli, tglPenetapan, tglPermohonan) {
    var asli = rapikanSpasi(statusAsli);
    if (apakahStatusSelesaiEksekusi(asli)) {
      return { status: 'Putus / Selesai', tahap: asli || 'Selesai', selesai: true };
    }
    var tahap = asli;
    if (!tahap || tahap === 'Dalam Proses') {
      if (tanggalValid(tglPenetapan)) tahap = 'Penetapan Eksekusi';
      else if (tanggalValid(tglPermohonan)) tahap = 'Permohonan Eksekusi';
      else tahap = 'Dalam Proses';
    }
    return { status: 'Dalam Proses', tahap: tahap, selesai: false };
  }
  // Status ringkas efektif satu baris dasbor. Untuk Eksekusi, status
  // asli/tahap eksplisit menentukan; baris lain mengikuti status tersimpan.
  function statusRingkasEfektif(c) {
    if (!c) return '';
    if (c.stage !== 'Eksekusi') return c.status || '';
    var det = c.detail || {};
    // Status asli eksplisit menentukan; tahap lama hanya dipakai bila
    // statusAsli kosong, agar tahap "Selesai" hasil derivasi lama tidak
    // mengalahkan statusAsli "Penetapan Eksekusi" yang eksplisit.
    var asli = adaNilai(det.statusAsli) ? det.statusAsli : c.tahap;
    return apakahStatusSelesaiEksekusi(asli) ? 'Putus / Selesai' : 'Dalam Proses';
  }
  function apakahSelesaiEfektif(c) {
    return statusRingkasEfektif(c) === 'Putus / Selesai';
  }
  // Terapkan SYS-04 pada baris masuk (dari backend/impor) tanpa mengubah
  // data sumber: mengembalikan salinan baris Eksekusi yang status/tahapnya
  // diselaraskan; baris lain diteruskan apa adanya.
  function terapkanAturanEksekusi(daftar) {
    return (daftar || []).map(function (c) {
      if (!c || c.stage !== 'Eksekusi') return c;
      var det = c.detail || {};
      var asli = adaNilai(det.statusAsli) ? det.statusAsli : '';
      var hasil = turunkanEksekusi(
        asli || (apakahStatusSelesaiEksekusi(c.tahap) ? c.tahap : ''),
        det.tglPenetapan || c.kirim,
        det.tglPermohonan || c.daftar
      );
      if (hasil.status === c.status && hasil.tahap === c.tahap) return c;
      var salinan = {};
      Object.keys(c).forEach(function (k) { salinan[k] = c[k]; });
      salinan.status = hasil.status;
      // Tahap rinci lama yang informatif dipertahankan bila belum selesai
      // dan bukan sekadar label "Selesai" hasil derivasi lama.
      if (!hasil.selesai && adaNilai(c.tahap) && !apakahStatusSelesaiEksekusi(c.tahap)) {
        salinan.tahap = c.tahap;
      } else {
        salinan.tahap = hasil.tahap;
      }
      if (!hasil.selesai) salinan.putus = '-';
      return salinan;
    });
  }

  // ---------------------------------------------------------------------
  // SYS-01: parser TK1 format cetak_form + pencocokan
  // Satu perkara menempati beberapa baris fisik (para pihak); kolom lain
  // hanya terisi pada baris pertama perkara. Nama para pihak TIDAK
  // disimpan ke hasil parse (privasi + tidak dibutuhkan pencocokan).
  // ---------------------------------------------------------------------
  var HEADER_TK1 = ['No', 'Nomor Perkara', 'Tanggal Register', 'Klasifikasi Perkara',
    'Para Pihak', 'Tahapan', 'Status Perkara', 'Lama Proses', 'Link'];

  function parseTk1Rows(rows) {
    if (!Array.isArray(rows) || rows.length === 0) {
      throw new Error('File TK1 kosong atau tidak terbaca.');
    }
    var idxHeader = -1;
    var kolom = {};
    for (var r = 0; r < Math.min(rows.length, 10); r++) {
      var baris = rows[r] || [];
      var peta = {};
      baris.forEach(function (sel, i) { peta[rapikanSpasi(sel)] = i; });
      if (peta['Nomor Perkara'] !== undefined && peta['Tahapan'] !== undefined &&
          peta['Status Perkara'] !== undefined) {
        idxHeader = r;
        kolom = peta;
        break;
      }
    }
    if (idxHeader === -1) {
      throw new Error('Format TK1 tidak dikenali: header "Nomor Perkara | Tanggal Register | ' +
        'Klasifikasi Perkara | Para Pihak | Tahapan | Status Perkara" tidak ditemukan. ' +
        'Pastikan file adalah ekspor cetak_form SIPP/TK1.');
    }
    function sel(row, nama) {
      var i = kolom[nama];
      return i === undefined ? '' : row[i];
    }
    var records = [];
    for (var i = idxHeader + 1; i < rows.length; i++) {
      var row = rows[i] || [];
      var nomor = teks(sel(row, 'Nomor Perkara'));
      if (!nomor) continue; // baris lanjutan para pihak
      var tglRegister = tanggalIso(sel(row, 'Tanggal Register'));
      var tahapanTk1 = rapikanSpasi(sel(row, 'Tahapan'));
      records.push({
        nomorPerkara: nomor,
        kunci: kunciNomor(nomor),
        tglRegister: tglRegister,
        tahunRegister: tglRegister ? Number(tglRegister.slice(0, 4)) : null,
        klasifikasi: rapikanSpasi(sel(row, 'Klasifikasi Perkara')),
        tahapanTk1: tahapanTk1,
        tahapanNormal: PETA_TAHAPAN_TK1[tahapanTk1] || tahapanTk1,
        statusTk1: rapikanSpasi(sel(row, 'Status Perkara')),
        lamaProses: teks(sel(row, 'Lama Proses')),
      });
    }
    return records;
  }

  // Pemetaan status TK1 -> status asli dasbor pada tahapan yang sama yang
  // dinyatakan SELARAS (keputusan pencocokan terkoreksi 2026-12-23 14.18).
  // Di luar pemetaan ini dan status yang sama persis, status rinci pada
  // tahapan yang sama dinyatakan "perlu dicek". Jangan hardcode nomor.
  var PEMETAAN_STATUS_SELARAS = {
    Banding: {
      'Pemberitahuan Putusan Banding': 'Pemberitahuan Putusan Banding',
      'Pengiriman Berkas Banding': 'Berkas Dikirim ke PT.TUN',
      'Penerimaan Kontra Memori Banding': 'Memori / Kontra Memori',
      'Penyerahan Memori Banding': 'Memori / Kontra Memori',
      'Penyerahan Kontra Memori Banding': 'Memori / Kontra Memori',
    },
    Kasasi: {
      'Pemberitahuan Putus Kasasi': 'Pemberitahuan Putusan Kasasi',
      'Pemberitahuan Putusan Kasasi': 'Pemberitahuan Putusan Kasasi',
      'Pengiriman Berkas Kasasi': 'Berkas Dikirim ke MA',
      'Penyerahan Memori Kasasi': 'Memori / Kontra Memori',
      'Penyerahan Kontra Memori Kasasi': 'Memori / Kontra Memori',
    },
    PK: {
      'Pemberitahuan Putusan PK': 'Pemberitahuan Putusan PK',
      'Pengiriman Berkas PK': 'Berkas Dikirim ke MA',
    },
    Eksekusi: {},
  };
  function apakahStatusSelaras(tahapan, statusTk1, statusAsliDasbor) {
    var tk = rapikanSpasi(statusTk1);
    var db = rapikanSpasi(statusAsliDasbor);
    if (!tk || !db) return false;
    var peta = PEMETAAN_STATUS_SELARAS[tahapan] || {};
    if (peta[tk] === db) return true;
    return normalisasiStatus(tk) === normalisasiStatus(db);
  }

  function statusAsliBaris(c) {
    var det = (c && c.detail) || {};
    return rapikanSpasi(c && c.tahap) || rapikanSpasi(det.statusAsli);
  }
  // Baris tahapan terakhir: tanggal daftar paling akhir; seri diurut
  // Banding < Kasasi < PK < Eksekusi, lalu urutan baris asal.
  function barisTerakhirDasbor(daftar) {
    var terbaik = null;
    (daftar || []).forEach(function (c, idx) {
      var kunci = [tanggalIso(c.daftar), URUTAN_TAHAPAN[c.stage] || 0, idx];
      if (!terbaik || kunci[0] > terbaik.kunci[0] ||
          (kunci[0] === terbaik.kunci[0] && (kunci[1] > terbaik.kunci[1] ||
            (kunci[1] === terbaik.kunci[1] && kunci[2] > terbaik.kunci[2])))) {
        terbaik = { baris: c, kunci: kunci };
      }
    });
    return terbaik ? terbaik.baris : null;
  }

  var KATEGORI = {
    COCOK: 'Cocok tahapan terakhir',
    BELUM_ADA: 'Belum ada di dasbor',
    ARSIP: 'Arsip pra-2025',
    LUAR_CAKUPAN: 'Di luar cakupan dasbor',
    LEBIH_LANJUT: 'Dasbor sudah lebih lanjut',
    BELUM_NAIK: 'Dasbor belum mencatat kenaikan tahapan',
    BEDA_JALUR: 'Beda jalur tahapan',
    ADA_RIWAYAT: 'Ada riwayat di dasbor',
  };
  var SUBSTATUS = {
    SELARAS: 'Status rinci selaras',
    PERLU_DICEK: 'Status rinci perlu dicek',
  };

  function apakahArsipPra2025(tk) {
    return tk.tahunRegister !== null && tk.tahunRegister < 2025 &&
      TAHAPAN.indexOf(tk.tahapanNormal) !== -1 &&
      /pemberitahuan putus|pencabutan/i.test(tk.statusTk1);
  }

  function klasifikasikan(tk, barisDasbor) {
    var dalamCakupan = TAHAPAN.indexOf(tk.tahapanNormal) !== -1;
    if (!barisDasbor || barisDasbor.length === 0) {
      if (!dalamCakupan) {
        return { kategori: KATEGORI.LUAR_CAKUPAN,
          catatan: 'Posisi TK1 bukan Banding/Kasasi/PK/Eksekusi dan nomornya tidak mempunyai riwayat baris tahapan di dasbor.' };
      }
      if (apakahArsipPra2025(tk)) {
        return { kategori: KATEGORI.ARSIP,
          catatan: 'Register sebelum 2025, sudah pemberitahuan putusan/pencabutan, dan belum ada di dasbor: arsip pra-2025 di luar cakupan statistik utama (keputusan Raihan 2026-12-23).' };
      }
      return { kategori: KATEGORI.BELUM_ADA,
        catatan: 'TK1 sudah pada tahapan upaya hukum/eksekusi, tetapi nomornya tidak ditemukan di dasbor.' };
    }
    var terakhir = barisTerakhirDasbor(barisDasbor);
    var samaTahapan = barisDasbor.filter(function (c) { return c.stage === tk.tahapanNormal; });
    if (dalamCakupan && samaTahapan.length && terakhir.stage === tk.tahapanNormal) {
      return { kategori: KATEGORI.COCOK,
        catatan: 'Tahapan TK1 sama dengan baris tahapan terakhir di dasbor; status rinci dibandingkan terpisah.' };
    }
    if (dalamCakupan && samaTahapan.length) {
      return { kategori: KATEGORI.LEBIH_LANJUT,
        catatan: 'Tahapan TK1 ada di dasbor, tetapi dasbor mempunyai baris tahapan yang lebih baru/lebih lanjut.' };
    }
    if (dalamCakupan) {
      if ((URUTAN_TAHAPAN[terakhir.stage] || 0) < (URUTAN_TAHAPAN[tk.tahapanNormal] || 0)) {
        return { kategori: KATEGORI.BELUM_NAIK,
          catatan: 'Baris terakhir dasbor masih pada tahapan sebelum posisi TK1.' };
      }
      return { kategori: KATEGORI.BEDA_JALUR,
        catatan: 'Nomor ada di dasbor, tetapi tahapan TK1 tidak ditemukan dan baris terakhir dasbor berbeda.' };
    }
    return { kategori: KATEGORI.ADA_RIWAYAT,
      catatan: 'Posisi TK1 saat ini di luar Banding/Kasasi/PK/Eksekusi, tetapi nomornya mempunyai riwayat baris tahapan di dasbor.' };
  }

  // Pencocokan penuh read-only. tkRecords dari parseTk1Rows; allCases
  // baris tahapan dasbor terstruktur. Tidak menulis apa pun.
  function cocokkanTk1(tkRecords, allCases) {
    var perNomor = {};
    (allCases || []).forEach(function (c) {
      var k = kunciNomor(c.noPerkara);
      if (!k) return;
      if (!perNomor[k]) perNomor[k] = [];
      perNomor[k].push(c);
    });
    var kunciTk = {};
    tkRecords.forEach(function (tk) { kunciTk[tk.kunci] = true; });

    var hasil = tkRecords.map(function (tk) {
      var baris = perNomor[tk.kunci] || [];
      var klas = klasifikasikan(tk, baris);
      var terakhir = baris.length ? barisTerakhirDasbor(baris) : null;
      var sama = baris.filter(function (c) { return c.stage === tk.tahapanNormal; });
      var samaTerakhir = sama.length ? barisTerakhirDasbor(sama) : null;
      var substatus = '';
      if (klas.kategori === KATEGORI.COCOK && samaTerakhir) {
        substatus = apakahStatusSelaras(tk.tahapanNormal, tk.statusTk1, statusAsliBaris(samaTerakhir))
          ? SUBSTATUS.SELARAS : SUBSTATUS.PERLU_DICEK;
      }
      // Varian TF/PU/KI selalu dilaporkan terhadap nomor dasbor lain yang
      // berbeda, juga bila nomor persisnya ada (kategori utama tidak berubah).
      var varian = cariVarianTf(tk.nomorPerkara, allCases || []);
      return {
        nomorPerkara: tk.nomorPerkara,
        tglRegister: tk.tglRegister,
        klasifikasi: tk.klasifikasi,
        tahapanTk1: tk.tahapanTk1,
        tahapanNormal: tk.tahapanNormal,
        statusTk1: tk.statusTk1,
        kategori: klas.kategori,
        substatus: substatus,
        catatan: klas.catatan,
        jumlahBarisDasbor: baris.length,
        tahapanTerakhirDasbor: terakhir ? terakhir.stage : '',
        statusTerakhirDasbor: terakhir ? statusRingkasEfektif(terakhir) : '',
        statusAsliTerakhirDasbor: terakhir ? statusAsliBaris(terakhir) : '',
        statusAsliTahapanSama: samaTerakhir ? statusAsliBaris(samaTerakhir) : '',
        varianTf: varian.map(function (c) { return c.noPerkara; }),
      };
    });

    var dasborDiLuarTk1 = Object.keys(perNomor).filter(function (k) {
      return !kunciTk[k];
    }).map(function (k) {
      var baris = perNomor[k];
      var terakhir = barisTerakhirDasbor(baris);
      return {
        nomorPerkara: terakhir.noPerkara,
        jumlahBarisDasbor: baris.length,
        tahapanTerakhirDasbor: terakhir.stage,
        statusTerakhirDasbor: statusRingkasEfektif(terakhir),
        statusAsliTerakhirDasbor: statusAsliBaris(terakhir),
      };
    }).sort(function (a, b) { return a.nomorPerkara.localeCompare(b.nomorPerkara); });

    var ringkasan = {
      totalTk1: hasil.length,
      totalBarisDasbor: (allCases || []).length,
      cocokTahapanTerakhir: 0,
      statusSelaras: 0,
      statusPerluDicek: 0,
      arsipPra2025: 0,
      belumAdaDiDasbor: 0,
      diLuarCakupan: 0,
      dasborLebihLanjut: 0,
      dasborBelumNaik: 0,
      bedaJalur: 0,
      adaRiwayat: 0,
      nomorDasborDiLuarTk1: dasborDiLuarTk1.length,
      varianTf: 0,
    };
    hasil.forEach(function (h) {
      if (h.kategori === KATEGORI.COCOK) ringkasan.cocokTahapanTerakhir += 1;
      else if (h.kategori === KATEGORI.ARSIP) ringkasan.arsipPra2025 += 1;
      else if (h.kategori === KATEGORI.BELUM_ADA) ringkasan.belumAdaDiDasbor += 1;
      else if (h.kategori === KATEGORI.LUAR_CAKUPAN) ringkasan.diLuarCakupan += 1;
      else if (h.kategori === KATEGORI.LEBIH_LANJUT) ringkasan.dasborLebihLanjut += 1;
      else if (h.kategori === KATEGORI.BELUM_NAIK) ringkasan.dasborBelumNaik += 1;
      else if (h.kategori === KATEGORI.BEDA_JALUR) ringkasan.bedaJalur += 1;
      else if (h.kategori === KATEGORI.ADA_RIWAYAT) ringkasan.adaRiwayat += 1;
      if (h.substatus === SUBSTATUS.SELARAS) ringkasan.statusSelaras += 1;
      if (h.substatus === SUBSTATUS.PERLU_DICEK) ringkasan.statusPerluDicek += 1;
      if (h.varianTf.length) ringkasan.varianTf += 1;
    });
    ringkasan.arsipAtauBelumAda = ringkasan.arsipPra2025 + ringkasan.belumAdaDiDasbor;

    return { hasil: hasil, dasborDiLuarTk1: dasborDiLuarTk1, ringkasan: ringkasan };
  }

  // CSV hasil pencocokan. Sengaja TANPA nama para pihak/pemohon.
  function buatCsvPencocokan(hasilPencocokan) {
    function q(v) {
      var s = String(v === null || v === undefined ? '' : v);
      // Netralkan formula injection: sel yang diawali = + - @ (setelah
      // spasi) diberi apostrof agar spreadsheet tidak menjalankannya.
      if (/^[ \t\r\n\uFEFF]*[=+\-@]/.test(s)) s = "'" + s;
      return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }
    var baris = [[
      'Nomor Perkara', 'Tgl Register TK1', 'Klasifikasi', 'Tahapan TK1',
      'Status TK1', 'Kategori', 'Substatus Status Rinci',
      'Tahapan Terakhir Dasbor', 'Status Asli Dasbor (Tahapan Sama)',
      'Status Ringkas Dasbor', 'Jumlah Baris Dasbor', 'Varian TF/PU/KI', 'Catatan',
    ].join(';')];
    (hasilPencocokan.hasil || []).forEach(function (h) {
      baris.push([
        h.nomorPerkara, h.tglRegister, h.klasifikasi, h.tahapanTk1, h.statusTk1,
        h.kategori, h.substatus, h.tahapanTerakhirDasbor,
        h.statusAsliTahapanSama || h.statusAsliTerakhirDasbor,
        h.statusTerakhirDasbor, h.jumlahBarisDasbor,
        (h.varianTf || []).join(', '), h.catatan,
      ].map(q).join(';'));
    });
    (hasilPencocokan.dasborDiLuarTk1 || []).forEach(function (d) {
      baris.push([
        d.nomorPerkara, '', '', '', '', 'Nomor dasbor di luar TK1', '',
        d.tahapanTerakhirDasbor, d.statusAsliTerakhirDasbor,
        d.statusTerakhirDasbor, d.jumlahBarisDasbor, '',
        'Nomor ada di dasbor tetapi tidak ada pada file TK1.',
      ].map(q).join(';'));
    });
    return baris.join('\r\n');
  }

  // ---------------------------------------------------------------------
  // SYS-02/03 untuk impor Excel: peringatan (bukan ubah otomatis).
  // Mengembalikan daftar pesan; pemanggil menampilkan + minta konfirmasi
  // sebelum sinkronisasi. Nomor/status file tidak diubah di sini.
  // ---------------------------------------------------------------------
  function periksaImpor(casesImpor, allCases) {
    var pesan = [];
    var terlihat = {};
    (casesImpor || []).forEach(function (c) {
      var usulan = usulanNormalisasiNomor(c.noPerkara);
      if (usulan && usulan !== teks(c.noPerkara)) {
        pesan.push('Usulan normalisasi nomor (' + c.stage + '): "' + teks(c.noPerkara) +
          '" menjadi "' + usulan + '". Nomor file tidak diubah otomatis; periksa sebelum sinkronisasi.');
      }
      var varian = cariVarianTf(c.noPerkara, allCases || []);
      if (varian.length) {
        pesan.push('Peringatan varian TF/PU/KI (' + c.stage + '): nomor impor "' + c.noPerkara +
          '" mirip dengan nomor dasbor "' + varian[0].noPerkara +
          '" yang hanya berbeda unsur TF/PU/KI. Pastikan bukan perkara yang sama.');
      }
      var kunciBaris = kunciNomor(c.noPerkara) + '|' + c.stage;
      if (terlihat[kunciBaris]) {
        pesan.push('Nomor ganda dalam file impor pada tahapan sama: "' + c.noPerkara +
          '" (' + c.stage + ') muncul lebih dari sekali. Periksa pemohon/nomor upaya sebelum sinkronisasi.');
      }
      terlihat[kunciBaris] = true;
      var det = c.detail || {};
      validasiTonggak(c.stage, det.statusAsli || c.tahap, {
        tglPutusan: det.tglPutusan || c.putus,
        tglPemberitahuanPutusan: det.tglPemberitahuanPutusan,
        tglKirimBerkas: det.tglKirimBerkas || c.kirim,
      }).forEach(function (p) {
        pesan.push('Tonggak belum lengkap (' + c.stage + ' ' + c.noPerkara + '): ' + p);
      });
    });
    return pesan;
  }

  // ---------------------------------------------------------------------
  // Util bersama SYS-05 s.d. SYS-08
  // ---------------------------------------------------------------------
  var NAMA_BULAN_ID = {
    januari: 1, februari: 2, maret: 3, april: 4, mei: 5, juni: 6,
    juli: 7, agustus: 8, september: 9, oktober: 10, november: 11, desember: 12,
  };
  // Ambil SEMUA tanggal yang terbaca dari satu nilai sel: ISO, DD/MM/YYYY,
  // dan teks Indonesia "16 September 2026" (termasuk multi-baris dan
  // penulisan rapat "17 September2026"). Hanya tanggal kalender sah.
  function semuaTanggalIso(val) {
    var s = teks(val);
    if (!s || s === '-') return [];
    var hasil = [];
    var m;
    var reIso = /(\d{4})-(\d{1,2})-(\d{1,2})/g;
    while ((m = reIso.exec(s)) !== null) {
      var iso = m[1] + '-' + pad2(Number(m[2])) + '-' + pad2(Number(m[3]));
      if (tanggalValid(iso)) hasil.push(iso);
    }
    var reId = /(\d{1,2})\s*(Januari|Februari|Maret|April|Mei|Juni|Juli|Agustus|September|Oktober|November|Desember)\s*(\d{4})/gi;
    while ((m = reId.exec(s)) !== null) {
      var isoId = m[3] + '-' + pad2(NAMA_BULAN_ID[m[2].toLowerCase()]) + '-' + pad2(Number(m[1]));
      if (tanggalValid(isoId)) hasil.push(isoId);
    }
    if (!hasil.length) {
      var reSlash = /(\d{1,2})[/-](\d{1,2})[/-](\d{4})/g;
      while ((m = reSlash.exec(s)) !== null) {
        var isoSlash = m[3] + '-' + pad2(Number(m[2])) + '-' + pad2(Number(m[1]));
        if (tanggalValid(isoSlash)) hasil.push(isoSlash);
      }
    }
    return hasil.sort();
  }
  function tanggalTerakhirNilai(val) {
    var daftar = semuaTanggalIso(val);
    return daftar.length ? daftar[daftar.length - 1] : '';
  }
  function selisihHariIso(dariIso, sampaiIso) {
    if (!tanggalValid(dariIso) || !tanggalValid(sampaiIso)) return null;
    var a = dariIso.split('-').map(Number);
    var b = sampaiIso.split('-').map(Number);
    return Math.round((Date.UTC(b[0], b[1] - 1, b[2]) - Date.UTC(a[0], a[1] - 1, a[2])) / 86400000);
  }
  // Netralkan formula injection spreadsheet + kutip sel CSV (pemisah ;).
  function selCsvAman(v) {
    var s = String(v === null || v === undefined ? '' : v);
    if (/^[ \t\r\n\uFEFF]*[=+\-@]/.test(s)) s = "'" + s;
    return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function tahunBukuBaris(c) {
    var y = Number(c && c.tahunBuku);
    return y >= 2000 && y <= 2100 ? y : null;
  }
  // Tahun register perkara tingkat pertama dari unsur tahun pada nomor
  // (mis. 30/G/2025/PTUN.PLG -> 2025; 41/G/2017/PTUN-PLG -> 2017;
  // nomor KI khusus .../2025 -> 2025). Bukan tahun buku/file.
  function tahunRegisterNomor(noPerkara) {
    var segmen = teks(noPerkara).split(/[/\-]/);
    for (var i = segmen.length - 1; i >= 0; i--) {
      if (/^(19|20)\d{2}$/.test(segmen[i].trim())) return Number(segmen[i].trim());
    }
    var m = teks(noPerkara).match(/(19|20)\d{2}/);
    return m ? Number(m[0]) : null;
  }
  function pemohonBaris(c) {
    var det = (c && c.detail) || {};
    if (adaNilai(c && c.pemohon)) return teks(c.pemohon);
    if (adaNilai(det.pemohonAsli)) return teks(det.pemohonAsli);
    if (adaNilai(det.jenisPerkara)) return teks(det.jenisPerkara);
    return '';
  }
  function normalisasiNamaPemohon(val) {
    return teks(val).split('/').map(function (bagian) {
      return bagian.trim().toLowerCase().replace(/\s+/g, ' ')
        .replace(/^[.,;:\-]+|[.,;:\-]+$/g, '').trim();
    }).filter(Boolean).sort().join(' / ');
  }

  // ---------------------------------------------------------------------
  // SYS-07 (dipakai SYS-05): checklist per tahapan.
  // Item kondisional (sumpah novum, teguran, media massa, surat
  // Presiden/DPR, inzage) sengaja TIDAK masuk checklist wajib karena
  // memang boleh tidak ada; timeline detail tetap menampilkannya.
  // ---------------------------------------------------------------------
  function checklistTahapan(c) {
    var det = (c && c.detail) || {};
    var stage = c && c.stage;
    function item(kunci, label, selesai) {
      return { kunci: kunci, label: label, selesai: !!selesai };
    }
    var statusAsli = normalisasiStatus(det.statusAsli || c.tahap);
    if (/^Pencabutan/.test(statusAsli)) {
      return [
        item('aktaPemohon', 'Akta / pemohon ' + stage,
          adaNilai(pemohonBaris(c)) || adaNilai(det.aktaPemohon)),
        item('pencabutan', 'Status pencabutan tercatat', true),
      ];
    }
    if (stage === 'Eksekusi') {
      return [
        item('jenisPerkara', 'Jenis perkara', adaNilai(det.jenisPerkara) || adaNilai(c.pemohon)),
        item('permohonan', 'Permohonan eksekusi',
          tanggalValid(tanggalTerakhirNilai(det.tglPermohonan || c.daftar))),
        item('panggilan', 'Panggilan ke para pihak', adaNilai(det.tglPanggilan)),
        item('penetapan', 'Penetapan eksekusi',
          tanggalValid(tanggalTerakhirNilai(det.tglPenetapan || c.kirim))),
        item('statusSelesai', 'Status selesai eksplisit', apakahSelesaiEfektif(c)),
      ];
    }
    var daftar = [
      item('aktaPemohon', 'Akta / pemohon ' + stage,
        adaNilai(pemohonBaris(c)) && (adaNilai(det.aktaPemohon) || adaNilai(det.pemohonAsli) ||
          tanggalValid(tanggalTerakhirNilai(c.daftar)))),
      item('memori', 'Terima memori ' + stage, adaNilai(det.tglTerimaMemori)),
      item('kontraMemori', 'Terima kontra memori ' + stage, adaNilai(det.tglTerimaKontraMemori)),
      item('kirimBerkas', 'Kirim berkas ' + stage,
        tanggalValid(tanggalTerakhirNilai(det.tglKirimBerkas || c.kirim))),
      item('nomorUpaya', 'Nomor upaya ' + stage,
        adaNilai(det.noPerkaraUpaya) || adaNilai(c.noUpaya)),
      item('putusan', 'Putusan ' + stage,
        tanggalValid(tanggalTerakhirNilai(det.tglPutusan || c.putus))),
      item('terimaKembali', 'Terima kembali berkas', adaNilai(det.tglTerimaKembali)),
      item('pemberitahuanPutusan', 'Pemberitahuan putusan ' + stage,
        adaNilai(det.tglPemberitahuanPutusan)),
    ];
    if (stage === 'PK') {
      daftar.push(item('pengarsipan', 'Pengarsipan PK', adaNilai(det.tglPengarsipan)));
    }
    return daftar;
  }
  // Sisa checklist = item belum terisi. Lompat = item kosong yang letaknya
  // sebelum item terjauh yang sudah terisi (patut diperiksa, belum tentu
  // salah: memori/kontra bisa memang tidak diajukan).
  function ringkasChecklist(c) {
    var daftar = checklistTahapan(c);
    var terjauh = -1;
    daftar.forEach(function (it, i) { if (it.selesai) terjauh = i; });
    return {
      daftar: daftar,
      sisa: daftar.filter(function (it) { return !it.selesai; }),
      lompat: daftar.filter(function (it, i) { return !it.selesai && i < terjauh; }),
    };
  }

  // ---------------------------------------------------------------------
  // SYS-05: QC kelengkapan pemohon dan lintas tahapan.
  // Melengkapi (bukan mengganti) Audit & QC lama: nomor urut ganda,
  // anomali kronologi, dan nomor upaya kosong sesudah putus tetap ada di
  // analytics.js. Fungsi ini menambah lima kategori terpadu di bawah.
  // ---------------------------------------------------------------------
  var KATEGORI_QC = {
    PEMOHON_KOSONG: 'Pemohon kosong',
    PEMOHON_BERBEDA: 'Pemohon berbeda antar-tahapan',
    TANPA_TAHAPAN_SEBELUMNYA: 'Tanpa tahapan sebelumnya pada cakupan',
    DUPLIKAT_NOMOR_TAHAPAN: 'Duplikat nomor + tahapan',
    SELESAI_TONGAK_BELUM: 'Selesai tetapi tonggak akhir belum lengkap',
  };
  var TAHAPAN_SEBELUMNYA = { Kasasi: 'Banding', PK: 'Kasasi' };
  // Eksekusi sengaja tidak ditandai "tanpa tahapan sebelumnya": eksekusi
  // dapat mengikuti putusan tingkat pertama berkekuatan hukum tetap tanpa
  // baris Banding/Kasasi/PK di kertas kerja ini.

  function qcKelengkapan(cases) {
    var daftar = cases || [];
    var temuan = [];
    var perNomor = {};
    daftar.forEach(function (c) {
      var k = kunciNomor(c.noPerkara);
      if (!k) return;
      if (!perNomor[k]) perNomor[k] = [];
      perNomor[k].push(c);
    });
    function tambah(kategori, c, pesan, ekstra) {
      var t = {
        kategori: kategori,
        label: KATEGORI_QC[kategori],
        caseId: c ? c.id : '',
        noPerkara: c ? c.noPerkara : '',
        stage: c ? c.stage : '',
        tahunBuku: c ? tahunBukuBaris(c) : null,
        tahunRegister: c ? tahunRegisterNomor(c.noPerkara) : null,
        status: c ? statusRingkasEfektif(c) : '',
        tahap: c ? (c.tahap || '') : '',
        pemohon: c ? pemohonBaris(c) : '',
        pesan: pesan,
      };
      if (ekstra) Object.keys(ekstra).forEach(function (k) { t[k] = ekstra[k]; });
      temuan.push(t);
      return t;
    }

    // 1) Pemohon kosong per baris (Eksekusi: jenis perkara kosong).
    daftar.forEach(function (c) {
      if (pemohonBaris(c)) return;
      var sebutan = c.stage === 'Eksekusi' ? 'Jenis perkara' : 'Pemohon ' + c.stage;
      tambah('PEMOHON_KOSONG', c,
        sebutan + ' kosong pada ' + c.noPerkara + ' (' + c.stage +
        (tahunBukuBaris(c) ? ', tahun buku ' + tahunBukuBaris(c) : '') +
        '). Lengkapi dari akta/register tahapan tersebut; jangan menebak dari para pihak TK1.');
    });

    // 2) Pemohon berbeda antar-tahapan (Banding/Kasasi/PK saja; pemohon
    // Eksekusi adalah jenis perkara sehingga tidak dibandingkan).
    Object.keys(perNomor).forEach(function (k) {
      var baris = perNomor[k].filter(function (c) {
        return c.stage !== 'Eksekusi' && pemohonBaris(c);
      });
      var tahapanAda = [];
      var namaAda = {};
      baris.forEach(function (c) {
        if (tahapanAda.indexOf(c.stage) === -1) tahapanAda.push(c.stage);
        namaAda[normalisasiNamaPemohon(pemohonBaris(c))] = true;
      });
      if (tahapanAda.length > 1 && Object.keys(namaAda).length > 1) {
        var acuan = baris[0];
        tambah('PEMOHON_BERBEDA', acuan,
          'Pemohon ' + acuan.noPerkara + ' berbeda antar-tahapan: ' +
          baris.map(function (c) { return c.stage + ' = "' + pemohonBaris(c) + '"'; }).join('; ') +
          '. Perlu verifikasi: bisa salah ketik, bisa juga pemohon upaya memang pihak berbeda.',
          { tahapanTerkait: tahapanAda.slice() });
      }
    });

    // 3) Tahapan lanjutan tanpa tahapan sebelumnya PADA CAKUPAN yang
    // sedang diperiksa (filter tahun dapat menyembunyikan baris sebelumnya).
    daftar.forEach(function (c) {
      var sebelum = TAHAPAN_SEBELUMNYA[c.stage];
      if (!sebelum) return;
      var saudara = perNomor[kunciNomor(c.noPerkara)] || [];
      if (saudara.some(function (x) { return x.stage === sebelum; })) return;
      tambah('TANPA_TAHAPAN_SEBELUMNYA', c,
        c.noPerkara + ' tercatat pada ' + c.stage + ' tetapi tidak ada baris ' + sebelum +
        ' pada cakupan ini. Bandingnya/kasasinya bisa di luar cakupan filter, tidak ' +
        'tercatat di kertas kerja ini, atau format nomornya berbeda.');
    });

    // 4) Duplikat nomor + tahapan (satu temuan per kelompok).
    var kelompok = {};
    daftar.forEach(function (c) {
      var k = kunciNomor(c.noPerkara);
      if (!k) return;
      var gk = k + '|' + c.stage;
      if (!kelompok[gk]) kelompok[gk] = [];
      kelompok[gk].push(c);
    });
    var jumlahKelompokDuplikat = 0;
    var jumlahBarisDuplikat = 0;
    Object.keys(kelompok).forEach(function (gk) {
      var baris = kelompok[gk];
      if (baris.length < 2) return;
      jumlahKelompokDuplikat += 1;
      jumlahBarisDuplikat += baris.length;
      tambah('DUPLIKAT_NOMOR_TAHAPAN', baris[0],
        baris[0].noPerkara + ' tercatat ' + baris.length + ' kali pada tahapan ' +
        baris[0].stage + ' (pemohon: ' +
        baris.map(function (c) { return pemohonBaris(c) || '(kosong)'; }).join('; ') +
        '). Periksa apakah baris tambahan sah (mis. pencabutan) atau duplikat.',
        { jumlahBaris: baris.length });
    });

    // 5) Sudah Putus/Selesai tetapi tonggak akhir belum lengkap.
    // Pencabutan dikecualikan: tonggak akhirnya adalah pencabutan itu
    // sendiri, bukan putusan/terima kembali/pemberitahuan.
    daftar.forEach(function (c) {
      if (!apakahSelesaiEfektif(c)) return;
      var det = c.detail || {};
      if (/^Pencabutan/.test(normalisasiStatus(det.statusAsli || c.tahap))) return;
      var belum = [];
      if (c.stage === 'Eksekusi') {
        if (!tanggalValid(tanggalTerakhirNilai(det.tglPenetapan || c.kirim))) {
          belum.push('tanggal penetapan eksekusi');
        }
      } else {
        if (!tanggalValid(tanggalTerakhirNilai(det.tglPutusan || c.putus))) belum.push('tanggal putusan');
        if (!adaNilai(det.noPerkaraUpaya) && !adaNilai(c.noUpaya)) belum.push('nomor upaya');
        if (!adaNilai(det.tglTerimaKembali)) belum.push('tanggal terima kembali berkas');
        if (!adaNilai(det.tglPemberitahuanPutusan)) belum.push('tanggal pemberitahuan putusan');
        if (c.stage === 'PK' && !adaNilai(det.tglPengarsipan)) belum.push('tanggal pengarsipan PK');
      }
      if (belum.length) {
        tambah('SELESAI_TONGAK_BELUM', c,
          c.noPerkara + ' (' + c.stage + ') sudah Putus/Selesai tetapi belum terisi: ' +
          belum.join(', ') + '.',
          { tonggakBelum: belum });
      }
    });

    var pemohonKosongPerTahapan = { Banding: 0, Kasasi: 0, PK: 0, Eksekusi: 0 };
    var pemohonKosongPerTahunBuku = {};
    temuan.forEach(function (t) {
      if (t.kategori !== 'PEMOHON_KOSONG') return;
      if (pemohonKosongPerTahapan[t.stage] !== undefined) pemohonKosongPerTahapan[t.stage] += 1;
      var kunciTahun = t.tahunBuku ? String(t.tahunBuku) : 'Tanpa tahun buku';
      pemohonKosongPerTahunBuku[kunciTahun] = (pemohonKosongPerTahunBuku[kunciTahun] || 0) + 1;
    });
    function hitungKategori(kategori) {
      return temuan.filter(function (t) { return t.kategori === kategori; }).length;
    }
    var selesai = daftar.filter(apakahSelesaiEfektif).length;
    return {
      temuan: temuan,
      ringkasan: {
        totalBaris: daftar.length,
        selesai: selesai,
        proses: daftar.length - selesai,
        totalTemuan: temuan.length,
        pemohonKosong: hitungKategori('PEMOHON_KOSONG'),
        pemohonKosongPerTahapan: pemohonKosongPerTahapan,
        pemohonKosongPerTahunBuku: pemohonKosongPerTahunBuku,
        pemohonBerbeda: hitungKategori('PEMOHON_BERBEDA'),
        tanpaTahapanSebelumnya: hitungKategori('TANPA_TAHAPAN_SEBELUMNYA'),
        duplikatNomorTahapan: jumlahKelompokDuplikat,
        barisDuplikatNomorTahapan: jumlahBarisDuplikat,
        selesaiTonggakBelum: hitungKategori('SELESAI_TONGAK_BELUM'),
      },
    };
  }

  function saringTemuanQc(temuan, filter) {
    var f = filter || {};
    var cari = teks(f.cari).toLowerCase();
    return (temuan || []).filter(function (t) {
      if (f.kategori && f.kategori !== 'ALL' && t.kategori !== f.kategori) return false;
      if (f.stage && f.stage !== 'ALL' && t.stage !== f.stage &&
          (t.tahapanTerkait || []).indexOf(f.stage) === -1) return false;
      if (f.tahunBuku && f.tahunBuku !== 'ALL' &&
          String(t.tahunBuku || '') !== String(f.tahunBuku)) return false;
      if (cari && (t.noPerkara + ' ' + t.pemohon + ' ' + t.pesan).toLowerCase()
          .indexOf(cari) === -1) return false;
      return true;
    });
  }

  // CSV QC khusus admin (pemanggil wajib requireAdmin). Sel diawali
  // = + - @ dinetralkan agar tidak dijalankan sebagai formula.
  function buatCsvQc(temuan, labelCakupan) {
    var baris = [[
      'Kategori QC', 'Nomor Perkara', 'Tahapan', 'Tahun Buku/File',
      'Tahun Register', 'Status', 'Tahap Terakhir', 'Pemohon/Jenis',
      'Pesan', 'Cakupan',
    ].map(selCsvAman).join(';')];
    (temuan || []).forEach(function (t) {
      baris.push([
        t.label, t.noPerkara, t.stage, t.tahunBuku || '', t.tahunRegister || '',
        t.status, t.tahap, t.pemohon, t.pesan, labelCakupan || '',
      ].map(selCsvAman).join(';'));
    });
    return baris.join('\r\n');
  }

  // ---------------------------------------------------------------------
  // SYS-06: label cakupan dan definisi tahun.
  // Batas arsip pra-2025 adalah keputusan kebijakan (register < 2025 yang
  // sudah selesai di TK1 dan tidak ada di dasbor tidak masuk statistik
  // utama); rentang tahun buku utama selalu diturunkan dari data yang
  // dimuat sehingga tahun buku baru otomatis ikut label.
  // ---------------------------------------------------------------------
  var BATAS_ARSIP_PRA = 2025;
  function definisiTahun() {
    return [
      { istilah: 'Tahun register',
        penjelasan: 'Tahun perkara tingkat pertama didaftarkan, terbaca dari unsur tahun pada nomor perkara (mis. 30/G/2025/PTUN.PLG = register 2025). Bukan tahun tahapan upaya hukumnya berjalan.' },
      { istilah: 'Tahun buku / file',
        penjelasan: 'Tahun file kertas kerja (Google Sheets per tahun) tempat baris tahapan dicatat. Satu nomor register lama bisa mempunyai baris pada tahun buku baru bila tahapannya baru berjalan.' },
      { istilah: 'Beban tahun Y',
        penjelasan: 'Sisa tahun sebelumnya (daftar tahapan < Y dan belum putus sebelum 1 Januari Y) ditambah baris yang daftar tahapannya pada Y atau putus pada Y. Inilah makna filter "Beban tahun".' },
      { istilah: 'Tanggal daftar tahapan',
        penjelasan: 'Tanggal akta/permohonan tahapan tersebut (Banding/Kasasi/PK/Eksekusi), bukan tanggal register tingkat pertama.' },
      { istilah: 'Arsip pra-2025',
        penjelasan: 'Perkara register sebelum 2025 yang pada TK1/SIPP sudah pemberitahuan putusan/pencabutan dan tidak ada di dasbor. Kelompok ini di luar cakupan dan tidak dimasukkan ke statistik utama.' },
      { istilah: 'Sisa lama sebelum 2025',
        penjelasan: 'Baris tahun buku sebelum 2025 yang masih tercatat di dasbor. Berbeda dari arsip pra-2025: baris ini ada di dasbor dan tetap tampil sebagai sisa lama.' },
      { istilah: 'Baris tahapan vs nomor unik',
        penjelasan: 'Total utama adalah baris tahapan: satu nomor perkara dapat muncul pada Banding, Kasasi, PK, dan Eksekusi. Nomor unik menghitung nomor perkara berbeda satu kali.' },
    ];
  }
  function labelCakupan(cases, opsi) {
    var daftar = cases || [];
    var o = opsi || {};
    var tahunUtama = {};
    var sisaLama = 0;
    var tanpaTahunBuku = 0;
    var nomorUnik = {};
    var registerAda = {};
    daftar.forEach(function (c) {
      var y = tahunBukuBaris(c);
      if (y === null) tanpaTahunBuku += 1;
      else if (y >= BATAS_ARSIP_PRA) tahunUtama[y] = true;
      else sisaLama += 1;
      var k = kunciNomor(c.noPerkara);
      if (k) nomorUnik[k] = true;
      var yr = tahunRegisterNomor(c.noPerkara);
      if (yr) registerAda[yr] = true;
    });
    var tahunDaftar = Object.keys(tahunUtama).map(Number).sort(function (a, b) { return a - b; });
    var berurutan = tahunDaftar.length > 1 && tahunDaftar.every(function (y, i) {
      return i === 0 || y === tahunDaftar[i - 1] + 1;
    });
    var labelTahun = berurutan
      ? tahunDaftar[0] + '–' + tahunDaftar[tahunDaftar.length - 1]
      : (tahunDaftar.length ? tahunDaftar.join(', ')
        : 'belum ada tahun buku ≥ ' + BATAS_ARSIP_PRA);
    var jumlahNomorUnik = Object.keys(nomorUnik).length;
    var registerDaftar = Object.keys(registerAda).map(Number).sort(function (a, b) { return a - b; });
    var teksRingkas = 'Cakupan data: tahun buku ' + labelTahun + ' • ' + daftar.length +
      ' baris tahapan • ' + jumlahNomorUnik + ' nomor unik. Arsip pra-' + BATAS_ARSIP_PRA +
      ' tidak dimasukkan ke statistik utama; tahapan baru perkara lama pada tahun buku ini tetap dicatat.' +
      (sisaLama > 0
        ? ' ' + sisaLama + ' baris tahun buku sebelum ' + BATAS_ARSIP_PRA +
          ' tetap tampil sebagai sisa lama.'
        : '') +
      (tanpaTahunBuku > 0 ? ' ' + tanpaTahunBuku + ' baris tanpa tahun buku.' : '');
    var teksFilter;
    if (o.filterTahun && o.filterTahun !== 'ALL') {
      var yf = Number(o.filterTahun);
      teksFilter = 'Cakupan filter: beban tahun ' + yf + ' (sisa daftar tahapan ≤ ' + (yf - 1) +
        ' yang belum putus sebelum ' + yf + ' + daftar/putus ' + yf + ') • ' +
        (o.jumlahBarisFilter !== undefined ? o.jumlahBarisFilter : daftar.length) +
        ' baris tahapan' +
        (o.jumlahNomorUnikFilter !== undefined
          ? ' • ' + o.jumlahNomorUnikFilter + ' nomor unik' : '') +
        '. Tahun register dan tahun buku/file dapat berbeda dari beban tahun.';
    } else {
      teksFilter = 'Cakupan filter: semua beban tahun pada data yang dimuat • ' +
        (o.jumlahBarisFilter !== undefined ? o.jumlahBarisFilter : daftar.length) +
        ' baris tahapan' +
        (o.jumlahNomorUnikFilter !== undefined
          ? ' • ' + o.jumlahNomorUnikFilter + ' nomor unik' : '') + '.';
    }
    return {
      tahunBukuUtama: tahunDaftar,
      labelTahunBuku: labelTahun,
      totalBaris: daftar.length,
      nomorUnik: jumlahNomorUnik,
      sisaLamaSebelum2025: sisaLama,
      tanpaTahunBuku: tanpaTahunBuku,
      tahunRegisterAda: registerDaftar,
      teksRingkas: teksRingkas,
      teksFilter: teksFilter,
    };
  }

  // ---------------------------------------------------------------------
  // SYS-07: aging baris Dalam Proses + checklist belum lengkap.
  // Ambang di bawah adalah ambang PEMANTAUAN INTERNAL pengelola data,
  // bukan tenggat hukum resmi. Umur dihitung dari tonggak terakhir yang
  // tercatat (tanggal sah paling akhir, tidak melewati tanggal acuan)
  // sampai tanggal acuan. Kasasi/PK ambangnya lebih longgar karena
  // berkas berada di Mahkamah Agung.
  // ---------------------------------------------------------------------
  var AMBANG_AGING = {
    Banding: { perhatian: 30, mendesak: 60, sangatLama: 90 },
    Kasasi: { perhatian: 60, mendesak: 120, sangatLama: 180 },
    PK: { perhatian: 60, mendesak: 120, sangatLama: 180 },
    Eksekusi: { perhatian: 30, mendesak: 90, sangatLama: 180 },
  };
  var LABEL_TONGGAK = {
    daftar: 'Daftar tahapan',
    aktaPemohon: 'Akta / pemohon',
    tglAktaPk: 'Akta PK',
    tglPemberitahuanPernyataan: 'Pemberitahuan pernyataan',
    tglTerimaMemori: 'Terima memori',
    tglPemberitahuanMemori: 'Pemberitahuan memori',
    tglTerimaKontraMemori: 'Terima kontra memori',
    tglPemberitahuanKontraMemori: 'Pemberitahuan kontra memori',
    tglInzage: 'Inzage',
    tglSumpahNovum: 'Sumpah novum',
    tglKirimBerkas: 'Kirim berkas',
    kirim: 'Kirim berkas / penetapan',
    tglPutusan: 'Putusan',
    putus: 'Putusan',
    tglTerimaKembali: 'Terima kembali berkas',
    tglPemberitahuanPutusan: 'Pemberitahuan putusan',
    tglPengarsipan: 'Pengarsipan PK',
    tglSkBht: 'Surat keterangan BHT',
    tglPemberitahuanBht: 'Pemberitahuan putusan BHT',
    tglPermohonan: 'Permohonan eksekusi',
    tglPanggilan: 'Panggilan para pihak',
    tglPenetapan: 'Penetapan eksekusi',
    tglTeguran: 'Teguran',
    tglPenetapanMedia: 'Penetapan pengumuman media',
    tglPengumumanMedia: 'Pengumuman media massa',
    tglSuratPresidenDpr: 'Surat ke Presiden/DPR',
  };
  function tonggakTerakhir(c, tanggalAcuan) {
    var det = (c && c.detail) || {};
    var kandidat = [];
    function kumpulkan(kunci, nilai) {
      semuaTanggalIso(nilai).forEach(function (iso) {
        kandidat.push({ kunci: kunci, label: LABEL_TONGGAK[kunci] || kunci, tanggal: iso });
      });
    }
    kumpulkan('daftar', c && c.daftar);
    kumpulkan('kirim', c && c.kirim);
    Object.keys(det).forEach(function (k) {
      // Whitelist kunci tonggak yang dikenal: field tanggal asing/baru
      // tidak diam-diam menjadi tonggak terakhir aging.
      if (!LABEL_TONGGAK[k] || k === 'daftar' || k === 'kirim') return;
      kumpulkan(k, det[k]);
    });
    kandidat.sort(function (a, b) { return a.tanggal.localeCompare(b.tanggal); });
    var sah = tanggalAcuan
      ? kandidat.filter(function (x) { return x.tanggal <= tanggalAcuan; })
      : kandidat;
    return {
      tonggak: sah.length ? sah[sah.length - 1] : null,
      adaTanggalMasaDepan: tanggalAcuan
        ? kandidat.some(function (x) { return x.tanggal > tanggalAcuan; }) : false,
    };
  }
  function kategoriAging(stage, umurHari) {
    var ambang = AMBANG_AGING[stage] || AMBANG_AGING.Banding;
    if (umurHari === null || umurHari === undefined) return 'Tanpa tanggal';
    if (umurHari >= ambang.sangatLama) return 'Sangat lama';
    if (umurHari >= ambang.mendesak) return 'Mendesak';
    if (umurHari >= ambang.perhatian) return 'Perhatian';
    return 'Normal';
  }
  function agingPerkara(cases, tanggalAcuan) {
    var acuan = tanggalValid(tanggalAcuan) ? tanggalIso(tanggalAcuan) : '';
    var daftar = (cases || []).filter(function (c) { return !apakahSelesaiEfektif(c); });
    var hasil = daftar.map(function (c) {
      var t = tonggakTerakhir(c, acuan || null);
      var umur = t.tonggak && acuan ? selisihHariIso(t.tonggak.tanggal, acuan) : null;
      var cek = ringkasChecklist(c);
      return {
        caseId: c.id,
        noPerkara: c.noPerkara,
        stage: c.stage,
        tahunBuku: tahunBukuBaris(c),
        tahunRegister: tahunRegisterNomor(c.noPerkara),
        tahap: c.tahap || '',
        pemohon: pemohonBaris(c),
        tonggakTerakhir: t.tonggak,
        adaTanggalMasaDepan: t.adaTanggalMasaDepan,
        umurHari: umur,
        kategori: kategoriAging(c.stage, umur),
        checklistSisa: cek.sisa,
        checklistLompat: cek.lompat,
      };
    }).sort(function (a, b) {
      var ua = a.umurHari === null ? -1 : a.umurHari;
      var ub = b.umurHari === null ? -1 : b.umurHari;
      if (ub !== ua) return ub - ua;
      return String(a.noPerkara).localeCompare(String(b.noPerkara));
    });
    var ringkasan = {
      tanggalAcuan: acuan,
      totalProses: hasil.length,
      normal: 0, perhatian: 0, mendesak: 0, sangatLama: 0, tanpaTanggal: 0,
      perTahapan: {},
      checklistLompat: 0,
    };
    TAHAPAN.forEach(function (st) {
      ringkasan.perTahapan[st] = { total: 0, perhatian: 0, mendesak: 0, sangatLama: 0 };
    });
    hasil.forEach(function (h) {
      if (h.kategori === 'Perhatian') ringkasan.perhatian += 1;
      else if (h.kategori === 'Mendesak') ringkasan.mendesak += 1;
      else if (h.kategori === 'Sangat lama') ringkasan.sangatLama += 1;
      else if (h.kategori === 'Tanpa tanggal') ringkasan.tanpaTanggal += 1;
      else ringkasan.normal += 1;
      var per = ringkasan.perTahapan[h.stage];
      if (per) {
        per.total += 1;
        if (h.kategori === 'Perhatian') per.perhatian += 1;
        if (h.kategori === 'Mendesak') per.mendesak += 1;
        if (h.kategori === 'Sangat lama') per.sangatLama += 1;
      }
      if (h.checklistLompat.length) ringkasan.checklistLompat += 1;
    });
    return { daftar: hasil, ringkasan: ringkasan, ambang: AMBANG_AGING };
  }
  function teksAmbangAging() {
    return 'Ambang pemantauan internal (bukan tenggat hukum resmi), dihitung dari ' +
      'tonggak terakhir tercatat sampai hari ini: Banding Perhatian ≥30 hari, ' +
      'Mendesak ≥60, Sangat lama ≥90; Kasasi/PK Perhatian ≥60, Mendesak ≥120, ' +
      'Sangat lama ≥180; Eksekusi Perhatian ≥30, Mendesak ≥90, Sangat lama ≥180.';
  }

  // ---------------------------------------------------------------------
  // SYS-08: sumber verifikasi, riwayat, diff impor, snapshot pra-impor.
  // Kontrak API frontend yang ada (api.js v3.6.0): perkara.create/update
  // meneruskan objek payload apa adanya; tidak ada field sumber
  // verifikasi yang dikenal backend dan admin.audit.list hanya menerima
  // {limit} tanpa filter perkara. Karena itu sumber diteruskan sebagai
  // field payload tambahan (backend lama boleh mengabaikannya) DAN
  // dicatat sebagai ringkasan perubahan lokal oleh pemanggil; UI wajib
  // menyatakan batasan itu, tidak berpura-pura tersimpan permanen.
  // ---------------------------------------------------------------------
  var SUMBER_VERIFIKASI = [
    'Akta / register tahapan',
    'SIPP / TK1',
    'Berkas fisik',
    'Putusan / penetapan',
    'Surat pemberitahuan',
    'Kertas kerja Excel',
    'Lainnya (jelaskan di catatan)',
  ];
  var FIELD_PENTING = [
    'noPerkara', 'stage', 'tahunBuku', 'pemohon', 'daftar', 'kirim',
    'noUpaya', 'putus', 'status', 'tahap',
  ];
  var DETAIL_PENTING = [
    'statusAsli', 'noPerkaraUpaya', 'aktaPemohon', 'pemohonAsli', 'jenisPerkara',
    // Semua field tanggal detail yang dikenal per tahapan: perubahan
    // tanggal apa pun mewajibkan sumber verifikasi.
    'tglPemberitahuanPernyataan', 'tglTerimaMemori', 'tglPemberitahuanMemori',
    'tglTerimaKontraMemori', 'tglPemberitahuanKontraMemori', 'tglInzage',
    'tglAktaPk', 'tglSumpahNovum', 'tglKirimBerkas', 'tglPutusan',
    'tglTerimaKembali', 'tglPemberitahuanPutusan', 'tglPengarsipan',
    'tglSkBht', 'tglPemberitahuanBht', 'tglPermohonan', 'tglPanggilan',
    'tglPenetapan', 'tglTeguran', 'tglPenetapanMedia', 'tglPengumumanMedia',
    'tglSuratPresidenDpr',
  ];
  // Validasi sumber verifikasi: wajib bila ada perubahan penting/hapus,
  // dan pilihan "Lainnya" selalu wajib disertai catatan/alasan.
  function validasiSumberVerifikasi(sumber, catatan, wajib) {
    if (wajib && !teks(sumber)) {
      return 'Pilih Sumber Verifikasi terlebih dahulu.';
    }
    if (/^Lainnya/.test(teks(sumber)) && !teks(catatan)) {
      return 'Sumber verifikasi "Lainnya" wajib disertai catatan/alasan penjelasan.';
    }
    return '';
  }
  // Gerbang tulis dari data yang sedang dimuat: pratinjau lokal Excel
  // hanya-baca. Diff/snapshot/sinkronisasi/edit/hapus tidak boleh
  // dihitung dari data pratinjau karena baris server di luar pratinjau
  // bisa terhapus tanpa tampil pada diff (terutama mode Ganti Isi).
  function bolehTulisDariDataTermuat(opsi) {
    var o = opsi || {};
    if (o.isPreviewOverride) {
      return { boleh: false,
        alasan: 'Data yang tampil adalah pratinjau lokal Excel (hanya-baca), bukan data server. ' +
          'Segarkan/muat ulang data server terlebih dahulu (tombol Atur Ulang Pratinjau atau Segarkan), ' +
          'lalu ulangi tindakan ini agar diff/snapshot dihitung dari keadaan server.' };
    }
    return { boleh: true, alasan: '' };
  }
  function nilaiBanding(val) {
    var s = teks(val);
    if (!s || s === '-') return '';
    var tgl = tanggalTerakhirNilai(s);
    // Nilai yang murni tanggal dibandingkan sebagai ISO; teks campuran
    // (akta multi-baris) dibandingkan apa adanya setelah spasi dirapikan.
    if (tgl && /^[\d\s\/.\-]+$/.test(s)) return tgl;
    return rapikanSpasi(s);
  }
  // Daftar perubahan penting antara baris lama (null = tambah baru) dan
  // payload form. Dipakai untuk mewajibkan sumber verifikasi dan untuk
  // ringkasan perubahan lokal/audit.
  function perubahanPenting(barisLama, payload) {
    var p = payload || {};
    var hasil = [];
    if (!barisLama) {
      hasil.push({ field: 'baru', label: 'Baris tahapan baru',
        sebelum: '', sesudah: teks(p.noPerkara) + ' (' + teks(p.stage) + ')' });
      return hasil;
    }
    FIELD_PENTING.forEach(function (f) {
      var sebelum = nilaiBanding(barisLama[f]);
      var sesudah = nilaiBanding(p[f]);
      if (f === 'tahap' || f === 'status') {
        sebelum = normalisasiStatus(sebelum);
        sesudah = normalisasiStatus(sesudah);
      }
      if (sebelum !== sesudah) {
        hasil.push({ field: f, label: f, sebelum: sebelum, sesudah: sesudah });
      }
    });
    var detLama = barisLama.detail || {};
    var detBaru = p.detail || {};
    DETAIL_PENTING.forEach(function (f) {
      var sebelum = nilaiBanding(detLama[f]);
      var sesudah = nilaiBanding(detBaru[f]);
      if (f === 'statusAsli') {
        sebelum = normalisasiStatus(sebelum);
        sesudah = normalisasiStatus(sesudah);
      }
      if (sebelum !== sesudah) {
        hasil.push({ field: 'detail.' + f, label: f, sebelum: sebelum, sesudah: sesudah });
      }
    });
    return hasil;
  }
  function ringkasanPerubahan(barisLama, payload, sumber, catatan) {
    var perubahan = perubahanPenting(barisLama, payload);
    var inti = perubahan.map(function (x) {
      return x.label + ': "' + (x.sebelum || '(kosong)') + '" -> "' +
        (x.sesudah || '(kosong)') + '"';
    }).join('; ');
    return (barisLama ? 'Ubah ' : 'Tambah ') + teks(payload && payload.noPerkara) +
      ' (' + teks(payload && payload.stage) + '). Sumber verifikasi: ' +
      (teks(sumber) || '(belum dipilih)') + '.' +
      (inti ? ' Perubahan penting: ' + inti + '.' : ' Tanpa perubahan status/tanggal penting.') +
      (teks(catatan) ? ' Catatan: ' + teks(catatan) : '');
  }

  // Riwayat satu perkara dari log audit yang SUDAH dimuat (admin.audit.list
  // belum mendukung filter per perkara di kontrak frontend saat ini).
  function riwayatPerkara(logs, perkara) {
    if (!perkara) return [];
    var kunci = kunciNomor(perkara.noPerkara);
    return (logs || []).filter(function (l) {
      if (!l || kunciNomor(l.noPerkara) !== kunci) return false;
      var tahapanLog = teks(l.tahapan);
      return !tahapanLog || tahapanLog === '-' || tahapanLog === perkara.stage;
    }).map(function (l) {
      var salinan = {};
      Object.keys(l).forEach(function (k) { salinan[k] = l[k]; });
      var tahapanLog = teks(l.tahapan);
      salinan.tahapanTidakTercatat = !tahapanLog || tahapanLog === '-';
      return salinan;
    });
  }

  // Diff impor sebelum diterapkan, sesuai mode yang sudah ada:
  // - upsert (Gabung/Perbarui): baris lama file tahun tujuan yang tidak
  //   ada di file impor TETAP ada (tidak dihapus).
  // - replace (Ganti Isi): baris lama pada tahapan terdeteksi di file
  //   tahun tujuan yang tidak ada di file impor akan terhapus.
  // Baris tahun buku/tahapan lain tidak tersentuh pada kedua mode.
  // Kunci pencocokan nomor+tahapan; kelompok duplikat dipasangkan menurut
  // urutan, kelebihan sisi impor = tambah, kelebihan sisi lama = hapus
  // (replace) atau tetap (upsert).
  var FIELD_DIFF = [
    ['no', 'No. urut'], ['pemohon', 'Pemohon/Jenis'], ['daftar', 'Tgl daftar tahapan'],
    ['kirim', 'Tgl kirim/penetapan'], ['noUpaya', 'No. upaya'], ['putus', 'Tgl putus'],
    ['status', 'Status'], ['tahap', 'Tahap terakhir'],
  ];
  function kelompokNomorTahapan(daftar) {
    var kelompok = {};
    var urutan = [];
    (daftar || []).forEach(function (c) {
      var k = kunciNomor(c.noPerkara) + '|' + c.stage;
      if (!kelompok[k]) { kelompok[k] = []; urutan.push(k); }
      kelompok[k].push(c);
    });
    return { kelompok: kelompok, urutan: urutan };
  }
  function bedaFieldBaris(lama, baru) {
    var beda = [];
    FIELD_DIFF.forEach(function (pasangan) {
      var f = pasangan[0];
      var sebelum = nilaiBanding(lama[f]);
      var sesudah = nilaiBanding(baru[f]);
      if (f === 'pemohon') {
        sebelum = normalisasiNamaPemohon(sebelum);
        sesudah = normalisasiNamaPemohon(sesudah);
      }
      if (f === 'tahap' || f === 'status') {
        sebelum = normalisasiStatus(sebelum);
        sesudah = normalisasiStatus(sesudah);
      }
      if (sebelum !== sesudah) {
        beda.push({ field: f, label: pasangan[1],
          sebelum: teks(lama[f]) || '(kosong)', sesudah: teks(baru[f]) || '(kosong)' });
      }
    });
    var detLama = lama.detail || {};
    var detBaru = baru.detail || {};
    var kunciDetail = {};
    Object.keys(detLama).concat(Object.keys(detBaru)).forEach(function (k) {
      kunciDetail[k] = true;
    });
    Object.keys(kunciDetail).sort().forEach(function (k) {
      var sebelum = nilaiBanding(detLama[k]);
      var sesudah = nilaiBanding(detBaru[k]);
      if (k === 'statusAsli') {
        sebelum = normalisasiStatus(sebelum);
        sesudah = normalisasiStatus(sesudah);
      }
      if (k === 'aktaPemohon') {
        sebelum = rapikanSpasi(sebelum);
        sesudah = rapikanSpasi(sesudah);
      }
      if (sebelum !== sesudah) {
        beda.push({ field: 'detail.' + k, label: LABEL_TONGGAK[k] || k,
          sebelum: teks(detLama[k]) || '(kosong)',
          sesudah: teks(detBaru[k]) || '(kosong)' });
      }
    });
    return beda;
  }
  function diffImpor(casesImpor, allCases, opsi) {
    var o = opsi || {};
    var mode = o.mode === 'replace' ? 'replace' : 'upsert';
    var targetYear = Number(o.targetYear) || null;
    var stages = (o.stages && o.stages.length) ? o.stages.slice() : TAHAPAN.slice();
    if (!targetYear || targetYear < 2000 || targetYear > 2100) {
      // Tahun tujuan tidak valid: diff TIDAK ditafsirkan sebagai semua
      // tahun. Pemanggil wajib menandai tidak valid dan menonaktifkan
      // snapshot + sinkronisasi.
      return {
        valid: false,
        alasanTidakValid: 'Tahun file tujuan tidak valid. Isi 4 digit tahun (2000-2100) ' +
          'agar diff dan snapshot dihitung untuk satu file tahun yang jelas.',
        mode: mode, targetYear: null, stages: stages, entri: [],
        ringkasan: { tambah: 0, ubah: 0, hapus: 0, tidakBerubah: 0, tetap: 0,
          diLuarCakupan: 0, lamaTanpaTahunBuku: 0, duplikatDalamFile: 0,
          totalImpor: (casesImpor || []).length, totalLamaCakupan: 0 },
        catatanMode: 'Diff tidak valid: tahun file tujuan belum benar.',
      };
    }
    var lamaCakupan = (allCases || []).filter(function (c) {
      return stages.indexOf(c.stage) !== -1 && tahunBukuBaris(c) === targetYear;
    });
    var lamaDiLuar = (allCases || []).length - lamaCakupan.length;
    // Baris tahapan terdeteksi tanpa tahun buku tidak dapat dipastikan
    // berada di file tahun tujuan, jadi tidak diklaim hapus/tetap.
    var lamaTanpaTahunBuku = (allCases || []).filter(function (c) {
      return stages.indexOf(c.stage) !== -1 && tahunBukuBaris(c) === null;
    }).length;
    var grupImpor = kelompokNomorTahapan(casesImpor || []);
    var grupLama = kelompokNomorTahapan(lamaCakupan);
    var entri = [];
    var ringkasan = {
      tambah: 0, ubah: 0, hapus: 0, tidakBerubah: 0, tetap: 0,
      diLuarCakupan: lamaDiLuar, lamaTanpaTahunBuku: lamaTanpaTahunBuku, duplikatDalamFile: 0, totalImpor: (casesImpor || []).length,
      totalLamaCakupan: lamaCakupan.length,
    };
    Object.keys(grupImpor.kelompok).forEach(function (k) {
      if (grupImpor.kelompok[k].length > 1) ringkasan.duplikatDalamFile += 1;
    });
    function peringatanBaris(c) {
      var p = [];
      if (!pemohonBaris(c)) p.push('Pemohon/jenis kosong');
      var det = c.detail || {};
      validasiTonggak(c.stage, det.statusAsli || c.tahap, {
        tglPutusan: tanggalTerakhirNilai(det.tglPutusan || c.putus),
        tglPemberitahuanPutusan: tanggalTerakhirNilai(det.tglPemberitahuanPutusan),
        tglKirimBerkas: tanggalTerakhirNilai(det.tglKirimBerkas || c.kirim),
      }).forEach(function (pesan) { p.push(pesan); });
      return p;
    }
    var semuaKunci = {};
    grupImpor.urutan.concat(grupLama.urutan).forEach(function (k) { semuaKunci[k] = true; });
    Object.keys(semuaKunci).sort().forEach(function (k) {
      var baru = grupImpor.kelompok[k] || [];
      var lama = grupLama.kelompok[k] || [];
      var pasangan = Math.min(baru.length, lama.length);
      for (var i = 0; i < pasangan; i++) {
        var beda = bedaFieldBaris(lama[i], baru[i]);
        if (beda.length) {
          ringkasan.ubah += 1;
          entri.push({ kategori: 'ubah', noPerkara: baru[i].noPerkara, stage: baru[i].stage,
            perubahan: beda, peringatanQc: peringatanBaris(baru[i]) });
        } else {
          ringkasan.tidakBerubah += 1;
          entri.push({ kategori: 'tidakBerubah', noPerkara: baru[i].noPerkara,
            stage: baru[i].stage, perubahan: [], peringatanQc: peringatanBaris(baru[i]) });
        }
      }
      for (var j = pasangan; j < baru.length; j++) {
        ringkasan.tambah += 1;
        entri.push({ kategori: 'tambah', noPerkara: baru[j].noPerkara, stage: baru[j].stage,
          perubahan: [], peringatanQc: peringatanBaris(baru[j]) });
      }
      for (var n = pasangan; n < lama.length; n++) {
        if (mode === 'replace') {
          ringkasan.hapus += 1;
          entri.push({ kategori: 'hapus', noPerkara: lama[n].noPerkara, stage: lama[n].stage,
            perubahan: [], peringatanQc: [] });
        } else {
          ringkasan.tetap += 1;
          entri.push({ kategori: 'tetap', noPerkara: lama[n].noPerkara, stage: lama[n].stage,
            perubahan: [], peringatanQc: [] });
        }
      }
    });
    var urutanKategori = { hapus: 0, ubah: 1, tambah: 2, tetap: 3, tidakBerubah: 4 };
    entri.sort(function (a, b) {
      if (urutanKategori[a.kategori] !== urutanKategori[b.kategori]) {
        return urutanKategori[a.kategori] - urutanKategori[b.kategori];
      }
      return (a.stage + a.noPerkara).localeCompare(b.stage + b.noPerkara);
    });
    return {
      valid: true,
      mode: mode,
      targetYear: targetYear,
      stages: stages,
      ringkasan: ringkasan,
      entri: entri,
      catatanMode: mode === 'replace'
        ? 'Mode Ganti Isi (Replace): baris lama pada tahapan terdeteksi di file tahun ' +
          targetYear + ' yang tidak ada di file impor akan terhapus. File tahun lain tidak tersentuh.'
        : 'Mode Gabung/Perbarui (Upsert): baris lama yang tidak ada di file impor tetap ada; ' +
          'mode ini tidak menghapus baris apa pun.',
    };
  }

  // Snapshot pra-impor: salinan baris cakupan impor SEBELUM commit, untuk
  // diunduh admin. Ini bukan undo server: pemulihan dilakukan manual
  // (bandingkan/input ulang/impor ulang) sesuai panduan, karena backend
  // belum menyediakan endpoint pembatalan batch.
  function snapshotPraImpor(allCases, opsi) {
    var o = opsi || {};
    var targetYear = Number(o.targetYear) || null;
    var stages = (o.stages && o.stages.length) ? o.stages.slice() : TAHAPAN.slice();
    if (!targetYear || targetYear < 2000 || targetYear > 2100) {
      return { jenis: 'snapshot-pra-impor-kertas-kerja-prk', versi: 1, valid: false,
        alasanTidakValid: 'Tahun file tujuan tidak valid; snapshot tidak dibuat.',
        diambilPada: o.diambilPada || '', modeImpor: o.mode === 'replace' ? 'replace' : 'upsert',
        tahunBukuTujuan: null, tahapan: stages, jumlahBaris: 0,
        jumlahTanpaTahunBuku: 0, catatan: 'Snapshot tidak valid.', baris: [] };
    }
    var baris = (allCases || []).filter(function (c) {
      // Baris tanpa tahun buku pada tahapan terdeteksi ikut disertakan
      // dan ditandai khusus, agar restore manual cukup. Ini tidak
      // mengklaim backend pasti menghapus/menyentuh baris tersebut.
      return stages.indexOf(c.stage) !== -1 &&
        (tahunBukuBaris(c) === targetYear || tahunBukuBaris(c) === null);
    }).map(function (c) {
      var salinan = JSON.parse(JSON.stringify(c));
      if (tahunBukuBaris(c) === null) salinan._snapshotTanpaTahunBuku = true;
      return salinan;
    });
    var jumlahTanpaTahunBuku = baris.filter(function (c) {
      return c._snapshotTanpaTahunBuku;
    }).length;
    return {
      jenis: 'snapshot-pra-impor-kertas-kerja-prk',
      versi: 1,
      valid: true,
      diambilPada: o.diambilPada || '',
      modeImpor: o.mode === 'replace' ? 'replace' : 'upsert',
      tahunBukuTujuan: targetYear,
      tahapan: stages,
      jumlahBaris: baris.length,
      jumlahTanpaTahunBuku: jumlahTanpaTahunBuku,
      catatan: 'Snapshot sebelum impor. Bukan undo otomatis: pemulihan manual ' +
        'dengan membandingkan snapshot ini, menginput ulang, atau impor ulang ' +
        'file kertas kerja tahun tujuan. Baris bertanda _snapshotTanpaTahunBuku ' +
        'adalah baris tahapan terdeteksi tanpa tahun buku yang disertakan untuk ' +
        'kelengkapan restore; frontend tidak mengklaim backend pasti ' +
        'menghapus/menyentuhnya. Simpan file ini sampai hasil impor terverifikasi.',
      baris: baris,
    };
  }

  // Tanda tangan diff final: snapshot pra-impor hanya berlaku untuk
  // mode/tahun/tahapan/isi diff yang sama. Bila data dimuat ulang dan
  // diff berubah, tanda tangan berubah dan snapshot lama tidak berlaku.
  function tandaTanganDiffImpor(diff) {
    if (!diff || diff.valid === false) return '';
    var inti = JSON.stringify({
      mode: diff.mode, targetYear: diff.targetYear, stages: diff.stages,
      ringkasan: diff.ringkasan,
      entri: (diff.entri || []).map(function (e) {
        return [e.kategori, e.noPerkara, e.stage,
          (e.perubahan || []).map(function (b) {
            return [b.field, b.sebelum, b.sesudah];
          }), e.peringatanQc || []];
      }),
    });
    var h1 = 5381;
    var h2 = 52711;
    for (var i = 0; i < inti.length; i++) {
      var kode = inti.charCodeAt(i);
      h1 = ((h1 << 5) + h1 + kode) >>> 0;
      h2 = ((h2 << 5) + h2 + kode) >>> 0;
    }
    return diff.mode + '-' + diff.targetYear + '-' +
      h1.toString(16) + h2.toString(16) + '-' + inti.length;
  }

  var Sistem = {
    TAHAPAN: TAHAPAN,
    URUTAN_TAHAPAN: URUTAN_TAHAPAN,
    HEADER_TK1: HEADER_TK1,
    KATEGORI: KATEGORI,
    SUBSTATUS: SUBSTATUS,
    STATUS_TERKONTROL: STATUS_TERKONTROL,
    PEMETAAN_STATUS_SELARAS: PEMETAAN_STATUS_SELARAS,
    kunciNomor: kunciNomor,
    tanggalIso: tanggalIso,
    usulanNormalisasiNomor: usulanNormalisasiNomor,
    apakahNomorKiKhusus: apakahNomorKiKhusus,
    kunciTanpaUnsurVarian: kunciTanpaUnsurVarian,
    cariVarianTf: cariVarianTf,
    periksaDuplikat: periksaDuplikat,
    normalisasiStatus: normalisasiStatus,
    apakahStatusTerkontrol: apakahStatusTerkontrol,
    opsiStatus: opsiStatus,
    validasiTonggak: validasiTonggak,
    apakahStatusSelesaiEksekusi: apakahStatusSelesaiEksekusi,
    turunkanEksekusi: turunkanEksekusi,
    statusRingkasEfektif: statusRingkasEfektif,
    apakahSelesaiEfektif: apakahSelesaiEfektif,
    terapkanAturanEksekusi: terapkanAturanEksekusi,
    parseTk1Rows: parseTk1Rows,
    apakahStatusSelaras: apakahStatusSelaras,
    barisTerakhirDasbor: barisTerakhirDasbor,
    klasifikasikan: klasifikasikan,
    cocokkanTk1: cocokkanTk1,
    buatCsvPencocokan: buatCsvPencocokan,
    periksaImpor: periksaImpor,
    KATEGORI_QC: KATEGORI_QC,
    AMBANG_AGING: AMBANG_AGING,
    SUMBER_VERIFIKASI: SUMBER_VERIFIKASI,
    semuaTanggalIso: semuaTanggalIso,
    selCsvAman: selCsvAman,
    tahunBukuBaris: tahunBukuBaris,
    tahunRegisterNomor: tahunRegisterNomor,
    pemohonBaris: pemohonBaris,
    checklistTahapan: checklistTahapan,
    ringkasChecklist: ringkasChecklist,
    qcKelengkapan: qcKelengkapan,
    saringTemuanQc: saringTemuanQc,
    buatCsvQc: buatCsvQc,
    definisiTahun: definisiTahun,
    labelCakupan: labelCakupan,
    tonggakTerakhir: tonggakTerakhir,
    kategoriAging: kategoriAging,
    agingPerkara: agingPerkara,
    teksAmbangAging: teksAmbangAging,
    perubahanPenting: perubahanPenting,
    ringkasanPerubahan: ringkasanPerubahan,
    riwayatPerkara: riwayatPerkara,
    diffImpor: diffImpor,
    snapshotPraImpor: snapshotPraImpor,
    validasiSumberVerifikasi: validasiSumberVerifikasi,
    bolehTulisDariDataTermuat: bolehTulisDariDataTermuat,
    tandaTanganDiffImpor: tandaTanganDiffImpor,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Sistem;
  } else {
    global.Sistem = Sistem;
  }
})(typeof window !== 'undefined' ? window : this);
