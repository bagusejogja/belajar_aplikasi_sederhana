import ExcelJS from 'exceljs';
import { loadKajianRisikoRows } from './kajianRisikoData';
import { loadKinerjaRows } from './kinerjaData';
import { computeRktData, loadLiveIkuMap } from './rktData';

export interface ExportTemplate2Params {
  template2Data: any;
  tahunFilter: string | number;
  versiFilter: string;
  dataList?: any[];
  lampiranRkaData?: any;
  selectedSheets?: string[];
  appendExtraSheets?: (wb: ExcelJS.Workbook, t2Data?: any) => Promise<void> | void;
}

export interface SarprasExportRow {
  sarprasName: string;
  kategori: string;
  unitTarget: string;
  akunDetail: string;
  count: number;
  totalAnggaran: number;
}

export function computeSarprasRows(dataList: any[] = []): SarprasExportRow[] {
  const getSarprasPrefix = (akun: string) => {
    const lower = (akun || '').toLowerCase();
    if (lower.includes('tanah')) return 'Pengadaan Tanah di ';
    if (lower.includes('infrastruktur')) return 'Pengadaan Infrastruktur di ';
    if (lower.includes('gedung') || lower.includes('bangunan')) return 'Pembangunan Gedung di ';
    if (lower.includes('kendaraan') || lower.includes('alat angkut')) return 'Pengadaan Kendaraan dan Alat Angkut di ';
    if (lower.includes('peralatan') || lower.includes('mesin')) return 'Pengadaan Peralatan dan Mesin di ';
    if (lower.includes('buku') || lower.includes('perpustakaan')) return 'Pengadaan Buku dan Media Perpustakaan di ';
    return 'Pengadaan Sarana Prasarana di ';
  };

  const cleanUnitName = (rawUnit: string) => {
    if (!rawUnit) return 'UGM';
    const cleaned = rawUnit.replace(/^\d+[\s.-]*/, '').trim();
    return cleaned || rawUnit;
  };

  const isFakultasUnit = (unitName: string) => {
    const lower = (unitName || '').toLowerCase();
    return lower.includes('fakultas') || lower.includes('sekolah pascasarjana') || lower.includes('sekolah vokasi');
  };

  const rows551 = (dataList || []).filter((r) => {
    const akunD = (r.akun_detail || '').trim();
    const subA = (r.sub_akun || '').trim();
    return akunD.startsWith('551') || subA.startsWith('551') || akunD.startsWith('55');
  });

  const map: Record<string, SarprasExportRow> = {};
  rows551.forEach((row) => {
    const unitClean = cleanUnitName(row.unit || '');
    const isFak = isFakultasUnit(unitClean);
    const targetUnit = isFak ? unitClean : 'UGM';
    const sarprasName = getSarprasPrefix(row.akun_detail) + targetUnit;
    const kategori = isFak ? 'Fakultas' : 'Non-Fakultas (UGM)';
    const akunDetail = row.akun_detail || row.sub_akun || '551 Belanja Modal';
    const key = `${akunDetail}__${targetUnit}`;

    if (!map[key]) {
      map[key] = {
        sarprasName,
        kategori,
        unitTarget: targetUnit,
        akunDetail,
        count: 0,
        totalAnggaran: 0,
      };
    }
    map[key].count += 1;
    map[key].totalAnggaran += Number(row.anggaran) || 0;
  });

  return Object.values(map).sort((a, b) => {
    const cmpMak = (a.akunDetail || '').trim().localeCompare((b.akunDetail || '').trim(), 'id', { numeric: true });
    if (cmpMak !== 0) return cmpMak;
    return a.unitTarget.localeCompare(b.unitTarget, 'id', { numeric: true });
  });
}

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'CBD5E1' } },
  left: { style: 'thin', color: { argb: 'CBD5E1' } },
  bottom: { style: 'thin', color: { argb: 'CBD5E1' } },
  right: { style: 'thin', color: { argb: 'CBD5E1' } },
};

const HEADER_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: '1E3A8A' },
};

const TOTAL_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'E0E7FF' },
};

const SUBHEADER_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'EFF6FF' },
};

const ZEBRA_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'F8FAFC' },
};

function isTotalRow(label: any, no?: any): boolean {
  const s = String(label || '').toLowerCase();
  const n = String(no || '').toLowerCase();
  return (
    s.includes('total') ||
    s.includes('jumlah') ||
    n === 'total' ||
    n === 'jumlah'
  );
}

function isGroupRow(no: any, label: any): boolean {
  const n = String(no || '').trim();
  const s = String(label || '').toUpperCase();
  return /^[A-Z]\.?$/.test(n) || s === 'APBN' || s === 'SELAIN APBN';
}

function addTitleOnlyBlock(
  ws: ExcelJS.Worksheet,
  title: string,
  colCount: number
) {
  ws.mergeCells(1, 1, 1, colCount);
  const titleCell = ws.getCell(1, 1);
  titleCell.value = title;
  titleCell.font = { name: 'Calibri', size: 13, bold: true, color: { argb: '0F172A' } };
  titleCell.alignment = { horizontal: 'left', vertical: 'middle' };
  ws.getRow(1).height = 24;

  ws.getRow(2).height = 8;
}

