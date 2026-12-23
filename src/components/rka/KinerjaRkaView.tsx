"use client";

import React, { useState, useEffect, useRef } from 'react';
import { Target, Save, RotateCcw, CheckCircle2, Cloud, Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import toast from 'react-hot-toast';
import {
  KinerjaRow,
  DEFAULT_KINERJA_ROWS,
  hasKinerjaFilled,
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
  const [savingDb, setSavingDb] = useState(false);
  const [dbSynced, setDbSynced] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const persistToSupabase = async (rowsToSave: KinerjaRow[], silent = true) => {
    setSavingDb(true);
    try {
      const tahunNum = Number(tahunFilter) || 2027;
      const versiKey = (versiFilter || 'v1').toLowerCase();
      const payloadRows = rowsToSave.map((r, idx) => ({
        tahun: tahunNum,
        jenis: 'kinerja',
        kategori: 'kinerja',
        sheet_no: 'kinerja',
        kode_pos: `iku_${idx + 1}`,
        nama_pos: String(r.iku || '').slice(0, 250),
        sub_pos: String(r.no_iku || ''),
        sumber_dana: versiKey,
        nilai: idx + 1,
        keterangan: JSON.stringify({
          no_sasaran: r.no_sasaran || '',
          sasaran: r.sasaran || '',
          no_iku: r.no_iku || '',
          iku: r.iku || '',
          satuan: r.satuan || '',
          target_2026: r.target_2026 || '',
          prognosis_2026: r.prognosis_2026 || '',
          target_2027: r.target_2027 || '',
        }),
      }));
      const res = await fetch('/api/rka/realisasi-tahunan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bulk: true, rows: payloadRows }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setDbSynced(true);
        if (!silent) toast.success('Data Kinerja IKU berhasil disimpan ke database!');
      } else if (!silent) {
        toast.error('Gagal menyimpan ke database: ' + (json?.error || `HTTP ${res.status}`));
      }
    } catch (err: any) {
      if (!silent) toast.error('Gagal menyimpan ke database: ' + (err?.message || 'Koneksi terputus'));
    } finally {
      setSavingDb(false);
    }
  };

  useEffect(() => {
    const localRows = loadKinerjaRows(tahunFilter, versiFilter);
    setRows(localRows);

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/rka/realisasi-tahunan?sheet_no=kinerja&tahun=${encodeURIComponent(tahunFilter)}`);
        const json = await res.json();
        if (cancelled || !json?.success || !Array.isArray(json.data)) return;
        const dbAll = json.data;

        if (dbAll.length === 0) {
          // Jika DB masih kosong tapi localStorage terisi (mis. data lama di live), otomatis backup ke Supabase!
          if (hasKinerjaFilled(localRows)) {
            persistToSupabase(localRows, true);
          }
          return;
        }

        const versiKey = (versiFilter || 'v1').toLowerCase();
        let dbMatched = dbAll.filter((r: any) => String(r.sumber_dana || '').toLowerCase() === versiKey);
        if (dbMatched.length === 0) {
          const versionsInDb = Array.from(new Set(dbAll.map((r: any) => String(r.sumber_dana || '').toLowerCase()))).sort().reverse();
          if (versionsInDb.length > 0) {
            dbMatched = dbAll.filter((r: any) => String(r.sumber_dana || '').toLowerCase() === versionsInDb[0]);
          }
        }
        if (dbMatched.length === 0) return;

        const dedupMap = new Map<string, any>();
        dbMatched.forEach((r: any) => {
          const k = String(r.kode_pos || '').trim();
          const prev = dedupMap.get(k);
          if (!prev || (Number(r.id) || 0) > (Number(prev.id) || 0)) {
            dedupMap.set(k, r);
          }
        });

        const parsedDbRows: KinerjaRow[] = Array.from(dedupMap.values())
          .sort((a: any, b: any) => (Number(a.nilai) || 0) - (Number(b.nilai) || 0))
          .map((r: any, idx: number) => {
            let extra: any = {};
            try {
              extra = r.keterangan ? JSON.parse(r.keterangan) : {};
            } catch {}
            const def = DEFAULT_KINERJA_ROWS[idx] || DEFAULT_KINERJA_ROWS[0];
            return {
              no_sasaran: extra.no_sasaran ?? def?.no_sasaran ?? '',
              sasaran: extra.sasaran ?? def?.sasaran ?? '',
              no_iku: extra.no_iku ?? r.sub_pos ?? def?.no_iku ?? '',
              iku: extra.iku || r.nama_pos || def?.iku || '',
              satuan: extra.satuan ?? def?.satuan ?? '',
              target_2026: String(extra.target_2026 ?? ''),
              prognosis_2026: String(extra.prognosis_2026 ?? ''),
              target_2027: String(extra.target_2027 ?? ''),
            };
          });

        if (hasKinerjaFilled(parsedDbRows)) {
          setRows(parsedDbRows);
          saveKinerjaRows(tahunFilter, versiFilter, parsedDbRows);
          setDbSynced(true);
        } else if (hasKinerjaFilled(localRows)) {
          persistToSupabase(localRows, true);
        }
      } catch {}
    })();

    return () => {
      cancelled = true;
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [tahunFilter, versiFilter]);

  const scheduleDbAutoSave = (nextRows: KinerjaRow[]) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      persistToSupabase(nextRows, true);
    }, 800);
  };

  const handleChange = (idx: number, field: keyof KinerjaRow, value: string) => {
    setRows((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], [field]: value };
      saveKinerjaRows(tahunFilter, versiFilter, next);
      scheduleDbAutoSave(next);
      return next;
    });
  };

  const handleSave = () => {
    saveKinerjaRows(tahunFilter, versiFilter, rows);
    persistToSupabase(rows, false);
  };

  const handleReset = () => {
    if (!window.confirm('Reset tabel Kinerja ke template default (4 Sasaran, 16 IKU)?')) return;
    const fresh = DEFAULT_KINERJA_ROWS.map((r) => ({ ...r }));
    setRows(fresh);
    saveKinerjaRows(tahunFilter, versiFilter, fresh);
    persistToSupabase(fresh, true);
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
            <Badge
              variant="outline"
              className={`text-[10px] font-bold ${
                savingDb
                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                  : dbSynced
                    ? 'bg-sky-50 text-sky-700 border-sky-200'
                    : 'bg-slate-50 text-slate-600 border-slate-200'
              }`}
            >
              {savingDb ? (
                <>
                  <Loader2 size={10} className="mr-1 animate-spin" />
                  Menyimpan DB...
                </>
              ) : (
                <>
                  <Cloud size={10} className="mr-1" />
                  {dbSynced ? 'Sinkron Cloud DB' : 'Siap Sinkron DB'}
                </>
              )}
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
