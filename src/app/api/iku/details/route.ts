import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

type RawRowTuple = [
  string, // 0: lingkup
  string, // 1: akunDetail
  string, // 2: sumberDana
  string, // 3: uraianBelanja
  number, // 4: anggaran
  number, // 5: realisasi
  string, // 6: prioritas
  string, // 7: approve
  string  // 8: dbId
];

type DetailIndex = Record<string, Record<string, RawRowTuple[]>>;

let cachedDetailIndex: DetailIndex | null = null;

function loadDetailIndex(): DetailIndex {
  if (cachedDetailIndex) return cachedDetailIndex;

  const gzPath = path.join(process.cwd(), 'src', 'data', 'iku-del-details.json.gz');
  if (!fs.existsSync(gzPath)) {
    return {};
  }

  const compressed = fs.readFileSync(gzPath);
  const rawJson = zlib.gunzipSync(compressed).toString('utf-8');
  cachedDetailIndex = JSON.parse(rawJson) as DetailIndex;
  return cachedDetailIndex;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const kode = (searchParams.get('kode') || '').trim();
    const tahun = (searchParams.get('tahun') || '2026').trim();

    if (!kode) {
      return NextResponse.json(
        { success: false, error: 'Parameter kode kegiatan wajib diisi.' },
        { status: 400 }
      );
    }

    const index = loadDetailIndex();
    const key = `${tahun}_${kode}`;
    const unitMap = index[key] || index[`2026_${kode}`] || null;

    if (!unitMap) {
      return NextResponse.json({
        success: true,
        kode,
        tahun,
        totalUnits: 0,
        totalRows: 0,
        totalAnggaran: 0,
        totalRealisasi: 0,
        persenRealisasi: 0,
        units: []
      });
    }

    let grandTotalAnggaran = 0;
    let grandTotalRealisasi = 0;
    let grandTotalRows = 0;

    const units = Object.entries(unitMap).map(([unitName, tuples]) => {
      let unitAng = 0;
      let unitReal = 0;

      const rows = tuples.map((t) => {
        const ang = Number(t[4]) || 0;
        const real = Number(t[5]) || 0;
        unitAng += ang;
        unitReal += real;
        return {
          lingkup: t[0] || '',
          akun: t[1] || '',
          sumber: t[2] || '',
          uraian: t[3] || '',
          anggaran: ang,
          realisasi: real,
          persen: ang > 0 ? Math.round((real / ang) * 1000) / 10 : 0,
          prioritas: t[6] || '',
          approve: t[7] || '',
          db_id: t[8] || ''
        };
      });

      // Urutkan baris per unit berdasarkan Pagu terbesar -> terkecil
      rows.sort((a, b) => b.anggaran - a.anggaran || b.realisasi - a.realisasi);

      unitAng = Math.round(unitAng * 100) / 100;
      unitReal = Math.round(unitReal * 100) / 100;
      grandTotalAnggaran += unitAng;
      grandTotalRealisasi += unitReal;
      grandTotalRows += rows.length;

      return {
        unit: unitName,
        rowCount: rows.length,
        totalAnggaran: unitAng,
        totalRealisasi: unitReal,
        persenRealisasi: unitAng > 0 ? Math.round((unitReal / unitAng) * 1000) / 10 : 0,
        rows
      };
    });

    // Urutkan unit berdasarkan Pagu terbesar -> terkecil, lalu nama unit
    units.sort((a, b) => b.totalAnggaran - a.totalAnggaran || a.unit.localeCompare(b.unit));

    grandTotalAnggaran = Math.round(grandTotalAnggaran * 100) / 100;
    grandTotalRealisasi = Math.round(grandTotalRealisasi * 100) / 100;

    return NextResponse.json({
      success: true,
      kode,
      tahun,
      totalUnits: units.length,
      totalRows: grandTotalRows,
      totalAnggaran: grandTotalAnggaran,
      totalRealisasi: grandTotalRealisasi,
      persenRealisasi: grandTotalAnggaran > 0
        ? Math.round((grandTotalRealisasi / grandTotalAnggaran) * 1000) / 10
        : 0,
      units
    });
  } catch (error: any) {
    console.error('API IKU Details GET error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Gagal memuat detail unit kegiatan' },
      { status: 500 }
    );
  }
}