function addTitleBlock(
  ws: ExcelJS.Worksheet,
  title: string,
  subtitle: string,
  colCount: number
) {
  ws.mergeCells(1, 1, 1, colCount);
  const titleCell = ws.getCell(1, 1);
  titleCell.value = title;
  titleCell.font = { name: 'Calibri', size: 13, bold: true, color: { argb: '0F172A' } };
  titleCell.alignment = { horizontal: 'left', vertical: 'middle' };
  ws.getRow(1).height = 24;

  ws.mergeCells(2, 1, 2, colCount);
  const subCell = ws.getCell(2, 1);
  subCell.value = subtitle;
  subCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: '475569' } };
  subCell.alignment = { horizontal: 'left', vertical: 'middle' };
  ws.getRow(2).height = 18;

  ws.getRow(3).height = 8;
}

function computeAutoRowHeight(
  row: ExcelJS.Row,
  colWidths: number[],
  minHeight = 20,
  lineHeight = 15,
  padding = 6
): number {
  let maxLines = 1;
  row.eachCell({ includeEmpty: false }, (cell, colNumber) => {
    const val = cell.value;
    if (val === null || val === undefined || val === '') return;
    const text = String(val);
    const width = Math.max(6, (colWidths[colNumber - 1] || 15) - 2);
    const paragraphs = text.split('\n');
    let lines = 0;
    paragraphs.forEach((p) => {
      lines += Math.max(1, Math.ceil(p.length / width));
    });
    if (lines > maxLines) maxLines = lines;
  });
  return Math.max(minHeight, maxLines * lineHeight + padding);
}

function styleHeaderRow(row: ExcelJS.Row, colWidths?: number[]) {
  row.eachCell((cell) => {
    cell.fill = HEADER_FILL;
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFF' } };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = THIN_BORDER;
  });
  row.height = colWidths ? computeAutoRowHeight(row, colWidths, 28, 15) : 30;
}

function styleDataRow(
  row: ExcelJS.Row,
  idx: number,
  numericCols: number[],
  percentCols: number[],
  labelVal: any,
  noVal?: any,
  colWidths?: number[],
  isDetailSubRow = false
) {
  const total = !isDetailSubRow && isTotalRow(labelVal, noVal);
  const group = !isDetailSubRow && !total && isGroupRow(noVal, labelVal);

  row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
    cell.border = THIN_BORDER;
    cell.font = {
      name: 'Calibri',
      size: isDetailSubRow ? 9.5 : 10,
      italic: isDetailSubRow,
      bold: total || group,
      color: { argb: total ? '1E3A8A' : isDetailSubRow ? '334155' : '0F172A' },
    };

    if (total) {
      cell.fill = TOTAL_FILL;
    } else if (group) {
      cell.fill = SUBHEADER_FILL;
    } else if (isDetailSubRow) {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FAFAF9' } };
    } else if (idx % 2 === 1) {
      cell.fill = ZEBRA_FILL;
    }

    if (colNumber === 1) {
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    } else if (numericCols.includes(colNumber)) {
      cell.alignment = { horizontal: 'right', vertical: 'middle' };
      if (typeof cell.value === 'number') {
        cell.numFmt = '#,##0';
      }
    } else if (percentCols.includes(colNumber)) {
      cell.alignment = { horizontal: 'right', vertical: 'middle' };
    } else {
      cell.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
    }
  });

  const baseMin = total ? 22 : 20;
  row.height = colWidths ? computeAutoRowHeight(row, colWidths, baseMin, 15) : baseMin;
}

export function groupDirectRowsByKegiatan(directRows: any[] = []) {
  const map = new Map<string, { kegiatan: string; count: number; total: number }>();
  directRows.forEach((r: any) => {
    const namaKegiatan = String(r.kegiatan || r.nama_kegiatan || r.uraian_belanja || 'Tanpa Nama Kegiatan').trim();
    const existing = map.get(namaKegiatan);
    const nominal = Number(r.anggaran) || 0;
    if (existing) {
      existing.count += 1;
      existing.total += nominal;
    } else {
      map.set(namaKegiatan, { kegiatan: namaKegiatan, count: 1, total: nominal });
    }
  });
  return Array.from(map.values()).sort((a, b) => b.total - a.total);
}

