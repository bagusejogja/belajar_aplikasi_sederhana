import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table as DocxTable,
  TableRow as DocxTableRow,
  TableCell as DocxTableCell,
  WidthType,
  AlignmentType,
  BorderStyle,
  ShadingType,
  PageOrientation,
  VerticalAlign,
  HeightRule,
} from 'docx';
import { buildTujuanSasaranProgramWordSection } from './tujuanSasaranProgram';

export type RekapWordSectionKey =
  | 'fakultas'
  | 'fakultas_alokasi'
  | 'pusdi'
  | 'upu'
  | 'kptu'
  | 'tujuan_sasaran_program';

export const REKAP_WORD_SECTION_OPTIONS: { key: RekapWordSectionKey; label: string }[] = [
  { key: 'fakultas', label: 'Khusus Fakultas' },
  { key: 'fakultas_alokasi', label: 'Khusus Fakultas (Alokasi)' },
  { key: 'pusdi', label: 'Khusus PUSDI' },
  { key: 'upu', label: 'Khusus UPU' },
  { key: 'kptu', label: 'Khusus KPTU' },
  { key: 'tujuan_sasaran_program', label: 'Tujuan, Sasaran dan Program' },
];

function buildUnitRekapWordSection(params: {
  fmt: Exclude<RekapWordSectionKey, 'tujuan_sasaran_program'>;
  groups: any[];
  tahunFilter: string;
  formatRp: (val: number) => string;
}) {
  const { fmt, groups, tahunFilter, formatRp } = params;
  const isKptu = fmt === 'kptu';
  const isUpu = fmt === 'upu';
  const isPusdi = fmt === 'pusdi';
  const isFakultasAlokasi = fmt === 'fakultas_alokasi';

  const formatSubtitle = isKptu
    ? `REKAPITULASI USULAN PROPOSAL RKAT - FORMAT KANTOR PUSAT / KPTU (9 KOLOM) TA ${tahunFilter}`
    : isUpu
      ? `REKAPITULASI USULAN PROPOSAL RKAT - FORMAT UNIT PENUNJANG UNIVERSITAS (UPU) (10 KOLOM) TA ${tahunFilter}`
      : isPusdi
        ? `REKAPITULASI USULAN PROPOSAL RKAT - FORMAT PUSAT STUDI / PUSDI (9 KOLOM) TA ${tahunFilter}`
        : isFakultasAlokasi
          ? `REKAPITULASI USULAN PROPOSAL RKAT - FORMAT FAKULTAS (ALOKASI) (11 KOLOM) TA ${tahunFilter}`
          : `REKAPITULASI USULAN PROPOSAL RKAT - FORMAT FAKULTAS (11 KOLOM) TA ${tahunFilter}`;

  const headers = isKptu
    ? [
        'NO', '0. UNIT KERJA', '1. PAGU', '2. KERJASAMA', '3. JUMLAH (1+2)',
        '4. PENGELUARAN OPS', '5. INVESTASI (MODAL)', '6. TOTAL PENGELUARAN (4+5)',
        '7. SURPLUS/(DEFISIT) OPS (3-4)', '8. S/D ANGGARAN (3-6)',
      ]
    : isUpu
      ? [
          'NO', '0. UNIT KERJA', '1. SUBSIDI', '2. PENERIMAAN', '3. LUNCURAN',
          '4. JML PEMBIAYAAN (1+2+3)', '5. PENGELUARAN OPS', '6. INVESTASI (MODAL)',
          '7. TOTAL PENGELUARAN (5+6)', '8. SURPLUS/(DEFISIT) OPS (1+2-5)', '9. S/D ANGGARAN',
        ]
      : isPusdi
        ? [
            'NO', '0. UNIT KERJA', '1. PENERIMAAN', '2. LUNCURAN', '3. JML PEMBIAYAAN (1+2)',
            '4. PENGELUARAN OPS', '5. INVESTASI (MODAL)', '6. TOTAL PENGELUARAN (4+5)',
            '7. SURPLUS/(DEFISIT) OPS (1-4)', '8. S/D ANGGARAN (3-6)',
          ]
        : isFakultasAlokasi
          ? [
              'NO', '0. UNIT KERJA', '1. PEN. PENDIDIKAN (ALOKASI)', '2. PEN. NON PENDIDIKAN (ALOKASI)',
              '3. JML PENERIMAAN (1+2)', '4. LUNCURAN', '5. JML PEMBIAYAAN (3+4)',
              '6. PENGELUARAN OPS', '7. INVESTASI (MODAL)', '8. TOTAL PENGELUARAN (6+7)',
              '9. SURPLUS/(DEFISIT) OPS (3-6)', '10. S/D ANGGARAN',
            ]
          : [
              'NO', '0. UNIT KERJA', '1. PEN. PENDIDIKAN', '2. PEN. NON PENDIDIKAN',
              '3. JML PENERIMAAN (1+2)', '4. LUNCURAN', '5. JML PEMBIAYAAN (3+4)',
              '6. PENGELUARAN OPS', '7. INVESTASI (MODAL)', '8. TOTAL PENGELUARAN (6+7)',
              '9. SURPLUS/(DEFISIT) OPS (3-6)', '10. S/D ANGGARAN',
            ];

  const colWidths: number[] = isKptu
    ? [500, 3200, 1300, 1300, 1400, 1400, 1400, 1400, 1700, 1798]
    : isUpu
      ? [500, 3200, 1150, 1200, 1150, 1400, 1300, 1350, 1350, 1350, 1448]
      : isPusdi
        ? [500, 3200, 1300, 1200, 1400, 1400, 1400, 1400, 1750, 1848]
        : [450, 3050, 1080, 1400, 1080, 1050, 1200, 1200, 1250, 1150, 1250, 1268];

  const headerFill = '9DC3E6';
  const borderSingle = { style: BorderStyle.SINGLE, size: 4, color: '000000' };
  const cellBorders = { top: borderSingle, bottom: borderSingle, left: borderSingle, right: borderSingle };
  const headerCellMargins = { top: 40, bottom: 40, left: 30, right: 30 };
  const dataCellMargins = { top: 35, bottom: 35, left: 30, right: 30 };
  const headerSpacing = { before: 0, after: 0, line: 220 };
  const dataSpacing = { before: 0, after: 0, line: 210 };
  const tableHeaderFontSize = isKptu || isPusdi ? 15 : 14;
  const tableDataFontSize = isKptu || isPusdi ? 15 : 14;

  const tableRows: DocxTableRow[] = [];

  tableRows.push(
    new DocxTableRow({
      tableHeader: true,
      cantSplit: true,
      height: { value: 420, rule: HeightRule.ATLEAST },
      children: headers.map((h, idx) =>
        new DocxTableCell({
          width: { size: colWidths[idx], type: WidthType.DXA },
          margins: headerCellMargins,
          shading: { fill: headerFill, type: ShadingType.CLEAR },
          verticalAlign: VerticalAlign.CENTER,
          borders: cellBorders,
          children: [
            new Paragraph({
              children: [new TextRun({ text: h, bold: true, size: tableHeaderFontSize, font: 'Times New Roman' })],
              alignment: AlignmentType.CENTER,
              spacing: headerSpacing,
            }),
          ],
        })
      ),
    })
  );

  const totals = {
    totalUnits: 0,
    pagu: 0,
    subsidi: 0,
    kerjasama: 0,
    jumlahKptu: 0,
    pendidikan: 0,
    nonPendidikan: 0,
    jumlahPenerimaan: 0,
    pendidikanAlokasi: 0,
    nonPendidikanAlokasi: 0,
    jumlahPenerimaanAlokasi: 0,
    luncuran: 0,
    sumberPembiayaan: 0,
    sumberPembiayaanAlokasi: 0,
    sumberPembiayaanUpu: 0,
    operasional: 0,
    modal: 0,
    totalPengeluaran: 0,
    surplusDefisitOperasional: 0,
    surplusDefisitAnggaran: 0,
    surplusDefisitOperasionalAlokasi: 0,
    surplusDefisitAnggaranAlokasi: 0,
    surplusDefisitOperasionalUpu: 0,
    surplusDefisitAnggaranUpu: 0,
    surplusDefisitOperasionalKptu: 0,
    surplusDefisitAnggaranKptu: 0,
  };

  let rowNumber = 1;
  groups.forEach((group) => {
    (group.units || []).forEach((u: any) => {
      totals.totalUnits += 1;
      totals.pagu += Number(u.pagu) || 0;
      totals.subsidi += Number(u.subsidi ?? u.pagu) || 0;
      totals.kerjasama += Number(u.kerjasama) || 0;
      totals.jumlahKptu += Number(u.jumlahKptu) || 0;
      totals.pendidikan += Number(u.pendidikan) || 0;
      totals.nonPendidikan += Number(u.nonPendidikan) || 0;
      totals.jumlahPenerimaan += Number(u.jumlahPenerimaan) || 0;
      totals.pendidikanAlokasi += Number(u.pendidikanAlokasi) || 0;
      totals.nonPendidikanAlokasi += Number(u.nonPendidikanAlokasi) || 0;
      totals.jumlahPenerimaanAlokasi += Number(u.jumlahPenerimaanAlokasi) || 0;
      totals.luncuran += Number(u.luncuran) || 0;
      totals.sumberPembiayaan += Number(u.sumberPembiayaan) || 0;
      totals.sumberPembiayaanAlokasi += Number(u.sumberPembiayaanAlokasi) || 0;
      totals.sumberPembiayaanUpu += Number(u.sumberPembiayaanUpu) || 0;
      totals.operasional += Number(u.operasional) || 0;
      totals.modal += Number(u.modal) || 0;
      totals.totalPengeluaran += Number(u.totalPengeluaran) || 0;
      totals.surplusDefisitOperasional += Number(u.surplusDefisitOperasional) || 0;
      totals.surplusDefisitAnggaran += Number(u.surplusDefisitAnggaran) || 0;
      totals.surplusDefisitOperasionalAlokasi += Number(u.surplusDefisitOperasionalAlokasi) || 0;
      totals.surplusDefisitAnggaranAlokasi += Number(u.surplusDefisitAnggaranAlokasi) || 0;
      totals.surplusDefisitOperasionalUpu += Number(u.surplusDefisitOperasionalUpu) || 0;
      totals.surplusDefisitAnggaranUpu += Number(u.surplusDefisitAnggaranUpu) || 0;
      totals.surplusDefisitOperasionalKptu += Number(u.surplusDefisitOperasionalKptu) || 0;
      totals.surplusDefisitAnggaranKptu += Number(u.surplusDefisitAnggaranKptu) || 0;

      const signed = (v: number) => `${v < 0 ? '- ' : ''}${formatRp(Math.abs(v || 0))}`;
      const cellsData = isKptu
        ? [
            { text: String(rowNumber++), align: AlignmentType.CENTER, bold: false },
            { text: u.unitName || u.unit || '-', align: AlignmentType.LEFT, bold: false },
            { text: formatRp(u.pagu || 0), align: AlignmentType.RIGHT, bold: false },
            { text: formatRp(u.kerjasama || 0), align: AlignmentType.RIGHT, bold: false },
            { text: formatRp(u.jumlahKptu || 0), align: AlignmentType.RIGHT, bold: true },
            { text: formatRp(u.operasional || 0), align: AlignmentType.RIGHT, bold: false },
            { text: formatRp(u.modal || 0), align: AlignmentType.RIGHT, bold: false },
            { text: formatRp(u.totalPengeluaran || 0), align: AlignmentType.RIGHT, bold: true },
            { text: signed(u.surplusDefisitOperasionalKptu || 0), align: AlignmentType.RIGHT, bold: false },
            { text: signed(u.surplusDefisitAnggaranKptu || 0), align: AlignmentType.RIGHT, bold: true },
          ]
        : isUpu
          ? [
              { text: String(rowNumber++), align: AlignmentType.CENTER, bold: false },
              { text: u.unitName || u.unit || '-', align: AlignmentType.LEFT, bold: false },
              { text: formatRp(u.subsidi ?? u.pagu ?? 0), align: AlignmentType.RIGHT, bold: false },
              { text: formatRp(u.jumlahPenerimaan || 0), align: AlignmentType.RIGHT, bold: false },
              { text: formatRp(u.luncuran || 0), align: AlignmentType.RIGHT, bold: false },
              { text: formatRp(u.sumberPembiayaanUpu || 0), align: AlignmentType.RIGHT, bold: true },
              { text: formatRp(u.operasional || 0), align: AlignmentType.RIGHT, bold: false },
              { text: formatRp(u.modal || 0), align: AlignmentType.RIGHT, bold: false },
              { text: formatRp(u.totalPengeluaran || 0), align: AlignmentType.RIGHT, bold: true },
              { text: signed(u.surplusDefisitOperasionalUpu || 0), align: AlignmentType.RIGHT, bold: false },
              { text: signed(u.surplusDefisitAnggaranUpu || 0), align: AlignmentType.RIGHT, bold: true },
            ]
          : isPusdi
            ? [
                { text: String(rowNumber++), align: AlignmentType.CENTER, bold: false },
                { text: u.unitName || u.unit || '-', align: AlignmentType.LEFT, bold: false },
                { text: formatRp(u.jumlahPenerimaan || 0), align: AlignmentType.RIGHT, bold: false },
                { text: formatRp(u.luncuran || 0), align: AlignmentType.RIGHT, bold: false },
                { text: formatRp(u.sumberPembiayaan || 0), align: AlignmentType.RIGHT, bold: true },
                { text: formatRp(u.operasional || 0), align: AlignmentType.RIGHT, bold: false },
                { text: formatRp(u.modal || 0), align: AlignmentType.RIGHT, bold: false },
                { text: formatRp(u.totalPengeluaran || 0), align: AlignmentType.RIGHT, bold: true },
                { text: signed(u.surplusDefisitOperasional || 0), align: AlignmentType.RIGHT, bold: false },
                { text: signed(u.surplusDefisitAnggaran || 0), align: AlignmentType.RIGHT, bold: true },
              ]
            : isFakultasAlokasi
              ? [
                  { text: String(rowNumber++), align: AlignmentType.CENTER, bold: false },
                  { text: u.unitName || u.unit || '-', align: AlignmentType.LEFT, bold: false },
                  { text: formatRp(u.pendidikanAlokasi || 0), align: AlignmentType.RIGHT, bold: false },
                  { text: formatRp(u.nonPendidikanAlokasi || 0), align: AlignmentType.RIGHT, bold: false },
                  { text: formatRp(u.jumlahPenerimaanAlokasi || 0), align: AlignmentType.RIGHT, bold: true },
                  { text: formatRp(u.luncuran || 0), align: AlignmentType.RIGHT, bold: false },
                  { text: formatRp(u.sumberPembiayaanAlokasi || 0), align: AlignmentType.RIGHT, bold: true },
                  { text: formatRp(u.operasional || 0), align: AlignmentType.RIGHT, bold: false },
                  { text: formatRp(u.modal || 0), align: AlignmentType.RIGHT, bold: false },
                  { text: formatRp(u.totalPengeluaran || 0), align: AlignmentType.RIGHT, bold: true },
                  { text: signed(u.surplusDefisitOperasionalAlokasi || 0), align: AlignmentType.RIGHT, bold: false },
                  { text: signed(u.surplusDefisitAnggaranAlokasi || 0), align: AlignmentType.RIGHT, bold: true },
                ]
              : [
                  { text: String(rowNumber++), align: AlignmentType.CENTER, bold: false },
                  { text: u.unitName || u.unit || '-', align: AlignmentType.LEFT, bold: false },
                  { text: formatRp(u.pendidikan || 0), align: AlignmentType.RIGHT, bold: false },
                  { text: formatRp(u.nonPendidikan || 0), align: AlignmentType.RIGHT, bold: false },
                  { text: formatRp(u.jumlahPenerimaan || 0), align: AlignmentType.RIGHT, bold: true },
                  { text: formatRp(u.luncuran || 0), align: AlignmentType.RIGHT, bold: false },
                  { text: formatRp(u.sumberPembiayaan || 0), align: AlignmentType.RIGHT, bold: true },
                  { text: formatRp(u.operasional || 0), align: AlignmentType.RIGHT, bold: false },
                  { text: formatRp(u.modal || 0), align: AlignmentType.RIGHT, bold: false },
                  { text: formatRp(u.totalPengeluaran || 0), align: AlignmentType.RIGHT, bold: true },
                  { text: signed(u.surplusDefisitOperasional || 0), align: AlignmentType.RIGHT, bold: false },
                  { text: signed(u.surplusDefisitAnggaran || 0), align: AlignmentType.RIGHT, bold: true },
                ];

      tableRows.push(
        new DocxTableRow({
          cantSplit: true,
          height: { value: 310, rule: HeightRule.ATLEAST },
          children: cellsData.map((c, cIdx) =>
            new DocxTableCell({
              width: { size: colWidths[cIdx], type: WidthType.DXA },
              margins: dataCellMargins,
              verticalAlign: VerticalAlign.CENTER,
              borders: cellBorders,
              children: [
                new Paragraph({
                  children: [new TextRun({ text: c.text, bold: c.bold, size: tableDataFontSize, font: 'Times New Roman' })],
                  alignment: c.align,
                  spacing: dataSpacing,
                }),
              ],
            })
          ),
        })
      );
    });
  });

  const signed = (v: number) => `${v < 0 ? '- ' : ''}${formatRp(Math.abs(v || 0))}`;
  const grandTotalCells = isKptu
    ? [
        formatRp(totals.pagu),
        formatRp(totals.kerjasama),
        formatRp(totals.jumlahKptu),
        formatRp(totals.operasional),
        formatRp(totals.modal),
        formatRp(totals.totalPengeluaran),
        signed(totals.surplusDefisitOperasionalKptu),
        signed(totals.surplusDefisitAnggaranKptu),
      ]
    : isUpu
      ? [
          formatRp(totals.subsidi),
          formatRp(totals.jumlahPenerimaan),
          formatRp(totals.luncuran),
          formatRp(totals.sumberPembiayaanUpu),
          formatRp(totals.operasional),
          formatRp(totals.modal),
          formatRp(totals.totalPengeluaran),
          signed(totals.surplusDefisitOperasionalUpu),
          signed(totals.surplusDefisitAnggaranUpu),
        ]
      : isPusdi
        ? [
            formatRp(totals.jumlahPenerimaan),
            formatRp(totals.luncuran),
            formatRp(totals.sumberPembiayaan),
            formatRp(totals.operasional),
            formatRp(totals.modal),
            formatRp(totals.totalPengeluaran),
            signed(totals.surplusDefisitOperasional),
            signed(totals.surplusDefisitAnggaran),
          ]
        : isFakultasAlokasi
          ? [
              formatRp(totals.pendidikanAlokasi),
              formatRp(totals.nonPendidikanAlokasi),
              formatRp(totals.jumlahPenerimaanAlokasi),
              formatRp(totals.luncuran),
              formatRp(totals.sumberPembiayaanAlokasi),
              formatRp(totals.operasional),
              formatRp(totals.modal),
              formatRp(totals.totalPengeluaran),
              signed(totals.surplusDefisitOperasionalAlokasi),
              signed(totals.surplusDefisitAnggaranAlokasi),
            ]
          : [
              formatRp(totals.pendidikan),
              formatRp(totals.nonPendidikan),
              formatRp(totals.jumlahPenerimaan),
              formatRp(totals.luncuran),
              formatRp(totals.sumberPembiayaan),
              formatRp(totals.operasional),
              formatRp(totals.modal),
              formatRp(totals.totalPengeluaran),
              signed(totals.surplusDefisitOperasional),
              signed(totals.surplusDefisitAnggaran),
            ];

  tableRows.push(
    new DocxTableRow({
      cantSplit: true,
      height: { value: 330, rule: HeightRule.ATLEAST },
      children: [
        new DocxTableCell({
          columnSpan: 2,
          width: { size: colWidths[0] + colWidths[1], type: WidthType.DXA },
          margins: dataCellMargins,
          shading: { fill: 'BDD7EE', type: ShadingType.CLEAR },
          verticalAlign: VerticalAlign.CENTER,
          borders: cellBorders,
          children: [
            new Paragraph({
              children: [
                new TextRun({
                  text: `TOTAL KESELURUHAN (${totals.totalUnits} UNIT)`,
                  bold: true,
                  size: tableDataFontSize,
                  font: 'Times New Roman',
                }),
              ],
              alignment: AlignmentType.RIGHT,
              spacing: dataSpacing,
            }),
          ],
        }),
        ...grandTotalCells.map((val, gIdx) =>
          new DocxTableCell({
            width: { size: colWidths[gIdx + 2], type: WidthType.DXA },
            margins: dataCellMargins,
            shading: { fill: 'BDD7EE', type: ShadingType.CLEAR },
            verticalAlign: VerticalAlign.CENTER,
            borders: cellBorders,
            children: [
              new Paragraph({
                children: [new TextRun({ text: val, bold: true, size: tableDataFontSize, font: 'Times New Roman' })],
                alignment: AlignmentType.RIGHT,
                spacing: dataSpacing,
              }),
            ],
          })
        ),
      ],
    })
  );

  const docTable = new DocxTable({
    width: { size: 100, type: WidthType.PERCENTAGE },
    columnWidths: colWidths,
    rows: tableRows,
    borders: {
      top: borderSingle,
      bottom: borderSingle,
      left: borderSingle,
      right: borderSingle,
      insideHorizontal: borderSingle,
      insideVertical: borderSingle,
    },
  });

  return {
    properties: {
      page: {
        size: { orientation: PageOrientation.LANDSCAPE },
        margin: { top: 720, bottom: 720, left: 720, right: 720 },
      },
    },
    children: [
      new Paragraph({
        children: [new TextRun({ text: 'UNIVERSITAS GADJAH MADA', bold: true, size: 26, color: '0F172A', font: 'Times New Roman' })],
        alignment: AlignmentType.CENTER,
        spacing: { after: 80 },
      }),
      new Paragraph({
        children: [new TextRun({ text: formatSubtitle, bold: true, size: 20, color: '334155', font: 'Times New Roman' })],
        alignment: AlignmentType.CENTER,
        spacing: { after: 80 },
      }),
      new Paragraph({
        children: [
          new TextRun({
            text: `Tanggal Unduh: ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}  |  Jumlah Unit: ${totals.totalUnits} Unit`,
            italics: true,
            size: 16,
            color: '64748B',
            font: 'Times New Roman',
          }),
        ],
        alignment: AlignmentType.CENTER,
        spacing: { after: 200 },
      }),
      docTable,
    ],
  };
}

