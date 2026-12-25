/**
 * Modul Kalkulasi & Data Struktur untuk "Template Laporan 2"
 * Sesuai template laporan 2.xlsx (Format Evaluasi & Pelaporan PTN-BH Kementerian)
 * 5 Sheet:
 * 1. Pengesahan
 * 2. 3. Ringkasan Biaya
 * 3. 4. Ringkasan Sumber Pembiayaan
 * 4. 6. Rincian Biaya
 * 5. 7. Rincian Sumber Pembiayaan
 */

export interface Template2Sheet1Row {
  no: string;
  sumber: string;
  anggaranN1: number;
  anggaranN: number;
}

export interface Template2Sheet3Row {
  no: number | string;
  komponen: string;
  realisasiN2: number;
  anggaranN1: number;
  anggaranN: number;
  proporsiN: number;
}

export interface Template2Sheet4Row {
  no: number | string;
  sumber: string;
  kategori: 'APBN' | 'SELAIN APBN' | 'TOTAL';
  isHeader?: boolean;
  realisasiN2: number;
  anggaranN1: number;
  anggaranN: number;
  proporsiN: number;
}

export interface Template2Sheet6Row {
  no: number | string;
  komponen: string;
  dukManajemen: number;
  bpptnbh: number;
  puapt: number;
  plnHln: number;
  diktiLain: number;
  eselonLain: number;
  klLain: number;
  selainApbn: number;
  total: number;
  proporsi: number;
}

export interface Template2Sheet7Row {
  no: string;
  sumber: string;
  kategori: 'APBN' | 'SELAIN APBN' | 'TOTAL';
  isSubItem?: boolean;
  isHeader?: boolean;
  realisasiN2: number;
  anggaranN1: number;
  anggaranN: number;
  proporsiN: number;
  detailRows?: any[];
}

export interface TemplateLaporan2Data {
  sheet1: Template2Sheet1Row[];
  sheet3: Template2Sheet3Row[];
  sheet4: Template2Sheet4Row[];
  sheet6: Template2Sheet6Row[];
  sheet6_N2?: Template2Sheet6Row[];
  sheet6_N1?: Template2Sheet6Row[];
  sheet6_N?: Template2Sheet6Row[];
  sheet7: Template2Sheet7Row[];
  totals: {
    rupiahMurni: number;
    bpptnbh: number;
    selainApbn: number;
    totalAnggaranN: number;
    totalBelanjaN: number;
    totalSumberPembiayaanN: number;
    selisihBalance: number;
    sumberDataMode: 'lampiran_rka' | 'fallback_datalist';
    sumberSelainApbnMode: 'penerimaan_db' | 'estimasi_proporsi';
  };
}