export async function exportTemplate2ExcelJS({
  template2Data,
  tahunFilter,
  versiFilter,
  dataList = [],
  lampiranRkaData,
  selectedSheets,
  appendExtraSheets,
}: ExportTemplate2Params) {
  const includeSheet = (sheetName: string) =>
    !selectedSheets || selectedSheets.length === 0 || selectedSheets.includes(sheetName);
  const tahunN = Number(tahunFilter) || 2026;
  const tahunN1 = tahunN - 1;
  const tahunN2 = tahunN - 2;

  // Sinkronkan mapping IKU terbaru secara live dari /api/iku tepat sebelum menyusun sheet 9. RKT & RKAT Pengeluaran
  await loadLiveIkuMap(true);
  const subtitle = `Universitas Gadjah Mada • Tahun Anggaran ${tahunN} • Versi ${(versiFilter || 'AWAL').toUpperCase()} (dalam Rupiah)`;

  const wb = new ExcelJS.Workbook();
  wb.creator = 'Portal Keuangan UGM';
  wb.created = new Date();

  // 1. Sheet: 1. Pengesahan
  if (includeSheet('1. Pengesahan')) {
  const w1 = [8, 46, 22, 22];
  const ws1 = wb.addWorksheet('1. Pengesahan', { views: [{ state: 'frozen', ySplit: 3 }] });
  addTitleOnlyBlock(ws1, 'Tabel Pengesahan', 4);
  const h1 = ws1.addRow(['No', 'Sumber Pembiayaan', `Anggaran ${tahunN1}`, `Anggaran ${tahunN}`]);
  styleHeaderRow(h1, w1);
  (template2Data.sheet1 || []).forEach((r: any, idx: number) => {
    const row = ws1.addRow([
      r.no ?? '',
      r.sumber ?? '',
      Number(r.anggaranN1) || 0,
      Number(r.anggaranN) || 0,
    ]);
    styleDataRow(row, idx, [3, 4], [], r.sumber, r.no, w1);
  });
  ws1.columns = w1.map((width) => ({ width }));
  }

  // 2. Sheet: 2. Kinerja
  const kinerjaRowsAll = loadKinerjaRows(tahunFilter, versiFilter);
  if (includeSheet('2. Kinerja')) {
  const w2 = [7, 26, 8, 52, 14, 16, 22, 16];
  const ws2 = wb.addWorksheet('2. Kinerja', { views: [{ state: 'frozen', ySplit: 4 }] });
  addTitleOnlyBlock(ws2, 'Kinerja PTN Badan Hukum Universitas Gadjah Mada', 8);
  const h2 = ws2.addRow([
    'No',
    'Sasaran',
    'Indikator Kinerja Utama',
    '',
    'Satuan',
    'Target 2026',
    'Prognosis Realisasi s.d Desember 2026',
    'Target 2027',
  ]);
  ws2.mergeCells(h2.number, 3, h2.number, 4);
  styleHeaderRow(h2, w2);
  const num2 = ws2.addRow(['(1)', '(2)', '(3)', '(4)', '(5)', '(6)', '(7)', '(8)']);
  num2.height = 18;
  num2.eachCell((cell) => {
    cell.fill = SUBHEADER_FILL;
    cell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: '334155' } };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.border = THIN_BORDER;
  });
  kinerjaRowsAll.forEach((r, idx) => {
    const row = ws2.addRow([
      r.no_sasaran,
      r.sasaran,
      r.no_iku,
      r.iku,
      r.satuan,
      r.target_2026 || '',
      r.prognosis_2026 || '',
      r.target_2027 || '',
    ]);
    styleDataRow(row, idx, [], [], r.iku, r.no_sasaran, w2);
    row.getCell(2).font = { name: 'Calibri', size: 10, bold: true, color: { argb: '0F172A' } };
    [3, 5, 6, 7, 8].forEach((colIdx) => {
      row.getCell(colIdx).alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    });
  });
  ws2.columns = w2.map((width) => ({ width }));
  }

  // 3. Sheet: 3. Ringkasan Biaya
  if (includeSheet('3. Ringkasan Biaya')) {
  const w3 = [8, 48, 22, 22, 22, 18];
  const ws3 = wb.addWorksheet('3. Ringkasan Biaya', { views: [{ state: 'frozen', ySplit: 3 }] });
  addTitleOnlyBlock(ws3, 'Ringkasan Biaya', 6);
  const h3 = ws3.addRow([
    'No',
    'Komponen Biaya',
    `Realisasi ${tahunN2}`,
    `Anggaran ${tahunN1}`,
    `Anggaran ${tahunN}`,
    `Proporsi ${tahunN} (%)`,
  ]);
  styleHeaderRow(h3, w3);
  (template2Data.sheet3 || []).forEach((r: any, idx: number) => {
    const row = ws3.addRow([
      r.no ?? '',
      r.komponen ?? '',
      Number(r.realisasiN2) || 0,
      Number(r.anggaranN1) || 0,
      Number(r.anggaranN) || 0,
      `${(Number(r.proporsiN) || 0).toFixed(2)}%`,
    ]);
    styleDataRow(row, idx, [3, 4, 5], [6], r.komponen, r.no, w3);
  });
  ws3.columns = w3.map((width) => ({ width }));
  }

  // 4. Sheet: 4. Ringkasan Sumber Pembiayaan
  if (includeSheet('4. Ringkasan Sumber Pembiayaan')) {
  const w4 = [8, 48, 22, 22, 22, 18];
  const ws4 = wb.addWorksheet('4. Ringkasan Sumber Pembiayaan', {
    views: [{ state: 'frozen', ySplit: 3 }],
  });
  addTitleOnlyBlock(ws4, 'Ringkasan Sumber Pembiayaan', 6);
  const h4 = ws4.addRow([
    'No',
    'Sumber Pembiayaan',
    `Realisasi ${tahunN2}`,
    `Anggaran ${tahunN1}`,
    `Anggaran ${tahunN}`,
    `Proporsi anggaran ${tahunN} (%)`,
  ]);
  styleHeaderRow(h4, w4);
  h4.getCell(6).alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  (template2Data.sheet4 || []).forEach((r: any, idx: number) => {
    const isMergedGroup =
      Boolean(r.isHeader) ||
      String(r.no || '').trim().toUpperCase() === 'APBN' ||
      String(r.no || '').trim().toUpperCase() === 'SELAIN APBN' ||
      String(r.no || '').trim().toUpperCase() === 'TOTAL';
    const row = ws4.addRow([
      isMergedGroup ? (r.sumber ?? r.no ?? '') : (r.no ?? ''),
      isMergedGroup ? '' : (r.sumber ?? ''),
      Number(r.realisasiN2) || 0,
      Number(r.anggaranN1) || 0,
      Number(r.anggaranN) || 0,
      r.proporsiN ? `${Number(r.proporsiN).toFixed(2)}%` : '',
    ]);
    styleDataRow(row, idx, [3, 4, 5], [6], r.sumber, r.no, w4);
    if (isMergedGroup) {
      ws4.mergeCells(row.number, 1, row.number, 2);
      row.getCell(1).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
    }
  });
  ws4.columns = w4.map((width) => ({ width }));
  }

  // 5. Sheet: 5. Rincian Biaya (3 Tabel: Realisasi N-2, Anggaran N-1, Anggaran N — Header 3 Tingkat Sesuai Format Resmi)
  if (includeSheet('5. Rincian Biaya')) {
  const w6 = [7, 38, 18, 18, 20, 20, 26, 18, 20, 22, 14];
  const ws6 = wb.addWorksheet('5. Rincian Biaya', { views: [{ state: 'frozen', ySplit: 5 }] });
  addTitleOnlyBlock(ws6, 'Rincian Biaya', 11);

  const GREEN_HDR_FILL: ExcelJS.Fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'C6E0B4' },
  };
  const BLACK_THIN_BORDER: Partial<ExcelJS.Borders> = {
    top: { style: 'thin', color: { argb: '000000' } },
    left: { style: 'thin', color: { argb: '000000' } },
    bottom: { style: 'thin', color: { argb: '000000' } },
    right: { style: 'thin', color: { argb: '000000' } },
  };

  const appendRincianTable = (periodTitle: string, rows: any[]) => {
    // 3-tier header sesuai screenshot resmi
    const hr1 = ws6.addRow([
      'No',
      'Komponen Biaya',
      periodTitle, '', '', '', '', '', '', '',
      'Proporsi (%)',
    ]);
    const hr2 = ws6.addRow([
      '', '',
      'APBN', '', '', '', '', '',
      'Selain APBN',
      'Total',
      '',
    ]);
    const hr3 = ws6.addRow([
      '', '',
      '(7734) Dukungan Manajemen',
      'Alokasi BPPTNBH',
      'PLN/HLN/RMP/SBSN/KPBU',
      'Pendanaan dari Ditjen Dikti Lainnya',
      'Pendanaan dari Unit Eselon I Kemendiktisaintek selain Ditjen Dikti',
      'Pendanaan dari K/L Lain',
      '', '', '',
    ]);

    const r0 = hr1.number;
    ws6.mergeCells(r0, 1, r0 + 2, 1); // No
    ws6.mergeCells(r0, 2, r0 + 2, 2); // Komponen Biaya
    ws6.mergeCells(r0, 3, r0, 10); // Realisasi 2025 / Anggaran 2026 / Anggaran 2027
    ws6.mergeCells(r0, 11, r0 + 2, 11); // Proporsi (%)
    ws6.mergeCells(r0 + 1, 3, r0 + 1, 8); // APBN
    ws6.mergeCells(r0 + 1, 9, r0 + 2, 9); // Selain APBN
    ws6.mergeCells(r0 + 1, 10, r0 + 2, 10); // Total

    [hr1, hr2, hr3].forEach((hr, hIdx) => {
      hr.height = hIdx === 2 ? 42 : 20;
      hr.eachCell({ includeEmpty: true }, (cell) => {
        cell.fill = GREEN_HDR_FILL;
        cell.font = { name: 'Calibri', size: hIdx === 2 ? 9.5 : 10.5, bold: true, color: { argb: '0F172A' } };
        cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        cell.border = BLACK_THIN_BORDER;
      });
    });

    const listRows = rows || [];
    const sumCols = {
      dukManajemen: 0,
      bpptnbh: 0,
      plnHln: 0,
      diktiLain: 0,
      eselonLain: 0,
      klLain: 0,
      selainApbn: 0,
      total: 0,
    };

    listRows.forEach((r: any, idx: number) => {
      const duk = Number(r.dukManajemen) || 0;
      const bpp = Number(r.bpptnbh) || 0;
      const pln = Number(r.plnHln) || 0;
      const dik = (Number(r.diktiLain) || 0) + (Number(r.puapt) || 0);
      const ese = Number(r.eselonLain) || 0;
      const kl = Number(r.klLain) || 0;
      const non = Number(r.selainApbn) || 0;
      const tot = Number(r.total) || 0;

      sumCols.dukManajemen += duk;
      sumCols.bpptnbh += bpp;
      sumCols.plnHln += pln;
      sumCols.diktiLain += dik;
      sumCols.eselonLain += ese;
      sumCols.klLain += kl;
      sumCols.selainApbn += non;
      sumCols.total += tot;

      const row = ws6.addRow([
        r.no ?? '',
        r.komponen ?? '',
        duk,
        bpp,
        pln,
        dik,
        ese,
        kl,
        non,
        tot,
        `${(Number(r.proporsi) || 0).toFixed(2)}%`,
      ]);
      styleDataRow(row, idx, [3, 4, 5, 6, 7, 8, 9, 10], [11], r.komponen, r.no, w6);
    });

    // Baris JUMLAH / TOTAL di bawah setiap tabel (sama seperti di web)
    const totalRow6 = ws6.addRow([
      '',
      'TOTAL',
      sumCols.dukManajemen,
      sumCols.bpptnbh,
      sumCols.plnHln,
      sumCols.diktiLain,
      sumCols.eselonLain,
      sumCols.klLain,
      sumCols.selainApbn,
      sumCols.total,
      sumCols.total > 0 ? '100.00%' : '0.00%',
    ]);
    styleDataRow(totalRow6, listRows.length, [3, 4, 5, 6, 7, 8, 9, 10], [11], 'TOTAL', 'TOTAL', w6);

    ws6.addRow([]);
  };

  appendRincianTable(`Realisasi ${tahunN2}`, template2Data.sheet6_N2 || []);
  appendRincianTable(`Anggaran ${tahunN1}`, template2Data.sheet6_N1 || []);
  appendRincianTable(
    `Anggaran ${tahunN}`,
    template2Data.sheet6_N || template2Data.sheet6 || []
  );

  ws6.columns = w6.map((width) => ({ width }));
  }

  // 6. Sheet: 6. Rincian Sumber Pembiayaan
  if (includeSheet('6. Rincian Sumber Pembiayaan')) {
  const w7 = [8, 48, 22, 22, 22, 18];
  const ws7 = wb.addWorksheet('6. Rincian Sumber Pembiayaan', {
    views: [{ state: 'frozen', ySplit: 3 }],
  });
  addTitleOnlyBlock(ws7, 'Rincian Sumber Pembiayaan', 6);
  const h7 = ws7.addRow([
    'No',
    'Sumber Pembiayaan',
    `Realisasi ${tahunN2}`,
    `Anggaran ${tahunN1}`,
    `Anggaran ${tahunN}`,
    `Proporsi anggaran ${tahunN} (%)`,
  ]);
  styleHeaderRow(h7, w7);
  h7.getCell(6).alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  (template2Data.sheet7 || []).forEach((r: any, idx: number) => {
    const isMergedGroup =
      Boolean(r.isHeader) ||
      String(r.no || '').trim().toUpperCase() === 'APBN' ||
      String(r.no || '').trim().toUpperCase() === 'SELAIN APBN' ||
      String(r.no || '').trim().toUpperCase() === 'TOTAL';
    const row = ws7.addRow([
      isMergedGroup ? (r.sumber ?? r.no ?? '') : (r.no ?? ''),
      isMergedGroup ? '' : (r.sumber ?? ''),
      Number(r.realisasiN2) || 0,
      Number(r.anggaranN1) || 0,
      Number(r.anggaranN) || 0,
      r.proporsiN ? `${Number(r.proporsiN).toFixed(2)}%` : '',
    ]);
    styleDataRow(row, idx, [3, 4, 5], [6], r.sumber, r.no, w7);
    if (isMergedGroup) {
      ws7.mergeCells(row.number, 1, row.number, 2);
      row.getCell(1).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
    }
  });
  ws7.columns = w7.map((width) => ({ width }));
  }

  // 7. Sheet: 7. Sarpras (Hanya 3 Kolom: No, Uraian Sarana & Prasarana, Total Anggaran 2027)
  if (includeSheet('7. Sarpras')) {
  const w8 = [8, 58, 24];
  const sarprasRows = computeSarprasRows(dataList);
  const ws8 = wb.addWorksheet('7. Sarpras', {
    views: [{ state: 'frozen', ySplit: 3 }],
  });
  addTitleOnlyBlock(ws8, 'Rencana Pembangunan dan Pengadaan', 3);
  const h8 = ws8.addRow(['No', 'Uraian Sarana & Prasarana', `Total Anggaran ${tahunN}`]);
  styleHeaderRow(h8, w8);
  let totalSarprasNominal = 0;
  sarprasRows.forEach((r, idx) => {
    totalSarprasNominal += r.totalAnggaran;
    const row = ws8.addRow([idx + 1, r.sarprasName, r.totalAnggaran]);
    styleDataRow(row, idx, [3], [], r.sarprasName, idx + 1, w8);
  });
  const totalSarprasRow = ws8.addRow(['', 'TOTAL', totalSarprasNominal]);
  styleDataRow(totalSarprasRow, sarprasRows.length, [3], [], 'TOTAL', '', w8);
  ws8.autoFilter = { from: { row: h8.number, column: 1 }, to: { row: h8.number, column: 3 } };
  ws8.columns = w8.map((width) => ({ width }));
  }

  // 7. Sheet: 8. Kajian Risiko
  if (includeSheet('8. Kajian Risiko')) {
  const wRisiko = [8, 52, 34, 22, 40];
  const wsRisiko = wb.addWorksheet('8. Kajian Risiko', {
    views: [{ state: 'frozen', ySplit: 5 }],
  });
  addTitleBlock(
    wsRisiko,
    'Kajian Risiko',
    '(Mengacu Permendikbud Nomor 66 Tahun 2015 tentang Manajemen Risiko di Lingkungan Kementerian Pendidikan dan Kebudayaan)',
    5
  );
  const hRisiko = wsRisiko.addRow([
    'No',
    'IKU (Rincian IKU menyesuaikan Perjanjian Kinerja antara Pimpinan PTN dan Dirjen Dikti)',
    'Uraian Risiko',
    'Level Risiko',
    'Rencana Penanganan Risiko',
  ]);
  styleHeaderRow(hRisiko, wRisiko);
  const numRisiko = wsRisiko.addRow(['(1)', '(2)', '(3)', '(4)', '(5)']);
  numRisiko.height = 18;
  numRisiko.eachCell((cell) => {
    cell.fill = SUBHEADER_FILL;
    cell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: '334155' } };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.border = THIN_BORDER;
  });
  const kajianRisikoRows = loadKajianRisikoRows(tahunFilter, versiFilter);
  kajianRisikoRows.forEach((r, idx) => {
    const levelText = r.level_risiko || '(Rendah/ Sedang/ Tinggi)';
    const row = wsRisiko.addRow([
      r.no,
      r.iku,
      r.uraian_risiko || '',
      levelText,
      r.rencana_penanganan || '',
    ]);
    styleDataRow(row, idx, [], [], r.iku, r.no, wRisiko);
    // Tinggi baris dibuat mepet/compact agar tidak terlalu lebar
    row.height = computeAutoRowHeight(row, wRisiko, 16, 12.5, 2);

    const levelCell = row.getCell(4);
    levelCell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    const lvLower = String(levelText || '').trim().toLowerCase();
    if (lvLower === 'rendah' || (lvLower.includes('rendah') && !lvLower.includes('/'))) {
      levelCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'DCFCE7' } };
      levelCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: '166534' } };
    } else if (lvLower === 'sedang' || (lvLower.includes('sedang') && !lvLower.includes('/'))) {
      levelCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FEF9C3' } };
      levelCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: '854D0E' } };
    } else if (lvLower === 'tinggi' || (lvLower.includes('tinggi') && !lvLower.includes('/'))) {
      levelCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FEE2E2' } };
      levelCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: '991B1B' } };
    }
  });
  wsRisiko.autoFilter = { from: { row: hRisiko.number, column: 1 }, to: { row: hRisiko.number, column: 5 } };
  wsRisiko.columns = wRisiko.map((width) => ({ width }));
  }

  // 8b. Sheet: 9. RKT (Rencana Kinerja Tahunan — Pemetaan IKU 1-13 & Kegiatan RKAT Pengeluaran + Kolom O Proporsi + Target IKU dari 2. Kinerja)
  if (includeSheet('9. RKT')) {
    const w9 = [8, 46, 14, 8, 44, 18, 18, 18, 18, 18, 18, 22, 22, 22, 18];
    const ws9 = wb.addWorksheet('9. RKT', {
      views: [{ state: 'frozen', ySplit: 7 }],
      properties: { outlineLevelRow: 1, outlineProperties: { summaryBelow: false, summaryRight: false } },
    });
    addTitleBlock(
      ws9,
      `Rencana Kinerja Tahun ${tahunN} (RKT)`,
      `Universitas Gadjah Mada — Pemetaan IKU (Acuan Referensi /iku) • Versi ${(versiFilter || 'AWAL').toUpperCase()}`,
      15
    );

    const rktSummary = computeRktData(dataList || []);

    // Baris 4: Header Tingkat 1
    const h9a = ws9.addRow([
      'No',
      'Indikator Kinerja Utama (Rincian IKU menyesuaikan Perjanjian Kinerja antara Pimpinan PTN dan Dirjen Dikti)',
      'Target IKU',
      'No',
      'Rincian Kegiatan',
      'Biaya', '', '', '', '', '', '',
      'Total Biaya Per Kegiatan',
      'Total Biaya Per Indikator',
      'Proporsi Biaya Per Indikator',
    ]);
    // Baris 5: Header Tingkat 2
    const h9b = ws9.addRow([
      '', '', '', '', '',
      'APBN', '', '', '', '', '', 'Selain APBN',
      '', '', '',
    ]);
    // Baris 6: Header Tingkat 3
    const h9c = ws9.addRow([
      '', '', '', '', '',
      '(7734) Dukungan Manajemen',
      'Alokasi BPPTNBH',
      'PLN/HLN/RMP/SBSN/KPBU',
      'Pendanaan Ditjen Dikti Lainnya',
      'Unit Eselon I Lain',
      'Pendanaan K/L Lain',
      '',
      '', '', '',
    ]);
    // Baris 7: Nomor Kolom (1)..(15)
    const h9num = ws9.addRow([
      '(1)', '(2)', '(3)', '(4)', '(5)', '(6)', '(7)', '(8)', '(9)', '(10)', '(11)', '(12)', '(13)', '(14)', '(15)'
    ]);

    const rStart = h9a.number;
    // Merge header vertikal & horizontal
    [1, 2, 3, 4, 5, 13, 14, 15].forEach((c) => ws9.mergeCells(rStart, c, rStart + 2, c));
    ws9.mergeCells(rStart, 6, rStart, 12); // Biaya
    ws9.mergeCells(rStart + 1, 6, rStart + 1, 11); // APBN
    ws9.mergeCells(rStart + 1, 12, rStart + 2, 12); // Selain APBN

    [h9a, h9b, h9c].forEach((hr, idx) => {
      hr.height = idx === 2 ? 32 : 22;
      hr.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: colNumber === 12 && idx >= 1 ? '065F46' : (idx === 0 ? '1E293B' : '334155') },
        };
        cell.font = { name: 'Calibri', size: idx === 2 ? 9 : 10, bold: true, color: { argb: 'FFFFFF' } };
        cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        cell.border = THIN_BORDER;
      });
    });
    h9num.height = 18;
    h9num.eachCell({ includeEmpty: true }, (cell) => {
      cell.fill = SUBHEADER_FILL;
      cell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: '334155' } };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.border = THIN_BORDER;
    });

    rktSummary.groups.forEach((grp, gIdx) => {
      const ikuText = grp.uraian ? `${grp.iku}\nCatatan: ${grp.uraian}` : grp.iku;
      // Ambil Target 2027 (Kolom H) dari Sheet 2. Kinerja (urutan 16 IKU identik 1-to-1)
      const kinMatch =
        kinerjaRowsAll[gIdx] ||
        kinerjaRowsAll.find((k) => String(k.iku || '').trim().toLowerCase() === String(grp.iku || '').trim().toLowerCase());
      const targetIku2027 = kinMatch?.target_2027 ? String(kinMatch.target_2027).trim() : '';
      const propIndikator = rktSummary.grandTotal > 0 ? grp.totalIndikator / rktSummary.grandTotal : 0;

      const gRow = ws9.addRow([
        grp.no,
        ikuText,
        targetIku2027,
        '',
        `${grp.kegiatanRows.length} kelompok kegiatan (${grp.totalRows.toLocaleString('id-ID')} baris)`,
        0, 0, 0, 0, 0, 0,
        grp.totalIndikator,
        '',
        grp.totalIndikator,
        propIndikator,
      ]);
      gRow.height = Math.max(26, computeAutoRowHeight(gRow, w9, 26, 14));
      gRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: colNumber === 12 ? 'D1FAE5' : 'EEF2FF' } };
        cell.font = {
          name: 'Calibri',
          size: 10,
          bold: true,
          color: { argb: colNumber === 12 ? '065F46' : '1E1B4B' },
        };
        cell.border = THIN_BORDER;
        if (colNumber === 1 || colNumber === 3 || colNumber === 4) {
          cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        } else if (colNumber === 15) {
          cell.alignment = { horizontal: 'right', vertical: 'middle' };
          if (typeof cell.value === 'number') cell.numFmt = '0.00%';
        } else if (colNumber >= 6) {
          cell.alignment = { horizontal: 'right', vertical: 'middle' };
          if (typeof cell.value === 'number') cell.numFmt = '#,##0';
        } else {
          cell.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
        }
      });

      grp.kegiatanRows.forEach((kr, idx) => {
        const kRow = ws9.addRow([
          '',
          '',
          '',
          idx + 1,
          `${kr.kegiatan} (${kr.count} brs)`,
          kr.dukman,
          kr.bpptnbh,
          kr.pln,
          kr.diktiLain,
          kr.eselonLain,
          kr.klLain,
          kr.selainApbn,
          kr.totalKegiatan,
          '',
          '',
        ]);
        kRow.height = Math.max(20, computeAutoRowHeight(kRow, w9, 20, 14));
        kRow.outlineLevel = 1;
        kRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
          if (idx % 2 === 1) {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'F8FAFC' } };
          }
          cell.font = {
            name: 'Calibri',
            size: 9.5,
            bold: colNumber === 12 || colNumber === 13,
            color: { argb: colNumber === 12 ? '047857' : '1E293B' },
          };
          cell.border = THIN_BORDER;
          if (colNumber === 1 || colNumber === 3 || colNumber === 4) {
            cell.alignment = { horizontal: 'center', vertical: 'middle' };
          } else if (colNumber >= 6) {
            cell.alignment = { horizontal: 'right', vertical: 'middle' };
            if (typeof cell.value === 'number') cell.numFmt = '#,##0';
          } else {
            cell.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
          }
        });
      });
    });

    // Baris TOTAL
    const tot9 = ws9.addRow([
      'TOTAL', '', '', '',
      `Total Terpetakan: ${rktSummary.totalMatchedRows.toLocaleString('id-ID')} baris` +
      (rktSummary.totalUnmappedRows > 0 ? ` (${rktSummary.totalUnmappedRows.toLocaleString('id-ID')} baris belum terpetakan)` : ''),
      0, 0, 0, 0, 0, 0,
      rktSummary.grandTotalSelainApbn,
      rktSummary.grandTotal,
      rktSummary.grandTotal,
      rktSummary.grandTotal > 0 ? 1 : 0,
    ]);
    ws9.mergeCells(tot9.number, 1, tot9.number, 4);
    tot9.height = 26;
    tot9.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'E2E8F0' } };
      cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: '0F172A' } };
      cell.border = {
        top: { style: 'medium', color: { argb: '64748B' } },
        bottom: { style: 'double', color: { argb: '0F172A' } },
        left: { style: 'thin', color: { argb: 'CBD5E1' } },
        right: { style: 'thin', color: { argb: 'CBD5E1' } },
      };
      if (colNumber === 15) {
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
        if (typeof cell.value === 'number') cell.numFmt = '0.00%';
      } else if (colNumber >= 6) {
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
        if (typeof cell.value === 'number') cell.numFmt = '#,##0';
      } else {
        cell.alignment = { horizontal: colNumber <= 4 ? 'center' : 'left', vertical: 'middle', wrapText: true };
      }
    });

    // Catatan kaki referensi /iku
    ws9.addRow([]);
    const note9 = ws9.addRow([
      'Catatan: Pemetaan kegiatan ke IKU 1–13 mengikuti referensi pemetaan IKU (https://portalkeu.vercel.app/iku). Penjumlahan anggaran kegiatan ditempatkan pada kolom Selain APBN (L).'
    ]);
    ws9.mergeCells(note9.number, 1, note9.number, 15);
    note9.font = { name: 'Calibri', size: 9, italic: true, color: { argb: '475569' } };

    ws9.columns = w9.map((width) => ({ width }));
  }

  // 9. Sheet: 10. Lampiran RKA (100% sama dengan web + warna beda per blok + default collapse detail SELAIN APBN)
  if (includeSheet('10. Lampiran RKA')) {
  const w10 = [10, 58, 12, 14, 20, 22];
  const ws10 = wb.addWorksheet('10. Lampiran RKA', {
    views: [{ state: 'frozen', ySplit: 4 }],
    properties: { outlineLevelRow: 1, outlineProperties: { summaryBelow: false, summaryRight: false } },
  });
  addTitleBlock(
    ws10,
    `Lampiran Rencana Kerja dan Anggaran Tahun ${tahunN}`,
    'Universitas Gadjah Mada',
    6
  );
  const h10 = ws10.addRow([
    'No.',
    'Kegiatan / Sub Kegiatan / Belanja / Detil Belanja',
    'Volume',
    'Satuan',
    'Harga Satuan',
    'Jumlah Biaya',
  ]);
  styleHeaderRow(h10, w10);

  const getBlockPalette = (uraianOrBlock: string) => {
    const s = (uraianOrBlock || '').toUpperCase();
    if (s.includes('RUPIAH MURNI')) return { fill: 'DBEAFE', font: '1E3A8A' };
    if (s.includes('BPPTNBH')) return { fill: 'EDE9FE', font: '4C1D95' };
    if (s.includes('K/L LAIN')) return { fill: 'FEF3C7', font: '92400E' };
    if (s.includes('PLN') || s.includes('HLN') || s.includes('SBSN') || s.includes('KPBU'))
      return { fill: 'CCFBF1', font: '115E59' };
    if (s.includes('SELAIN APBN')) return { fill: 'D1FAE5', font: '065F46' };
    return { fill: 'E2E8F0', font: '0F172A' };
  };

  const lampiranItems = lampiranRkaData?.items || [];
  let rowCounter10 = 0;
  lampiranItems.forEach((it: any) => {
    const hasCount = (Number(it.totalCount) || 0) > 0;
    const jumlah = Number(it.totalPagu) || 0;
    const volNum =
      hasCount && it.volume !== null && it.volume !== undefined && it.volume !== ''
        ? Number(it.volume) || 0
        : 0;
    const hargaSatuan =
      hasCount && jumlah > 0 && volNum > 0
        ? Math.round(jumlah / volNum)
        : '';
    const row = ws10.addRow([
      it.no || '',
      it.uraian || '',
      volNum > 0 ? volNum : '',
      hasCount ? it.satuan || '' : '',
      hargaSatuan,
      jumlah,
    ]);
    styleDataRow(row, rowCounter10++, [3, 5, 6], [], it.uraian, it.no, w10);

    // Warnai berbeda untuk tiap group besar (level 0)
    if (it.level === 0) {
      const palette = getBlockPalette(it.uraian || it.block || '');
      row.eachCell({ includeEmpty: true }, (cell) => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: palette.fill } };
        cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: palette.font } };
      });
      row.height = Math.max(24, computeAutoRowHeight(row, w10, 24, 15));
    }

    // Khusus group SELAIN APBN: tampilkan detail per Nama Kegiatan dengan default COLLAPSE (terlipat) di Excel
    if (
      String(it.block || '').toUpperCase() === 'SELAIN APBN' &&
      Array.isArray(it.directRows) &&
      it.directRows.length > 0
    ) {
      const groupedKegiatan = groupDirectRowsByKegiatan(it.directRows);
      groupedKegiatan.forEach((kg) => {
        const subRow = ws10.addRow([
          '',
          `   • ${kg.kegiatan}`,
          kg.count,
          'Item',
          '',
          kg.total,
        ]);
        styleDataRow(subRow, rowCounter10++, [3, 5, 6], [], kg.kegiatan, '', w10, true);
        subRow.outlineLevel = 1;
        subRow.hidden = true;
      });
    }
  });
  ws10.columns = w10.map((width) => ({ width }));
  }

  if (appendExtraSheets) {
    await appendExtraSheets(wb, template2Data);
  }

  const sheetCount = wb.worksheets.length;
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `RKA_Kementerian_Lengkap_${sheetCount}_Sheet_TA${tahunFilter}_${(versiFilter || 'AWAL').toUpperCase()}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
