import ExcelJS from 'exceljs';
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  AlignmentType,
  BorderStyle,
  ShadingType,
  PageOrientation,
  VerticalAlign,
  TableLayoutType,
} from 'docx';

export interface TspProgramItem {
  program: string;
  totalAnggaran: number;
  rowCount: number;
}

export interface TspSasaranItem {
  sasaran: string;
  totalAnggaran: number;
  rowCount: number;
  programs: TspProgramItem[];
}

export interface TspTujuanItem {
  tujuan: string;
  totalAnggaran: number;
  rowCount: number;
  sasarans: TspSasaranItem[];
}

export interface TspSummary {
  tujuans: TspTujuanItem[];
  grandTotalAnggaran: number;
  totalRows: number;
  totalTujuan: number;
  totalSasaran: number;
  totalProgram: number;
}

const naturalSort = (a: string, b: string) => {
  const aEmpty = a.startsWith('(Tanpa ');
  const bEmpty = b.startsWith('(Tanpa ');
  if (aEmpty && !bEmpty) return 1;
  if (!aEmpty && bEmpty) return -1;
  return a.localeCompare(b, 'id', { numeric: true, sensitivity: 'base' });
};

export function computeTujuanSasaranProgram(dataList: any[] = []): TspSummary {
  const tujuanMap = new Map<
    string,
    {
      totalAnggaran: number;
      rowCount: number;
      sasaranMap: Map<
        string,
        {
          totalAnggaran: number;
          rowCount: number;
          programMap: Map<string, { totalAnggaran: number; rowCount: number }>;
        }
      >;
    }
  >();

  let grandTotalAnggaran = 0;
  let totalRows = 0;

  (dataList || []).forEach((row) => {
    const val = Number(row?.anggaran) || 0;
    const tujuan = String(row?.tujuan || '').trim() || '(Tanpa Tujuan)';
    const sasaran = String(row?.sasaran || '').trim() || '(Tanpa Sasaran)';
    const program = String(row?.program || '').trim() || '(Tanpa Program)';

    grandTotalAnggaran += val;
    totalRows += 1;

    let tNode = tujuanMap.get(tujuan);
    if (!tNode) {
      tNode = { totalAnggaran: 0, rowCount: 0, sasaranMap: new Map() };
      tujuanMap.set(tujuan, tNode);
    }
    tNode.totalAnggaran += val;
    tNode.rowCount += 1;

    let sNode = tNode.sasaranMap.get(sasaran);
    if (!sNode) {
      sNode = { totalAnggaran: 0, rowCount: 0, programMap: new Map() };
      tNode.sasaranMap.set(sasaran, sNode);
    }
    sNode.totalAnggaran += val;
    sNode.rowCount += 1;

    let pNode = sNode.programMap.get(program);
    if (!pNode) {
      pNode = { totalAnggaran: 0, rowCount: 0 };
      sNode.programMap.set(program, pNode);
    }
    pNode.totalAnggaran += val;
    pNode.rowCount += 1;
  });

  let totalSasaran = 0;
  let totalProgram = 0;

  const tujuans: TspTujuanItem[] = Array.from(tujuanMap.entries())
    .sort(([a], [b]) => naturalSort(a, b))
    .map(([tujuan, tNode]) => {
      const sasarans: TspSasaranItem[] = Array.from(tNode.sasaranMap.entries())
        .sort(([a], [b]) => naturalSort(a, b))
        .map(([sasaran, sNode]) => {
          const programs: TspProgramItem[] = Array.from(sNode.programMap.entries())
            .sort(([a], [b]) => naturalSort(a, b))
            .map(([program, pNode]) => ({
              program,
              totalAnggaran: pNode.totalAnggaran,
              rowCount: pNode.rowCount,
            }));
          totalProgram += programs.length;
          return {
            sasaran,
            totalAnggaran: sNode.totalAnggaran,
            rowCount: sNode.rowCount,
            programs,
          };
        });
      totalSasaran += sasarans.length;
      return {
        tujuan,
        totalAnggaran: tNode.totalAnggaran,
        rowCount: tNode.rowCount,
        sasarans,
      };
    });

  return {
    tujuans,
    grandTotalAnggaran,
    totalRows,
    totalTujuan: tujuans.length,
    totalSasaran,
    totalProgram,
  };
}

