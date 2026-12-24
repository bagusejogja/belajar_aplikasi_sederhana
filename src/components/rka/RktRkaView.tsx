"use client";

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ClipboardList, Search, ChevronDown, ChevronRight, Info, ExternalLink } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { computeRktData, loadLiveIkuMap } from '@/lib/rka/rktData';

interface RktRkaViewProps {
  dataList: any[];
  tahunFilter: string;
  versiFilter: string;
  formatRp: (val: number) => string;
}

export default function RktRkaView({
  dataList,
  tahunFilter,
  versiFilter,
  formatRp,
}: RktRkaViewProps) {
  const [search, setSearch] = useState('');
  const [expandedSet, setExpandedSet] = useState<Set<string>>(() => new Set(['1']));
  const [showCatatanIku, setShowCatatanIku] = useState(true);
  const [liveMapRev, setLiveMapRev] = useState(0);

  useEffect(() => {
    let active = true;
    loadLiveIkuMap(true).then(() => {
      if (active) setLiveMapRev((v) => v + 1);
    });
    return () => {
      active = false;
    };
  }, []);

  const rktSummary = useMemo(() => computeRktData(dataList), [dataList, liveMapRev]);

  const toggleGroup = (no: string) => {
    setExpandedSet((prev) => {
      const next = new Set(prev);
      if (next.has(no)) next.delete(no);
      else next.add(no);
      return next;
    });
  };

  const expandAll = () => {
    setExpandedSet(new Set(rktSummary.groups.map((g) => g.no)));
  };

  const collapseAll = () => {
    setExpandedSet(new Set());
  };

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rktSummary.groups;
    return rktSummary.groups
      .map((g) => {
        const matchHeader = g.iku.toLowerCase().includes(q) || g.no.toLowerCase() === q;
        const matchedRows = matchHeader
          ? g.kegiatanRows
          : g.kegiatanRows.filter((r) => r.kegiatan.toLowerCase().includes(q));
        if (!matchHeader && matchedRows.length === 0) return null;
        return {
          ...g,
          kegiatanRows: matchedRows,
          totalIndikator: matchedRows.reduce((s, r) => s + r.totalKegiatan, 0),
        };
      })
      .filter(Boolean) as typeof rktSummary.groups;
  }, [rktSummary.groups, search]);

  return (
    <Card className="rounded-2xl border-gray-200/80 shadow-xs overflow-hidden">
      <CardHeader className="bg-gray-50/60 p-4 sm:p-5 border-b border-gray-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <CardTitle className="text-sm sm:text-base font-black text-gray-900 flex items-center gap-2">
              <ClipboardList size={18} className="text-indigo-600" />
              <span>9. Rencana Kinerja Tahun {tahunFilter} (RKT)</span>
            </CardTitle>
            <Badge
              variant="outline"
              className="bg-indigo-50 text-indigo-700 border-indigo-200 text-[10px] font-bold"
            >
              Versi {versiFilter.toUpperCase()} • {rktSummary.totalMatchedRows.toLocaleString('id-ID')} baris terpetakan
            </Badge>
            {rktSummary.totalUnmappedRows > 0 && (
              <Badge
                variant="outline"
                className="bg-amber-50 text-amber-800 border-amber-200 text-[10px] font-bold"
              >
                {rktSummary.totalUnmappedRows.toLocaleString('id-ID')} baris belum terpetakan IKU
              </Badge>
            )}
          </div>
          <CardDescription className="text-xs text-gray-600 font-medium mt-1">
            Pemetaan kegiatan RKAT Pengeluaran ke IKU 1–13 mengacu pada struktur referensi pemetaan IKU di halaman{' '}
            <Link href="/iku" target="_blank" className="text-indigo-700 font-bold underline hover:text-indigo-900 inline-flex items-center gap-0.5">
              Pemetaan IKU (/iku)
              <ExternalLink size={11} />
            </Link>
            . Hasil penjumlahan per kegiatan ditempatkan di kolom <strong>Selain APBN (L)</strong> dan otomatis terbawa ke sheet <strong>9. RKT</strong> serta kolom <strong>IKU</strong> di Excel RKA Kementerian.
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari IKU / kegiatan..."
              className="h-8 pl-8 pr-3 rounded-lg border border-gray-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 w-52"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowCatatanIku((v) => !v)}
            className={`h-8 px-2.5 rounded-lg border text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 ${
              showCatatanIku
                ? 'border-indigo-300 bg-indigo-50 text-indigo-800 hover:bg-indigo-100'
                : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-100'
            }`}
            title="Tampilkan atau sembunyikan catatan/uraian definisi setiap IKU"
          >
            <Info size={12} />
            <span>{showCatatanIku ? 'Catatan IKU: Aktif' : 'Catatan IKU: Sembunyi'}</span>
          </button>
          <button
            type="button"
            onClick={expandAll}
            className="h-8 px-2.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-100 text-[11px] font-bold text-gray-700 cursor-pointer"
          >
            Buka Semua
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="h-8 px-2.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-100 text-[11px] font-bold text-gray-700 cursor-pointer"
          >
            Tutup Semua
          </button>
        </div>
      </CardHeader>

      <div className="px-4 sm:px-5 py-2.5 bg-indigo-50/70 border-b border-indigo-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-indigo-950">
        <div className="flex items-start gap-2">
          <Info size={14} className="text-indigo-600 mt-0.5 shrink-0" />
          <p>
            <strong>Catatan Mapping IKU:</strong> Setiap baris <strong>RKAT Pengeluaran</strong> dipetakan ke IKU 1–13 berdasarkan kode kegiatan (mapping acuan{' '}
            <Link href="/iku" target="_blank" className="underline font-bold text-indigo-700 hover:text-indigo-900">
              /iku
            </Link>
            ), sehingga total per kegiatan langsung terakumulasi di tab <strong>9. RKT</strong> ini, sheet Excel <strong>9. RKT</strong>, dan kolom <strong>IKU</strong> pada sheet <strong>RKAT Pengeluaran</strong>. Untuk <strong>RKAT Penerimaan</strong>, pendapatan non-akademik selain UKT/APBN dipetakan ke <strong>IKU 9</strong>.
          </p>
        </div>
        <Link
          href="/iku"
          target="_blank"
          className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-indigo-200 text-indigo-700 hover:bg-indigo-100 font-bold text-[11px]"
        >
          <span>Lihat Referensi /iku</span>
          <ExternalLink size={11} />
        </Link>
      </div>

      <CardContent className="p-0 overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-800 text-white text-[10px] font-black text-center">
              <th rowSpan={3} className="py-2 px-2 border border-slate-700 w-12">No</th>
              <th rowSpan={3} className="py-2 px-3 border border-slate-700 min-w-[260px] text-left">
                Indikator Kinerja Utama (Rincian IKU menyesuaikan Perjanjian Kinerja antara Pimpinan PTN dan Dirjen Dikti)
              </th>
              <th rowSpan={3} className="py-2 px-2 border border-slate-700 w-20">Target IKU</th>
              <th rowSpan={3} className="py-2 px-2 border border-slate-700 w-10">No</th>
              <th rowSpan={3} className="py-2 px-3 border border-slate-700 min-w-[260px] text-left">
                Rincian Kegiatan
              </th>
              <th colSpan={7} className="py-1.5 px-2 border border-slate-700">Biaya</th>
              <th rowSpan={3} className="py-2 px-2 border border-slate-700 w-32">Total Biaya Per Kegiatan</th>
              <th rowSpan={3} className="py-2 px-2 border border-slate-700 w-32">Total Biaya Per Indikator</th>
            </tr>
            <tr className="bg-slate-700 text-white text-[10px] font-bold text-center">
              <th colSpan={6} className="py-1 px-2 border border-slate-600">APBN</th>
              <th rowSpan={2} className="py-1 px-2 border border-slate-600 bg-emerald-800 w-32">Selain APBN</th>
            </tr>
            <tr className="bg-slate-700 text-white text-[9px] font-semibold text-center">
              <th className="py-1 px-1.5 border border-slate-600 w-24">(7734) Dukungan Manajemen</th>
              <th className="py-1 px-1.5 border border-slate-600 w-24">Alokasi BPPTNBH</th>
              <th className="py-1 px-1.5 border border-slate-600 w-24">PLN/HLN/RMP/SBSN/KPBU</th>
              <th className="py-1 px-1.5 border border-slate-600 w-24">Pendanaan Ditjen Dikti Lainnya</th>
              <th className="py-1 px-1.5 border border-slate-600 w-24">Unit Eselon I Lain</th>
              <th className="py-1 px-1.5 border border-slate-600 w-24">Pendanaan K/L Lain</th>
            </tr>
            <tr className="bg-slate-100 text-slate-600 text-[9px] font-bold text-center">
              <th className="py-1 border border-gray-200">(1)</th>
              <th className="py-1 border border-gray-200">(2)</th>
              <th className="py-1 border border-gray-200">(3)</th>
              <th className="py-1 border border-gray-200">(4)</th>
              <th className="py-1 border border-gray-200">(5)</th>
              <th className="py-1 border border-gray-200">(6)</th>
              <th className="py-1 border border-gray-200">(7)</th>
              <th className="py-1 border border-gray-200">(8)</th>
              <th className="py-1 border border-gray-200">(9)</th>
              <th className="py-1 border border-gray-200">(10)</th>
              <th className="py-1 border border-gray-200">(11)</th>
              <th className="py-1 border border-gray-200">(12)</th>
              <th className="py-1 border border-gray-200">(13)</th>
              <th className="py-1 border border-gray-200">(14)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {filteredGroups.map((group) => {
              const isOpen = expandedSet.has(group.no) || search.trim().length > 0;
              const rowsToShow = isOpen ? group.kegiatanRows : [];
              return (
                <React.Fragment key={group.no}>
                  <tr
                    onClick={() => toggleGroup(group.no)}
                    className="bg-indigo-50/50 hover:bg-indigo-50 cursor-pointer font-semibold"
                  >
                    <td className="py-2.5 px-2 border border-gray-200 text-center font-mono font-bold text-indigo-900">
                      {group.no}
                    </td>
                    <td className="py-2.5 px-3 border border-gray-200 text-gray-900">
                      <div className="flex items-start gap-1.5">
                        {isOpen ? (
                          <ChevronDown size={14} className="text-indigo-600 mt-0.5 shrink-0" />
                        ) : (
                          <ChevronRight size={14} className="text-indigo-600 mt-0.5 shrink-0" />
                        )}
                        <div>
                          <div>{group.iku}</div>
                          {showCatatanIku && group.uraian && (
                            <p className="mt-1 text-[10.5px] font-normal text-slate-600 leading-relaxed">
                              <span className="font-bold text-indigo-700">Catatan:</span> {group.uraian}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-2 border border-gray-200 text-center font-mono text-gray-500">
                      0
                    </td>
                    <td className="py-2.5 px-2 border border-gray-200 text-center text-gray-400">
                      -
                    </td>
                    <td className="py-2.5 px-3 border border-gray-200 text-indigo-700 text-[11px]">
                      {group.kegiatanRows.length} kelompok kegiatan ({group.totalRows.toLocaleString('id-ID')} baris)
                    </td>
                    <td className="py-2.5 px-2 border border-gray-200 text-right font-mono text-gray-400">-</td>
                    <td className="py-2.5 px-2 border border-gray-200 text-right font-mono text-gray-400">-</td>
                    <td className="py-2.5 px-2 border border-gray-200 text-right font-mono text-gray-400">-</td>
                    <td className="py-2.5 px-2 border border-gray-200 text-right font-mono text-gray-400">-</td>
                    <td className="py-2.5 px-2 border border-gray-200 text-right font-mono text-gray-400">-</td>
                    <td className="py-2.5 px-2 border border-gray-200 text-right font-mono text-gray-400">-</td>
                    <td className="py-2.5 px-2 border border-gray-200 text-right font-mono font-bold text-emerald-800 bg-emerald-50/40">
                      {group.totalIndikator > 0 ? formatRp(group.totalIndikator) : '-'}
                    </td>
                    <td className="py-2.5 px-2 border border-gray-200 text-right font-mono text-gray-400">-</td>
                    <td className="py-2.5 px-2 border border-gray-200 text-right font-mono font-black text-indigo-900">
                      {group.totalIndikator > 0 ? formatRp(group.totalIndikator) : '-'}
                    </td>
                  </tr>
                  {rowsToShow.map((kr, idx) => (
                    <tr key={`${group.no}-${idx}`} className="hover:bg-slate-50">
                      <td className="py-1.5 px-2 border border-gray-200"></td>
                      <td className="py-1.5 px-3 border border-gray-200"></td>
                      <td className="py-1.5 px-2 border border-gray-200"></td>
                      <td className="py-1.5 px-2 border border-gray-200 text-center font-mono text-gray-500">
                        {idx + 1}
                      </td>
                      <td className="py-1.5 px-3 border border-gray-200 text-gray-800">
                        {kr.kegiatan}
                        <span className="ml-1.5 text-[10px] text-gray-400">({kr.count} brs)</span>
                      </td>
                      <td className="py-1.5 px-2 border border-gray-200 text-right font-mono text-gray-400">-</td>
                      <td className="py-1.5 px-2 border border-gray-200 text-right font-mono text-gray-400">-</td>
                      <td className="py-1.5 px-2 border border-gray-200 text-right font-mono text-gray-400">-</td>
                      <td className="py-1.5 px-2 border border-gray-200 text-right font-mono text-gray-400">-</td>
                      <td className="py-1.5 px-2 border border-gray-200 text-right font-mono text-gray-400">-</td>
                      <td className="py-1.5 px-2 border border-gray-200 text-right font-mono text-gray-400">-</td>
                      <td className="py-1.5 px-2 border border-gray-200 text-right font-mono font-semibold text-emerald-700 bg-emerald-50/20">
                        {formatRp(kr.selainApbn)}
                      </td>
                      <td className="py-1.5 px-2 border border-gray-200 text-right font-mono font-semibold text-gray-800">
                        {formatRp(kr.totalKegiatan)}
                      </td>
                      <td className="py-1.5 px-2 border border-gray-200"></td>
                    </tr>
                  ))}
                </React.Fragment>
              );
            })}
            <tr className="bg-slate-200 font-black text-slate-900 text-xs">
              <td colSpan={5} className="py-3 px-3 border border-slate-300 text-right">
                TOTAL
              </td>
              <td className="py-3 px-2 border border-slate-300 text-right font-mono">-</td>
              <td className="py-3 px-2 border border-slate-300 text-right font-mono">-</td>
              <td className="py-3 px-2 border border-slate-300 text-right font-mono">-</td>
              <td className="py-3 px-2 border border-slate-300 text-right font-mono">-</td>
              <td className="py-3 px-2 border border-slate-300 text-right font-mono">-</td>
              <td className="py-3 px-2 border border-slate-300 text-right font-mono">-</td>
              <td className="py-3 px-2 border border-slate-300 text-right font-mono text-emerald-900">
                {formatRp(rktSummary.grandTotalSelainApbn)}
              </td>
              <td className="py-3 px-2 border border-slate-300 text-right font-mono">
                {formatRp(rktSummary.grandTotal)}
              </td>
              <td className="py-3 px-2 border border-slate-300 text-right font-mono text-indigo-900">
                {formatRp(rktSummary.grandTotal)}
              </td>
            </tr>
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
