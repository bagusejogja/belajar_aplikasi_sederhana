"use client";

import React, { useMemo, useState, useEffect } from 'react';
import {
  Scissors, ShieldCheck, Layers, Building2, Download,
  CopyPlus, RefreshCw, CheckCircle2, Search, X, ListChecks, ArrowRight, ArrowLeft
} from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import * as XLSX from 'xlsx';
import toast from 'react-hot-toast';
import {
  DEFAULT_EFISIENSI_CONFIG,
  EfisiensiConfig,
  evaluateRowEfisiensi,
  isDefaultProtectedAccount,
  normalizeAkunKey,
  normalizeSumberDanaKey,
} from '@/lib/rka/efisiensiHelper';

interface EfisiensiSimulatorModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dataList: any[];
  tahunFilter: string;
  versiFilter: string;
  modeLaporan: string;
  existingVersions: { kode_versi: string; nama_versi: string }[];
  formatRp: (val: number) => string;
  onClonedSuccess: (newVersiKode: string) => void;
}

export default function EfisiensiSimulatorModal({
  open,
  onOpenChange,
  dataList,
  tahunFilter,
  versiFilter,
  modeLaporan,
  existingVersions,
  formatRp,
  onClonedSuccess,
}: EfisiensiSimulatorModalProps) {
  const [config, setConfig] = useState<EfisiensiConfig>(DEFAULT_EFISIENSI_CONFIG);
  const [activeStep, setActiveStep] = useState<1 | 2>(1);
  const [accountQuery, setAccountQuery] = useState('');
  const [accountStatusFilter, setAccountStatusFilter] = useState<'all' | 'protected' | 'affected'>('all');
  const [previewTab, setPreviewTab] = useState<'akun' | 'group' | 'unit'>('akun');
  const [previewQuery, setPreviewQuery] = useState('');
  const [cloning, setCloning] = useState(false);

  // Fetch SELURUH data mentah versi aktif (tanpa filter only_classified / unit) agar simulasi 100% sesuai DB yang akan dikloning
  const [fullVersionRows, setFullVersionRows] = useState<any[] | null>(null);
  const [loadingFullRows, setLoadingFullRows] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoadingFullRows(true);
    fetch(`/api/rka/pengeluaran?tahun=${encodeURIComponent(tahunFilter)}&versi=${encodeURIComponent(versiFilter)}`)
      .then(res => res.json())
      .then(json => {
        if (!cancelled && json.success && Array.isArray(json.data)) {
          setFullVersionRows(json.data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingFullRows(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, tahunFilter, versiFilter]);

  const workingRows = fullVersionRows !== null ? fullVersionRows : (dataList || []);

  // Kumpulkan seluruh daftar unik akun_detail dan sumber_dana_nama dari workingRows (seluruh baris versi aktif)
  const allAccounts = useMemo(() => {
    const map = new Map<string, { akun: string; count: number; total: number }>();
    workingRows.forEach(row => {
      const akun = normalizeAkunKey(row);
      const cur = map.get(akun) || { akun, count: 0, total: 0 };
      cur.count += 1;
      cur.total += Number(row?.anggaran) || 0;
      map.set(akun, cur);
    });
    return Array.from(map.values()).sort((a, b) => a.akun.localeCompare(b.akun));
  }, [workingRows]);

  const allSumberDana = useMemo(() => {
    const map = new Map<string, { nama: string; count: number; total: number }>();
    workingRows.forEach(row => {
      const nama = normalizeSumberDanaKey(row);
      const cur = map.get(nama) || { nama, count: 0, total: 0 };
      cur.count += 1;
      cur.total += Number(row?.anggaran) || 0;
      map.set(nama, cur);
    });
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [workingRows]);

  // Saran otomatis kode versi berikutnya (misal v4 jika v3 sudah ada)
  const suggestedNextKode = useMemo(() => {
    const existingSet = new Set((existingVersions || []).map(v => String(v.kode_versi).toLowerCase()));
    for (let n = 4; n <= 30; n++) {
      const candidate = `v${n}`;
      if (!existingSet.has(candidate)) return candidate;
    }
    return `v_${Date.now().toString().slice(-4)}`;
  }, [existingVersions]);

  const [targetKode, setTargetKode] = useState(suggestedNextKode);
  const [targetNama, setTargetNama] = useState(`${suggestedNextKode} - Efisiensi 5% (Pengecualian Per Akun)`);
  const [targetCatatan, setTargetCatatan] = useState('');

  // Saat modal pertama kali dibuka, otomatis reset ke Step 1 & centang preset awal
  useEffect(() => {
    if (open) {
      setActiveStep(1);
      setTargetKode(suggestedNextKode);
      setTargetNama(`${suggestedNextKode} - Efisiensi ${config.persenEfisiensi}% (Per Akun)`);
      if (config.excludedAccounts.length === 0 && allAccounts.length > 0) {
        const defaultProtected = allAccounts
          .filter(a => isDefaultProtectedAccount(a.akun))
          .map(a => a.akun);
        setConfig(prev => ({ ...prev, excludedAccounts: defaultProtected }));
      }
    }
  }, [open, suggestedNextKode, allAccounts]);

  const excludedSet = useMemo(() => {
    return new Set((config.excludedAccounts || []).map(a => a.trim().toLowerCase()));
  }, [config.excludedAccounts]);

  const excludedSumberDanaSet = useMemo(() => {
    return new Set((config.excludedSumberDana || []).map(s => s.trim().toLowerCase()));
  }, [config.excludedSumberDana]);

  const toggleSumberDana = (nama: string) => {
    const lower = nama.trim().toLowerCase();
    setConfig(prev => {
      const exists = (prev.excludedSumberDana || []).some(s => s.trim().toLowerCase() === lower);
      return {
        ...prev,
        excludedSumberDana: exists
          ? (prev.excludedSumberDana || []).filter(s => s.trim().toLowerCase() !== lower)
          : [...(prev.excludedSumberDana || []), nama],
      };
    });
  };

  const toggleAccount = (akunName: string) => {
    const lower = akunName.trim().toLowerCase();
    setConfig(prev => {
      const exists = prev.excludedAccounts.some(a => a.trim().toLowerCase() === lower);
      return {
        ...prev,
        excludedAccounts: exists
          ? prev.excludedAccounts.filter(a => a.trim().toLowerCase() !== lower)
          : [...prev.excludedAccounts, akunName],
      };
    });
  };

  // Helper mencocokkan akun berdasarkan preset
  const getPresetAccounts = (preset: 'mak51' | 'gaji_tunj' | 'modal55'): string[] => {
    return allAccounts
      .filter(a => {
        const l = a.akun.toLowerCase();
        if (preset === 'mak51') return l.startsWith('51') || l.includes('gaji') || l.includes('tunjangan') || l.includes('honor') || l.includes('insentif');
        if (preset === 'gaji_tunj') return l.includes('gaji') || l.includes('tunjangan');
        if (preset === 'modal55') return l.startsWith('55') || l.includes('modal');
        return false;
      })
      .map(a => a.akun);
  };

  // Cek apakah semua akun dalam suatu preset saat ini sudah tercentang
  const isPresetActive = (preset: 'mak51' | 'gaji_tunj' | 'modal55'): boolean => {
    const matched = getPresetAccounts(preset);
    if (matched.length === 0) return false;
    return matched.every(name => excludedSet.has(name.toLowerCase()));
  };

  // Toggle preset: jika sudah semua tercentang -> uncentang; jika belum -> centang semua akun preset
  const togglePreset = (preset: 'mak51' | 'gaji_tunj' | 'modal55') => {
    const matched = getPresetAccounts(preset);
    if (matched.length === 0) return;
    const matchedLower = new Set(matched.map(m => m.toLowerCase()));
    const currentlyAllChecked = matched.every(m => excludedSet.has(m.toLowerCase()));

    setConfig(prev => {
      if (currentlyAllChecked) {
        return {
          ...prev,
          excludedAccounts: prev.excludedAccounts.filter(a => !matchedLower.has(a.trim().toLowerCase())),
        };
      }
      const merged = new Set([...prev.excludedAccounts, ...matched]);
      return { ...prev, excludedAccounts: Array.from(merged) };
    });
  };

  // Toggle Centang Semua / Hapus Semua untuk daftar akun yang sedang tampil (hasil filter pencarian)
  const toggleAllFilteredAccounts = () => {
    const targetList = filteredAccountChecklist.map(a => a.akun);
    if (targetList.length === 0) return;
    const targetLower = new Set(targetList.map(a => a.toLowerCase()));
    const allChecked = targetList.every(a => excludedSet.has(a.toLowerCase()));

    setConfig(prev => {
      if (allChecked) {
        return {
          ...prev,
          excludedAccounts: prev.excludedAccounts.filter(a => !targetLower.has(a.trim().toLowerCase())),
        };
      }
      const merged = new Set([...prev.excludedAccounts, ...targetList]);
      return { ...prev, excludedAccounts: Array.from(merged) };
    });
  };

  // Toggle Centang Semua / Hapus Semua untuk seluruh Sumber Dana
  const toggleAllSumberDana = () => {
    if (allSumberDana.length === 0) return;
    const allChecked = allSumberDana.every(sd => excludedSumberDanaSet.has(sd.nama.toLowerCase()));
    setConfig(prev => ({
      ...prev,
      excludedSumberDana: allChecked ? [] : allSumberDana.map(sd => sd.nama),
    }));
  };

  const filteredAccountChecklist = useMemo(() => {
    const q = accountQuery.trim().toLowerCase();
    return allAccounts.filter(a => {
      if (q && !a.akun.toLowerCase().includes(q)) return false;
      const isChecked = excludedSet.has(a.akun.toLowerCase());
      if (accountStatusFilter === 'protected' && !isChecked) return false;
      if (accountStatusFilter === 'affected' && isChecked) return false;
      return true;
    });
  }, [allAccounts, accountQuery, accountStatusFilter, excludedSet]);

  const protectedAccountCount = useMemo(
    () => allAccounts.filter(a => excludedSet.has(a.akun.toLowerCase())).length,
    [allAccounts, excludedSet]
  );
  const affectedAccountCount = allAccounts.length - protectedAccountCount;

  // Evaluasi real-time di level baris
  const simulation = useMemo(() => {
    let totalSebelum = 0;
    let totalSesudah = 0;
    let totalDikecualikan = 0;
    let affectedCount = 0;
    let protectedCount = 0;

    type AggRow = { name: string; totalRows: number; affectedRows: number; sebelum: number; efisiensi: number; sesudah: number };
    const akunMap = new Map<string, AggRow>();
    const groupMap = new Map<string, AggRow>();
    const unitMap = new Map<string, AggRow>();

    const isProposal = (modeLaporan || '').toLowerCase().includes('proposal');

    workingRows.forEach(row => {
      const ev = evaluateRowEfisiensi(row, config, excludedSet, excludedSumberDanaSet);
      totalSebelum += ev.originalAnggaran;
      totalSesudah += ev.newAnggaran;
      if (ev.affected) affectedCount++;
      else {
        protectedCount++;
        totalDikecualikan += ev.originalAnggaran;
      }

      const akunName = normalizeAkunKey(row);
      const grpName = isProposal
        ? String(row?.tags?.['proposal rkat'] || row?.identifikasi_lain || row?.kategori_belanja || '(Belum Terpetakan)').trim()
        : String(row?.laporan_kementerian || row?.tags?.['RKA Kementrian'] || '(Belum Terpetakan)').trim();
      const uName = String(row?.unit || 'Tanpa Unit').trim();

      const addTo = (map: Map<string, AggRow>, key: string) => {
        const cur = map.get(key) || { name: key, totalRows: 0, affectedRows: 0, sebelum: 0, efisiensi: 0, sesudah: 0 };
        cur.totalRows += 1;
        if (ev.affected) cur.affectedRows += 1;
        cur.sebelum += ev.originalAnggaran;
        cur.efisiensi += ev.efisiensiNominal;
        cur.sesudah += ev.newAnggaran;
        map.set(key, cur);
      };

      addTo(akunMap, akunName);
      addTo(groupMap, grpName);
      addTo(unitMap, uName);
    });

    return {
      totalRows: workingRows.length,
      affectedCount,
      protectedCount,
      totalSebelum,
      totalDikecualikan,
      totalEfisiensi: totalSebelum - totalSesudah,
      totalSesudah,
      accounts: Array.from(akunMap.values()).sort((a, b) => a.name.localeCompare(b.name)),
      accountStatsMap: akunMap,
      groups: Array.from(groupMap.values()).sort((a, b) => a.name.localeCompare(b.name)),
      units: Array.from(unitMap.values()).sort((a, b) => b.efisiensi - a.efisiensi),
    };
  }, [workingRows, config, excludedSet, excludedSumberDanaSet, modeLaporan]);

  const activePreviewRows = useMemo(() => {
    const src =
      previewTab === 'akun' ? simulation.accounts :
      previewTab === 'group' ? simulation.groups :
      simulation.units;
    const q = previewQuery.trim().toLowerCase();
    if (!q) return src;
    return src.filter(r => r.name.toLowerCase().includes(q));
  }, [simulation, previewTab, previewQuery]);

  const handleExportPreviewExcel = () => {
    const wb = XLSX.utils.book_new();
    const mapToSheet = (rows: typeof simulation.accounts, colLabel: string) => {
      const mapped = rows.map((r, i) => ({
        No: i + 1,
        [colLabel]: r.name,
        'Total Baris': r.totalRows,
        'Baris Kena Efisiensi': r.affectedRows,
        Status: r.affectedRows === 0 ? 'Dikecualikan (0%)' : `Efisiensi -${config.persenEfisiensi}%`,
        [`Pagu Awal (${versiFilter})`]: r.sebelum,
        [`Potongan (-${config.persenEfisiensi}%)`]: -r.efisiensi,
        'Pagu Akhir (Simulasi)': r.sesudah,
      }));
      mapped.push({
        No: mapped.length + 1,
        [colLabel]: 'TOTAL KESELURUHAN',
        'Total Baris': simulation.totalRows,
        'Baris Kena Efisiensi': simulation.affectedCount,
        Status: '-',
        [`Pagu Awal (${versiFilter})`]: simulation.totalSebelum,
        [`Potongan (-${config.persenEfisiensi}%)`]: -simulation.totalEfisiensi,
        'Pagu Akhir (Simulasi)': simulation.totalSesudah,
      });
      return XLSX.utils.json_to_sheet(mapped);
    };

    XLSX.utils.book_append_sheet(wb, mapToSheet(simulation.accounts, 'Akun Belanja (MAK)'), 'Per Akun');
    XLSX.utils.book_append_sheet(wb, mapToSheet(simulation.groups, 'Kelompok Laporan'), 'Per Kelompok');
    XLSX.utils.book_append_sheet(wb, mapToSheet(simulation.units, 'Unit Kerja'), 'Per Unit Kerja');
    XLSX.writeFile(wb, `Simulasi_Efisiensi_${config.persenEfisiensi}pct_${versiFilter}_TA${tahunFilter}.xlsx`);
    toast.success('Preview simulasi efisiensi (3 Sheet) berhasil diexport ke Excel!');
  };

  const handleCloneVersion = async () => {
    if (!targetKode.trim() || !targetNama.trim()) {
      toast.error('Kode versi dan nama versi target wajib diisi.');
      return;
    }
    setCloning(true);
    const toastId = toast.loading(
      `Mengkloning ${versiFilter} → ${targetKode} dengan efisiensi ${config.persenEfisiensi}% (${config.excludedAccounts.length} akun dikecualikan)...`
    );
    try {
      const res = await fetch('/api/rka/versi/efisiensi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source_versi: versiFilter,
          target_kode_versi: targetKode.trim().toLowerCase(),
          target_nama_versi: targetNama.trim(),
          tahun_anggaran: parseInt(tahunFilter) || 2027,
          keterangan: targetCatatan.trim(),
          config,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Gagal membuat versi efisiensi');
      }
      toast.success(
        `Versi ${json.summary.targetVersi} berhasil dibuat! (${json.summary.affectedRows.toLocaleString('id-ID')} baris dipotong ${config.persenEfisiensi}%, ${json.summary.protectedRows.toLocaleString('id-ID')} baris dilindungi)`,
        { id: toastId, duration: 5000 }
      );
      onOpenChange(false);
      onClonedSuccess(json.summary.targetVersi);
    } catch (err: any) {
      toast.error(err?.message || 'Terjadi kesalahan saat kloning versi', { id: toastId });
    } finally {
      setCloning(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-amber-50 text-amber-700 border border-amber-200">
                <Scissors size={18} />
              </div>
              <div>
                <DialogTitle className="text-base font-black text-slate-900">
                  Simulasi Efisiensi Per Akun &amp; Kloning Versi Baru
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 font-medium">
                  Sumber: <span className="font-bold text-indigo-700">{versiFilter}</span> (TA {tahunFilter} • Mode: <span className="font-bold">{modeLaporan}</span>) — Berlaku universal (RKA Kementerian &amp; Proposal RKAT). Versi sumber tidak berubah.
                </DialogDescription>
              </div>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="h-8 w-8 p-0 rounded-full text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X size={16} />
            </Button>
          </div>
        </DialogHeader>

        <div className="space-y-3.5 pt-1">
          {/* KPI RINGKASAN SIMULASI (SELALU TAMPIL DI ATAS) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="p-2.5 rounded-xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase">Pagu Awal ({versiFilter})</span>
                {loadingFullRows && <RefreshCw size={11} className="animate-spin text-indigo-500" />}
              </div>
              <div className="text-sm font-black font-mono text-slate-900 mt-0.5">
                Rp {formatRp(simulation.totalSebelum)}
              </div>
              <div className="text-[10px] text-slate-500">
                {loadingFullRows ? 'Memuat seluruh data versi...' : `${simulation.totalRows.toLocaleString('id-ID')} baris penuh`}
              </div>
            </div>

            <div className="p-2.5 rounded-xl border border-emerald-200 bg-emerald-50/50">
              <div className="text-[10px] font-bold text-emerald-700 uppercase">Dilindungi (0%)</div>
              <div className="text-sm font-black font-mono text-emerald-950 mt-0.5">
                Rp {formatRp(simulation.totalDikecualikan)}
              </div>
              <div className="text-[10px] text-emerald-700">{simulation.protectedCount.toLocaleString('id-ID')} baris utuh</div>
            </div>

            <div className="p-2.5 rounded-xl border border-rose-200 bg-rose-50/60">
              <div className="text-[10px] font-bold text-rose-700 uppercase">Penghematan (-{config.persenEfisiensi}%)</div>
              <div className="text-sm font-black font-mono text-rose-800 mt-0.5">
                -Rp {formatRp(simulation.totalEfisiensi)}
              </div>
              <div className="text-[10px] text-rose-700">{simulation.affectedCount.toLocaleString('id-ID')} baris kena</div>
            </div>

            <div className="p-2.5 rounded-xl border border-indigo-200 bg-indigo-50/60">
              <div className="text-[10px] font-bold text-indigo-700 uppercase">Pagu Akhir (Simulasi)</div>
              <div className="text-sm font-black font-mono text-indigo-950 mt-0.5">
                Rp {formatRp(simulation.totalSesudah)}
              </div>
              <div className="text-[10px] text-indigo-700">
                Turun {simulation.totalSebelum > 0 ? ((simulation.totalEfisiensi / simulation.totalSebelum) * 100).toFixed(2) : '0.00'}% total
              </div>
            </div>
          </div>

          {/* STEP TAB SWITCHER */}
          <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold">
            <button
              type="button"
              onClick={() => setActiveStep(1)}
              className={`flex-1 py-2 px-3 rounded-lg transition-all cursor-pointer flex items-center justify-center gap-2 ${
                activeStep === 1
                  ? 'bg-white text-indigo-700 shadow-xs font-black'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center ${
                activeStep === 1 ? 'bg-indigo-600 text-white' : 'bg-slate-300 text-slate-700'
              }`}>1</span>
              <span>Atur Filter &amp; Pengecualian</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveStep(2)}
              className={`flex-1 py-2 px-3 rounded-lg transition-all cursor-pointer flex items-center justify-center gap-2 ${
                activeStep === 2
                  ? 'bg-white text-indigo-700 shadow-xs font-black'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center ${
                activeStep === 2 ? 'bg-indigo-600 text-white' : 'bg-slate-300 text-slate-700'
              }`}>2</span>
              <span>Preview Dampak &amp; Kloning Versi ({targetKode})</span>
            </button>
          </div>

          {/* STEP 1: PANEL PENGATURAN % & CHECKLIST PENGECUALIAN PER SUMBER DANA & PER AKUN */}
          {activeStep === 1 && (
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ShieldCheck size={16} className="text-emerald-600" />
                <span className="text-xs font-black text-slate-800 uppercase tracking-wide">
                  Pengecualian Per Akun ({config.excludedAccounts.length} / {allAccounts.length} Akun Dilindungi)
                </span>
              </div>
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-slate-700">Persentase Efisiensi (%):</label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  step={0.5}
                  value={config.persenEfisiensi}
                  onChange={(e) => {
                    const p = Number(e.target.value) || 0;
                    setConfig(prev => ({ ...prev, persenEfisiensi: p }));
                    setTargetNama(`${targetKode} - Efisiensi ${p}% (Per Akun)`);
                  }}
                  className="w-24 h-8 text-right font-mono font-black text-xs bg-white border-amber-300"
                />
              </div>
            </div>

            {/* Pengecualian Per Sumber Dana (sumber_dana_nama) */}
            {allSumberDana.length > 0 && (
              <div className="space-y-1.5 pt-1 border-t border-slate-200/80">
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={allSumberDana.length > 0 && allSumberDana.every(sd => excludedSumberDanaSet.has(sd.nama.toLowerCase()))}
                      onChange={toggleAllSumberDana}
                      className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span className="text-[11px] font-black text-slate-700 uppercase tracking-wide">
                      Pengecualian Per Sumber Dana ({config.excludedSumberDana.length} / {allSumberDana.length} Dilindungi)
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={toggleAllSumberDana}
                    className="text-[10px] font-bold text-indigo-600 hover:underline cursor-pointer"
                  >
                    {allSumberDana.every(sd => excludedSumberDanaSet.has(sd.nama.toLowerCase())) ? 'Uncentang Semua' : 'Centang Semua'}
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 max-h-28 overflow-y-auto pr-0.5">
                  {allSumberDana.map((sd) => {
                    const checked = excludedSumberDanaSet.has(sd.nama.toLowerCase());
                    return (
                      <label
                        key={sd.nama}
                        className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] cursor-pointer select-none transition-colors ${
                          checked
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-bold'
                            : 'bg-white border-slate-200 text-slate-700 hover:border-indigo-300'
                        }`}
                        title={`${sd.nama} (${sd.count} baris — Rp ${formatRp(sd.total)})`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSumberDana(sd.nama)}
                            className="rounded border-slate-300 text-emerald-600 shrink-0"
                          />
                          <span className="truncate">{sd.nama}</span>
                        </div>
                        <span className="font-mono text-[10px] text-slate-500 shrink-0">
                          {sd.count} brs
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quick Preset (Toggle Centang/Uncentang) + Centang Semua + Search Akun */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200/80">
              <div className="flex flex-wrap items-center gap-1.5">
                <label className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:border-indigo-400 text-[11px] font-bold text-slate-800 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={
                      filteredAccountChecklist.length > 0 &&
                      filteredAccountChecklist.every(a => excludedSet.has(a.akun.toLowerCase()))
                    }
                    onChange={toggleAllFilteredAccounts}
                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>{accountQuery.trim() ? 'Centang Hasil Cari' : 'Centang Semua Akun'}</span>
                </label>

                <button
                  type="button"
                  onClick={() => togglePreset('mak51')}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition-all ${
                    isPresetActive('mak51')
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                      : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200'
                  }`}
                  title="Klik untuk centang / uncentang semua akun MAK 51* (Pegawai)"
                >
                  {isPresetActive('mak51') ? '✓ ' : '+ '}Semua MAK 51*
                </button>
                <button
                  type="button"
                  onClick={() => togglePreset('gaji_tunj')}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition-all ${
                    isPresetActive('gaji_tunj')
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                      : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                  }`}
                  title="Klik untuk centang / uncentang semua akun Gaji & Tunjangan"
                >
                  {isPresetActive('gaji_tunj') ? '✓ ' : '+ '}Gaji &amp; Tunjangan
                </button>
                <button
                  type="button"
                  onClick={() => togglePreset('modal55')}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition-all ${
                    isPresetActive('modal55')
                      ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                      : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
                  }`}
                  title="Klik untuk centang / uncentang semua akun Belanja Modal (55*)"
                >
                  {isPresetActive('modal55') ? '✓ ' : '+ '}Modal (55*)
                </button>
                {config.excludedAccounts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setConfig(prev => ({ ...prev, excludedAccounts: [] }))}
                    className="px-2.5 py-1 rounded-lg bg-white hover:bg-rose-50 text-rose-600 border border-slate-200 text-[11px] font-bold cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
              <div className="relative">
                <Search size={12} className="absolute left-2.5 top-2.5 text-slate-400" />
                <Input
                  type="text"
                  value={accountQuery}
                  onChange={(e) => setAccountQuery(e.target.value)}
                  placeholder="Cari kode / nama akun..."
                  className="h-8 pl-7 text-xs w-52 bg-white"
                />
              </div>
            </div>

            {/* Filter Status Pill Daftar Akun (Semua | Dilindungi | Kena Potong) */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setAccountStatusFilter('all')}
                  className={`px-2.5 py-0.5 rounded-full border cursor-pointer transition-all ${
                    accountStatusFilter === 'all'
                      ? 'bg-slate-800 text-white border-slate-800'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  Semua ({allAccounts.length})
                </button>
                <button
                  type="button"
                  onClick={() => setAccountStatusFilter('protected')}
                  className={`px-2.5 py-0.5 rounded-full border cursor-pointer transition-all ${
                    accountStatusFilter === 'protected'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                  }`}
                >
                  Dilindungi ({protectedAccountCount})
                </button>
                <button
                  type="button"
                  onClick={() => setAccountStatusFilter('affected')}
                  className={`px-2.5 py-0.5 rounded-full border cursor-pointer transition-all ${
                    accountStatusFilter === 'affected'
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                  }`}
                >
                  Kena Potong ({affectedAccountCount})
                </button>
              </div>
              <span className="text-[10px] text-slate-500 font-medium">
                Menampilkan {filteredAccountChecklist.length} akun
              </span>
            </div>

            {/* Daftar Checklist Per Akun */}
            <div className="bg-white border border-slate-200 rounded-xl max-h-56 overflow-y-auto divide-y divide-slate-100">
              {filteredAccountChecklist.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-400">Tidak ada akun yang cocok.</div>
              ) : (
                filteredAccountChecklist.map((acc) => {
                  const checked = excludedSet.has(acc.akun.toLowerCase());
                  const stat = simulation.accountStatsMap.get(acc.akun);
                  const affectedRows = stat ? stat.affectedRows : acc.count;
                  const totalRows = stat ? stat.totalRows : acc.count;
                  const efisiensiAkun = stat ? stat.efisiensi : 0;
                  const protectedByOther = !checked && affectedRows === 0;
                  const partialProtected = !checked && affectedRows > 0 && affectedRows < totalRows;
                  return (
                    <label
                      key={acc.akun}
                      className={`flex items-center justify-between gap-3 px-3 py-1.5 text-xs cursor-pointer transition-colors select-none ${
                        checked
                          ? 'bg-emerald-50/60 hover:bg-emerald-50'
                          : protectedByOther
                            ? 'bg-sky-50/50 hover:bg-sky-50'
                            : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleAccount(acc.akun)}
                          className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 shrink-0"
                        />
                        <span className={`truncate ${checked ? 'font-bold text-emerald-950' : protectedByOther ? 'font-semibold text-sky-900' : 'font-medium text-slate-700'}`}>
                          {acc.akun}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 font-mono text-[11px]">
                        <span className="text-slate-400" title="Baris kena potongan / Total baris akun">
                          {affectedRows}/{totalRows} brs
                        </span>
                        <span className="font-bold text-slate-700 w-32 text-right">Rp {formatRp(acc.total)}</span>
                        <Badge
                          variant="outline"
                          className={`text-[9px] w-24 justify-center ${
                            checked
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                              : protectedByOther
                                ? 'bg-sky-100 text-sky-800 border-sky-300'
                                : partialProtected
                                  ? 'bg-amber-50 text-amber-800 border-amber-300'
                                  : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                          title={efisiensiAkun > 0 ? `Estimasi potongan: -Rp ${formatRp(efisiensiAkun)}` : 'Tidak dipotong (0%)'}
                        >
                          {checked
                            ? 'Dilindungi'
                            : protectedByOther
                              ? 'Kebal (S.Dana)'
                              : partialProtected
                                ? `Sebagian -${config.persenEfisiensi}%`
                                : `Potong ${config.persenEfisiensi}%`}
                        </Badge>
                      </div>
                    </label>
                  );
                })
              )}
            </div>

            {/* Opsi Tambahan: BPPTNBH & Kata Kunci Kustom */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-1">
              <label className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs cursor-pointer shrink-0 select-none">
                <input
                  type="checkbox"
                  checked={config.kecualikanBpptnbh}
                  onChange={(e) => setConfig(prev => ({ ...prev, kecualikanBpptnbh: e.target.checked }))}
                  className="rounded border-slate-300 text-indigo-600"
                />
                <span className="font-semibold text-slate-700">Lindungi Pos BPPTNBH</span>
              </label>
              <div className="flex-1 flex items-center gap-2">
                <span className="text-[11px] font-bold text-slate-600 shrink-0">Kata Kunci Kecuali:</span>
                <Input
                  type="text"
                  value={config.kecualikanKataKunci}
                  onChange={(e) => setConfig(prev => ({ ...prev, kecualikanKataKunci: e.target.value }))}
                  placeholder="Opsional, pisah koma (misal: beasiswa, listrik, sewa)"
                  className="h-8 text-xs bg-white"
                />
              </div>
            </div>

            <div className="flex items-center justify-end pt-2 border-t border-slate-200/80">
              <Button
                type="button"
                onClick={() => setActiveStep(2)}
                className="h-9 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold gap-1.5 shadow-sm cursor-pointer"
              >
                <span>Lanjut ke Preview &amp; Kloning Versi</span>
                <ArrowRight size={14} />
              </Button>
            </div>
          </div>
          )}

          {/* STEP 2: TAB PREVIEW & PANEL EKSEKUSI KLONING */}
          {activeStep === 2 && (
          <div className="space-y-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-bold flex-wrap">
                <button
                  type="button"
                  onClick={() => { setPreviewTab('akun'); setPreviewQuery(''); }}
                  className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer ${
                    previewTab === 'akun' ? 'bg-white text-indigo-700 shadow-xs font-black' : 'text-slate-600'
                  }`}
                >
                  <ListChecks size={12} />
                  <span>Per Akun ({simulation.accounts.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setPreviewTab('group'); setPreviewQuery(''); }}
                  className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer ${
                    previewTab === 'group' ? 'bg-white text-indigo-700 shadow-xs font-black' : 'text-slate-600'
                  }`}
                >
                  <Layers size={12} />
                  <span>Per Kelompok ({simulation.groups.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setPreviewTab('unit'); setPreviewQuery(''); }}
                  className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer ${
                    previewTab === 'unit' ? 'bg-white text-indigo-700 shadow-xs font-black' : 'text-slate-600'
                  }`}
                >
                  <Building2 size={12} />
                  <span>Per Unit Kerja ({simulation.units.length})</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search size={12} className="absolute left-2.5 top-2.5 text-slate-400" />
                  <Input
                    type="text"
                    value={previewQuery}
                    onChange={(e) => setPreviewQuery(e.target.value)}
                    placeholder={`Cari ${previewTab === 'akun' ? 'akun' : previewTab === 'group' ? 'kelompok' : 'unit'}...`}
                    className="h-8 pl-7 text-xs w-44"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleExportPreviewExcel}
                  className="h-8 rounded-xl text-xs font-bold text-emerald-700 border-emerald-200 hover:bg-emerald-50 gap-1.5 cursor-pointer"
                >
                  <Download size={12} />
                  <span>Export Preview Excel</span>
                </Button>
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-x-auto max-h-60 overflow-y-auto">
              <Table>
                <TableHeader className="sticky top-0 bg-slate-100 z-10">
                  <TableRow className="text-[11px] font-black text-slate-800">
                    <TableHead>
                      {previewTab === 'akun' ? 'Akun Belanja (MAK)' : previewTab === 'group' ? 'Kelompok Laporan' : 'Unit Kerja'}
                    </TableHead>
                    <TableHead className="text-center w-28">Baris Kena</TableHead>
                    <TableHead className="text-right w-36">Pagu Awal</TableHead>
                    <TableHead className="text-right w-36 text-rose-700">Efisiensi (-{config.persenEfisiensi}%)</TableHead>
                    <TableHead className="text-right w-36 text-indigo-900">Pagu Akhir</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="text-xs divide-y divide-slate-100">
                  {activePreviewRows.map((row) => (
                    <TableRow key={row.name} className="hover:bg-slate-50">
                      <TableCell className="font-semibold text-slate-800 max-w-xs truncate" title={row.name}>
                        {row.name}
                      </TableCell>
                      <TableCell className="text-center font-mono text-[11px]">
                        <Badge
                          variant="outline"
                          className={
                            row.affectedRows > 0
                              ? 'bg-amber-50 text-amber-800 border-amber-200 text-[10px]'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]'
                          }
                        >
                          {row.affectedRows}/{row.totalRows}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-mono text-slate-700">
                        {formatRp(row.sebelum)}
                      </TableCell>
                      <TableCell className="text-right font-mono font-bold text-rose-700">
                        {row.efisiensi > 0 ? `-${formatRp(row.efisiensi)}` : '-'}
                      </TableCell>
                      <TableCell className="text-right font-mono font-bold text-indigo-950">
                        {formatRp(row.sesudah)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>

          {/* 4. PANEL EKSEKUSI KLONING KE VERSI BARU (v4) */}
          <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-3">
            <div className="flex items-center gap-2 text-xs font-black text-indigo-950">
              <CopyPlus size={15} className="text-indigo-600" />
              <span>Simpan Hasil Simulasi sebagai Versi Baru (Kloning dari {versiFilter})</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="text-[11px] font-bold text-indigo-900 block mb-1">Kode Versi Baru</label>
                <Input
                  type="text"
                  value={targetKode}
                  onChange={(e) => setTargetKode(e.target.value)}
                  placeholder="Contoh: v4"
                  className="h-8.5 text-xs font-mono font-bold bg-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-[11px] font-bold text-indigo-900 block mb-1">Nama / Label Versi</label>
                <Input
                  type="text"
                  value={targetNama}
                  onChange={(e) => setTargetNama(e.target.value)}
                  placeholder="Contoh: v4 - Efisiensi 5% (Per Akun)"
                  className="h-8.5 text-xs font-semibold bg-white"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="text-[11px] font-bold text-indigo-900 block mb-1">
                  Catatan Perubahan Versi (opsional — otomatis diisi ringkasan efisiensi jika dikosongkan)
                </label>
                <Input
                  type="text"
                  value={targetCatatan}
                  onChange={(e) => setTargetCatatan(e.target.value)}
                  placeholder={`Contoh: Efisiensi ${config.persenEfisiensi}% sesuai arahan WR — kecualikan ${config.excludedAccounts.length} akun pegawai & ${config.excludedSumberDana.length} sumber dana`}
                  className="h-8.5 text-xs bg-white"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setActiveStep(1)}
                className="h-9 px-3 rounded-xl border-indigo-300 text-indigo-800 bg-white hover:bg-indigo-50 text-xs font-bold gap-1.5 cursor-pointer"
              >
                <ArrowLeft size={13} />
                <span>Kembali Ubah Filter</span>
              </Button>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] text-indigo-800 font-medium hidden md:inline-flex items-center gap-1">
                  <CheckCircle2 size={13} className="text-emerald-600 shrink-0" />
                  <span>Penerimaan &amp; Penyesuaian ikut disalin utuh.</span>
                </span>
                <Button
                  type="button"
                  onClick={handleCloneVersion}
                  disabled={cloning || simulation.totalRows === 0}
                  className="h-9 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold gap-1.5 shadow-sm cursor-pointer"
                >
                  {cloning ? <RefreshCw size={13} className="animate-spin" /> : <CopyPlus size={13} />}
                  <span>{cloning ? 'Sedang Mengkloning ke DB...' : `Kloning & Simpan ke ${targetKode || 'Versi Baru'}`}</span>
                </Button>
              </div>
            </div>
          </div>
          </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
