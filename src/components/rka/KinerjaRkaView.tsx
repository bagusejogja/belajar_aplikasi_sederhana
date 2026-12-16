"use client";

import React, { useState, useEffect } from 'react';
import { Target, Save, RotateCcw, CheckCircle2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import toast from 'react-hot-toast';
import {
  KinerjaRow,
  DEFAULT_KINERJA_ROWS,
  loadKinerjaRows,
  saveKinerjaRows,
} from '@/lib/rka/kinerjaData';

interface KinerjaRkaViewProps {
  tahunFilter: string;
  versiFilter: string;
}

export default function KinerjaRkaView({ tahunFilter, versiFilter }: KinerjaRkaViewProps) {
  const [rows, setRows] = useState<KinerjaRow[]>(() =>
    loadKinerjaRows(tahunFilter, versiFilter)
  );

  useEffect(() => {
    setRows(loadKinerjaRows(tahunFilter, versiFilter));
  }, [tahunFilter, versiFilter]);

  const handleChange = (idx: number, field: keyof KinerjaRow, value: string) => {
    setRows((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], [field]: value };
      saveKinerjaRows(tahunFilter, versiFilter, next);
      return next;
    });
  };

  const handleSave = () => {
    saveKinerjaRows(tahunFilter, versiFilter, rows);
    toast.success('Data Kinerja IKU berhasil disimpan!');
  };

  const handleReset = () => {
    if (!window.confirm('Reset tabel Kinerja ke template default (4 Sasaran, 16 IKU)?')) return;
    const fresh = DEFAULT_KINERJA_ROWS.map((r) => ({ ...r }));
    setRows(fresh);
    saveKinerjaRows(tahunFilter, versiFilter, fresh);
    toast.success('Tabel Kinerja dikembalikan ke template default.');
  };

  const filledCount = rows.filter(
    (r) => r.target_2026.trim() || r.prognosis_2026.trim() || r.target_2027.trim()
  ).length;

  return (
    <Card className="rounded-2xl border-gray-200/80 shadow-xs overflow-hidden">
      <CardHeader className="bg-gray-50/60 p-4 sm:p-5 border-b border-gray-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <CardTitle className="text-sm sm:text-base font-black text-gray-900 flex items-center gap-2">
              <Target size={18} className="text-indigo-600" />
              <span>Kinerja (Indikator Kinerja Utama PTN-BH)</span>
            </CardTitle>
            <Badge
              variant="outline"
              className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px] font-bold"
            >
              <CheckCircle2 size={11} className="mr-1" />
              {filledCount}/{rows.length} Terisi • Auto-Save
            </Badge>
          </div>
          <CardDescription className="text-xs text-gray-600 font-medium mt-1">
            Sasaran, Indikator Kinerja Utama (IKU), Satuan, Target 2026, Prognosis Realisasi s.d Desember 2026, dan Target 2027
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleReset}
            className="h-8 px-3 rounded-xl text-xs font-bold border-amber-200 bg-amber-50/60 text-amber-800 hover:bg-amber-100 gap-1.5 cursor-pointer"
          >
            <RotateCcw size={13} />
            <span>Reset Template</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleSave}
            className="h-8 px-3.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5 cursor-pointer"
          >
            <Save size={13} />
            <span>Simpan</span>
          </Button>
        </div>
      </CardHeader>

      <CardContent className="p-0 overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-800 text-white text-[11px] font-black">
              <th className="py-3 px-2.5 text-center border border-slate-700 w-12">No</th>
              <th className="py-3 px-3 border border-slate-700 w-44">Sasaran</th>
              <th colSpan={2} className="py-3 px-3 text-center border border-slate-700 min-w-[320px]">
                Indikator Kinerja Utama
              </th>
              <th className="py-3 px-2.5 text-center border border-slate-700 w-24">Satuan</th>
              <th className="py-3 px-2.5 text-center border border-slate-700 w-28">Target 2026</th>
              <th className="py-3 px-2.5 text-center border border-slate-700 w-36">
                Prognosis Realisasi s.d Desember 2026
              </th>
              <th className="py-3 px-2.5 text-center border border-slate-700 w-28">Target 2027</th>
            </tr>
            <tr className="bg-slate-100 text-slate-600 text-[10px] font-bold text-center">
              <th className="py-1.5 px-2 border border-gray-200">(1)</th>
              <th className="py-1.5 px-2 border border-gray-200">(2)</th>
              <th className="py-1.5 px-2 border border-gray-200 w-12">(3)</th>
              <th className="py-1.5 px-2 border border-gray-200">(4)</th>
              <th className="py-1.5 px-2 border border-gray-200">(5)</th>
              <th className="py-1.5 px-2 border border-gray-200">(6)</th>
              <th className="py-1.5 px-2 border border-gray-200">(7)</th>
              <th className="py-1.5 px-2 border border-gray-200">(8)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {rows.map((row, idx) => (
              <tr key={`${row.no_sasaran}-${row.no_iku}-${idx}`} className="hover:bg-slate-50/70 align-top">
                <td className="p-2 border border-gray-200 text-center font-mono font-bold text-gray-800">
                  {row.no_sasaran}
                </td>
                <td className="p-2 border border-gray-200 font-bold text-gray-900">
                  {row.sasaran}
                </td>
                <td className="p-2 border border-gray-200 text-center font-mono font-bold text-indigo-700 w-12">
                  {row.no_iku}
                </td>
                <td className="p-2 border border-gray-200 text-gray-800 leading-relaxed">
                  {row.iku}
                </td>
                <td className="p-2 border border-gray-200 text-center">
                  <input
                    type="text"
                    value={row.satuan}
                    onChange={(e) => handleChange(idx, 'satuan', e.target.value)}
                    className="w-full text-center text-xs font-semibold text-gray-700 bg-transparent border border-transparent focus:border-indigo-400 focus:bg-white rounded-md py-1 outline-none"
                  />
                </td>
                <td className="p-2 border border-gray-200">
                  <input
                    type="text"
                    value={row.target_2026}
                    onChange={(e) => handleChange(idx, 'target_2026', e.target.value)}
                    placeholder="-"
                    className="w-full text-center font-mono text-xs font-bold text-gray-900 bg-slate-50/70 border border-gray-200 focus:border-indigo-400 focus:bg-white rounded-lg py-1.5 px-2 outline-none"
                  />
                </td>
                <td className="p-2 border border-gray-200">
                  <input
                    type="text"
                    value={row.prognosis_2026}
                    onChange={(e) => handleChange(idx, 'prognosis_2026', e.target.value)}
                    placeholder="-"
                    className="w-full text-center font-mono text-xs font-bold text-gray-900 bg-slate-50/70 border border-gray-200 focus:border-indigo-400 focus:bg-white rounded-lg py-1.5 px-2 outline-none"
                  />
                </td>
                <td className="p-2 border border-gray-200">
                  <input
                    type="text"
                    value={row.target_2027}
                    onChange={(e) => handleChange(idx, 'target_2027', e.target.value)}
                    placeholder="-"
                    className="w-full text-center font-mono text-xs font-bold text-indigo-700 bg-indigo-50/40 border border-indigo-200 focus:border-indigo-500 focus:bg-white rounded-lg py-1.5 px-2 outline-none"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
