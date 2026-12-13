'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { 
  BookOpen, 
  ArrowDownRight, 
  ArrowUpRight, 
  Search, 
  RotateCcw, 
  Filter, 
  Coins, 
  TrendingUp, 
  TrendingDown, 
  Scale, 
  Wallet, 
  Loader2, 
  Building2,
  FileSpreadsheet,
  Printer,
  Landmark,
  FolderTree,
  X,
  ChevronDown,
  ChevronRight,
  ChevronsUpDown
} from 'lucide-react';
import * as XLSX from 'xlsx';

import PageHeader from '@/components/shared/PageHeader';
import StatCard from '@/components/shared/StatCard';
import TablePagination from '@/components/shared/TablePagination';
import TableDensityToggle, { TableDensity } from '@/components/shared/TableDensityToggle';
import ExportButtons from '@/components/shared/ExportButtons';
import EmptyState from '@/components/shared/EmptyState';
import DateRangePicker, { DateRange } from '@/components/shared/DateRangePicker';
import AutocompleteCombobox, { ComboboxOption } from '@/components/shared/AutocompleteCombobox';

// Format Rupiah tanpa desimal sen sesuai Design System
const fmt = (n: number) => Math.round(Math.abs(n)).toLocaleString('id-ID');
const fmtSigned = (n: number) => `${n < 0 ? '-' : ''}${fmt(n)}`;

const formatDateId = (dateStr: string) => {
  if (!dateStr) return '-';
  const parts = dateStr.split('-');
  if (parts.length < 3) return dateStr;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
};

const cleanNum = (val: any): number => {
  if (typeof val === 'number') return val;
  if (!val) return 0;
  let s = String(val).trim();
  if (s.includes(',') && s.includes('.')) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (s.includes(',')) {
    s = s.replace(',', '.');
  }
  const n = Number(s);
  return isNaN(n) ? 0 : n;
};