export function appendTujuanSasaranProgramWorksheet(
  wb: ExcelJS.Workbook,
  params: {
    dataList: any[];
    tahunFilter: string;
    versiFilter: string;
    unitFilter?: string;
  }
) {
  const { dataList, tahunFilter, versiFilter, unitFilter } = params;
  const summary = computeTujuanSasaranProgram(dataList);

  const ws = wb.addWorksheet('Tujuan, Sasaran dan Program', {
    views: [{ showGridLines: true }],
    properties: { outlineLevelRow: 2, outlineProperties: { summaryBelow: false, summaryRight: false } },
  });

  const titleRow = ws.addRow(['UNIVERSITAS GADJAH MADA']);
  titleRow.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FF0F172A' } };

  const subRow = ws.addRow([`REKAPITULASI USULAN PROPOSAL RKAT — TUJUAN, SASARAN, DAN PROGRAM TA ${tahunFilter}`]);
  subRow.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF1E3A8A' } };

  const unitLabel = unitFilter && unitFilter !== 'ALL' ? `Unit: ${unitFilter}` : 'Semua Unit Kerja';
  const infoRow = ws.addRow([
    `Versi: ${(versiFilter || 'v1').toUpperCase()}  |  ${unitLabel}  |  ${summary.totalTujuan} Tujuan • ${summary.totalSasaran} Sasaran • ${summary.totalProgram} Program • ${summary.totalRows.toLocaleString('id-ID')} Baris`,
  ]);
  infoRow.font = { name: 'Calibri', size: 9, italic: true, color: { argb: 'FF64748B' } };

  ws.addRow([]);

  const headerRow = ws.addRow([
    'NO',
    'LEVEL',
    'TUJUAN / SASARAN / PROGRAM',
    'JML BARIS',
    'JUMLAH ANGGARAN (RP)',
    'PROPORSI (%)',
  ]);
  headerRow.height = 26;
  headerRow.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FF94A3B8' } },
      left: { style: 'thin', color: { argb: 'FF94A3B8' } },
      bottom: { style: 'thin', color: { argb: 'FF94A3B8' } },
      right: { style: 'thin', color: { argb: 'FF94A3B8' } },
    };
  });

  const thinBorder = {
    top: { style: 'thin' as const, color: { argb: 'FFCBD5E1' } },
    left: { style: 'thin' as const, color: { argb: 'FFCBD5E1' } },
    bottom: { style: 'thin' as const, color: { argb: 'FFCBD5E1' } },
    right: { style: 'thin' as const, color: { argb: 'FFCBD5E1' } },
  };
  const pctNum = (val: number) => (summary.grandTotalAnggaran > 0 ? val / summary.grandTotalAnggaran : 0);

  summary.tujuans.forEach((t, tIdx) => {
    const tRow = ws.addRow([
      `${tIdx + 1}`,
      'TUJUAN',
      t.tujuan,
      t.rowCount,
      t.totalAnggaran,
      pctNum(t.totalAnggaran),
    ]);
    tRow.height = 22;
    tRow.eachCell((cell, col) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDBEAFE' } };
      cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF1E3A8A' } };
      cell.border = thinBorder;
      if (col === 1 || col === 2 || col === 4) {
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
        if (col === 4) cell.numFmt = '#,##0';
      } else if (col === 5) {
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
        cell.numFmt = '#,##0';
      } else if (col === 6) {
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
        cell.numFmt = '0.00%';
      } else {
        cell.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
      }
    });

    t.sasarans.forEach((s, sIdx) => {
      const sRow = ws.addRow([
        `${tIdx + 1}.${sIdx + 1}`,
        'Sasaran',
        `   ${s.sasaran}`,
        s.rowCount,
        s.totalAnggaran,
        pctNum(s.totalAnggaran),
      ]);
      sRow.height = 20;
      sRow.outlineLevel = 1;
      sRow.eachCell((cell, col) => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
        cell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FF1E293B' } };
        cell.border = thinBorder;
        if (col === 1 || col === 2 || col === 4) {
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
          if (col === 4) cell.numFmt = '#,##0';
        } else if (col === 5) {
          cell.alignment = { horizontal: 'right', vertical: 'middle' };
          cell.numFmt = '#,##0';
        } else if (col === 6) {
          cell.alignment = { horizontal: 'right', vertical: 'middle' };
          cell.numFmt = '0.00%';
        } else {
          cell.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
        }
      });

      s.programs.forEach((p, pIdx) => {
        const pRow = ws.addRow([
          `${tIdx + 1}.${sIdx + 1}.${pIdx + 1}`,
          'Program',
          `      ${p.program}`,
          p.rowCount,
          p.totalAnggaran,
          pctNum(p.totalAnggaran),
        ]);
        pRow.height = 19;
        pRow.outlineLevel = 2;
        pRow.eachCell((cell, col) => {
          cell.font = { name: 'Calibri', size: 9.5, color: { argb: 'FF334155' } };
          cell.border = thinBorder;
          if (col === 1 || col === 2 || col === 4) {
            cell.alignment = { horizontal: 'center', vertical: 'middle' };
            if (col === 4) cell.numFmt = '#,##0';
          } else if (col === 5) {
            cell.alignment = { horizontal: 'right', vertical: 'middle' };
            cell.numFmt = '#,##0';
          } else if (col === 6) {
            cell.alignment = { horizontal: 'right', vertical: 'middle' };
            cell.numFmt = '0.00%';
          } else {
            cell.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
          }
        });
      });
    });
  });

  const totRow = ws.addRow([
    '',
    'TOTAL',
    'TOTAL KESELURUHAN ANGGARAN',
    summary.totalRows,
    summary.grandTotalAnggaran,
    1,
  ]);
  totRow.height = 25;
  totRow.eachCell((cell, col) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFBFDBFE' } };
    cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FF0F172A' } };
    cell.border = {
      top: { style: 'medium', color: { argb: 'FF1E3A8A' } },
      bottom: { style: 'double', color: { argb: 'FF0F172A' } },
      left: { style: 'thin', color: { argb: 'FF93C5FD' } },
      right: { style: 'thin', color: { argb: 'FF93C5FD' } },
    };
    if (col === 1 || col === 2 || col === 4) {
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      if (col === 4) cell.numFmt = '#,##0';
    } else if (col === 5) {
      cell.alignment = { horizontal: 'right', vertical: 'middle' };
      cell.numFmt = '#,##0';
    } else if (col === 6) {
      cell.alignment = { horizontal: 'right', vertical: 'middle' };
      cell.numFmt = '0.00%';
    } else {
      cell.alignment = { horizontal: 'left', vertical: 'middle' };
    }
  });

  ws.autoFilter = {
    from: { row: headerRow.number, column: 1 },
    to: { row: headerRow.number, column: 6 },
  };
  ws.views = [{ showGridLines: true, state: 'frozen', ySplit: headerRow.number }];
  ws.columns = [
    { width: 12 },
    { width: 12 },
    { width: 72 },
    { width: 14 },
    { width: 24 },
    { width: 14 },
  ];
}

