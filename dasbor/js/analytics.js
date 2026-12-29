/**
 * analytics.js
 * Perhitungan KPI, tren bulanan, durasi rata-rata, keterkaitan lintas tahapan,
 * monitoring menunggu berkas kembali, aktivitas terbaru, dan mesin Audit QC 100% dinamis.
 */

(function () {
  var STAGES = ['Banding', 'Kasasi', 'PK', 'Eksekusi'];
  var MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

  function isValidDateStr(str) {
    if (!str || typeof str !== 'string') return false;
    var s = str.trim();
    if (!s || s === '-') return false;
    var m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return false;
    var y = Number(m[1]);
    var mo = Number(m[2]);
    var da = Number(m[3]);
    var d = new Date(Date.UTC(y, mo - 1, da));
    return !isNaN(d.getTime()) &&
      d.getUTCFullYear() === y &&
      d.getUTCMonth() === mo - 1 &&
      d.getUTCDate() === da;
  }

  function parseAnyDateIso(val) {
    if (!val) return null;
    var s = String(val).trim();
    if (!s || s === '-') return null;
    if (window.ExcelParser && typeof window.ExcelParser.parseTanggalTeks === 'function') {
      var iso = window.ExcelParser.parseTanggalTeks(s);
      return iso !== '-' ? iso : null;
    }
    return isValidDateStr(s) ? s : null;
  }

  function diffDays(startStr, endStr) {
    if (!isValidDateStr(startStr) || !isValidDateStr(endStr)) return null;
    var s = new Date(startStr + 'T00:00:00');
    var e = new Date(endStr + 'T00:00:00');
    var diff = Math.round((e - s) / 86400000);
    return diff >= 0 ? diff : null;
  }

  function formatDateID(str) {
    var iso = parseAnyDateIso(str);
    if (!iso) return (str && String(str).trim() && String(str).trim() !== '-') ? String(str).trim() : '-';
    var d = new Date(iso + 'T00:00:00');
    return String(d.getDate()).padStart(2, '0') + ' ' + MONTHS_SHORT[d.getMonth()] + ' ' + d.getFullYear();
  }

  // Normalisasi nomor perkara satu pintu (B-03/B-06/B-07): trim, huruf besar,
  // spasi berurutan diringkas. Format yang hanya beda spasi/huruf tidak lagi
  // memutus keterkaitan lintas tahapan.
  function normalizeNoPerkara(val) {
    return String(val === null || val === undefined ? '' : val).trim().toUpperCase().replace(/\s+/g, ' ');
  }

  function hasValue(val) {
    var s = String(val === null || val === undefined ? '' : val).trim();
    return s !== '' && s !== '-';
  }

  // SYS-04: Eksekusi hanya selesai bila status akhir eksplisit istilah
  // selesai terkontrol; tanggal penetapan saja tidak cukup. Logika satu
  // pintu di sistem.js (window.Sistem); fallback status tersimpan.
  function apakahSelesai(c) {
    if (window.Sistem && typeof window.Sistem.apakahSelesaiEfektif === 'function') {
      return window.Sistem.apakahSelesaiEfektif(c);
    }
    return !!c && c.status === 'Putus / Selesai';
  }

  // Normalisasi nama pemohon: huruf kecil, tanda baca tepi dibuang, pemohon
  // majemuk "A / B" dibandingkan sebagai himpunan (urutan tidak penting).
  function normalizePemohon(val) {
    return String(val === null || val === undefined ? '' : val)
      .split('/')
      .map(function (part) {
        return part.trim().toLowerCase().replace(/\s+/g, ' ').replace(/^[.,;:\-]+|[.,;:\-]+$/g, '').trim();
      })
      .filter(Boolean)
      .sort()
      .join(' / ');
  }

  // B-01/B-03: kategori "perlu dilengkapi / perlu verifikasi" — TERPISAH dari
  // anomali QC. Isinya hal yang patut dipertanyakan tetapi belum tentu salah
  // (memori/kontra bisa memang tidak diajukan; pemohon upaya bisa beda pihak).
  function detectCompletionNotes(cases) {
    var notes = [];

    // B-03: nomor sama, nama Pemohon berbeda antar-tahapan.
    // Hanya Banding/Kasasi/PK: pada Eksekusi c.pemohon adalah jenis perkara.
    var byNomor = {};
    cases.forEach(function (c) {
      if (c.stage === 'Eksekusi') return;
      var k = normalizeNoPerkara(c.noPerkara);
      if (!k || !hasValue(c.pemohon)) return;
      if (!byNomor[k]) byNomor[k] = [];
      byNomor[k].push(c);
    });
    Object.keys(byNomor).forEach(function (k) {
      var rows = byNomor[k];
      var stages = [];
      var names = {};
      rows.forEach(function (c) {
        if (stages.indexOf(c.stage) === -1) stages.push(c.stage);
        names[normalizePemohon(c.pemohon)] = true;
      });
      if (stages.length > 1 && Object.keys(names).length > 1) {
        notes.push({
          type: 'NAME_DIFF',
          stage: stages.join(' & '),
          caseId: rows[0].id,
          noPerkara: rows[0].noPerkara,
          title: 'Nama Pemohon berbeda antar-tahapan (' + stages.join(' & ') + ')',
          message: 'Perkara ' + rows[0].noPerkara + ' tercatat dengan nama Pemohon yang berbeda pada tahapan ' +
            stages.join(', ') + ': ' + rows.map(function (c) { return c.stage + ' = "' + c.pemohon + '"'; }).join('; ') +
            '. Perlu verifikasi: bisa salah ketik, bisa juga pemohon upaya memang pihak berbeda. Data tidak diubah otomatis.',
        });
      }
    });

    cases.forEach(function (c) {
      var det = c.detail || {};

      // Identitas baris kosong.
      var missingId = [];
      if (!hasValue(c.pemohon)) missingId.push(c.stage === 'Eksekusi' ? 'Jenis Perkara' : 'Pemohon');
      if (!isValidDateStr(c.daftar)) missingId.push('Tgl Daftar');
      if (missingId.length > 0) {
        notes.push({
          type: 'MISSING_IDENTITY',
          stage: c.stage,
          caseId: c.id,
          noPerkara: c.noPerkara,
          title: 'Identitas belum lengkap (' + c.stage + ')',
          message: 'Perkara ' + (c.noPerkara || '(tanpa nomor)') + ' pada ' + c.stage + ' belum terisi: ' + missingId.join(', ') + '.',
        });
      }

      // Checklist kosong padahal tonggak sesudahnya sudah terisi.
      var gaps = [];
      if (c.stage === 'Eksekusi') {
        if (hasValue(c.kirim) || hasValue(c.putus)) {
          if (!hasValue(det.tglPermohonan) && !hasValue(c.daftar)) gaps.push('Tgl Permohonan Eksekusi');
          if (!hasValue(det.tglPanggilan)) gaps.push('Tgl Panggilan ke Para Pihak');
        }
        // Teguran/media massa/surat Presiden-DPR kondisional: tidak ditandai.
      } else {
        if (hasValue(c.kirim) || hasValue(c.putus)) {
          if (!hasValue(det.tglTerimaMemori)) gaps.push('Terima Memori ' + c.stage);
          if (!hasValue(det.tglTerimaKontraMemori)) gaps.push('Terima Kontra Memori ' + c.stage);
        }
        if (hasValue(c.putus) && !hasValue(det.tglKirimBerkas) && !hasValue(c.kirim)) gaps.push('Pengiriman Berkas');
        // Inzage, sumpah novum (jika ada), pengarsipan: tidak ditandai.
      }
      if (gaps.length > 0) {
        notes.push({
          type: 'CHECKLIST_GAP',
          stage: c.stage,
          caseId: c.id,
          noPerkara: c.noPerkara,
          title: 'Checklist kosong sesudah tonggak berikutnya (' + c.stage + ')',
          message: 'Perkara ' + c.noPerkara + ' (' + c.stage + ') sudah melewati tonggak berikutnya tetapi belum terisi: ' +
            gaps.join(', ') + '. Verifikasi apakah memang tidak diajukan/tidak ada, atau belum dicatat.',
        });
      }
    });

    return notes;
  }

  function detectQcFindings(cases) {
    var findings = [];
    var stageMap = { Banding: [], Kasasi: [], PK: [], Eksekusi: [] };
    cases.forEach(function (c) {
      if (stageMap[c.stage]) stageMap[c.stage].push(c);
    });

    // 0. Nomor Perkara kosong: satu-satunya field wajib menurut form aplikasi.
    cases.forEach(function (c) {
      if (!hasValue(c.noPerkara)) {
        findings.push({
          type: 'MISSING_NO_PERKARA',
          severity: 'high',
          stage: c.stage,
          caseId: c.id,
          noPerkara: c.noPerkara || '',
          title: 'Nomor Perkara kosong (' + c.stage + ')',
          message: 'Baris ' + c.stage + ' No. urut ' + (c.no || '-') + ' tidak memiliki Nomor Perkara, padahal field ini wajib.',
        });
      }
    });

    STAGES.forEach(function (st) {
      var items = stageMap[st];

      // 1. Nomor urut (no) ganda dalam 1 tahapan & tahun buku yang sama
      // (Nomor urut di setiap tahun kertas kerja memang dimulai dari 1 lagi)
      var byNo = {};
      items.forEach(function (c) {
        var k = String(c.no === undefined || c.no === null ? '' : c.no).trim();
        if (!k) return;
        var yr = (c.tahunBuku && Number(c.tahunBuku) >= 2000)
          ? String(Number(c.tahunBuku))
          : (getDateYear(c.daftar) ? String(getDateYear(c.daftar)) : (getDateYear(c.putus) ? String(getDateYear(c.putus)) : 'TANPA_TAHUN'));
        var groupKey = yr + '::' + k;
        if (!byNo[groupKey]) byNo[groupKey] = { yr: yr, no: k, list: [] };
        byNo[groupKey].list.push(c);
      });
      Object.keys(byNo).forEach(function (gk) {
        var grp = byNo[gk];
        if (grp.list.length > 1) {
          var dupList = grp.list;
          var names = dupList.map(function (x) { return x.noPerkara; }).join(' & ');
          var yrSuffix = grp.yr !== 'TANPA_TAHUN' ? (' ' + grp.yr) : '';
          findings.push({
            type: 'DUP_NO',
            severity: 'high',
            stage: st,
            caseId: dupList[0].id,
            noPerkara: dupList[0].noPerkara,
            title: 'No. urut ' + grp.no + ' ganda (' + st + yrSuffix + ')',
            message: 'Nomor urut ' + grp.no + ' dipakai oleh ' + dupList.length + ' perkara pada ' + st + yrSuffix + ': ' + names + '.',
          });
        }
      });

      // 2. Nomor perkara duplikat dalam 1 tahapan yang sama
      var byCaseNo = {};
      items.forEach(function (c) {
        var k = normalizeNoPerkara(c.noPerkara);
        if (!k) return;
        if (!byCaseNo[k]) byCaseNo[k] = [];
        byCaseNo[k].push(c);
      });
      Object.keys(byCaseNo).forEach(function (k) {
        if (byCaseNo[k].length > 1) {
          var list = byCaseNo[k];
          findings.push({
            type: 'DUP_CASE',
            severity: 'high',
            stage: st,
            caseId: list[0].id,
            noPerkara: list[0].noPerkara,
            title: 'Nomor perkara ganda (' + st + ')',
            message: 'Perkara ' + list[0].noPerkara + ' tercatat ' + list.length + ' kali pada tahapan ' + st + '.',
          });
        }
      });

      // 3. Anomali kronologi tanggal & kelengkapan nomor upaya hukum
      items.forEach(function (c) {
        var dDaftar = parseAnyDateIso(c.daftar);
        var det = c.detail || {};

        if (dDaftar && st !== 'Eksekusi') {
          var checks = [
            { label: 'Terima Memori', val: det.tglTerimaMemori },
            { label: 'Terima Kontra Memori', val: det.tglTerimaKontraMemori },
            { label: 'Kirim Berkas', val: det.tglKirimBerkas || c.kirim },
            { label: 'Putusan', val: det.tglPutusan || c.putus },
          ];
          checks.forEach(function (chk) {
            var dChk = parseAnyDateIso(chk.val);
            if (dChk && dChk < dDaftar) {
              findings.push({
                type: 'DATE_ORDER',
                severity: 'high',
                stage: st,
                caseId: c.id,
                noPerkara: c.noPerkara,
                title: 'Anomali tanggal ' + chk.label + ' (' + st + ')',
                message: 'Tanggal ' + chk.label + ' pada ' + st + ' No. ' + (c.no || '-') + ' (' + c.noPerkara + ') tercatat ' + formatDateID(dChk) + ', lebih awal dari pendaftaran ' + formatDateID(dDaftar) + '.',
              });
            }
          });
        }

        // 4. Sudah putus tetapi Nomor Upaya Hukum kosong
        if (st !== 'Eksekusi' && isValidDateStr(c.putus)) {
          var noU = String(c.noUpaya || '').trim();
          if (!noU || noU === '-') {
            findings.push({
              type: 'MISSING_NO_UPAYA',
              severity: 'medium',
              stage: st,
              caseId: c.id,
              noPerkara: c.noPerkara,
              title: 'No. Putusan belum diisi (' + st + ')',
              message: 'Perkara ' + c.noPerkara + ' sudah memiliki tanggal putus (' + formatDateID(c.putus) + ') tetapi Nomor Upaya Hukum masih kosong.',
            });
          }
        }
      });
    });

    return findings;
  }

  function computeMetrics(cases, trendYear, opsi) {
    var total = cases.length;
    var selesai = cases.filter(apakahSelesai).length;
    var proses = total - selesai;

    var allDurKirim = [];
    var allDurPutus = [];
    var byStage = {};

    STAGES.forEach(function (st) {
      var items = cases.filter(function (c) { return c.stage === st; });
      var stTotal = items.length;
      var stSelesai = items.filter(apakahSelesai).length;
      var stProses = stTotal - stSelesai;

      var durKirimList = items.map(function (c) { return diffDays(c.daftar, c.kirim); }).filter(function (v) { return v !== null; });
      var durPutusList = items.map(function (c) { return diffDays(c.daftar, c.putus); }).filter(function (v) { return v !== null; });

      allDurKirim = allDurKirim.concat(durKirimList);
      allDurPutus = allDurPutus.concat(durPutusList);

      var avgKirim = durKirimList.length ? durKirimList.reduce(function (a, b) { return a + b; }, 0) / durKirimList.length : 0;
      var avgPutus = durPutusList.length ? durPutusList.reduce(function (a, b) { return a + b; }, 0) / durPutusList.length : 0;

      var extraNote = '';
      if (st === 'Eksekusi') {
        var tanah = items.filter(function (c) { return String(c.pemohon || '').toLowerCase().indexOf('tanah') !== -1; }).length;
        var kip = items.filter(function (c) { return String(c.pemohon || '').toLowerCase().indexOf('kip') !== -1; }).length;
        extraNote = tanah + ' Tanah & ' + kip + ' KIP';
      }

      byStage[st] = {
        total: stTotal,
        selesai: stSelesai,
        proses: stProses,
        pctSelesai: stTotal ? (stSelesai / stTotal) * 100 : 0,
        avgKirim: avgKirim,
        avgPutus: avgPutus,
        extraNote: extraNote,
        items: items,
      };
    });

    var overallAvgKirim = allDurKirim.length ? allDurKirim.reduce(function (a, b) { return a + b; }, 0) / allDurKirim.length : 0;
    var overallAvgPutus = allDurPutus.length ? allDurPutus.reduce(function (a, b) { return a + b; }, 0) / allDurPutus.length : 0;

    // Kumpulkan daftar tahun unik
    var yearsSet = {};
    cases.forEach(function (c) {
      if (isValidDateStr(c.daftar)) yearsSet[Number(c.daftar.slice(0, 4))] = true;
    });
    var availableYears = Object.keys(yearsSet).map(Number).sort(function (a, b) { return b - a; });
    var targetYear = trendYear || (availableYears.length ? availableYears[0] : 2026);

    // Tren bulanan Jan-Des untuk targetYear
    var monthly = {
      Banding: Array(12).fill(0),
      Kasasi: Array(12).fill(0),
      PK: Array(12).fill(0),
      Eksekusi: Array(12).fill(0),
    };
    var monthlyTotal = Array(12).fill(0);
    cases.forEach(function (c) {
      if (isValidDateStr(c.daftar)) {
        var d = new Date(c.daftar + 'T00:00:00');
        if (d.getFullYear() === Number(targetYear) && monthly[c.stage]) {
          var mIdx = d.getMonth();
          monthly[c.stage][mIdx] += 1;
          monthlyTotal[mIdx] += 1;
        }
      }
    });

    var peakIdx = 0;
    for (var mi = 1; mi < 12; mi++) {
      if (monthlyTotal[mi] > monthlyTotal[peakIdx]) peakIdx = mi;
    }
    var peakMonth = {
      monthIndex: peakIdx,
      label: MONTHS_SHORT[peakIdx] + ' ' + targetYear,
      count: monthlyTotal[peakIdx],
    };

    // Keterkaitan lintas tahapan dinamis
    var stageByNo = {};
    var displayNoByKey = {};
    cases.forEach(function (c) {
      var k = normalizeNoPerkara(c.noPerkara);
      if (!k) return;
      if (!stageByNo[k]) { stageByNo[k] = []; displayNoByKey[k] = String(c.noPerkara).trim(); }
      if (stageByNo[k].indexOf(c.stage) === -1) stageByNo[k].push(c.stage);
    });

    var bandingToKasasiNums = [];
    var parallelLinks = [];
    Object.keys(stageByNo).forEach(function (key) {
      var noPerkara = displayNoByKey[key];
      var stList = stageByNo[key];
      var hasB = stList.indexOf('Banding') !== -1;
      var hasK = stList.indexOf('Kasasi') !== -1;
      var hasP = stList.indexOf('PK') !== -1;
      var hasE = stList.indexOf('Eksekusi') !== -1;
      if (hasB && hasK) bandingToKasasiNums.push(noPerkara);
      // Semua tahapan yang muncul untuk nomor yang sama dicatat dalam satu
      // tautan berurutan (tidak lagi terpotong satu pasangan prioritas).
      var presentStages = [];
      if (hasB) presentStages.push('Banding');
      if (hasK) presentStages.push('Kasasi');
      if (hasP) presentStages.push('PK');
      if (hasE) presentStages.push('Eksekusi');
      var onlyBandingKasasi = presentStages.length === 2 &&
        presentStages[0] === 'Banding' && presentStages[1] === 'Kasasi';
      if (presentStages.length > 1 && !onlyBandingKasasi) {
        parallelLinks.push({ noPerkara: noPerkara, stages: presentStages });
      }
    });

    // Monitoring perkara putus yang menunggu berkas kembali
    var waitingReturn = cases.filter(function (c) {
      if (c.stage === 'Eksekusi') return false;
      if (!isValidDateStr(c.putus)) return false;
      var det = c.detail || {};
      var kembali = parseAnyDateIso(det.tglTerimaKembali);
      var beritahu = parseAnyDateIso(det.tglPemberitahuanPutusan);
      var tahapLow = String(c.tahap || '').toLowerCase();
      return tahapLow.indexOf('menunggu berkas kembali') !== -1 || (!kembali && !beritahu);
    });

    var qcFindings = detectQcFindings(cases);
    var completionNotes = detectCompletionNotes(cases);
    // SYS-05/07: QC kelengkapan lintas tahapan + aging Dalam Proses.
    // Tanggal acuan aging dapat dipaksa lewat opsi (tes deterministik);
    // bawaan hari ini waktu lokal. Ambang adalah pemantauan internal.
    var qcKelengkapan = window.Sistem && window.Sistem.qcKelengkapan
      ? window.Sistem.qcKelengkapan(cases) : null;
    var aging = window.Sistem && window.Sistem.agingPerkara
      ? window.Sistem.agingPerkara(cases,
          (opsi && opsi.tanggalAcuanAging) || getTodayIsoLocal())
      : null;

    // B-07: baris tahapan vs nomor perkara unik pada cakupan yang sama.
    var uniqueNoSet = {};
    cases.forEach(function (c) {
      var k = normalizeNoPerkara(c.noPerkara);
      if (k) uniqueNoSet[k] = true;
    });
    var uniqueCaseCount = Object.keys(uniqueNoSet).length;
    // B-07: masuk tahun tren hanya dari tanggal daftar tahun itu.
    var masukTrendYearCount = monthlyTotal.reduce(function (a, b) { return a + b; }, 0);

    // B-06: rekonsiliasi baris Kasasi terhadap Banding dalam cakupan ini.
    var bandingNoSet = {};
    cases.forEach(function (c) {
      if (c.stage === 'Banding') {
        var bk = normalizeNoPerkara(c.noPerkara);
        if (bk) bandingNoSet[bk] = true;
      }
    });
    var kasasiRows = cases.filter(function (c) { return c.stage === 'Kasasi'; });
    var kasasiLinkedRows = kasasiRows.filter(function (c) {
      return !!bandingNoSet[normalizeNoPerkara(c.noPerkara)];
    }).length;

    // 5 aktivitas/perkara paling mutakhir berdasarkan tanggal terbaru (putus / kirim / daftar)
    var recentActivities = cases.map(function (c) {
      var latestDate = isValidDateStr(c.putus) ? c.putus : (isValidDateStr(c.kirim) ? c.kirim : (isValidDateStr(c.daftar) ? c.daftar : ''));
      var eventLabel = isValidDateStr(c.putus)
        ? ('Putusan ' + c.stage)
        : isValidDateStr(c.kirim)
        ? (c.stage === 'Eksekusi' ? 'Penetapan Eksekusi' : 'Berkas Dikirim (' + c.stage + ')')
        : ('Daftar ' + c.stage);
      return {
        caseId: c.id,
        stage: c.stage,
        noPerkara: c.noPerkara,
        pemohon: c.pemohon,
        eventLabel: eventLabel,
        date: latestDate,
        status: c.status,
      };
    }).filter(function (a) { return !!a.date; }).sort(function (a, b) {
      return b.date.localeCompare(a.date);
    }).slice(0, 5);

    // Gabungan item tindak lanjut (QC + Menunggu Berkas Kembali)
    var actionItems = [];
    qcFindings.forEach(function (q, idx) {
      actionItems.push({
        kind: 'QC',
        tag: 'QC #' + (idx + 1),
        caseId: q.caseId,
        stage: q.stage,
        noPerkara: q.noPerkara,
        subtitle: q.title,
        detail: q.message,
      });
    });
    waitingReturn.forEach(function (w) {
      actionItems.push({
        kind: 'WAIT',
        tag: 'BERKAS',
        caseId: w.id,
        stage: w.stage,
        noPerkara: w.noPerkara,
        subtitle: 'Putus ' + formatDateID(w.putus) + ' — tunggu berkas',
        detail: w.tahap,
      });
    });

    return {
      total: total,
      selesai: selesai,
      proses: proses,
      pctSelesai: total ? (selesai / total) * 100 : 0,
      pctProses: total ? (proses / total) * 100 : 0,
      overallAvgKirim: overallAvgKirim,
      overallAvgPutus: overallAvgPutus,
      byStage: byStage,
      monthly: monthly,
      monthlyTotal: monthlyTotal,
      peakMonth: peakMonth,
      trendYear: Number(targetYear),
      availableYears: availableYears,
      bandingToKasasiCount: bandingToKasasiNums.length,
      bandingToKasasiNums: bandingToKasasiNums,
      parallelLinks: parallelLinks,
      waitingReturn: waitingReturn,
      waitingKasasi: waitingReturn.filter(function (c) { return c.stage === 'Kasasi'; }),
      qcFindings: qcFindings,
      completionNotes: completionNotes,
      qcKelengkapan: qcKelengkapan,
      aging: aging,
      uniqueCaseCount: uniqueCaseCount,
      masukTrendYearCount: masukTrendYearCount,
      kasasiTotalRows: kasasiRows.length,
      kasasiLinkedRows: kasasiLinkedRows,
      kasasiUnlinkedRows: kasasiRows.length - kasasiLinkedRows,
      recentActivities: recentActivities,
      actionItems: actionItems,
    };
  }

  // =========================================================================
  // SISA TAHUN SEBELUMNYA (CARRYOVER / TUNGGAKAN LINTAS TAHUN)
  // =========================================================================
  function getDateYear(str) {
    if (!isValidDateStr(str)) return null;
    var y = Number(str.slice(0, 4));
    return isNaN(y) ? null : y;
  }

  function getTodayIsoLocal() {
    var now = new Date();
    var y = now.getFullYear();
    var m = String(now.getMonth() + 1).padStart(2, '0');
    var d = String(now.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  }

  /**
   * Suatu baris tahapan termasuk "Sisa Tahun Sebelumnya" pada tahun acuan Y jika:
   * 1. Tanggal daftar tahapan valid dan berada di tahun sebelumnya (daftarYear < Y), DAN
   * 2. Belum putus sebelum tahun Y:
   *    - belum ada tanggal putus (dan status bukan Putus / Selesai), ATAU
   *    - tanggal putusnya jatuh pada tahun Y atau setelahnya (putusYear >= Y).
   */
  function isCarryoverForYear(c, targetYear) {
    var y = Number(targetYear);
    if (!c || !y || isNaN(y)) return false;
    var dYear = getDateYear(c.daftar);
    if (dYear === null || dYear >= y) return false;
    var pYear = getDateYear(c.putus);
    if (pYear !== null) return pYear >= y;
    return !apakahSelesai(c);
  }

  /**
   * Status perkara sisa terhadap tahun acuan Y:
   * - 'settled'   : diputus pada tahun Y (putusYear === Y)
   * - 'unsettled' : belum putus di tahun Y (putus kosong atau putusYear > Y)
   */
  function getCarryoverYearStatus(c, targetYear) {
    var y = Number(targetYear);
    var pYear = getDateYear(c && c.putus);
    if (pYear !== null && pYear === y) return 'settled';
    return 'unsettled';
  }

  /**
   * Apakah baris termasuk beban kerja tahun Y:
   * Beban Tahun Y = Sisa Tahun Lalu (< Y yg belum putus sebelum Y) + Masuk Tahun Y + Putus di Tahun Y.
   */
  function isInYearWorkload(c, targetYear) {
    var y = Number(targetYear);
    if (!c || !y || isNaN(y)) return true;
    var dYear = getDateYear(c.daftar);
    var pYear = getDateYear(c.putus);
    return dYear === y || pYear === y || isCarryoverForYear(c, y);
  }

  /**
   * Ringkasan lengkap Sisa Tahun Sebelumnya untuk tahun acuan Y.
   */
  function computeCarryoverSummary(cases, targetYear) {
    var y = Number(targetYear);
    var list = Array.isArray(cases) ? cases : [];
    var all = [];
    var unsettled = [];
    var settledInYear = [];
    var byStageAll = { Banding: 0, Kasasi: 0, PK: 0, Eksekusi: 0 };
    var byStageUnsettled = { Banding: 0, Kasasi: 0, PK: 0, Eksekusi: 0 };
    var byOriginYear = {};

    list.forEach(function (c) {
      if (!isCarryoverForYear(c, y)) return;
      var dYear = getDateYear(c.daftar);
      var statusInYear = getCarryoverYearStatus(c, y);
      all.push(c);
      if (byStageAll[c.stage] !== undefined) byStageAll[c.stage] += 1;
      if (dYear !== null) byOriginYear[dYear] = (byOriginYear[dYear] || 0) + 1;
      if (statusInYear === 'settled') {
        settledInYear.push(c);
      } else {
        unsettled.push(c);
        if (byStageUnsettled[c.stage] !== undefined) byStageUnsettled[c.stage] += 1;
      }
    });

    // Urutkan dari tanggal daftar paling lama (tunggakan terlama di atas)
    var sortOldest = function (a, b) {
      return String(a.daftar || '').localeCompare(String(b.daftar || ''));
    };
    all.sort(sortOldest);
    unsettled.sort(sortOldest);
    settledInYear.sort(sortOldest);

    return {
      year: y,
      all: all,
      unsettled: unsettled,
      settledInYear: settledInYear,
      byStageAll: byStageAll,
      byStageUnsettled: byStageUnsettled,
      byOriginYear: byOriginYear,
    };
  }

  /**
   * Daftar tahun acuan yang tersedia untuk filter beban tahun & Sisa Tahun Lalu.
   * Menyertakan semua tahun daftar/putus, tahun kalender saat ini, serta tahun berikutnya
   * apabila masih ada perkara belum putus pada tahun terakhir yang akan terbawa sebagai sisa.
   */
  function getAvailableWorkloadYears(cases) {
    var list = Array.isArray(cases) ? cases : [];
    var yearSet = {};
    var maxDaftarYear = null;
    var hasUnsettledOnMax = false;
    var currentYear = new Date().getFullYear();

    list.forEach(function (c) {
      var dy = getDateYear(c.daftar);
      var py = getDateYear(c.putus);
      if (dy !== null) {
        yearSet[dy] = true;
        if (maxDaftarYear === null || dy > maxDaftarYear) maxDaftarYear = dy;
      }
      if (py !== null) yearSet[py] = true;
    });

    yearSet[currentYear] = true;
    if (maxDaftarYear !== null) {
      hasUnsettledOnMax = list.some(function (c) {
        return isCarryoverForYear(c, maxDaftarYear + 1);
      });
      if (hasUnsettledOnMax) {
        yearSet[maxDaftarYear + 1] = true;
      }
    }

    var years = Object.keys(yearSet).map(Number).sort(function (a, b) { return b - a; });
    return years.length ? years : [currentYear];
  }

  window.Analytics = {
    STAGES: STAGES,
    isValidDateStr: isValidDateStr,
    parseAnyDateIso: parseAnyDateIso,
    diffDays: diffDays,
    formatDateID: formatDateID,
    getDateYear: getDateYear,
    getTodayIsoLocal: getTodayIsoLocal,
    isCarryoverForYear: isCarryoverForYear,
    getCarryoverYearStatus: getCarryoverYearStatus,
    isInYearWorkload: isInYearWorkload,
    computeCarryoverSummary: computeCarryoverSummary,
    getAvailableWorkloadYears: getAvailableWorkloadYears,
    detectQcFindings: detectQcFindings,
    detectCompletionNotes: detectCompletionNotes,
    normalizeNoPerkara: normalizeNoPerkara,
    computeMetrics: computeMetrics,
  };
})();
