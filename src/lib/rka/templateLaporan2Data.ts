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
  penerimaanList: any[] = []
): TemplateLaporan2Data {
  const tahunN1 = tahunN - 1;
  const tahunN2 = tahunN - 2;

  // Helper pencari nilai dari rkat_realisasi_tahunan secara dinamis (tahunN2 & tahunN1)
  const getRealisasiVal = (sheetNo: string, kodePos: string, tahun: number, fallback: number = 0) => {
    const found = realisasiTahunanList.find(r =>
      String(r.sheet_no) === String(sheetNo) &&
      r.kode_pos === kodePos &&
      Number(r.tahun) === Number(tahun)
    );
    return found ? Number(found.nilai) : fallback;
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
  // PEMETAAN RINCIAN SUMBER PEMBIAYAAN SELAIN APBN (DARI rkat_penerimaan JIKA TERSEDIA)
  // =========================================================
  let sumberSelainApbnMode: 'penerimaan_db' | 'estimasi_proporsi' = 'estimasi_proporsi';
  let sDanaMasyarakat = 0;
  let sBiayaPendidikan = 0;
  let sPendidikanS1 = 0;
  let sPendidikanS2S3 = 0;
  let sPendidikanDiploma = 0;
  let sDanaAbadi = 0;
  let sUsahaPtnbh = 0;
  let sKerjasama = 0;
  let sKekayaanPtnbh = 0;
  let sApbd = 0;
  let sPinjaman = 0;
  let sSaldoKas = 0;

  // Filter penerimaan non-APBN dari rkat_penerimaan
  const nonApbnPenerimaan = (penerimaanList || []).filter((p: any) => {
    const sd = String(p.sumber_dana || '').toLowerCase();
    const akun = String(p.nama_akun_penerimaan || '').toLowerCase();
    const ket = String(p.keterangan || '').toLowerCase();
    const isApbn = sd.includes('apbn') && !sd.includes('selain') && !sd.includes('non')
      || sd.includes('rupiah murni') || sd.includes('bpptnbh') || akun.includes('bpptnbh') || ket.includes('rupiah murni');
    return !isApbn && (Number(p.anggaran || p.target_penerimaan || p.nominal || 0) > 0);
  });

  if (nonApbnPenerimaan.length > 0) {
    sumberSelainApbnMode = 'penerimaan_db';
    nonApbnPenerimaan.forEach((p: any) => {
      const val = Number(p.anggaran || p.target_penerimaan || p.nominal || 0);
      const text = `${p.nama_akun_penerimaan || ''} ${p.keterangan || ''} ${p.sumber_dana || ''}`.toLowerCase();

      if (text.includes('saldo kas') || text.includes('silpa') || text.includes('saldo awal')) {
        sSaldoKas += val;
      } else if (text.includes('apbd') || text.includes('pemerintah daerah') || text.includes('pemda')) {
        sApbd += val;
      } else if (text.includes('pinjaman') || text.includes('utang') || text.includes('kredit')) {
        sPinjaman += val;
      } else if (text.includes('dana abadi') || text.includes('endowment')) {
        sDanaAbadi += val;
      } else if (
        text.includes('ukt') || text.includes('ipi') || text.includes('spp') ||
        text.includes('biaya pendidikan') || text.includes('pelayanan pendidikan') ||
        text.includes('uang kuliah') || text.includes('pendaftaran') || text.includes('seleksi') ||
        text.includes('wisuda') || text.includes('praktikum') || text.includes('pendidikan')
      ) {
        sBiayaPendidikan += val;
        if (text.includes('pascasarjana') || text.includes('magister') || text.includes('doktor') || text.includes('s2') || text.includes('s3')) {
          sPendidikanS2S3 += val;
        } else if (text.includes('diploma') || text.includes('vokasi') || text.includes('profesi') || text.includes('spesialis') || text.includes('d3') || text.includes('d4')) {
          sPendidikanDiploma += val;
        } else {
          sPendidikanS1 += val;
        }
      } else if (text.includes('kerjasama') || text.includes('kerja sama') || text.includes('tridharma') || text.includes('swasta') || text.includes('hibah')) {
        sKerjasama += val;
      } else if (text.includes('kekayaan') || text.includes('dividen') || text.includes('bagi hasil') || text.includes('jasa giro') || text.includes('bunga') || text.includes('deposito') || text.includes('aset')) {
        sKekayaanPtnbh += val;
      } else if (text.includes('usaha') || text.includes('rumah sakit') || text.includes('klinik') || text.includes('apotek') || text.includes('sewa') || text.includes('layanan') || text.includes('press') || text.includes('hotel') || text.includes('jasa')) {
        sUsahaPtnbh += val;
      } else {
        sDanaMasyarakat += val;
      }
    });
  } else {
    // Fallback proporsional jika rkat_penerimaan belum berisi data non-APBN untuk versi ini
    sDanaMasyarakat = Math.round(totalSelainApbn * 0.1);
    sBiayaPendidikan = Math.round(totalSelainApbn * 0.6);
    sPendidikanS1 = Math.round(totalSelainApbn * 0.35);
    sPendidikanS2S3 = Math.round(totalSelainApbn * 0.2);
    sPendidikanDiploma = sBiayaPendidikan - sPendidikanS1 - sPendidikanS2S3;
    sDanaAbadi = Math.round(totalSelainApbn * 0.05);
    sUsahaPtnbh = Math.round(totalSelainApbn * 0.15);
    sKerjasama = Math.round(totalSelainApbn * 0.08);
    sKekayaanPtnbh = totalSelainApbn - (sDanaMasyarakat + sBiayaPendidikan + sDanaAbadi + sUsahaPtnbh + sKerjasama);
  }

  const totalSelainApbnSumber =
    sDanaMasyarakat + sBiayaPendidikan + sDanaAbadi + sUsahaPtnbh + sKerjasama + sKekayaanPtnbh + sApbd + sPinjaman + sSaldoKas;
  const grandTotalSumber = totalApbn + totalSelainApbnSumber;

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
    { no: 3, key: 'pln_hln', sumber: 'PLN/HLN/RMP/SBSN/KPBU (Pendanaan non RM dari Ditjen Dikti)', kategori: 'APBN' as const, defN2: 45000000000, defN1: 48070000000, valN: totalPlnHln },
    { no: 4, key: 'dikti_lain', sumber: 'Pendanaan Lainnya dari Ditjen Dikti', kategori: 'APBN' as const, defN2: 115000000000, defN1: 129713907730, valN: totalDiktiLain + totalPuapt },
    { no: 5, key: 'eselon_lain', sumber: 'Pendanaan dari Unit Eselon I Kemendiktisaintek selain Ditjen Dikti (Ditjen Risbang, Ditjen Saintek, dan/atau Sekjen)', kategori: 'APBN' as const, defN2: 0, defN1: 0, valN: totalEselonLain },
    { no: 6, key: 'kl_lain', sumber: 'Pendanaan dari K/L lain (termasuk Dana Abadi Pendidikan Tinggi dari LPDP)', kategori: 'APBN' as const, defN2: 72000000000, defN1: 77200000000, valN: totalKlLain },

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

  // Builder Matriks historis (N-2 & N-1) yang sinkron dengan input DB rkat_realisasi_tahunan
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

    const rows: Template2Sheet6Row[] = [
      { no: 1, komponen: 'Biaya Operasional', dukManajemen: 0, bpptnbh: 0, puapt: 0, plnHln: 0, diktiLain: 0, eselonLain: 0, klLain: 0, selainApbn: cOp, total: cOp, proporsi: 0 },
      { no: 2, komponen: 'Biaya Dosen ASN (gaji dan tunjangan yang melekat pada gaji)', dukManajemen: cDPns, bpptnbh: 0, puapt: 0, plnHln: 0, diktiLain: 0, eselonLain: 0, klLain: 0, selainApbn: 0, total: cDPns, proporsi: 0 },
      { no: 3, komponen: 'Biaya Tenaga Kependidikan ASN (gaji dan tunjangan yang melekat pada gaji)', dukManajemen: cTPns, bpptnbh: 0, puapt: 0, plnHln: 0, diktiLain: 0, eselonLain: 0, klLain: 0, selainApbn: 0, total: cTPns, proporsi: 0 },
      { no: 4, komponen: 'Biaya Dosen NonASN (gaji dan tunjangan yang melekat pada gaji)', dukManajemen: 0, bpptnbh: Math.round(sBppt * 0.37), puapt: 0, plnHln: 0, diktiLain: 0, eselonLain: 0, klLain: 0, selainApbn: Math.max(0, cDNon - Math.round(sBppt * 0.37)), total: cDNon, proporsi: 0 },
      { no: 5, komponen: 'Biaya Tenaga Kependidikan NonASN (gaji dan tunjangan yang melekat pada gaji)', dukManajemen: 0, bpptnbh: sBppt - Math.round(sBppt * 0.37), puapt: 0, plnHln: 0, diktiLain: 0, eselonLain: 0, klLain: 0, selainApbn: Math.max(0, cTNon - (sBppt - Math.round(sBppt * 0.37))), total: cTNon, proporsi: 0 },
      { no: 6, komponen: 'Remunerasi/Imbal Jasa/Insentif/Sejenisnya', dukManajemen: 0, bpptnbh: 0, puapt: 0, plnHln: 0, diktiLain: 0, eselonLain: 0, klLain: 0, selainApbn: cRem, total: cRem, proporsi: 0 },
      { no: 7, komponen: 'Biaya Investasi (Prasarana dan Sarana)', dukManajemen: 0, bpptnbh: 0, puapt: 0, plnHln: sPln, diktiLain: 0, eselonLain: 0, klLain: 0, selainApbn: Math.max(0, cInv - sPln), total: cInv, proporsi: 0 },
      { no: 8, komponen: 'Biaya Pengembangan', dukManajemen: 0, bpptnbh: 0, puapt: 0, plnHln: 0, diktiLain: sDikti, eselonLain: 0, klLain: sKl, selainApbn: Math.max(0, cDev - sDikti - sKl), total: cDev, proporsi: 0 }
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
  // SHEET 3: 4. RINGKASAN SUMBER PEMBIAYAAN
  // =========================================================
  const sheet4: Template2Sheet4Row[] = [
    { no: 'APBN', sumber: 'APBN', kategori: 'APBN', isHeader: true, realisasiN2: apbnN2, anggaranN1: apbnN1, anggaranN: totalApbn, proporsiN: grandTotalSumber > 0 ? (totalApbn / grandTotalSumber) * 100 : 0 },
    ...apbnRows.map(r => ({
      no: r.no,
      sumber: r.sumber,
      kategori: r.kategori,
      realisasiN2: getRealisasiVal('4', r.key, tahunN2, r.defN2),
      anggaranN1: getRealisasiVal('4', r.key, tahunN1, r.defN1),
      anggaranN: r.valN,
      proporsiN: grandTotalSumber > 0 ? (r.valN / grandTotalSumber) * 100 : 0
    })),
    { no: 'SELAIN APBN', sumber: 'SELAIN APBN', kategori: 'SELAIN APBN', isHeader: true, realisasiN2: nonApbnN2, anggaranN1: nonApbnN1, anggaranN: totalSelainApbnSumber, proporsiN: grandTotalSumber > 0 ? (totalSelainApbnSumber / grandTotalSumber) * 100 : 0 },
    ...selainApbnRows.map(r => ({
      no: r.no,
      sumber: r.sumber,
      kategori: r.kategori,
      realisasiN2: getRealisasiVal('4', r.key, tahunN2, r.defN2),
      anggaranN1: getRealisasiVal('4', r.key, tahunN1, r.defN1),
      anggaranN: r.valN,
      proporsiN: grandTotalSumber > 0 ? (r.valN / grandTotalSumber) * 100 : 0
    })),
    { no: 'TOTAL', sumber: 'TOTAL', kategori: 'TOTAL', isHeader: true, realisasiN2: apbnN2 + nonApbnN2, anggaranN1: apbnN1 + nonApbnN1, anggaranN: grandTotalSumber, proporsiN: 100 }
  ];

  // =========================================================
  // SHEET 5: 6. RINCIAN SUMBER PEMBIAYAAN
  // Sub-item APBN 100% aktual dari Tab 10 (tidak dipecah 40/60 atau 50/50 lagi!)
  // Historis N-2 & N-1 membaca langsung dari DB rkat_realisasi_tahunan
  // =========================================================
  const r4 = (key: string, tahun: number, def: number) => getRealisasiVal('4', key, tahun, def);
  const r7 = (key: string, tahun: number, def: number) => getRealisasiVal('7', key, tahun, def);

  const diktiN2 = r4('dikti_lain', tahunN2, 115000000000);
  const diktiN1 = r4('dikti_lain', tahunN1, 129713907730);
  const klN2 = r4('kl_lain', tahunN2, 72000000000);
  const klN1 = r4('kl_lain', tahunN1, 77200000000);
  const pendN2 = r4('biaya_pendidikan', tahunN2, 1620000000000);
  const pendN1 = r4('biaya_pendidikan', tahunN1, 1710000000000);

  const sheet7: Template2Sheet7Row[] = [
    { no: 'APBN', sumber: 'APBN', kategori: 'APBN', isHeader: true, realisasiN2: apbnN2, anggaranN1: apbnN1, anggaranN: totalApbn, proporsiN: grandTotalSumber > 0 ? (totalApbn / grandTotalSumber) * 100 : 0 },
    { no: '1', sumber: '(7734) Dukungan Manajemen dan Pelaksanaan tugas Teknis Lainnya Ditjen Pendidikan Tinggi', kategori: 'APBN', realisasiN2: r4('dukman', tahunN2, 483000000000), anggaranN1: r4('dukman', tahunN1, 494508254000), anggaranN: totalRM, proporsiN: grandTotalSumber > 0 ? (totalRM / grandTotalSumber) * 100 : 0 },
    { no: '2', sumber: 'Alokasi BPPTNBH', kategori: 'APBN', realisasiN2: r4('bpptnbh', tahunN2, 165000000000), anggaranN1: r4('bpptnbh', tahunN1, 172942300000), anggaranN: totalBpptnbh, proporsiN: grandTotalSumber > 0 ? (totalBpptnbh / grandTotalSumber) * 100 : 0 },
    { no: '3', sumber: 'PLN/HLN/RMP/SBSN/KPBU', kategori: 'APBN', realisasiN2: r4('pln_hln', tahunN2, 45000000000), anggaranN1: r4('pln_hln', tahunN1, 48070000000), anggaranN: totalPlnHln, proporsiN: grandTotalSumber > 0 ? (totalPlnHln / grandTotalSumber) * 100 : 0 },
    { no: '', sumber: '  a. Prime Step ADB', kategori: 'APBN', isSubItem: true, realisasiN2: r7('pln_prime_step', tahunN2, r4('pln_hln', tahunN2, 45000000000)), anggaranN1: r7('pln_prime_step', tahunN1, r4('pln_hln', tahunN1, 48070000000)), anggaranN: plnPrimeStep, proporsiN: grandTotalSumber > 0 ? (plnPrimeStep / grandTotalSumber) * 100 : 0 },
    { no: '', sumber: '  b. PLN RSA UGM', kategori: 'APBN', isSubItem: true, realisasiN2: r7('pln_rsa', tahunN2, 0), anggaranN1: r7('pln_rsa', tahunN1, 0), anggaranN: Math.max(0, totalPlnHln - plnPrimeStep), proporsiN: 0 },
    { no: '4', sumber: 'Pendanaan Lainnya dari Ditjen Dikti', kategori: 'APBN', realisasiN2: diktiN2, anggaranN1: diktiN1, anggaranN: totalDiktiLain + totalPuapt, proporsiN: grandTotalSumber > 0 ? ((totalDiktiLain + totalPuapt) / grandTotalSumber) * 100 : 0 },
    { no: '', sumber: '  a. Penghargaan Capaian IKU', kategori: 'APBN', isSubItem: true, realisasiN2: r7('dikti_iku', tahunN2, 0), anggaranN1: r7('dikti_iku', tahunN1, 0), anggaranN: diktiIku, proporsiN: grandTotalSumber > 0 ? (diktiIku / grandTotalSumber) * 100 : 0 },
    { no: '', sumber: '  b. Penelitian dan Beasiswa', kategori: 'APBN', isSubItem: true, realisasiN2: r7('dikti_penelitian', tahunN2, diktiN2), anggaranN1: r7('dikti_penelitian', tahunN1, diktiN1), anggaranN: diktiPenelitianBeasiswa + totalPuapt, proporsiN: grandTotalSumber > 0 ? ((diktiPenelitianBeasiswa + totalPuapt) / grandTotalSumber) * 100 : 0 },
    { no: '5', sumber: 'Pendanaan dari Unit Eselon I Kemendiktisaintek selain Ditjen Dikti', kategori: 'APBN', realisasiN2: r4('eselon_lain', tahunN2, 0), anggaranN1: r4('eselon_lain', tahunN1, 0), anggaranN: totalEselonLain, proporsiN: grandTotalSumber > 0 ? (totalEselonLain / grandTotalSumber) * 100 : 0 },
    { no: '6', sumber: 'Pendanaan dari K/L lain (termasuk Dana Abadi LPDP)', kategori: 'APBN', realisasiN2: klN2, anggaranN1: klN1, anggaranN: totalKlLain, proporsiN: grandTotalSumber > 0 ? (totalKlLain / grandTotalSumber) * 100 : 0 },
    { no: '', sumber: '  a. Penelitian / EQUITY', kategori: 'APBN', isSubItem: true, realisasiN2: r7('kl_equity', tahunN2, klN2), anggaranN1: r7('kl_equity', tahunN1, klN1), anggaranN: klEquityPenelitian, proporsiN: grandTotalSumber > 0 ? (klEquityPenelitian / grandTotalSumber) * 100 : 0 },
    { no: '', sumber: '  b. Beasiswa dan Kontrak Kerjasama Pemerintah', kategori: 'APBN', isSubItem: true, realisasiN2: r7('kl_beasiswa', tahunN2, 0), anggaranN1: r7('kl_beasiswa', tahunN1, 0), anggaranN: klBeasiswaKerjasama, proporsiN: grandTotalSumber > 0 ? (klBeasiswaKerjasama / grandTotalSumber) * 100 : 0 },

    { no: 'SELAIN APBN', sumber: 'SELAIN APBN', kategori: 'SELAIN APBN', isHeader: true, realisasiN2: nonApbnN2, anggaranN1: nonApbnN1, anggaranN: totalSelainApbnSumber, proporsiN: grandTotalSumber > 0 ? (totalSelainApbnSumber / grandTotalSumber) * 100 : 0 },
    { no: '7', sumber: 'Dana Masyarakat', kategori: 'SELAIN APBN', realisasiN2: r4('dana_masyarakat', tahunN2, 215000000000), anggaranN1: r4('dana_masyarakat', tahunN1, 228000000000), anggaranN: sDanaMasyarakat, proporsiN: grandTotalSumber > 0 ? (sDanaMasyarakat / grandTotalSumber) * 100 : 0 },
    { no: '8', sumber: 'Biaya Pendidikan (UKT, IPI, dan Jasa Pelayanan Pendidikan)', kategori: 'SELAIN APBN', realisasiN2: pendN2, anggaranN1: pendN1, anggaranN: sBiayaPendidikan, proporsiN: grandTotalSumber > 0 ? (sBiayaPendidikan / grandTotalSumber) * 100 : 0 },
    { no: '', sumber: '  a. Program Sarjana (S1)', kategori: 'SELAIN APBN', isSubItem: true, realisasiN2: r7('pend_s1', tahunN2, Math.round(pendN2 * 0.58)), anggaranN1: r7('pend_s1', tahunN1, Math.round(pendN1 * 0.58)), anggaranN: sPendidikanS1, proporsiN: grandTotalSumber > 0 ? (sPendidikanS1 / grandTotalSumber) * 100 : 0 },
    { no: '', sumber: '  b. Program Pascasarjana (S2 & S3)', kategori: 'SELAIN APBN', isSubItem: true, realisasiN2: r7('pend_s2s3', tahunN2, Math.round(pendN2 * 0.33)), anggaranN1: r7('pend_s2s3', tahunN1, Math.round(pendN1 * 0.33)), anggaranN: sPendidikanS2S3, proporsiN: grandTotalSumber > 0 ? (sPendidikanS2S3 / grandTotalSumber) * 100 : 0 },
    { no: '', sumber: '  c. Program Diploma & Profesi', kategori: 'SELAIN APBN', isSubItem: true, realisasiN2: r7('pend_diploma', tahunN2, Math.max(0, pendN2 - Math.round(pendN2 * 0.58) - Math.round(pendN2 * 0.33))), anggaranN1: r7('pend_diploma', tahunN1, Math.max(0, pendN1 - Math.round(pendN1 * 0.58) - Math.round(pendN1 * 0.33))), anggaranN: sPendidikanDiploma, proporsiN: grandTotalSumber > 0 ? (sPendidikanDiploma / grandTotalSumber) * 100 : 0 },
    { no: '9', sumber: 'Pengelolaan Dana Abadi', kategori: 'SELAIN APBN', realisasiN2: r4('dana_abadi', tahunN2, 28000000000), anggaranN1: r4('dana_abadi', tahunN1, 32000000000), anggaranN: sDanaAbadi, proporsiN: grandTotalSumber > 0 ? (sDanaAbadi / grandTotalSumber) * 100 : 0 },
    { no: '10', sumber: 'Usaha PTN Badan Hukum (Jasa, UPU, Hibah)', kategori: 'SELAIN APBN', realisasiN2: r4('usaha_ptnbh', tahunN2, 85000000000), anggaranN1: r4('usaha_ptnbh', tahunN1, 95000000000), anggaranN: sUsahaPtnbh, proporsiN: grandTotalSumber > 0 ? (sUsahaPtnbh / grandTotalSumber) * 100 : 0 },
    { no: '11', sumber: 'Kerjasama Tridharma Perguruan Tinggi', kategori: 'SELAIN APBN', realisasiN2: r4('kerjasama', tahunN2, 380000000000), anggaranN1: r4('kerjasama', tahunN1, 410000000000), anggaranN: sKerjasama, proporsiN: grandTotalSumber > 0 ? (sKerjasama / grandTotalSumber) * 100 : 0 },
    { no: '12', sumber: 'Pengelolaan Kekayaan PTN Badan Hukum', kategori: 'SELAIN APBN', realisasiN2: r4('kekayaan_ptnbh', tahunN2, 22000000000), anggaranN1: r4('kekayaan_ptnbh', tahunN1, 25000000000), anggaranN: sKekayaanPtnbh, proporsiN: grandTotalSumber > 0 ? (sKekayaanPtnbh / grandTotalSumber) * 100 : 0 },
    { no: '13', sumber: 'APBD', kategori: 'SELAIN APBN', realisasiN2: r4('apbd', tahunN2, 0), anggaranN1: r4('apbd', tahunN1, 0), anggaranN: sApbd, proporsiN: grandTotalSumber > 0 ? (sApbd / grandTotalSumber) * 100 : 0 },
    { no: '14', sumber: 'Pinjaman', kategori: 'SELAIN APBN', realisasiN2: r4('pinjaman', tahunN2, 0), anggaranN1: r4('pinjaman', tahunN1, 0), anggaranN: sPinjaman, proporsiN: grandTotalSumber > 0 ? (sPinjaman / grandTotalSumber) * 100 : 0 },
    { no: '15', sumber: 'Saldo Kas', kategori: 'SELAIN APBN', realisasiN2: r4('saldo_kas', tahunN2, 120000000000), anggaranN1: r4('saldo_kas', tahunN1, 150000000000), anggaranN: sSaldoKas, proporsiN: grandTotalSumber > 0 ? (sSaldoKas / grandTotalSumber) * 100 : 0 },
    { no: 'TOTAL', sumber: 'TOTAL', kategori: 'TOTAL', isHeader: true, realisasiN2: apbnN2 + nonApbnN2, anggaranN1: apbnN1 + nonApbnN1, anggaranN: grandTotalSumber, proporsiN: 100 }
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
