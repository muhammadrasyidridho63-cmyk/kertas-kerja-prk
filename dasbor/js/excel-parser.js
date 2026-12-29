/**
 * excel-parser.js
 * Parser Excel (.xlsx / .xls) berbasis deteksi header kolom.
 * Memperbaiki bug parser lama yang memetakan tanggal secara posisi array (dates[0]/dates[1]/dates[last]).
 * Aturan status & tahap disamakan persis dengan backend/04_PerkaraService.gs.
 */

(function () {
  var MONTHS_MAP_ID = {
    januari: 1, jan: 1,
    februari: 2, feb: 2, pebruari: 2,
    maret: 3, mar: 3,
    april: 4, apr: 4,
    mei: 5, may: 5,
    juni: 6, jun: 6,
    juli: 7, jul: 7,
    agustus: 8, agu: 8, agt: 8, aug: 8,
    september: 9, sep: 9, sept: 9,
    oktober: 10, okt: 10, oct: 10,
    november: 11, nov: 11, nopember: 11, nop: 11,
    desember: 12, des: 12, dec: 12,
  };

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function isValidIso(str) {
    return typeof str === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(str.trim());
  }

  function ensureSheetJSLoaded() {
    return new Promise(function (resolve, reject) {
      if (typeof XLSX !== 'undefined') {
        resolve();
        return;
      }
      var script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
      script.onload = function () {
        if (typeof XLSX !== 'undefined') resolve();
        else reject(new Error('Library SheetJS gagal diinisialisasi.'));
      };
      script.onerror = function () {
        reject(new Error('Gagal memuat library pembaca Excel (SheetJS). Periksa koneksi internet Anda.'));
      };
      document.head.appendChild(script);
    });
  }

  function cellToText(val) {
    if (val === null || val === undefined) return '';
    // Konversi serial tanggal Excel secara UTC-safe agar tidak bergeser 1 hari di WIB
    if (typeof val === 'number' && val > 20000 && val < 80000) {
      var d = new Date(Date.UTC(1899, 11, 30) + Math.round(val) * 86400000);
      if (!isNaN(d.getTime())) {
        return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
      }
    }
    if (val instanceof Date && !isNaN(val.getTime())) {
      return val.getUTCFullYear() + '-' + pad2(val.getUTCMonth() + 1) + '-' + pad2(val.getUTCDate());
    }
    return String(val).replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  }

  function parseTanggalTeks(text) {
    if (text === null || text === undefined) return '-';
    var s = String(text).trim();
    if (!s || s === '-') return '-';

    var mIso = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (mIso) {
      return mIso[1] + '-' + pad2(Number(mIso[2])) + '-' + pad2(Number(mIso[3]));
    }

    var reId = /(\d{1,2})\s*([A-Za-z.]+)\s*(\d{4})/g;
    var mId;
    while ((mId = reId.exec(s)) !== null) {
      var monKey = mId[2].replace(/\./g, '').toLowerCase();
      if (MONTHS_MAP_ID[monKey]) {
        return mId[3] + '-' + pad2(MONTHS_MAP_ID[monKey]) + '-' + pad2(Number(mId[1]));
      }
    }

    var mDmy = s.match(/(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
    if (mDmy) {
      return mDmy[3] + '-' + pad2(Number(mDmy[2])) + '-' + pad2(Number(mDmy[1]));
    }

    return '-';
  }

  function isPureDateLine(line) {
    var s = String(line || '').trim();
    if (!s || s === '-') return true;
    if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}$/.test(s)) return true;
    if (/^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}$/.test(s)) return true;
    var m = s.match(/^(\d{1,2})\s*([A-Za-z.]+)\s*(\d{4})$/);
    if (m && MONTHS_MAP_ID[m[2].replace(/\./g, '').toLowerCase()]) return true;
    return false;
  }

  function ekstrakPemohonBersih(raw) {
    if (!raw) return '-';
    var lines = String(raw).split(/\r?\n/).map(function (l) { return l.trim(); }).filter(function (l) {
      return l && !isPureDateLine(l);
    });
    return lines.length > 0 ? lines.join(' / ') : '-';
  }

  function normHeader(str) {
    return String(str || '').toUpperCase().replace(/\s+/g, ' ').trim();
  }

  function findHeaderRow(rows, stage) {
    var maxScan = Math.min(rows.length, 12);
    for (var r = 0; r < maxScan; r++) {
      var row = rows[r] || [];
      for (var c = 0; c < Math.min(row.length, 5); c++) {
        var h = normHeader(row[c]);
        if (h.indexOf('NOMOR PERKARA') !== -1 || h === 'NO. PERKARA') {
          return r;
        }
      }
    }
    return stage === 'Kasasi' ? 5 : (stage === 'Eksekusi' ? 5 : 4);
  }

  function buildCombinedHeaders(rows, headerRowIdx, stage) {
    var top = rows[headerRowIdx] || [];
    var sub = (stage === 'Eksekusi' && rows[headerRowIdx + 1]) ? rows[headerRowIdx + 1] : [];
    var maxLen = Math.max(top.length, sub.length, 18);
    var combined = [];
    for (var i = 0; i < maxLen; i++) {
      var t = normHeader(top[i]);
      var s = normHeader(sub[i]);
      if (stage === 'Eksekusi' && s) {
        combined.push(s);
      } else {
        combined.push(t || s);
      }
    }
    return combined;
  }

  function findCol(headers, matchers, fallbackIdx) {
    for (var m = 0; m < matchers.length; m++) {
      var re = matchers[m];
      for (var i = 0; i < headers.length; i++) {
        if (headers[i] && re.test(headers[i])) return i;
      }
    }
    return fallbackIdx;
  }

  function getCell(row, idx) {
    if (idx === undefined || idx === null || idx < 0 || idx >= row.length) return '';
    return cellToText(row[idx]);
  }

  function normalizeNo(val) {
    var s = String(val || '').trim();
    if (/^\d+(\.0+)?$/.test(s)) return Number(s);
    return s;
  }

  function detectColumnMap(headers, stage) {
    if (stage === 'Banding') {
      return {
        no: findCol(headers, [/^NO\.?$/], 0),
        noPerkara: findCol(headers, [/^NOMOR PERKARA$/], 1),
        aktaPemohon: findCol(headers, [/AKTA BANDING/, /PEMOHON BANDING/], 2),
        tglBeritahuDaftar: findCol(headers, [/PEMBERITAHUAN PERNYATAAN/], 3),
        tglTerimaMemori: findCol(headers, [/TERIMA MEMORI/], 4),
        tglBeritahuMemori: findCol(headers, [/PEMBERITAHUAN MEMORI/], 5),
        tglTerimaKontra: findCol(headers, [/TERIMA KONTRA/], 6),
        tglBeritahuKontra: findCol(headers, [/PEMBERITAHUAN KONTRA/], 7),
        tglInzage: findCol(headers, [/INZAGE/], 8),
        tglKirim: findCol(headers, [/PENGIRIMAN BERKAS/], 9),
        noUpaya: findCol(headers, [/NOMOR PERKARA BANDING/, /NO\.?\s*PUTUSAN BANDING/], 10),
        tglPutus: findCol(headers, [/TANGGAL PUTUSAN BANDING/, /TGL\.?\s*PUTUSAN/], 11),
        tglTerimaKembali: findCol(headers, [/PENERIMAAN KEMBALI/], 12),
        tglBeritahuPutus: findCol(headers, [/PEMBERITAHUAN PUTUSAN/], 13),
        statusAsli: findCol(headers, [/STATUS BANDING/, /^STATUS$/], 14),
        idSistem: findCol(headers, [/^ID_SISTEM$/], 15),
      };
    }

    if (stage === 'Kasasi') {
      return {
        no: findCol(headers, [/^NO\.?$/], 0),
        noPerkara: findCol(headers, [/^NOMOR PERKARA$/], 1),
        aktaPemohon: findCol(headers, [/AKTA PEMOHON/, /PEMOHON KASASI/], 2),
        tglBeritahuDaftar: findCol(headers, [/PEMBERITAHUAN PERMOHONAN/], 3),
        tglTerimaMemori: findCol(headers, [/TERIMA MEMORI/], 4),
        tglBeritahuMemori: findCol(headers, [/PEMBERITAHUAN MEMORI/], 5),
        tglTerimaKontra: findCol(headers, [/TERIMA KONTRA/], 6),
        tglBeritahuKontra: findCol(headers, [/PEMBERITAHUAN KONTRA/], 7),
        tglKirim: findCol(headers, [/PENGIRIMAN BERKAS/], 8),
        tglPutus: findCol(headers, [/TANGGAL PUTUSAN KASASI/, /TGL\.?\s*PUTUSAN/], 9),
        noUpaya: findCol(headers, [/NOMOR PERKARA KASASI/, /NO\.?\s*PUTUSAN KASASI/], 10),
        tglTerimaKembali: findCol(headers, [/PENERIMAAN KEMBALI/], 11),
        tglBeritahuPutus: findCol(headers, [/PEMBERITAHUAN PUTUSAN/], 12),
        statusAsli: findCol(headers, [/STATUS KASASI/, /^STATUS$/], 13),
        idSistem: findCol(headers, [/^ID_SISTEM$/], 14),
      };
    }

    if (stage === 'PK') {
      return {
        no: findCol(headers, [/^NO\.?$/], 0),
        noPerkara: findCol(headers, [/^NOMOR PERKARA$/], 1),
        pemohon: findCol(headers, [/PEMOHON PK/], 2),
        tglAktaPk: findCol(headers, [/TANGGAL AKTA PK/], 3),
        tglBeritahuDaftar: findCol(headers, [/PEMBERITAHUAN PERMOHONAN/], 4),
        tglTerimaMemori: findCol(headers, [/TANDA TERIMA MEMORI/], 5),
        tglBeritahuMemori: findCol(headers, [/PEMBERITAHUAN TANDA TERIMA MEMORI/, /PEMBERITAHUAN.*MEMORI PK/], 6),
        tglTerimaKontra: findCol(headers, [/TANDA TERIMA KONTRA/], 7),
        tglBeritahuKontra: findCol(headers, [/PEMBERITAHUAN KONTRA/], 8),
        tglSumpahNovum: findCol(headers, [/NOVUM/], 9),
        tglKirim: findCol(headers, [/PENGIRIMAN BERKAS/], 10),
        noUpaya: findCol(headers, [/NOMOR PUTUSAN PK/, /NOMOR PERKARA PK/], 11),
        tglPutus: findCol(headers, [/TANGGAL PUTUSAN PK/], 12),
        tglTerimaKembali: findCol(headers, [/PENERIMAAN BERKAS PK/, /PENERIMAAN KEMBALI/], 13),
        tglBeritahuPutus: findCol(headers, [/PEMBERITAHUAN PUTUSAN PK/], 14),
        tglPengarsipan: findCol(headers, [/PENGARSIPAN/], 15),
        statusAsli: findCol(headers, [/STATUS PK/, /^STATUS$/], 16),
        idSistem: findCol(headers, [/^ID_SISTEM$/], 17),
      };
    }

    // Eksekusi
    return {
      no: findCol(headers, [/^NO\.?$/], 0),
      noPerkara: findCol(headers, [/^NOMOR PERKARA$/], 1),
      jenisPerkara: findCol(headers, [/JENIS PERKARA/], 2),
      tglSkBht: findCol(headers, [/SURAT KETERANGAN BHT/], 3),
      tglBeritahuBht: findCol(headers, [/PEMBERITAHUAN PUTUSAN BHT/], 4),
      tglPermohonan: findCol(headers, [/PERMOHONAN EKSEKUSI/], 5),
      tglPanggilan: findCol(headers, [/PANGGILAN/], 6),
      tglPenetapan: findCol(headers, [/^PENETAPAN EKSEKUSI$/], 7),
      tglTeguran: findCol(headers, [/TEGURAN/], 8),
      tglPenetapanMedia: findCol(headers, [/PENETAPAN PENGUMUMAN/], 9),
      tglPengumumanMedia: findCol(headers, [/^PENGUMUMAN DI MEDIA/], 10),
      tglSuratPresiden: findCol(headers, [/PRESIDEN/], 11),
      statusAsli: findCol(headers, [/^KET\.?$/, /KETERANGAN/, /STATUS/], 12),
      idSistem: findCol(headers, [/^ID_SISTEM$/], 13),
    };
  }

  function parseWorkbookToCases(workbook, fileNameOpt) {
    var sheetMatchers = [
      { stage: 'Banding', prefix: 'BND', test: function (n) { return n.indexOf('BANDING') !== -1; } },
      { stage: 'Kasasi', prefix: 'KAS', test: function (n) { return n.indexOf('KASASI') !== -1; } },
      { stage: 'PK', prefix: 'PK', test: function (n) { return n === 'PK' || n.indexOf('PK') !== -1 || n.indexOf('PENINJAUAN') !== -1; } },
      { stage: 'Eksekusi', prefix: 'EKS', test: function (n) { return n.indexOf('EKSEKUSI') !== -1; } },
    ];

    var cases = [];
    var detectedSheets = [];
    var summaryByStage = {
      Banding: { total: 0, selesai: 0, proses: 0 },
      Kasasi: { total: 0, selesai: 0, proses: 0 },
      PK: { total: 0, selesai: 0, proses: 0 },
      Eksekusi: { total: 0, selesai: 0, proses: 0 },
    };
    var warnings = [];

    sheetMatchers.forEach(function (matcher) {
      var actualName = workbook.SheetNames.find(function (n) {
        return matcher.test(String(n || '').trim().toUpperCase());
      });
      if (!actualName) {
        warnings.push('Sheet ' + matcher.stage.toUpperCase() + ' tidak ditemukan di file Excel.');
        return;
      }
      detectedSheets.push({ stage: matcher.stage, sheetName: actualName });

      var sheet = workbook.Sheets[actualName];
      var rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', raw: true });
      var headerRowIdx = findHeaderRow(rows, matcher.stage);
      var headers = buildCombinedHeaders(rows, headerRowIdx, matcher.stage);
      var col = detectColumnMap(headers, matcher.stage);

      var dataStartIdx = headerRowIdx + 1;
      if (matcher.stage === 'Eksekusi' && rows[dataStartIdx]) {
        var subText = normHeader((rows[dataStartIdx] || []).join(' '));
        if (subText.indexOf('PERMOHONAN EKSEKUSI') !== -1 || subText.indexOf('SURAT KETERANGAN') !== -1) {
          dataStartIdx += 1;
        }
      }
      // Lewati baris penomoran kolom seperti [1, 2, 3, ...]
      if (rows[dataStartIdx]) {
        var c0 = cellToText(rows[dataStartIdx][0]);
        var c1 = cellToText(rows[dataStartIdx][1]);
        if (/^\d+(\.0+)?$/.test(c0) && /^\d+(\.0+)?$/.test(c1)) {
          dataStartIdx += 1;
        }
      }

      var seq = 0;
      for (var r = dataStartIdx; r < rows.length; r++) {
        var row = rows[r];
        if (!Array.isArray(row) || row.length < 2) continue;
        var noPerkara = getCell(row, col.noPerkara);
        if (!noPerkara || noPerkara === '-' || noPerkara.length < 3) continue;
        var rawNo = getCell(row, col.no);
        if (/^\d+(\.0+)?$/.test(rawNo) && /^\d+(\.0+)?$/.test(noPerkara)) continue;
        // Saring baris sampah yang tidak memiliki tanda '/' (kecuali jika format khusus)
        if (noPerkara.indexOf('/') === -1 && !/PTUN|KI\.|PK|G/i.test(noPerkara)) continue;

        seq++;
        var noVal = normalizeNo(rawNo) || seq;
        var existingId = getCell(row, col.idSistem);
        var caseId = existingId || ('IMP-' + matcher.prefix + '-' + pad2(seq));

        var item;
        if (matcher.stage === 'Banding') {
          var aktaB = getCell(row, col.aktaPemohon);
          var daftarB = parseTanggalTeks(aktaB);
          if (daftarB === '-') daftarB = parseTanggalTeks(getCell(row, col.tglBeritahuDaftar));
          var kirimB = parseTanggalTeks(getCell(row, col.tglKirim));
          var putusB = parseTanggalTeks(getCell(row, col.tglPutus));
          var kembaliB = parseTanggalTeks(getCell(row, col.tglTerimaKembali));
          var beritahuPutusB = parseTanggalTeks(getCell(row, col.tglBeritahuPutus));
          var statusAsliB = getCell(row, col.statusAsli);
          var isDoneB = isValidIso(putusB);
          var tahapB;
          if (isDoneB) {
            if (statusAsliB) tahapB = statusAsliB;
            else if (isValidIso(beritahuPutusB)) tahapB = 'Pemberitahuan Putusan Banding';
            else if (isValidIso(kembaliB)) tahapB = 'Berkas Kembali dari PT.TUN';
            else tahapB = 'Sudah Putus (Menunggu Berkas Kembali)';
          } else {
            if (statusAsliB) tahapB = statusAsliB;
            else if (isValidIso(kirimB)) tahapB = 'Berkas Dikirim ke PT.TUN';
            else if (parseTanggalTeks(getCell(row, col.tglInzage)) !== '-') tahapB = 'Inzage';
            else if (parseTanggalTeks(getCell(row, col.tglTerimaMemori)) !== '-' || parseTanggalTeks(getCell(row, col.tglTerimaKontra)) !== '-') tahapB = 'Memori / Kontra Memori';
            else tahapB = 'Pernyataan Banding';
          }
          item = {
            id: caseId,
            no: noVal,
            stage: 'Banding',
            noPerkara: noPerkara,
            pemohon: ekstrakPemohonBersih(aktaB),
            daftar: daftarB,
            kirim: kirimB,
            noUpaya: getCell(row, col.noUpaya) || '-',
            putus: putusB,
            status: isDoneB ? 'Putus / Selesai' : 'Dalam Proses',
            tahap: tahapB,
            detail: {
              aktaPemohon: aktaB,
              tglPemberitahuanPernyataan: getCell(row, col.tglBeritahuDaftar),
              tglTerimaMemori: getCell(row, col.tglTerimaMemori),
              tglPemberitahuanMemori: getCell(row, col.tglBeritahuMemori),
              tglTerimaKontraMemori: getCell(row, col.tglTerimaKontra),
              tglPemberitahuanKontraMemori: getCell(row, col.tglBeritahuKontra),
              tglInzage: getCell(row, col.tglInzage),
              tglKirimBerkas: getCell(row, col.tglKirim),
              noPerkaraUpaya: getCell(row, col.noUpaya),
              tglPutusan: getCell(row, col.tglPutus),
              tglTerimaKembali: getCell(row, col.tglTerimaKembali),
              tglPemberitahuanPutusan: getCell(row, col.tglBeritahuPutus),
              statusAsli: statusAsliB,
            },
          };
        } else if (matcher.stage === 'Kasasi') {
          var aktaK = getCell(row, col.aktaPemohon);
          var daftarK = parseTanggalTeks(aktaK);
          if (daftarK === '-') daftarK = parseTanggalTeks(getCell(row, col.tglBeritahuDaftar));
          var kirimK = parseTanggalTeks(getCell(row, col.tglKirim));
          var putusK = parseTanggalTeks(getCell(row, col.tglPutus));
          var kembaliK = parseTanggalTeks(getCell(row, col.tglTerimaKembali));
          var beritahuPutusK = parseTanggalTeks(getCell(row, col.tglBeritahuPutus));
          var statusAsliK = getCell(row, col.statusAsli);
          var isDoneK = isValidIso(putusK);
          var tahapK;
          if (isDoneK) {
            if (statusAsliK) tahapK = statusAsliK;
            else if (isValidIso(beritahuPutusK)) tahapK = 'Pemberitahuan Putusan Kasasi';
            else if (isValidIso(kembaliK)) tahapK = 'Berkas Kembali dari MA';
            else tahapK = 'Sudah Putus (Menunggu Berkas Kembali)';
          } else {
            if (statusAsliK) tahapK = statusAsliK;
            else if (isValidIso(kirimK)) tahapK = 'Berkas Dikirim ke MA';
            else if (parseTanggalTeks(getCell(row, col.tglTerimaMemori)) !== '-' || parseTanggalTeks(getCell(row, col.tglTerimaKontra)) !== '-') tahapK = 'Memori / Kontra Memori';
            else tahapK = 'Pernyataan Kasasi';
          }
          item = {
            id: caseId,
            no: noVal,
            stage: 'Kasasi',
            noPerkara: noPerkara,
            pemohon: ekstrakPemohonBersih(aktaK),
            daftar: daftarK,
            kirim: kirimK,
            noUpaya: getCell(row, col.noUpaya) || '-',
            putus: putusK,
            status: isDoneK ? 'Putus / Selesai' : 'Dalam Proses',
            tahap: tahapK,
            detail: {
              aktaPemohon: aktaK,
              tglPemberitahuanPernyataan: getCell(row, col.tglBeritahuDaftar),
              tglTerimaMemori: getCell(row, col.tglTerimaMemori),
              tglPemberitahuanMemori: getCell(row, col.tglBeritahuMemori),
              tglTerimaKontraMemori: getCell(row, col.tglTerimaKontra),
              tglPemberitahuanKontraMemori: getCell(row, col.tglBeritahuKontra),
              tglKirimBerkas: getCell(row, col.tglKirim),
              tglPutusan: getCell(row, col.tglPutus),
              noPerkaraUpaya: getCell(row, col.noUpaya),
              tglTerimaKembali: getCell(row, col.tglTerimaKembali),
              tglPemberitahuanPutusan: getCell(row, col.tglBeritahuPutus),
              statusAsli: statusAsliK,
            },
          };
        } else if (matcher.stage === 'PK') {
          var pemP = getCell(row, col.pemohon) || '-';
          var daftarP = parseTanggalTeks(getCell(row, col.tglAktaPk));
          var kirimP = parseTanggalTeks(getCell(row, col.tglKirim));
          var putusP = parseTanggalTeks(getCell(row, col.tglPutus));
          var kembaliP = parseTanggalTeks(getCell(row, col.tglTerimaKembali));
          var beritahuPutusP = parseTanggalTeks(getCell(row, col.tglBeritahuPutus));
          var arsipP = parseTanggalTeks(getCell(row, col.tglPengarsipan));
          var novumP = parseTanggalTeks(getCell(row, col.tglSumpahNovum));
          var statusAsliP = getCell(row, col.statusAsli);
          var isDoneP = isValidIso(putusP);
          var tahapP;
          if (isDoneP) {
            if (statusAsliP) tahapP = statusAsliP;
            else if (isValidIso(arsipP)) tahapP = 'Pemberitahuan & Arsip PK';
            else if (isValidIso(beritahuPutusP)) tahapP = 'Pemberitahuan Putusan PK';
            else if (isValidIso(kembaliP)) tahapP = 'Berkas Kembali dari MA';
            else tahapP = 'Sudah Putus (Menunggu Berkas Kembali)';
          } else {
            if (statusAsliP) tahapP = statusAsliP;
            else if (isValidIso(kirimP)) tahapP = isValidIso(novumP) ? 'Berkas Dikirim ke MA (Sumpah Novum: ' + novumP + ')' : 'Berkas Dikirim ke MA';
            else if (parseTanggalTeks(getCell(row, col.tglTerimaMemori)) !== '-' || parseTanggalTeks(getCell(row, col.tglTerimaKontra)) !== '-') tahapP = 'Memori / Kontra Memori';
            else tahapP = 'Pernyataan PK';
          }
          item = {
            id: caseId,
            no: noVal,
            stage: 'PK',
            noPerkara: noPerkara,
            pemohon: pemP,
            daftar: daftarP,
            kirim: kirimP,
            noUpaya: getCell(row, col.noUpaya) || '-',
            putus: putusP,
            status: isDoneP ? 'Putus / Selesai' : 'Dalam Proses',
            tahap: tahapP,
            detail: {
              aktaPemohon: '',
              pemohonAsli: pemP,
              tglAktaPk: getCell(row, col.tglAktaPk),
              tglPemberitahuanPernyataan: getCell(row, col.tglBeritahuDaftar),
              tglTerimaMemori: getCell(row, col.tglTerimaMemori),
              tglPemberitahuanMemori: getCell(row, col.tglBeritahuMemori),
              tglTerimaKontraMemori: getCell(row, col.tglTerimaKontra),
              tglPemberitahuanKontraMemori: getCell(row, col.tglBeritahuKontra),
              tglSumpahNovum: getCell(row, col.tglSumpahNovum),
              tglKirimBerkas: getCell(row, col.tglKirim),
              noPerkaraUpaya: getCell(row, col.noUpaya),
              tglPutusan: getCell(row, col.tglPutus),
              tglTerimaKembali: getCell(row, col.tglTerimaKembali),
              tglPemberitahuanPutusan: getCell(row, col.tglBeritahuPutus),
              tglPengarsipan: getCell(row, col.tglPengarsipan),
              statusAsli: statusAsliP,
            },
          };
        } else {
          var jenisE = getCell(row, col.jenisPerkara) || '-';
          var daftarE = parseTanggalTeks(getCell(row, col.tglPermohonan));
          var kirimE = parseTanggalTeks(getCell(row, col.tglPenetapan));
          var suratE = parseTanggalTeks(getCell(row, col.tglSuratPresiden));
          var statusAsliE = getCell(row, col.statusAsli);
          // SYS-04: tanggal penetapan saja TIDAK membuat Eksekusi selesai.
          // Selesai hanya bila status akhir eksplisit istilah selesai
          // terkontrol (window.Sistem dari sistem.js).
          var turunanE = window.Sistem
            ? window.Sistem.turunkanEksekusi(statusAsliE, kirimE, daftarE)
            : { status: 'Dalam Proses', tahap: statusAsliE || 'Dalam Proses', selesai: false };
          var isDoneE = turunanE.selesai;
          item = {
            id: caseId,
            no: noVal,
            stage: 'Eksekusi',
            noPerkara: noPerkara,
            pemohon: jenisE,
            daftar: daftarE,
            kirim: kirimE,
            noUpaya: isValidIso(suratE) ? 'Surat Presiden/DPR: ' + suratE : '-',
            putus: isDoneE ? kirimE : '-',
            status: isDoneE ? 'Putus / Selesai' : 'Dalam Proses',
            tahap: turunanE.tahap,
            detail: {
              jenisPerkara: jenisE,
              tglSkBht: getCell(row, col.tglSkBht),
              tglPemberitahuanBht: getCell(row, col.tglBeritahuBht),
              tglPermohonan: getCell(row, col.tglPermohonan),
              tglPanggilan: getCell(row, col.tglPanggilan),
              tglPenetapan: getCell(row, col.tglPenetapan),
              tglTeguran: getCell(row, col.tglTeguran),
              tglPenetapanMedia: getCell(row, col.tglPenetapanMedia),
              tglPengumumanMedia: getCell(row, col.tglPengumumanMedia),
              tglSuratPresidenDpr: getCell(row, col.tglSuratPresiden),
              statusAsli: statusAsliE,
            },
          };
        }

        cases.push(item);
        summaryByStage[matcher.stage].total += 1;
        if (item.status === 'Putus / Selesai') summaryByStage[matcher.stage].selesai += 1;
        else summaryByStage[matcher.stage].proses += 1;
      }
    });

    // Hitung sebaran tahun & tahun dominan (juga deteksi tahun dari nama file jika ada)
    var yearCounts = {};
    cases.forEach(function (c) {
      if (isValidIso(c.daftar)) {
        var y = c.daftar.slice(0, 4);
        yearCounts[y] = (yearCounts[y] || 0) + 1;
      } else if (isValidIso(c.putus)) {
        var yp = c.putus.slice(0, 4);
        yearCounts[yp] = (yearCounts[yp] || 0) + 1;
      }
    });
    var fileYear = null;
    if (fileNameOpt) {
      var mFile = String(fileNameOpt).match(/\b(20\d{2})\b/);
      if (mFile) fileYear = Number(mFile[1]);
    }
    var sortedYears = Object.entries(yearCounts).sort(function (a, b) { return b[1] - a[1]; });
    var dominantYear = fileYear || (sortedYears.length > 0 ? Number(sortedYears[0][0]) : new Date().getFullYear());

    return {
      cases: cases,
      summaryByStage: summaryByStage,
      detectedSheets: detectedSheets,
      dominantYear: dominantYear,
      fileYear: fileYear,
      yearBreakdown: yearCounts,
      warnings: warnings,
    };
  }

  window.ExcelParser = {
    ensureSheetJSLoaded: ensureSheetJSLoaded,
    parseWorkbookToCases: parseWorkbookToCases,
    parseTanggalTeks: parseTanggalTeks,
    isValidIso: isValidIso,
    ekstrakPemohonBersih: ekstrakPemohonBersih,
  };
})();
