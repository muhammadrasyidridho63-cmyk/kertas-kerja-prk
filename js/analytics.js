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
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
      var d = new Date(s + 'T00:00:00');
      return !isNaN(d.getTime());
    }
    return false;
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

  function detectQcFindings(cases) {
    var findings = [];
    var stageMap = { Banding: [], Kasasi: [], PK: [], Eksekusi: [] };
    cases.forEach(function (c) {
      if (stageMap[c.stage]) stageMap[c.stage].push(c);
    });

    STAGES.forEach(function (st) {
      var items = stageMap[st];

      // 1. Nomor urut (no) ganda dalam 1 tahapan
      var byNo = {};
      items.forEach(function (c) {
        var k = String(c.no === undefined || c.no === null ? '' : c.no).trim();
        if (!k) return;
        if (!byNo[k]) byNo[k] = [];
        byNo[k].push(c);
      });
      Object.keys(byNo).forEach(function (noKey) {
        if (byNo[noKey].length > 1) {
          var dupList = byNo[noKey];
          var names = dupList.map(function (x) { return x.noPerkara; }).join(' & ');
          findings.push({
            type: 'DUP_NO',
            severity: 'high',
            stage: st,
            caseId: dupList[0].id,
            noPerkara: dupList[0].noPerkara,
            title: 'No. urut ' + noKey + ' ganda (' + st + ')',
            message: 'Nomor urut ' + noKey + ' dipakai oleh ' + dupList.length + ' perkara pada ' + st + ': ' + names + '.',
          });
        }
      });

      // 2. Nomor perkara duplikat dalam 1 tahapan yang sama
      var byCaseNo = {};
      items.forEach(function (c) {
        var k = String(c.noPerkara || '').trim().toLowerCase().replace(/\s+/g, ' ');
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

  function computeMetrics(cases, trendYear) {
    var total = cases.length;
    var selesai = cases.filter(function (c) { return c.status === 'Putus / Selesai'; }).length;
    var proses = total - selesai;

    var allDurKirim = [];
    var allDurPutus = [];
    var byStage = {};

    STAGES.forEach(function (st) {
      var items = cases.filter(function (c) { return c.stage === st; });
      var stTotal = items.length;
      var stSelesai = items.filter(function (c) { return c.status === 'Putus / Selesai'; }).length;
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
    cases.forEach(function (c) {
      var k = String(c.noPerkara || '').trim();
      if (!k) return;
      if (!stageByNo[k]) stageByNo[k] = [];
      if (stageByNo[k].indexOf(c.stage) === -1) stageByNo[k].push(c.stage);
    });

    var bandingToKasasiNums = [];
    var parallelLinks = [];
    Object.keys(stageByNo).forEach(function (noPerkara) {
      var stList = stageByNo[noPerkara];
      var hasB = stList.indexOf('Banding') !== -1;
      var hasK = stList.indexOf('Kasasi') !== -1;
      var hasP = stList.indexOf('PK') !== -1;
      var hasE = stList.indexOf('Eksekusi') !== -1;
      if (hasB && hasK) bandingToKasasiNums.push(noPerkara);
      if (hasP && hasE) parallelLinks.push({ noPerkara: noPerkara, stages: ['PK', 'Eksekusi'] });
      else if (hasK && hasP) parallelLinks.push({ noPerkara: noPerkara, stages: ['Kasasi', 'PK'] });
      else if (hasK && hasE) parallelLinks.push({ noPerkara: noPerkara, stages: ['Kasasi', 'Eksekusi'] });
      else if (hasB && hasP) parallelLinks.push({ noPerkara: noPerkara, stages: ['Banding', 'PK'] });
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
      recentActivities: recentActivities,
      actionItems: actionItems,
    };
  }

  window.Analytics = {
    STAGES: STAGES,
    isValidDateStr: isValidDateStr,
    parseAnyDateIso: parseAnyDateIso,
    diffDays: diffDays,
    formatDateID: formatDateID,
    detectQcFindings: detectQcFindings,
    computeMetrics: computeMetrics,
  };
})();