const parseAnyDate = (val: any): Date | null => {
  if (val === undefined || val === null || val === '') return null;
  if (val instanceof Date) return isNaN(val.getTime()) ? null : val;
  const s = String(val).trim();
  if (!s) return null;
  const d = new Date(s);
  if (!isNaN(d.getTime()) && d.getFullYear() > 1900) return d;
  const num = Number(s.replace(',', '.'));
  if (!isNaN(num) && num > 30000 && num < 60000) {
     const excelDate = new Date((num - 25569) * 86400 * 1000);
     if (!isNaN(excelDate.getTime())) return excelDate;
  }
  if (s.includes('/')) {
    const d2 = new Date(s.replace(/\//g, '-'));
    if (!isNaN(d2.getTime())) return d2;
  }
  return null;
};

export default function BukuBesarPage() {
  const [loading, setLoading] = useState(true);
  const [allTrx, setAllTrx] = useState<any[]>([]);
  const [allBank, setAllBank] = useState<any[]>([]);
  const [allAkun, setAllAkun] = useState<any[]>([]);
  const [allRekening, setAllRekening] = useState<any[]>([]);

  // Helper: Tanggal awal bulan & hari ini (waktu lokal)
  const getLocalMonthStart = () => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}-01`;
  };

  const getLocalToday = () => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  // Filters (DateRangePicker 1x Klik standar Design System)
  const [dateRange, setDateRange] = useState<DateRange>({
    startDate: getLocalMonthStart(),
    endDate: getLocalToday()
  });
  const startDate = dateRange.startDate;
  const endDate = dateRange.endDate;

  const [selectedRekening, setSelectedRekening] = useState<string>('all');
  const [selectedAkun, setSelectedAkun] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // UI state conforming to Design System
  const [tableDensity, setTableDensity] = useState<TableDensity>('comfortable');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(25);
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  const toggleGroup = (akunKey: string) => {
    setCollapsedGroups(prev => ({ ...prev, [akunKey]: !prev[akunKey] }));
  };

  const expandAllGroups = () => setCollapsedGroups({});

  const collapseAllGroups = () => {
    const next: Record<string, boolean> = {};
    ledgerData.groups.forEach(g => {
      next[g.akunKey] = true;
    });
    setCollapsedGroups(next);
  };

  const fetchAllPages = async (queryBuilder: any) => {
    let allData: any[] = [];
    let from = 0;
    const pageSize = 1000;
    while (true) {
      const { data, error } = await queryBuilder.range(from, from + pageSize - 1);
      if (error) throw error;
      if (!data || data.length === 0) break;
      allData = [...allData, ...data];
      if (data.length < pageSize) break;
      from += pageSize;
    }
    return allData;
  };

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [trxData, bankData, akunData, rekData] = await Promise.all([
        fetchAllPages(supabase.from('transactions').select('*').neq('disetujui', 'Ditolak')),
        fetchAllPages(supabase.from('bank_transactions').select('*')),
        fetchAllPages(supabase.from('ref_akun').select('*')),
        fetchAllPages(supabase.from('ref_rekening').select('*')),
      ]);
      setAllTrx(trxData);
      setAllBank(bankData);
      setAllAkun(akunData);
      setAllRekening(rekData);
    } catch (e) {
      console.error('Error fetching data for Buku Besar:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // Unified Transactions
  const unifiedData = useMemo(() => {
    const akunMap: Record<string, any> = {};
    allAkun.forEach(a => { akunMap[a.id] = a; });

    let list: any[] = [];

    // Kas Kecil
    allTrx.forEach(t => {
      const d = parseAnyDate(t.tanggal);
      if (!d) return;
      const masuk = cleanNum(t.uang_masuk);
      const keluar = cleanNum(t.uang_keluar);
      if (masuk === 0 && keluar === 0) return;
      
      list.push({
        id: `kas-${t.id}`,
        tanggal: d,
        uraian: t.uraian || t.keterangan || '-',
        masuk,
        keluar,
        rekening_id: 'kas',
        nama_rekening: 'Kas Kecil (KK1)',
        akun_id: t.akun_id,
        nomor_akun: t.akun_id ? (akunMap[t.akun_id]?.nomor_akun || '-') : '-',
        nama_akun: t.akun_id ? (akunMap[t.akun_id]?.nama_akun || 'Tanpa Akun') : 'Tanpa Akun',
      });
    });

    // Bank
    const seen = new Set();
    const rekMap: Record<string, any> = {};
    allRekening.forEach(r => { rekMap[r.id] = r; });

    allBank.forEach(b => {
      const key = `${b.rekening_id}-${b.waktu_transaksi}-${b.noref_bank}-${b.debet}-${b.kredit}`;
      if (seen.has(key)) return;
      seen.add(key);

      const d = parseAnyDate(b.waktu_transaksi);
      if (!d) return;
      const masuk = cleanNum(b.kredit);
      const keluar = cleanNum(b.debet);
      if (masuk === 0 && keluar === 0) return;

      const rId = String(b.rekening_id || 'unknown');
      list.push({
        id: `bank-${b.id}`,
        tanggal: d,
        uraian: b.deskripsi || b.uraian || '-',
        masuk,
        keluar,
        rekening_id: rId,
        nama_rekening: rekMap[rId]?.nama_rekening || rekMap[rId]?.nama || (b.rekening_id ? `Bank Rekening ${b.rekening_id}` : 'Bank'),
        akun_id: b.akun_id,
        nomor_akun: b.akun_id ? (akunMap[b.akun_id]?.nomor_akun || '-') : '-',
        nama_akun: b.akun_id ? (akunMap[b.akun_id]?.nama_akun || 'Tanpa Akun') : 'Tanpa Akun',
      });
    });

    // Sort by date ascending
    list.sort((a, b) => a.tanggal.getTime() - b.tanggal.getTime());
    return list;
  }, [allTrx, allBank, allAkun, allRekening]);

  // Derived filter options for Akun
  const activeAkunOptions = useMemo(() => {
    const ids = new Set<string>();
    unifiedData.forEach(d => {
      if (d.akun_id && d.akun_id !== 'null' && d.akun_id !== 'undefined') ids.add(String(d.akun_id));
    });
    const options = Array.from(ids).map(id => {
      const a = allAkun.find(x => String(x.id) === id);
      return {
        id,
        nomor: a?.nomor_akun || '-',
        nama: a?.nama_akun || 'Unknown'
      };
    });
    options.sort((a, b) => a.nomor.localeCompare(b.nomor));
    return options;
  }, [unifiedData, allAkun]);

  const rekeningComboboxOptions = useMemo<ComboboxOption[]>(() => {
    const opts: ComboboxOption[] = [
      { value: 'all', label: 'Semua Rekening & Kas', badge: 'Semua' },
      { value: 'kas', label: 'Kas Tunai / Kas Kecil', badge: 'Kas' },
    ];
    allRekening.forEach(r => {
      const bankName = r.nama_bank || 'Bank';
      const noRek = r.nomor_rekening || r.no_rekening ? ` - ${r.nomor_rekening || r.no_rekening}` : '';
      opts.push({
        value: String(r.id),
        label: `${bankName}${noRek}`,
        badge: bankName,
        subtext: r.nomor_rekening || r.no_rekening ? `No. Rek: ${r.nomor_rekening || r.no_rekening}` : undefined
      });
    });
    return opts;
  }, [allRekening]);

  const akunComboboxOptions = useMemo<ComboboxOption[]>(() => {
    const opts: ComboboxOption[] = [
      { value: 'all', label: 'Semua Akun Anggaran (MAK)', badge: 'Semua' }
    ];
    activeAkunOptions.forEach(a => {
      opts.push({
        value: a.id,
        label: `${a.nomor} - ${a.nama}`,
        badge: a.nomor,
        subtext: a.nama
      });
    });
    return opts;
  }, [activeAkunOptions]);

  // Calculate Ledger Data with Filters & Grouping per Akun Anggaran
  const ledgerData = useMemo(() => {
    if (!startDate || !endDate) return { rows: [], groups: [], finalSaldo: 0, totalDebit: 0, totalKredit: 0 };
    
    const startT = new Date(`${startDate}T00:00:00`).getTime();
    const endT = new Date(`${endDate}T23:59:59`).getTime();

    const filteredRows: any[] = [];
    const q = searchQuery.toLowerCase().trim();

    unifiedData.forEach(d => {
      // Filter by Rekening
      if (selectedRekening !== 'all') {
        if (selectedRekening === 'kas') {
          if (d.rekening_id !== 'kas') return;
        } else if (selectedRekening === 'bank') {
          if (d.rekening_id === 'kas') return;
        } else {
          if (d.rekening_id !== selectedRekening) return;
        }
      }

      // Filter by Akun
      if (selectedAkun !== 'all' && String(d.akun_id) !== selectedAkun) return;

      // Filter by Date
      const t = d.tanggal.getTime();
      if (t < startT || t > endT) return;

      // Filter by Search Query
      if (q) {
        const matchUraian = d.uraian.toLowerCase().includes(q);
        const matchAkunNo = d.nomor_akun.toLowerCase().includes(q);
        const matchAkunNama = d.nama_akun.toLowerCase().includes(q);
        const matchRekening = d.nama_rekening.toLowerCase().includes(q);
        if (!matchUraian && !matchAkunNo && !matchAkunNama && !matchRekening) return;
      }

      filteredRows.push(d);
    });

    // Group by Akun Anggaran
    const groupMap = new Map<string, {
      akunKey: string;
      nomor_akun: string;
      nama_akun: string;
      rawRows: any[];
    }>();

    filteredRows.forEach(r => {
      const akunKey = r.akun_id ? String(r.akun_id) : 'tanpa-akun';
      if (!groupMap.has(akunKey)) {
        groupMap.set(akunKey, {
          akunKey,
          nomor_akun: r.nomor_akun || '-',
          nama_akun: r.nama_akun || 'Tanpa Akun',
          rawRows: [],
        });
      }
      groupMap.get(akunKey)!.rawRows.push(r);
    });

    const sortedGroups = Array.from(groupMap.values()).sort((a, b) => {
      if (a.akunKey === 'tanpa-akun') return 1;
      if (b.akunKey === 'tanpa-akun') return -1;
      return a.nomor_akun.localeCompare(b.nomor_akun, 'id', { numeric: true });
    });

    let totalDebit = 0;
    let totalKredit = 0;
    const allGroupedRows: any[] = [];

    const groups = sortedGroups.map(g => {
      let groupRunningSaldo = 0;
      let subtotalDebit = 0;
      let subtotalKredit = 0;

      const rows = g.rawRows.map(r => {
        groupRunningSaldo += (r.masuk - r.keluar);
        subtotalDebit += r.masuk;
        subtotalKredit += r.keluar;
        const enriched = { ...r, runningSaldo: groupRunningSaldo };
        allGroupedRows.push(enriched);
        return enriched;
      });

      totalDebit += subtotalDebit;
      totalKredit += subtotalKredit;

      return {
        akunKey: g.akunKey,
        nomor_akun: g.nomor_akun,
        nama_akun: g.nama_akun,
        rows,
        subtotalDebit,
        subtotalKredit,
        subtotalSaldo: groupRunningSaldo,
      };
    });

    return {
      rows: allGroupedRows,
      groups,
      finalSaldo: totalDebit - totalKredit,
      totalDebit,
      totalKredit,
    };
  }, [unifiedData, startDate, endDate, selectedRekening, selectedAkun, searchQuery]);

  // Reset pagination on filter change
  useEffect(() => {
    setCurrentPage(1);
  }, [startDate, endDate, selectedRekening, selectedAkun, searchQuery, itemsPerPage]);

  // Paginated Groups (so each Akun Anggaran stays complete with its header & subtotal)
  const totalItems = ledgerData.groups.length;
  const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;
  const paginatedGroups = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return ledgerData.groups.slice(start, start + itemsPerPage);
  }, [ledgerData.groups, currentPage, itemsPerPage]);

  // Export Excel (dikelompokkan per Akun Anggaran + baris Subtotal Akun Anggaran)
  const handleExportExcel = async () => {
    try {
      setIsExportingExcel(true);
      const rows: any[] = [];

      ledgerData.groups.forEach(group => {
        rows.push({
          'No': '',
          'Tanggal': '',
          'Uraian & Keterangan': `AKUN ANGGARAN: ${group.nomor_akun} - ${group.nama_akun}`,
          'Sumber Rekening / Kas': '',
          'Nomor Akun': group.nomor_akun,
          'Nama Akun': group.nama_akun,
          'Debit (+)': '',
          'Kredit (-)': '',
          'Saldo Berjalan': '',
        });

        group.rows.forEach((r, i) => {
          rows.push({
            'No': i + 1,
            'Tanggal': r.tanggal.toLocaleDateString('id-ID'),
            'Uraian & Keterangan': r.uraian,
            'Sumber Rekening / Kas': r.nama_rekening,
            'Nomor Akun': r.nomor_akun,
            'Nama Akun': r.nama_akun,
            'Debit (+)': r.masuk,
            'Kredit (-)': r.keluar,
            'Saldo Berjalan': r.runningSaldo,
          });
        });

        rows.push({
          'No': '',
          'Tanggal': '',
          'Uraian & Keterangan': `Subtotal Akun Anggaran (${group.nomor_akun} - ${group.nama_akun})`,
          'Sumber Rekening / Kas': '',
          'Nomor Akun': group.nomor_akun,
          'Nama Akun': group.nama_akun,
          'Debit (+)': group.subtotalDebit,
          'Kredit (-)': group.subtotalKredit,
          'Saldo Berjalan': group.subtotalSaldo,
        });
      });

      rows.push({
        'No': '',
        'Tanggal': '',
        'Uraian & Keterangan': 'TOTAL KESELURUHAN PERIODE',
        'Sumber Rekening / Kas': '',
        'Nomor Akun': '',
        'Nama Akun': '',
        'Debit (+)': ledgerData.totalDebit,
        'Kredit (-)': ledgerData.totalKredit,
        'Saldo Berjalan': ledgerData.finalSaldo,
      });

      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Buku Besar');
      XLSX.writeFile(wb, `Buku_Besar_${startDate}_sd_${endDate}.xlsx`);
    } catch (err) {
      console.error('Gagal export excel:', err);
    } finally {
      setIsExportingExcel(false);
    }
  };

  const resetFilters = () => {
    setDateRange({
      startDate: getLocalMonthStart(),
      endDate: getLocalToday()
    });
    setSelectedRekening('all');
    setSelectedAkun('all');
    setSearchQuery('');
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-blue-600 space-y-3">
        <Loader2 size={40} className="animate-spin text-blue-600" />
        <p className="text-xs font-semibold text-gray-500">Memuat Buku Besar (General Ledger)...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-20 font-sans text-gray-900">
      <style dangerouslySetInnerHTML={{ __html: `
        @media print {
          @page { size: portrait; margin: 12mm; }
          .print-hidden { display: none !important; }
          body { background: white !important; font-size: 11px !important; }
          .print-header { display: block !important; text-align: center; margin-bottom: 20px; }
          table { width: 100%; border-collapse: collapse; }
          th, td { border: 1px solid #d1d5db !important; padding: 6px !important; font-size: 10px !important; color: #000 !important; }
          th { background-color: #f3f4f6 !important; font-weight: bold !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          .print-full-table { display: table-row-group !important; }
          .web-paged-table { display: none !important; }
        }
      `}} />

      {/* 1. STANDARD PAGE HEADER (DESIGN SYSTEM) */}
      <div className="print-hidden">
        <PageHeader
          title="Buku Besar (General Ledger)"
          subtitle="Rincian kronologis mutasi debit & kredit per akun anggaran serta rekening kas/bank"
          icon={BookOpen}
          breadcrumbs={[
            { label: 'Akuntansi & Keuangan' },
            { label: 'Buku Besar' }
          ]}
          badge={{ text: `${ledgerData.rows.length} Transaksi`, variant: 'purple' }}
          actions={
            <ExportButtons
              onExportExcel={handleExportExcel}
              isExportingExcel={isExportingExcel}
              onExportPdf={() => window.print()}
              pdfLabel="Cetak PDF"
            />
          }
        />
      </div>

      {/* 2. STATCARDS KPI METRICS (4 MODERN KPI SUMMARY CARDS SESUAI DESIGN SYSTEM) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 print-hidden">
        <StatCard
          title="TOTAL MASUK / DEBIT (+)"
          value={`Rp ${fmt(ledgerData.totalDebit)}`}
          subtitle="Pemasukan & Pemindahbukuan"
          icon={TrendingUp}
          trend={{ value: 'Kas Masuk', isUp: true, isGood: true }}
          variant="emerald"
          lightBg={true}
        />
        <StatCard
          title="TOTAL KELUAR / KREDIT (-)"
          value={`Rp ${fmt(ledgerData.totalKredit)}`}
          subtitle="Pengeluaran Beban & Mutasi"
          icon={TrendingDown}
          trend={{ value: 'Kas Keluar', isUp: false, isGood: false }}
          variant="rose"
          lightBg={true}
        />
        <StatCard
          title="TOTAL SALDO PERIODE"
          value={`Rp ${fmt(ledgerData.finalSaldo)}`}
          subtitle="Akumulasi Selisih Periode"
          icon={Scale}
          trend={{
            value: `${ledgerData.finalSaldo >= 0 ? '+' : ''}Rp ${fmt(ledgerData.finalSaldo)}`,
            isUp: ledgerData.finalSaldo >= 0,
            isGood: ledgerData.finalSaldo >= 0
          }}
          variant="indigo"
          lightBg={true}
        />
        <StatCard
          title="VOLUME TRANSAKSI"
          value={`${ledgerData.rows.length} Data`}
          subtitle={`Periode ${formatDateId(dateRange.startDate)} s/d ${formatDateId(dateRange.endDate)}`}
          icon={BookOpen}
          variant="blue"
          lightBg={true}
        />
      </div>

      {/* 3. FILTER TOOLBAR: DATE RANGE PICKER + REKENING + AKUN MAK + SEARCH BAR (STANDAR DESIGN SYSTEM) */}
      <div className="bg-white p-4 px-5 rounded-2xl border border-gray-200/90 shadow-2xs print-hidden">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
          
          {/* 1. Filter Rentang Tanggal */}
          <div className="lg:col-span-3 w-full">
            <DateRangePicker
              label="Filter Rentang Tanggal (1x Klik)"
              value={dateRange}
              onChange={setDateRange}
              showTime={false}
            />
          </div>

          {/* 2. Filter Sumber Rekening */}
          <div className="lg:col-span-3 w-full">
            <AutocompleteCombobox
              label="Sumber Rekening"
              icon={Landmark}
              placeholder="Pilih rekening kas / bank..."
              options={rekeningComboboxOptions}
              value={selectedRekening}
              onChange={(val) => setSelectedRekening(val || 'all')}
            />
          </div>

          {/* 3. Filter Akun MAK */}
          <div className="lg:col-span-3 w-full">
            <AutocompleteCombobox
              label="Akun Anggaran (MAK)"
              icon={FolderTree}
              placeholder="Pilih akun atau ketik kode..."
              options={akunComboboxOptions}
              value={selectedAkun}
              onChange={(val) => setSelectedAkun(val || 'all')}
            />
          </div>

          {/* 4. Pencarian Cepat */}
          <div className="lg:col-span-2 w-full">
            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1 flex items-center gap-1">
              <Search size={11} className="text-gray-400 shrink-0" />
              <span>Pencarian Cepat</span>
            </label>
            <div className="relative">
              <input
                type="text"
                placeholder="Cari uraian, kode..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full h-10 pl-3.5 pr-8 text-xs bg-white border border-gray-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-bold text-gray-800 transition-all shadow-2xs placeholder:text-gray-400 placeholder:font-bold"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1 cursor-pointer"
                  title="Hapus kata kunci"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          {/* 5. Tombol Reset Filter */}
          <div className="lg:col-span-1 w-full flex justify-end">
            <button
              type="button"
              onClick={resetFilters}
              disabled={selectedRekening === 'all' && selectedAkun === 'all' && !searchQuery && dateRange.startDate === getLocalMonthStart() && dateRange.endDate === getLocalToday()}
              className="w-full h-10 px-2.5 bg-gray-100 hover:bg-gray-200 text-gray-600 disabled:opacity-40 disabled:pointer-events-none text-xs font-bold rounded-2xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
              title="Reset semua filter"
            >
              <RotateCcw size={13} />
              <span className="hidden sm:inline lg:hidden xl:inline">Reset</span>
            </button>
          </div>

        </div>
      </div>

      {/* PRINT HEADER ONLY */}
      <div className="hidden print-header">
        <h1 className="text-xl font-black uppercase tracking-widest text-gray-900">BUKU BESAR (GENERAL LEDGER)</h1>
        <p className="text-xs font-semibold mt-1 text-gray-600">
          Periode: {formatDateId(dateRange.startDate)} s/d {formatDateId(dateRange.endDate)}
        </p>
        <p className="text-xs font-medium text-gray-600">
          Sumber Dana: {selectedRekening === 'all' ? 'Semua Rekening & Kas' : selectedRekening === 'kas' ? 'Kas Kecil (KK1)' : allRekening.find(r => String(r.id) === selectedRekening)?.nama_rekening || 'Bank'} | Akun: {selectedAkun === 'all' ? 'Semua Akun' : activeAkunOptions.find(a => a.id === selectedAkun)?.nama || '-'}
        </p>
      </div>

      {/* 4. TABLE VIEW (DESIGN SYSTEM) */}
      <div className="bg-white rounded-2xl border border-gray-200/90 shadow-2xs overflow-hidden">
        {/* Table Top Bar with Density Toggle */}
        <div className="p-3.5 px-5 bg-gray-50/70 border-b border-gray-200/80 flex items-center justify-between gap-3 print-hidden">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-xs font-black text-gray-800 uppercase tracking-wider">
              Daftar Transaksi Buku Besar per Akun Anggaran
            </h2>
            <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-bold">
              {ledgerData.groups.length} Akun Anggaran
            </span>
            <span className="px-2 py-0.5 rounded-full bg-gray-200/80 text-gray-700 text-[10px] font-bold">
              {ledgerData.rows.length} Transaksi
            </span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {ledgerData.groups.length > 0 && (
              <div className="inline-flex items-center bg-white border border-gray-200 rounded-xl p-0.5 shadow-2xs">
                <button
                  type="button"
                  onClick={expandAllGroups}
                  className="px-2.5 py-1 text-[11px] font-bold text-gray-600 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                >
                  Buka Semua
                </button>
                <button
                  type="button"
                  onClick={collapseAllGroups}
                  className="px-2.5 py-1 text-[11px] font-bold text-gray-600 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                >
                  Tutup Semua
                </button>
              </div>
            )}
            <TableDensityToggle density={tableDensity} onChange={setTableDensity} />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-gray-200 text-gray-600 text-[11px] font-black uppercase tracking-wider">
                <th className={`w-12 text-center ${tableDensity === 'compact' ? 'py-2 px-2.5' : 'py-3 px-3'}`}>No</th>
                <th className={`w-28 ${tableDensity === 'compact' ? 'py-2 px-2.5' : 'py-3 px-3'}`}>Tanggal</th>
                <th className={`${tableDensity === 'compact' ? 'py-2 px-2.5' : 'py-3 px-3'}`}>Uraian Transaksi</th>
                <th className={`w-44 ${tableDensity === 'compact' ? 'py-2 px-2.5' : 'py-3 px-3'}`}>Sumber Dana</th>
                <th className={`text-right w-32 ${tableDensity === 'compact' ? 'py-2 px-2.5' : 'py-3 px-3'}`}>Debit (+)</th>
                <th className={`text-right w-32 ${tableDensity === 'compact' ? 'py-2 px-2.5' : 'py-3 px-3'}`}>Kredit (-)</th>
                <th className={`text-right w-36 ${tableDensity === 'compact' ? 'py-2 px-2.5' : 'py-3 px-3'}`}>Saldo Berjalan</th>
              </tr>
            </thead>

            {/* WEB PAGED TBODY (DIKELOMPOKKAN PER AKUN ANGGARAN) */}
            <tbody className="divide-y divide-gray-100 web-paged-table">
              {paginatedGroups.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8">
                    <EmptyState
                      type="search"
                      title="Tidak Ada Mutasi Transaksi"
                      description="Tidak ada transaksi debit/kredit yang cocok dengan filter tanggal, rekening, atau akun terpilih."
                      actionLabel="Bersihkan Filter"
                      onAction={resetFilters}
                    />
                  </td>
                </tr>
              ) : (
                paginatedGroups.map((group) => {
                  const isCollapsed = !!collapsedGroups[group.akunKey];
                  return (
                  <React.Fragment key={group.akunKey}>
                    {/* JUDUL PER AKUN ANGGARAN (KLIK UNTUK EXPAND / COLLAPSE) */}
                    <tr
                      onClick={() => toggleGroup(group.akunKey)}
                      className="bg-gradient-to-r from-indigo-50/90 via-blue-50/40 to-slate-50 border-t-2 border-indigo-200/80 cursor-pointer hover:from-indigo-100/80 transition-colors select-none"
                      title={isCollapsed ? 'Klik untuk membuka rincian transaksi' : 'Klik untuk melipat rincian transaksi'}
                    >
                      <td colSpan={7} className={tableDensity === 'compact' ? 'py-2 px-3' : 'py-2.5 px-4'}>
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="p-0.5 rounded-md bg-white border border-indigo-200 text-indigo-600">
                              {isCollapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-indigo-700 bg-white px-2 py-0.5 rounded-lg border border-indigo-200 shadow-2xs">
                              <FolderTree size={11} className="text-indigo-600" />
                              Akun Anggaran
                            </span>
                            <span className="font-mono font-black text-xs text-indigo-900 bg-indigo-100/80 px-2 py-0.5 rounded-md border border-indigo-200/80">
                              {group.nomor_akun}
                            </span>
                            <span className="text-xs font-black text-gray-900">
                              {group.nama_akun}
                            </span>
                          </div>
                          <span className="text-[10px] font-bold text-indigo-700 bg-white/90 px-2.5 py-0.5 rounded-full border border-indigo-200/70">
                            {group.rows.length} Transaksi
                          </span>
                        </div>
                      </td>
                    </tr>

                    {/* BARIS TRANSAKSI DALAM AKUN ANGGARAN */}
                    {!isCollapsed && group.rows.map((row, idx) => (
                      <tr 
                        key={row.id} 
                        className={`hover:bg-blue-50/40 transition-colors even:bg-slate-50/30 ${
                          tableDensity === 'compact' ? 'text-[11px]' : 'text-xs'
                        }`}
                      >
                        <td className={`text-center font-mono text-gray-400 ${tableDensity === 'compact' ? 'py-1.5 px-2.5' : 'py-2.5 px-3'}`}>
                          {idx + 1}
                        </td>
                        <td className={`whitespace-nowrap font-medium text-gray-700 ${tableDensity === 'compact' ? 'py-1.5 px-2.5' : 'py-2.5 px-3'}`}>
                          {row.tanggal.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}
                        </td>
                        <td className={`font-semibold text-gray-900 ${tableDensity === 'compact' ? 'py-1.5 px-2.5' : 'py-2.5 px-3'}`}>
                          {row.uraian}
                        </td>
                        <td className={`${tableDensity === 'compact' ? 'py-1.5 px-2.5' : 'py-2.5 px-3'}`}>
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                            row.rekening_id === 'kas'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                          }`}>
                            {row.nama_rekening}
                          </span>
                        </td>
                        <td className={`text-right font-black font-mono whitespace-nowrap text-emerald-600 ${tableDensity === 'compact' ? 'py-1.5 px-2.5' : 'py-2.5 px-3'}`}>
                          {row.masuk > 0 ? (
                            <div className="inline-flex items-center gap-0.5">
                              <ArrowDownRight size={12} className="text-emerald-500" />
                              <span>{fmt(row.masuk)}</span>
                            </div>
                          ) : '-'}
                        </td>
                        <td className={`text-right font-black font-mono whitespace-nowrap text-rose-600 ${tableDensity === 'compact' ? 'py-1.5 px-2.5' : 'py-2.5 px-3'}`}>
                          {row.keluar > 0 ? (
                            <div className="inline-flex items-center gap-0.5">
                              <ArrowUpRight size={12} className="text-rose-500" />
                              <span>{fmt(row.keluar)}</span>
                            </div>
                          ) : '-'}
                        </td>
                        <td className={`text-right font-black font-mono whitespace-nowrap ${row.runningSaldo < 0 ? 'text-rose-700' : 'text-gray-900'} ${tableDensity === 'compact' ? 'py-1.5 px-2.5' : 'py-2.5 px-3'}`}>
                          {fmtSigned(row.runningSaldo)}
                        </td>
                      </tr>
                    ))}

                    {/* SUBTOTAL PER AKUN ANGGARAN */}
                    <tr className="bg-slate-100/75 border-t border-slate-200 border-b-2 border-b-gray-200 text-xs">
                      <td colSpan={4} className={`${tableDensity === 'compact' ? 'py-2 px-3' : 'py-2.5 px-4'} text-right font-black text-slate-700`}>
                        <span className="uppercase tracking-wider text-[10px] text-indigo-700 mr-1.5">
                          Subtotal Akun Anggaran:
                        </span>
                        <span className="font-mono text-[11px] text-slate-800">
                          {group.nomor_akun}
                        </span>
                        <span className="text-slate-600 font-bold ml-1">
                          — {group.nama_akun}
                        </span>
                      </td>
                      <td className={`${tableDensity === 'compact' ? 'py-2 px-2.5' : 'py-2.5 px-3'} text-right font-mono font-black whitespace-nowrap text-emerald-700`}>
                        {fmt(group.subtotalDebit)}
                      </td>
                      <td className={`${tableDensity === 'compact' ? 'py-2 px-2.5' : 'py-2.5 px-3'} text-right font-mono font-black whitespace-nowrap text-rose-700`}>
                        {fmt(group.subtotalKredit)}
                      </td>
                      <td className={`${tableDensity === 'compact' ? 'py-2 px-2.5' : 'py-2.5 px-3'} text-right font-mono font-black whitespace-nowrap bg-indigo-50/40 ${group.subtotalSaldo < 0 ? 'text-rose-700' : 'text-indigo-700'}`}>
                        {fmtSigned(group.subtotalSaldo)}
                      </td>
                    </tr>
                  </React.Fragment>
                  );
                })
              )}
            </tbody>

            {/* PRINT-ONLY FULL TABLE BODY (DIKELOMPOKKAN PER AKUN ANGGARAN) */}
            <tbody className="hidden print-full-table divide-y divide-gray-200">
              {ledgerData.groups.map((group) => (
                <React.Fragment key={`print-group-${group.akunKey}`}>
                  <tr className="bg-gray-100 font-bold">
                    <td colSpan={7} className="font-black text-gray-900">
                      Akun Anggaran: {group.nomor_akun} — {group.nama_akun} ({group.rows.length} Transaksi)
                    </td>
                  </tr>
                  {group.rows.map((row, idx) => (
                    <tr key={`print-${row.id}`}>
                      <td className="text-center font-mono text-gray-500">{idx + 1}</td>
                      <td className="whitespace-nowrap font-medium text-gray-700">
                        {row.tanggal.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </td>
                      <td className="font-semibold text-gray-900">{row.uraian}</td>
                      <td>{row.nama_rekening}</td>
                      <td className="text-right font-mono font-bold text-emerald-700">
                        {row.masuk > 0 ? fmt(row.masuk) : '-'}
                      </td>
                      <td className="text-right font-mono font-bold text-rose-700">
                        {row.keluar > 0 ? fmt(row.keluar) : '-'}
                      </td>
                      <td className="text-right font-mono font-bold text-gray-900">
                        {fmtSigned(row.runningSaldo)}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-gray-50 font-bold">
                    <td colSpan={4} className="text-right font-black text-gray-800">
                      Subtotal Akun Anggaran: {group.nomor_akun} — {group.nama_akun}
                    </td>
                    <td className="text-right font-mono font-black text-emerald-700">
                      {fmt(group.subtotalDebit)}
                    </td>
                    <td className="text-right font-mono font-black text-rose-700">
                      {fmt(group.subtotalKredit)}
                    </td>
                    <td className="text-right font-mono font-black text-gray-900">
                      {fmtSigned(group.subtotalSaldo)}
                    </td>
                  </tr>
                </React.Fragment>
              ))}
            </tbody>

            {/* SUMMARY FOOTER */}
            {ledgerData.rows.length > 0 && (
              <tfoot>
                <tr className="bg-slate-100/90 font-bold border-t-2 border-gray-300 text-xs">
                  <td colSpan={4} className="py-3 px-4 text-right text-gray-700 uppercase tracking-wider text-[11px] font-black">
                    Total Keseluruhan Debit &amp; Kredit Periode
                  </td>
                  <td className="py-3 px-4 text-right text-emerald-700 font-mono font-black whitespace-nowrap">
                    {fmt(ledgerData.totalDebit)}
                  </td>
                  <td className="py-3 px-4 text-right text-rose-700 font-mono font-black whitespace-nowrap">
                    {fmt(ledgerData.totalKredit)}
                  </td>
                  <td className={`py-3 px-4 text-right font-mono font-black whitespace-nowrap bg-indigo-50/50 ${ledgerData.finalSaldo < 0 ? 'text-rose-700' : 'text-indigo-700'}`}>
                    {fmtSigned(ledgerData.finalSaldo)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {/* 5. TABLE PAGINATION (DESIGN SYSTEM) */}
        {totalItems > 0 && (
          <div className="print-hidden">
            <TablePagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={totalItems}
              itemsPerPage={itemsPerPage}
              onPageChange={setCurrentPage}
              onItemsPerPageChange={setItemsPerPage}
              pageSizeOptions={[15, 25, 50, 100]}
            />
          </div>
        )}
      </div>
    </div>
  );
}
