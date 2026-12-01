'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Building2, ChevronDown, ChevronUp, Search, Loader2,
  X, Download, Layers, AlertCircle, CheckCircle2, FileText
} from 'lucide-react';
import ExcelJS from 'exceljs';

interface DetailRow {
  lingkup: string;
  akun: string;
  sumber: string;
  uraian: string;
  anggaran: number;
  realisasi: number;
  persen: number;
  prioritas: string;
  approve: string;
  db_id: string;
}

interface UnitGroup {
  unit: string;
  rowCount: number;
  totalAnggaran: number;
  totalRealisasi: number;
  persenRealisasi: number;
  rows: DetailRow[];
}

interface DetailResponse {
  success: boolean;
  kode: string;
  tahun: string;
  totalUnits: number;
  totalRows: number;
  totalAnggaran: number;
  totalRealisasi: number;
  persenRealisasi: number;
  units: UnitGroup[];
  error?: string;
}

// Cache di sisi klien agar buka-tutup baris kegiatan yang sama terasa instan
const detailClientCache = new Map<string, DetailResponse>();

function formatRp(amount: number): string {
  return Math.round(amount || 0).toLocaleString('id-ID');
}

function formatRpShort(amount: number): string {
  if (!amount || amount === 0) return '0';
  if (Math.abs(amount) >= 1_000_000_000_000) {
    return `${(amount / 1_000_000_000_000).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 2 })} T`;
  }
  if (Math.abs(amount) >= 1_000_000_000) {
    return `${(amount / 1_000_000_000).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 2 })} M`;
  }
  if (Math.abs(amount) >= 1_000_000) {
    return `${(amount / 1_000_000).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 2 })} Jt`;
  }
  return Math.round(amount).toLocaleString('id-ID');
}