export async function exportRekapGroupWordMultiSection(params: {
  selectedSections: RekapWordSectionKey[];
  groupedByOrg: any[];
  dataList: any[];
  tahunFilter: string;
  versiFilter: string;
  unitFilter?: string;
  formatRp: (val: number) => string;
}) {
  const { selectedSections, groupedByOrg, dataList, tahunFilter, versiFilter, unitFilter, formatRp } = params;

  const fakultasGroups = groupedByOrg.filter(
    (g) =>
      g.groupOrg.toLowerCase() === 'fakultas' ||
      g.groupOrg.toLowerCase() === 'sekolah' ||
      g.groupOrg.toLowerCase().includes('fakultas')
  );
  const pusdiGroups = groupedByOrg.filter(
    (g) => g.groupOrg.toLowerCase().includes('pusat studi') || g.groupOrg.toLowerCase().includes('pusdi')
  );
  const upuGroups = groupedByOrg.filter(
    (g) => g.groupOrg.toLowerCase().includes('penunjang') || g.groupOrg.toLowerCase().includes('upu')
  );
  const kptuGroups = groupedByOrg.filter(
    (g) => g.groupOrg.toLowerCase() === 'kptu' || g.groupOrg.toLowerCase().includes('kantor pusat')
  );

  const sections: any[] = [];
  for (const key of selectedSections) {
    if (key === 'fakultas') {
      sections.push(buildUnitRekapWordSection({ fmt: 'fakultas', groups: fakultasGroups, tahunFilter, formatRp }));
    } else if (key === 'fakultas_alokasi') {
      sections.push(buildUnitRekapWordSection({ fmt: 'fakultas_alokasi', groups: fakultasGroups, tahunFilter, formatRp }));
    } else if (key === 'pusdi') {
      sections.push(buildUnitRekapWordSection({ fmt: 'pusdi', groups: pusdiGroups, tahunFilter, formatRp }));
    } else if (key === 'upu') {
      sections.push(buildUnitRekapWordSection({ fmt: 'upu', groups: upuGroups, tahunFilter, formatRp }));
    } else if (key === 'kptu') {
      sections.push(buildUnitRekapWordSection({ fmt: 'kptu', groups: kptuGroups, tahunFilter, formatRp }));
    } else if (key === 'tujuan_sasaran_program') {
      sections.push(
        buildTujuanSasaranProgramWordSection({
          dataList,
          tahunFilter,
          versiFilter,
          unitFilter,
          formatRp,
        })
      );
    }
  }

  if (sections.length === 0) return;

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: { font: 'Times New Roman' },
        },
      },
    },
    sections,
  });

  const blob = await Packer.toBlob(doc);
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const tag =
    selectedSections.length === 1
      ? selectedSections[0].toUpperCase()
      : `${selectedSections.length}_Bagian`;
  a.download = `Rekap_Proposal_RKAT_${tag}_TA${tahunFilter}_${(versiFilter || 'v1').toUpperCase()}.docx`;
  a.click();
  window.URL.revokeObjectURL(url);
}
