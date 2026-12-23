/**
 * sistem.js — Logika murni SYS-01 s.d. SYS-04 Kertas Kerja PRK (Frontend v3.6.0).
 *
 * SYS-01 Pencocokan TK1/SIPP (parser cetak_form + klasifikasi, read-only).
 * SYS-02 Validasi/normalisasi nomor perkara, varian TF/PU/KI, duplikat.
 * SYS-03 Status tahapan terkontrol + validasi tonggak wajib.
 * SYS-04 Aturan selesai Eksekusi (penetapan saja tidak otomatis selesai).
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
      if (/^[ \t]*[=+\-@]/.test(s)) s = "'" + s;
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
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Sistem;
  } else {
    global.Sistem = Sistem;
  }
})(typeof window !== 'undefined' ? window : this);
