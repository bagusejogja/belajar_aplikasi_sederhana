import {
  Document,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  WidthType,
  BorderStyle,
  TextRun,
  AlignmentType,
  PageOrientation,
  ShadingType,
  VerticalAlign,
} from 'docx';
import { computeSarprasRows, groupDirectRowsByKegiatan, ExportTemplate2Params } from './exportTemplate2Excel';
import { loadKajianRisikoRows } from './kajianRisikoData';
import { loadKinerjaRows } from './kinerjaData';

const fmt = (val: any) => {
  const n = Number(val) || 0;
  return Math.round(n).toLocaleString('id-ID');
};

const CELL_BORDERS = {
  top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
  left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
  right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
};

function makeCell(
  text: string,
  options: {
    bold?: boolean;
    color?: string;
    fill?: string;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    fontSize?: number;
  } = {}
) {
  return new TableCell({
    verticalAlign: VerticalAlign.CENTER,
    borders: CELL_BORDERS,
    shading: options.fill
      ? { type: ShadingType.SOLID, color: options.fill, fill: options.fill }
      : undefined,
    margins: { top: 60, bottom: 60, left: 90, right: 90 },
    children: [
      new Paragraph({
        alignment: options.align || AlignmentType.LEFT,
        spacing: { before: 0, after: 0 },
        children: [
          new TextRun({
            text: text ?? '',
            bold: !!options.bold,
            color: options.color || '0F172A',
            size: options.fontSize || 16,
            font: 'Calibri',
          }),
        ],
      }),
    ],
  });
}

function buildStyledTable(
  headers: string[],
  rows: { cells: string[]; isTotal?: boolean; isGroup?: boolean }[],
  rightAlignCols: number[],
  centerAlignCols: number[] = [0],
  fontSize = 16
) {
  const headerRow = new TableRow({
    tableHeader: true,
    children: headers.map((h) =>
      makeCell(h, {
        bold: true,
        color: 'FFFFFF',
        fill: '1E3A8A',
        align: AlignmentType.CENTER,
        fontSize,
      })
    ),
  });

  const bodyRows = rows.map((r, idx) => {
    const fill = r.isTotal
      ? 'E0E7FF'
      : r.isGroup
      ? 'EFF6FF'
      : idx % 2 === 1
      ? 'F8FAFC'
      : undefined;

    return new TableRow({
      children: r.cells.map((val, cIdx) => {
        const align = centerAlignCols.includes(cIdx)
          ? AlignmentType.CENTER
          : rightAlignCols.includes(cIdx)
          ? AlignmentType.RIGHT
          : AlignmentType.LEFT;
        return makeCell(val, {
          bold: !!(r.isTotal || r.isGroup),
          color: r.isTotal ? '1E3A8A' : '0F172A',
          fill,
          align,
          fontSize,
        });
      }),
    });
  });

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [headerRow, ...bodyRows],
  });
}

function sectionTitle(text: string, pageBreakBefore = false) {
  return new Paragraph({
    pageBreakBefore,
    spacing: { before: pageBreakBefore ? 0 : 240, after: 100 },
    children: [
      new TextRun({
        text,
        bold: true,
        size: 22,
        color: '1E3A8A',
        font: 'Calibri',
      }),
    ],
  });
}

function subHeading(text: string) {
  return new Paragraph({
    spacing: { before: 160, after: 80 },
    children: [
      new TextRun({
        text,
        bold: true,
        size: 18,
        color: '334155',
        font: 'Calibri',
      }),
    ],
  });
}

function isTotalLabel(label: any, no?: any) {
  const s = String(label || '').toLowerCase();
  const n = String(no || '').toLowerCase();
  return s.includes('total') || s.includes('jumlah') || n === 'total' || n === 'jumlah';
}

