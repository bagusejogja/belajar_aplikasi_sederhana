"use client";

import React, { useState, useEffect, useRef } from 'react';
import { ShieldAlert, Save, RotateCcw, Plus, Trash2, CheckCircle2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import toast from 'react-hot-toast';
import {
  KajianRisikoRow,
  DEFAULT_KAJIAN_RISIKO_ROWS,
  hasKajianRisikoFilled,
  loadKajianRisikoRows,
  saveKajianRisikoRows,
} from '@/lib/rka/kajianRisikoData';

interface KajianRisikoRkaViewProps {
  tahunFilter: string;
  versiFilter: string;
}

export default function KajianRisikoRkaView({
  tahunFilter,
  versiFilter,
}: KajianRisikoRkaViewProps) {
  const [rows, setRows] = useState<KajianRisikoRow[]>(() =>
    loadKajianRisikoRows(tahunFilter, versiFilter)
  );
  const [hasUnsaved, setHasUnsaved] = useState(false);
  const [savingDb, setSavingDb] = useState(false);
  const [dbSynced, setDbSynced] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const persistToSupabase = async (rowsToSave: KajianRisikoRow[], silent = true) => {
    setSavingDb(true);
    try {
      const tahunNum = Number(tahunFilter) || 2027;
      const versiKey = (versiFilter || 'v1').toLowerCase();
      const payloadRows = rowsToSave.map((r, idx) => ({
        tahun: tahunNum,
        jenis: 'kajian_risiko',
        kategori: 'kajian_risiko',
        sheet_no: 'kajian_risiko',
        kode_pos: String(r.no || idx + 1).trim() || String(idx + 1),
        nama_pos: String(r.iku || '').slice(0, 250),
        sub_pos: '',
        sumber_dana: versiKey,
        nilai: idx + 1,
        keterangan: JSON.stringify({
          iku: r.iku || '',
          uraian_risiko: r.uraian_risiko || '',
          level_risiko: r.level_risiko || '',
          rencana_penanganan: r.rencana_penanganan || '',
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
        setHasUnsaved(false);
        if (!silent) toast.success('Data Kajian Risiko berhasil disimpan ke database!');
      } else {
        if (!silent) toast.error('Gagal menyimpan ke database: ' + (json?.error || `HTTP ${res.status}`));
      }
    } catch (err: any) {
      if (!silent) toast.error('Gagal menyimpan ke database: ' + (err?.message || 'Koneksi terputus'));
    } finally {
      setSavingDb(false);
    }
  };

  useEffect(() => {
    const localRows = loadKajianRisikoRows(tahunFilter, versiFilter);
    setRows(localRows);
    setHasUnsaved(false);

    // Sinkronisasi dari Supabase (Single Source of Truth lintas refresh, lintas versi, lintas localhost/live)
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/rka/realisasi-tahunan?sheet_no=kajian_risiko&tahun=${encodeURIComponent(tahunFilter)}`);
        const json = await res.json();
        if (cancelled || !json?.success || !Array.isArray(json.data)) return;
        const dbAll = json.data;
        if (dbAll.length === 0) return;

        const versiKey = (versiFilter || 'v1').toLowerCase();
        // Prioritaskan versi aktif; jika belum ada ambil versi terbaru yang terisi di DB
        let dbMatched = dbAll.filter((r: any) => String(r.sumber_dana || '').toLowerCase() === versiKey);
        if (dbMatched.length === 0) {
          const versionsInDb = Array.from(new Set(dbAll.map((r: any) => String(r.sumber_dana || '').toLowerCase()))).sort().reverse();
          if (versionsInDb.length > 0) {
            dbMatched = dbAll.filter((r: any) => String(r.sumber_dana || '').toLowerCase() === versionsInDb[0]);
          }
        }
        if (dbMatched.length === 0) return;

        // Deduplikasi per kode_pos (ambil id terbesar jika sempat ada duplikat)
        const dedupMap = new Map<string, any>();
        dbMatched.forEach((r: any) => {
          const k = String(r.kode_pos || '').trim();
          const prev = dedupMap.get(k);
          if (!prev || (Number(r.id) || 0) > (Number(prev.id) || 0)) {
            dedupMap.set(k, r);
          }
        });

        const parsedDbRows: KajianRisikoRow[] = Array.from(dedupMap.values())
          .sort((a: any, b: any) => (Number(a.nilai) || 0) - (Number(b.nilai) || 0))
          .map((r: any) => {
            let extra: any = {};
            try {
              extra = r.keterangan ? JSON.parse(r.keterangan) : {};
            } catch {}
            return {
              no: String(r.kode_pos || ''),
              iku: String(extra.iku || r.nama_pos || ''),
              uraian_risiko: String(extra.uraian_risiko || ''),
              level_risiko: (extra.level_risiko || r.sub_pos || '') as KajianRisikoRow['level_risiko'],
              rencana_penanganan: String(extra.rencana_penanganan || ''),
            };
          });

        if (hasKajianRisikoFilled(parsedDbRows)) {
          setRows(parsedDbRows);
          saveKajianRisikoRows(tahunFilter, versiFilter, parsedDbRows);
          setDbSynced(true);
        }
      } catch {}
    })();

    return () => {
      cancelled = true;
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [tahunFilter, versiFilter]);

  const scheduleDbAutoSave = (nextRows: KajianRisikoRow[]) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      persistToSupabase(nextRows, true);
    }, 800);
  };

  const handleChange = (idx: number, field: keyof KajianRisikoRow, value: string) => {
    setRows((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], [field]: value };
      saveKajianRisikoRows(tahunFilter, versiFilter, next);
      scheduleDbAutoSave(next);
      return next;
    });
    setHasUnsaved(true);
  };

  const handleSave = () => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    saveKajianRisikoRows(tahunFilter, versiFilter, rows);
    persistToSupabase(rows, false);
  };

  const handleReset = () => {
    if (!window.confirm('Reset tabel Kajian Risiko ke template awal (16 IKU)?')) return;
    const fresh = DEFAULT_KAJIAN_RISIKO_ROWS.map((r) => ({ ...r }));
    setRows(fresh);
    saveKajianRisikoRows(tahunFilter, versiFilter, fresh);
    toast.success('Kajian Risiko dikembalikan ke template default.');
  };

  const handleAddRow = () => {
    setRows((prev) => {
      const next = [
        ...prev,
        {
          no: String(prev.length + 1),
          iku: '',
          uraian_risiko: '',
          level_risiko: '' as const,
          rencana_penanganan: '',
        },
      ];
      saveKajianRisikoRows(tahunFilter, versiFilter, next);
      return next;
    });
  };

  const handleRemoveRow = (idx: number) => {
    setRows((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      saveKajianRisikoRows(tahunFilter, versiFilter, next);
      return next;
    });
  };

  const filledCount = rows.filter(
    (r) => r.uraian_risiko.trim() || r.level_risiko || r.rencana_penanganan.trim()
  ).length;

  return (
    <Card className="rounded-2xl border-gray-200/80 shadow-xs overflow-hidden">
      <CardHeader className="bg-gray-50/60 p-4 sm:p-5 border-b border-gray-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <CardTitle className="text-sm sm:text-base font-black text-gray-900 flex items-center gap-2">
              <ShieldAlert size={18} className="text-indigo-600" />
              <span>Kajian Risiko</span>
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
            (Mengacu Permendikbud Nomor 66 Tahun 2015 tentang Manajemen Risiko di Lingkungan Kementerian Pendidikan dan Kebudayaan)
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleAddRow}
            className="h-8 px-3 rounded-xl text-xs font-bold border-indigo-200 bg-indigo-50/60 text-indigo-700 hover:bg-indigo-100 gap-1.5 cursor-pointer"
          >
            <Plus size={13} />
            <span>Tambah Baris</span>
          </Button>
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
            <span>{hasUnsaved ? 'Simpan*' : 'Simpan'}</span>
          </Button>
        </div>
      </CardHeader>

      <CardContent className="p-0 overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-800 text-white text-[11px] font-black">
              <th className="py-3 px-2.5 text-center border border-slate-700 w-14">No</th>
              <th className="py-3 px-3 border border-slate-700 min-w-[260px]">
                IKU (Rincian IKU menyesuaikan Perjanjian Kinerja antara Pimpinan PTN dan Dirjen Dikti)
              </th>
              <th className="py-3 px-3 border border-slate-700 min-w-[220px]">Uraian Risiko</th>
              <th className="py-3 px-3 text-center border border-slate-700 w-40">Level Risiko</th>
              <th className="py-3 px-3 border border-slate-700 min-w-[240px]">
                Rencana Penanganan Risiko
              </th>
              <th className="py-3 px-2 text-center border border-slate-700 w-10">Aksi</th>
            </tr>
            <tr className="bg-slate-100 text-slate-600 text-[10px] font-bold text-center">
              <th className="py-1.5 px-2 border border-gray-200">(1)</th>
              <th className="py-1.5 px-2 border border-gray-200">(2)</th>
              <th className="py-1.5 px-2 border border-gray-200">(3)</th>
              <th className="py-1.5 px-2 border border-gray-200">(4)</th>
              <th className="py-1.5 px-2 border border-gray-200">(5)</th>
              <th className="py-1.5 px-2 border border-gray-200"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {rows.map((row, idx) => (
              <tr key={`${row.no}-${idx}`} className="hover:bg-slate-50/70 align-top">
                <td className="p-2 border border-gray-200 text-center">
                  <input
                    type="text"
                    value={row.no}
                    onChange={(e) => handleChange(idx, 'no', e.target.value)}
                    className="w-12 text-center font-mono font-bold text-gray-800 bg-transparent border border-transparent focus:border-indigo-400 focus:bg-white rounded-md py-1 outline-none"
                  />
                </td>
                <td className="p-2 border border-gray-200">
                  <textarea
                    value={row.iku}
                    onChange={(e) => handleChange(idx, 'iku', e.target.value)}
                    rows={3}
                    className="w-full text-xs font-medium text-gray-800 bg-transparent border border-transparent focus:border-indigo-400 focus:bg-white rounded-lg p-1.5 outline-none resize-y leading-relaxed"
                  />
                </td>
                <td className="p-2 border border-gray-200">
                  <textarea
                    value={row.uraian_risiko}
                    onChange={(e) => handleChange(idx, 'uraian_risiko', e.target.value)}
                    rows={3}
                    placeholder="Isi uraian risiko..."
                    className="w-full text-xs text-gray-800 bg-slate-50/70 border border-gray-200 focus:border-indigo-400 focus:bg-white rounded-lg p-2 outline-none resize-y leading-relaxed"
                  />
                </td>
                <td className="p-2 border border-gray-200 text-center">
                  <select
                    value={row.level_risiko}
                    onChange={(e) => handleChange(idx, 'level_risiko', e.target.value)}
                    className={`w-full h-9 px-2 rounded-lg border text-xs font-bold outline-none cursor-pointer ${
                      row.level_risiko === 'Tinggi'
                        ? 'bg-rose-50 text-rose-700 border-rose-300'
                        : row.level_risiko === 'Sedang'
                        ? 'bg-amber-50 text-amber-800 border-amber-300'
                        : row.level_risiko === 'Rendah'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                        : 'bg-white text-gray-600 border-gray-200'
                    }`}
                  >
                    <option value="">(Rendah/Sedang/Tinggi)</option>
                    <option value="Rendah">Rendah</option>
                    <option value="Sedang">Sedang</option>
                    <option value="Tinggi">Tinggi</option>
                  </select>
                </td>
                <td className="p-2 border border-gray-200">
                  <textarea
                    value={row.rencana_penanganan}
                    onChange={(e) => handleChange(idx, 'rencana_penanganan', e.target.value)}
                    rows={3}
                    placeholder="Isi rencana penanganan risiko..."
                    className="w-full text-xs text-gray-800 bg-slate-50/70 border border-gray-200 focus:border-indigo-400 focus:bg-white rounded-lg p-2 outline-none resize-y leading-relaxed"
                  />
                </td>
                <td className="p-2 border border-gray-200 text-center">
                  <button
                    type="button"
                    onClick={() => handleRemoveRow(idx)}
                    className="p-1.5 text-rose-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                    title="Hapus baris"
                  >
                    <Trash2 size={14} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