export function buildTujuanSasaranProgramWordSection(params: {
  dataList: any[];
  tahunFilter: string;
  versiFilter: string;
  unitFilter?: string;
  formatRp: (val: number) => string;
}) {
  const { dataList, tahunFilter, versiFilter, unitFilter, formatRp } = params;
  const summary = computeTujuanSasaranProgram(dataList);

  const borderSingle = { style: BorderStyle.SINGLE, size: 4, color: '334155' };
  const cellBorders = {
    top: borderSingle,
    bottom: borderSingle,
    left: borderSingle,
    right: borderSingle,
  };
  const cellMargins = { top: 60, bottom: 60, left: 90, right: 90 };

  // Lebar kolom A4 Landscape (total 15398 dxa)
  const colWidths = [900, 9698, 1200, 2400, 1200];

  const makeCell = (
    text: string,
    width: number,
    opts?: {
      bold?: boolean;
      italic?: boolean;
      size?: number;
      color?: string;
      fill?: string;
      align?: (typeof AlignmentType)[keyof typeof AlignmentType];
      indentLeft?: number;
    }
  ) =>
    new TableCell({
      width: { size: width, type: WidthType.DXA },
      borders: cellBorders,
      margins: cellMargins,
      verticalAlign: VerticalAlign.CENTER,
      shading: opts?.fill ? { type: ShadingType.CLEAR, color: 'auto', fill: opts.fill } : undefined,
      children: [
        new Paragraph({
          alignment: opts?.align ?? AlignmentType.LEFT,
          indent: opts?.indentLeft ? { left: opts.indentLeft } : undefined,
          spacing: { before: 0, after: 0, line: 230 },
          children: [
            new TextRun({
              text,
              font: 'Calibri',
              size: opts?.size ?? 19,
              bold: opts?.bold ?? false,
              italics: opts?.italic ?? false,
              color: opts?.color ?? '0F172A',
            }),
          ],
        }),
      ],
    });

  const rows: TableRow[] = [];

  rows.push(
    new TableRow({
      tableHeader: true,
      children: [
        makeCell('NO', colWidths[0], { bold: true, fill: '1E3A8A', color: 'FFFFFF', align: AlignmentType.CENTER }),
        makeCell('TUJUAN / SASARAN / PROGRAM', colWidths[1], { bold: true, fill: '1E3A8A', color: 'FFFFFF', align: AlignmentType.LEFT }),
        makeCell('JML BARIS', colWidths[2], { bold: true, fill: '1E3A8A', color: 'FFFFFF', align: AlignmentType.CENTER }),
        makeCell('JUMLAH ANGGARAN (RP)', colWidths[3], { bold: true, fill: '1E3A8A', color: 'FFFFFF', align: AlignmentType.RIGHT }),
        makeCell('PROPORSI', colWidths[4], { bold: true, fill: '1E3A8A', color: 'FFFFFF', align: AlignmentType.RIGHT }),
      ],
    })
  );

  const pct = (v: number) =>
    summary.grandTotalAnggaran > 0 ? `${((v / summary.grandTotalAnggaran) * 100).toFixed(2)}%` : '0.00%';

  summary.tujuans.forEach((t, tIdx) => {
    rows.push(
      new TableRow({
        children: [
          makeCell(`${tIdx + 1}`, colWidths[0], { bold: true, fill: 'DBEAFE', color: '1E3A8A', align: AlignmentType.CENTER }),
          makeCell(`TUJUAN: ${t.tujuan}`, colWidths[1], { bold: true, fill: 'DBEAFE', color: '1E3A8A' }),
          makeCell(t.rowCount.toLocaleString('id-ID'), colWidths[2], { bold: true, fill: 'DBEAFE', color: '1E3A8A', align: AlignmentType.CENTER }),
          makeCell(formatRp(t.totalAnggaran), colWidths[3], { bold: true, fill: 'DBEAFE', color: '1E3A8A', align: AlignmentType.RIGHT }),
          makeCell(pct(t.totalAnggaran), colWidths[4], { bold: true, fill: 'DBEAFE', color: '1E3A8A', align: AlignmentType.RIGHT }),
        ],
      })
    );

    t.sasarans.forEach((s, sIdx) => {
      rows.push(
        new TableRow({
          children: [
            makeCell(`${tIdx + 1}.${sIdx + 1}`, colWidths[0], { bold: true, fill: 'F1F5F9', color: '1E293B', align: AlignmentType.CENTER, size: 18 }),
            makeCell(`Sasaran: ${s.sasaran}`, colWidths[1], { bold: true, fill: 'F1F5F9', color: '1E293B', size: 18, indentLeft: 240 }),
            makeCell(s.rowCount.toLocaleString('id-ID'), colWidths[2], { bold: true, fill: 'F1F5F9', color: '334155', align: AlignmentType.CENTER, size: 18 }),
            makeCell(formatRp(s.totalAnggaran), colWidths[3], { bold: true, fill: 'F1F5F9', color: '0F172A', align: AlignmentType.RIGHT, size: 18 }),
            makeCell(pct(s.totalAnggaran), colWidths[4], { bold: true, fill: 'F1F5F9', color: '334155', align: AlignmentType.RIGHT, size: 18 }),
          ],
        })
      );

      s.programs.forEach((p, pIdx) => {
        rows.push(
          new TableRow({
            children: [
              makeCell(`${tIdx + 1}.${sIdx + 1}.${pIdx + 1}`, colWidths[0], { color: '475569', align: AlignmentType.CENTER, size: 17 }),
              makeCell(p.program, colWidths[1], { color: '334155', size: 17, indentLeft: 520 }),
              makeCell(p.rowCount.toLocaleString('id-ID'), colWidths[2], { color: '475569', align: AlignmentType.CENTER, size: 17 }),
              makeCell(formatRp(p.totalAnggaran), colWidths[3], { color: '0F172A', align: AlignmentType.RIGHT, size: 17 }),
              makeCell(pct(p.totalAnggaran), colWidths[4], { color: '475569', align: AlignmentType.RIGHT, size: 17 }),
            ],
          })
        );
      });
    });
  });

  rows.push(
    new TableRow({
      children: [
        makeCell('', colWidths[0], { bold: true, fill: 'BFDBFE', color: '0F172A', align: AlignmentType.CENTER }),
        makeCell('TOTAL KESELURUHAN ANGGARAN', colWidths[1], { bold: true, fill: 'BFDBFE', color: '0F172A' }),
        makeCell(summary.totalRows.toLocaleString('id-ID'), colWidths[2], { bold: true, fill: 'BFDBFE', color: '0F172A', align: AlignmentType.CENTER }),
        makeCell(formatRp(summary.grandTotalAnggaran), colWidths[3], { bold: true, fill: 'BFDBFE', color: '0F172A', align: AlignmentType.RIGHT }),
        makeCell('100.00%', colWidths[4], { bold: true, fill: 'BFDBFE', color: '0F172A', align: AlignmentType.RIGHT }),
      ],
    })
  );

  const unitInfo = unitFilter && unitFilter !== 'ALL' ? ` | Unit: ${unitFilter}` : ' | Semua Unit Kerja';

  return {
    properties: {
      page: {
        size: {
          orientation: PageOrientation.LANDSCAPE,
          width: 11906,
          height: 16838,
        },
        margin: { top: 720, right: 720, bottom: 720, left: 720 },
      },
    },
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 60 },
        children: [
          new TextRun({ text: 'UNIVERSITAS GADJAH MADA', font: 'Calibri', size: 26, bold: true, color: '0F172A' }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 60 },
        children: [
          new TextRun({
            text: `REKAPITULASI USULAN PROPOSAL RKAT — TUJUAN, SASARAN, DAN PROGRAM TA ${tahunFilter}`,
            font: 'Calibri',
            size: 22,
            bold: true,
            color: '1E3A8A',
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 180 },
        children: [
          new TextRun({
            text: `Versi: ${(versiFilter || 'v1').toUpperCase()}${unitInfo} | ${summary.totalTujuan} Tujuan • ${summary.totalSasaran} Sasaran • ${summary.totalProgram} Program • ${summary.totalRows.toLocaleString('id-ID')} Baris`,
            font: 'Calibri',
            size: 18,
            italics: true,
            color: '475569',
          }),
        ],
      }),
      new Table({
        width: { size: 15398, type: WidthType.DXA },
        layout: TableLayoutType.FIXED,
        rows,
      }),
    ],
  };
}

export async function exportTujuanSasaranProgramWord(params: {
  dataList: any[];
  tahunFilter: string;
  versiFilter: string;
  unitFilter?: string;
  formatRp: (val: number) => string;
}) {
  const { tahunFilter, versiFilter } = params;
  const doc = new Document({
    sections: [buildTujuanSasaranProgramWordSection(params)],
  });

  const blob = await Packer.toBlob(doc);
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Rekap_Proposal_RKAT_Tujuan_Sasaran_Program_TA${tahunFilter}_${(versiFilter || 'v1').toUpperCase()}.docx`;
  a.click();
  window.URL.revokeObjectURL(url);
}