export async function exportTemplate2Word({
  template2Data,
  tahunFilter,
  versiFilter,
  dataList = [],
  lampiranRkaData,
}: ExportTemplate2Params) {
  const tahunN = Number(tahunFilter) || 2026;
  const tahunN1 = tahunN - 1;
  const tahunN2 = tahunN - 2;
  const versiLabel = (versiFilter || 'AWAL').toUpperCase();

  const sarprasRows = computeSarprasRows(dataList);
  const totalSarprasCount = sarprasRows.reduce((s, r) => s + r.count, 0);
  const totalSarprasNominal = sarprasRows.reduce((s, r) => s + r.totalAnggaran, 0);

  const mapSheet6Rows = (list: any[]) =>
    (list || []).map((r: any) => ({
      cells: [
        String(r.no ?? ''),
        String(r.komponen ?? ''),
        fmt(r.dukManajemen),
        fmt(r.bpptnbh),
        fmt(r.puapt),
        fmt(r.plnHln),
        fmt(r.diktiLain),
        fmt(r.eselonLain),
        fmt(r.klLain),
        fmt(r.selainApbn),
        fmt(r.total),
        `${(Number(r.proporsi) || 0).toFixed(2)}%`,
      ],
      isTotal: isTotalLabel(r.komponen, r.no),
    }));

  const s6Headers = [
    'No',
    'Komponen Biaya',
    'Dukman (7734)',
    'BPPTNBH',
    'PUAPT',
    'PLN/SBSN',
    'Dikti Lain',
    'Eselon I Lain',
    'K/L Lain',
    'Selain APBN',
    'Total',
    '%',
  ];

  const lampiranItems = lampiranRkaData?.items || [];

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: { orientation: PageOrientation.LANDSCAPE },
            margin: { top: 720, bottom: 720, left: 720, right: 720 },
          },
        },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 60 },
            children: [
              new TextRun({
                text: `LAPORAN RKA KEMENTERIAN (PTN-BH) — TAHUN ANGGARAN ${tahunN}`,
                bold: true,
                size: 28,
                color: '0F172A',
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 200 },
            children: [
              new TextRun({
                text: `Universitas Gadjah Mada • Versi ${versiLabel} • Satuan: Rupiah`,
                italics: true,
                size: 18,
                color: '475569',
                font: 'Calibri',
              }),
            ],
          }),

          // Pengesahan
          sectionTitle('Tabel Pengesahan Evaluasi Anggaran PTN-BH', false),
          buildStyledTable(
            ['No', 'Sumber Pembiayaan', `Anggaran ${tahunN1}`, `Anggaran ${tahunN}`],
            (template2Data.sheet1 || []).map((r: any) => ({
              cells: [String(r.no ?? ''), String(r.sumber ?? ''), fmt(r.anggaranN1), fmt(r.anggaranN)],
              isTotal: isTotalLabel(r.sumber, r.no),
            })),
            [2, 3]
          ),

          // Kinerja
          sectionTitle('Kinerja', true),
          buildStyledTable(
            ['No', 'Sasaran', 'No IKU', 'Indikator Kinerja Utama', 'Satuan', 'Target 2026', 'Prognosis Realisasi s.d Desember 2026', 'Target 2027'],
            [
              { cells: ['(1)', '(2)', '(3)', '(4)', '(5)', '(6)', '(7)', '(8)'], isGroup: true },
              ...loadKinerjaRows(tahunFilter, versiFilter).map((r) => ({
                cells: [
                  r.no_sasaran,
                  r.sasaran,
                  r.no_iku,
                  r.iku,
                  r.satuan,
                  r.target_2026 || '',
                  r.prognosis_2026 || '',
                  r.target_2027 || '',
                ],
              })),
            ],
            [],
            [0, 2, 4, 5, 6, 7],
            13
          ),

          // Ringkasan Biaya
          sectionTitle('Ringkasan Biaya', true),
          buildStyledTable(
            ['No', 'Komponen Biaya', `Realisasi ${tahunN2}`, `Anggaran ${tahunN1}`, `Anggaran ${tahunN}`, `Proporsi ${tahunN} (%)`],
            (template2Data.sheet3 || []).map((r: any) => ({
              cells: [
                String(r.no ?? ''),
                String(r.komponen ?? ''),
                fmt(r.realisasiN2),
                fmt(r.anggaranN1),
                fmt(r.anggaranN),
                `${(Number(r.proporsiN) || 0).toFixed(2)}%`,
              ],
              isTotal: isTotalLabel(r.komponen, r.no),
            })),
            [2, 3, 4, 5]
          ),

          // Ringkasan Sumber Pembiayaan
          sectionTitle('Ringkasan Sumber Pembiayaan', true),
          buildStyledTable(
            ['No', 'Sumber Pembiayaan', `Realisasi ${tahunN2}`, `Anggaran ${tahunN1}`, `Anggaran ${tahunN}`, `Proporsi ${tahunN} (%)`],
            (template2Data.sheet4 || []).map((r: any) => ({
              cells: [
                String(r.no ?? ''),
                String(r.sumber ?? ''),
                fmt(r.realisasiN2),
                fmt(r.anggaranN1),
                fmt(r.anggaranN),
                r.proporsiN ? `${Number(r.proporsiN).toFixed(2)}%` : '',
              ],
              isTotal: isTotalLabel(r.sumber, r.no),
            })),
            [2, 3, 4, 5]
          ),

          // Rincian Biaya (3 Tabel)
          sectionTitle('Rincian Biaya', true),
          subHeading(`Tabel 1: Realisasi Tahun ${tahunN2}`),
          buildStyledTable(s6Headers, mapSheet6Rows(template2Data.sheet6_N2 || []), [2, 3, 4, 5, 6, 7, 8, 9, 10, 11], [0], 13),
          subHeading(`Tabel 2: Anggaran Tahun ${tahunN1}`),
          buildStyledTable(s6Headers, mapSheet6Rows(template2Data.sheet6_N1 || []), [2, 3, 4, 5, 6, 7, 8, 9, 10, 11], [0], 13),
          subHeading(`Tabel 3: Anggaran Tahun ${tahunN}`),
          buildStyledTable(s6Headers, mapSheet6Rows(template2Data.sheet6_N || template2Data.sheet6 || []), [2, 3, 4, 5, 6, 7, 8, 9, 10, 11], [0], 13),

          // Rincian Sumber Pembiayaan
          sectionTitle('Rincian Sumber Pembiayaan', true),
          buildStyledTable(
            ['No', 'Sumber Pembiayaan', `Realisasi ${tahunN2}`, `Anggaran ${tahunN1}`, `Anggaran ${tahunN}`, `Proporsi ${tahunN} (%)`],
            (template2Data.sheet7 || []).map((r: any) => ({
              cells: [
                String(r.no ?? ''),
                String(r.sumber ?? ''),
                fmt(r.realisasiN2),
                fmt(r.anggaranN1),
                fmt(r.anggaranN),
                r.proporsiN ? `${Number(r.proporsiN).toFixed(2)}%` : '',
              ],
              isTotal: isTotalLabel(r.sumber, r.no),
            })),
            [2, 3, 4, 5]
          ),

          // Sarana & Prasarana (Hanya 3 Kolom)
          sectionTitle('Rencana Pembangunan dan Pengadaan', true),
          subHeading('Universitas Gadjah Mada'),
          buildStyledTable(
            ['No', 'Uraian Sarana & Prasarana', 'Total Anggaran'],
            [
              ...sarprasRows.map((r, idx) => ({
                cells: [String(idx + 1), r.sarprasName, fmt(r.totalAnggaran)],
              })),
              {
                cells: ['', 'TOTAL', fmt(totalSarprasNominal)],
                isTotal: true,
              },
            ],
            [2],
            [0],
            16
          ),

          // Kajian Risiko
          sectionTitle('Kajian Risiko', true),
          subHeading(
            '(Mengacu Permendikbud Nomor 66 Tahun 2015 tentang Manajemen Risiko di Lingkungan Kementerian Pendidikan dan Kebudayaan)'
          ),
          buildStyledTable(
            [
              'No',
              'IKU (Rincian IKU menyesuaikan Perjanjian Kinerja antara Pimpinan PTN dan Dirjen Dikti)',
              'Uraian Risiko',
              'Level Risiko',
              'Rencana Penanganan Risiko',
            ],
            [
              { cells: ['(1)', '(2)', '(3)', '(4)', '(5)'], isGroup: true },
              ...loadKajianRisikoRows(tahunFilter, versiFilter).map((r) => ({
                cells: [
                  r.no,
                  r.iku,
                  r.uraian_risiko || '',
                  r.level_risiko || '(Rendah/ Sedang/ Tinggi)',
                  r.rencana_penanganan || '',
                ],
              })),
            ],
            [],
            [0, 3],
            14
          ),

          // Lampiran RKA (100% sama dengan tampilan web + detail SELAIN APBN per Nama Kegiatan)
          sectionTitle(`Lampiran Rencana Kerja dan Anggaran Tahun ${tahunN}`, true),
          subHeading('Universitas Gadjah Mada'),
          buildStyledTable(
            ['No.', 'Kegiatan / Sub Kegiatan / Belanja / Detil Belanja', 'Volume', 'Satuan', 'Harga Satuan', 'Jumlah Biaya'],
            lampiranItems.flatMap((it: any) => {
              const hasCount = (Number(it.totalCount) || 0) > 0;
              const jumlah = Number(it.totalPagu) || 0;
              const volNum =
                hasCount && it.volume !== null && it.volume !== undefined && it.volume !== ''
                  ? Number(it.volume) || 0
                  : 0;
              const hargaSatuan =
                hasCount && jumlah > 0 && volNum > 0 ? fmt(Math.round(jumlah / volNum)) : '';
              const mainRow = {
                cells: [
                  String(it.no || ''),
                  String(it.uraian || ''),
                  volNum > 0 ? String(volNum) : '',
                  hasCount ? String(it.satuan || '') : '',
                  hargaSatuan,
                  fmt(jumlah),
                ],
                isTotal: isTotalLabel(it.uraian, it.no),
              };
              if (
                String(it.block || '').toUpperCase() === 'SELAIN APBN' &&
                Array.isArray(it.directRows) &&
                it.directRows.length > 0
              ) {
                const subRows = groupDirectRowsByKegiatan(it.directRows).map((kg) => ({
                  cells: ['', `   • ${kg.kegiatan}`, String(kg.count), 'Item', '', fmt(kg.total)],
                  isTotal: false,
                }));
                return [mainRow, ...subRows];
              }
              return [mainRow];
            }),
            [2, 4, 5],
            [0, 3],
            14
          ),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `RKA_Kementerian_Lengkap_TA${tahunFilter}_${versiLabel}.docx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