export default function IkuDetailUnitPanel({
  kegiatanKode,
  kegiatanNama,
  tahun,
  onClose
}: {
  kegiatanKode: string;
  kegiatanNama: string;
  tahun: number;
  onClose?: () => void;
}) {
  const cacheKey = `${tahun}_${(kegiatanKode || '').trim()}`;
  const [data, setData] = useState<DetailResponse | null>(() => detailClientCache.get(cacheKey) || null);
  const [loading, setLoading] = useState<boolean>(!detailClientCache.has(cacheKey));
  const [error, setError] = useState<string | null>(null);

  const [searchText, setSearchText] = useState<string>('');
  const [hideZeroRows, setHideZeroRows] = useState<boolean>(false);
  const [expandedUnits, setExpandedUnits] = useState<Record<string, boolean>>({});
  const [unitRowLimits, setUnitRowLimits] = useState<Record<string, number>>({});

  useEffect(() => {
    let cancelled = false;
    const cached = detailClientCache.get(cacheKey);
    if (cached) {
      setData(cached);
      setLoading(false);
      // Auto-expand jika hanya 1 unit
      if (cached.units.length === 1) {
        setExpandedUnits({ [cached.units[0].unit]: true });
      }
      return;
    }

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          kode: (kegiatanKode || '').trim(),
          tahun: String(tahun || 2026)
        });
        const res = await fetch(`/api/iku/details?${params.toString()}`);
        const json: DetailResponse = await res.json();
        if (cancelled) return;
        if (!res.ok || !json.success) {
          throw new Error(json.error || 'Gagal memuat detail unit kegiatan');
        }
        detailClientCache.set(cacheKey, json);
        setData(json);
        if (json.units.length === 1) {
          setExpandedUnits({ [json.units[0].unit]: true });
        }
      } catch (err: any) {
        if (!cancelled) {
          setError(err.message || 'Terjadi kesalahan saat mengambil data detail');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => { cancelled = true; };
  }, [cacheKey, kegiatanKode, tahun]);

  // Filter unit dan baris sesuai pencarian & toggle sembunyikan Rp 0
  const filteredUnits = useMemo(() => {
    if (!data?.units) return [];
    const q = searchText.trim().toLowerCase();

    return data.units
      .map((u) => {
        const unitMatch = !q || u.unit.toLowerCase().includes(q);
        const rows = u.rows.filter((r) => {
          if (hideZeroRows && r.anggaran === 0 && r.realisasi === 0) return false;
          if (!q || unitMatch) return true;
          return (
            r.uraian.toLowerCase().includes(q) ||
            r.lingkup.toLowerCase().includes(q) ||
            r.akun.toLowerCase().includes(q) ||
            r.sumber.toLowerCase().includes(q) ||
            r.db_id.toLowerCase().includes(q)
          );
        });

        let subAng = 0;
        let subReal = 0;
        rows.forEach((r) => {
          subAng += r.anggaran;
          subReal += r.realisasi;
        });

        return {
          ...u,
          rows,
          filteredRowCount: rows.length,
          filteredAnggaran: subAng,
          filteredRealisasi: subReal,
          filteredPersen: subAng > 0 ? Math.round((subReal / subAng) * 1000) / 10 : 0
        };
      })
      .filter((u) => u.rows.length > 0);
  }, [data, searchText, hideZeroRows]);

  const filteredSummary = useMemo(() => {
    let ang = 0;
    let real = 0;
    let rows = 0;
    filteredUnits.forEach((u) => {
      ang += u.filteredAnggaran;
      real += u.filteredRealisasi;
      rows += u.filteredRowCount;
    });
    return {
      units: filteredUnits.length,
      rows,
      anggaran: ang,
      realisasi: real,
      persen: ang > 0 ? Math.round((real / ang) * 1000) / 10 : 0
    };
  }, [filteredUnits]);

  const toggleUnit = (unitName: string) => {
    setExpandedUnits((prev) => ({ ...prev, [unitName]: !prev[unitName] }));
  };

  const expandAllUnits = () => {
    const next: Record<string, boolean> = {};
    filteredUnits.forEach((u) => { next[u.unit] = true; });
    setExpandedUnits(next);
  };

  const collapseAllUnits = () => {
    setExpandedUnits({});
  };

  const handleExportDetailExcel = async () => {
    if (!filteredUnits.length) return;
    const wb = new ExcelJS.Workbook();
    wb.creator = 'Portal Keuangan UGM';
    wb.created = new Date();

    // Sheet 1: Ringkasan per Unit
    const sumSheet = wb.addWorksheet('Rekap per Unit');
    sumSheet.mergeCells('A1:F1');
    sumSheet.getCell('A1').value = `DETAIL PER UNIT - [${kegiatanKode}] ${kegiatanNama}`;
    sumSheet.getCell('A1').font = { bold: true, size: 12, color: { argb: 'FF0F766E' } };

    sumSheet.getRow(3).values = ['No', 'Unit Kerja', 'Jumlah Baris', 'Pagu Anggaran (Rp)', 'Realisasi (Rp)', '% Serapan'];
    const hdr1 = sumSheet.getRow(3);
    hdr1.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
    hdr1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } };
    hdr1.alignment = { vertical: 'middle', horizontal: 'center' };
    sumSheet.columns = [
      { width: 6 }, { width: 45 }, { width: 14 }, { width: 22 }, { width: 22 }, { width: 13 }
    ];

    filteredUnits.forEach((u, i) => {
      const r = sumSheet.addRow([i + 1, u.unit, u.filteredRowCount, u.filteredAnggaran, u.filteredRealisasi, `${u.filteredPersen}%`]);
      r.getCell(4).numFmt = '#,##0';
      r.getCell(5).numFmt = '#,##0';
    });

    // Sheet 2: Detail per Row Data
    const detSheet = wb.addWorksheet('Detail per Baris');
    detSheet.mergeCells('A1:I1');
    detSheet.getCell('A1').value = `RINCIAN BELANJA PER BARIS - [${kegiatanKode}] ${kegiatanNama}`;
    detSheet.getCell('A1').font = { bold: true, size: 12, color: { argb: 'FF0F766E' } };

    detSheet.getRow(3).values = [
      'No', 'Unit Kerja', 'Lingkup Kegiatan', 'Akun Detail', 'Sumber Dana',
      'Uraian Belanja', 'Pagu Anggaran (Rp)', 'Realisasi (Rp)', '% Serapan'
    ];
    const hdr2 = detSheet.getRow(3);
    hdr2.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
    hdr2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } };
    hdr2.alignment = { vertical: 'middle', horizontal: 'center' };
    detSheet.columns = [
      { width: 6 }, { width: 38 }, { width: 35 }, { width: 32 }, { width: 28 },
      { width: 50 }, { width: 20 }, { width: 20 }, { width: 12 }
    ];

    let rowNo = 1;
    filteredUnits.forEach((u) => {
      u.rows.forEach((item) => {
        const r = detSheet.addRow([
          rowNo++,
          u.unit,
          item.lingkup || '-',
          item.akun || '-',
          item.sumber || '-',
          item.uraian || '-',
          item.anggaran,
          item.realisasi,
          `${item.persen}%`
        ]);
        r.getCell(7).numFmt = '#,##0';
        r.getCell(8).numFmt = '#,##0';
      });
    });

    const buf = await wb.xlsx.writeBuffer();
    const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Detail_Unit_${kegiatanKode.replace(/[^0-9A-Za-z.-]/g, '_')}_${tahun}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mt-2.5 rounded-2xl border border-teal-200/90 bg-teal-50/40 overflow-hidden shadow-2xs animate-in fade-in slide-in-from-top-1 duration-200">
      {/* Header Panel Detail Unit */}
      <div className="px-3.5 py-2.5 bg-gradient-to-r from-teal-700 to-emerald-800 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Building2 size={15} className="text-teal-200 shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-black uppercase tracking-wider">
                Detail Belanja per Unit &amp; Baris Data
              </span>
              {!loading && data && (
                <span className="text-[10px] font-bold bg-white/15 px-2 py-0.5 rounded-full border border-white/20">
                  {filteredSummary.units} Unit • {filteredSummary.rows.toLocaleString('id-ID')} Baris
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!loading && filteredUnits.length > 0 && (
            <button
              type="button"
              onClick={handleExportDetailExcel}
              className="inline-flex items-center gap-1 px-2.5 py-1 bg-white/15 hover:bg-white/25 text-white rounded-lg text-[10px] font-bold border border-white/20 transition-all cursor-pointer"
              title="Unduh rincian per unit & per baris kegiatan ini ke Excel"
            >
              <Download size={11} />
              <span>Excel Detail</span>
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg bg-white/10 hover:bg-white/25 text-white transition-colors cursor-pointer"
              title="Tutup panel detail unit"
            >
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="p-3 space-y-2.5">
        {loading && (
          <div className="py-6 flex items-center justify-center gap-2 text-xs font-bold text-teal-800">
            <Loader2 size={16} className="animate-spin text-teal-600" />
            <span>Memuat rincian belanja per unit untuk kode {kegiatanKode}...</span>
          </div>
        )}

        {!loading && error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
            <AlertCircle size={15} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {!loading && !error && data && data.units.length === 0 && (
          <div className="py-5 text-center text-xs text-slate-500 bg-white rounded-xl border border-slate-200/80">
            <FileText size={20} className="mx-auto text-slate-300 mb-1.5" />
            <p className="font-bold text-slate-600">Tidak ada rincian baris belanja untuk kode kegiatan ini.</p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Kode <span className="font-mono font-bold">{kegiatanKode || '-'}</span> (TA {tahun}) belum tercatat pada data rincian anggaran.
            </p>
          </div>
        )}

        {!loading && !error && data && data.units.length > 0 && (
          <>
            {/* Ringkasan & Toolbar Pencarian Lokal */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 bg-white p-2.5 rounded-xl border border-teal-200/70">
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="px-2 py-0.5 rounded-lg bg-blue-50 text-blue-900 border border-blue-200 font-mono font-black" title={`Total Pagu: Rp ${formatRp(filteredSummary.anggaran)}`}>
                  Pagu: Rp {formatRp(filteredSummary.anggaran)}
                </span>
                <span className="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-900 border border-emerald-200 font-mono font-black" title={`Total Realisasi: Rp ${formatRp(filteredSummary.realisasi)}`}>
                  Realisasi: Rp {formatRp(filteredSummary.realisasi)} ({filteredSummary.persen}%)
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 sm:w-56">
                  <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    placeholder="Cari unit / uraian / akun..."
                    className="w-full pl-7 pr-6 py-1 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:border-teal-500 focus:bg-white"
                  />
                  {searchText && (
                    <button
                      type="button"
                      onClick={() => setSearchText('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 hover:text-slate-600"
                    >
                      ✕
                    </button>
                  )}
                </div>

                <label className="inline-flex items-center gap-1.5 text-[10px] font-bold text-slate-600 cursor-pointer select-none px-2 py-1 rounded-lg bg-slate-50 border border-slate-200 hover:bg-slate-100">
                  <input
                    type="checkbox"
                    checked={hideZeroRows}
                    onChange={(e) => setHideZeroRows(e.target.checked)}
                    className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  <span>Sembunyikan Rp 0</span>
                </label>

                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={expandAllUnits}
                    className="px-2 py-1 text-[10px] font-bold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg cursor-pointer"
                  >
                    Buka Semua
                  </button>
                  <button
                    type="button"
                    onClick={collapseAllUnits}
                    className="px-2 py-1 text-[10px] font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg cursor-pointer"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            </div>

            {/* Daftar Grup per Unit Kerja */}
            {filteredUnits.length === 0 ? (
              <div className="py-4 text-center text-xs text-slate-400 bg-white rounded-xl border border-slate-200">
                Tidak ada unit atau baris belanja yang cocok dengan filter "{searchText}".
              </div>
            ) : (
              <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1 custom-scrollbar">
                {filteredUnits.map((u, uIdx) => {
                  const isUnitOpen = !!expandedUnits[u.unit] || (searchText.trim().length > 0 && filteredUnits.length <= 5);
                  const currentLimit = unitRowLimits[u.unit] || 25;
                  const visibleRows = u.rows.slice(0, currentLimit);
                  const remainingCount = u.rows.length - visibleRows.length;

                  return (
                    <div
                      key={`${kegiatanKode}_unit_${u.unit}`}
                      className="rounded-xl border border-slate-200/90 bg-white overflow-hidden shadow-2xs"
                    >
                      {/* Header Unit (Clickable Accordion) */}
                      <div
                        onClick={() => toggleUnit(u.unit)}
                        className={`px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 cursor-pointer select-none transition-colors ${
                          isUnitOpen
                            ? 'bg-teal-50/90 border-b border-teal-200/80'
                            : 'hover:bg-slate-50/90'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <span className="w-5 h-5 rounded-md bg-teal-600 text-white text-[10px] font-black flex items-center justify-center shrink-0 font-mono">
                            {uIdx + 1}
                          </span>
                          <span className="font-extrabold text-xs text-slate-900 truncate" title={u.unit}>
                            {u.unit}
                          </span>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 shrink-0">
                            {u.filteredRowCount} baris
                          </span>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                          <div className="flex items-center gap-1.5 flex-wrap text-[10px] font-mono font-bold">
                            <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200" title={`Pagu Unit: Rp ${formatRp(u.filteredAnggaran)}`}>
                              Pagu: Rp {formatRpShort(u.filteredAnggaran)}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200" title={`Realisasi Unit: Rp ${formatRp(u.filteredRealisasi)}`}>
                              Real: Rp {formatRpShort(u.filteredRealisasi)}
                            </span>
                            <span className={`px-1.5 py-0.5 rounded font-black border ${
                              u.filteredPersen >= 75
                                ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                : u.filteredPersen >= 50
                                  ? 'bg-amber-100 text-amber-900 border-amber-300'
                                  : 'bg-rose-50 text-rose-800 border-rose-200'
                            }`}>
                              {u.filteredPersen}%
                            </span>
                          </div>
                          <div className={`w-6 h-6 rounded-lg flex items-center justify-center transition-colors ${
                            isUnitOpen ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-500'
                          }`}>
                            {isUnitOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                          </div>
                        </div>
                      </div>

                      {/* Tabel Detail per Row Data di dalam Unit */}
                      {isUnitOpen && (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-[11px] border-collapse">
                            <thead>
                              <tr className="bg-slate-100/90 text-slate-600 text-[10px] font-black uppercase border-b border-slate-200">
                                <th className="py-1.5 px-2.5 text-center w-9">No</th>
                                <th className="py-1.5 px-2.5">Uraian Belanja, Lingkup &amp; Akun</th>
                                <th className="py-1.5 px-2.5 text-right w-32">Pagu (Rp)</th>
                                <th className="py-1.5 px-2.5 text-right w-32">Realisasi (Rp)</th>
                                <th className="py-1.5 px-2 text-center w-14">%</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {visibleRows.map((row, rIdx) => (
                                <tr
                                  key={`${u.unit}_row_${row.db_id || rIdx}_${rIdx}`}
                                  className={`hover:bg-teal-50/30 transition-colors ${rIdx % 2 === 1 ? 'bg-slate-50/40' : 'bg-white'}`}
                                >
                                  <td className="py-2 px-2.5 text-center font-mono text-[10px] text-slate-400 align-top">
                                    {rIdx + 1}
                                  </td>
                                  <td className="py-2 px-2.5 align-top space-y-1">
                                    <div className="font-bold text-slate-900 leading-snug break-words">
                                      {row.uraian || '-'}
                                    </div>
                                    {row.lingkup && (
                                      <div className="text-[10px] text-indigo-700 font-medium leading-snug flex items-start gap-1">
                                        <Layers size={10} className="shrink-0 mt-0.5 text-indigo-400" />
                                        <span>{row.lingkup}</span>
                                      </div>
                                    )}
                                    <div className="flex flex-wrap items-center gap-1 pt-0.5">
                                      {row.akun && (
                                        <span className="text-[9.5px] font-mono font-semibold px-1.5 py-0.2 rounded bg-slate-100 text-slate-700 border border-slate-200">
                                          {row.akun}
                                        </span>
                                      )}
                                      {row.sumber && (
                                        <span className="text-[9.5px] font-medium px-1.5 py-0.2 rounded bg-sky-50 text-sky-800 border border-sky-200">
                                          {row.sumber}
                                        </span>
                                      )}
                                      {row.approve && (
                                        <span className={`inline-flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.2 rounded border ${
                                          row.approve.toLowerCase() === 'ya'
                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                            : 'bg-amber-50 text-amber-800 border-amber-200'
                                        }`}>
                                          <CheckCircle2 size={9} />
                                          Approve: {row.approve}
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                  <td className="py-2 px-2.5 text-right font-mono font-bold text-slate-800 align-top whitespace-nowrap">
                                    {row.anggaran > 0 ? formatRp(row.anggaran) : <span className="text-slate-300 font-normal">0</span>}
                                  </td>
                                  <td className="py-2 px-2.5 text-right font-mono font-bold text-emerald-700 align-top whitespace-nowrap">
                                    {row.realisasi > 0 ? formatRp(row.realisasi) : <span className="text-slate-300 font-normal">0</span>}
                                  </td>
                                  <td className="py-2 px-2 text-center font-mono font-bold align-top whitespace-nowrap">
                                    {row.anggaran > 0 ? (
                                      <span className={`text-[10px] px-1.5 py-0.5 rounded font-black ${
                                        row.persen >= 75
                                          ? 'bg-emerald-100 text-emerald-800'
                                          : row.persen >= 50
                                            ? 'bg-amber-100 text-amber-800'
                                            : 'bg-rose-50 text-rose-700'
                                      }`}>
                                        {row.persen}%
                                      </span>
                                    ) : (
                                      <span className="text-slate-300 text-[10px]">-</span>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                            <tfoot>
                              <tr className="bg-slate-100/80 font-black text-[10.5px] text-slate-800 border-t border-slate-200">
                                <td colSpan={2} className="py-2 px-2.5 text-right uppercase tracking-wider">
                                  Subtotal {u.unit} ({u.filteredRowCount} baris):
                                </td>
                                <td className="py-2 px-2.5 text-right font-mono text-blue-900 whitespace-nowrap">
                                  Rp {formatRp(u.filteredAnggaran)}
                                </td>
                                <td className="py-2 px-2.5 text-right font-mono text-emerald-800 whitespace-nowrap">
                                  Rp {formatRp(u.filteredRealisasi)}
                                </td>
                                <td className="py-2 px-2 text-center font-mono text-teal-900 whitespace-nowrap">
                                  {u.filteredPersen}%
                                </td>
                              </tr>
                            </tfoot>
                          </table>

                          {remainingCount > 0 && (
                            <div className="p-2 bg-slate-50 border-t border-slate-200 flex items-center justify-center gap-2">
                              <button
                                type="button"
                                onClick={() => setUnitRowLimits((prev) => ({ ...prev, [u.unit]: currentLimit + 50 }))}
                                className="px-3 py-1 bg-white hover:bg-teal-50 text-teal-700 border border-teal-300 rounded-lg text-[11px] font-bold cursor-pointer shadow-2xs"
                              >
                                Tampilkan 50 baris lagi ({remainingCount} tersisa)
                              </button>
                              <button
                                type="button"
                                onClick={() => setUnitRowLimits((prev) => ({ ...prev, [u.unit]: u.rows.length }))}
                                className="px-3 py-1 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-[11px] font-bold cursor-pointer shadow-2xs"
                              >
                                Tampilkan Semua ({u.rows.length})
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