export function computeTemplateLaporan2Data(
  dataList: any[],
  penyesuaianList: any[] = [],
  realisasiTahunanList: any[] = [],
  lampiranRkaData?: any,
  tahunN: number = 2027,
  penerimaanList: any[] = [],
  rulesList: any[] = []
): TemplateLaporan2Data {
  const tahunN1 = tahunN - 1;
  const tahunN2 = tahunN - 2;

  // Helper pencari nilai dari rkat_realisasi_tahunan secara dinamis (ambil record terbaru / id terbesar jika ada >1 baris untuk pos & tahun yang sama)
  const getRealisasiVal = (sheetNo: string, kodePos: string, tahun: number, fallback: number = 0, sumberDana?: string) => {
    const matches = realisasiTahunanList.filter(r =>
      String(r.sheet_no) === String(sheetNo) &&
      r.kode_pos === kodePos &&
      Number(r.tahun) === Number(tahun) &&
      (sumberDana ? String(r.sumber_dana || '').toLowerCase() === sumberDana.toLowerCase() : true)
    );
    if (matches.length === 0) return fallback;
    const latest = matches.reduce((best, cur) =>
      (Number(cur.id) || 0) >= (Number(best.id) || 0) ? cur : best
    );
    return Number(latest.nilai);
  };

  // 1. Hitung proporsi Gaji Dosen ASN vs Tendik ASN dari penyesuaian belanja modul pengeluaran (RM Gaji PNS)
  let adjTotalRM = 0;
  let totalGajiDosenPns = 0;
  let totalGajiTendikPns = 0;

  penyesuaianList.forEach(adj => {
    if (adj.modul === 'pengeluaran') {
      const factor = adj.jenis_penyesuaian === 'kurang' ? -1 : 1;
      const val = factor * (Number(adj.nilai_penyesuaian) || 0);
      adjTotalRM += val;

      const uraian = String(adj.uraian || adj.nama_akun || '').toLowerCase();
      if (uraian.includes('dosen')) {
        totalGajiDosenPns += val;
      } else {
        totalGajiTendikPns += val;
      }
    }
  });

  // 2. Single Source of Truth dari Tab "10. Lampiran RKA" (jika tersedia)
  let sumberDataMode: 'lampiran_rka' | 'fallback_datalist' = 'fallback_datalist';

  let totalRM = adjTotalRM;
  let totalBpptnbh = 0;
  let bpptnbhOperasional = 0;
  let bpptnbhDosenNonAsn = 0;
  let bpptnbhTendikNonAsn = 0;
  let bpptnbhInvestasi = 0;
  let bpptnbhPengembangan = 0;

  let totalPuapt = 0;
  let totalPlnHln = 0;
  let plnPrimeStep = 0;

  let totalDiktiLain = 0;
  let diktiIku = 0;
  let diktiPenelitianBeasiswa = 0;

  let totalEselonLain = 0;

  let totalKlLain = 0;
  let klEquityPenelitian = 0;
  let klBeasiswaKerjasama = 0;

  let totalOperasional = 0;
  let totalDosenNonPns = 0;
  let totalTendikNonPns = 0;
  let totalRemunerasi = 0;
  let totalInvestasi = 0;
  let totalPengembangan = 0;
  let totalSelainApbn = 0;

  if (lampiranRkaData && Array.isArray(lampiranRkaData.items) && lampiranRkaData.items.length > 0) {
    sumberDataMode = 'lampiran_rka';
    const itemById = new Map<string, any>();
    lampiranRkaData.items.forEach((it: any) => {
      if (it?.id) itemById.set(it.id, it);
    });
    const getById = (id: string): number => {
      const it = itemById.get(id);
      return it && typeof it.totalPagu === 'number' ? it.totalPagu : 0;
    };

    // 1) Rupiah Murni (RM)
    const rmFromLampiran = getById('lrka_1');
    if (rmFromLampiran > 0) {
      totalRM = rmFromLampiran;
    }

    // 2) BPPTNBH per komponen aktual dari Tab 10
    bpptnbhOperasional = getById('lrka_77');
    bpptnbhDosenNonAsn = getById('lrka_82');
    bpptnbhTendikNonAsn = getById('lrka_89');
    bpptnbhInvestasi = getById('lrka_93');
    bpptnbhPengembangan = getById('lrka_94');
    totalBpptnbh = getById('lrka_76');

    // 3) Kemendiktisaintek / Ditjen Dikti Lainnya per sub-pos aktual dari Tab 10
    totalPuapt = getById('lrka_97');
    diktiPenelitianBeasiswa = getById('lrka_98') + getById('lrka_99');
    diktiIku = 0;
    totalDiktiLain = getById('lrka_96') - totalPuapt;
    if (totalDiktiLain < 0) totalDiktiLain = getById('lrka_96');

    // 4) Alokasi K/L Lainnya per sub-pos aktual dari Tab 10
    klEquityPenelitian = getById('lrka_102') + getById('lrka_103');
    klBeasiswaKerjasama = getById('lrka_104') + getById('lrka_105');
    totalKlLain = getById('lrka_101');

    // 5) PLN/HLN/RMP/SBSN/KPBU aktual dari Tab 10
    plnPrimeStep = getById('lrka_108');
    totalPlnHln = getById('lrka_107');

    // 6) SELAIN APBN per komponen aktual dari Tab 10 (100% sinkron dengan hasil verifikasi v3!)
    totalOperasional = getById('lrka_112');
    totalDosenNonPns = getById('lrka_118');
    totalTendikNonPns = getById('lrka_119');
    totalInvestasi = getById('lrka_120');
    totalPengembangan = getById('lrka_126');
    totalRemunerasi = getById('lrka_132');
    totalSelainApbn = getById('lrka_111');
  } else {
    // Fallback jika lampiranRkaData tidak tersedia
    (dataList || []).forEach(row => {
      const pagu = Number(row.anggaran) || 0;
      const akun = String(row.akun_detail || '').toLowerCase();
      const uraian = String(row.uraian_belanja || '').toLowerCase();
      const keg = String(row.kegiatan || '').toLowerCase();
      const tagKemen = String(row.laporan_kementerian || row.tags?.['RKA Kementrian'] || '').toLowerCase();

      totalSelainApbn += pagu;
      if (akun.startsWith('55') || tagKemen.includes('investasi')) {
        totalInvestasi += pagu;
      } else if (tagKemen.includes('remunerasi') || tagKemen.startsWith('vi.') || akun.includes('insentif') || akun.includes('tunjangan')) {
        totalRemunerasi += pagu;
      } else if (tagKemen.includes('pengembangan') || tagKemen.startsWith('v.') || keg.includes('pengembangan') || akun.includes('beasiswa')) {
        totalPengembangan += pagu;
      } else if (tagKemen.includes('dosen')) {
        totalDosenNonPns += pagu;
      } else if (tagKemen.includes('tendik') || tagKemen.includes('tenaga kependidikan')) {
        totalTendikNonPns += pagu;
      } else {
        totalOperasional += pagu;
      }
    });
  }

  // Pastikan pemisahan Dosen ASN vs Tendik ASN selalu berjumlah tepat = totalRM
  if (totalRM > 0) {
    if (totalGajiDosenPns + totalGajiTendikPns <= 0) {
      // Fallback rasio proporsional RM UGM jika tidak ada tag dosen/tendik eksplisit
      totalGajiDosenPns = Math.round(totalRM * 0.5056);
      totalGajiTendikPns = totalRM - totalGajiDosenPns;
    } else if (Math.abs((totalGajiDosenPns + totalGajiTendikPns) - totalRM) > 1) {
      const ratioDosen = totalGajiDosenPns / (totalGajiDosenPns + totalGajiTendikPns);
      totalGajiDosenPns = Math.round(totalRM * ratioDosen);
      totalGajiTendikPns = totalRM - totalGajiDosenPns;
    }
  } else {
    totalGajiDosenPns = 0;
    totalGajiTendikPns = 0;
  }

  // Total APBN & Grand Total Belanja (Tab 10)
  const totalApbn = totalRM + totalBpptnbh + totalPuapt + totalPlnHln + totalDiktiLain + totalEselonLain + totalKlLain;
  const grandTotalBelanja = totalApbn + totalSelainApbn;

  // =========================================================
  // PEMETAAN RINCIAN SUMBER PEMBIAYAAN SELAIN APBN (EXACT MAK PREFIX DARI rkat_penerimaan)
  // =========================================================
  let sumberSelainApbnMode: 'penerimaan_db' | 'estimasi_proporsi' = 'estimasi_proporsi';
  let sDanaMasyarakat = 0;
  let sPendidikanDiploma = 0;
  let sPendidikanS1 = 0;
  let sPendidikanS2 = 0;
  let sPendidikanS3 = 0;
  let sPendidikanProfesi = 0;
  let sPendidikanSubSpesialis = 0;
  let sPendidikanSpesialis = 0;
  let sPendidikanIpi = 0;
  let sPendidikanLainnya = 0;
  let sDanaAbadi = 0;
  let sUsahaJasa = 0;
  let sUsahaUpu = 0;
  let sUsahaAset = 0;
  let sKerjasamaMurni = 0;
  let sKerjasamaHibah = 0;
  let sKekayaanPtnbh = 0;
  let sApbd = 0;
  let sPinjaman = 0;
  let sSaldoKas = 0;
  let sPlnPrimeStepPenerimaan = 0;
  let sKlBeasiswaPenerimaan = 0;

  const getPenerimaanNominal = (p: any): number => {
    const pagu = Number(p?.renterima_pagu);
    if (Number.isFinite(pagu) && pagu !== 0) return pagu;
    const jml = Number(p?.renterima_jumlah);
    if (Number.isFinite(jml) && jml !== 0) return jml;
    return Number(p?.anggaran ?? p?.target_penerimaan ?? p?.nominal ?? 0) || 0;
  };

  const extractAkunCode = (raw: string): string => {
    const trimmed = String(raw || '').trim();
    const match = trimmed.match(/^([0-9]+(?:\.[0-9]+)*)/);
    return match ? match[1] : trimmed.toLowerCase();
  };

  const startsWithAny = (code: string, prefixes: string[]) => prefixes.some(pr => code.startsWith(pr));

  // Kumpulan detail baris per bucket untuk drill-down Akun -> Unit -> Detail di Tab 6
  const bucketRows: Record<string, any[]> = {
    bpptnbh: [], pln_prime_step: [], kl_lain: [], kl_beasiswa: [],
    pend_diploma: [], pend_s1: [], pend_s2: [], pend_s3: [], pend_profesi: [],
    pend_sub_spesialis: [], pend_spesialis: [], pend_ipi: [], pend_lainnya: [],
    usaha_jasa: [], usaha_upu: [], usaha_aset: [],
    kerja_kerjasama: [], kerja_hibah: [],
    dana_masyarakat: [], dana_abadi: [], kekayaan_ptnbh: [], apbd: [], pinjaman: [], saldo_kas: [],
  };
  const pushBucket = (key: string, row: any) => {
    if (!bucketRows[key]) bucketRows[key] = [];
    bucketRows[key].push(row);
  };

  // Filter penerimaan aktif dari rkat_penerimaan yang memiliki nominal > 0
  const validPenerimaan = (penerimaanList || []).filter((p: any) => {
    if (p?.renterima_is_aktif === 0) return false;
    return getPenerimaanNominal(p) > 0;
  });

  // Siapkan daftar Rule Penerimaan RKA Kementerian (diurutkan priority ASC: #1 menang atas #2) untuk evaluasi LIVE real-time!
  const kemenPenerimaanRules = (rulesList || [])
    .filter((r: any) => {
      const m = String(r?.modul || '').toLowerCase().trim();
      const tf = String(r?.target_field || '').toLowerCase().trim();
      return (
        m === 'penerimaan' &&
        (tf === 'laporan_kementerian' || tf.includes('kementr') || tf.includes('kementer')) &&
        String(r?.nilai_klasifikasi || '').trim() !== ''
      );
    })
    .sort((a: any, b: any) => (Number(a.priority) || 99) - (Number(b.priority) || 99) || (Number(a.id) || 0) - (Number(b.id) || 0));

  const evalLivePenerimaanRule = (p: any): string => {
    if (kemenPenerimaanRules.length === 0) return '';
    const akunRaw = String(p?.nama_akun_penerimaan || '').trim().toLowerCase();
    const unitRaw = String(p?.unit_kerja || '').trim().toLowerCase();
    const textAll = `${akunRaw} ${String(p?.keterangan || '').toLowerCase()} ${String(p?.sumber_dana || '').toLowerCase()}`;

    for (const rule of kemenPenerimaanRules) {
      // 1. Cek Filter Unit
      const rUnit = String(rule.unit || '*').trim();
      if (rUnit && rUnit !== '*' && rUnit.toUpperCase() !== 'ALL') {
        const units = rUnit.split(/[,|]/).map((u: string) => u.replace(/\*/g, '').trim().toLowerCase()).filter(Boolean);
        if (units.length > 0 && !units.some((u: string) => unitRaw.includes(u))) continue;
      }

      // 2. Cek Filter Akun (mendukung multi-prefix dipisah koma/pipe dengan wildcard *)
      const rAkun = String(rule.akun || '*').trim();
      if (rAkun && rAkun !== '*' && rAkun.toUpperCase() !== 'ALL') {
        const akuns = rAkun.split(/[,|]/).map((a: string) => a.trim().toLowerCase()).filter(Boolean);
        const akunMatched = akuns.some((pattern: string) => {
          const clean = pattern.replace(/\*/g, '').trim();
          if (!clean) return true;
          if (pattern.startsWith('*')) return akunRaw.includes(clean);
          return akunRaw.startsWith(clean);
        });
        if (!akunMatched) continue;
      }

      // 3. Cek Kata Kunci (bila bukan *)
      const rKw = String(rule.kata_kunci || '*').trim();
      if (rKw && rKw !== '*' && rKw.toUpperCase() !== 'ALL') {
        const kws = rKw.split(/[,|]/).map((k: string) => k.replace(/\*/g, '').trim().toLowerCase()).filter(Boolean);
        const pos = kws.filter((k: string) => !k.startsWith('!'));
        const neg = kws.filter((k: string) => k.startsWith('!')).map((k: string) => k.slice(1).trim()).filter(Boolean);
        if (pos.length > 0 && !pos.some((k: string) => textAll.includes(k))) continue;
        if (neg.length > 0 && neg.some((k: string) => textAll.includes(k))) continue;
      }

      return String(rule.nilai_klasifikasi || '').trim().toLowerCase();
    }
    return '';
  };

  if (validPenerimaan.length > 0) {
    sumberSelainApbnMode = 'penerimaan_db';
    validPenerimaan.forEach((p: any) => {
      const val = getPenerimaanNominal(p);
      const akunRaw = String(p.nama_akun_penerimaan || '').trim();
      const akunLower = akunRaw.toLowerCase();
      const code = extractAkunCode(akunRaw);
      const text = `${akunRaw} ${p.keterangan || ''} ${p.sumber_dana || ''}`.toLowerCase();

      // PENGECUALIAN EKSPLISIT RKA KEMENTERIAN (Tab 6): 42701 & 42701.01 tidak masuk akumulasi Sumber Pembiayaan
      if (
        code === '42701' ||
        code.startsWith('42701.') ||
        akunLower.includes('penerimaan transfer rekening antar unit') ||
        akunLower.includes('subsidi universitas')
      ) {
        return;
      }

      // 40101 Surplus Anggaran Tahun Sebelumnya -> langsung masuk ke 15. Saldo Kas (Tab 4, Tab 6, & RKAT Penerimaan)
      if (
        code === '40101' ||
        code.startsWith('40101.') ||
        akunLower.includes('surplus anggaran tahun sebelumnya')
      ) {
        sSaldoKas += val;
        pushBucket('saldo_kas', p);
        return;
      }

      // PRIORITAS #0 (Khusus RKA Kementerian Tab 6): Pemetaan langsung berdasarkan KELOMPOK PENERIMAAN & kode akun 42503* di rkat_penerimaan
      const kelPenerimaanNorm = String(p?.kelompok_penerimaan || p?.format_proposal || '').trim().toLowerCase();
      if (
        kelPenerimaanNorm === 'hibah science techno park -adb' ||
        kelPenerimaanNorm === 'hibah science techno park-adb' ||
        kelPenerimaanNorm.includes('hibah science techno park') ||
        kelPenerimaanNorm === 'beasiswa dan kontrak kerjasama pemerintah' ||
        code === '42503' ||
        code.startsWith('42503.')
      ) {
        sKlBeasiswaPenerimaan += val;
        pushBucket('kl_beasiswa', p);
        return;
      }

      // PRIORITAS #1: Evaluasi LIVE langsung dari tabel rka_rules (otomatis update begitu rule diubah!), lalu fallback ke tags['RKA Kementrian']
      const liveRuleVal = evalLivePenerimaanRule(p);
      const tagKemen =
        liveRuleVal ||
        String(p?.tags?.['RKA Kementrian'] || p?.tags?.['rka kementrian'] || p?.tags?.['laporan_kementerian'] || '').trim().toLowerCase();

      if (tagKemen) {
        if (tagKemen.includes('bpptnbh')) {
          pushBucket('bpptnbh', p);
          return;
        }
        if (tagKemen.includes('k/l lain') || tagKemen.includes('lpdp') || tagKemen.includes('equity')) {
          pushBucket('kl_lain', p);
          return;
        }
        if (tagKemen.includes('program diploma') || tagKemen.startsWith('a. program diploma')) {
          sPendidikanDiploma += val; pushBucket('pend_diploma', p); return;
        }
        if (tagKemen.includes('program sarjana') || tagKemen.includes('(s1)')) {
          sPendidikanS1 += val; pushBucket('pend_s1', p); return;
        }
        if (tagKemen.includes('program magister') || tagKemen.includes('(s2)')) {
          sPendidikanS2 += val; pushBucket('pend_s2', p); return;
        }
        if (tagKemen.includes('program doktoral') || tagKemen.includes('(s3)')) {
          sPendidikanS3 += val; pushBucket('pend_s3', p); return;
        }
        if (tagKemen.includes('program profesi')) {
          sPendidikanProfesi += val; pushBucket('pend_profesi', p); return;
        }
        if (tagKemen.includes('sub spesialis')) {
          sPendidikanSubSpesialis += val; pushBucket('pend_sub_spesialis', p); return;
        }
        if (tagKemen.includes('program spesialis')) {
          sPendidikanSpesialis += val; pushBucket('pend_spesialis', p); return;
        }
        if (tagKemen.includes('iuran pengembangan institusi') || tagKemen.includes('(ipi)')) {
          sPendidikanIpi += val; pushBucket('pend_ipi', p); return;
        }
        if (tagKemen.includes('penerimaan pendidikan lainnya')) {
          sPendidikanLainnya += val; pushBucket('pend_lainnya', p); return;
        }
        if (tagKemen.includes('penerimaan jasa universitas') || tagKemen.includes('jasa universitas')) {
          sUsahaJasa += val; pushBucket('usaha_jasa', p); return;
        }
        if (tagKemen.includes('unit pendukung universitas') || tagKemen.includes('upu')) {
          sUsahaUpu += val; pushBucket('usaha_upu', p); return;
        }
        if (tagKemen.includes('pemanfaatan aset')) {
          sUsahaAset += val; pushBucket('usaha_aset', p); return;
        }
        if (tagKemen.includes('penerimaan kerjasama')) {
          sKerjasamaMurni += val; pushBucket('kerja_kerjasama', p); return;
        }
        if (tagKemen.includes('hibah dan donasi')) {
          sKerjasamaHibah += val; pushBucket('kerja_hibah', p); return;
        }
        if (tagKemen.includes('dana abadi')) {
          sDanaAbadi += val; pushBucket('dana_abadi', p); return;
        }
        if (tagKemen.includes('kekayaan')) {
          sKekayaanPtnbh += val; pushBucket('kekayaan_ptnbh', p); return;
        }
        if (tagKemen.includes('apbd')) {
          sApbd += val; pushBucket('apbd', p); return;
        }
        if (tagKemen.includes('pinjaman')) {
          sPinjaman += val; pushBucket('pinjaman', p); return;
        }
        if (tagKemen.includes('saldo kas')) {
          sSaldoKas += val; pushBucket('saldo_kas', p); return;
        }
        if (tagKemen.includes('dana masyarakat')) {
          sDanaMasyarakat += val; pushBucket('dana_masyarakat', p); return;
        }
      }

      // PRIORITAS #2 (Fallback jika belum di-tag Rule Engine): Exact MAK Prefix
      // 1. Cek kode APBN eksplisit terlebih dahulu agar tidak tercampur ke Selain APBN
      if (code.startsWith('42103.01')) {
        pushBucket('bpptnbh', p);
        return;
      }
      if (code.startsWith('42503')) {
        pushBucket('kl_lain', p);
        return;
      }

      // 2. SELAIN APBN >> 8. Biaya Pendidikan (Exact MAK Prefix)
      if (code.startsWith('41101.04.04')) {
        sPendidikanDiploma += val; pushBucket('pend_diploma', p);
      } else if (startsWithAny(code, ['41101.04.01', '41101.04.03', '41101.04.08', '41101.04.10', '41101.04.15'])) {
        sPendidikanS1 += val; pushBucket('pend_s1', p);
      } else if (startsWithAny(code, ['41101.04.06', '41101.04.13', '41101.04.17'])) {
        sPendidikanS2 += val; pushBucket('pend_s2', p);
      } else if (startsWithAny(code, ['41101.04.07', '41101.04.18'])) {
        sPendidikanS3 += val; pushBucket('pend_s3', p);
      } else if (startsWithAny(code, ['41101.04.05', '41101.04.16'])) {
        sPendidikanProfesi += val; pushBucket('pend_profesi', p);
      } else if (code.startsWith('41101.04.12')) {
        sPendidikanSubSpesialis += val; pushBucket('pend_sub_spesialis', p);
      } else if (code.startsWith('41101.04.11')) {
        sPendidikanSpesialis += val; pushBucket('pend_spesialis', p);
      } else if (code.startsWith('41101.06')) {
        sPendidikanIpi += val; pushBucket('pend_ipi', p);
      } else if (code.startsWith('412')) {
        sPendidikanLainnya += val; pushBucket('pend_lainnya', p);
      }
      // 3. SELAIN APBN >> 10. Usaha PTN Badan Hukum (Jasa, UPU, Aset)
      else if (startsWithAny(code, ['426', '42201', '42203', '42204', '42205', '42299', '42409'])) {
        sUsahaJasa += val; pushBucket('usaha_jasa', p);
      } else if (startsWithAny(code, ['427', '42208', '42210', '42209'])) {
        sUsahaUpu += val; pushBucket('usaha_upu', p);
      } else if (code.startsWith('423')) {
        sUsahaAset += val; pushBucket('usaha_aset', p);
      }
      // 4. SELAIN APBN >> 11. Kerjasama Tridharma Perguruan Tinggi
      else if (startsWithAny(code, ['42501', '42502', '42504'])) {
        sKerjasamaMurni += val; pushBucket('kerja_kerjasama', p);
      } else if (code.startsWith('421')) {
        sKerjasamaHibah += val; pushBucket('kerja_hibah', p);
      }
      // 5. Pos Selain APBN Lainnya (Dana Abadi, Kekayaan, APBD, Pinjaman, Saldo Kas, Dana Masyarakat)
      else if (text.includes('saldo kas') || text.includes('silpa') || text.includes('saldo awal')) {
        sSaldoKas += val; pushBucket('saldo_kas', p);
      } else if (text.includes('apbd') || text.includes('pemerintah daerah') || text.includes('pemda')) {
        sApbd += val; pushBucket('apbd', p);
      } else if (text.includes('pinjaman') || text.includes('utang') || text.includes('kredit')) {
        sPinjaman += val; pushBucket('pinjaman', p);
      } else if (text.includes('dana abadi') || text.includes('endowment')) {
        sDanaAbadi += val; pushBucket('dana_abadi', p);
      } else if (text.includes('kekayaan') || text.includes('dividen') || text.includes('bagi hasil') || text.includes('jasa giro') || text.includes('bunga') || text.includes('deposito')) {
        sKekayaanPtnbh += val; pushBucket('kekayaan_ptnbh', p);
      } else {
        sDanaMasyarakat += val; pushBucket('dana_masyarakat', p);
      }
    });

    // Terapkan juga penyesuaian modul 'penerimaan' untuk Target Laporan 'RKA Kementrian' atau 'semua' (dinamis dari /rka/penyesuaian, tanpa hardcode!)
    (penyesuaianList || []).forEach((adj: any) => {
      if (String(adj?.modul || '').toLowerCase().trim() !== 'penerimaan') return;
      const tgt = String(adj?.target_laporan || 'semua').toLowerCase().trim();
      const isKemenOrAll = tgt === '' || tgt === 'semua' || tgt === 'laporan_kementerian' || tgt.includes('kementr') || tgt.includes('kementer');
      if (!isKemenOrAll) return;

      const val = (adj.jenis_penyesuaian === 'kurang' ? -1 : 1) * Math.abs(Number(adj.nilai_penyesuaian) || 0);
      if (!val) return;

      const adjAkun = String(adj.nama_akun || '').trim();
      const adjText = `${adjAkun} ${adj.uraian || ''} ${adj.keterangan || ''}`.toLowerCase();
      // Skip EQUITY / Gaji PNS / BPPTNBH karena sudah di-handle oleh sumber APBN dari Tab 10 (hindari double count)
      if (adjText.includes('equity') || adjText.includes('gaji dan tunjangan pns') || adjText.includes('bpptnbh')) {
        return;
      }
      const adjRow = {
        id: `adj-pen-${adj.id}`,
        unit_kerja: adj.unit_kerja || 'Direktorat Keuangan',
        nama_akun_penerimaan: adjAkun || 'Penyesuaian Penerimaan',
        keterangan: `[PENYESUAIAN ${adj.jenis_penyesuaian === 'kurang' ? '(-) KURANG' : '(+) TAMBAH'}] ${adj.keterangan || adj.uraian || adjAkun}`,
        renterima_pagu: val,
        renterima_jumlah: val,
        sumber_dana: adj.sumber_dana || 'Penyesuaian SK',
        is_penyesuaian: true,
      };

      if (
        adjText.includes('42503') ||
        adjText.includes('beasiswa') ||
        adjText.includes('kontrak dan kerjasama') ||
        adjText.includes('hilirisasi') ||
        adjText.includes('science techno park')
      ) {
        sKlBeasiswaPenerimaan += val;
        pushBucket('kl_beasiswa', adjRow);
      } else if (adjText.includes('dana abadi')) {
        sDanaAbadi += val;
        pushBucket('dana_abadi', adjRow);
      } else if (adjText.includes('hibah')) {
        sKerjasamaHibah += val;
        pushBucket('kerja_hibah', adjRow);
      } else if (adjText.includes('kerjasama')) {
        sKerjasamaMurni += val;
        pushBucket('kerja_kerjasama', adjRow);
      } else if (adjText.includes('jasa universitas')) {
        sUsahaJasa += val;
        pushBucket('usaha_jasa', adjRow);
      } else if (adjText.includes('upu') || adjText.includes('unit pendukung')) {
        sUsahaUpu += val;
        pushBucket('usaha_upu', adjRow);
      } else if (adjText.includes('aset')) {
        sUsahaAset += val;
        pushBucket('usaha_aset', adjRow);
      }
    });
  } else {
    // Fallback proporsional jika rkat_penerimaan belum berisi data untuk versi ini
    sDanaMasyarakat = Math.round(totalSelainApbn * 0.1);
    const estPend = Math.round(totalSelainApbn * 0.6);
    sPendidikanDiploma = Math.round(estPend * 0.08);
    sPendidikanS1 = Math.round(estPend * 0.42);
    sPendidikanS2 = Math.round(estPend * 0.16);
    sPendidikanS3 = Math.round(estPend * 0.06);
    sPendidikanProfesi = Math.round(estPend * 0.06);
    sPendidikanSubSpesialis = Math.round(estPend * 0.02);
    sPendidikanSpesialis = Math.round(estPend * 0.05);
    sPendidikanIpi = Math.round(estPend * 0.10);
    sPendidikanLainnya = estPend - (sPendidikanDiploma + sPendidikanS1 + sPendidikanS2 + sPendidikanS3 + sPendidikanProfesi + sPendidikanSubSpesialis + sPendidikanSpesialis + sPendidikanIpi);
    sDanaAbadi = Math.round(totalSelainApbn * 0.05);
    const estUsaha = Math.round(totalSelainApbn * 0.15);
    sUsahaJasa = Math.round(estUsaha * 0.5);
    sUsahaUpu = Math.round(estUsaha * 0.35);
    sUsahaAset = estUsaha - sUsahaJasa - sUsahaUpu;
    const estKerja = Math.round(totalSelainApbn * 0.08);
    sKerjasamaMurni = Math.round(estKerja * 0.75);
    sKerjasamaHibah = estKerja - sKerjasamaMurni;
    sKekayaanPtnbh = totalSelainApbn - (sDanaMasyarakat + estPend + sDanaAbadi + estUsaha + estKerja);
  }

  const sBiayaPendidikan =
    sPendidikanDiploma + sPendidikanS1 + sPendidikanS2 + sPendidikanS3 + sPendidikanProfesi +
    sPendidikanSubSpesialis + sPendidikanSpesialis + sPendidikanIpi + sPendidikanLainnya;
  const sUsahaPtnbh = sUsahaJasa + sUsahaUpu + sUsahaAset;
  const sKerjasama = sKerjasamaMurni + sKerjasamaHibah;

  const s7PlnPrimeN = sumberSelainApbnMode === 'penerimaan_db' ? sPlnPrimeStepPenerimaan : plnPrimeStep;
  const s7PlnRsaN = Math.max(0, totalPlnHln - plnPrimeStep);
  const s7KlBeaN = sumberSelainApbnMode === 'penerimaan_db' ? sKlBeasiswaPenerimaan : klBeasiswaKerjasama;
  const totalPlnHlnSumber = s7PlnPrimeN + s7PlnRsaN;
  const totalKlLainSumber = klEquityPenelitian + s7KlBeaN;
  const totalApbnSumber = totalRM + totalBpptnbh + totalPlnHlnSumber + totalDiktiLain + totalPuapt + totalEselonLain + totalKlLainSumber;

  const totalSelainApbnSumber =
    sDanaMasyarakat + sBiayaPendidikan + sDanaAbadi + sUsahaPtnbh + sKerjasama + sKekayaanPtnbh + sApbd + sPinjaman + sSaldoKas;
  const grandTotalSumber = totalApbnSumber + totalSelainApbnSumber;

  // =========================================================
  // SHEET 1: 1. PENGESAHAN (Sinkron dengan DB Realisasi N-1 & Tab 10 N)
  // =========================================================
  const s1N1Dukman = getRealisasiVal('4', 'dukman', tahunN1, 494508254000);
  const s1N1Bpptnbh = getRealisasiVal('4', 'bpptnbh', tahunN1, 172942300000);
  const s1N1Pln = getRealisasiVal('4', 'pln_hln', tahunN1, 48070000000);
  const s1N1Dikti = getRealisasiVal('4', 'dikti_lain', tahunN1, 56044621880);
  const s1N1Eselon = getRealisasiVal('4', 'eselon_lain', tahunN1, 0);
  const s1N1Kl = getRealisasiVal('4', 'kl_lain', tahunN1, 198939285850);

  // =========================================================
  // SHEET 3 & 4 DATA HISTORIS (Dinamis tahunN2 & tahunN1)
  // =========================================================
  const s4Items = [
    { no: 1, key: 'dukman', sumber: '(7734) Dukungan Manajemen dan Pelaksanaan tugas Teknis Lainnya Ditjen Pendidikan Tinggi', kategori: 'APBN' as const, defN2: 483000000000, defN1: 494508254000, valN: totalRM },
    { no: 2, key: 'bpptnbh', sumber: 'Alokasi BPPTNBH', kategori: 'APBN' as const, defN2: 165000000000, defN1: 172942300000, valN: totalBpptnbh },
    { no: 3, key: 'pln_hln', sumber: 'PLN/HLN/RMP/SBSN/KPBU (Pendanaan non RM dari Ditjen Dikti)', kategori: 'APBN' as const, defN2: 45000000000, defN1: 48070000000, valN: totalPlnHlnSumber },
    { no: 4, key: 'dikti_lain', sumber: 'Pendanaan Lainnya dari Ditjen Dikti', kategori: 'APBN' as const, defN2: 115000000000, defN1: 129713907730, valN: totalDiktiLain + totalPuapt },
    { no: 5, key: 'eselon_lain', sumber: 'Pendanaan dari Unit Eselon I Kemendiktisaintek selain Ditjen Dikti (Ditjen Risbang, Ditjen Saintek, dan/atau Sekjen)', kategori: 'APBN' as const, defN2: 0, defN1: 0, valN: totalEselonLain },
    { no: 6, key: 'kl_lain', sumber: 'Pendanaan dari K/L lain (termasuk Dana Abadi Pendidikan Tinggi dari LPDP)', kategori: 'APBN' as const, defN2: 72000000000, defN1: 77200000000, valN: totalKlLainSumber },

    { no: 7, key: 'dana_masyarakat', sumber: 'Dana Masyarakat', kategori: 'SELAIN APBN' as const, defN2: 215000000000, defN1: 228000000000, valN: sDanaMasyarakat },
    { no: 8, key: 'biaya_pendidikan', sumber: 'Biaya Pendidikan (UKT, IPI, dan Pendapatan Jasa Pelayanan Pendidikan Lainnya dari Seluruh Jalur Penerimaan)', kategori: 'SELAIN APBN' as const, defN2: 1620000000000, defN1: 1710000000000, valN: sBiayaPendidikan },
    { no: 9, key: 'dana_abadi', sumber: 'Pengelolaan Dana Abadi', kategori: 'SELAIN APBN' as const, defN2: 28000000000, defN1: 32000000000, valN: sDanaAbadi },
    { no: 10, key: 'usaha_ptnbh', sumber: 'Usaha PTN Badan Hukum', kategori: 'SELAIN APBN' as const, defN2: 85000000000, defN1: 95000000000, valN: sUsahaPtnbh },
    { no: 11, key: 'kerjasama', sumber: 'Kerjasama Tridharma Perguruan Tinggi', kategori: 'SELAIN APBN' as const, defN2: 380000000000, defN1: 410000000000, valN: sKerjasama },
    { no: 12, key: 'kekayaan_ptnbh', sumber: 'Pengelolaan Kekayaan PTN Badan Hukum', kategori: 'SELAIN APBN' as const, defN2: 22000000000, defN1: 25000000000, valN: sKekayaanPtnbh },
    { no: 13, key: 'apbd', sumber: 'APBD', kategori: 'SELAIN APBN' as const, defN2: 0, defN1: 0, valN: sApbd },
    { no: 14, key: 'pinjaman', sumber: 'Pinjaman', kategori: 'SELAIN APBN' as const, defN2: 0, defN1: 0, valN: sPinjaman },
    { no: 15, key: 'saldo_kas', sumber: 'Saldo Kas', kategori: 'SELAIN APBN' as const, defN2: 120000000000, defN1: 150000000000, valN: sSaldoKas }
  ];

  const apbnRows = s4Items.filter(i => i.kategori === 'APBN');
  const selainApbnRows = s4Items.filter(i => i.kategori === 'SELAIN APBN');

  const apbnN2 = apbnRows.reduce((a, c) => a + getRealisasiVal('4', c.key, tahunN2, c.defN2), 0);
  const apbnN1 = apbnRows.reduce((a, c) => a + getRealisasiVal('4', c.key, tahunN1, c.defN1), 0);

  const nonApbnN2 = selainApbnRows.reduce((a, c) => a + getRealisasiVal('4', c.key, tahunN2, c.defN2), 0);
  const nonApbnN1 = selainApbnRows.reduce((a, c) => a + getRealisasiVal('4', c.key, tahunN1, c.defN1), 0);

  const sheet1: Template2Sheet1Row[] = [
    {
      no: '1.',
      sumber: '(7734) Dukungan Manajemen dan Pelaksanaan tugas Teknis Lainnya Ditjen Pendidikan Tinggi',
      anggaranN1: s1N1Dukman,
      anggaranN: totalRM
    },
    {
      no: '2.',
      sumber: 'Alokasi BPPTNBH',
      anggaranN1: s1N1Bpptnbh,
      anggaranN: totalBpptnbh
    },
    {
      no: '3.',
      sumber: 'PLN/HLN/RMP/SBSN/KPBU',
      anggaranN1: s1N1Pln,
      anggaranN: totalPlnHln
    },
    {
      no: '4.',
      sumber: 'Pendanaan Lainnya dari Ditjen Dikti',
      anggaranN1: s1N1Dikti,
      anggaranN: totalDiktiLain + totalPuapt
    },
    {
      no: '5.',
      sumber: 'Pendanaan dari Unit Eselon I Kemendiktisaintek selain Ditjen Dikti',
      anggaranN1: s1N1Eselon,
      anggaranN: totalEselonLain
    },
    {
      no: '6.',
      sumber: 'Pendanaan dari K/L lain',
      anggaranN1: s1N1Kl,
      anggaranN: totalKlLain
    },
    {
      no: '7.',
      sumber: 'Selain APBN',
      anggaranN1: nonApbnN1,
      anggaranN: totalSelainApbn
    },
    {
      no: 'TOTAL',
      sumber: 'TOTAL',
      anggaranN1: s1N1Dukman + s1N1Bpptnbh + s1N1Pln + s1N1Dikti + s1N1Eselon + s1N1Kl + nonApbnN1,
      anggaranN: grandTotalBelanja
    }
  ];

  // =========================================================
  // SHEET 4: 5. RINCIAN BIAYA (Matrix 8 Komponen x Sumber)
  // Anggaran N 100% eksak dari Tab 10 Lampiran RKA; N-2 & N-1 membaca DB rkat_realisasi_tahunan
  // =========================================================
  const buildSheet6ExactN = (): Template2Sheet6Row[] => {
    const rows: Template2Sheet6Row[] = [
      {
        no: 1,
        komponen: 'Biaya Operasional',
        dukManajemen: 0,
        bpptnbh: bpptnbhOperasional,
        puapt: 0,
        plnHln: 0,
        diktiLain: 0,
        eselonLain: totalEselonLain,
        klLain: 0,
        selainApbn: totalOperasional,
        total: bpptnbhOperasional + totalEselonLain + totalOperasional,
        proporsi: 0
      },
      {
        no: 2,
        komponen: 'Biaya Dosen ASN (gaji dan tunjangan yang melekat pada gaji)',
        dukManajemen: totalGajiDosenPns,
        bpptnbh: 0,
        puapt: 0,
        plnHln: 0,
        diktiLain: 0,
        eselonLain: 0,
        klLain: 0,
        selainApbn: 0,
        total: totalGajiDosenPns,
        proporsi: 0
      },
      {
        no: 3,
        komponen: 'Biaya Tenaga Kependidikan ASN (gaji dan tunjangan yang melekat pada gaji)',
        dukManajemen: totalGajiTendikPns,
        bpptnbh: 0,
        puapt: 0,
        plnHln: 0,
        diktiLain: 0,
        eselonLain: 0,
        klLain: 0,
        selainApbn: 0,
        total: totalGajiTendikPns,
        proporsi: 0
      },
      {
        no: 4,
        komponen: 'Biaya Dosen NonASN (gaji dan tunjangan yang melekat pada gaji)',
        dukManajemen: 0,
        bpptnbh: bpptnbhDosenNonAsn,
        puapt: 0,
        plnHln: 0,
        diktiLain: 0,
        eselonLain: 0,
        klLain: 0,
        selainApbn: totalDosenNonPns,
        total: bpptnbhDosenNonAsn + totalDosenNonPns,
        proporsi: 0
      },
      {
        no: 5,
        komponen: 'Biaya Tenaga Kependidikan NonASN (gaji dan tunjangan yang melekat pada gaji)',
        dukManajemen: 0,
        bpptnbh: bpptnbhTendikNonAsn,
        puapt: 0,
        plnHln: 0,
        diktiLain: 0,
        eselonLain: 0,
        klLain: 0,
        selainApbn: totalTendikNonPns,
        total: bpptnbhTendikNonAsn + totalTendikNonPns,
        proporsi: 0
      },
      {
        no: 6,
        komponen: 'Remunerasi/Imbal Jasa/Insentif/Sejenisnya',
        dukManajemen: 0,
        bpptnbh: 0,
        puapt: 0,
        plnHln: 0,
        diktiLain: 0,
        eselonLain: 0,
        klLain: 0,
        selainApbn: totalRemunerasi,
        total: totalRemunerasi,
        proporsi: 0
      },
      {
        no: 7,
        komponen: 'Biaya Investasi (Prasarana dan Sarana)',
        dukManajemen: 0,
        bpptnbh: bpptnbhInvestasi,
        puapt: 0,
        plnHln: totalPlnHln,
        diktiLain: 0,
        eselonLain: 0,
        klLain: 0,
        selainApbn: totalInvestasi,
        total: bpptnbhInvestasi + totalPlnHln + totalInvestasi,
        proporsi: 0
      },
      {
        no: 8,
        komponen: 'Biaya Pengembangan',
        dukManajemen: 0,
        bpptnbh: bpptnbhPengembangan,
        puapt: totalPuapt,
        plnHln: 0,
        diktiLain: totalDiktiLain,
        eselonLain: 0,
        klLain: totalKlLain,
        selainApbn: totalPengembangan,
        total: bpptnbhPengembangan + totalPuapt + totalDiktiLain + totalKlLain + totalPengembangan,
        proporsi: 0
      }
    ];

    const grand = rows.reduce((acc, c) => acc + c.total, 0);
    rows.forEach(r => {
      r.proporsi = grand > 0 ? (r.total / grand) * 100 : 0;
    });
    return rows;
  };

  // Builder Matriks historis (N-2 & N-1): prioritas baca sel eksak (sheet_no = '6') dari DB rkat_realisasi_tahunan, fallback ke Tab 3 & 4
  const buildSheet6Historical = (targetYear: number, defs: {
    op: number; dPns: number; tPns: number; dNon: number; tNon: number; rem: number; inv: number; dev: number;
    bppt: number; pln: number; dikti: number; kl: number;
  }): Template2Sheet6Row[] => {
    const cOp = getRealisasiVal('3', 'operasional', targetYear, defs.op);
    const cDPns = getRealisasiVal('3', 'dosen_pns', targetYear, defs.dPns);
    const cTPns = getRealisasiVal('3', 'tendik_pns', targetYear, defs.tPns);
    const cDNon = getRealisasiVal('3', 'dosen_non_pns', targetYear, defs.dNon);
    const cTNon = getRealisasiVal('3', 'tendik_non_pns', targetYear, defs.tNon);
    const cRem = getRealisasiVal('3', 'remunerasi', targetYear, defs.rem);
    const cInv = getRealisasiVal('3', 'investasi', targetYear, defs.inv);
    const cDev = getRealisasiVal('3', 'pengembangan', targetYear, defs.dev);

    const sBppt = getRealisasiVal('4', 'bpptnbh', targetYear, defs.bppt);
    const sPln = getRealisasiVal('4', 'pln_hln', targetYear, defs.pln);
    const sDikti = getRealisasiVal('4', 'dikti_lain', targetYear, defs.dikti);
    const sKl = getRealisasiVal('4', 'kl_lain', targetYear, defs.kl);

    const cell = (kompKey: string, sumberKey: string, fallback: number) =>
      getRealisasiVal('6', kompKey, targetYear, fallback, sumberKey);

    const makeRow = (
      no: number,
      kompKey: string,
      komponen: string,
      defCells: { dukman: number; bpptnbh: number; puapt: number; pln_hln: number; dikti_lain: number; kl_lain: number; selain_apbn: number }
    ): Template2Sheet6Row => {
      const dukManajemen = cell(kompKey, 'dukman', defCells.dukman);
      const bpptnbh = cell(kompKey, 'bpptnbh', defCells.bpptnbh);
      const puapt = cell(kompKey, 'puapt', defCells.puapt);
      const plnHln = cell(kompKey, 'pln_hln', defCells.pln_hln);
      const diktiLain = cell(kompKey, 'dikti_lain', defCells.dikti_lain);
      const klLain = cell(kompKey, 'kl_lain', defCells.kl_lain);
      const selainApbn = cell(kompKey, 'selain_apbn', defCells.selain_apbn);
      const total = dukManajemen + bpptnbh + puapt + plnHln + diktiLain + klLain + selainApbn;
      return { no, komponen, dukManajemen, bpptnbh, puapt, plnHln, diktiLain, eselonLain: 0, klLain, selainApbn, total, proporsi: 0 };
    };

    const rows: Template2Sheet6Row[] = [
      makeRow(1, 'operasional', 'Biaya Operasional', { dukman: 0, bpptnbh: 0, puapt: 0, pln_hln: 0, dikti_lain: 0, kl_lain: 0, selain_apbn: cOp }),
      makeRow(2, 'dosen_pns', 'Biaya Dosen ASN (gaji dan tunjangan yang melekat pada gaji)', { dukman: cDPns, bpptnbh: 0, puapt: 0, pln_hln: 0, dikti_lain: 0, kl_lain: 0, selain_apbn: 0 }),
      makeRow(3, 'tendik_pns', 'Biaya Tenaga Kependidikan ASN (gaji dan tunjangan yang melekat pada gaji)', { dukman: cTPns, bpptnbh: 0, puapt: 0, pln_hln: 0, dikti_lain: 0, kl_lain: 0, selain_apbn: 0 }),
      makeRow(4, 'dosen_non_pns', 'Biaya Dosen NonASN (gaji dan tunjangan yang melekat pada gaji)', { dukman: 0, bpptnbh: Math.round(sBppt * 0.37), puapt: 0, pln_hln: 0, dikti_lain: 0, kl_lain: 0, selain_apbn: Math.max(0, cDNon - Math.round(sBppt * 0.37)) }),
      makeRow(5, 'tendik_non_pns', 'Biaya Tenaga Kependidikan NonASN (gaji dan tunjangan yang melekat pada gaji)', { dukman: 0, bpptnbh: sBppt - Math.round(sBppt * 0.37), puapt: 0, pln_hln: 0, dikti_lain: 0, kl_lain: 0, selain_apbn: Math.max(0, cTNon - (sBppt - Math.round(sBppt * 0.37))) }),
      makeRow(6, 'remunerasi', 'Remunerasi/Imbal Jasa/Insentif/Sejenisnya', { dukman: 0, bpptnbh: 0, puapt: 0, pln_hln: 0, dikti_lain: 0, kl_lain: 0, selain_apbn: cRem }),
      makeRow(7, 'investasi', 'Biaya Investasi (Prasarana dan Sarana)', { dukman: 0, bpptnbh: 0, puapt: 0, pln_hln: sPln, dikti_lain: 0, kl_lain: 0, selain_apbn: Math.max(0, cInv - sPln) }),
      makeRow(8, 'pengembangan', 'Biaya Pengembangan', { dukman: 0, bpptnbh: 0, puapt: 0, pln_hln: 0, dikti_lain: sDikti, kl_lain: sKl, selain_apbn: Math.max(0, cDev - sDikti - sKl) }),
    ];

    const grand = rows.reduce((acc, c) => acc + c.total, 0);
    rows.forEach(r => {
      r.proporsi = grand > 0 ? (r.total / grand) * 100 : 0;
    });
    return rows;
  };

  const sheet6_N2 = buildSheet6Historical(tahunN2, {
    op: 1850000000000, dPns: 245000000000, tPns: 238000000000, dNon: 95000000000, tNon: 140000000000,
    rem: 320000000000, inv: 285000000000, dev: 110000000000,
    bppt: 165000000000, pln: 45000000000, dikti: 115000000000, kl: 72000000000
  });
  const sheet6_N1 = buildSheet6Historical(tahunN1, {
    op: 1980000000000, dPns: 250000000000, tPns: 244508254000, dNon: 105000000000, tNon: 152000000000,
    rem: 345000000000, inv: 310000000000, dev: 125000000000,
    bppt: 172942300000, pln: 48070000000, dikti: 129713907730, kl: 77200000000
  });
  const sheet6_N = buildSheet6ExactN();
  const sheet6 = sheet6_N;

  // =========================================================
  // SHEET 2: 3. RINGKASAN BIAYA (100% Sinkron dengan Sheet 5 / Tab 10)
  // =========================================================
  const sheet3Keys = ['operasional', 'dosen_pns', 'tendik_pns', 'dosen_non_pns', 'tendik_non_pns', 'remunerasi', 'investasi', 'pengembangan'];
  const sheet3Labels = [
    'Biaya Operasional',
    'Biaya Dosen PNS (gaji dan tunjangan yang melekat pada gaji)',
    'Biaya Tenaga Kependidikan PNS (gaji dan tunjangan yang melekat pada gaji)',
    'Biaya Dosen Non PNS (gaji dan tunjangan yang melekat pada gaji)',
    'Biaya Tenaga Kependidikan Non PNS (gaji dan tunjangan yang melekat pada gaji)',
    'Remunerasi/Imbal Jasa/Insentif/Sejenisnya',
    'Biaya Investasi (Prasarana dan Sarana)',
    'Biaya Pengembangan'
  ];

  const totalBiayaSum = sheet6_N.reduce((acc, r) => acc + r.total, 0);
  const totalBiayaN2 = sheet6_N2.reduce((acc, r) => acc + r.total, 0);
  const totalBiayaN1 = sheet6_N1.reduce((acc, r) => acc + r.total, 0);

  const sheet3: Template2Sheet3Row[] = sheet6_N.map((r, idx) => ({
    no: idx + 1,
    komponen: sheet3Labels[idx] || r.komponen,
    realisasiN2: sheet6_N2[idx]?.total || 0,
    anggaranN1: sheet6_N1[idx]?.total || 0,
    anggaranN: r.total,
    proporsiN: totalBiayaSum > 0 ? (r.total / totalBiayaSum) * 100 : 0
  }));

  sheet3.push({
    no: 'Total',
    komponen: 'Total',
    realisasiN2: totalBiayaN2,
    anggaranN1: totalBiayaN1,
    anggaranN: totalBiayaSum,
    proporsiN: 100
  });

  // =========================================================
  // SHEET 5: 6. RINCIAN SUMBER PEMBIAYAAN (ROLL-UP OTOMATIS DARI SUB-ITEM -> INDUK -> SUBTOTAL -> TOTAL)
  // =========================================================
  const r4 = (key: string, tahun: number, def: number) => getRealisasiVal('4', key, tahun, def);
  const r7 = (key: string, tahun: number, def: number) => getRealisasiVal('7', key, tahun, def);

  const basePlnN2 = r4('pln_hln', tahunN2, 45000000000);
  const basePlnN1 = r4('pln_hln', tahunN1, 48070000000);
  const baseDiktiN2 = r4('dikti_lain', tahunN2, 115000000000);
  const baseDiktiN1 = r4('dikti_lain', tahunN1, 129713907730);
  const baseKlN2 = r4('kl_lain', tahunN2, 72000000000);
  const baseKlN1 = r4('kl_lain', tahunN1, 77200000000);
  const basePendN2 = r4('biaya_pendidikan', tahunN2, 1620000000000);
  const basePendN1 = r4('biaya_pendidikan', tahunN1, 1710000000000);

  // Sub-item APBN (N-2, N-1, N)
  const s7PlnPrimeN2 = r7('pln_prime_step', tahunN2, basePlnN2);
  const s7PlnPrimeN1 = r7('pln_prime_step', tahunN1, basePlnN1);
  const s7PlnRsaN2 = r7('pln_rsa', tahunN2, 0);
  const s7PlnRsaN1 = r7('pln_rsa', tahunN1, 0);
  const parentPlnN2 = s7PlnPrimeN2 + s7PlnRsaN2;
  const parentPlnN1 = s7PlnPrimeN1 + s7PlnRsaN1;
  const parentPlnN = s7PlnPrimeN + s7PlnRsaN;

  const s7DiktiIkuN2 = r7('dikti_iku', tahunN2, 0);
  const s7DiktiIkuN1 = r7('dikti_iku', tahunN1, 0);
  const s7DiktiPenN2 = r7('dikti_penelitian', tahunN2, baseDiktiN2);
  const s7DiktiPenN1 = r7('dikti_penelitian', tahunN1, baseDiktiN1);
  const s7DiktiPenN = diktiPenelitianBeasiswa + totalPuapt;
  const parentDiktiN2 = s7DiktiIkuN2 + s7DiktiPenN2;
  const parentDiktiN1 = s7DiktiIkuN1 + s7DiktiPenN1;
  const parentDiktiN = diktiIku + s7DiktiPenN;

  const s7KlEqN2 = r7('kl_equity', tahunN2, baseKlN2);
  const s7KlEqN1 = r7('kl_equity', tahunN1, baseKlN1);
  const s7KlBeaN2 = r7('kl_beasiswa', tahunN2, 0);
  const s7KlBeaN1 = r7('kl_beasiswa', tahunN1, 0);
  const parentKlN2 = s7KlEqN2 + s7KlBeaN2;
  const parentKlN1 = s7KlEqN1 + s7KlBeaN1;
  const parentKlN = klEquityPenelitian + s7KlBeaN;

  // Induk APBN lainnya (tanpa sub-item)
  const s7DukmanN2 = r4('dukman', tahunN2, 483000000000);
  const s7DukmanN1 = r4('dukman', tahunN1, 494508254000);
  const s7BpptN2 = r4('bpptnbh', tahunN2, 165000000000);
  const s7BpptN1 = r4('bpptnbh', tahunN1, 172942300000);
  const s7EselonN2 = r4('eselon_lain', tahunN2, 0);
  const s7EselonN1 = r4('eselon_lain', tahunN1, 0);

  const s7ApbnN2 = s7DukmanN2 + s7BpptN2 + parentPlnN2 + parentDiktiN2 + s7EselonN2 + parentKlN2;
  const s7ApbnN1 = s7DukmanN1 + s7BpptN1 + parentPlnN1 + parentDiktiN1 + s7EselonN1 + parentKlN1;
  const s7ApbnN = totalRM + totalBpptnbh + parentPlnN + parentDiktiN + totalEselonLain + parentKlN;

  // Sub-item Biaya Pendidikan (9 baris: a..h + Penerimaan Pendidikan Lainnya)
  const s7PendDipN2 = r7('pend_diploma', tahunN2, Math.round(basePendN2 * 0.08));
  const s7PendDipN1 = r7('pend_diploma', tahunN1, Math.round(basePendN1 * 0.08));
  const s7PendS1N2 = r7('pend_s1', tahunN2, Math.round(basePendN2 * 0.42));
  const s7PendS1N1 = r7('pend_s1', tahunN1, Math.round(basePendN1 * 0.42));
  const s7PendS2N2 = r7('pend_s2', tahunN2, Math.round(basePendN2 * 0.16));
  const s7PendS2N1 = r7('pend_s2', tahunN1, Math.round(basePendN1 * 0.16));
  const s7PendS3N2 = r7('pend_s3', tahunN2, Math.round(basePendN2 * 0.06));
  const s7PendS3N1 = r7('pend_s3', tahunN1, Math.round(basePendN1 * 0.06));
  const s7PendProfN2 = r7('pend_profesi', tahunN2, Math.round(basePendN2 * 0.06));
  const s7PendProfN1 = r7('pend_profesi', tahunN1, Math.round(basePendN1 * 0.06));
  const s7PendSubSpN2 = r7('pend_sub_spesialis', tahunN2, Math.round(basePendN2 * 0.02));
  const s7PendSubSpN1 = r7('pend_sub_spesialis', tahunN1, Math.round(basePendN1 * 0.02));
  const s7PendSpN2 = r7('pend_spesialis', tahunN2, Math.round(basePendN2 * 0.05));
  const s7PendSpN1 = r7('pend_spesialis', tahunN1, Math.round(basePendN1 * 0.05));
  const s7PendIpiN2 = r7('pend_ipi', tahunN2, Math.round(basePendN2 * 0.10));
  const s7PendIpiN1 = r7('pend_ipi', tahunN1, Math.round(basePendN1 * 0.10));
  const s7PendLainN2 = r7('pend_lainnya', tahunN2, Math.max(0, basePendN2 - Math.round(basePendN2 * 0.95)));
  const s7PendLainN1 = r7('pend_lainnya', tahunN1, Math.max(0, basePendN1 - Math.round(basePendN1 * 0.95)));

  const parentPendN2 = s7PendDipN2 + s7PendS1N2 + s7PendS2N2 + s7PendS3N2 + s7PendProfN2 + s7PendSubSpN2 + s7PendSpN2 + s7PendIpiN2 + s7PendLainN2;
  const parentPendN1 = s7PendDipN1 + s7PendS1N1 + s7PendS2N1 + s7PendS3N1 + s7PendProfN1 + s7PendSubSpN1 + s7PendSpN1 + s7PendIpiN1 + s7PendLainN1;
  const parentPendN = sBiayaPendidikan;

  // Sub-item 10. Usaha PTN Badan Hukum (3 baris: a. Jasa, b. UPU, c. Pemanfaatan Aset)
  const baseUsahaN2 = r4('usaha_ptnbh', tahunN2, 85000000000);
  const baseUsahaN1 = r4('usaha_ptnbh', tahunN1, 95000000000);
  const s7UsahaJasaN2 = r7('usaha_jasa', tahunN2, Math.round(baseUsahaN2 * 0.5));
  const s7UsahaJasaN1 = r7('usaha_jasa', tahunN1, Math.round(baseUsahaN1 * 0.5));
  const s7UsahaUpuN2 = r7('usaha_upu', tahunN2, Math.round(baseUsahaN2 * 0.35));
  const s7UsahaUpuN1 = r7('usaha_upu', tahunN1, Math.round(baseUsahaN1 * 0.35));
  const s7UsahaAsetN2 = r7('usaha_aset', tahunN2, Math.max(0, baseUsahaN2 - Math.round(baseUsahaN2 * 0.5) - Math.round(baseUsahaN2 * 0.35)));
  const s7UsahaAsetN1 = r7('usaha_aset', tahunN1, Math.max(0, baseUsahaN1 - Math.round(baseUsahaN1 * 0.5) - Math.round(baseUsahaN1 * 0.35)));
  const parentUsahaN2 = s7UsahaJasaN2 + s7UsahaUpuN2 + s7UsahaAsetN2;
  const parentUsahaN1 = s7UsahaJasaN1 + s7UsahaUpuN1 + s7UsahaAsetN1;
  const parentUsahaN = sUsahaPtnbh;

  // Sub-item 11. Kerjasama Tridharma Perguruan Tinggi (2 baris: Penerimaan Kerjasama, Penerimaan Hibah dan Donasi)
  const baseKerjaN2 = r4('kerjasama', tahunN2, 380000000000);
  const baseKerjaN1 = r4('kerjasama', tahunN1, 410000000000);
  const s7KerjaMurniN2 = r7('kerja_kerjasama', tahunN2, Math.round(baseKerjaN2 * 0.75));
  const s7KerjaMurniN1 = r7('kerja_kerjasama', tahunN1, Math.round(baseKerjaN1 * 0.75));
  const s7KerjaHibahN2 = r7('kerja_hibah', tahunN2, Math.max(0, baseKerjaN2 - Math.round(baseKerjaN2 * 0.75)));
  const s7KerjaHibahN1 = r7('kerja_hibah', tahunN1, Math.max(0, baseKerjaN1 - Math.round(baseKerjaN1 * 0.75)));
  const parentKerjaN2 = s7KerjaMurniN2 + s7KerjaHibahN2;
  const parentKerjaN1 = s7KerjaMurniN1 + s7KerjaHibahN1;
  const parentKerjaN = sKerjasama;

  // Induk SELAIN APBN lainnya
  const s7DanaMasyN2 = r4('dana_masyarakat', tahunN2, 215000000000);
  const s7DanaMasyN1 = r4('dana_masyarakat', tahunN1, 228000000000);
  const s7DanaAbadiN2 = r4('dana_abadi', tahunN2, 28000000000);
  const s7DanaAbadiN1 = r4('dana_abadi', tahunN1, 32000000000);
  const s7KekayaanN2 = r4('kekayaan_ptnbh', tahunN2, 22000000000);
  const s7KekayaanN1 = r4('kekayaan_ptnbh', tahunN1, 25000000000);
  const s7ApbdN2 = r4('apbd', tahunN2, 0);
  const s7ApbdN1 = r4('apbd', tahunN1, 0);
  const s7PinjN2 = r4('pinjaman', tahunN2, 0);
  const s7PinjN1 = r4('pinjaman', tahunN1, 0);
  const s7SaldoN2 = r4('saldo_kas', tahunN2, 120000000000);
  const s7SaldoN1 = r4('saldo_kas', tahunN1, 150000000000);

  const s7NonApbnN2 = s7DanaMasyN2 + parentPendN2 + s7DanaAbadiN2 + parentUsahaN2 + parentKerjaN2 + s7KekayaanN2 + s7ApbdN2 + s7PinjN2 + s7SaldoN2;
  const s7NonApbnN1 = s7DanaMasyN1 + parentPendN1 + s7DanaAbadiN1 + parentUsahaN1 + parentKerjaN1 + s7KekayaanN1 + s7ApbdN1 + s7PinjN1 + s7SaldoN1;
  const s7NonApbnN = sDanaMasyarakat + parentPendN + sDanaAbadi + parentUsahaN + parentKerjaN + sKekayaanPtnbh + sApbd + sPinjaman + sSaldoKas;

  const s7GrandN2 = s7ApbnN2 + s7NonApbnN2;
  const s7GrandN1 = s7ApbnN1 + s7NonApbnN1;
  const s7GrandN = s7ApbnN + s7NonApbnN;
  const pct = (v: number) => (s7GrandN > 0 ? (v / s7GrandN) * 100 : 0);

  // Sinkronkan juga baris induk Tab 4 (Ringkasan Sumber Pembiayaan) & Tab 1 (Pengesahan N-1) dengan hasil roll-up Tab 6
  const syncParentMapN2: Record<string, number> = {
    pln_hln: parentPlnN2, dikti_lain: parentDiktiN2, kl_lain: parentKlN2,
    biaya_pendidikan: parentPendN2, usaha_ptnbh: parentUsahaN2, kerjasama: parentKerjaN2
  };
  const syncParentMapN1: Record<string, number> = {
    pln_hln: parentPlnN1, dikti_lain: parentDiktiN1, kl_lain: parentKlN1,
    biaya_pendidikan: parentPendN1, usaha_ptnbh: parentUsahaN1, kerjasama: parentKerjaN1
  };

  const sheet4: Template2Sheet4Row[] = [
    { no: 'APBN', sumber: 'APBN', kategori: 'APBN', isHeader: true, realisasiN2: s7ApbnN2, anggaranN1: s7ApbnN1, anggaranN: s7ApbnN, proporsiN: pct(s7ApbnN) },
    ...apbnRows.map(r => ({
      no: r.no,
      sumber: r.sumber,
      kategori: r.kategori,
      realisasiN2: syncParentMapN2[r.key] ?? getRealisasiVal('4', r.key, tahunN2, r.defN2),
      anggaranN1: syncParentMapN1[r.key] ?? getRealisasiVal('4', r.key, tahunN1, r.defN1),
      anggaranN: r.valN,
      proporsiN: pct(r.valN)
    })),
    { no: 'SELAIN APBN', sumber: 'SELAIN APBN', kategori: 'SELAIN APBN', isHeader: true, realisasiN2: s7NonApbnN2, anggaranN1: s7NonApbnN1, anggaranN: s7NonApbnN, proporsiN: pct(s7NonApbnN) },
    ...selainApbnRows.map(r => ({
      no: r.no,
      sumber: r.sumber,
      kategori: r.kategori,
      realisasiN2: syncParentMapN2[r.key] ?? getRealisasiVal('4', r.key, tahunN2, r.defN2),
      anggaranN1: syncParentMapN1[r.key] ?? getRealisasiVal('4', r.key, tahunN1, r.defN1),
      anggaranN: r.valN,
      proporsiN: pct(r.valN)
    })),
    { no: 'TOTAL', sumber: 'TOTAL', kategori: 'TOTAL', isHeader: true, realisasiN2: s7GrandN2, anggaranN1: s7GrandN1, anggaranN: s7GrandN, proporsiN: 100 }
  ];

  // Sinkronkan kolom Anggaran N-1 & Anggaran N di Sheet 1 (Pengesahan) 100% dengan Tab 4 / Tab 6 (Sumber Pembiayaan)
  if (sheet1.length >= 8) {
    sheet1[2].anggaranN1 = parentPlnN1;
    sheet1[3].anggaranN1 = parentDiktiN1;
    sheet1[5].anggaranN1 = parentKlN1;
    sheet1[6].anggaranN1 = s7NonApbnN1;
    sheet1[7].anggaranN1 = s7GrandN1;

    sheet1[2].anggaranN = parentPlnN;
    sheet1[3].anggaranN = parentDiktiN;
    sheet1[5].anggaranN = parentKlN;
    sheet1[6].anggaranN = s7NonApbnN;
    sheet1[7].anggaranN = s7GrandN;
  }

  const getLampiranRows = (id: string): any[] => {
    const it = lampiranRkaData?.items?.find((x: any) => x?.id === id);
    return Array.isArray(it?.allRows) ? it.allRows : [];
  };

  const pendAllRows = [
    ...bucketRows.pend_diploma, ...bucketRows.pend_s1, ...bucketRows.pend_s2, ...bucketRows.pend_s3,
    ...bucketRows.pend_profesi, ...bucketRows.pend_sub_spesialis, ...bucketRows.pend_spesialis,
    ...bucketRows.pend_ipi, ...bucketRows.pend_lainnya,
  ];
  const usahaAllRows = [...bucketRows.usaha_jasa, ...bucketRows.usaha_upu, ...bucketRows.usaha_aset];
  const kerjaAllRows = [...bucketRows.kerja_kerjasama, ...bucketRows.kerja_hibah];
  const selainAllRows = [
    ...bucketRows.dana_masyarakat, ...pendAllRows, ...bucketRows.dana_abadi,
    ...usahaAllRows, ...kerjaAllRows, ...bucketRows.kekayaan_ptnbh,
    ...bucketRows.apbd, ...bucketRows.pinjaman, ...bucketRows.saldo_kas,
  ];
  const bpptRows = bucketRows.bpptnbh.length > 0 ? bucketRows.bpptnbh : getLampiranRows('lrka_76');
  const klEqRows = bucketRows.kl_lain.length > 0 ? bucketRows.kl_lain : getLampiranRows('lrka_101');
  const klBeaRows = bucketRows.kl_beasiswa;
  const klRows = [...klEqRows, ...klBeaRows];
  const diktiPenRows = [...getLampiranRows('lrka_98'), ...getLampiranRows('lrka_99')];
  const rmRows = getLampiranRows('lrka_1');
  const plnRows = bucketRows.pln_prime_step.length > 0 ? bucketRows.pln_prime_step : getLampiranRows('lrka_108');
  const apbnAllRows = [...rmRows, ...bpptRows, ...plnRows, ...diktiPenRows, ...klRows];

  const sheet7: Template2Sheet7Row[] = [
    { no: 'APBN', sumber: 'APBN', kategori: 'APBN', isHeader: true, realisasiN2: s7ApbnN2, anggaranN1: s7ApbnN1, anggaranN: s7ApbnN, proporsiN: pct(s7ApbnN), detailRows: apbnAllRows },
    { no: '1', sumber: '(7734) Dukungan Manajemen dan Pelaksanaan tugas Teknis Lainnya Ditjen Pendidikan Tinggi', kategori: 'APBN', realisasiN2: s7DukmanN2, anggaranN1: s7DukmanN1, anggaranN: totalRM, proporsiN: pct(totalRM), detailRows: rmRows },
    { no: '2', sumber: 'Alokasi BPPTNBH', kategori: 'APBN', realisasiN2: s7BpptN2, anggaranN1: s7BpptN1, anggaranN: totalBpptnbh, proporsiN: pct(totalBpptnbh), detailRows: bpptRows },
    { no: '3', sumber: 'PLN/HLN/RMP/SBSN/KPBU', kategori: 'APBN', realisasiN2: parentPlnN2, anggaranN1: parentPlnN1, anggaranN: parentPlnN, proporsiN: pct(parentPlnN), detailRows: plnRows },
    { no: '', sumber: '  a. Prime Step ADB', kategori: 'APBN', isSubItem: true, realisasiN2: s7PlnPrimeN2, anggaranN1: s7PlnPrimeN1, anggaranN: s7PlnPrimeN, proporsiN: pct(s7PlnPrimeN), detailRows: plnRows },
    { no: '', sumber: '  b. PLN RSA UGM', kategori: 'APBN', isSubItem: true, realisasiN2: s7PlnRsaN2, anggaranN1: s7PlnRsaN1, anggaranN: s7PlnRsaN, proporsiN: pct(s7PlnRsaN), detailRows: [] },
    { no: '4', sumber: 'Pendanaan Lainnya dari Ditjen Dikti', kategori: 'APBN', realisasiN2: parentDiktiN2, anggaranN1: parentDiktiN1, anggaranN: parentDiktiN, proporsiN: pct(parentDiktiN), detailRows: diktiPenRows },
    { no: '', sumber: '  a. Penghargaan Capaian IKU', kategori: 'APBN', isSubItem: true, realisasiN2: s7DiktiIkuN2, anggaranN1: s7DiktiIkuN1, anggaranN: diktiIku, proporsiN: pct(diktiIku), detailRows: [] },
    { no: '', sumber: '  b. Penelitian dan Beasiswa', kategori: 'APBN', isSubItem: true, realisasiN2: s7DiktiPenN2, anggaranN1: s7DiktiPenN1, anggaranN: s7DiktiPenN, proporsiN: pct(s7DiktiPenN), detailRows: diktiPenRows },
    { no: '5', sumber: 'Pendanaan dari Unit Eselon I Kemendiktisaintek selain Ditjen Dikti', kategori: 'APBN', realisasiN2: s7EselonN2, anggaranN1: s7EselonN1, anggaranN: totalEselonLain, proporsiN: pct(totalEselonLain), detailRows: [] },
    { no: '6', sumber: 'Pendanaan dari K/L lain (termasuk Dana Abadi LPDP)', kategori: 'APBN', realisasiN2: parentKlN2, anggaranN1: parentKlN1, anggaranN: parentKlN, proporsiN: pct(parentKlN), detailRows: klRows },
    { no: '', sumber: '  a. Penelitian / EQUITY', kategori: 'APBN', isSubItem: true, realisasiN2: s7KlEqN2, anggaranN1: s7KlEqN1, anggaranN: klEquityPenelitian, proporsiN: pct(klEquityPenelitian), detailRows: klEqRows },
    { no: '', sumber: '  b. Beasiswa dan Kontrak Kerjasama Pemerintah', kategori: 'APBN', isSubItem: true, realisasiN2: s7KlBeaN2, anggaranN1: s7KlBeaN1, anggaranN: s7KlBeaN, proporsiN: pct(s7KlBeaN), detailRows: klBeaRows },

    { no: 'SELAIN APBN', sumber: 'SELAIN APBN', kategori: 'SELAIN APBN', isHeader: true, realisasiN2: s7NonApbnN2, anggaranN1: s7NonApbnN1, anggaranN: s7NonApbnN, proporsiN: pct(s7NonApbnN), detailRows: selainAllRows },
    { no: '7', sumber: 'Dana Masyarakat', kategori: 'SELAIN APBN', realisasiN2: s7DanaMasyN2, anggaranN1: s7DanaMasyN1, anggaranN: sDanaMasyarakat, proporsiN: pct(sDanaMasyarakat), detailRows: bucketRows.dana_masyarakat },
    { no: '8', sumber: 'Biaya Pendidikan (UKT, IPI, dan Pendapatan Jasa Pelayanan Pendidikan Lainnya dari Seluruh Jalur Penerimaan)', kategori: 'SELAIN APBN', realisasiN2: parentPendN2, anggaranN1: parentPendN1, anggaranN: parentPendN, proporsiN: pct(parentPendN), detailRows: pendAllRows },
    { no: '', sumber: '  a. Program Diploma', kategori: 'SELAIN APBN', isSubItem: true, realisasiN2: s7PendDipN2, anggaranN1: s7PendDipN1, anggaranN: sPendidikanDiploma, proporsiN: pct(sPendidikanDiploma), detailRows: bucketRows.pend_diploma },
    { no: '', sumber: '  b. Program Sarjana (S1)', kategori: 'SELAIN APBN', isSubItem: true, realisasiN2: s7PendS1N2, anggaranN1: s7PendS1N1, anggaranN: sPendidikanS1, proporsiN: pct(sPendidikanS1), detailRows: bucketRows.pend_s1 },
    { no: '', sumber: '  c. Program Magister (S2)', kategori: 'SELAIN APBN', isSubItem: true, realisasiN2: s7PendS2N2, anggaranN1: s7PendS2N1, anggaranN: sPendidikanS2, proporsiN: pct(sPendidikanS2), detailRows: bucketRows.pend_s2 },
    { no: '', sumber: '  d. Program Doktoral (S3)', kategori: 'SELAIN APBN', isSubItem: true, realisasiN2: s7PendS3N2, anggaranN1: s7PendS3N1, anggaranN: sPendidikanS3, proporsiN: pct(sPendidikanS3), detailRows: bucketRows.pend_s3 },
    { no: '', sumber: '  e. Program Profesi', kategori: 'SELAIN APBN', isSubItem: true, realisasiN2: s7PendProfN2, anggaranN1: s7PendProfN1, anggaranN: sPendidikanProfesi, proporsiN: pct(sPendidikanProfesi), detailRows: bucketRows.pend_profesi },
    { no: '', sumber: '  f. Program Sub Spesialis', kategori: 'SELAIN APBN', isSubItem: true, realisasiN2: s7PendSubSpN2, anggaranN1: s7PendSubSpN1, anggaranN: sPendidikanSubSpesialis, proporsiN: pct(sPendidikanSubSpesialis), detailRows: bucketRows.pend_sub_spesialis },
    { no: '', sumber: '  g. Program Spesialis', kategori: 'SELAIN APBN', isSubItem: true, realisasiN2: s7PendSpN2, anggaranN1: s7PendSpN1, anggaranN: sPendidikanSpesialis, proporsiN: pct(sPendidikanSpesialis), detailRows: bucketRows.pend_spesialis },
    { no: '', sumber: '  h. Iuran Pengembangan Institusi (IPI)', kategori: 'SELAIN APBN', isSubItem: true, realisasiN2: s7PendIpiN2, anggaranN1: s7PendIpiN1, anggaranN: sPendidikanIpi, proporsiN: pct(sPendidikanIpi), detailRows: bucketRows.pend_ipi },
    { no: '', sumber: '  Penerimaan Pendidikan Lainnya', kategori: 'SELAIN APBN', isSubItem: true, realisasiN2: s7PendLainN2, anggaranN1: s7PendLainN1, anggaranN: sPendidikanLainnya, proporsiN: pct(sPendidikanLainnya), detailRows: bucketRows.pend_lainnya },
    { no: '9', sumber: 'Pengelolaan Dana Abadi', kategori: 'SELAIN APBN', realisasiN2: s7DanaAbadiN2, anggaranN1: s7DanaAbadiN1, anggaranN: sDanaAbadi, proporsiN: pct(sDanaAbadi), detailRows: bucketRows.dana_abadi },
    { no: '10', sumber: 'Usaha PTN Badan Hukum (Jasa, UPU, Hibah)', kategori: 'SELAIN APBN', realisasiN2: parentUsahaN2, anggaranN1: parentUsahaN1, anggaranN: parentUsahaN, proporsiN: pct(parentUsahaN), detailRows: usahaAllRows },
    { no: '', sumber: '  a. Penerimaan Jasa Universitas', kategori: 'SELAIN APBN', isSubItem: true, realisasiN2: s7UsahaJasaN2, anggaranN1: s7UsahaJasaN1, anggaranN: sUsahaJasa, proporsiN: pct(sUsahaJasa), detailRows: bucketRows.usaha_jasa },
    { no: '', sumber: '  b. Penerimaan dari Unit Pendukung Universitas', kategori: 'SELAIN APBN', isSubItem: true, realisasiN2: s7UsahaUpuN2, anggaranN1: s7UsahaUpuN1, anggaranN: sUsahaUpu, proporsiN: pct(sUsahaUpu), detailRows: bucketRows.usaha_upu },
    { no: '', sumber: '  c. Penerimaan Pemanfaatan Aset', kategori: 'SELAIN APBN', isSubItem: true, realisasiN2: s7UsahaAsetN2, anggaranN1: s7UsahaAsetN1, anggaranN: sUsahaAset, proporsiN: pct(sUsahaAset), detailRows: bucketRows.usaha_aset },
    { no: '11', sumber: 'Kerjasama Tridharma Perguruan Tinggi', kategori: 'SELAIN APBN', realisasiN2: parentKerjaN2, anggaranN1: parentKerjaN1, anggaranN: parentKerjaN, proporsiN: pct(parentKerjaN), detailRows: kerjaAllRows },
    { no: '', sumber: '  Penerimaan Kerjasama', kategori: 'SELAIN APBN', isSubItem: true, realisasiN2: s7KerjaMurniN2, anggaranN1: s7KerjaMurniN1, anggaranN: sKerjasamaMurni, proporsiN: pct(sKerjasamaMurni), detailRows: bucketRows.kerja_kerjasama },
    { no: '', sumber: '  Penerimaan Hibah dan Donasi', kategori: 'SELAIN APBN', isSubItem: true, realisasiN2: s7KerjaHibahN2, anggaranN1: s7KerjaHibahN1, anggaranN: sKerjasamaHibah, proporsiN: pct(sKerjasamaHibah), detailRows: bucketRows.kerja_hibah },
    { no: '12', sumber: 'Pengelolaan Kekayaan PTN Badan Hukum', kategori: 'SELAIN APBN', realisasiN2: s7KekayaanN2, anggaranN1: s7KekayaanN1, anggaranN: sKekayaanPtnbh, proporsiN: pct(sKekayaanPtnbh), detailRows: bucketRows.kekayaan_ptnbh },
    { no: '13', sumber: 'APBD', kategori: 'SELAIN APBN', realisasiN2: s7ApbdN2, anggaranN1: s7ApbdN1, anggaranN: sApbd, proporsiN: pct(sApbd), detailRows: bucketRows.apbd },
    { no: '14', sumber: 'Pinjaman', kategori: 'SELAIN APBN', realisasiN2: s7PinjN2, anggaranN1: s7PinjN1, anggaranN: sPinjaman, proporsiN: pct(sPinjaman), detailRows: bucketRows.pinjaman },
    { no: '15', sumber: 'Saldo Kas', kategori: 'SELAIN APBN', realisasiN2: s7SaldoN2, anggaranN1: s7SaldoN1, anggaranN: sSaldoKas, proporsiN: pct(sSaldoKas), detailRows: bucketRows.saldo_kas },
    { no: 'TOTAL', sumber: 'TOTAL', kategori: 'TOTAL', isHeader: true, realisasiN2: s7GrandN2, anggaranN1: s7GrandN1, anggaranN: s7GrandN, proporsiN: 100, detailRows: [...apbnAllRows, ...selainAllRows] }
  ];

  void sheet3Keys;

  return {
    sheet1,
    sheet3,
    sheet4,
    sheet6,
    sheet6_N2,
    sheet6_N1,
    sheet6_N,
    sheet7,
    totals: {
      rupiahMurni: totalRM,
      bpptnbh: totalBpptnbh,
      selainApbn: totalSelainApbn,
      totalAnggaranN: grandTotalBelanja,
      totalBelanjaN: grandTotalBelanja,
      totalSumberPembiayaanN: grandTotalSumber,
      selisihBalance: grandTotalSumber - grandTotalBelanja,
      sumberDataMode,
      sumberSelainApbnMode
    }
  };
}
