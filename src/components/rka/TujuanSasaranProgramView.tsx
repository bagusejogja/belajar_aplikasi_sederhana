"use client";

import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Search, Target } from 'lucide-react';
import { computeTujuanSasaranProgram } from '@/lib/rka/tujuanSasaranProgram';

interface TujuanSasaranProgramViewProps {
  dataList: any[];
  formatRp: (val: number) => string;
}

export default function TujuanSasaranProgramView({
  dataList,
  formatRp,
}: TujuanSasaranProgramViewProps) {
  const [search, setSearch] = useState('');
  const [collapsedTujuan, setCollapsedTujuan] = useState<Set<string>>(() => new Set());
  const [collapsedSasaran, setCollapsedSasaran] = useState<Set<string>>(() => new Set());

  const summary = useMemo(() => computeTujuanSasaranProgram(dataList), [dataList]);

  const toggleTujuan = (tujuan: string) => {
    setCollapsedTujuan((prev) => {
      const next = new Set(prev);
      if (next.has(tujuan)) next.delete(tujuan);
      else next.add(tujuan);
      return next;
    });
  };

  const toggleSasaran = (key: string) => {
    setCollapsedSasaran((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const expandAll = () => {
    setCollapsedTujuan(new Set());
    setCollapsedSasaran(new Set());
  };

  const collapseAll = () => {
    setCollapsedTujuan(new Set(summary.tujuans.map((t) => t.tujuan)));
    const allSasaranKeys: string[] = [];
    summary.tujuans.forEach((t) => {
      t.sasarans.forEach((s) => allSasaranKeys.push(`${t.tujuan}||${s.sasaran}`));
    });
    setCollapsedSasaran(new Set(allSasaranKeys));
  };

  const filteredTujuans = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return summary.tujuans;
    return summary.tujuans
      .map((t) => {
        const matchT = t.tujuan.toLowerCase().includes(q);
        const filteredSasarans = t.sasarans
          .map((s) => {
            const matchS = matchT || s.sasaran.toLowerCase().includes(q);
            const filteredPrograms = matchS
              ? s.programs
              : s.programs.filter((p) => p.program.toLowerCase().includes(q));
            if (!matchS && filteredPrograms.length === 0) return null;
            return {
              ...s,
              programs: filteredPrograms,
              totalAnggaran: filteredPrograms.reduce((acc, p) => acc + p.totalAnggaran, 0),
              rowCount: filteredPrograms.reduce((acc, p) => acc + p.rowCount, 0),
            };
          })
          .filter(Boolean) as typeof t.sasarans;

        if (!matchT && filteredSasarans.length === 0) return null;
        return {
          ...t,
          sasarans: filteredSasarans,
          totalAnggaran: filteredSasarans.reduce((acc, s) => acc + s.totalAnggaran, 0),
          rowCount: filteredSasarans.reduce((acc, s) => acc + s.rowCount, 0),
        };
      })
      .filter(Boolean) as typeof summary.tujuans;
  }, [summary.tujuans, search]);

  const pct = (val: number) =>
    summary.grandTotalAnggaran > 0 ? `${((val / summary.grandTotalAnggaran) * 100).toFixed(2)}%` : '0.00%';

  return (
    <div className="space-y-0">
      {/* Bar Pencarian & Kontrol Expand/Collapse */}
      <div className="px-4 py-3 bg-slate-50/80 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 flex-wrap text-xs text-slate-600">
          <Target size={15} className="text-indigo-600 shrink-0" />
          <span className="font-bold text-slate-800">Hierarki Tujuan → Sasaran → Program</span>
          <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold text-[11px]">
            {summary.totalTujuan} Tujuan • {summary.totalSasaran} Sasaran • {summary.totalProgram} Program
          </span>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari Tujuan / Sasaran / Program..."
              className="h-8 pl-8 pr-3 rounded-lg border border-gray-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 w-60"
            />
          </div>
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
      </div>

      {/* Tabel Hierarki */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-800 text-white text-[11px] font-black uppercase tracking-wider">
              <th className="py-2.5 px-3 border border-slate-700 w-20 text-center">No</th>
              <th className="py-2.5 px-3 border border-slate-700">Tujuan / Sasaran / Program</th>
              <th className="py-2.5 px-3 border border-slate-700 w-28 text-center">Jml Baris</th>
              <th className="py-2.5 px-3 border border-slate-700 w-48 text-right">Jumlah Anggaran (Rp)</th>
              <th className="py-2.5 px-3 border border-slate-700 w-24 text-right">Proporsi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {filteredTujuans.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-gray-500">
                  Tidak ada data Tujuan, Sasaran, dan Program yang cocok.
                </td>
              </tr>
            ) : (
              filteredTujuans.map((t, tIdx) => {
                const isTujuanOpen = !collapsedTujuan.has(t.tujuan) || search.trim().length > 0;
                return (
                  <React.Fragment key={t.tujuan}>
                    {/* LEVEL 1: TUJUAN */}
                    <tr
                      onClick={() => toggleTujuan(t.tujuan)}
                      className="bg-indigo-50/80 hover:bg-indigo-100/70 cursor-pointer font-bold text-indigo-950"
                    >
                      <td className="py-2.5 px-3 border border-gray-200 text-center font-mono font-black">
                        {tIdx + 1}
                      </td>
                      <td className="py-2.5 px-3 border border-gray-200">
                        <div className="flex items-start gap-1.5">
                          {isTujuanOpen ? (
                            <ChevronDown size={15} className="text-indigo-700 mt-0.5 shrink-0" />
                          ) : (
                            <ChevronRight size={15} className="text-indigo-700 mt-0.5 shrink-0" />
                          )}
                          <div>
                            <span className="inline-block px-1.5 py-0.5 mr-1.5 rounded bg-indigo-600 text-white text-[9px] font-black uppercase tracking-wider align-middle">
                              Tujuan
                            </span>
                            <span className="font-black text-indigo-950">{t.tujuan}</span>
                            <span className="ml-2 text-[10px] font-semibold text-indigo-600">
                              ({t.sasarans.length} sasaran)
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 border border-gray-200 text-center font-mono font-bold text-indigo-900">
                        {t.rowCount.toLocaleString('id-ID')}
                      </td>
                      <td className="py-2.5 px-3 border border-gray-200 text-right font-mono font-black text-indigo-950">
                        Rp {formatRp(t.totalAnggaran)}
                      </td>
                      <td className="py-2.5 px-3 border border-gray-200 text-right font-mono font-bold text-indigo-700">
                        {pct(t.totalAnggaran)}
                      </td>
                    </tr>

                    {/* LEVEL 2: SASARAN */}
                    {isTujuanOpen &&
                      t.sasarans.map((s, sIdx) => {
                        const sKey = `${t.tujuan}||${s.sasaran}`;
                        const isSasaranOpen = !collapsedSasaran.has(sKey) || search.trim().length > 0;
                        return (
                          <React.Fragment key={sKey}>
                            <tr
                              onClick={() => toggleSasaran(sKey)}
                              className="bg-slate-50 hover:bg-slate-100 cursor-pointer font-semibold text-slate-900"
                            >
                              <td className="py-2 px-3 border border-gray-200 text-center font-mono text-slate-600">
                                {tIdx + 1}.{sIdx + 1}
                              </td>
                              <td className="py-2 px-3 pl-8 border border-gray-200">
                                <div className="flex items-start gap-1.5">
                                  {isSasaranOpen ? (
                                    <ChevronDown size={14} className="text-slate-600 mt-0.5 shrink-0" />
                                  ) : (
                                    <ChevronRight size={14} className="text-slate-600 mt-0.5 shrink-0" />
                                  )}
                                  <div>
                                    <span className="inline-block px-1.5 py-0.5 mr-1.5 rounded bg-sky-100 text-sky-800 border border-sky-200 text-[9px] font-black uppercase align-middle">
                                      Sasaran
                                    </span>
                                    <span className="font-bold text-slate-900">{s.sasaran}</span>
                                    <span className="ml-2 text-[10px] font-medium text-slate-500">
                                      ({s.programs.length} program)
                                    </span>
                                  </div>
                                </div>
                              </td>
                              <td className="py-2 px-3 border border-gray-200 text-center font-mono text-slate-700">
                                {s.rowCount.toLocaleString('id-ID')}
                              </td>
                              <td className="py-2 px-3 border border-gray-200 text-right font-mono font-bold text-slate-900">
                                Rp {formatRp(s.totalAnggaran)}
                              </td>
                              <td className="py-2 px-3 border border-gray-200 text-right font-mono text-slate-700">
                                {pct(s.totalAnggaran)}
                              </td>
                            </tr>

                            {/* LEVEL 3: PROGRAM */}
                            {isSasaranOpen &&
                              s.programs.map((p, pIdx) => (
                                <tr key={`${sKey}||${p.program}`} className="bg-white hover:bg-emerald-50/40">
                                  <td className="py-1.5 px-3 border border-gray-200 text-center font-mono text-[11px] text-slate-500">
                                    {tIdx + 1}.{sIdx + 1}.{pIdx + 1}
                                  </td>
                                  <td className="py-1.5 px-3 pl-16 border border-gray-200 text-slate-700">
                                    <span className="inline-block px-1.5 py-0.5 mr-1.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-bold uppercase align-middle">
                                      Program
                                    </span>
                                    <span>{p.program}</span>
                                  </td>
                                  <td className="py-1.5 px-3 border border-gray-200 text-center font-mono text-[11px] text-slate-500">
                                    {p.rowCount.toLocaleString('id-ID')}
                                  </td>
                                  <td className="py-1.5 px-3 border border-gray-200 text-right font-mono font-semibold text-slate-800">
                                    Rp {formatRp(p.totalAnggaran)}
                                  </td>
                                  <td className="py-1.5 px-3 border border-gray-200 text-right font-mono text-[11px] text-slate-500">
                                    {pct(p.totalAnggaran)}
                                  </td>
                                </tr>
                              ))}
                          </React.Fragment>
                        );
                      })}
                  </React.Fragment>
                );
              })
            )}

            {/* TOTAL KESELURUHAN */}
            <tr className="bg-slate-200 font-black text-slate-950 text-xs">
              <td colSpan={2} className="py-3 px-4 border border-slate-300 text-right uppercase tracking-wider">
                TOTAL KESELURUHAN ANGGARAN
              </td>
              <td className="py-3 px-3 border border-slate-300 text-center font-mono">
                {summary.totalRows.toLocaleString('id-ID')}
              </td>
              <td className="py-3 px-3 border border-slate-300 text-right font-mono text-indigo-950">
                Rp {formatRp(summary.grandTotalAnggaran)}
              </td>
              <td className="py-3 px-3 border border-slate-300 text-right font-mono">
                100.00%
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
