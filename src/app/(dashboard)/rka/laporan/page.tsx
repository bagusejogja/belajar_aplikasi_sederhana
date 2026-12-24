"use client";

import React, { useState, useEffect, useMemo } from 'react';
import {
  Layers, Download, RefreshCw, Building2, Search,
  ChevronDown, ChevronUp, FolderTree, BookOpen, Sparkles,
  PieChart, ArrowRight, Wand2, X, FileSpreadsheet, FileText, Check, RotateCcw,
  ChevronLeft, ChevronRight, Eye, EyeOff, Filter, Wallet, TrendingUp, TrendingDown,
  Settings2, Plus, Minus, Trash2, ArrowUp, ArrowDown, Tag, Hash, Edit3, Landmark, DollarSign, Target, Lock, ShieldAlert, Scissors
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Table, TableHeader, TableBody, TableRow, TableHead, TableCell
} from '@/components/ui/table';
import * as XLSX from 'xlsx';
import ExcelJS from 'exceljs';
import {
  Document, Packer, Paragraph, Table as DocxTable, TableCell as DocxTableCell,
  TableRow as DocxTableRow, WidthType, BorderStyle, TextRun, AlignmentType,
  PageOrientation, ShadingType, VerticalAlign, HeightRule
} from 'docx';
import toast from 'react-hot-toast';
import Link from 'next/link';
import VersiAnggaranSelector from '@/components/rka/VersiAnggaranSelector';
import RkaHelpModal from '@/components/rka/RkaHelpModal';
import LampiranRkaView from '@/components/rka/LampiranRkaView';
import SarprasRkaView from '@/components/rka/SarprasRkaView';
import TemplateLaporan2View from '@/components/rka/TemplateLaporan2View';
import KinerjaRkaView from '@/components/rka/KinerjaRkaView';
import KajianRisikoRkaView from '@/components/rka/KajianRisikoRkaView';
import RktRkaView from '@/components/rka/RktRkaView';
import TujuanSasaranProgramView from '@/components/rka/TujuanSasaranProgramView';
import { appendTujuanSasaranProgramWorksheet, exportTujuanSasaranProgramWord } from '@/lib/rka/tujuanSasaranProgram';
import {
  exportRekapGroupWordMultiSection,
  REKAP_WORD_SECTION_OPTIONS,
  RekapWordSectionKey,
} from '@/lib/rka/exportRekapUnitWord';
import { getIkuLabelByKegiatan } from '@/lib/rka/rktData';
import AkunPembentukTooltip from '@/components/rka/AkunPembentukTooltip';
import EfisiensiSimulatorModal from '@/components/rka/EfisiensiSimulatorModal';
import { computeLampiranRka, isExcludedByKemenRules, LampiranRkaResult } from '@/lib/rka/lampiranRkaTemplate';

// Definisi Struktur Template Slide / PPT Proposal RKAT
// Definisi Struktur Template Slide / PPT Proposal RKAT (3 Jenjang: 1. Subtotal Kelompok, 2. Pos / Subtotal Anaknya, 3. Rincian Data)
interface PptTemplateItem {
  id: string;
  label: string;
  matchKeys?: string[];
  is_sum?: boolean;
  subItems?: PptTemplateItem[];
}

interface PptTemplateSection {
  id: string;
  title: string;
  items: PptTemplateItem[];
}

interface PptTemplateConfig {
  penerimaanTitle: string;
  penerimaanSections: PptTemplateSection[];
  penerimaanLainnyaLabel: string;
  pengeluaranTitle: string;
  pengeluaranSections: PptTemplateSection[];
  pengeluaranItems?: PptTemplateItem[];
  pengeluaranLainnyaLabel: string;
}

import { isPptKeyMatch } from '@/lib/rka-ppt-mapping';

// Model Hierarki Baris Slide Format Proposal PPT (Sesuai Komparasi Laporan & Screenshot Pengguna)
interface PptSlideRow {
  id: string;
  keterangan: string;
  level: number; // 0, 1, 2, 3
  is_sum: boolean;
  is_bold: boolean;
  matchKeys?: string[];
  type: 'penerimaan' | 'pengeluaran' | 'summary';
}

// Susunan Standar Slide Presentasi / PPT Proposal RKAT (Diselaraskan 1:1 dengan Master Akun Komparasi Laporan)
const DEFAULT_PPT_TREE: PptSlideRow[] = [
  // PENERIMAAN (Level 0)
  { id: 'h_pen', keterangan: 'PENERIMAAN', level: 0, is_sum: false, is_bold: true, type: 'penerimaan' },

  // 1. Dana Pemerintah
  { id: 'pen_pem', keterangan: 'Jumlah Penerimaan Dana Pemerintah', level: 1, is_sum: true, is_bold: true, type: 'penerimaan' },
  { id: 'pen_gaji', keterangan: 'Penerimaan Gaji dan Tunjangan PNS', level: 2, is_sum: false, is_bold: true, matchKeys: ['gaji', 'tunjangan pns', 'pns'], type: 'penerimaan' },
  { id: 'pen_bp_ptnbh', keterangan: 'Bantuan Pendanaan PTN Badan Hukum', level: 2, is_sum: false, is_bold: true, matchKeys: ['bantuan pendanaan', 'ptn badan hukum', 'bp ptn bh', 'ptnbh', 'bpptnbh', '42103'], type: 'penerimaan' },
  { id: 'pen_pem_lain', keterangan: 'Penerimaan Pemerintah lainnya', level: 2, is_sum: true, is_bold: true, type: 'penerimaan' },
  { id: 'pen_penelitian', keterangan: 'Penelitian', level: 3, is_sum: false, is_bold: false, matchKeys: ['penelitian'], type: 'penerimaan' },
  { id: 'pen_beasiswa', keterangan: 'Beasiswa dan Kontrak Kerjasama Pemerintah', level: 3, is_sum: false, is_bold: false, matchKeys: ['beasiswa', 'kontrak kerjasama'], type: 'penerimaan' },
  { id: 'pen_jica', keterangan: 'HIBAH GDG LOAN JICA', level: 3, is_sum: false, is_bold: false, matchKeys: ['jica', 'loan jica'], type: 'penerimaan' },
  { id: 'pen_dapt', keterangan: 'Penerimaan DAPT', level: 3, is_sum: false, is_bold: false, matchKeys: ['dapt'], type: 'penerimaan' },
  { id: 'pen_iku', keterangan: 'Insentif Capaian IKU', level: 3, is_sum: false, is_bold: false, matchKeys: ['iku', 'insentif iku', 'capaian iku'], type: 'penerimaan' },
  { id: 'pen_stp', keterangan: 'HIBAH SCIENCE TECHNO PARK -ADB', level: 3, is_sum: false, is_bold: false, matchKeys: ['science techno park', 'techno park', 'stp', 'prime step', 'adb'], type: 'penerimaan' },
  { id: 'pen_puapt', keterangan: 'HIBAH PUAPT', level: 3, is_sum: false, is_bold: false, matchKeys: ['puapt'], type: 'penerimaan' },
  { id: 'pen_equity', keterangan: 'EQUITY', level: 3, is_sum: false, is_bold: false, matchKeys: ['equity'], type: 'penerimaan' },
  { id: 'pen_revitalisasi', keterangan: 'Pendamping Program Revitalisasi PTN 2024', level: 3, is_sum: false, is_bold: false, matchKeys: ['revitalisasi'], type: 'penerimaan' },

  // 2. Dana Masyarakat
  { id: 'pen_masyarakat', keterangan: 'Jumlah Penerimaan Dana Masyarakat', level: 1, is_sum: true, is_bold: true, type: 'penerimaan' },
  { id: 'pen_pendidikan', keterangan: 'Penerimaan Pendidikan', level: 2, is_sum: true, is_bold: true, type: 'penerimaan' },
  { id: 'pen_pend_utama', keterangan: 'Penerimaan Pendidikan Utama', level: 3, is_sum: false, is_bold: false, matchKeys: ['pendidikan utama', 's1', 's2', 's3', 'vokasi', 'ukt', 'sarjana', 'magister', 'doktor'], type: 'penerimaan' },
  { id: 'pen_pend_lain', keterangan: 'Penerimaan Pendidikan Lainnya', level: 3, is_sum: false, is_bold: false, matchKeys: ['pendidikan lainnya', 'seleksi', 'registrasi', 'admisi'], type: 'penerimaan' },
  { id: 'pen_non_pend', keterangan: 'Penerimaan Non Pendidikan', level: 2, is_sum: true, is_bold: true, type: 'penerimaan' },
  { id: 'pen_hibah_donasi', keterangan: 'Penerimaan Hibah dan Donasi', level: 3, is_sum: false, is_bold: false, matchKeys: ['hibah dan donasi', 'donasi'], type: 'penerimaan' },
  { id: 'pen_jasa_univ', keterangan: 'Penerimaan Jasa Universitas', level: 3, is_sum: false, is_bold: false, matchKeys: ['jasa universitas', 'jasa'], type: 'penerimaan' },
  { id: 'pen_aset', keterangan: 'Penerimaan Pemanfaatan Aset', level: 3, is_sum: false, is_bold: false, matchKeys: ['aset', 'sewa'], type: 'penerimaan' },
  { id: 'pen_kerjasama', keterangan: 'Penerimaan Kerjasama', level: 3, is_sum: false, is_bold: false, matchKeys: ['kerjasama'], type: 'penerimaan' },
  { id: 'pen_upu', keterangan: 'Penerimaan dari UPU', level: 3, is_sum: false, is_bold: false, matchKeys: ['upu'], type: 'penerimaan' },
  { id: 'pen_pinjaman', keterangan: 'Pinjaman Dalam Negeri', level: 3, is_sum: false, is_bold: false, matchKeys: ['pinjaman'], type: 'penerimaan' },
  { id: 'pen_cadangan', keterangan: 'cadangana ', level: 3, is_sum: false, is_bold: false, matchKeys: ['cadangan'], type: 'penerimaan' },

  // Total Penerimaan
  { id: 'tot_pen', keterangan: 'JUMLAH PENERIMAAN', level: 0, is_sum: true, is_bold: true, type: 'summary' },

  // PENGELUARAN (Level 0)
  { id: 'h_peng', keterangan: 'PENGELUARAN', level: 0, is_sum: false, is_bold: true, type: 'pengeluaran' },
  { id: 'peng_pegawai', keterangan: 'Belanja Pegawai', level: 1, is_sum: false, is_bold: true, matchKeys: ['pegawai', 'gaji', 'honor', 'remun', 'tunjangan'], type: 'pengeluaran' },
  { id: 'peng_barang_jasa', keterangan: 'Belanja Barang & Jasa', level: 1, is_sum: false, is_bold: true, matchKeys: ['barang', 'jasa', 'konsumsi', 'atk'], type: 'pengeluaran' },
  { id: 'peng_pemeliharaan', keterangan: 'Belanja Perbaikan dan Pemeliharaan', level: 1, is_sum: false, is_bold: true, matchKeys: ['pemeliharaan', 'perbaikan', 'gedung', 'peralatan'], type: 'pengeluaran' },
  { id: 'peng_perjalanan', keterangan: 'Belanja Perjalanan', level: 1, is_sum: false, is_bold: true, matchKeys: ['perjalanan', 'dinas'], type: 'pengeluaran' },
  { id: 'peng_modal', keterangan: 'Belanja Modal', level: 1, is_sum: false, is_bold: true, matchKeys: ['modal', 'investasi', 'aset tetap'], type: 'pengeluaran' },
  { id: 'peng_stp', keterangan: 'Belanja SCIENCE TECHNO PARK -ADB', level: 1, is_sum: false, is_bold: false, matchKeys: ['science techno park', 'techno', 'adb', 'stp'], type: 'pengeluaran' },
  { id: 'peng_puapt', keterangan: 'Belanja PUAPT', level: 1, is_sum: false, is_bold: false, matchKeys: ['puapt'], type: 'pengeluaran' },
  { id: 'peng_revitalisasi', keterangan: 'Belanja Pendamping Program Revitalisasi PTN 2024', level: 1, is_sum: false, is_bold: false, matchKeys: ['revitalisasi'], type: 'pengeluaran' },
  { id: 'peng_equity', keterangan: 'Belanja EQUITY', level: 1, is_sum: false, is_bold: false, matchKeys: ['equity'], type: 'pengeluaran' },

  // Total Pengeluaran
  { id: 'tot_peng', keterangan: 'JUMLAH PENGELUARAN', level: 0, is_sum: true, is_bold: true, type: 'summary' },

  // Surplus Defisit
  { id: 'surplus_defisit', keterangan: 'SURPLUS/(DEFISIT) ANGGARAN', level: 0, is_sum: true, is_bold: true, type: 'summary' },
];

const DEFAULT_PPT_TEMPLATE: PptTemplateConfig = {
  penerimaanTitle: 'PENERIMAAN',
  penerimaanSections: [
    {
      id: 'dana_pemerintah',
      title: 'Jumlah Penerimaan Dana Pemerintah',
      items: [
        {
          id: 'gaji_pns',
          label: 'Penerimaan Gaji dan Tunjangan PNS',
          matchKeys: ['gaji', 'tunjangan pns', 'pns'],
          is_sum: false,
          subItems: []
        },
        {
          id: 'bp_ptnbh',
          label: 'Bantuan Pendanaan PTN Badan Hukum',
          matchKeys: ['bantuan pendanaan', 'ptn badan hukum', 'bp ptn bh', 'ptnbh', 'bpptnbh', '42103'],
          is_sum: false,
          subItems: []
        },
        {
          id: 'pem_lainnya',
          label: 'Penerimaan Pemerintah lainnya',
          is_sum: true,
          matchKeys: [],
          subItems: [
            { id: 'penelitian', label: 'Penelitian', matchKeys: ['penelitian'], is_sum: false, subItems: [] },
            { id: 'beasiswa_pemerintah', label: 'Beasiswa dan Kontrak Kerjasama Pemerintah', matchKeys: ['beasiswa', 'kontrak kerjasama'], is_sum: false, subItems: [] },
            { id: 'stp', label: 'HIBAH SCIENCE TECHNO PARK -ADB', matchKeys: ['science techno park', 'techno park', 'stp', 'prime step', 'adb'], is_sum: false, subItems: [] },
            { id: 'equity', label: 'EQUITY', matchKeys: ['equity'], is_sum: false, subItems: [] }
          ]
        }
      ]
    },
    {
      id: 'dana_masyarakat',
      title: 'Jumlah Penerimaan Dana Masyarakat',
      items: [
        {
          id: 'pendidikan',
          label: 'Penerimaan Pendidikan',
          is_sum: true,
          matchKeys: [],
          subItems: [
            { id: 'pend_utama', label: 'Penerimaan Pendidikan Utama', matchKeys: ['pendidikan utama', 's1', 's2', 's3', 'vokasi', 'ukt', 'sarjana', 'magister', 'doktor'], is_sum: false, subItems: [] },
            { id: 'pend_lainnya', label: 'Penerimaan Pendidikan Lainnya', matchKeys: ['pendidikan lainnya', 'seleksi', 'registrasi', 'admisi'], is_sum: false, subItems: [] }
          ]
        },
        {
          id: 'non_pendidikan',
          label: 'Penerimaan Non Pendidikan',
          is_sum: true,
          matchKeys: [],
          subItems: [
            { id: 'hibah', label: 'Penerimaan Hibah dan Donasi', matchKeys: ['hibah dan donasi', 'donasi'], is_sum: false, subItems: [] },
            { id: 'jasa', label: 'Penerimaan Jasa Universitas', matchKeys: ['jasa universitas', 'jasa'], is_sum: false, subItems: [] },
            { id: 'aset', label: 'Penerimaan Pemanfaatan Aset', matchKeys: ['aset', 'sewa'], is_sum: false, subItems: [] },
            { id: 'kerjasama', label: 'Penerimaan Kerjasama', matchKeys: ['kerjasama'], is_sum: false, subItems: [] },
            { id: 'upu', label: 'Penerimaan dari UPU', matchKeys: ['upu'], is_sum: false, subItems: [] }
          ]
        }
      ]
    }
  ],
  penerimaanLainnyaLabel: 'Penerimaan Lainnya / Surplus TA Lalu',
  pengeluaranTitle: 'PENGELUARAN',
  pengeluaranSections: [
    {
      id: 'belanja_operasional',
      title: 'I. Belanja Operasional',
      items: [
        { id: 'pegawai', label: 'Belanja Pegawai', matchKeys: ['pegawai'], is_sum: false, subItems: [] },
        { id: 'barang_jasa', label: 'Belanja Barang & Jasa', matchKeys: ['barang'], is_sum: false, subItems: [] },
        { id: 'pemeliharaan', label: 'Belanja Perbaikan dan Pemeliharaan', matchKeys: ['pemeliharaan', 'perbaikan'], is_sum: false, subItems: [] },
        { id: 'perjalanan', label: 'Belanja Perjalanan', matchKeys: ['perjalanan'], is_sum: false, subItems: [] },
      ]
    },
    {
      id: 'belanja_modal_investasi',
      title: 'II. Belanja Modal / Investasi',
      items: [
        { id: 'modal', label: 'Belanja Modal', matchKeys: ['modal'], is_sum: false, subItems: [] },
        { id: 'antar_unit', label: 'Belanja Transfer Antar Unit', matchKeys: ['antar unit', 'transfer'], is_sum: false, subItems: [] },
      ]
    },
    {
      id: 'program_khusus',
      title: 'III. Program Strategis & Khusus',
      items: [
        { id: 'techno_park', label: 'Belanja SCIENCE TECHNO PARK - ADB', matchKeys: ['science techno park', 'techno', 'adb', 'stp'], is_sum: false, subItems: [] },
        { id: 'puapt', label: 'Belanja PUAPT', matchKeys: ['puapt'], is_sum: false, subItems: [] },
        { id: 'equity', label: 'EQUITY', matchKeys: ['equity'], is_sum: false, subItems: [] },
      ]
    }
  ],
  pengeluaranLainnyaLabel: 'Belanja Lainnya / Penunjang'
};

// Autocomplete Filter Unit Kerja Component (Input Langsung di Box tanpa klik dua kali)
function UnitAutocompleteFilter({
  units,
  selectedUnit,
  onSelect
}: {
  units: string[];
  selectedUnit: string;
  onSelect: (unit: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const isAll = selectedUnit === 'ALL' || selectedUnit === '*' || !selectedUnit;

  const filteredUnits = useMemo(() => {
    if (!query.trim()) return units;
    return units.filter(u => u.toLowerCase().includes(query.toLowerCase()));
  }, [units, query]);

  const allOptions = useMemo(() => {
    return ['ALL', ...filteredUnits];
  }, [filteredUnits]);

  const handleFocus = () => {
    setIsOpen(true);
    setQuery('');
    setHighlightedIndex(0);
  };

  const handleSelectOption = (unit: string) => {
    onSelect(unit);
    setIsOpen(false);
    setQuery('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'Enter') {
        setIsOpen(true);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex(prev => (prev + 1) % allOptions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex(prev => (prev - 1 + allOptions.length) % allOptions.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (allOptions[highlightedIndex]) {
        handleSelectOption(allOptions[highlightedIndex]);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  return (
    <div className="relative w-full sm:w-64">
      <div className="relative w-full flex items-center">
        <input
          type="text"
          value={isOpen ? query : (isAll ? 'Semua Unit Kerja' : selectedUnit)}
          onChange={e => {
            setQuery(e.target.value);
            setHighlightedIndex(0);
            if (!isOpen) setIsOpen(true);
          }}
          onFocus={handleFocus}
          onKeyDown={handleKeyDown}
          placeholder="Ketik cari nama unit..."
          className="w-full h-8 pl-3 pr-10 text-xs rounded-xl border border-gray-200 bg-white hover:border-blue-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 text-gray-800 font-semibold transition-all shadow-2xs cursor-text placeholder:font-normal placeholder:text-gray-400"
        />
        <div className="absolute right-2 flex items-center gap-0.5">
          {(!isAll || query) && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelect('ALL');
                setQuery('');
              }}
              title="Reset ke Semua Unit"
              className="p-1 hover:bg-gray-100 rounded-md text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
            >
              <X size={12} />
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsOpen(prev => !prev)}
            className="p-1 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
          >
            <ChevronDown size={13} className={`transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </div>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setIsOpen(false)}
          />
          <div className="absolute left-0 top-full mt-1.5 w-72 sm:w-80 max-h-72 bg-white rounded-2xl border border-gray-200 shadow-xl z-50 overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-100">
            <div className="p-2 border-b border-gray-100 bg-gray-50 flex items-center justify-between text-[11px] text-gray-500 font-medium">
              <span>Pilih Unit Kerja ({filteredUnits.length} hasil)</span>
              <span className="text-[10px] text-gray-400 font-mono">↑↓ Enter</span>
            </div>

            <div className="overflow-y-auto divide-y divide-gray-50 max-h-60 text-xs">
              <div
                onClick={() => handleSelectOption('ALL')}
                onMouseEnter={() => setHighlightedIndex(0)}
                className={`p-2.5 font-bold cursor-pointer transition-colors flex items-center justify-between ${isAll ? 'bg-blue-50 text-blue-700' : 'text-gray-700 hover:bg-gray-50'
                  } ${highlightedIndex === 0 ? 'bg-blue-50/70 text-blue-800' : ''}`}
              >
                <span>🏢 Semua Unit Kerja</span>
                {isAll && <Check size={14} className="text-blue-600" />}
              </div>

              {filteredUnits.length === 0 ? (
                <div className="p-4 text-center text-xs text-gray-400 italic">
                  Unit &quot;{query}&quot; tidak ditemukan.
                </div>
              ) : (
                filteredUnits.map((unit, idx) => {
                  const optIndex = idx + 1;
                  const isSelected = selectedUnit === unit;
                  const isHighlighted = highlightedIndex === optIndex;
                  return (
                    <div
                      key={unit}
                      onClick={() => handleSelectOption(unit)}
                      onMouseEnter={() => setHighlightedIndex(optIndex)}
                      className={`p-2.5 cursor-pointer transition-colors flex items-center justify-between ${isSelected ? 'bg-blue-50 text-blue-700 font-bold' : 'text-gray-700 hover:bg-gray-50'
                        } ${isHighlighted ? 'bg-blue-50/70 text-blue-800' : ''}`}
                    >
                      <span className="truncate">{unit}</span>
                      {isSelected && <Check size={14} className="text-blue-600 shrink-0 ml-1" />}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// Definisi Tipe dan Komponen Struktur 3-Level Hierarkis Murni (Tabel Tanpa Kotak-Kotak Sesuai /review)
interface DetailGroupUnit {
  unit: string;
  totalPagu: number;
  count: number;
  rows: any[];
}

interface DetailGroupAkun {
  namaAkun: string;
  totalPagu: number;
  totalUnits: number;
  totalRows: number;
  units: DetailGroupUnit[];
}

// Komponen Level 3: Rincian Transaksi dengan Paging Mandiri per Unit Kerja
function InlineUnitDetailRows({
  unitGroup,
  subtab,
  formatRp
}: {
  unitGroup: DetailGroupUnit;
  subtab: 'belanja' | 'penerimaan';
  formatRp: (val: number) => string;
}) {
  const [page, setPage] = useState(1);
  const rowsPerPage = 10;
  const totalRows = unitGroup.rows.length;
  const totalPages = Math.ceil(totalRows / rowsPerPage) || 1;
  const paginatedRows = useMemo(() => {
    return unitGroup.rows.slice((page - 1) * rowsPerPage, page * rowsPerPage);
  }, [unitGroup.rows, page]);

  return (
    <div className="w-full bg-slate-50/70 p-1.5 sm:p-2 border-y border-slate-200">
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-2xs">
        <table className="w-full text-xs text-left border-collapse">
          {subtab === 'penerimaan' ? (
            <>
              <thead className="bg-[#1f73a5] text-white font-bold text-[10px] border-b border-[#185c84] uppercase tracking-wider">
                <tr>
                  <th className="py-1.5 px-2.5 text-center w-10">#</th>
                  <th className="py-1.5 px-2.5 min-w-[280px]">Keterangan &amp; Rincian Penerimaan</th>
                  <th className="py-1.5 px-2.5 w-48 text-center">Volume &amp; Tarif</th>
                  <th className="py-1.5 px-2.5 w-44 text-center">Sumber Dana &amp; Status</th>
                  <th className="py-1.5 px-2.5 min-w-[160px] text-right pr-4">Pagu Penerimaan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {paginatedRows.map((row, idx) => {
                  const num = (page - 1) * rowsPerPage + idx + 1;
                  const pagu = Number(row.renterima_pagu) || 0;
                  const tarif = Number(row.renterima_tarif) || 0;
                  const vol = Number(row.renterima_volume) || 0;
                  return (
                    <tr key={row.renterima_id || idx} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-1.5 px-2.5 text-center text-slate-400 font-mono text-[11px] align-middle">{num}</td>
                      <td className="py-1.5 px-2.5 align-middle">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold text-slate-900 text-xs">{row.keterangan || row.nama_akun_penerimaan || '-'}</span>
                          {row.tahun && <span className="text-[10px] text-slate-400 font-mono">({row.tahun})</span>}
                        </div>
                      </td>
                      <td className="py-1.5 px-2.5 align-middle text-center">
                        <div className="flex items-center justify-center gap-1.5 font-mono text-xs">
                          <span className="font-bold text-slate-800">{vol.toLocaleString('id-ID')} Vol</span>
                          <span className="text-slate-400 text-[10px]">@</span>
                          <span className="text-slate-600 font-medium">Rp {formatRp(tarif)}</span>
                        </div>
                      </td>
                      <td className="py-1.5 px-2.5 align-middle text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <span className="text-[10px] text-slate-600 font-medium">{row.sumber_dana || 'Dana Masyarakat'}</span>
                          <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[9px] px-1.5 py-0 font-bold">
                            {row.status || 'Aktif'}
                          </Badge>
                        </div>
                      </td>
                      <td className="py-1.5 px-2.5 align-middle text-right pr-4">
                        <span className="font-black font-mono text-emerald-950 text-xs">Rp {formatRp(pagu)}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </>
          ) : (
            <>
              <thead className="bg-[#1f73a5] text-white font-bold text-[10px] border-b border-[#185c84] uppercase tracking-wider">
                <tr>
                  <th className="py-1.5 px-2.5 text-center w-10">#</th>
                  <th className="py-1.5 px-2.5 min-w-[260px]">Kegiatan &amp; Lingkup</th>
                  <th className="py-1.5 px-2.5 min-w-[280px]">Uraian Belanja</th>
                  <th className="py-1.5 px-2.5 w-40 text-center">Prioritas &amp; TA</th>
                  <th className="py-1.5 px-2.5 min-w-[160px] text-right pr-4">Pagu Anggaran</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {paginatedRows.map((row, idx) => {
                  const num = (page - 1) * rowsPerPage + idx + 1;
                  const ang = Number(row.anggaran) || 0;
                  return (
                    <tr key={row.id || idx} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-1.5 px-2.5 text-center text-slate-400 font-mono text-[11px] align-middle">{num}</td>
                      <td className="py-1.5 px-2.5 align-middle">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold text-slate-900 text-xs">{row.kegiatan || '-'}</span>
                          {row.lingkup_kegiatan && (
                            <span className="text-[10px] text-indigo-700 font-medium">[{row.lingkup_kegiatan}]</span>
                          )}
                        </div>
                      </td>
                      <td className="py-1.5 px-2.5 align-middle">
                        <div className="font-medium text-slate-800 text-xs leading-tight">{row.uraian_belanja || '-'}</div>
                      </td>
                      <td className="py-1.5 px-2.5 align-middle text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <span className="inline-block px-1.5 py-0.2 bg-slate-100 text-slate-700 rounded text-[10px] font-bold font-mono">
                            TA {row.tahun_anggaran || '-'}
                          </span>
                          {row.prioritas && (
                            <span className="text-[10px] text-slate-500 font-medium">[{row.prioritas}]</span>
                          )}
                        </div>
                      </td>
                      <td className="py-1.5 px-2.5 align-middle text-right pr-4">
                        <span className="font-black font-mono text-slate-950 text-xs">Rp {formatRp(ang)}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </>
          )}
        </table>
      </div>

      {/* Pagination Controls Level 3 */}
      {totalRows > rowsPerPage && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-2 pt-2 text-[11px] text-slate-600 font-medium">
          <span>
            Menampilkan rincian <strong>{(page - 1) * rowsPerPage + 1}</strong> s.d. <strong>{Math.min(page * rowsPerPage, totalRows)}</strong> dari <strong>{totalRows}</strong> total transaksi
          </span>
          <div className="flex items-center gap-1.5 self-end sm:self-auto">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page === 1}
              onClick={() => setPage(p => Math.max(1, p - 1))}
              className="h-6 px-2 text-[11px] font-bold rounded-md bg-white hover:bg-slate-100 border-slate-300 cursor-pointer"
            >
              ‹ Sebelumnya
            </Button>
            <span className="px-2 py-0.5 font-bold font-mono text-slate-700 bg-white rounded border border-slate-200">
              Hal {page} / {totalPages}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page === totalPages}
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              className="h-6 px-2 text-[11px] font-bold rounded-md bg-white hover:bg-slate-100 border-slate-300 cursor-pointer"
            >
              Berikutnya ›
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

// Komponen Tabel Hierarki Terpadu (Akun -> Unit -> Detail dengan Paging)
function HierarchicalInlineTable({
  rows,
  type,
  formatRp
}: {
  rows: any[];
  type: 'belanja' | 'penerimaan';
  formatRp: (val: number) => string;
}) {
  const [openAkunSet, setOpenAkunSet] = useState<Set<string>>(new Set());
  const [openUnitSet, setOpenUnitSet] = useState<Set<string>>(new Set());

  // Kelompokkan data secara hierarkis: Akun -> Unit -> Rows
  const groupedAkunList: DetailGroupAkun[] = useMemo(() => {
    const akunMap: Record<string, {
      namaAkun: string;
      totalPagu: number;
      totalRows: number;
      unitMap: Record<string, { unit: string; totalPagu: number; count: number; rows: any[] }>;
    }> = {};

    rows.forEach(r => {
      const namaAkun = (type === 'penerimaan'
        ? (r.nama_akun_penerimaan || r.akun || 'Akun Penerimaan Tidak Terdefinisi')
        : (r.akun_detail || r.nama_akun || r.akun || 'Akun Belanja Tidak Terdefinisi')).trim();
      const unit = (type === 'penerimaan'
        ? (r.unit_kerja || 'Unit Kerja Tidak Terdefinisi')
        : (r.unit || 'Unit Kerja Tidak Terdefinisi')).trim();
      const pagu = type === 'penerimaan' ? (Number(r.renterima_pagu) || 0) : (Number(r.anggaran) || 0);

      if (!akunMap[namaAkun]) {
        akunMap[namaAkun] = { namaAkun, totalPagu: 0, totalRows: 0, unitMap: {} };
      }
      akunMap[namaAkun].totalPagu += pagu;
      akunMap[namaAkun].totalRows += 1;

      if (!akunMap[namaAkun].unitMap[unit]) {
        akunMap[namaAkun].unitMap[unit] = { unit, totalPagu: 0, count: 0, rows: [] };
      }
      akunMap[namaAkun].unitMap[unit].totalPagu += pagu;
      akunMap[namaAkun].unitMap[unit].count += 1;
      akunMap[namaAkun].unitMap[unit].rows.push(r);
    });

    const result = Object.values(akunMap).map(a => {
      const units = Object.values(a.unitMap).sort((u1, u2) =>
        u1.unit.localeCompare(u2.unit, 'id', { numeric: true, sensitivity: 'base' })
      );
      return {
        namaAkun: a.namaAkun,
        totalPagu: a.totalPagu,
        totalUnits: units.length,
        totalRows: a.totalRows,
        units
      };
    });

    return result.sort((a, b) => a.namaAkun.localeCompare(b.namaAkun, 'id', { numeric: true, sensitivity: 'base' }));
  }, [rows, type]);

  const isAllOpen = useMemo(() => {
    return groupedAkunList.length > 0 && openAkunSet.size === groupedAkunList.length;
  }, [groupedAkunList, openAkunSet]);

  const expandAll = () => {
    const allAkun = new Set(groupedAkunList.map(a => a.namaAkun));
    const allUnits = new Set<string>();
    groupedAkunList.forEach(a => {
      a.units.forEach(u => {
        allUnits.add(`${a.namaAkun}___${u.unit}`);
      });
    });
    setOpenAkunSet(allAkun);
    setOpenUnitSet(allUnits);
  };

  const collapseAll = () => {
    setOpenAkunSet(new Set());
    setOpenUnitSet(new Set());
  };

  const toggleAkun = (namaAkun: string) => {
    setOpenAkunSet(prev => {
      const next = new Set(prev);
      if (next.has(namaAkun)) next.delete(namaAkun);
      else next.add(namaAkun);
      return next;
    });
  };

  const toggleUnit = (key: string) => {
    setOpenUnitSet(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  if (groupedAkunList.length === 0) {
    return (
      <div className="p-4 text-center text-xs text-slate-400 italic bg-white rounded-lg border border-slate-200">
        Tidak ada data rincian untuk pos ini.
      </div>
    );
  }

  return (
    <div className="w-full overflow-x-auto rounded-xl border border-slate-300 bg-white shadow-xs">
      <table className="w-full text-xs text-left border-collapse">
        <thead>
          <tr className="bg-slate-200/90 text-slate-800 font-bold border-b border-slate-300 text-[11px] uppercase tracking-wide">
            <th className="w-12 text-center text-slate-700 text-xs uppercase font-bold py-1 px-1">
              <button
                type="button"
                onClick={isAllOpen ? collapseAll : expandAll}
                className={`px-1.5 py-1 mx-auto rounded-md flex items-center justify-center gap-1 font-black text-[11px] transition-all shadow-2xs cursor-pointer border ${isAllOpen
                  ? 'bg-indigo-600 text-white border-indigo-700 hover:bg-indigo-700'
                  : 'bg-white hover:bg-indigo-50 text-indigo-700 border-indigo-200'
                  }`}
                title={isAllOpen ? "Tutup Semua Rincian Akun & Unit" : "Buka Semua Rincian Akun & Unit"}
              >
                {isAllOpen ? <Minus size={11} /> : <Plus size={11} />}
                <span>#</span>
              </button>
            </th>
            <th className="px-4 py-2.5">Akun (Anak 1) / Unit Kerja (Anak 2) / Detail Transaksi (Anak 3)</th>
            <th className="px-4 py-2.5 text-center w-36">Jumlah Data</th>
            <th className="px-4 py-2.5 text-right w-44 pr-4">Pagu Anggaran</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {groupedAkunList.map((akun, aIdx) => {
            const isAkunOpen = openAkunSet.has(akun.namaAkun);

            return (
              <React.Fragment key={akun.namaAkun + aIdx}>
                {/* LEVEL 1: NAMA_AKUN */}
                <tr
                  onClick={() => toggleAkun(akun.namaAkun)}
                  className="bg-[#eef5fa] hover:bg-[#e2edf5] border-b border-slate-200 cursor-pointer transition-colors font-bold text-slate-900"
                >
                  <td className="px-3 py-2.5 text-center align-middle">
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); toggleAkun(akun.namaAkun); }}
                      className="w-5 h-5 rounded flex items-center justify-center bg-blue-200 hover:bg-blue-300 text-blue-900 text-xs font-bold transition-colors shadow-2xs mx-auto cursor-pointer"
                    >
                      {isAkunOpen ? <Minus size={11} /> : <Plus size={11} />}
                    </button>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2 font-black text-slate-900 text-xs">
                      <Tag size={13} className="text-blue-600 shrink-0" />
                      <span>{akun.namaAkun}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-100/80 text-blue-900 border border-blue-200 font-mono">
                        {akun.units.length} Unit Kerja
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-center font-mono text-slate-600 text-xs font-semibold">
                    {akun.totalRows.toLocaleString('id-ID')} Rincian
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono font-black text-slate-900 text-xs pr-4">
                    Rp {formatRp(akun.totalPagu)}
                  </td>
                </tr>

                {/* LEVEL 2: UNIT (BILA AKUN DIBUKA) */}
                {isAkunOpen && akun.units.map((unitGroup, uIdx) => {
                  const unitKey = `${akun.namaAkun}___${unitGroup.unit}`;
                  const isUnitOpen = openUnitSet.has(unitKey);

                  return (
                    <React.Fragment key={unitKey + uIdx}>
                      <tr
                        onClick={() => toggleUnit(unitKey)}
                        className="bg-white hover:bg-slate-50/80 border-b border-slate-100 cursor-pointer transition-colors text-slate-800"
                      >
                        <td className="px-3 py-2 text-center align-middle pl-6">
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); toggleUnit(unitKey); }}
                            className="w-4 h-4 rounded flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold transition-colors shadow-2xs mx-auto cursor-pointer"
                          >
                            {isUnitOpen ? <Minus size={9} /> : <Plus size={9} />}
                          </button>
                        </td>
                        <td className="px-4 py-2 pl-8">
                          <div className="flex items-center gap-2 font-bold text-slate-800 text-xs">
                            <Building2 size={13} className="text-slate-500 shrink-0" />
                            <span>{unitGroup.unit}</span>
                            <span className="text-[10px] font-normal px-2 py-0.2 rounded bg-slate-100 text-slate-600 font-mono border border-slate-200">
                              {unitGroup.rows.length} Transaksi
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-2 text-center font-mono text-slate-500 text-xs">
                          {unitGroup.rows.length} Transaksi
                        </td>
                        <td className="px-4 py-2 text-right font-mono font-bold text-slate-800 text-xs pr-4">
                          Rp {formatRp(unitGroup.totalPagu)}
                        </td>
                      </tr>

                      {/* LEVEL 3: DETAIL TABLE DENGAN PAGINATION (BILA UNIT DIBUKA) */}
                      {isUnitOpen && (
                        <tr>
                          <td colSpan={4} className="p-0 border-b-2 border-slate-200">
                            <InlineUnitDetailRows
                              unitGroup={unitGroup}
                              subtab={type}
                              formatRp={formatRp}
                            />
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// Helper filter penerimaan global
const isLuncuranPenerimaan = (r: any) => {
  const akun = String(r.nama_akun_penerimaan || r.akun || r.kode_akun || '').trim();
  const fp = (r.format_proposal || '').toLowerCase();
  const ket = (r.keterangan || '').toLowerCase();
  return akun.startsWith('40101') || fp.includes('surplus') || fp.includes('luncuran') || ket.includes('surplus anggaran tahun sebelumnya');
};

const isPendidikanPenerimaan = (r: any) => {
  if (isLuncuranPenerimaan(r)) return false;
  const rawAkun = String(r.nama_akun_penerimaan || r.akun || r.kode_akun || '').trim();
  const codeOnly = String(r.akun || r.kode_akun || '').trim();
  const uraian = String(r.uraian_penerimaan || r.uraian || '').toLowerCase();
  return (
    rawAkun.startsWith('411') || rawAkun.startsWith('412') ||
    codeOnly.startsWith('411') || codeOnly.startsWith('412') ||
    rawAkun.toLowerCase().includes('pendidikan') ||
    uraian.includes('pendidikan') || uraian.includes('s1') || uraian.includes('s2') || uraian.includes('s3') || uraian.includes('ukt')
  );
};

// Helper filter belanja global
const isModalBelanja = (r: any, modeLaporan: string = 'proposal rkat') => {
  const akun = String(r.akun_detail || r.kode_akun || r.nama_akun || '').trim();
  const tagsVal = (r.tags && r.tags[modeLaporan]) || r.identifikasi_lain || r.kategori_belanja || '';
  const val = (typeof tagsVal === 'string' ? tagsVal : '').toLowerCase();
  return akun.startsWith('55') || val.includes('modal');
};

// Komponen Tabel Hierarki Rincian Berdasarkan Header Pos untuk Tab Rekap Group Unit Kerja
function UnitDetailHierarchyTable({
  unitData,
  rekapFormat,
  formatRp,
  modeLaporan,
  expandAllTrigger
}: {
  unitData: any;
  rekapFormat: 'fakultas' | 'fakultas_alokasi' | 'pusdi' | 'upu' | 'kptu';
  formatRp: (val: number) => string;
  modeLaporan: string;
  expandAllTrigger?: { expanded: boolean; id: number };
}) {
  const [openSections, setOpenSections] = useState<Set<string>>(new Set());
  const [openAkuns, setOpenAkuns] = useState<Set<string>>(new Set());

  // Bangun seksi-seksi berdasarkan format laporan yang aktif
  const sections = useMemo(() => {
    const penRows: any[] = unitData.penerimaanRows || [];
    const belRows: any[] = unitData.belanjaRows || [];

    // Helper kelompokkan baris berdasarkan Akun
    const groupRowsByAkun = (rows: any[], type: 'penerimaan' | 'belanja') => {
      const map: Record<string, { namaAkun: string; totalPagu: number; rows: any[] }> = {};
      rows.forEach(r => {
        const akun = (type === 'penerimaan'
          ? (r.nama_akun_penerimaan || r.akun || 'Akun Penerimaan Tidak Terdefinisi')
          : (r.akun_detail || r.nama_akun || r.akun || 'Akun Belanja Tidak Terdefinisi')).trim();
        const pagu = type === 'penerimaan' ? (Number(r.renterima_pagu) || 0) : (Number(r.anggaran) || 0);

        if (!map[akun]) {
          map[akun] = { namaAkun: akun, totalPagu: 0, rows: [] };
        }
        map[akun].totalPagu += pagu;
        map[akun].rows.push(r);
      });
      return Object.values(map).sort((a, b) => a.namaAkun.localeCompare(b.namaAkun, 'id', { numeric: true, sensitivity: 'base' }));
    };

    if (rekapFormat === 'upu') {
      const pRows = penRows.filter(r => !isLuncuranPenerimaan(r));
      const lRows = penRows.filter(r => isLuncuranPenerimaan(r));
      const opsRows = belRows.filter(r => !isModalBelanja(r));
      const modRows = belRows.filter(r => isModalBelanja(r));

      return [
        {
          id: 'upu_subsidi',
          headerNumber: '1',
          title: 'Subsidi',
          type: 'penerimaan' as const,
          totalPagu: unitData.subsidi ?? unitData.pagu ?? 0,
          rows: [],
          akunList: [],
          theme: { bg: 'bg-slate-50/80', badgeBg: 'bg-slate-200', badgeText: 'text-slate-700' }
        },
        {
          id: 'upu_penerimaan',
          headerNumber: '2',
          title: 'Penerimaan',
          type: 'penerimaan' as const,
          totalPagu: unitData.jumlahPenerimaan || pRows.reduce((a, c) => a + (Number(c.renterima_pagu) || 0), 0),
          rows: pRows,
          akunList: groupRowsByAkun(pRows, 'penerimaan'),
          theme: { bg: 'bg-emerald-50/70', badgeBg: 'bg-emerald-100', badgeText: 'text-emerald-900' }
        },
        {
          id: 'upu_luncuran',
          headerNumber: '3',
          title: 'Luncuran',
          type: 'penerimaan' as const,
          totalPagu: unitData.luncuran || lRows.reduce((a, c) => a + (Number(c.renterima_pagu) || 0), 0),
          rows: lRows,
          akunList: groupRowsByAkun(lRows, 'penerimaan'),
          theme: { bg: 'bg-teal-50/70', badgeBg: 'bg-teal-100', badgeText: 'text-teal-900' }
        },
        {
          id: 'upu_ops',
          headerNumber: '5',
          title: 'Pengeluaran Operasional',
          type: 'belanja' as const,
          totalPagu: unitData.operasional || opsRows.reduce((a, c) => a + (Number(c.anggaran) || 0), 0),
          rows: opsRows,
          akunList: groupRowsByAkun(opsRows, 'belanja'),
          theme: { bg: 'bg-slate-100/70', badgeBg: 'bg-slate-200', badgeText: 'text-slate-900' }
        },
        {
          id: 'upu_modal',
          headerNumber: '6',
          title: 'Investasi (Belanja Modal)',
          type: 'belanja' as const,
          totalPagu: unitData.modal || modRows.reduce((a, c) => a + (Number(c.anggaran) || 0), 0),
          rows: modRows,
          akunList: groupRowsByAkun(modRows, 'belanja'),
          theme: { bg: 'bg-amber-50/70', badgeBg: 'bg-amber-100', badgeText: 'text-amber-900' }
        }
      ];
    }

    if (rekapFormat === 'pusdi') {
      const pRows = penRows.filter(r => !isLuncuranPenerimaan(r));
      const lRows = penRows.filter(r => isLuncuranPenerimaan(r));
      const opsRows = belRows.filter(r => !isModalBelanja(r));
      const modRows = belRows.filter(r => isModalBelanja(r));

      return [
        {
          id: 'pusdi_penerimaan',
          headerNumber: '1',
          title: 'Penerimaan',
          type: 'penerimaan' as const,
          totalPagu: unitData.jumlahPenerimaan || pRows.reduce((a, c) => a + (Number(c.renterima_pagu) || 0), 0),
          rows: pRows,
          akunList: groupRowsByAkun(pRows, 'penerimaan'),
          theme: { bg: 'bg-emerald-50/70', badgeBg: 'bg-emerald-100', badgeText: 'text-emerald-900' }
        },
        {
          id: 'pusdi_luncuran',
          headerNumber: '2',
          title: 'Luncuran',
          type: 'penerimaan' as const,
          totalPagu: unitData.luncuran || lRows.reduce((a, c) => a + (Number(c.renterima_pagu) || 0), 0),
          rows: lRows,
          akunList: groupRowsByAkun(lRows, 'penerimaan'),
          theme: { bg: 'bg-teal-50/70', badgeBg: 'bg-teal-100', badgeText: 'text-teal-900' }
        },
        {
          id: 'pusdi_ops',
          headerNumber: '4',
          title: 'Pengeluaran Operasional',
          type: 'belanja' as const,
          totalPagu: unitData.operasional || opsRows.reduce((a, c) => a + (Number(c.anggaran) || 0), 0),
          rows: opsRows,
          akunList: groupRowsByAkun(opsRows, 'belanja'),
          theme: { bg: 'bg-slate-100/70', badgeBg: 'bg-slate-200', badgeText: 'text-slate-900' }
        },
        {
          id: 'pusdi_modal',
          headerNumber: '5',
          title: 'Investasi (Belanja Modal)',
          type: 'belanja' as const,
          totalPagu: unitData.modal || modRows.reduce((a, c) => a + (Number(c.anggaran) || 0), 0),
          rows: modRows,
          akunList: groupRowsByAkun(modRows, 'belanja'),
          theme: { bg: 'bg-amber-50/70', badgeBg: 'bg-amber-100', badgeText: 'text-amber-900' }
        }
      ];
    }

    if (rekapFormat === 'kptu') {
      const opsRows = belRows.filter(r => !isModalBelanja(r));
      const modRows = belRows.filter(r => isModalBelanja(r));

      return [
        {
          id: 'kptu_pagu',
          headerNumber: '1',
          title: 'Pagu (Pagu Awal)',
          type: 'penerimaan' as const,
          totalPagu: unitData.pagu || 0,
          rows: [],
          akunList: [],
          theme: { bg: 'bg-blue-50/70', badgeBg: 'bg-blue-100', badgeText: 'text-blue-900' }
        },
        {
          id: 'kptu_kerjasama',
          headerNumber: '2',
          title: 'Kerjasama (Penerimaan)',
          type: 'penerimaan' as const,
          totalPagu: unitData.kerjasama || unitData.jumlahPenerimaan || penRows.reduce((a, c) => a + (Number(c.renterima_pagu) || 0), 0),
          rows: penRows,
          akunList: groupRowsByAkun(penRows, 'penerimaan'),
          theme: { bg: 'bg-emerald-50/70', badgeBg: 'bg-emerald-100', badgeText: 'text-emerald-900' }
        },
        {
          id: 'kptu_ops',
          headerNumber: '4',
          title: 'Pengeluaran Operasional',
          type: 'belanja' as const,
          totalPagu: unitData.operasional || opsRows.reduce((a, c) => a + (Number(c.anggaran) || 0), 0),
          rows: opsRows,
          akunList: groupRowsByAkun(opsRows, 'belanja'),
          theme: { bg: 'bg-slate-100/70', badgeBg: 'bg-slate-200', badgeText: 'text-slate-900' }
        },
        {
          id: 'kptu_modal',
          headerNumber: '5',
          title: 'Investasi (Belanja Modal)',
          type: 'belanja' as const,
          totalPagu: unitData.modal || modRows.reduce((a, c) => a + (Number(c.anggaran) || 0), 0),
          rows: modRows,
          akunList: groupRowsByAkun(modRows, 'belanja'),
          theme: { bg: 'bg-amber-50/70', badgeBg: 'bg-amber-100', badgeText: 'text-amber-900' }
        }
      ];
    }

    // Format Default: Fakultas (11 Kolom Standar) & Fakultas Alokasi
    const penPendRows = penRows.filter(r => isPendidikanPenerimaan(r));
    const penNonPendRows = penRows.filter(r => !isLuncuranPenerimaan(r) && !isPendidikanPenerimaan(r));
    const luncRows = penRows.filter(r => isLuncuranPenerimaan(r));
    const opsRows = belRows.filter(r => !isModalBelanja(r));
    const modRows = belRows.filter(r => isModalBelanja(r));

    const isAlokasi = rekapFormat === 'fakultas_alokasi';

    return [
      {
        id: 'fak_pendidikan',
        headerNumber: '1',
        title: isAlokasi ? 'Pen. Pendidikan (Alokasi)' : 'Pen. Pendidikan',
        type: 'penerimaan' as const,
        totalPagu: (isAlokasi ? (unitData.pendidikanAlokasi ?? unitData.pendidikan) : unitData.pendidikan) || penPendRows.reduce((a, c) => a + (Number(c.renterima_pagu) || 0), 0),
        rows: penPendRows,
        akunList: groupRowsByAkun(penPendRows, 'penerimaan'),
        theme: { bg: 'bg-emerald-50/70', badgeBg: 'bg-emerald-100', badgeText: 'text-emerald-900' }
      },
      {
        id: 'fak_non_pendidikan',
        headerNumber: '2',
        title: isAlokasi ? 'Pen. Non Pendidikan (Alokasi)' : 'Pen. Non Pendidikan',
        type: 'penerimaan' as const,
        totalPagu: (isAlokasi ? (unitData.nonPendidikanAlokasi ?? unitData.nonPendidikan) : unitData.nonPendidikan) || penNonPendRows.reduce((a, c) => a + (Number(c.renterima_pagu) || 0), 0),
        rows: penNonPendRows,
        akunList: groupRowsByAkun(penNonPendRows, 'penerimaan'),
        theme: { bg: 'bg-emerald-50/50', badgeBg: 'bg-emerald-100', badgeText: 'text-emerald-800' }
      },
      {
        id: 'fak_luncuran',
        headerNumber: '4',
        title: 'Luncuran',
        type: 'penerimaan' as const,
        totalPagu: unitData.luncuran || luncRows.reduce((a, c) => a + (Number(c.renterima_pagu) || 0), 0),
        rows: luncRows,
        akunList: groupRowsByAkun(luncRows, 'penerimaan'),
        theme: { bg: 'bg-teal-50/70', badgeBg: 'bg-teal-100', badgeText: 'text-teal-900' }
      },
      {
        id: 'fak_ops',
        headerNumber: '6',
        title: 'Pengeluaran Ops',
        type: 'belanja' as const,
        totalPagu: unitData.operasional || opsRows.reduce((a, c) => a + (Number(c.anggaran) || 0), 0),
        rows: opsRows,
        akunList: groupRowsByAkun(opsRows, 'belanja'),
        theme: { bg: 'bg-slate-100/70', badgeBg: 'bg-slate-200', badgeText: 'text-slate-900' }
      },
      {
        id: 'fak_modal',
        headerNumber: '7',
        title: 'Investasi (Modal)',
        type: 'belanja' as const,
        totalPagu: unitData.modal || modRows.reduce((a, c) => a + (Number(c.anggaran) || 0), 0),
        rows: modRows,
        akunList: groupRowsByAkun(modRows, 'belanja'),
        theme: { bg: 'bg-amber-50/70', badgeBg: 'bg-amber-100', badgeText: 'text-amber-900' }
      }
    ];
  }, [unitData, rekapFormat, modeLaporan]);

  const toggleSection = (id: string) => {
    setOpenSections(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAkun = (key: string) => {
    setOpenAkuns(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  // Sinkronisasi buka/tutup semua dari tombol # di header tabel utama
  useEffect(() => {
    if (!expandAllTrigger || expandAllTrigger.id === 0) return;
    if (expandAllTrigger.expanded) {
      setOpenSections(new Set(sections.map(s => s.id)));
      const allAkuns = new Set<string>();
      sections.forEach(s => {
        s.akunList.forEach(a => allAkuns.add(`${s.id}___${a.namaAkun}`));
      });
      setOpenAkuns(allAkuns);
    } else {
      setOpenSections(new Set());
      setOpenAkuns(new Set());
    }
  }, [expandAllTrigger?.id, expandAllTrigger?.expanded, sections]);

  const expandAllSections = () => {
    setOpenSections(new Set(sections.map(s => s.id)));
    const allAkuns = new Set<string>();
    sections.forEach(s => {
      s.akunList.forEach(a => allAkuns.add(`${s.id}___${a.namaAkun}`));
    });
    setOpenAkuns(allAkuns);
  };

  const collapseAllSections = () => {
    setOpenSections(new Set());
    setOpenAkuns(new Set());
  };

  const isAllUnderUnitOpen = useMemo(() => {
    if (sections.length === 0) return false;
    const sectionsWithData = sections.filter(s => s.rows.length > 0);
    if (sectionsWithData.length === 0) return false;
    return sectionsWithData.every(s => openSections.has(s.id));
  }, [sections, openSections]);

  const totalAllRows = (unitData.penerimaanRows?.length || 0) + (unitData.belanjaRows?.length || 0);

  if (totalAllRows === 0) {
    return (
      <div className="p-4 text-center text-xs text-slate-500 italic bg-white rounded-xl border border-slate-200 shadow-2xs">
        Tidak ditemukan rincian usulan penerimaan maupun belanja untuk unit kerja <strong className="text-slate-800">{unitData.unit}</strong>.
      </div>
    );
  }

  return (
    <div className="w-full bg-white rounded-xl border border-indigo-200/90 shadow-sm overflow-hidden my-0.5 text-left">
      {/* Sub-header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 border-b border-indigo-900">
        <div className="flex items-center gap-1.5">
          <Building2 size={14} className="text-indigo-300 shrink-0" />
          <span className="font-bold text-xs uppercase tracking-wide">
            Rincian Pos Anggaran &amp; Akun: <span className="text-amber-300 normal-case font-black">{unitData.unit}</span>
          </span>
          <span className="text-[10px] font-mono px-2 py-0.2 rounded-full bg-indigo-800/80 text-indigo-100 border border-indigo-700">
            {totalAllRows.toLocaleString('id-ID')} Total Data
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[10px]">
          <button
            type="button"
            onClick={expandAllSections}
            className="px-2 py-0.5 rounded-md bg-indigo-800/80 hover:bg-indigo-700 text-indigo-100 text-[10px] font-bold transition-colors cursor-pointer border border-indigo-700 shadow-2xs"
          >
            + Buka Semua Pos
          </button>
          <button
            type="button"
            onClick={collapseAllSections}
            className="px-2 py-0.5 rounded-md bg-slate-800/90 hover:bg-slate-700 text-slate-300 text-[10px] font-bold transition-colors cursor-pointer border border-slate-700 shadow-2xs"
          >
            - Tutup Semua Pos
          </button>
        </div>
      </div>

      {/* Tabel Hierarkis Pos Header -> Akun -> Detail */}
      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left border-collapse">
          <thead>
            <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 text-[11px] uppercase tracking-wide">
              <th className="w-12 px-1.5 py-1.5 text-center align-middle">
                <button
                  type="button"
                  onClick={isAllUnderUnitOpen ? collapseAllSections : expandAllSections}
                  className={`px-1.5 py-0.5 mx-auto rounded flex items-center justify-center gap-1 font-black text-[11px] transition-all shadow-2xs cursor-pointer border ${isAllUnderUnitOpen
                    ? 'bg-indigo-600 text-white border-indigo-700 hover:bg-indigo-700'
                    : 'bg-white hover:bg-indigo-50 text-indigo-700 border-indigo-200'
                    }`}
                  title={isAllUnderUnitOpen ? "Tutup Semua Pos & Akun di Unit Ini" : "Buka Semua Pos & Akun di Unit Ini"}
                >
                  {isAllUnderUnitOpen ? <Minus size={10} /> : <Plus size={10} />}
                  <span>#</span>
                </button>
              </th>
              <th className="px-4 py-2.5">Kelompok Pos Header / Nama Rekening Akun</th>
              <th className="px-4 py-2.5 text-center w-36">Jumlah Data</th>
              <th className="px-4 py-2.5 text-right w-48 pr-4">Total Pagu</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {sections.map((sec) => {
              const isSecOpen = openSections.has(sec.id);
              const hasData = sec.rows.length > 0;

              return (
                <React.Fragment key={sec.id}>
                  {/* LEVEL 1: POS HEADER (1. Pen. Pendidikan, 2. Pen. Non Pendidikan, dst.) */}
                  <tr
                    onClick={() => hasData && toggleSection(sec.id)}
                    className={`${sec.theme.bg} hover:brightness-95 border-b border-slate-200 transition-colors ${hasData ? 'cursor-pointer' : 'opacity-60'}`}
                  >
                    <td className="px-2 py-1.5 text-center align-middle">
                      {hasData ? (
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); toggleSection(sec.id); }}
                          className="w-4 h-4 rounded flex items-center justify-center bg-white hover:bg-slate-100 text-slate-800 text-[10px] font-bold transition-all shadow-2xs mx-auto cursor-pointer border border-slate-300"
                          title={isSecOpen ? `Tutup ${sec.title}` : `Buka ${sec.title}`}
                        >
                          {isSecOpen ? <Minus size={9} /> : <Plus size={9} />}
                        </button>
                      ) : (
                        <span className="text-slate-400 font-mono text-[10px]">-</span>
                      )}
                    </td>
                    <td className="px-3 py-1.5 align-middle">
                      <div className="flex items-center gap-1.5 flex-wrap font-black text-slate-900 text-xs">
                        <span className={`inline-block px-1.5 py-0.2 rounded text-[10px] font-bold ${sec.theme.badgeBg} ${sec.theme.badgeText}`}>
                          {sec.headerNumber}
                        </span>
                        <span>{sec.title}</span>
                        {hasData && (
                          <>
                            <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded bg-slate-200/80 text-slate-700">
                              {sec.akunList.length} Akun
                            </span>
                            <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                              {sec.rows.length.toLocaleString('id-ID')} Rincian (Rp {formatRp(sec.totalPagu)})
                            </span>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-1.5 text-center font-mono text-slate-600 text-xs font-semibold align-middle">
                      {sec.rows.length.toLocaleString('id-ID')} Usulan
                    </td>
                    <td className="px-3 py-1.5 text-right font-mono font-black text-slate-950 text-xs pr-4 align-middle">
                      Rp {formatRp(sec.totalPagu)}
                    </td>
                  </tr>

                  {/* LEVEL 2: DAFTAR AKUN DI DALAM POS HEADER */}
                  {isSecOpen && sec.akunList.map((akun) => {
                    const akunKey = `${sec.id}___${akun.namaAkun}`;
                    const isAkunOpen = openAkuns.has(akunKey);

                    return (
                      <React.Fragment key={akunKey}>
                        <tr
                          onClick={() => toggleAkun(akunKey)}
                          className="bg-white hover:bg-indigo-50/40 border-b border-slate-100 cursor-pointer transition-colors text-slate-800"
                        >
                          <td className="px-2 py-1.5 text-center align-middle pl-5">
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); toggleAkun(akunKey); }}
                              className="w-4 h-4 rounded flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold transition-all shadow-2xs mx-auto cursor-pointer"
                              title={isAkunOpen ? `Tutup akun` : `Buka detail transaksi`}
                            >
                              {isAkunOpen ? <Minus size={9} /> : <Plus size={9} />}
                            </button>
                          </td>
                          <td className="px-3 py-1.5 pl-6 align-middle">
                            <div className="flex items-center gap-1.5 flex-wrap font-bold text-slate-800 text-xs">
                              <Tag size={12} className="text-indigo-600 shrink-0" />
                              <span>{akun.namaAkun}</span>
                              <span className="text-[10px] font-mono font-semibold px-1.5 py-0.2 rounded bg-slate-100 text-slate-700 border border-slate-200">
                                {akun.rows.length} Transaksi
                              </span>
                              <span className="text-[10px] font-mono font-black px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                                Total: Rp {formatRp(akun.totalPagu)}
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-1.5 text-center font-mono text-slate-500 text-xs align-middle">
                            {akun.rows.length.toLocaleString('id-ID')} Transaksi
                          </td>
                          <td className="px-3 py-1.5 text-right font-mono font-bold text-slate-900 text-xs pr-4 align-middle">
                            Rp {formatRp(akun.totalPagu)}
                          </td>
                        </tr>

                        {/* LEVEL 3: TABEL RINCIAN TRANSAKSI DENGAN PAGING */}
                        {isAkunOpen && (
                          <tr>
                            <td colSpan={4} className="p-0 border-b-2 border-indigo-200">
                              <InlineUnitDetailRows
                                unitGroup={{
                                  unit: unitData.unit,
                                  totalPagu: akun.totalPagu,
                                  count: akun.rows.length,
                                  rows: akun.rows
                                }}
                                subtab={sec.type}
                                formatRp={formatRp}
                              />
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function RkaLaporanPage() {
  const [dataList, setDataList] = useState<any[]>([]);
  const [penerimaanList, setPenerimaanList] = useState<any[]>([]);
  const [rulesList, setRulesList] = useState<any[]>([]);
  const [unitsList, setUnitsList] = useState<string[]>([]);
  const [govUnitsList, setGovUnitsList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRunningEngine, setIsRunningEngine] = useState(false);

  // Filter States (ingat versi terakhir di localStorage agar saat refresh tidak balik ke v1)
  const [versiFilter, setVersiFilter] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('rka_laporan_last_versi');
        if (saved && saved.trim()) return saved.trim();
      } catch {}
    }
    return 'v4';
  });
  useEffect(() => {
    if (typeof window !== 'undefined' && versiFilter) {
      try {
        localStorage.setItem('rka_laporan_last_versi', versiFilter);
      } catch {}
    }
  }, [versiFilter]);
  const [modeLaporan, setModeLaporan] = useState<string>('proposal rkat');
  const [tahunFilter, setTahunFilter] = useState<string>('2027');
  const [unitFilter, setUnitFilter] = useState<string>('ALL');
  const [kategoriFilter, setKategoriFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');

  // Data Penyesuaian Anggaran
  const [penyesuaianData, setPenyesuaianData] = useState<{
    list: any[];
    totalPenyesuaianPengeluaran: number;
    totalPenyesuaianPenerimaan: number;
  }>({
    list: [],
    totalPenyesuaianPengeluaran: 0,
    totalPenyesuaianPenerimaan: 0
  });
  const [sertakanPenyesuaian, setSertakanPenyesuaian] = useState<boolean>(true);

  // Tampilan Tabel Seragam (Summary vs Template 2 Sheets vs Rekap Unit / Sarpras vs Detail)
  const [activeViewTab, setActiveViewTab] = useState<
    'summary' | 'template2' | 'rekap_unit' | 'detail' |
    't2_pengesahan' | 't2_kinerja' | 't2_ringkasan_biaya' | 't2_ringkasan_sumber' | 't2_rincian_biaya' | 't2_rincian_sumber' | 'sarpras' | 't2_kajian_risiko' | 't2_rkt'
  >('summary');
  const [activeDetailSubtab, setActiveDetailSubtab] = useState<'belanja' | 'penerimaan'>('belanja');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number | 'ALL'>(50);
  const [summaryStyle, setSummaryStyle] = useState<'ppt' | 'standard'>('ppt');
  const [rekapGroupFilter, setRekapGroupFilter] = useState<string>('Fakultas');
  const [rekapFormat, setRekapFormat] = useState<'fakultas' | 'fakultas_alokasi' | 'pusdi' | 'upu' | 'kptu' | 'tujuan_sasaran_program'>('fakultas');
  const [paguAwalList, setPaguAwalList] = useState<any[]>([]);
  const [isExportingKertasKerja, setIsExportingKertasKerja] = useState(false);

  // Konfigurasi Template Susunan Slide PPT RKAT (Bisa disesuaikan lewat UI Modal, mendukung 3 jenjang)
  const [pptTemplate, setPptTemplate] = useState<PptTemplateConfig>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('rka_ppt_template_config_v7');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && parsed.penerimaanSections) {
            const hasDanaPemerintah = parsed.penerimaanSections.some(
              (s: any) => s.id === 'dana_pemerintah' || s.title?.toLowerCase().includes('dana pemerintah')
            );
            if (hasDanaPemerintah) {
              return parsed;
            }
          }
        }
      } catch (e) { }
    }
    return DEFAULT_PPT_TEMPLATE;
  });

  // Template Susunan Baris Slide Hierarkis (Format Proposal RKAT 3-Tingkat Sesuai Master Akun & Screenshot)
  const [pptTreeTemplate, setPptTreeTemplate] = useState<PptSlideRow[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('ppt_slide_tree_template_v5');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (e) { }
    }
    return DEFAULT_PPT_TREE;
  });

  // Modal Atur Susunan Template Slide State
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [tempTreeTemplate, setTempTreeTemplate] = useState<PptSlideRow[]>(DEFAULT_PPT_TREE);
  const [editingRowModal, setEditingRowModal] = useState<PptSlideRow | null>(null);
  const [expandedTreeRows, setExpandedTreeRows] = useState<Set<string>>(new Set());
  const [tempTemplate, setTempTemplate] = useState<PptTemplateConfig>(DEFAULT_PPT_TEMPLATE);
  const [activeTemplateTab, setActiveTemplateTab] = useState<'penerimaan' | 'pengeluaran'>('penerimaan');

  const fetchRules = async () => {
    try {
      const res = await fetch('/api/rka/rules?modul=all');
      const json = await res.json();
      if (json.success) {
        setRulesList(json.data || []);
      }
    } catch (e) { }
  };

  const fetchUnits = async () => {
    try {
      const res = await fetch('/api/rka/rules?units=1');
      const json = await res.json();
      if (json.success) {
        if (json.units) {
          const sorted = [...json.units].sort((a: string, b: string) => a.localeCompare(b, 'id', { numeric: true, sensitivity: 'base' }));
          setUnitsList(sorted);
        }
        if (json.govUnits) setGovUnitsList(json.govUnits);
      }
    } catch (e) { }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      // 1. Query Pengeluaran / Belanja
      let urlPengeluaran = `/api/rka/pengeluaran?tahun=${tahunFilter}&versi=${encodeURIComponent(versiFilter)}&only_classified=true&format=${encodeURIComponent(modeLaporan)}`;
      if (unitFilter !== 'ALL') urlPengeluaran += `&unit=${encodeURIComponent(unitFilter)}`;

      // 2. Query Penerimaan / Pendapatan
      let urlPenerimaan = `/api/rka/penerimaan?tahun=${tahunFilter}&versi=${encodeURIComponent(versiFilter)}`;
      if (unitFilter !== 'ALL') urlPenerimaan += `&unit=${encodeURIComponent(unitFilter)}`;

      // 3. Query Pagu Awal dari gov_pagu_anggaran
      let urlPagu = `/api/rka/pagu?tahun=${tahunFilter}`;

      // 4. Query Penyesuaian Anggaran (+/-)
      let urlPenyesuaian = `/api/rka/penyesuaian?tahun=${tahunFilter}&versi=${encodeURIComponent(versiFilter)}`;
      if (unitFilter !== 'ALL') urlPenyesuaian += `&unit=${encodeURIComponent(unitFilter)}`;

      const [resPeng, resPen, resPagu, resPenyesuaian] = await Promise.all([
        fetch(urlPengeluaran),
        fetch(urlPenerimaan),
        fetch(urlPagu),
        fetch(urlPenyesuaian).catch(() => null)
      ]);
      const [jsonPeng, jsonPen, jsonPagu, jsonPenyesuaian] = await Promise.all([
        resPeng.json(),
        resPen.json(),
        resPagu.json(),
        resPenyesuaian ? resPenyesuaian.json().catch(() => null) : null
      ]);

      if (jsonPeng.success) {
        setDataList(jsonPeng.data || []);
      } else {
        toast.error('Gagal memuat data pengeluaran: ' + jsonPeng.error);
      }

      if (jsonPen.success) {
        setPenerimaanList(jsonPen.data || []);
      }

      if (jsonPagu.success) {
        setPaguAwalList(jsonPagu.data || []);
      }

      if (jsonPenyesuaian && jsonPenyesuaian.success && Array.isArray(jsonPenyesuaian.data)) {
        let adjPeng = 0;
        let adjPen = 0;
        jsonPenyesuaian.data.forEach((item: any) => {
          const nom = Math.abs(parseFloat(item.nilai_penyesuaian) || 0);
          const factor = item.jenis_penyesuaian === 'kurang' ? -1 : 1;
          if (item.modul === 'pengeluaran') {
            adjPeng += factor * nom;
          } else if (item.modul === 'penerimaan') {
            adjPen += factor * nom;
          }
        });
        setPenyesuaianData({
          list: jsonPenyesuaian.data,
          totalPenyesuaianPengeluaran: adjPeng,
          totalPenyesuaianPenerimaan: adjPen
        });
      }
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRules();
    fetchUnits();
  }, []);

  useEffect(() => {
    fetchData();
  }, [tahunFilter, unitFilter, modeLaporan, versiFilter]);

  // Helper membaca nilai klasifikasi laporan dari setiap baris belanja
  const getRowClassification = (row: any, targetKey: string) => {
    if (!row) return null;
    const lowerKey = (targetKey || '').toLowerCase().trim();
    if (lowerKey === 'proposal rkat') {
      return (row.tags && row.tags['proposal rkat']) || row.identifikasi_lain || row.kategori_belanja || null;
    }
    if (lowerKey === 'laporan_kementerian' || lowerKey === 'rka kementrian' || lowerKey.includes('kementr') || lowerKey.includes('kementer')) {
      return row.laporan_kementerian || (row.tags && (row.tags['RKA Kementrian'] || row.tags['rka kementrian'])) || null;
    }
    if (lowerKey === 'laporan_webometrics' || lowerKey.includes('webo')) {
      return (row.tags && row.tags['laporan_webometrics']) || row.laporan_webometrics || null;
    }
    if (targetKey === 'kategori_belanja') return row.kategori_belanja;
    if (row.tags && typeof row.tags === 'object' && row.tags[targetKey]) {
      return row.tags[targetKey];
    }
    if (row.identifikasi_lain && !lowerKey.includes('kementr')) return row.identifikasi_lain;
    if (row[targetKey]) return row[targetKey];
    return null;
  };

  // Daftar Tab Format Laporan (Hanya Proposal RKAT dan format dari rules aktif)
  const availableTabs = useMemo(() => {
    const tabsMap = new Map<string, { id: string; label: string; icon: string; count: number }>();

    // Tambahkan format unik dari rules belanja/pengeluaran aktif terlebih dahulu
    rulesList.forEach(r => {
      if (r.modul && r.modul !== 'pengeluaran' && r.modul !== 'semua') return;
      const tf = r.target_field;
      if (tf && tf !== 'format_proposal' && !tabsMap.has(tf)) {
        const pretty = tf
          .replace(/^(laporan_|target_)/, '')
          .replace(/_/g, ' ')
          .replace(/\b\w/g, (c: string) => c.toUpperCase());
        tabsMap.set(tf, {
          id: tf,
          label: pretty,
          icon: '📊',
          count: 0
        });
      }
    });

    // Preset standar utama: Proposal RKAT jika belum ada
    if (!tabsMap.has('proposal rkat')) {
      tabsMap.set('proposal rkat', {
        id: 'proposal rkat',
        label: 'Proposal RKAT',
        icon: '📊',
        count: 0
      });
    }

    // Hitung jumlah baris data yang terpetakan untuk setiap format
    const tabsArray = Array.from(tabsMap.values());
    tabsArray.forEach(tab => {
      const matchCount = dataList.filter(row => {
        const val = getRowClassification(row, tab.id);
        return Boolean(val && val.trim());
      }).length;
      tab.count = matchCount;
    });

    return tabsArray;
  }, [rulesList, dataList]);

  // Otomatis pindah ke tab format yang memiliki data (hanya jika data sudah termuat dan tab saat ini kosong)
  useEffect(() => {
    if (!loading && dataList.length > 0 && availableTabs.length > 0) {
      const currentTab = availableTabs.find(t => t.id === modeLaporan);
      if (!currentTab || currentTab.count === 0) {
        const firstTabWithData = availableTabs.find(t => t.count > 0);
        if (firstTabWithData) {
          setModeLaporan(firstTabWithData.id);
        }
      }
    }
  }, [loading, dataList.length, availableTabs, modeLaporan]);

  // Handle Jalankan Rule Engine Langsung dari Halaman Laporan (Clean Sync)
  const handleRunRuleEngine = async () => {
    setIsRunningEngine(true);
    const toastId = toast.loading(`Membersihkan data lama & menjalankan Rule Engine (${versiFilter.toUpperCase()})...`);
    try {
      const res = await fetch('/api/rka/rules', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetYear: tahunFilter, cleanSync: true, targetVersi: versiFilter })
      });
      const json = await res.json();
      if (json.success) {
        toast.success(json.message, { id: toastId, duration: 6000 });
        await fetchData();
        await fetchRules();
      } else {
        toast.error('Gagal menjalankan Rule Engine: ' + json.error, { id: toastId });
      }
    } catch (e: any) {
      toast.error('Error: ' + e.message, { id: toastId });
    } finally {
      setIsRunningEngine(false);
    }
  };

  // Handle Bersihkan Seluruh Riwayat Klasifikasi Belanja
  const handleCleanOldClassifications = async () => {
    if (!confirm(`Bersihkan seluruh riwayat penandaan lama pada data belanja RKAT versi ${versiFilter.toUpperCase()}?\n\nSetelah dibersihkan, seluruh data belanja versi ini akan kembali kosong dari klasifikasi, lalu Anda dapat menjalankan Rule Engine kembali agar hanya aturan aktif yang tampil.`)) return;
    const toastId = toast.loading('Membersihkan data belanja...');
    try {
      const res = await fetch('/api/rka/rules', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset_classification', targetFormat: 'ALL', targetYear: tahunFilter, targetVersi: versiFilter })
      });
      const json = await res.json();
      if (json.success) {
        toast.success(json.message, { id: toastId });
        await fetchData();
        await fetchRules();
      } else {
        toast.error('Gagal membersihkan: ' + json.error, { id: toastId });
      }
    } catch (e: any) {
      toast.error('Error: ' + e.message, { id: toastId });
    }
  };

  const unitOptions = useMemo(() => {
    if (unitsList.length > 0) return unitsList;
    const combined = new Set<string>([
      ...dataList.map(d => d.unit).filter(Boolean),
      ...penerimaanList.map(p => p.unit_kerja).filter(Boolean)
    ]);
    return Array.from(combined).sort((a, b) => a.localeCompare(b, 'id', { numeric: true, sensitivity: 'base' }));
  }, [unitsList, dataList, penerimaanList]);

  // Kelompokkan data Penerimaan per Format Proposal / Kelompok Penerimaan (Bagian Atas)
  const groupedPenerimaan = useMemo(() => {
    const validRows = penerimaanList.filter(d => {
      if (search) {
        const lower = search.toLowerCase();
        return (
          (d.unit_kerja && d.unit_kerja.toLowerCase().includes(lower)) ||
          (d.nama_akun_penerimaan && d.nama_akun_penerimaan.toLowerCase().includes(lower)) ||
          (d.keterangan && d.keterangan.toLowerCase().includes(lower)) ||
          (d.sumber_dana && d.sumber_dana.toLowerCase().includes(lower)) ||
          (d.format_proposal && d.format_proposal.toLowerCase().includes(lower)) ||
          (d.kelompok_penerimaan && d.kelompok_penerimaan.toLowerCase().includes(lower))
        );
      }
      return true;
    });

    const groups: Record<string, { label: string; rows: any[]; totalPagu: number; totalVolume: number }> = {};

    validRows.forEach(row => {
      const label = (row.format_proposal || row.kelompok_penerimaan || 'Penerimaan Lainnya').trim();
      if (!groups[label]) {
        groups[label] = {
          label,
          rows: [],
          totalPagu: 0,
          totalVolume: 0
        };
      }
      groups[label].rows.push(row);
      groups[label].totalPagu += Number(row.renterima_pagu) || 0;
      groups[label].totalVolume += Number(row.renterima_volume) || 0;
    });

    // Masukkan data penyesuaian penerimaan jika opsi penyesuaian aktif
    if (sertakanPenyesuaian && penyesuaianData.list && penyesuaianData.list.length > 0) {
      penyesuaianData.list.forEach(adj => {
        if (adj.modul !== 'penerimaan') return;
        const adjTgt = String(adj.target_laporan || 'semua').toLowerCase().trim();
        const modeLower = modeLaporan.toLowerCase().trim();
        const isModeKemen = modeLower === 'laporan_kementerian' || modeLower.includes('kementr') || modeLower.includes('kementer');
        const isAdjKemen = adjTgt === 'laporan_kementerian' || adjTgt.includes('kementr') || adjTgt.includes('kementer');
        const isTargetMatch = !adj.target_laporan || adjTgt === 'semua' || adjTgt === modeLower || (isModeKemen && isAdjKemen);
        if (!isTargetMatch) return;
        const isUnitMatch = unitFilter === 'ALL' || unitFilter === '*' || !adj.unit_kerja || adj.unit_kerja === 'ALL' || adj.unit_kerja === unitFilter || adj.unit_kerja.includes(unitFilter) || unitFilter.includes(adj.unit_kerja);
        if (!isUnitMatch) return;

        if (search) {
          const lower = search.toLowerCase();
          const match = (adj.unit_kerja && adj.unit_kerja.toLowerCase().includes(lower)) ||
            (adj.nama_akun && adj.nama_akun.toLowerCase().includes(lower)) ||
            (adj.uraian && adj.uraian.toLowerCase().includes(lower)) ||
            (adj.keterangan && adj.keterangan.toLowerCase().includes(lower));
          if (!match) return;
        }

        const label = (adj.nama_akun || adj.uraian || 'Penyesuaian Penerimaan').trim();
        if (!groups[label]) {
          groups[label] = {
            label,
            rows: [],
            totalPagu: 0,
            totalVolume: 0
          };
        }
        const val = (adj.jenis_penyesuaian === 'kurang' ? -1 : 1) * Math.abs(Number(adj.nilai_penyesuaian) || 0);
        groups[label].rows.push({
          id: `adj-pen-${adj.id}`,
          keterangan: `[PENYESUAIAN ${adj.jenis_penyesuaian === 'kurang' ? '(-) KURANG' : '(+) TAMBAH'}] ${adj.keterangan || adj.uraian || adj.nama_akun}`,
          nama_akun_penerimaan: adj.nama_akun || label,
          unit_kerja: adj.unit_kerja || 'Direktorat Keuangan',
          renterima_pagu: val,
          renterima_volume: 1,
          renterima_tarif: Math.abs(val),
          sumber_dana: 'Penyesuaian SK',
          status: adj.jenis_penyesuaian === 'kurang' ? 'Kurang' : 'Tambah',
          tahun: adj.tahun_anggaran,
          is_penyesuaian: true
        });
        groups[label].totalPagu += val;
        groups[label].totalVolume += 1;
      });
    }

    return Object.values(groups).sort((a, b) => b.totalPagu - a.totalPagu);
  }, [penerimaanList, search, sertakanPenyesuaian, penyesuaianData, unitFilter, modeLaporan]);

  const grandTotalPenerimaan = useMemo(() => {
    const totalPagu = groupedPenerimaan.reduce((acc, g) => acc + g.totalPagu, 0);
    const totalItems = groupedPenerimaan.reduce((acc, g) => acc + g.rows.length, 0);
    return { totalPagu, totalItems };
  }, [groupedPenerimaan]);

  // Struktur Hirarkis Khusus Format Proposal RKAT (Dinamis Berdasarkan Pengaturan Template Slide PPT)
  const pptProposalData = useMemo(() => {
    // 1. Data Penerimaan
    const pMap: Record<string, { totalPagu: number; count: number; rows: any[] }> = {};
    penerimaanList.forEach(r => {
      if (unitFilter !== 'ALL' && r.unit_kerja !== unitFilter) return;
      if (search) {
        const lower = search.toLowerCase();
        const match = (r.unit_kerja && r.unit_kerja.toLowerCase().includes(lower)) ||
          (r.nama_akun_penerimaan && r.nama_akun_penerimaan.toLowerCase().includes(lower)) ||
          (r.keterangan && r.keterangan.toLowerCase().includes(lower)) ||
          (r.format_proposal && r.format_proposal.toLowerCase().includes(lower));
        if (!match) return;
      }
      const label = (r.format_proposal || r.kelompok_penerimaan || 'Penerimaan Lainnya').trim();
      if (!pMap[label]) pMap[label] = { totalPagu: 0, count: 0, rows: [] };
      pMap[label].totalPagu += Number(r.renterima_pagu) || 0;
      pMap[label].count += 1;
      pMap[label].rows.push(r);
    });

    const usedPKeys = new Set<string>();
    const usedAdjPenIds = new Set<any>();

    const computedSections = (pptTemplate.penerimaanSections || []).map(sec => {
      let secSubtotal = 0;
      let secCount = 0;
      const secItems = (sec.items || []).map(item => {
        let itemTotal = 0;
        let itemCount = 0;
        let itemRows: any[] = [];
        let computedSubItems: any[] = [];

        const isSumMode = Boolean(item.is_sum || (item.subItems && item.subItems.length > 0));

        if (isSumMode && item.subItems && item.subItems.length > 0) {
          computedSubItems = item.subItems.map(sub => {
            let subTotal = 0;
            let subCount = 0;
            let subRows: any[] = [];

            Object.keys(pMap).forEach(k => {
              if (usedPKeys.has(k)) return;
              const isMatch = (k.toLowerCase().trim() === sub.label.toLowerCase().trim()) || isPptKeyMatch(k, sub.matchKeys || []);
              if (isMatch) {
                subTotal += pMap[k].totalPagu;
                subCount += pMap[k].count;
                subRows.push(...pMap[k].rows);
                usedPKeys.add(k);
              }
            });

            // Map penyesuaian penerimaan ke sub-item
            if (sertakanPenyesuaian && penyesuaianData.list && penyesuaianData.list.length > 0) {
              penyesuaianData.list.forEach(adj => {
                if (usedAdjPenIds.has(adj.id)) return;
                if (adj.modul !== 'penerimaan') return;
                const isTargetMatch = !adj.target_laporan || adj.target_laporan === 'semua' || adj.target_laporan.toLowerCase().trim() === modeLaporan.toLowerCase().trim();
                if (!isTargetMatch) return;
                const isUnitMatch = unitFilter === 'ALL' || unitFilter === '*' || !adj.unit_kerja || adj.unit_kerja === 'ALL' || adj.unit_kerja === unitFilter || adj.unit_kerja.includes(unitFilter) || unitFilter.includes(adj.unit_kerja);
                if (!isUnitMatch) return;

                const isMatch = (adj.nama_akun && adj.nama_akun.toLowerCase().trim() === sub.label.toLowerCase().trim()) ||
                  (adj.uraian && adj.uraian.toLowerCase().trim() === sub.label.toLowerCase().trim()) ||
                  isPptKeyMatch(`${adj.nama_akun || ''} ${adj.uraian || ''} ${adj.kode_akun || ''} ${adj.keterangan || ''}`, sub.matchKeys || []);

                if (isMatch) {
                  const val = (adj.jenis_penyesuaian === 'kurang' ? -1 : 1) * Math.abs(Number(adj.nilai_penyesuaian) || 0);
                  subTotal += val;
                  subCount += 1;
                  subRows.push({
                    id: `adj-pen-${adj.id}`,
                    keterangan: `[PENYESUAIAN ${adj.jenis_penyesuaian === 'kurang' ? '(-) KURANG' : '(+) TAMBAH'}] ${adj.keterangan || adj.uraian || adj.nama_akun}`,
                    nama_akun_penerimaan: adj.nama_akun || sub.label,
                    unit_kerja: adj.unit_kerja || 'Direktorat Keuangan',
                    renterima_pagu: val,
                    renterima_volume: 1,
                    renterima_tarif: Math.abs(val),
                    sumber_dana: 'Penyesuaian SK',
                    status: adj.jenis_penyesuaian === 'kurang' ? 'Kurang' : 'Tambah',
                    tahun: adj.tahun_anggaran,
                    is_penyesuaian: true
                  });
                  usedAdjPenIds.add(adj.id);
                }
              });
            }

            itemTotal += subTotal;
            itemCount += subCount;
            itemRows.push(...subRows);

            return {
              id: sub.id,
              label: sub.label,
              matchKeys: sub.matchKeys,
              totalPagu: subTotal,
              count: subCount,
              rows: subRows
            };
          });
        } else {
          Object.keys(pMap).forEach(k => {
            if (usedPKeys.has(k)) return;
            const isMatch = (k.toLowerCase().trim() === item.label.toLowerCase().trim()) || isPptKeyMatch(k, item.matchKeys || []);
            if (isMatch) {
              itemTotal += pMap[k].totalPagu;
              itemCount += pMap[k].count;
              itemRows.push(...pMap[k].rows);
              usedPKeys.add(k);
            }
          });

          // Map penyesuaian penerimaan ke item langsung (misal: Penerimaan Gaji dan Tunjangan PNS)
          if (sertakanPenyesuaian && penyesuaianData.list && penyesuaianData.list.length > 0) {
            penyesuaianData.list.forEach(adj => {
              if (usedAdjPenIds.has(adj.id)) return;
              if (adj.modul !== 'penerimaan') return;
              const isTargetMatch = !adj.target_laporan || adj.target_laporan === 'semua' || adj.target_laporan.toLowerCase().trim() === modeLaporan.toLowerCase().trim();
              if (!isTargetMatch) return;
              const isUnitMatch = unitFilter === 'ALL' || unitFilter === '*' || !adj.unit_kerja || adj.unit_kerja === 'ALL' || adj.unit_kerja === unitFilter || adj.unit_kerja.includes(unitFilter) || unitFilter.includes(adj.unit_kerja);
              if (!isUnitMatch) return;

              const isMatch = (adj.nama_akun && adj.nama_akun.toLowerCase().trim() === item.label.toLowerCase().trim()) ||
                (adj.uraian && adj.uraian.toLowerCase().trim() === item.label.toLowerCase().trim()) ||
                isPptKeyMatch(`${adj.nama_akun || ''} ${adj.uraian || ''} ${adj.kode_akun || ''} ${adj.keterangan || ''}`, item.matchKeys || []);

              if (isMatch) {
                const val = (adj.jenis_penyesuaian === 'kurang' ? -1 : 1) * Math.abs(Number(adj.nilai_penyesuaian) || 0);
                itemTotal += val;
                itemCount += 1;
                itemRows.push({
                  id: `adj-pen-${adj.id}`,
                  keterangan: `[PENYESUAIAN ${adj.jenis_penyesuaian === 'kurang' ? '(-) KURANG' : '(+) TAMBAH'}] ${adj.keterangan || adj.uraian || adj.nama_akun}`,
                  nama_akun_penerimaan: adj.nama_akun || item.label,
                  unit_kerja: adj.unit_kerja || 'Direktorat Keuangan',
                  renterima_pagu: val,
                  renterima_volume: 1,
                  renterima_tarif: Math.abs(val),
                  sumber_dana: 'Penyesuaian SK',
                  status: adj.jenis_penyesuaian === 'kurang' ? 'Kurang' : 'Tambah',
                  tahun: adj.tahun_anggaran,
                  is_penyesuaian: true
                });
                usedAdjPenIds.add(adj.id);
              }
            });
          }
        }

        secSubtotal += itemTotal;
        secCount += itemCount;
        return {
          id: item.id,
          label: item.label,
          matchKeys: item.matchKeys,
          is_sum: isSumMode,
          subItems: computedSubItems,
          totalPagu: itemTotal,
          count: itemCount,
          rows: itemRows
        };
      });

      return {
        id: sec.id,
        title: sec.title,
        subtotal: secSubtotal,
        count: secCount,
        items: secItems
      };
    });

    // Penerimaan yang belum terpetakan ke kelompok manapun
    let pLainnyaTotal = 0;
    let pLainnyaCount = 0;
    let pLainnyaRows: any[] = [];
    Object.keys(pMap).forEach(k => {
      if (!usedPKeys.has(k)) {
        pLainnyaTotal += pMap[k].totalPagu;
        pLainnyaCount += pMap[k].count;
        pLainnyaRows.push(...pMap[k].rows);
      }
    });

    // Penyesuaian penerimaan yang belum terpetakan ke section/pos manapun dimasukkan ke Penerimaan Lainnya
    if (sertakanPenyesuaian && penyesuaianData.list && penyesuaianData.list.length > 0) {
      penyesuaianData.list.forEach(adj => {
        if (usedAdjPenIds.has(adj.id)) return;
        if (adj.modul !== 'penerimaan') return;
        const isTargetMatch = !adj.target_laporan || adj.target_laporan === 'semua' || adj.target_laporan.toLowerCase().trim() === modeLaporan.toLowerCase().trim();
        if (!isTargetMatch) return;
        const isUnitMatch = unitFilter === 'ALL' || unitFilter === '*' || !adj.unit_kerja || adj.unit_kerja === 'ALL' || adj.unit_kerja === unitFilter || adj.unit_kerja.includes(unitFilter) || unitFilter.includes(adj.unit_kerja);
        if (!isUnitMatch) return;

        const val = (adj.jenis_penyesuaian === 'kurang' ? -1 : 1) * Math.abs(Number(adj.nilai_penyesuaian) || 0);
        pLainnyaTotal += val;
        pLainnyaCount += 1;
        pLainnyaRows.push({
          id: `adj-pen-${adj.id}`,
          keterangan: `[PENYESUAIAN ${adj.jenis_penyesuaian === 'kurang' ? '(-) KURANG' : '(+) TAMBAH'}] ${adj.keterangan || adj.uraian || adj.nama_akun}`,
          nama_akun_penerimaan: adj.nama_akun || 'Penyesuaian Penerimaan',
          unit_kerja: adj.unit_kerja || 'Direktorat Keuangan',
          renterima_pagu: val,
          renterima_volume: 1,
          renterima_tarif: Math.abs(val),
          sumber_dana: 'Penyesuaian SK',
          status: adj.jenis_penyesuaian === 'kurang' ? 'Kurang' : 'Tambah',
          tahun: adj.tahun_anggaran,
          is_penyesuaian: true
        });
        usedAdjPenIds.add(adj.id);
      });
    }

    const totalPenerimaan = computedSections.reduce((acc, s) => acc + s.subtotal, 0) + pLainnyaTotal;

    // 2. Data Pengeluaran / Belanja
    const bMap: Record<string, { totalAnggaran: number; count: number; rows: any[] }> = {};
    dataList.forEach(r => {
      if (unitFilter !== 'ALL' && r.unit !== unitFilter) return;
      const label = (getRowClassification(r, 'proposal rkat') || 'Lainnya').trim();
      if (!label || label === '') return;
      if (kategoriFilter !== 'ALL' && label !== kategoriFilter) return;
      if (search) {
        const lower = search.toLowerCase();
        const match = (r.unit && r.unit.toLowerCase().includes(lower)) ||
          (r.uraian_belanja && r.uraian_belanja.toLowerCase().includes(lower)) ||
          (r.kegiatan && r.kegiatan.toLowerCase().includes(lower)) ||
          (r.akun_detail && r.akun_detail.toLowerCase().includes(lower)) ||
          label.toLowerCase().includes(lower);
        if (!match) return;
      }
      if (!bMap[label]) bMap[label] = { totalAnggaran: 0, count: 0, rows: [] };
      bMap[label].totalAnggaran += Number(r.anggaran) || 0;
      bMap[label].count += 1;
      bMap[label].rows.push(r);
    });

    const usedBKeys = new Set<string>();
    const usedAdjBelIds = new Set<any>();

    const effectivePengeluaranSections = (pptTemplate.pengeluaranSections && pptTemplate.pengeluaranSections.length > 0)
      ? pptTemplate.pengeluaranSections
      : [
        {
          id: 'sec_pengeluaran_default',
          title: 'I. Belanja Pengeluaran',
          items: pptTemplate.pengeluaranItems || []
        }
      ];

    const computedPengeluaranSections = effectivePengeluaranSections.map(sec => {
      let secSubtotal = 0;
      let secCount = 0;
      const secItems = (sec.items || []).map(item => {
        let itemTotal = 0;
        let itemCount = 0;
        let itemRows: any[] = [];
        let computedSubItems: any[] = [];

        const isSumMode = Boolean(item.is_sum || (item.subItems && item.subItems.length > 0));

        if (isSumMode && item.subItems && item.subItems.length > 0) {
          computedSubItems = item.subItems.map(sub => {
            let subTotal = 0;
            let subCount = 0;
            let subRows: any[] = [];

            Object.keys(bMap).forEach(k => {
              if (usedBKeys.has(k)) return;
              const isMatch = (k.toLowerCase().trim() === sub.label.toLowerCase().trim()) || isPptKeyMatch(k, sub.matchKeys || []);
              if (isMatch) {
                subTotal += bMap[k].totalAnggaran;
                subCount += bMap[k].count;
                subRows.push(...bMap[k].rows);
                usedBKeys.add(k);
              }
            });

            // Map penyesuaian belanja ke sub-item
            if (sertakanPenyesuaian && penyesuaianData.list && penyesuaianData.list.length > 0) {
              penyesuaianData.list.forEach(adj => {
                if (usedAdjBelIds.has(adj.id)) return;
                if (adj.modul !== 'pengeluaran') return;
                const isTargetMatch = !adj.target_laporan || adj.target_laporan === 'semua' || adj.target_laporan.toLowerCase().trim() === modeLaporan.toLowerCase().trim();
                if (!isTargetMatch) return;
                const isUnitMatch = unitFilter === 'ALL' || unitFilter === '*' || !adj.unit_kerja || adj.unit_kerja === 'ALL' || adj.unit_kerja === unitFilter || adj.unit_kerja.includes(unitFilter) || unitFilter.includes(adj.unit_kerja);
                if (!isUnitMatch) return;

                const isMatch = (adj.nama_akun && adj.nama_akun.toLowerCase().trim() === sub.label.toLowerCase().trim()) ||
                  (adj.uraian && adj.uraian.toLowerCase().trim() === sub.label.toLowerCase().trim()) ||
                  isPptKeyMatch(`${adj.nama_akun || ''} ${adj.uraian || ''} ${adj.kode_akun || ''} ${adj.keterangan || ''}`, sub.matchKeys || []);

                if (isMatch) {
                  const val = (adj.jenis_penyesuaian === 'kurang' ? -1 : 1) * Math.abs(Number(adj.nilai_penyesuaian) || 0);
                  subTotal += val;
                  subCount += 1;
                  subRows.push({
                    id: `adj-peng-${adj.id}`,
                    kegiatan: `[PENYESUAIAN ${adj.jenis_penyesuaian === 'kurang' ? '(-) KURANG' : '(+) TAMBAH'}]`,
                    lingkup_kegiatan: adj.no_sk || 'SK Pimpinan',
                    uraian_belanja: adj.keterangan || adj.uraian || adj.nama_akun,
                    akun_detail: adj.nama_akun || sub.label,
                    unit: adj.unit_kerja || 'Direktorat Keuangan',
                    anggaran: val,
                    tahun_anggaran: adj.tahun_anggaran,
                    is_penyesuaian: true
                  });
                  usedAdjBelIds.add(adj.id);
                }
              });
            }

            itemTotal += subTotal;
            itemCount += subCount;
            itemRows.push(...subRows);

            return {
              id: sub.id,
              label: sub.label,
              matchKeys: sub.matchKeys,
              totalAnggaran: subTotal,
              count: subCount,
              rows: subRows
            };
          });
        } else {
          Object.keys(bMap).forEach(k => {
            if (usedBKeys.has(k)) return;
            const isMatch = (k.toLowerCase().trim() === item.label.toLowerCase().trim()) || isPptKeyMatch(k, item.matchKeys || []);
            if (isMatch) {
              itemTotal += bMap[k].totalAnggaran;
              itemCount += bMap[k].count;
              itemRows.push(...bMap[k].rows);
              usedBKeys.add(k);
            }
          });

          // Map penyesuaian belanja ke item langsung
          if (sertakanPenyesuaian && penyesuaianData.list && penyesuaianData.list.length > 0) {
            penyesuaianData.list.forEach(adj => {
              if (usedAdjBelIds.has(adj.id)) return;
              if (adj.modul !== 'pengeluaran') return;
              const isTargetMatch = !adj.target_laporan || adj.target_laporan === 'semua' || adj.target_laporan.toLowerCase().trim() === modeLaporan.toLowerCase().trim();
              if (!isTargetMatch) return;
              const isUnitMatch = unitFilter === 'ALL' || unitFilter === '*' || !adj.unit_kerja || adj.unit_kerja === 'ALL' || adj.unit_kerja === unitFilter || adj.unit_kerja.includes(unitFilter) || unitFilter.includes(adj.unit_kerja);
              if (!isUnitMatch) return;

              const isMatch = (adj.nama_akun && adj.nama_akun.toLowerCase().trim() === item.label.toLowerCase().trim()) ||
                (adj.uraian && adj.uraian.toLowerCase().trim() === item.label.toLowerCase().trim()) ||
                isPptKeyMatch(`${adj.nama_akun || ''} ${adj.uraian || ''} ${adj.kode_akun || ''} ${adj.keterangan || ''}`, item.matchKeys || []);

              if (isMatch) {
                const val = (adj.jenis_penyesuaian === 'kurang' ? -1 : 1) * Math.abs(Number(adj.nilai_penyesuaian) || 0);
                itemTotal += val;
                itemCount += 1;
                itemRows.push({
                  id: `adj-peng-${adj.id}`,
                  kegiatan: `[PENYESUAIAN ${adj.jenis_penyesuaian === 'kurang' ? '(-) KURANG' : '(+) TAMBAH'}]`,
                  lingkup_kegiatan: adj.no_sk || 'SK Pimpinan',
                  uraian_belanja: adj.keterangan || adj.uraian || adj.nama_akun,
                  akun_detail: adj.nama_akun || item.label,
                  unit: adj.unit_kerja || 'Direktorat Keuangan',
                  anggaran: val,
                  tahun_anggaran: adj.tahun_anggaran,
                  is_penyesuaian: true
                });
                usedAdjBelIds.add(adj.id);
              }
            });
          }
        }

        secSubtotal += itemTotal;
        secCount += itemCount;

        return {
          id: item.id,
          label: item.label,
          matchKeys: item.matchKeys,
          is_sum: isSumMode,
          subItems: computedSubItems,
          totalAnggaran: itemTotal,
          count: itemCount,
          rows: itemRows
        };
      });

      return {
        id: sec.id,
        title: sec.title,
        subtotal: secSubtotal,
        count: secCount,
        items: secItems
      };
    });

    // Belanja yang belum terpetakan ke pos manapun
    let bLainnyaTotal = 0;
    let bLainnyaCount = 0;
    let bLainnyaRows: any[] = [];
    Object.keys(bMap).forEach(k => {
      if (!usedBKeys.has(k)) {
        bLainnyaTotal += bMap[k].totalAnggaran;
        bLainnyaCount += bMap[k].count;
        bLainnyaRows.push(...bMap[k].rows);
      }
    });

    // Penyesuaian belanja yang belum terpetakan ke section/pos manapun dimasukkan ke Belanja Lainnya
    if (sertakanPenyesuaian && penyesuaianData.list && penyesuaianData.list.length > 0) {
      penyesuaianData.list.forEach(adj => {
        if (usedAdjBelIds.has(adj.id)) return;
        if (adj.modul !== 'pengeluaran') return;
        const isTargetMatch = !adj.target_laporan || adj.target_laporan === 'semua' || adj.target_laporan.toLowerCase().trim() === modeLaporan.toLowerCase().trim();
        if (!isTargetMatch) return;
        const isUnitMatch = unitFilter === 'ALL' || unitFilter === '*' || !adj.unit_kerja || adj.unit_kerja === 'ALL' || adj.unit_kerja === unitFilter || adj.unit_kerja.includes(unitFilter) || unitFilter.includes(adj.unit_kerja);
        if (!isUnitMatch) return;

        const val = (adj.jenis_penyesuaian === 'kurang' ? -1 : 1) * Math.abs(Number(adj.nilai_penyesuaian) || 0);
        bLainnyaTotal += val;
        bLainnyaCount += 1;
        bLainnyaRows.push({
          id: `adj-peng-${adj.id}`,
          kegiatan: `[PENYESUAIAN ${adj.jenis_penyesuaian === 'kurang' ? '(-) KURANG' : '(+) TAMBAH'}]`,
          lingkup_kegiatan: adj.no_sk || 'SK Pimpinan',
          uraian_belanja: adj.keterangan || adj.uraian || adj.nama_akun,
          akun_detail: adj.nama_akun || 'Penyesuaian Belanja',
          unit: adj.unit_kerja || 'Direktorat Keuangan',
          anggaran: val,
          tahun_anggaran: adj.tahun_anggaran,
          is_penyesuaian: true
        });
        usedAdjBelIds.add(adj.id);
      });
    }

    const totalPengeluaran = computedPengeluaranSections.reduce((acc, s) => acc + s.subtotal, 0) + bLainnyaTotal;
    const surplusDefisit = totalPenerimaan - totalPengeluaran;
    const allPengeluaranItems = computedPengeluaranSections.flatMap(s => s.items);

    return {
      penerimaan: {
        title: pptTemplate.penerimaanTitle || 'Jumlah Penerimaan Dana Masyarakat',
        sections: computedSections,
        lainnya: {
          label: pptTemplate.penerimaanLainnyaLabel || 'Penerimaan Lainnya / Surplus TA Lalu',
          totalPagu: pLainnyaTotal,
          count: pLainnyaCount,
          rows: pLainnyaRows
        },
        totalPenerimaan
      },
      pengeluaran: {
        title: pptTemplate.pengeluaranTitle || 'PENGELUARAN',
        sections: computedPengeluaranSections,
        items: allPengeluaranItems,
        lainnya: {
          label: pptTemplate.pengeluaranLainnyaLabel || 'Belanja Lainnya / Penunjang',
          totalAnggaran: bLainnyaTotal,
          count: bLainnyaCount,
          rows: bLainnyaRows
        },
        totalPengeluaran
      },
      surplusDefisit
    };
  }, [penerimaanList, dataList, unitFilter, kategoriFilter, search, pptTemplate, sertakanPenyesuaian, penyesuaianData, modeLaporan]);

  // Struktur Hierarki Baris Slide Format Proposal PPT (Dihitung Bottom-Up Sesuai Komparasi Laporan & Screenshot)
  const computedTreeData = useMemo(() => {
    // 1. First Pass: Hitung nilai dan data matching untuk setiap leaf node (is_sum === false)
    const rows = pptTreeTemplate.map(item => {
      let matchingRows: any[] = [];
      let pagu = 0;

      if (!item.is_sum && item.matchKeys && item.matchKeys.length > 0) {
        if (item.type === 'penerimaan') {
          matchingRows = penerimaanList.filter(row => {
            if (unitFilter !== 'ALL' && unitFilter !== '*' && (row.unit_kerja || row.unit || '') !== unitFilter) return false;
            if (tahunFilter !== 'ALL' && String(row.tahun_anggaran || row.tahun || '') !== tahunFilter) return false;

            const classification = (row.format_proposal || row.kelompok_penerimaan || '').trim();
            if (classification) {
              if (item.keterangan && classification.toLowerCase() === item.keterangan.toLowerCase().trim()) return true;
              return isPptKeyMatch(classification, item.matchKeys);
            }
            const text = `${row.nama_akun_penerimaan || ''} ${row.uraian_penerimaan || ''} ${row.keterangan || ''} ${row.sumber_dana || ''} ${row.akun || ''}`;
            return isPptKeyMatch(text, item.matchKeys);
          });
          pagu = matchingRows.reduce((acc, r) => acc + (Number(r.renterima_pagu || r.anggaran || r.pagu) || 0), 0);

          // Masukkan penyesuaian penerimaan
          if (sertakanPenyesuaian && penyesuaianData.list && penyesuaianData.list.length > 0) {
            penyesuaianData.list.forEach(adj => {
              if (adj.modul !== 'penerimaan') return;
              const isTargetMatch = !adj.target_laporan || adj.target_laporan === 'semua' || adj.target_laporan.toLowerCase().trim() === modeLaporan.toLowerCase().trim();
              if (!isTargetMatch) return;
              const isUnitMatch = unitFilter === 'ALL' || unitFilter === '*' || !adj.unit_kerja || adj.unit_kerja === 'ALL' || adj.unit_kerja === unitFilter || adj.unit_kerja.includes(unitFilter) || unitFilter.includes(adj.unit_kerja);
              if (!isUnitMatch) return;

              const isMatch = (adj.nama_akun && adj.nama_akun.toLowerCase().trim() === item.keterangan.toLowerCase().trim()) ||
                (adj.uraian && adj.uraian.toLowerCase().trim() === item.keterangan.toLowerCase().trim()) ||
                isPptKeyMatch(`${adj.nama_akun || ''} ${adj.uraian || ''} ${adj.kode_akun || ''} ${adj.keterangan || ''}`, item.matchKeys || []);

              if (isMatch) {
                const val = (adj.jenis_penyesuaian === 'kurang' ? -1 : 1) * Math.abs(Number(adj.nilai_penyesuaian) || 0);
                pagu += val;
                matchingRows.push({
                  id: `adj-pen-${adj.id}`,
                  keterangan: `[PENYESUAIAN ${adj.jenis_penyesuaian === 'kurang' ? '(-) KURANG' : '(+) TAMBAH'}] ${adj.keterangan || adj.uraian || adj.nama_akun}`,
                  nama_akun_penerimaan: adj.nama_akun || item.keterangan,
                  unit_kerja: adj.unit_kerja || 'Direktorat Keuangan',
                  renterima_pagu: val,
                  renterima_volume: 1,
                  renterima_tarif: Math.abs(val),
                  sumber_dana: 'Penyesuaian SK',
                  status: adj.jenis_penyesuaian === 'kurang' ? 'Kurang' : 'Tambah',
                  tahun: adj.tahun_anggaran,
                  is_penyesuaian: true
                });
              }
            });
          }
        } else if (item.type === 'pengeluaran') {
          matchingRows = dataList.filter(row => {
            if (unitFilter !== 'ALL' && unitFilter !== '*' && (row.unit || row.unit_kerja || '') !== unitFilter) return false;
            if (tahunFilter !== 'ALL' && String(row.tahun_anggaran || row.tahun || '') !== tahunFilter) return false;
            if (kategoriFilter !== 'ALL' && row.kategori_belanja !== kategoriFilter) return false;

            const classification = getRowClassification(row, 'proposal rkat') || '';
            if (classification) {
              if (item.keterangan && classification.toLowerCase() === item.keterangan.toLowerCase().trim()) return true;
              return isPptKeyMatch(classification, item.matchKeys);
            }
            const text = `${row.uraian_belanja || ''} ${row.kegiatan || ''} ${row.program || ''} ${row.lingkup_kegiatan || ''} ${row.akun_detail || ''} ${row.kategori_belanja || ''}`;
            return isPptKeyMatch(text, item.matchKeys);
          });
          pagu = matchingRows.reduce((acc, r) => acc + (Number(r.anggaran) || 0), 0);

          // Masukkan penyesuaian belanja
          if (sertakanPenyesuaian && penyesuaianData.list && penyesuaianData.list.length > 0) {
            penyesuaianData.list.forEach(adj => {
              if (adj.modul !== 'pengeluaran') return;
              const isTargetMatch = !adj.target_laporan || adj.target_laporan === 'semua' || adj.target_laporan.toLowerCase().trim() === modeLaporan.toLowerCase().trim();
              if (!isTargetMatch) return;
              const isUnitMatch = unitFilter === 'ALL' || unitFilter === '*' || !adj.unit_kerja || adj.unit_kerja === 'ALL' || adj.unit_kerja === unitFilter || adj.unit_kerja.includes(unitFilter) || unitFilter.includes(adj.unit_kerja);
              if (!isUnitMatch) return;

              const isMatch = (adj.nama_akun && adj.nama_akun.toLowerCase().trim() === item.keterangan.toLowerCase().trim()) ||
                (adj.uraian && adj.uraian.toLowerCase().trim() === item.keterangan.toLowerCase().trim()) ||
                isPptKeyMatch(`${adj.nama_akun || ''} ${adj.uraian || ''} ${adj.kode_akun || ''} ${adj.keterangan || ''}`, item.matchKeys || []);

              if (isMatch) {
                const val = (adj.jenis_penyesuaian === 'kurang' ? -1 : 1) * Math.abs(Number(adj.nilai_penyesuaian) || 0);
                pagu += val;
                matchingRows.push({
                  id: `adj-peng-${adj.id}`,
                  kegiatan: `[PENYESUAIAN ${adj.jenis_penyesuaian === 'kurang' ? '(-) KURANG' : '(+) TAMBAH'}]`,
                  lingkup_kegiatan: adj.no_sk || 'SK Pimpinan',
                  uraian_belanja: adj.keterangan || adj.uraian || adj.nama_akun,
                  akun_detail: adj.nama_akun || item.keterangan,
                  unit: adj.unit_kerja || 'Direktorat Keuangan',
                  anggaran: val,
                  tahun_anggaran: adj.tahun_anggaran,
                  is_penyesuaian: true
                });
              }
            });
          }
        }
      }

      return {
        ...item,
        pagu,
        count: matchingRows.length,
        matchingRows,
        proporsi: ''
      };
    });

    // 2. Second Pass: Bottom-Up Summing untuk Level 2 dan Level 1
    for (let i = rows.length - 1; i >= 0; i--) {
      const item = rows[i];
      if (item.is_sum && item.level > 0) {
        let subPagu = 0;
        let subCount = 0;
        const subMatching: any[] = [];

        for (let j = i + 1; j < rows.length; j++) {
          const next = rows[j];
          if (next.level <= item.level) break; // Keluar dari blok anak
          // Hanya jumlahkan anak langsungnya (level === item.level + 1)
          if (next.level === item.level + 1) {
            subPagu += next.pagu;
            subCount += next.count;
            subMatching.push(...next.matchingRows);
          }
        }
        item.pagu = subPagu;
        item.count = subCount;
        item.matchingRows = subMatching;
      }
    }

    // 3. Third Pass: Hitung Total Penerimaan & Pengeluaran (Level 0)
    let totalPenerimaan = 0;
    let totalPengeluaran = 0;

    rows.forEach(r => {
      if (r.level === 1 && r.type === 'penerimaan') {
        totalPenerimaan += r.pagu;
      } else if (r.level === 1 && r.type === 'pengeluaran') {
        totalPengeluaran += r.pagu;
      }
    });

    // Pasang ke baris total (Level 0)
    rows.forEach(r => {
      if (r.id === 'tot_pen' || r.keterangan === 'JUMLAH PENERIMAAN') {
        r.pagu = totalPenerimaan;
        r.count = rows.filter(x => x.type === 'penerimaan' && !x.is_sum && x.level > 0).reduce((a, b) => a + b.count, 0);
      } else if (r.id === 'tot_peng' || r.keterangan === 'JUMLAH PENGELUARAN') {
        r.pagu = totalPengeluaran;
        r.count = rows.filter(x => x.type === 'pengeluaran' && !x.is_sum && x.level > 0).reduce((a, b) => a + b.count, 0);
      } else if (r.id === 'surplus_defisit' || r.keterangan?.includes('SURPLUS/(DEFISIT)')) {
        r.pagu = totalPenerimaan - totalPengeluaran;
      }
    });

    // 4. Fourth Pass: Hitung % Proporsi
    rows.forEach(r => {
      if (r.id === 'tot_pen' || r.id === 'tot_peng') {
        r.proporsi = '100%';
      } else if (r.id === 'surplus_defisit' || r.level === 0) {
        r.proporsi = '-';
      } else if (r.type === 'penerimaan') {
        r.proporsi = totalPenerimaan > 0 ? ((r.pagu / totalPenerimaan) * 100).toFixed(1) + '%' : '0%';
      } else if (r.type === 'pengeluaran') {
        r.proporsi = totalPengeluaran > 0 ? ((r.pagu / totalPengeluaran) * 100).toFixed(1) + '%' : '0%';
      } else {
        r.proporsi = '-';
      }
    });

    return {
      rows,
      totalPenerimaan,
      totalPengeluaran,
      surplusDefisit: totalPenerimaan - totalPengeluaran
    };
  }, [pptTreeTemplate, penerimaanList, dataList, unitFilter, tahunFilter, kategoriFilter, sertakanPenyesuaian, penyesuaianData, modeLaporan]);

  const toggleExpandTreeRow = (id: string) => {
    setExpandedTreeRows(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSaveRowEdit = () => {
    if (!editingRowModal) return;
    setPptTreeTemplate(prev => {
      const next = prev.map(r => r.id === editingRowModal.id ? editingRowModal : r);
      if (typeof window !== 'undefined') {
        localStorage.setItem('ppt_slide_tree_template_v5', JSON.stringify(next));
      }
      return next;
    });
    toast.success(`Baris "${editingRowModal.keterangan}" berhasil diperbarui.`);
    setEditingRowModal(null);
  };

  const handleDeleteRow = (id: string, keterangan: string) => {
    if (confirm(`Hapus baris "${keterangan}" dari susunan slide?`)) {
      setPptTreeTemplate(prev => {
        const next = prev.filter(r => r.id !== id);
        if (typeof window !== 'undefined') {
          localStorage.setItem('ppt_slide_tree_template_v5', JSON.stringify(next));
        }
        return next;
      });
      toast.success(`Baris "${keterangan}" telah dihapus.`);
    }
  };

  const handleSaveAllTreeModal = () => {
    setPptTreeTemplate(tempTreeTemplate);
    if (typeof window !== 'undefined') {
      localStorage.setItem('ppt_slide_tree_template_v5', JSON.stringify(tempTreeTemplate));
    }
    setIsTemplateModalOpen(false);
    toast.success('Susunan slide berhasil disimpan!');
  };

  const handleResetToDefaultTree = () => {
    if (confirm('Kembalikan susunan slide ke format standar PPT awal (37 baris)?')) {
      setTempTreeTemplate(JSON.parse(JSON.stringify(DEFAULT_PPT_TREE)));
      toast('Template dikembalikan ke standar awal. Klik "Simpan Perubahan" untuk menerapkan.', { icon: 'ℹ️' });
    }
  };

  // State & Handler Snapshot Laporan (rkat_laporan_snapshot)
  const [snapshotInfo, setSnapshotInfo] = useState<{
    hasSnapshot: boolean;
    count: number;
    snapshotAt: string | null;
    loading: boolean;
  }>({ hasSnapshot: false, count: 0, snapshotAt: null, loading: false });
  const [isFreezing, setIsFreezing] = useState(false);

  const fetchSnapshotInfo = async () => {
    try {
      const formatKey = modeLaporan === 'proposal rkat' ? 'proposal_rkat' : 'kementerian';
      const res = await fetch(`/api/rka/snapshot?tahun=${tahunFilter}&versi=${versiFilter}&format=${formatKey}`);
      const json = await res.json();
      if (json.success && json.hasSnapshot) {
        setSnapshotInfo({
          hasSnapshot: true,
          count: json.count,
          snapshotAt: json.snapshotAt,
          loading: false
        });
      } else {
        setSnapshotInfo({ hasSnapshot: false, count: 0, snapshotAt: null, loading: false });
      }
    } catch {
      setSnapshotInfo({ hasSnapshot: false, count: 0, snapshotAt: null, loading: false });
    }
  };

  useEffect(() => {
    fetchSnapshotInfo();
  }, [tahunFilter, versiFilter, modeLaporan]);

  const handleBekukanLaporan = async () => {
    if (!confirm(`Apakah Anda yakin ingin membekukan (KUNCI SNAPSHOT) laporan ${modeLaporan.toUpperCase()} versi ${versiFilter} tahun ${tahunFilter}?\n\nSetelah dibekukan, data hasil perhitungan akan disimpan permanen ke tabel rkat_laporan_snapshot sehingga dijamin FIX dan tidak akan terpengaruh perubahan data transaksi lagi.`)) {
      return;
    }
    try {
      setIsFreezing(true);
      const formatKey = modeLaporan === 'proposal rkat' ? 'proposal_rkat' : 'kementerian';

      const rowsToFreeze = (computedTreeData?.rows || []).map((row: any, idx: number) => ({
        baris_id: row.id,
        keterangan: row.keterangan,
        level: row.level,
        is_sum: row.is_sum,
        is_bold: row.is_bold,
        nominal: row.pagu,
        urutan: idx
      }));

      const res = await fetch('/api/rka/snapshot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tahun: parseInt(tahunFilter),
          versi: versiFilter,
          format_laporan: formatKey,
          rows: rowsToFreeze
        })
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Gagal membekukan snapshot');
      }

      toast.success(`Berhasil! Laporan ${versiFilter} telah DIBEKUKAN (${rowsToFreeze.length} baris tersimpan permanen di rkat_laporan_snapshot).`);
      fetchSnapshotInfo();
    } catch (err: any) {
      toast.error('Gagal membekukan snapshot: ' + err.message);
    } finally {
      setIsFreezing(false);
    }
  };

  const handleBukaSnapshot = async () => {
    if (!confirm(`Buka kembali kunci snapshot versi ${versiFilter} tahun ${tahunFilter}?\n\nLaporan akan kembali dihitung secara realtime dari transaksi.`)) {
      return;
    }
    try {
      const formatKey = modeLaporan === 'proposal rkat' ? 'proposal_rkat' : 'kementerian';
      const res = await fetch(`/api/rka/snapshot?tahun=${tahunFilter}&versi=${versiFilter}&format=${formatKey}`, {
        method: 'DELETE'
      });
      const json = await res.json();
      if (json.success) {
        toast.success('Kunci snapshot berhasil dibuka. Laporan kembali ke mode realtime.');
        fetchSnapshotInfo();
      }
    } catch (err: any) {
      toast.error('Gagal membuka snapshot: ' + err.message);
    }
  };

  // Kelompokkan data Belanja per Kategori Laporan yang dipilih (Bagian Bawah)
  const groupedData = useMemo(() => {
    // Hanya ambil data yang field laporannya terisi
    const validRows = dataList.filter(d => {
      const val = getRowClassification(d, modeLaporan);
      if (!val || val.trim() === '') return false;
      if (search) {
        const lower = search.toLowerCase();
        return (
          val.toLowerCase().includes(lower) ||
          (d.uraian_belanja && d.uraian_belanja.toLowerCase().includes(lower)) ||
          (d.kegiatan && d.kegiatan.toLowerCase().includes(lower)) ||
          (d.lingkup_kegiatan && d.lingkup_kegiatan.toLowerCase().includes(lower)) ||
          (d.akun_detail && d.akun_detail.toLowerCase().includes(lower)) ||
          (d.unit && d.unit.toLowerCase().includes(lower))
        );
      }
      return true;
    });

    const groups: Record<string, { label: string; rows: any[]; totalAnggaran: number; totalRealisasi: number }> = {};

    validRows.forEach(row => {
      const label = getRowClassification(row, modeLaporan) || 'Lainnya';
      if (!groups[label]) {
        groups[label] = {
          label,
          rows: [],
          totalAnggaran: 0,
          totalRealisasi: 0
        };
      }
      groups[label].rows.push(row);
      groups[label].totalAnggaran += Number(row.anggaran) || 0;
      groups[label].totalRealisasi += Number(row.realisasi) || 0;
    });

    // Masukkan data penyesuaian belanja jika opsi penyesuaian aktif
    if (sertakanPenyesuaian && penyesuaianData.list && penyesuaianData.list.length > 0) {
      penyesuaianData.list.forEach(adj => {
        if (adj.modul !== 'pengeluaran') return;
        const isTargetMatch = !adj.target_laporan || adj.target_laporan === 'semua' || adj.target_laporan.toLowerCase().trim() === modeLaporan.toLowerCase().trim();
        if (!isTargetMatch) return;
        const isUnitMatch = unitFilter === 'ALL' || unitFilter === '*' || !adj.unit_kerja || adj.unit_kerja === 'ALL' || adj.unit_kerja === unitFilter || adj.unit_kerja.includes(unitFilter) || unitFilter.includes(adj.unit_kerja);
        if (!isUnitMatch) return;

        if (search) {
          const lower = search.toLowerCase();
          const match = (adj.unit_kerja && adj.unit_kerja.toLowerCase().includes(lower)) ||
            (adj.nama_akun && adj.nama_akun.toLowerCase().includes(lower)) ||
            (adj.uraian && adj.uraian.toLowerCase().includes(lower)) ||
            (adj.keterangan && adj.keterangan.toLowerCase().includes(lower));
          if (!match) return;
        }

        const label = (adj.nama_akun || adj.uraian || 'Penyesuaian Belanja').trim();
        if (!groups[label]) {
          groups[label] = {
            label,
            rows: [],
            totalAnggaran: 0,
            totalRealisasi: 0
          };
        }
        const val = (adj.jenis_penyesuaian === 'kurang' ? -1 : 1) * Math.abs(Number(adj.nilai_penyesuaian) || 0);
        groups[label].rows.push({
          id: `adj-peng-${adj.id}`,
          kegiatan: `[PENYESUAIAN ${adj.jenis_penyesuaian === 'kurang' ? '(-) KURANG' : '(+) TAMBAH'}]`,
          lingkup_kegiatan: adj.no_sk || 'SK Pimpinan',
          uraian_belanja: adj.keterangan || adj.uraian || adj.nama_akun,
          akun_detail: adj.nama_akun || label,
          unit: adj.unit_kerja || 'Direktorat Keuangan',
          anggaran: val,
          tahun_anggaran: adj.tahun_anggaran,
          is_penyesuaian: true
        });
        groups[label].totalAnggaran += val;
      });
    }

    return Object.values(groups).sort((a, b) => b.totalAnggaran - a.totalAnggaran);
  }, [dataList, modeLaporan, search, sertakanPenyesuaian, penyesuaianData, unitFilter]);

  // Daftar opsi kategori untuk filter dropdown
  const categoryOptions = useMemo(() => {
    return Array.from(new Set(groupedData.map(g => g.label))).sort();
  }, [groupedData]);

  // Semua baris belanja valid yang terklasifikasi sesuai filter
  const allDetailRows = useMemo(() => {
    const list = dataList.filter(d => {
      const val = getRowClassification(d, modeLaporan);
      if (!val || val.trim() === '') return false;
      if (kategoriFilter !== 'ALL' && val !== kategoriFilter) return false;
      if (search) {
        const lower = search.toLowerCase();
        return (
          val.toLowerCase().includes(lower) ||
          (d.uraian_belanja && d.uraian_belanja.toLowerCase().includes(lower)) ||
          (d.kegiatan && d.kegiatan.toLowerCase().includes(lower)) ||
          (d.lingkup_kegiatan && d.lingkup_kegiatan.toLowerCase().includes(lower)) ||
          (d.akun_detail && d.akun_detail.toLowerCase().includes(lower)) ||
          (d.unit && d.unit.toLowerCase().includes(lower))
        );
      }
      return true;
    });

    if (sertakanPenyesuaian && penyesuaianData.list && penyesuaianData.list.length > 0) {
      penyesuaianData.list.forEach(adj => {
        if (adj.modul !== 'pengeluaran') return;
        const isTargetMatch = !adj.target_laporan || adj.target_laporan === 'semua' || adj.target_laporan.toLowerCase().trim() === modeLaporan.toLowerCase().trim();
        if (!isTargetMatch) return;
        const isUnitMatch = unitFilter === 'ALL' || unitFilter === '*' || !adj.unit_kerja || adj.unit_kerja === 'ALL' || adj.unit_kerja === unitFilter || adj.unit_kerja.includes(unitFilter) || unitFilter.includes(adj.unit_kerja);
        if (!isUnitMatch) return;

        const val = (adj.jenis_penyesuaian === 'kurang' ? -1 : 1) * Math.abs(Number(adj.nilai_penyesuaian) || 0);
        list.push({
          id: `adj-peng-${adj.id}`,
          kegiatan: `[PENYESUAIAN ${adj.jenis_penyesuaian === 'kurang' ? '(-) KURANG' : '(+) TAMBAH'}]`,
          lingkup_kegiatan: adj.no_sk || 'SK Pimpinan',
          uraian_belanja: adj.keterangan || adj.uraian || adj.nama_akun,
          akun_detail: adj.nama_akun || 'Penyesuaian Belanja',
          unit: adj.unit_kerja || 'Direktorat Keuangan',
          anggaran: val,
          tahun_anggaran: adj.tahun_anggaran,
          is_penyesuaian: true
        });
      });
    }

    return list;
  }, [dataList, modeLaporan, kategoriFilter, search, sertakanPenyesuaian, penyesuaianData, unitFilter]);

  // Semua baris penerimaan valid sesuai filter
  const allDetailPenerimaanRows = useMemo(() => {
    const list = penerimaanList.filter(d => {
      if (search) {
        const lower = search.toLowerCase();
        return (
          (d.unit_kerja && d.unit_kerja.toLowerCase().includes(lower)) ||
          (d.nama_akun_penerimaan && d.nama_akun_penerimaan.toLowerCase().includes(lower)) ||
          (d.keterangan && d.keterangan.toLowerCase().includes(lower)) ||
          (d.sumber_dana && d.sumber_dana.toLowerCase().includes(lower)) ||
          (d.format_proposal && d.format_proposal.toLowerCase().includes(lower)) ||
          (d.kelompok_penerimaan && d.kelompok_penerimaan.toLowerCase().includes(lower))
        );
      }
      return true;
    });

    if (sertakanPenyesuaian && penyesuaianData.list && penyesuaianData.list.length > 0) {
      penyesuaianData.list.forEach(adj => {
        if (adj.modul !== 'penerimaan') return;
        const isTargetMatch = !adj.target_laporan || adj.target_laporan === 'semua' || adj.target_laporan.toLowerCase().trim() === modeLaporan.toLowerCase().trim();
        if (!isTargetMatch) return;
        const isUnitMatch = unitFilter === 'ALL' || unitFilter === '*' || !adj.unit_kerja || adj.unit_kerja === 'ALL' || adj.unit_kerja === unitFilter || adj.unit_kerja.includes(unitFilter) || unitFilter.includes(adj.unit_kerja);
        if (!isUnitMatch) return;

        const val = (adj.jenis_penyesuaian === 'kurang' ? -1 : 1) * Math.abs(Number(adj.nilai_penyesuaian) || 0);
        list.push({
          id: `adj-pen-${adj.id}`,
          keterangan: `[PENYESUAIAN ${adj.jenis_penyesuaian === 'kurang' ? '(-) KURANG' : '(+) TAMBAH'}] ${adj.keterangan || adj.uraian || adj.nama_akun}`,
          nama_akun_penerimaan: adj.nama_akun || 'Penyesuaian Penerimaan',
          unit_kerja: adj.unit_kerja || 'Direktorat Keuangan',
          renterima_pagu: val,
          renterima_volume: 1,
          renterima_tarif: Math.abs(val),
          sumber_dana: 'Penyesuaian SK',
          status: adj.jenis_penyesuaian === 'kurang' ? 'Kurang' : 'Tambah',
          tahun: adj.tahun_anggaran,
          is_penyesuaian: true
        });
      });
    }

    return list;
  }, [penerimaanList, search, sertakanPenyesuaian, penyesuaianData, unitFilter, modeLaporan]);

  // Kelompokkan Detail Belanja Secara Hirarkis: Akun (Anak 1) -> Unit (Anak 2) -> Detail Rows (Anak 3)
  const groupedDetailBelanja = useMemo(() => {
    const akunMap: Record<string, {
      namaAkun: string;
      totalPagu: number;
      totalRows: number;
      unitMap: Record<string, { unit: string; totalPagu: number; count: number; rows: any[] }>;
    }> = {};

    allDetailRows.forEach(row => {
      const namaAkun = (row.akun_detail || row.nama_akun || 'Akun Belanja Tidak Terdefinisi').trim();
      const unit = (row.unit || 'Unit Kerja Tidak Terdefinisi').trim();
      const pagu = Number(row.anggaran) || 0;

      if (!akunMap[namaAkun]) {
        akunMap[namaAkun] = {
          namaAkun,
          totalPagu: 0,
          totalRows: 0,
          unitMap: {}
        };
      }

      akunMap[namaAkun].totalPagu += pagu;
      akunMap[namaAkun].totalRows += 1;

      if (!akunMap[namaAkun].unitMap[unit]) {
        akunMap[namaAkun].unitMap[unit] = {
          unit,
          totalPagu: 0,
          count: 0,
          rows: []
        };
      }

      akunMap[namaAkun].unitMap[unit].totalPagu += pagu;
      akunMap[namaAkun].unitMap[unit].count += 1;
      akunMap[namaAkun].unitMap[unit].rows.push(row);
    });

    const result: DetailGroupAkun[] = Object.values(akunMap).map(a => {
      const units: DetailGroupUnit[] = Object.values(a.unitMap).sort((u1, u2) =>
        u1.unit.localeCompare(u2.unit, 'id', { numeric: true, sensitivity: 'base' })
      );
      return {
        namaAkun: a.namaAkun,
        totalPagu: a.totalPagu,
        totalUnits: units.length,
        totalRows: a.totalRows,
        units
      };
    });

    // Urutkan Akun secara alfabet A-Z
    return result.sort((a, b) => a.namaAkun.localeCompare(b.namaAkun, 'id', { numeric: true, sensitivity: 'base' }));
  }, [allDetailRows]);

  // Kelompokkan Detail Penerimaan Secara Hirarkis: Akun (Anak 1) -> Unit (Anak 2) -> Detail Rows (Anak 3)
  const groupedDetailPenerimaan = useMemo(() => {
    const akunMap: Record<string, {
      namaAkun: string;
      totalPagu: number;
      totalRows: number;
      unitMap: Record<string, { unit: string; totalPagu: number; count: number; rows: any[] }>;
    }> = {};

    allDetailPenerimaanRows.forEach(row => {
      const namaAkun = (row.nama_akun_penerimaan || 'Akun Penerimaan Tidak Terdefinisi').trim();
      const unit = (row.unit_kerja || 'Unit Kerja Tidak Terdefinisi').trim();
      const pagu = Number(row.renterima_pagu) || 0;

      if (!akunMap[namaAkun]) {
        akunMap[namaAkun] = {
          namaAkun,
          totalPagu: 0,
          totalRows: 0,
          unitMap: {}
        };
      }

      akunMap[namaAkun].totalPagu += pagu;
      akunMap[namaAkun].totalRows += 1;

      if (!akunMap[namaAkun].unitMap[unit]) {
        akunMap[namaAkun].unitMap[unit] = {
          unit,
          totalPagu: 0,
          count: 0,
          rows: []
        };
      }

      akunMap[namaAkun].unitMap[unit].totalPagu += pagu;
      akunMap[namaAkun].unitMap[unit].count += 1;
      akunMap[namaAkun].unitMap[unit].rows.push(row);
    });

    const result: DetailGroupAkun[] = Object.values(akunMap).map(a => {
      const units: DetailGroupUnit[] = Object.values(a.unitMap).sort((u1, u2) =>
        u1.unit.localeCompare(u2.unit, 'id', { numeric: true, sensitivity: 'base' })
      );
      return {
        namaAkun: a.namaAkun,
        totalPagu: a.totalPagu,
        totalUnits: units.length,
        totalRows: a.totalRows,
        units
      };
    });

    // Urutkan Akun secara alfabet A-Z
    return result.sort((a, b) => a.namaAkun.localeCompare(b.namaAkun, 'id', { numeric: true, sensitivity: 'base' }));
  }, [allDetailPenerimaanRows]);

  // State Collapse untuk Hirarki Detail (Default Tertutup / Collapsed Kosong)
  const [openAkunSet, setOpenAkunSet] = useState<Set<string>>(new Set());
  const [openUnitSet, setOpenUnitSet] = useState<Set<string>>(new Set());

  // State collapse untuk baris Format Slide / PPT RKAT
  const [expandedPptPenerimaanSet, setExpandedPptPenerimaanSet] = useState<Set<string>>(new Set());
  const [expandedPptPengeluaranSet, setExpandedPptPengeluaranSet] = useState<Set<string>>(new Set());

  // State collapse untuk baris Format Tabel Standar (Atas-Bawah)
  const [expandedStdPenerimaanSet, setExpandedStdPenerimaanSet] = useState<Set<string>>(new Set());
  const [expandedStdBelanjaSet, setExpandedStdBelanjaSet] = useState<Set<string>>(new Set());

  // State collapse untuk baris Rekap Group Unit Kerja (Default Tertutup / Collapsed Kosong)
  const [expandedRekapUnits, setExpandedRekapUnits] = useState<Set<string>>(new Set());
  const [rekapExpandAllTrigger, setRekapExpandAllTrigger] = useState<{ expanded: boolean; id: number }>({ expanded: false, id: 0 });

  const toggleRekapUnit = (unitName: string) => {
    setExpandedRekapUnits(prev => {
      const next = new Set(prev);
      if (next.has(unitName)) next.delete(unitName);
      else next.add(unitName);
      return next;
    });
  };

  const expandAllRekapUnits = () => {
    const allUnits = new Set<string>();
    displayedRekapGroups.forEach(g => {
      g.units.forEach(u => allUnits.add(u.unit));
    });
    setExpandedRekapUnits(allUnits);
    setRekapExpandAllTrigger({ expanded: true, id: Date.now() });
  };

  const collapseAllRekapUnits = () => {
    setExpandedRekapUnits(new Set());
    setRekapExpandAllTrigger({ expanded: false, id: Date.now() });
  };

  const togglePptPenerimaan = (key: string) => {
    setExpandedPptPenerimaanSet(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const togglePptPengeluaran = (key: string) => {
    setExpandedPptPengeluaranSet(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleStdPenerimaan = (key: string) => {
    setExpandedStdPenerimaanSet(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleStdBelanja = (key: string) => {
    setExpandedStdBelanjaSet(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  // Pagination untuk Level 1: Akun
  const [akunPageSize, setAkunPageSize] = useState<number | 'ALL'>(15);
  const [currentAkunPage, setCurrentAkunPage] = useState(1);

  const activeAkunList = activeDetailSubtab === 'penerimaan' ? groupedDetailPenerimaan : groupedDetailBelanja;
  const totalAkunPages = akunPageSize === 'ALL' ? 1 : Math.ceil(activeAkunList.length / (akunPageSize as number)) || 1;

  const paginatedAkunList = useMemo(() => {
    if (akunPageSize === 'ALL') return activeAkunList;
    const start = (currentAkunPage - 1) * (akunPageSize as number);
    return activeAkunList.slice(start, start + (akunPageSize as number));
  }, [activeAkunList, currentAkunPage, akunPageSize]);

  // Helper fungsi toggle expand/collapse
  const toggleAkun = (namaAkun: string) => {
    setOpenAkunSet(prev => {
      const next = new Set(prev);
      if (next.has(namaAkun)) next.delete(namaAkun);
      else next.add(namaAkun);
      return next;
    });
  };

  const toggleUnit = (key: string) => {
    setOpenUnitSet(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const expandAllAkun = () => {
    const all = new Set(activeAkunList.map(a => a.namaAkun));
    setOpenAkunSet(all);
  };

  const collapseAll = () => {
    setOpenAkunSet(new Set());
    setOpenUnitSet(new Set());
  };

  // Reset pagination & collapse saat filter berubah
  useEffect(() => {
    setCurrentPage(1);
    setCurrentAkunPage(1);
    setOpenAkunSet(new Set());
    setOpenUnitSet(new Set());
    setExpandedPptPenerimaanSet(new Set());
    setExpandedPptPengeluaranSet(new Set());
    setExpandedStdPenerimaanSet(new Set());
    setExpandedStdBelanjaSet(new Set());
    setExpandedRekapUnits(new Set());
  }, [modeLaporan, tahunFilter, unitFilter, kategoriFilter, search, pageSize, akunPageSize, activeDetailSubtab, summaryStyle]);

  // Aksi Klik Kategori dari Ringkasan untuk membuka Rincian
  const handleViewCategoryDetail = (catLabel: string) => {
    setKategoriFilter(catLabel);
    setActiveViewTab('detail');
    setCurrentPage(1);
    setCurrentAkunPage(1);
    setOpenAkunSet(new Set());
    setOpenUnitSet(new Set());
  };

  // Aksi Klik Unit Kerja dari Rekap untuk membuka Rincian
  const handleViewUnitDetail = (unitName: string) => {
    setUnitFilter(unitName);
    setActiveViewTab('detail');
    setCurrentPage(1);
    setCurrentAkunPage(1);
    setOpenAkunSet(new Set());
    setOpenUnitSet(new Set());
  };

  // Helper mendapatkan Group Organisasi dari master gov_units
  const getUnitGroupOrg = (unitStr: string): string => {
    if (!unitStr) return 'Lainnya';
    const uTrim = unitStr.trim();

    // 1. Cocokkan kode unit dari gov_units
    const matchByCode = govUnitsList.find(g => g.kode_unit && uTrim.startsWith(g.kode_unit));
    if (matchByCode?.group_org) return matchByCode.group_org;

    // 2. Cocokkan nama unit
    const matchByName = govUnitsList.find(g => g.nama_unit && (
      uTrim.toLowerCase().includes(g.nama_unit.toLowerCase()) ||
      g.nama_unit.toLowerCase().includes(uTrim.toLowerCase())
    ));
    if (matchByName?.group_org) return matchByName.group_org;

    // 3. Heuristik berdasarkan kata kunci nama unit
    const uLower = uTrim.toLowerCase();
    if (uLower.includes('fakultas')) return 'Fakultas';
    if (uLower.includes('sekolah')) return 'Sekolah';
    if (uLower.includes('pusat studi') || uLower.includes('pusdi') || uLower.includes('(ps)') || uLower.startsWith('ps ') || uLower.startsWith('400')) return 'Pusat Studi';
    if (uLower.includes('direktorat') || uLower.includes('biro') || uLower.includes('kptu') || uLower.includes('kantor') || uLower.includes('sekretaris') || uLower.includes('satuan') || uLower.includes('badan')) return 'KPTU';
    if (uLower.includes('upu') || uLower.includes('penunjang') || uLower.includes('pusat') || uLower.includes('laboratorium') || uLower.includes('perpustakaan') || uLower.includes('arsip') || uLower.includes('rumah sakit')) return 'Unit Penunjang Universitas - UPU';
    return 'Lainnya';
  };

  // Rekapitulasi per Unit Kerja: Usulan Penerimaan, Pengeluaran Operasional, Belanja Modal, Surplus/Defisit
  const unitRekapData = useMemo(() => {
    const unitMap: Record<string, {
      unit: string;
      groupOrg: string;
      // 11 Kolom Standar RKAT:
      pendidikan: number;              // (1) Penerimaan Pendidikan (Akun 41*)
      pendidikanAlokasi: number;       // (1) Penerimaan Pendidikan x % Alokasi
      nonPendidikan: number;           // (2) Penerimaan Non Pendidikan (Akun 42*)
      nonPendidikanAlokasi: number;    // (2) Penerimaan Non Pendidikan x % Alokasi
      jumlahPenerimaan: number;        // (3) = (1) + (2)
      jumlahPenerimaanAlokasi: number; // (3) = (1) + (2) Alokasi
      luncuran: number;                // (4) Surplus Anggaran Tahun Sebelumnya (Akun 40101*)
      sumberPembiayaan: number;        // (5) = (3) + (4)
      sumberPembiayaanAlokasi: number; // (5) = (3) + (4) Alokasi
      operasional: number;             // (6) Pengeluaran Operasional (Belanja operasional non-modal)
      modal: number;                   // (7) Investasi (Belanja Modal) (Akun 55* / Modal)
      totalPengeluaran: number;        // (8) = (6) + (7)
      surplusDefisitOperasional: number; // (9) = (3) - (6)
      surplusDefisitOperasionalAlokasi: number; // (9) = (3) - (6) Alokasi
      surplusDefisitAnggaran: number;    // (10) = (5) - (8) = (3) + (4) - (8)
      surplusDefisitAnggaranAlokasi: number; // (10) = (5) - (8) Alokasi

      // 8 Kolom Khusus Format KPTU & Format UPU:
      pagu: number;                        // (1) Pagu Awal dari tbl gov_pagu_anggaran
      subsidi: number;                     // (1) Subsidi UPU dari tbl gov_pagu_anggaran
      sumberPembiayaanUpu: number;         // (4) = (1) + (2) + (3) = Subsidi + Penerimaan + Luncuran
      surplusDefisitOperasionalUpu: number; // (8) = (1) + (2) - (5) = Subsidi + Penerimaan - Operasional
      surplusDefisitAnggaranUpu: number;    // (9) = (4) - (7) = sumberPembiayaanUpu - Total Pengeluaran
      kerjasama: number;                   // (2) Kerjasama (Penerimaan)
      jumlahKptu: number;                  // (3) = (1) + (2)
      surplusDefisitOperasionalKptu: number; // (7) = (3) - (4)
      surplusDefisitAnggaranKptu: number;    // (8) = (3) - (6)

      // Backward compatibility fields
      penerimaan: number;
      surplusDefisit: number;
      count: number;
      penerimaanCount: number;
      breakdown: {
        pegawai: number;
        barangJasa: number;
        pemeliharaan: number;
        perjalanan: number;
        lainnya: number;
      };
      penerimaanRows: any[];
      belanjaRows: any[];
    }> = {};

    const getOrCreateUnit = (u: string) => {
      const uTrim = (u || 'Lainnya').trim();
      if (!unitMap[uTrim]) {
        unitMap[uTrim] = {
          unit: uTrim,
          groupOrg: getUnitGroupOrg(uTrim),
          pendidikan: 0,
          pendidikanAlokasi: 0,
          nonPendidikan: 0,
          nonPendidikanAlokasi: 0,
          jumlahPenerimaan: 0,
          jumlahPenerimaanAlokasi: 0,
          luncuran: 0,
          sumberPembiayaan: 0,
          sumberPembiayaanAlokasi: 0,
          operasional: 0,
          modal: 0,
          totalPengeluaran: 0,
          surplusDefisitOperasional: 0,
          surplusDefisitOperasionalAlokasi: 0,
          surplusDefisitAnggaran: 0,
          surplusDefisitAnggaranAlokasi: 0,
          pagu: 0,
          subsidi: 0,
          sumberPembiayaanUpu: 0,
          surplusDefisitOperasionalUpu: 0,
          surplusDefisitAnggaranUpu: 0,
          kerjasama: 0,
          jumlahKptu: 0,
          surplusDefisitOperasionalKptu: 0,
          surplusDefisitAnggaranKptu: 0,
          penerimaan: 0,
          surplusDefisit: 0,
          count: 0,
          penerimaanCount: 0,
          breakdown: {
            pegawai: 0,
            barangJasa: 0,
            pemeliharaan: 0,
            perjalanan: 0,
            lainnya: 0
          },
          penerimaanRows: [],
          belanjaRows: []
        };
      }
      return unitMap[uTrim];
    };

    // 1. Akumulasi Usulan Penerimaan / Pendapatan
    penerimaanList.forEach(row => {
      const u = (row.unit_kerja || 'Lainnya').trim();
      if (unitFilter !== 'ALL' && u !== unitFilter) return;
      if (search) {
        const lower = search.toLowerCase();
        const match = u.toLowerCase().includes(lower) ||
          (row.nama_akun_penerimaan && row.nama_akun_penerimaan.toLowerCase().includes(lower)) ||
          (row.keterangan && row.keterangan.toLowerCase().includes(lower)) ||
          (row.sumber_dana && row.sumber_dana.toLowerCase().includes(lower)) ||
          (row.format_proposal && row.format_proposal.toLowerCase().includes(lower));
        if (!match) return;
      }
      const item = getOrCreateUnit(u);
      const pagu = Number(row.renterima_pagu) || 0;
      const akun = (row.nama_akun_penerimaan || '').trim();
      const fp = (row.format_proposal || '').toLowerCase();
      const ket = (row.keterangan || '').toLowerCase();

      // (4) Luncuran: Akun 40101* atau label mengandung 'surplus' atau 'luncuran'
      const isLuncuran = akun.startsWith('40101') || fp.includes('surplus') || fp.includes('luncuran') || ket.includes('surplus anggaran tahun sebelumnya');

      // (1) Penerimaan Pendidikan: Kode akun 411*** dan 412*** (selain itu masuk ke 2. Pen. Non Pendidikan)
      const rawAkun = String(row.nama_akun_penerimaan || row.akun || row.kode_akun || '').trim();
      const codeOnly = String(row.akun || row.kode_akun || '').trim();
      const isPendidikan = !isLuncuran && (
        rawAkun.startsWith('411') || rawAkun.startsWith('412') ||
        codeOnly.startsWith('411') || codeOnly.startsWith('412')
      );

      // Prop Alokasi Prosentase Unit (Dari kolom data row rkat_penerimaan)
      const rowProp = row.prop_alokasi_prosentase_unit ?? row.propAlokasiProsentaseUnit;
      let multiplier = 1.0;
      if (rowProp !== undefined && rowProp !== null && rowProp !== '') {
        const n = typeof rowProp === 'number' ? rowProp : parseFloat(String(rowProp).replace(/,/g, '.').replace(/%/g, ''));
        if (!isNaN(n)) {
          multiplier = n > 1.0 ? n / 100.0 : (n < 0 ? 0 : n);
        }
      }

      if (isLuncuran) {
        item.luncuran += pagu;
      } else if (isPendidikan) {
        item.pendidikan += pagu;
        item.pendidikanAlokasi += (pagu * multiplier);
      } else {
        // (2) Penerimaan Non Pendidikan: Akun 42* dan lainnya
        item.nonPendidikan += pagu;
        item.nonPendidikanAlokasi += (pagu * multiplier);
      }

      item.penerimaanCount += 1;
      item.penerimaanRows.push(row);
    });

    // 2. Akumulasi Usulan Pengeluaran / Belanja
    const validBelanjaRows = dataList.filter(d => {
      if (unitFilter !== 'ALL' && d.unit !== unitFilter) return false;
      if (search) {
        const lower = search.toLowerCase();
        const val = getRowClassification(d, modeLaporan) || '';
        return (
          (d.unit && d.unit.toLowerCase().includes(lower)) ||
          (d.uraian_belanja && d.uraian_belanja.toLowerCase().includes(lower)) ||
          (d.kegiatan && d.kegiatan.toLowerCase().includes(lower)) ||
          (d.lingkup_kegiatan && d.lingkup_kegiatan.toLowerCase().includes(lower)) ||
          (d.akun_detail && d.akun_detail.toLowerCase().includes(lower)) ||
          val.toLowerCase().includes(lower)
        );
      }
      return true;
    });

    validBelanjaRows.forEach(row => {
      const u = (row.unit || 'Lainnya').trim();
      const item = getOrCreateUnit(u);

      const ang = Number(row.anggaran) || 0;
      const akun = (row.akun_detail || '').trim();
      const val = (getRowClassification(row, modeLaporan) || '').toLowerCase();

      // (7) Investasi (Belanja Modal): Akun 55* atau label mengandung 'modal'
      const isModal = akun.startsWith('55') || val.includes('modal');

      item.count += 1;
      item.belanjaRows.push(row);
      if (isModal) {
        item.modal += ang;
      } else {
        // (6) Pengeluaran Operasional
        item.operasional += ang;
        if (akun.startsWith('51') || val.includes('pegawai')) {
          item.breakdown.pegawai += ang;
        } else if (akun.startsWith('52') || val.includes('barang') || val.includes('jasa')) {
          item.breakdown.barangJasa += ang;
        } else if (akun.startsWith('53') || val.includes('pemeliharaan') || val.includes('perbaikan')) {
          item.breakdown.pemeliharaan += ang;
        } else if (akun.startsWith('54') || val.includes('perjalanan')) {
          item.breakdown.perjalanan += ang;
        } else {
          item.breakdown.lainnya += ang;
        }
      }
    });

    // Pastikan seluruh unit KPTU dan UPU dari master gov_units terdaftar di unitMap jika sesuai filter
    govUnitsList.filter(g => g.group_org === 'KPTU' || g.group_org === 'Unit Penunjang Universitas - UPU' || g.group_org === 'Unit Penunjang').forEach(gu => {
      const formattedName = gu.kode_unit && gu.kode_unit !== '--' ? `${gu.kode_unit} ${gu.nama_unit}` : gu.nama_unit;
      if (unitFilter !== 'ALL' && formattedName !== unitFilter) return;
      if (search && !formattedName.toLowerCase().includes(search.toLowerCase())) return;
      getOrCreateUnit(formattedName);
    });

    // Akumulasi Penyesuaian Anggaran per Unit
    if (sertakanPenyesuaian && penyesuaianData.list && penyesuaianData.list.length > 0) {
      penyesuaianData.list.forEach(adj => {
        if (adj.target_laporan && adj.target_laporan !== 'semua' && adj.target_laporan !== modeLaporan) return;
        const u = (adj.unit_kerja || '010802 Direktorat Keuangan').trim();
        if (unitFilter !== 'ALL' && unitFilter !== '*' && u !== unitFilter && !u.includes(unitFilter)) return;
        if (search && !u.toLowerCase().includes(search.toLowerCase())) return;

        const item = getOrCreateUnit(u);
        const val = (adj.jenis_penyesuaian === 'kurang' ? -1 : 1) * Math.abs(Number(adj.nilai_penyesuaian) || 0);

        if (adj.modul === 'penerimaan') {
          item.penerimaanCount += 1;
          const isPend = isPendidikanPenerimaan({ nama_akun_penerimaan: adj.nama_akun, uraian_penerimaan: adj.uraian });
          if (isPend) {
            item.pendidikan += val;
            item.pendidikanAlokasi += val;
          } else {
            item.nonPendidikan += val;
            item.nonPendidikanAlokasi += val;
          }
          item.penerimaanRows.push({
            id: `adj-pen-${adj.id}`,
            keterangan: `[PENYESUAIAN ${adj.jenis_penyesuaian === 'kurang' ? '(-) KURANG' : '(+) TAMBAH'}] ${adj.keterangan || adj.uraian || adj.nama_akun}`,
            nama_akun_penerimaan: adj.nama_akun,
            unit_kerja: u,
            renterima_pagu: val,
            renterima_volume: 1,
            renterima_tarif: Math.abs(val),
            sumber_dana: 'Penyesuaian SK',
            status: adj.jenis_penyesuaian === 'kurang' ? 'Kurang' : 'Tambah',
            tahun: adj.tahun_anggaran,
            is_penyesuaian: true
          });
        } else if (adj.modul === 'pengeluaran') {
          item.count += 1;
          const isModal = (adj.nama_akun || '').toLowerCase().includes('modal') || (adj.uraian || '').toLowerCase().includes('modal');
          if (isModal) {
            item.modal += val;
          } else {
            item.operasional += val;
            item.breakdown.lainnya += val;
          }
          item.belanjaRows.push({
            id: `adj-peng-${adj.id}`,
            kegiatan: `[PENYESUAIAN]`,
            lingkup_kegiatan: adj.no_sk || 'SK Pimpinan',
            uraian_belanja: adj.keterangan || adj.uraian || adj.nama_akun,
            akun_detail: adj.nama_akun,
            unit: u,
            anggaran: val,
            tahun_anggaran: adj.tahun_anggaran,
            is_penyesuaian: true
          });
        }
      });
    }

    // 3. Kalkulasi Posisi Aritmetika Standar Fakultas & KPTU & UPU
    Object.values(unitMap).forEach(u => {
      u.jumlahPenerimaan = u.pendidikan + u.nonPendidikan;              // (3) = (1) + (2)
      u.sumberPembiayaan = u.jumlahPenerimaan + u.luncuran;              // (5) = (3) + (4)
      u.totalPengeluaran = u.operasional + u.modal;                      // (8) = (6) + (7)
      u.surplusDefisitOperasional = u.jumlahPenerimaan - u.operasional;  // (9) = (3) - (6)
      u.surplusDefisitAnggaran = u.sumberPembiayaan - u.totalPengeluaran; // (10) = (5) - (8) = (3) + (4) - (8)

      // Kalkulasi Posisi Aritmetika Format Fakultas Alokasi:
      u.jumlahPenerimaanAlokasi = u.pendidikanAlokasi + u.nonPendidikanAlokasi;
      u.sumberPembiayaanAlokasi = u.jumlahPenerimaanAlokasi + u.luncuran;
      u.surplusDefisitOperasionalAlokasi = u.jumlahPenerimaanAlokasi - u.operasional;
      u.surplusDefisitAnggaranAlokasi = u.sumberPembiayaanAlokasi - u.totalPengeluaran;

      // Kalkulasi Kolom Khusus KPTU & Subsidi UPU (dari tbl gov_pagu_anggaran Pagu Awal):
      const uTrim = u.unit;
      const matchedGovUnit = govUnitsList.find(g =>
        (g.kode_unit && g.kode_unit !== '--' && uTrim.startsWith(g.kode_unit)) ||
        (g.nama_unit && (uTrim.toLowerCase().includes(g.nama_unit.toLowerCase()) || g.nama_unit.toLowerCase().includes(uTrim.toLowerCase())))
      );
      const unitPaguAwal = matchedGovUnit
        ? paguAwalList.filter(p => p.unit_id === matchedGovUnit.id).reduce((sum, c) => sum + (Number(c.nominal) || 0), 0)
        : 0;

      u.pagu = unitPaguAwal;                                             // (1) Pagu KPTU dari tbl gov_pagu_anggaran (Pagu Awal)
      u.subsidi = unitPaguAwal;                                          // (1) Subsidi UPU dari rumus pagu KPTU (Pagu Awal gov_pagu_anggaran)
      u.sumberPembiayaanUpu = (u.subsidi || 0) + u.jumlahPenerimaan + u.luncuran; // (4) = (1) + (2) + (3)
      u.surplusDefisitOperasionalUpu = (u.subsidi || 0) + u.jumlahPenerimaan - u.operasional; // (8) = (1) + (2) - (5)
      u.surplusDefisitAnggaranUpu = u.sumberPembiayaanUpu - u.totalPengeluaran; // (9) = (4) - (7)
      u.kerjasama = u.jumlahPenerimaan;                                  // (2) Kerjasama (berisi sama saat ini di web kolom "Penerimaan")
      u.jumlahKptu = u.pagu + u.kerjasama;                               // (3) Jumlah (1+2)
      u.surplusDefisitOperasionalKptu = u.jumlahKptu - u.operasional;    // (7) Surplus/Defisit Operasional (3-4)
      u.surplusDefisitAnggaranKptu = u.jumlahKptu - u.totalPengeluaran;  // (8) Surplus/Defisit Anggaran (3-6)

      // Backward compatibility fields
      u.penerimaan = u.sumberPembiayaan;
      u.surplusDefisit = u.surplusDefisitAnggaran;
    });

    // Diurutkan A-Z berdasarkan KODE & NAMA UNIT KERJA
    return Object.values(unitMap).sort((a, b) => a.unit.localeCompare(b.unit, 'id', { numeric: true, sensitivity: 'base' }));
  }, [penerimaanList, dataList, modeLaporan, unitFilter, kategoriFilter, search, govUnitsList, paguAwalList, sertakanPenyesuaian, penyesuaianData]);

  // Data Rekapitulasi Dikelompokkan per Group Org dari master gov_units
  const groupedByOrg = useMemo(() => {
    const groups: Record<string, {
      groupOrg: string;
      units: typeof unitRekapData;
      totalPendidikan: number;
      totalPendidikanAlokasi: number;
      totalNonPendidikan: number;
      totalNonPendidikanAlokasi: number;
      totalJumlahPenerimaan: number;
      totalJumlahPenerimaanAlokasi: number;
      totalLuncuran: number;
      totalSumberPembiayaan: number;
      totalSumberPembiayaanAlokasi: number;
      totalOperasional: number;
      totalModal: number;
      totalPengeluaran: number;
      totalSurplusDefisitOperasional: number;
      totalSurplusDefisitOperasionalAlokasi: number;
      totalSurplusDefisitAnggaran: number;
      totalSurplusDefisitAnggaranAlokasi: number;
      totalPagu: number;
      totalSubsidi: number;
      totalSumberPembiayaanUpu: number;
      totalSurplusDefisitOperasionalUpu: number;
      totalSurplusDefisitAnggaranUpu: number;
      totalKerjasama: number;
      totalJumlahKptu: number;
      totalSurplusDefisitOperasionalKptu: number;
      totalSurplusDefisitAnggaranKptu: number;
      totalPenerimaan: number;
      totalSurplusDefisit: number;
      totalCount: number;
    }> = {};

    unitRekapData.forEach(item => {
      const g = item.groupOrg || 'Lainnya';
      if (!groups[g]) {
        groups[g] = {
          groupOrg: g,
          units: [],
          totalPendidikan: 0,
          totalPendidikanAlokasi: 0,
          totalNonPendidikan: 0,
          totalNonPendidikanAlokasi: 0,
          totalJumlahPenerimaan: 0,
          totalJumlahPenerimaanAlokasi: 0,
          totalLuncuran: 0,
          totalSumberPembiayaan: 0,
          totalSumberPembiayaanAlokasi: 0,
          totalOperasional: 0,
          totalModal: 0,
          totalPengeluaran: 0,
          totalSurplusDefisitOperasional: 0,
          totalSurplusDefisitOperasionalAlokasi: 0,
          totalSurplusDefisitAnggaran: 0,
          totalSurplusDefisitAnggaranAlokasi: 0,
          totalPagu: 0,
          totalSubsidi: 0,
          totalSumberPembiayaanUpu: 0,
          totalSurplusDefisitOperasionalUpu: 0,
          totalSurplusDefisitAnggaranUpu: 0,
          totalKerjasama: 0,
          totalJumlahKptu: 0,
          totalSurplusDefisitOperasionalKptu: 0,
          totalSurplusDefisitAnggaranKptu: 0,
          totalPenerimaan: 0,
          totalSurplusDefisit: 0,
          totalCount: 0
        };
      }
      groups[g].units.push(item);
      groups[g].totalPendidikan += item.pendidikan;
      groups[g].totalPendidikanAlokasi += item.pendidikanAlokasi;
      groups[g].totalNonPendidikan += item.nonPendidikan;
      groups[g].totalNonPendidikanAlokasi += item.nonPendidikanAlokasi;
      groups[g].totalJumlahPenerimaan += item.jumlahPenerimaan;
      groups[g].totalJumlahPenerimaanAlokasi += item.jumlahPenerimaanAlokasi;
      groups[g].totalLuncuran += item.luncuran;
      groups[g].totalSumberPembiayaan += item.sumberPembiayaan;
      groups[g].totalSumberPembiayaanAlokasi += item.sumberPembiayaanAlokasi;
      groups[g].totalOperasional += item.operasional;
      groups[g].totalModal += item.modal;
      groups[g].totalPengeluaran += item.totalPengeluaran;
      groups[g].totalSurplusDefisitOperasional += item.surplusDefisitOperasional;
      groups[g].totalSurplusDefisitOperasionalAlokasi += item.surplusDefisitOperasionalAlokasi;
      groups[g].totalSurplusDefisitAnggaran += item.surplusDefisitAnggaran;
      groups[g].totalSurplusDefisitAnggaranAlokasi += item.surplusDefisitAnggaranAlokasi;
      groups[g].totalPagu += item.pagu || 0;
      groups[g].totalSubsidi += item.subsidi || item.pagu || 0;
      groups[g].totalSumberPembiayaanUpu += item.sumberPembiayaanUpu || 0;
      groups[g].totalSurplusDefisitOperasionalUpu += item.surplusDefisitOperasionalUpu || 0;
      groups[g].totalSurplusDefisitAnggaranUpu += item.surplusDefisitAnggaranUpu || 0;
      groups[g].totalKerjasama += item.kerjasama || 0;
      groups[g].totalJumlahKptu += item.jumlahKptu || 0;
      groups[g].totalSurplusDefisitOperasionalKptu += item.surplusDefisitOperasionalKptu || 0;
      groups[g].totalSurplusDefisitAnggaranKptu += item.surplusDefisitAnggaranKptu || 0;
      groups[g].totalPenerimaan += item.sumberPembiayaan;
      groups[g].totalSurplusDefisit += item.surplusDefisitAnggaran;
      groups[g].totalCount += item.count;
    });

    const groupOrder = ['Fakultas', 'Sekolah', 'Pusat Studi', 'Unit Penunjang Universitas - UPU', 'Unit Penunjang', 'KPTU', 'Tempat Ibadah', 'Lainnya'];
    return Object.values(groups).sort((a, b) => {
      const idxA = groupOrder.indexOf(a.groupOrg);
      const idxB = groupOrder.indexOf(b.groupOrg);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.groupOrg.localeCompare(b.groupOrg);
    });
  }, [unitRekapData]);

  const unitRekapTotals = useMemo(() => {
    let grandTotalPendidikan = 0;
    let grandTotalPendidikanAlokasi = 0;
    let grandTotalNonPendidikan = 0;
    let grandTotalNonPendidikanAlokasi = 0;
    let grandTotalJumlahPenerimaan = 0;
    let grandTotalJumlahPenerimaanAlokasi = 0;
    let grandTotalLuncuran = 0;
    let grandTotalSumberPembiayaan = 0;
    let grandTotalSumberPembiayaanAlokasi = 0;
    let totalOperasional = 0;
    let totalModal = 0;
    let grandTotalPengeluaran = 0;
    let grandTotalSurplusDefisitOperasional = 0;
    let grandTotalSurplusDefisitOperasionalAlokasi = 0;
    let grandTotalSurplusDefisitAnggaran = 0;
    let grandTotalSurplusDefisitAnggaranAlokasi = 0;
    let grandTotalPagu = 0;
    let grandTotalSubsidi = 0;
    let grandTotalKerjasama = 0;
    let grandTotalJumlahKptu = 0;
    let grandTotalSurplusDefisitOperasionalKptu = 0;
    let grandTotalSurplusDefisitAnggaranKptu = 0;
    let totalItems = 0;

    unitRekapData.forEach(item => {
      grandTotalPendidikan += item.pendidikan;
      grandTotalPendidikanAlokasi += item.pendidikanAlokasi;
      grandTotalNonPendidikan += item.nonPendidikan;
      grandTotalNonPendidikanAlokasi += item.nonPendidikanAlokasi;
      grandTotalJumlahPenerimaan += item.jumlahPenerimaan;
      grandTotalJumlahPenerimaanAlokasi += item.jumlahPenerimaanAlokasi;
      grandTotalLuncuran += item.luncuran;
      grandTotalSumberPembiayaan += item.sumberPembiayaan;
      grandTotalSumberPembiayaanAlokasi += item.sumberPembiayaanAlokasi;
      totalOperasional += item.operasional;
      totalModal += item.modal;
      grandTotalPengeluaran += item.totalPengeluaran;
      grandTotalSurplusDefisitOperasional += item.surplusDefisitOperasional;
      grandTotalSurplusDefisitOperasionalAlokasi += item.surplusDefisitOperasionalAlokasi;
      grandTotalSurplusDefisitAnggaran += item.surplusDefisitAnggaran;
      grandTotalSurplusDefisitAnggaranAlokasi += item.surplusDefisitAnggaranAlokasi;
      grandTotalPagu += item.pagu || 0;
      grandTotalSubsidi += item.subsidi || item.pagu || 0;
      grandTotalKerjasama += item.kerjasama || 0;
      grandTotalJumlahKptu += item.jumlahKptu || 0;
      grandTotalSurplusDefisitOperasionalKptu += item.surplusDefisitOperasionalKptu || 0;
      grandTotalSurplusDefisitAnggaranKptu += item.surplusDefisitAnggaranKptu || 0;
      totalItems += item.count;
    });

    return {
      grandTotalPendidikan,
      grandTotalPendidikanAlokasi,
      grandTotalNonPendidikan,
      grandTotalNonPendidikanAlokasi,
      grandTotalJumlahPenerimaan,
      grandTotalJumlahPenerimaanAlokasi,
      grandTotalLuncuran,
      grandTotalSumberPembiayaan,
      grandTotalSumberPembiayaanAlokasi,
      totalOperasional,
      totalModal,
      grandTotalPengeluaran,
      grandTotalSurplusDefisitOperasional,
      grandTotalSurplusDefisitOperasionalAlokasi,
      grandTotalSurplusDefisitAnggaran,
      grandTotalSurplusDefisitAnggaranAlokasi,
      grandTotalPagu,
      grandTotalSubsidi,
      grandTotalKerjasama,
      grandTotalJumlahKptu,
      grandTotalSurplusDefisitOperasionalKptu,
      grandTotalSurplusDefisitAnggaranKptu,
      // Backward compatibility fields
      grandTotalPenerimaan: grandTotalSumberPembiayaan,
      grandTotalSurplusDefisit: grandTotalSurplusDefisitAnggaran,
      grandTotalBelanja: grandTotalPengeluaran,
      grandTotalItems: totalItems
    };
  }, [unitRekapData]);

  // Filtered Groups & Totals untuk Tab Rekap Unit Kerja
  const displayedRekapGroups = useMemo(() => {
    if (rekapGroupFilter === 'ALL') return groupedByOrg;
    return groupedByOrg.filter(g => g.groupOrg.toLowerCase() === rekapGroupFilter.toLowerCase());
  }, [groupedByOrg, rekapGroupFilter]);

  const displayedRekapTotals = useMemo(() => {
    const acc = {
      pendidikan: 0,
      pendidikanAlokasi: 0,
      nonPendidikan: 0,
      nonPendidikanAlokasi: 0,
      jumlahPenerimaan: 0,
      jumlahPenerimaanAlokasi: 0,
      luncuran: 0,
      sumberPembiayaan: 0,
      sumberPembiayaanAlokasi: 0,
      operasional: 0,
      modal: 0,
      totalPengeluaran: 0,
      surplusDefisitOperasional: 0,
      surplusDefisitOperasionalAlokasi: 0,
      surplusDefisitAnggaran: 0,
      surplusDefisitAnggaranAlokasi: 0,
      pagu: 0,
      subsidi: 0,
      sumberPembiayaanUpu: 0,
      surplusDefisitOperasionalUpu: 0,
      surplusDefisitAnggaranUpu: 0,
      kerjasama: 0,
      jumlahKptu: 0,
      surplusDefisitOperasionalKptu: 0,
      surplusDefisitAnggaranKptu: 0,
      totalUnits: 0,
      totalItems: 0
    };
    displayedRekapGroups.forEach(g => {
      acc.pendidikan += g.totalPendidikan;
      acc.pendidikanAlokasi += g.totalPendidikanAlokasi;
      acc.nonPendidikan += g.totalNonPendidikan;
      acc.nonPendidikanAlokasi += g.totalNonPendidikanAlokasi;
      acc.jumlahPenerimaan += g.totalJumlahPenerimaan;
      acc.jumlahPenerimaanAlokasi += g.totalJumlahPenerimaanAlokasi;
      acc.luncuran += g.totalLuncuran;
      acc.sumberPembiayaan += g.totalSumberPembiayaan;
      acc.sumberPembiayaanAlokasi += g.totalSumberPembiayaanAlokasi;
      acc.operasional += g.totalOperasional;
      acc.modal += g.totalModal;
      acc.totalPengeluaran += g.totalPengeluaran;
      acc.surplusDefisitOperasional += g.totalSurplusDefisitOperasional;
      acc.surplusDefisitOperasionalAlokasi += g.totalSurplusDefisitOperasionalAlokasi;
      acc.surplusDefisitAnggaran += g.totalSurplusDefisitAnggaran;
      acc.surplusDefisitAnggaranAlokasi += g.totalSurplusDefisitAnggaranAlokasi;
      acc.pagu += g.totalPagu;
      acc.subsidi += g.totalSubsidi || g.totalPagu;
      acc.sumberPembiayaanUpu += g.totalSumberPembiayaanUpu;
      acc.surplusDefisitOperasionalUpu += g.totalSurplusDefisitOperasionalUpu;
      acc.surplusDefisitAnggaranUpu += g.totalSurplusDefisitAnggaranUpu;
      acc.kerjasama += g.totalKerjasama;
      acc.jumlahKptu += g.totalJumlahKptu;
      acc.surplusDefisitOperasionalKptu += g.totalSurplusDefisitOperasionalKptu;
      acc.surplusDefisitAnggaranKptu += g.totalSurplusDefisitAnggaranKptu;
      acc.totalUnits += g.units.length;
      acc.totalItems += g.totalCount;
    });
    return acc;
  }, [displayedRekapGroups]);

  const isAllRekapUnitsExpanded = useMemo(() => {
    if (displayedRekapTotals.totalUnits === 0) return false;
    return displayedRekapGroups.length > 0 && displayedRekapGroups.every(g => g.units.every(u => expandedRekapUnits.has(u.unit)));
  }, [displayedRekapGroups, displayedRekapTotals.totalUnits, expandedRekapUnits]);

  // State & handler Buka / Tutup Semua untuk Tab Ringkasan Usulan
  const isAllSummaryExpanded = useMemo(() => {
    if (summaryStyle === 'ppt') {
      let totalItemCount = 0;
      let expandedCount = 0;
      pptProposalData.penerimaan.sections.forEach(sec => {
        sec.items.forEach((item, idx) => {
          const itemKey = item.id || item.label || `sec_item_${idx}`;
          totalItemCount++;
          if (expandedPptPenerimaanSet.has(itemKey)) expandedCount++;
          if (item.subItems) {
            item.subItems.forEach((sub: any, sIdx: number) => {
              const subKey = sub.id || `${itemKey}_sub_${sIdx}`;
              totalItemCount++;
              if (expandedPptPenerimaanSet.has(subKey)) expandedCount++;
            });
          }
        });
      });
      pptProposalData.pengeluaran.sections.forEach(sec => {
        sec.items.forEach((item, idx) => {
          const itemKey = item.id || item.label || `sec_item_${idx}`;
          totalItemCount++;
          if (expandedPptPengeluaranSet.has(itemKey)) expandedCount++;
          if (item.subItems) {
            item.subItems.forEach((sub: any, sIdx: number) => {
              const subKey = sub.id || `${itemKey}_sub_${sIdx}`;
              totalItemCount++;
              if (expandedPptPengeluaranSet.has(subKey)) expandedCount++;
            });
          }
        });
      });
      return totalItemCount > 0 && expandedCount === totalItemCount;
    } else {
      const totalStd = groupedPenerimaan.length + groupedData.length;
      const openedStd = expandedStdPenerimaanSet.size + expandedStdBelanjaSet.size;
      return totalStd > 0 && openedStd === totalStd;
    }
  }, [summaryStyle, pptProposalData, expandedPptPenerimaanSet, expandedPptPengeluaranSet, groupedPenerimaan, groupedData, expandedStdPenerimaanSet, expandedStdBelanjaSet]);

  const expandAllSummary = () => {
    const pKeys = new Set<string>();
    pptProposalData.penerimaan.sections.forEach(sec => {
      sec.items.forEach((item, idx) => {
        const itemKey = item.id || item.label || `sec_item_${idx}`;
        pKeys.add(itemKey);
        if (item.subItems) {
          item.subItems.forEach((sub: any, sIdx: number) => {
            const subKey = sub.id || `${itemKey}_sub_${sIdx}`;
            pKeys.add(subKey);
          });
        }
      });
    });
    if (pptProposalData.penerimaan.lainnya?.rows && pptProposalData.penerimaan.lainnya.rows.length > 0) {
      pKeys.add('p_lainnya');
    }

    const bKeys = new Set<string>();
    pptProposalData.pengeluaran.sections.forEach(sec => {
      sec.items.forEach((item, idx) => {
        const itemKey = item.id || item.label || `sec_item_${idx}`;
        bKeys.add(itemKey);
        if (item.subItems) {
          item.subItems.forEach((sub: any, sIdx: number) => {
            const subKey = sub.id || `${itemKey}_sub_${sIdx}`;
            bKeys.add(subKey);
          });
        }
      });
    });
    if (pptProposalData.pengeluaran.lainnya?.rows && pptProposalData.pengeluaran.lainnya.rows.length > 0) {
      bKeys.add('b_lainnya');
    }

    setExpandedPptPenerimaanSet(pKeys);
    setExpandedPptPengeluaranSet(bKeys);
    setExpandedStdPenerimaanSet(new Set(groupedPenerimaan.map((g: any) => g.label)));
    setExpandedStdBelanjaSet(new Set(groupedData.map((g: any) => g.label)));
  };

  const collapseAllSummary = () => {
    setExpandedPptPenerimaanSet(new Set());
    setExpandedPptPengeluaranSet(new Set());
    setExpandedStdPenerimaanSet(new Set());
    setExpandedStdBelanjaSet(new Set());
  };

  const formatRp = (num: number) => {
    return new Intl.NumberFormat('id-ID').format(Math.round(num));
  };

  // Grand Totals
  const grandTotal = useMemo(() => {
    const anggaran = groupedData.reduce((acc, g) => acc + g.totalAnggaran, 0);
    const totalItems = groupedData.reduce((acc, g) => acc + g.rows.length, 0);
    return { anggaran, totalItems };
  }, [groupedData]);

  // =========================================================================
  // HELPER EXCEL BUILDERS (UNTUK KERTAS KERJA LENGKAP & EXPORT EXCEL SATUAN)
  // =========================================================================

  // Helper 1: Build Sheet Rekap Unit Kerja (Fakultas, Alokasi, PUSDI, UPU, KPTU)
  const buildRekapWorksheet = (
    wb: ExcelJS.Workbook,
    sheetName: string,
    format: 'fakultas' | 'fakultas_alokasi' | 'pusdi' | 'upu' | 'kptu',
    targetGroups: typeof groupedByOrg,
    subTitleOverride?: string
  ) => {
    const isPusdi = format === 'pusdi';
    const isUpu = format === 'upu';
    const isKptu = format === 'kptu';
    const isFakultasAlokasi = format === 'fakultas_alokasi';
    const formatTag = isKptu
      ? 'Format KPTU 9 Kolom'
      : isUpu
        ? 'Format UPU 10 Kolom'
        : isPusdi
          ? 'Format PUSDI 9 Kolom'
          : isFakultasAlokasi
            ? 'Format Fakultas (Alokasi) 11 Kolom'
            : 'Format Fakultas 11 Kolom';

    const ws = wb.addWorksheet(sheetName, {
      views: [{ showGridLines: true }]
    });

    // 1. Title Banner
    const titleRow = ws.addRow(['UNIVERSITAS GADJAH MADA']);
    titleRow.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FF0F172A' } };

    const subTitleText = subTitleOverride || (
      isKptu
        ? `REKAPITULASI USULAN PROPOSAL RKAT - FORMAT KANTOR PUSAT / KPTU (9 KOLOM) TA ${tahunFilter}`
        : isUpu
          ? `REKAPITULASI USULAN PROPOSAL RKAT - FORMAT UNIT PENUNJANG UNIVERSITAS (UPU) (10 KOLOM) TA ${tahunFilter}`
          : isPusdi
            ? `REKAPITULASI USULAN PROPOSAL RKAT - FORMAT PUSAT STUDI / PUSDI (9 KOLOM) TA ${tahunFilter}`
            : isFakultasAlokasi
              ? `REKAPITULASI USULAN PROPOSAL RKAT - FORMAT FAKULTAS (ALOKASI) (11 KOLOM) TA ${tahunFilter}`
              : `REKAPITULASI USULAN PROPOSAL RKAT - FORMAT FAKULTAS (11 KOLOM) TA ${tahunFilter}`
    );
    const subTitleRow = ws.addRow([subTitleText]);
    subTitleRow.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF334155' } };

    const filterParts: string[] = [
      `Tanggal Unduh: ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`,
      `Tahun: ${tahunFilter === 'ALL' ? 'Semua Tahun' : `TA ${tahunFilter}`}`,
      `Versi: ${versiFilter.toUpperCase()}`,
      `Format: ${formatTag}`
    ];
    if (unitFilter !== 'ALL') filterParts.push(`Unit: ${unitFilter}`);

    const infoRow = ws.addRow([filterParts.join('  |  ')]);
    infoRow.font = { name: 'Calibri', size: 9, italic: true, color: { argb: 'FF64748B' } };

    ws.addRow([]); // Blank spacer

    // 2. Table Headers
    const headers = isKptu
      ? [
        'NO', 'GROUP', '0. UNIT KERJA', '1. PAGU (RP)', '2. KERJASAMA (RP)', '3. JUMLAH (1+2) (RP)',
        '4. PENGELUARAN OPERASIONAL (RP)', '5. INVESTASI (BELANJA MODAL) (RP)', '6. TOTAL PENGELUARAN (4+5) (RP)',
        '7. SURPLUS / (DEFISIT) OPS (3-4) (RP)', '8. SURPLUS / (DEFISIT) ANGGARAN (3-6) (RP)'
      ]
      : isUpu
        ? [
          'NO', 'GROUP', '0. UNIT KERJA', '1. SUBSIDI (RP)', '2. PENERIMAAN (RP)', '3. LUNCURAN (RP)',
          '4. JML SUMBER PEMBIAYAAN (1+2+3) (RP)', '5. PENGELUARAN OPERASIONAL (RP)', '6. INVESTASI (BELANJA MODAL) (RP)',
          '7. TOTAL PENGELUARAN (5+6) (RP)', '8. SURPLUS / (DEFISIT) OPS (1+2-5) (RP)', '9. SURPLUS / (DEFISIT) ANGGARAN (RP)'
        ]
        : isPusdi
          ? [
            'NO', 'GROUP', '0. UNIT KERJA', '1. PENERIMAAN (RP)', '2. LUNCURAN (RP)', '3. JML SUMBER PEMBIAYAAN (1+2) (RP)',
            '4. PENGELUARAN OPERASIONAL (RP)', '5. INVESTASI (BELANJA MODAL) (RP)', '6. TOTAL PENGELUARAN (4+5) (RP)',
            '7. SURPLUS / (DEFISIT) OPS (1-4) (RP)', '8. SURPLUS / (DEFISIT) ANGGARAN (3-6) (RP)'
          ]
          : isFakultasAlokasi
            ? [
              'NO', 'GROUP', '0. UNIT KERJA', '1. PENERIMAAN PENDIDIKAN (ALOKASI) (RP)', '2. PENERIMAAN NON PENDIDIKAN (ALOKASI) (RP)',
              '3. JUMLAH PENERIMAAN (1+2) (RP)', '4. LUNCURAN / SURPLUS TA LALU (RP)', '5. JML SUMBER PEMBIAYAAN (3+4) (RP)',
              '6. PENGELUARAN OPERASIONAL (RP)', '7. INVESTASI (BELANJA MODAL) (RP)', '8. TOTAL PENGELUARAN (6+7) (RP)',
              '9. SURPLUS / (DEFISIT) OPS (3-6) (RP)', '10. SURPLUS / (DEFISIT) ANGGARAN (3+4-8) (RP)'
            ]
            : [
              'NO', 'GROUP', '0. UNIT KERJA', '1. PENERIMAAN PENDIDIKAN (RP)', '2. PENERIMAAN NON PENDIDIKAN (RP)',
              '3. JUMLAH PENERIMAAN (1+2) (RP)', '4. LUNCURAN / SURPLUS TA LALU (RP)', '5. JML SUMBER PEMBIAYAAN (3+4) (RP)',
              '6. PENGELUARAN OPERASIONAL (RP)', '7. INVESTASI (BELANJA MODAL) (RP)', '8. TOTAL PENGELUARAN (6+7) (RP)',
              '9. SURPLUS / (DEFISIT) OPS (3-6) (RP)', '10. SURPLUS / (DEFISIT) ANGGARAN (3+4-8) (RP)'
            ];

    const headerRow = ws.addRow(headers);
    headerRow.height = 28;
    headerRow.eachCell((cell) => {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF0F172A' } // Dark Slate Navy
      };
      cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FF94A3B8' } },
        left: { style: 'thin', color: { argb: 'FF94A3B8' } },
        bottom: { style: 'thin', color: { argb: 'FF94A3B8' } },
        right: { style: 'thin', color: { argb: 'FF94A3B8' } }
      };
    });

    // Column number indicators row
    const colIndicators = isKptu
      ? ['#', '', '(0)', '(1)', '(2)', '(3)', '(4)', '(5)', '(6)', '(7)', '(8)']
      : isUpu
        ? ['#', '', '(0)', '(1)', '(2)', '(3)', '(4)', '(5)', '(6)', '(7)', '(8)', '(9)']
        : isPusdi
          ? ['#', '', '(0)', '(1)', '(2)', '(3)', '(4)', '(5)', '(6)', '(7)', '(8)']
          : ['#', '', '(0)', '(1)', '(2)', '(3)', '(4)', '(5)', '(6)', '(7)', '(8)', '(9)', '(10)'];

    const indicatorRow = ws.addRow(colIndicators);
    indicatorRow.height = 18;
    indicatorRow.eachCell((cell) => {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF334155' }
      };
      cell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: 'FFE2E8F0' } };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FF94A3B8' } },
        left: { style: 'thin', color: { argb: 'FF94A3B8' } },
        bottom: { style: 'thin', color: { argb: 'FF94A3B8' } },
        right: { style: 'thin', color: { argb: 'FF94A3B8' } }
      };
    });

    const displayGroups = targetGroups.filter(g => g.units && g.units.length > 0);
    const numCols = headers.length;
    let rowNum = 1;

    if (displayGroups.length === 0) {
      const emptyRow = ws.addRow(['-', '-', `Belum ada data unit kerja untuk kelompok ini pada TA ${tahunFilter}`, ...Array(numCols - 3).fill(0)]);
      emptyRow.height = 22;
      emptyRow.eachCell((cell, colIndex) => {
        cell.font = { name: 'Calibri', size: 9.5, italic: true, color: { argb: 'FF64748B' } };
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } }
        };
        if (colIndex > 3) {
          cell.numFmt = '#,##0';
          cell.alignment = { horizontal: 'right', vertical: 'middle' };
        }
      });
    }

    // Grand total accumulator
    const grandTotal = {
      pagu: 0,
      kerjasama: 0,
      jumlahKptu: 0,
      subsidi: 0,
      pendidikan: 0,
      pendidikanAlokasi: 0,
      nonPendidikan: 0,
      nonPendidikanAlokasi: 0,
      jumlahPenerimaan: 0,
      jumlahPenerimaanAlokasi: 0,
      luncuran: 0,
      sumberPembiayaan: 0,
      sumberPembiayaanAlokasi: 0,
      sumberPembiayaanUpu: 0,
      operasional: 0,
      modal: 0,
      totalPengeluaran: 0,
      surplusDefisitOperasional: 0,
      surplusDefisitOperasionalAlokasi: 0,
      surplusDefisitOperasionalUpu: 0,
      surplusDefisitOperasionalKptu: 0,
      surplusDefisitAnggaran: 0,
      surplusDefisitAnggaranAlokasi: 0,
      surplusDefisitAnggaranUpu: 0,
      surplusDefisitAnggaranKptu: 0,
      totalUnits: 0
    };

    displayGroups.forEach(group => {
      grandTotal.totalUnits += group.units.length;

      // Group Header Banner
      const groupTitle = `GROUP ORGANISASI: ${group.groupOrg.toUpperCase()} (${group.units.length} UNIT KERJA)`;
      const grpRow = ws.addRow(['', group.groupOrg.toUpperCase(), groupTitle, ...Array(numCols - 3).fill('')]);
      grpRow.height = 24;
      grpRow.eachCell((cell) => {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFEEF2FF' } // Indigo 50
        };
        cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF312E81' } };
        cell.border = {
          top: { style: 'medium', color: { argb: 'FF818CF8' } },
          bottom: { style: 'thin', color: { argb: 'FFC7D2FE' } }
        };
      });

      // Unit rows
      group.units.forEach(u => {
        grandTotal.pagu += (u.pagu || 0);
        grandTotal.kerjasama += (u.kerjasama || 0);
        grandTotal.jumlahKptu += (u.jumlahKptu || 0);
        grandTotal.subsidi += (u.subsidi ?? u.pagu ?? 0);
        grandTotal.pendidikan += (u.pendidikan || 0);
        grandTotal.pendidikanAlokasi += (u.pendidikanAlokasi || 0);
        grandTotal.nonPendidikan += (u.nonPendidikan || 0);
        grandTotal.nonPendidikanAlokasi += (u.nonPendidikanAlokasi || 0);
        grandTotal.jumlahPenerimaan += (u.jumlahPenerimaan || 0);
        grandTotal.jumlahPenerimaanAlokasi += (u.jumlahPenerimaanAlokasi || 0);
        grandTotal.luncuran += (u.luncuran || 0);
        grandTotal.sumberPembiayaan += (u.sumberPembiayaan || 0);
        grandTotal.sumberPembiayaanAlokasi += (u.sumberPembiayaanAlokasi || 0);
        grandTotal.sumberPembiayaanUpu += (u.sumberPembiayaanUpu || 0);
        grandTotal.operasional += (u.operasional || 0);
        grandTotal.modal += (u.modal || 0);
        grandTotal.totalPengeluaran += (u.totalPengeluaran || 0);
        grandTotal.surplusDefisitOperasional += (u.surplusDefisitOperasional || 0);
        grandTotal.surplusDefisitOperasionalAlokasi += (u.surplusDefisitOperasionalAlokasi || 0);
        grandTotal.surplusDefisitOperasionalUpu += (u.surplusDefisitOperasionalUpu || 0);
        grandTotal.surplusDefisitOperasionalKptu += (u.surplusDefisitOperasionalKptu || 0);
        grandTotal.surplusDefisitAnggaran += (u.surplusDefisitAnggaran || 0);
        grandTotal.surplusDefisitAnggaranAlokasi += (u.surplusDefisitAnggaranAlokasi || 0);
        grandTotal.surplusDefisitAnggaranUpu += (u.surplusDefisitAnggaranUpu || 0);
        grandTotal.surplusDefisitAnggaranKptu += (u.surplusDefisitAnggaranKptu || 0);

        const rowValues = isKptu
          ? [
            rowNum++, group.groupOrg, u.unit, u.pagu || 0, u.kerjasama || 0, u.jumlahKptu || 0,
            u.operasional, u.modal, u.totalPengeluaran, u.surplusDefisitOperasionalKptu || 0, u.surplusDefisitAnggaranKptu || 0
          ]
          : isUpu
            ? [
              rowNum++, group.groupOrg, u.unit, u.subsidi ?? u.pagu ?? 0, u.jumlahPenerimaan, u.luncuran,
              u.sumberPembiayaanUpu, u.operasional, u.modal, u.totalPengeluaran, u.surplusDefisitOperasionalUpu, u.surplusDefisitAnggaranUpu
            ]
            : isPusdi
              ? [
                rowNum++, group.groupOrg, u.unit, u.jumlahPenerimaan, u.luncuran, u.sumberPembiayaan,
                u.operasional, u.modal, u.totalPengeluaran, u.surplusDefisitOperasional, u.surplusDefisitAnggaran
              ]
              : isFakultasAlokasi
                ? [
                  rowNum++, group.groupOrg, u.unit, u.pendidikanAlokasi, u.nonPendidikanAlokasi, u.jumlahPenerimaanAlokasi,
                  u.luncuran, u.sumberPembiayaanAlokasi, u.operasional, u.modal, u.totalPengeluaran,
                  u.surplusDefisitOperasionalAlokasi, u.surplusDefisitAnggaranAlokasi
                ]
                : [
                  rowNum++, group.groupOrg, u.unit, u.pendidikan, u.nonPendidikan, u.jumlahPenerimaan,
                  u.luncuran, u.sumberPembiayaan, u.operasional, u.modal, u.totalPengeluaran,
                  u.surplusDefisitOperasional, u.surplusDefisitAnggaran
                ];

        const dataRow = ws.addRow(rowValues);
        dataRow.height = 20;
        dataRow.eachCell((cell, colIndex) => {
          cell.font = { name: 'Calibri', size: 9.5 };
          cell.border = {
            top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
          };

          if (colIndex === 1) {
            cell.alignment = { horizontal: 'center', vertical: 'middle' };
          } else if (colIndex === 2) {
            cell.alignment = { horizontal: 'left', vertical: 'middle' };
          } else if (colIndex === 3) {
            cell.alignment = { horizontal: 'left', vertical: 'middle' };
            cell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FF0F172A' } };
          } else {
            cell.alignment = { horizontal: 'right', vertical: 'middle' };
            cell.numFmt = '#,##0';
            if (isKptu) {
              if (colIndex === 4 || colIndex === 5 || colIndex === 6) {
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF0FDF4' } };
              } else if (colIndex === 9) {
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFAF5FF' } };
              }
            } else if (isUpu) {
              if (colIndex === 5 || colIndex === 7) {
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF0FDF4' } };
              } else if (colIndex === 10) {
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFAF5FF' } };
              }
            } else if (isPusdi) {
              if (colIndex === 4 || colIndex === 6) {
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF0FDF4' } };
              } else if (colIndex === 9) {
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFAF5FF' } };
              }
            } else {
              if (colIndex === 6 || colIndex === 8) {
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF0FDF4' } };
              } else if (colIndex === 11) {
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFAF5FF' } };
              }
            }
          }
        });
      });

      // Group Subtotal Row
      const subtotalValues = isKptu
        ? [
          '', `SUBTOTAL ${group.groupOrg}`, `TOTAL ${group.groupOrg.toUpperCase()} (${group.units.length} Unit)`,
          group.totalPagu || 0, group.totalKerjasama || 0, group.totalJumlahKptu || 0,
          group.totalOperasional, group.totalModal, group.totalPengeluaran,
          group.totalSurplusDefisitOperasionalKptu || 0, group.totalSurplusDefisitAnggaranKptu || 0
        ]
        : isUpu
          ? [
            '', `SUBTOTAL ${group.groupOrg}`, `TOTAL ${group.groupOrg.toUpperCase()} (${group.units.length} Unit)`,
            group.totalSubsidi || group.totalPagu || 0, group.totalJumlahPenerimaan, group.totalLuncuran,
            group.totalSumberPembiayaanUpu, group.totalOperasional, group.totalModal, group.totalPengeluaran,
            group.totalSurplusDefisitOperasionalUpu, group.totalSurplusDefisitAnggaranUpu
          ]
          : isPusdi
            ? [
              '', `SUBTOTAL ${group.groupOrg}`, `TOTAL ${group.groupOrg.toUpperCase()} (${group.units.length} Unit)`,
              group.totalJumlahPenerimaan, group.totalLuncuran, group.totalSumberPembiayaan,
              group.totalOperasional, group.totalModal, group.totalPengeluaran,
              group.totalSurplusDefisitOperasional, group.totalSurplusDefisitAnggaran
            ]
            : isFakultasAlokasi
              ? [
                '', `SUBTOTAL ${group.groupOrg}`, `TOTAL ${group.groupOrg.toUpperCase()} (${group.units.length} Unit)`,
                group.totalPendidikanAlokasi, group.totalNonPendidikanAlokasi, group.totalJumlahPenerimaanAlokasi,
                group.totalLuncuran, group.totalSumberPembiayaanAlokasi, group.totalOperasional, group.totalModal, group.totalPengeluaran,
                group.totalSurplusDefisitOperasionalAlokasi, group.totalSurplusDefisitAnggaranAlokasi
              ]
              : [
                '', `SUBTOTAL ${group.groupOrg}`, `TOTAL ${group.groupOrg.toUpperCase()} (${group.units.length} Unit)`,
                group.totalPendidikan, group.totalNonPendidikan, group.totalJumlahPenerimaan,
                group.totalLuncuran, group.totalSumberPembiayaan, group.totalOperasional, group.totalModal, group.totalPengeluaran,
                group.totalSurplusDefisitOperasional, group.totalSurplusDefisitAnggaran
              ];

      const subRow = ws.addRow(subtotalValues);
      subRow.height = 22;
      subRow.eachCell((cell, colIndex) => {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFF1F5F9' } // Slate 100
        };
        cell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FF0F172A' } };
        cell.border = {
          top: { style: 'thin', color: { argb: 'FF94A3B8' } },
          bottom: { style: 'thin', color: { argb: 'FF94A3B8' } },
          left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
        };
        if (colIndex <= 3) {
          cell.alignment = { horizontal: colIndex === 3 ? 'right' : 'left', vertical: 'middle' };
        } else {
          cell.alignment = { horizontal: 'right', vertical: 'middle' };
          cell.numFmt = '#,##0';
        }
      });

      ws.addRow([]); // Blank spacer between groups
    });

    // Grand Total Row
    if (displayGroups.length > 0) {
      const grandTotalValues = isKptu
        ? [
          '', 'TOTAL KESELURUHAN', `TOTAL (${grandTotal.totalUnits} UNIT KERJA)`,
          grandTotal.pagu, grandTotal.kerjasama, grandTotal.jumlahKptu,
          grandTotal.operasional, grandTotal.modal, grandTotal.totalPengeluaran,
          grandTotal.surplusDefisitOperasionalKptu, grandTotal.surplusDefisitAnggaranKptu
        ]
        : isUpu
          ? [
            '', 'TOTAL KESELURUHAN', `TOTAL (${grandTotal.totalUnits} UNIT KERJA)`,
            grandTotal.subsidi, grandTotal.jumlahPenerimaan, grandTotal.luncuran,
            grandTotal.sumberPembiayaanUpu, grandTotal.operasional, grandTotal.modal, grandTotal.totalPengeluaran,
            grandTotal.surplusDefisitOperasionalUpu, grandTotal.surplusDefisitAnggaranUpu
          ]
          : isPusdi
            ? [
              '', 'TOTAL KESELURUHAN', `TOTAL (${grandTotal.totalUnits} UNIT KERJA)`,
              grandTotal.jumlahPenerimaan, grandTotal.luncuran, grandTotal.sumberPembiayaan,
              grandTotal.operasional, grandTotal.modal, grandTotal.totalPengeluaran,
              grandTotal.surplusDefisitOperasional, grandTotal.surplusDefisitAnggaran
            ]
            : isFakultasAlokasi
              ? [
                '', 'TOTAL KESELURUHAN', `TOTAL (${grandTotal.totalUnits} UNIT KERJA)`,
                grandTotal.pendidikanAlokasi, grandTotal.nonPendidikanAlokasi, grandTotal.jumlahPenerimaanAlokasi,
                grandTotal.luncuran, grandTotal.sumberPembiayaanAlokasi, grandTotal.operasional, grandTotal.modal, grandTotal.totalPengeluaran,
                grandTotal.surplusDefisitOperasionalAlokasi, grandTotal.surplusDefisitAnggaranAlokasi
              ]
              : [
                '', 'TOTAL KESELURUHAN', `TOTAL (${grandTotal.totalUnits} UNIT KERJA)`,
                grandTotal.pendidikan, grandTotal.nonPendidikan, grandTotal.jumlahPenerimaan,
                grandTotal.luncuran, grandTotal.sumberPembiayaan, grandTotal.operasional, grandTotal.modal, grandTotal.totalPengeluaran,
                grandTotal.surplusDefisitOperasional, grandTotal.surplusDefisitAnggaran
              ];

      const grandRow = ws.addRow(grandTotalValues);
      grandRow.height = 26;
      grandRow.eachCell((cell, colIndex) => {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFE2E8F0' } // Slate 200
        };
        cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FF0F172A' } };
        cell.border = {
          top: { style: 'medium', color: { argb: 'FF64748B' } },
          bottom: { style: 'double', color: { argb: 'FF0F172A' } },
          left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
          right: { style: 'thin', color: { argb: 'FFCBD5E1' } }
        };
        if (colIndex <= 3) {
          cell.alignment = { horizontal: colIndex === 3 ? 'right' : 'left', vertical: 'middle' };
        } else {
          cell.alignment = { horizontal: 'right', vertical: 'middle' };
          cell.numFmt = '#,##0';
        }
      });
    }

    // Column widths
    if (isKptu) {
      ws.columns = [
        { width: 6 }, { width: 18 }, { width: 45 }, { width: 22 }, { width: 22 }, { width: 25 },
        { width: 25 }, { width: 24 }, { width: 27 }, { width: 28 }, { width: 28 }
      ];
    } else if (isUpu) {
      ws.columns = [
        { width: 6 }, { width: 18 }, { width: 45 }, { width: 16 }, { width: 25 }, { width: 23 },
        { width: 27 }, { width: 25 }, { width: 24 }, { width: 27 }, { width: 28 }, { width: 28 }
      ];
    } else if (isPusdi) {
      ws.columns = [
        { width: 6 }, { width: 18 }, { width: 45 }, { width: 25 }, { width: 23 }, { width: 27 },
        { width: 25 }, { width: 24 }, { width: 27 }, { width: 28 }, { width: 28 }
      ];
    } else {
      ws.columns = [
        { width: 6 }, { width: 18 }, { width: 45 }, { width: 25 }, { width: 25 }, { width: 27 },
        { width: 24 }, { width: 27 }, { width: 25 }, { width: 24 }, { width: 27 }, { width: 28 }, { width: 28 }
      ];
    }
  };

  // Helper 2: Build Sheet Ringkasan Usulan (Format PPT Proposal RKAT)
  const buildRingkasanUsulanWorksheet = (wb: ExcelJS.Workbook) => {
    const ws = wb.addWorksheet('Ringkasan Usulan', {
      views: [{ showGridLines: true }]
    });

    const titleRow = ws.addRow(['UNIVERSITAS GADJAH MADA']);
    titleRow.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FF0F172A' } };

    const subTitleRow = ws.addRow([`RINGKASAN USULAN PROPOSAL RKAT TAHUN ANGGARAN ${tahunFilter}`]);
    subTitleRow.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF334155' } };

    const infoRow = ws.addRow([
      `Standar Presentasi Eksekutif / Slide PPT  |  Tahun: TA ${tahunFilter}  |  Versi: ${versiFilter.toUpperCase()}  |  Tanggal Unduh: ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`
    ]);
    infoRow.font = { name: 'Calibri', size: 9, italic: true, color: { argb: 'FF64748B' } };

    ws.addRow([]); // Blank spacer

    const headers = ['URAIAN PROPOSAL RKAT', 'JUMLAH DATA', 'PAGU USULAN (RP)', '% PROPORSI'];
    const headerRow = ws.addRow(headers);
    headerRow.height = 28;
    headerRow.eachCell((cell) => {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF0F172A' }
      };
      cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FF94A3B8' } },
        left: { style: 'thin', color: { argb: 'FF94A3B8' } },
        bottom: { style: 'thin', color: { argb: 'FF94A3B8' } },
        right: { style: 'thin', color: { argb: 'FF94A3B8' } }
      };
    });

    const styleRow = (row: ExcelJS.Row, isBold = false, isZebra = false, isRightNumber = true) => {
      row.height = 20;
      row.eachCell((cell, colIndex) => {
        cell.font = { name: 'Calibri', size: 9.5, bold: isBold };
        if (isZebra) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
        }
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
        };
        if (colIndex === 1) {
          cell.alignment = { horizontal: 'left', vertical: 'middle' };
        } else if (colIndex === 2 || colIndex === 4) {
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
        } else if (colIndex === 3) {
          cell.alignment = { horizontal: 'right', vertical: 'middle' };
          if (isRightNumber && typeof cell.value === 'number') {
            cell.numFmt = '#,##0';
          }
        }
      });
    };

    // 1. BAGIAN PENERIMAAN
    const penHeaderRow = ws.addRow([pptProposalData.penerimaan.title || 'PENERIMAAN', '', '', '']);
    penHeaderRow.height = 24;
    penHeaderRow.eachCell((cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEEF2FF' } };
      cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FF1E3A8A' } };
      cell.border = { top: { style: 'medium', color: { argb: 'FF818CF8' } }, bottom: { style: 'thin', color: { argb: 'FFC7D2FE' } } };
    });

    (pptProposalData.penerimaan.sections || []).forEach(sec => {
      const secPct = pptProposalData.penerimaan.totalPenerimaan > 0
        ? ((sec.subtotal / pptProposalData.penerimaan.totalPenerimaan) * 100).toFixed(1) + '%'
        : '0%';
      const secRow = ws.addRow([sec.title + ' (Sub Total)', sec.count > 0 ? `${sec.count} Akun` : '', sec.subtotal, secPct]);
      styleRow(secRow, true, true);
      secRow.getCell(1).font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FF0F172A' } };

      sec.items.forEach(item => {
        const itemPct = pptProposalData.penerimaan.totalPenerimaan > 0
          ? ((item.totalPagu / pptProposalData.penerimaan.totalPenerimaan) * 100).toFixed(1) + '%'
          : '0%';
        if (item.is_sum && item.subItems && item.subItems.length > 0) {
          const itemRow = ws.addRow(['   ' + item.label + ' (Sub Total Pos)', item.count > 0 ? `${item.count} Akun` : '', item.totalPagu, itemPct]);
          styleRow(itemRow, true, false);
          item.subItems.forEach((sub: any) => {
            const subPct = pptProposalData.penerimaan.totalPenerimaan > 0
              ? ((sub.totalPagu / pptProposalData.penerimaan.totalPenerimaan) * 100).toFixed(1) + '%'
              : '0%';
            const subRow = ws.addRow(['      ↳ ' + sub.label, sub.count > 0 ? `${sub.count} Akun` : '', sub.totalPagu, subPct]);
            styleRow(subRow, false, false);
          });
        } else {
          const itemRow = ws.addRow(['   ' + item.label, item.count > 0 ? `${item.count} Akun` : '', item.totalPagu, itemPct]);
          styleRow(itemRow, false, false);
        }
      });
    });

    if (pptProposalData.penerimaan.lainnya.totalPagu > 0) {
      const lPct = pptProposalData.penerimaan.totalPenerimaan > 0
        ? ((pptProposalData.penerimaan.lainnya.totalPagu / pptProposalData.penerimaan.totalPenerimaan) * 100).toFixed(1) + '%'
        : '0%';
      const lRow = ws.addRow(['   ' + pptProposalData.penerimaan.lainnya.label, `${pptProposalData.penerimaan.lainnya.count} Akun`, pptProposalData.penerimaan.lainnya.totalPagu, lPct]);
      styleRow(lRow, false, false);
    }

    // JUMLAH PENERIMAAN
    const totPenRow = ws.addRow(['JUMLAH PENERIMAAN', '', pptProposalData.penerimaan.totalPenerimaan, '100%']);
    totPenRow.height = 26;
    totPenRow.eachCell((cell, colIndex) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } };
      cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FF065F46' } };
      cell.border = {
        top: { style: 'medium', color: { argb: 'FF059669' } },
        bottom: { style: 'double', color: { argb: 'FF065F46' } },
        left: { style: 'thin', color: { argb: 'FFA7F3D0' } },
        right: { style: 'thin', color: { argb: 'FFA7F3D0' } }
      };
      if (colIndex === 1) cell.alignment = { horizontal: 'left', vertical: 'middle' };
      else if (colIndex === 3) {
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
        cell.numFmt = '#,##0';
      } else {
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
      }
    });

    ws.addRow([]); // Blank spacer

    // 2. BAGIAN PENGELUARAN
    const pengHeaderRow = ws.addRow([pptProposalData.pengeluaran.title || 'PENGELUARAN', '', '', '']);
    pengHeaderRow.height = 24;
    pengHeaderRow.eachCell((cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEEF2FF' } };
      cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FF1E3A8A' } };
      cell.border = { top: { style: 'medium', color: { argb: 'FF818CF8' } }, bottom: { style: 'thin', color: { argb: 'FFC7D2FE' } } };
    });

    (pptProposalData.pengeluaran.sections || []).forEach(sec => {
      const secPct = pptProposalData.pengeluaran.totalPengeluaran > 0
        ? ((sec.subtotal / pptProposalData.pengeluaran.totalPengeluaran) * 100).toFixed(1) + '%'
        : '0%';
      const secRow = ws.addRow([sec.title + ' (Sub Total)', sec.count > 0 ? `${sec.count} Baris` : '', sec.subtotal, secPct]);
      styleRow(secRow, true, true);
      secRow.getCell(1).font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FF0F172A' } };

      sec.items.forEach(item => {
        const itemPct = pptProposalData.pengeluaran.totalPengeluaran > 0
          ? ((item.totalAnggaran / pptProposalData.pengeluaran.totalPengeluaran) * 100).toFixed(1) + '%'
          : '0%';
        if (item.is_sum && item.subItems && item.subItems.length > 0) {
          const itemRow = ws.addRow(['   ' + item.label + ' (Sub Total Pos)', item.count > 0 ? `${item.count} Baris` : '', item.totalAnggaran, itemPct]);
          styleRow(itemRow, true, false);
          item.subItems.forEach((sub: any) => {
            const subPct = pptProposalData.pengeluaran.totalPengeluaran > 0
              ? ((sub.totalAnggaran / pptProposalData.pengeluaran.totalPengeluaran) * 100).toFixed(1) + '%'
              : '0%';
            const subRow = ws.addRow(['      ↳ ' + sub.label, sub.count > 0 ? `${sub.count} Baris` : '', sub.totalAnggaran, subPct]);
            styleRow(subRow, false, false);
          });
        } else {
          const itemRow = ws.addRow(['   ' + item.label, item.count > 0 ? `${item.count} Baris` : '', item.totalAnggaran, itemPct]);
          styleRow(itemRow, false, false);
        }
      });
    });

    if (pptProposalData.pengeluaran.lainnya.totalAnggaran > 0) {
      const lPct = pptProposalData.pengeluaran.totalPengeluaran > 0
        ? ((pptProposalData.pengeluaran.lainnya.totalAnggaran / pptProposalData.pengeluaran.totalPengeluaran) * 100).toFixed(1) + '%'
        : '0%';
      const lRow = ws.addRow(['   ' + pptProposalData.pengeluaran.lainnya.label, `${pptProposalData.pengeluaran.lainnya.count} Baris`, pptProposalData.pengeluaran.lainnya.totalAnggaran, lPct]);
      styleRow(lRow, false, false);
    }

    // JUMLAH PENGELUARAN
    const totPengRow = ws.addRow(['JUMLAH PENGELUARAN', '', pptProposalData.pengeluaran.totalPengeluaran, '100%']);
    totPengRow.height = 26;
    totPengRow.eachCell((cell, colIndex) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0E7FF' } };
      cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FF3730A3' } };
      cell.border = {
        top: { style: 'medium', color: { argb: 'FF6366F1' } },
        bottom: { style: 'double', color: { argb: 'FF3730A3' } },
        left: { style: 'thin', color: { argb: 'FFC7D2FE' } },
        right: { style: 'thin', color: { argb: 'FFC7D2FE' } }
      };
      if (colIndex === 1) cell.alignment = { horizontal: 'left', vertical: 'middle' };
      else if (colIndex === 3) {
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
        cell.numFmt = '#,##0';
      } else {
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
      }
    });

    ws.addRow([]); // Blank spacer

    // 3. SURPLUS / DEFISIT ANGGARAN
    const isSurplus = pptProposalData.surplusDefisit >= 0;
    const surplusRow = ws.addRow([
      isSurplus ? 'SURPLUS ANGGARAN' : 'DEFISIT ANGGARAN',
      isSurplus ? 'SURPLUS' : 'DEFISIT',
      pptProposalData.surplusDefisit,
      ''
    ]);
    surplusRow.height = 26;
    surplusRow.eachCell((cell, colIndex) => {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: isSurplus ? 'FFCCFBF1' : 'FFFFE4E6' }
      };
      cell.font = {
        name: 'Calibri',
        size: 11,
        bold: true,
        color: { argb: isSurplus ? 'FF115E59' : 'FF9F1239' }
      };
      cell.border = {
        top: { style: 'medium', color: { argb: isSurplus ? 'FF14B8A6' : 'FFF43F5E' } },
        bottom: { style: 'double', color: { argb: isSurplus ? 'FF115E59' : 'FF9F1239' } },
        left: { style: 'thin', color: { argb: isSurplus ? 'FF99F6E4' : 'FFFECDD3' } },
        right: { style: 'thin', color: { argb: isSurplus ? 'FF99F6E4' : 'FFFECDD3' } }
      };
      if (colIndex === 1) cell.alignment = { horizontal: 'left', vertical: 'middle' };
      else if (colIndex === 3) {
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
        cell.numFmt = '#,##0';
      } else {
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
      }
    });

    ws.columns = [
      { width: 56 }, // URAIAN
      { width: 18 }, // JUMLAH DATA
      { width: 28 }, // PAGU USULAN
      { width: 16 }  // % PROPORSI
    ];
  };

  // Helper 3: Build Sheet RKAT Penerimaan (Raw DB Source + Sandingan Multi-Versi untuk RKA Kemen)
  const buildPenerimaanRawWorksheet = (
    wb: ExcelJS.Workbook,
    t2Data?: any,
    versionComparison?: {
      versions: { kode: string; nama: string; keterangan?: string }[];
      paguMaps: Record<string, Map<string, number>>;
      baseVersiKode?: string;
    }
  ) => {
    const ws = wb.addWorksheet('RKAT Penerimaan', {
      views: [{ showGridLines: true }]
    });

    const titleRow = ws.addRow(['UNIVERSITAS GADJAH MADA']);
    titleRow.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FF0F172A' } };

    const subTitleRow = ws.addRow([`DATABASE SUMBER RKAT PENERIMAAN TA ${tahunFilter}`]);
    subTitleRow.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF065F46' } };

    const compVersions = isKemen ? (versionComparison?.versions || []) : [];
    const showComparison = isKemen && compVersions.length > 1;
    const requestedBase = (versionComparison?.baseVersiKode || '').toLowerCase();
    const baseVersiObj =
      compVersions.find(v => v.kode.toLowerCase() === requestedBase) ||
      compVersions[0];
    const baseVersiKode = baseVersiObj?.kode || 'v1';
    const baseVersiIdx = Math.max(0, compVersions.findIndex(v => v.kode.toLowerCase() === baseVersiKode.toLowerCase()));

    const isExcludedKemenPenerimaanAkun = (row: any): boolean => {
      const akunRaw = String(row?.nama_akun_penerimaan || row?.akun || '').trim();
      const akunLower = akunRaw.toLowerCase();
      const m = akunRaw.match(/^([0-9]+(?:\.[0-9]+)*)/);
      const code = m ? m[1] : '';
      return (
        code === '40101' ||
        code.startsWith('40101.') ||
        akunLower.includes('surplus anggaran tahun sebelumnya') ||
        code === '42701' ||
        code.startsWith('42701.') ||
        akunLower.includes('penerimaan transfer rekening antar unit') ||
        akunLower.includes('subsidi universitas')
      );
    };

    const hasSpecificEquityInAll =
      isKemen &&
      (allDetailPenerimaanRows.some((r: any) => {
        const t = `${r?.nama_akun_penerimaan || ''} ${r?.keterangan || ''} ${r?.kelompok_penerimaan || ''}`.toLowerCase();
        const u = String(r?.unit_kerja || '').trim().toLowerCase();
        return t.includes('equity') && u !== '' && u !== 'universitas gadjah mada';
      }) ||
        (penyesuaianData.list || []).some((a: any) => {
          if (a.modul !== 'penerimaan') return false;
          const t = `${a?.nama_akun || ''} ${a?.keterangan || ''} ${a?.uraian || ''}`.toLowerCase();
          const u = String(a?.unit_kerja || '').trim().toLowerCase();
          return t.includes('equity') && u !== '' && u !== 'universitas gadjah mada';
        }));
    const penerimaanRowsToExport: any[] = hasSpecificEquityInAll
      ? allDetailPenerimaanRows.filter((r: any) => {
          const t = `${r?.nama_akun_penerimaan || ''} ${r?.keterangan || ''} ${r?.kelompok_penerimaan || ''}`.toLowerCase();
          const u = String(r?.unit_kerja || '').trim().toLowerCase();
          return !(t.includes('equity') && u === 'universitas gadjah mada');
        })
      : [...allDetailPenerimaanRows];
    if (isKemen && sertakanPenyesuaian && penyesuaianData.list && penyesuaianData.list.length > 0) {
      const existingAdjIds = new Set(penerimaanRowsToExport.map(r => String(r?.id || '')));
      const hasSpecificEquity =
        penerimaanRowsToExport.some((r: any) => {
          const t = `${r?.nama_akun_penerimaan || ''} ${r?.keterangan || ''} ${r?.kelompok_penerimaan || ''}`.toLowerCase();
          const u = String(r?.unit_kerja || '').trim().toLowerCase();
          return t.includes('equity') && u !== '' && u !== 'universitas gadjah mada';
        }) ||
        penyesuaianData.list.some((a: any) => {
          if (a.modul !== 'penerimaan') return false;
          const t = `${a?.nama_akun || ''} ${a?.keterangan || ''} ${a?.uraian || ''}`.toLowerCase();
          const u = String(a?.unit_kerja || '').trim().toLowerCase();
          return t.includes('equity') && u !== '' && u !== 'universitas gadjah mada';
        });

      penyesuaianData.list.forEach((adj: any) => {
        if (adj.modul !== 'penerimaan') return;
        const adjRowId = `adj-pen-${adj.id}`;
        if (existingAdjIds.has(adjRowId)) return;
        // Hindari duplikasi EQUITY di RKA Kementerian: jika sudah ada baris EQUITY unit spesifik (mis. 010602), skip baris unit "Universitas Gadjah Mada"
        const adjTxtCheck = `${adj?.nama_akun || ''} ${adj?.keterangan || ''} ${adj?.uraian || ''}`.toLowerCase();
        const adjUnitCheck = String(adj?.unit_kerja || '').trim().toLowerCase();
        if (hasSpecificEquity && adjTxtCheck.includes('equity') && adjUnitCheck === 'universitas gadjah mada') {
          return;
        }
        const isUnitMatch =
          unitFilter === 'ALL' ||
          unitFilter === '*' ||
          !adj.unit_kerja ||
          adj.unit_kerja === 'ALL' ||
          adj.unit_kerja === unitFilter ||
          String(adj.unit_kerja).includes(unitFilter) ||
          unitFilter.includes(String(adj.unit_kerja));
        if (!isUnitMatch) return;

        const val = (adj.jenis_penyesuaian === 'kurang' ? -1 : 1) * Math.abs(Number(adj.nilai_penyesuaian) || 0);
        penerimaanRowsToExport.push({
          id: adjRowId,
          keterangan: `[PENYESUAIAN ${adj.jenis_penyesuaian === 'kurang' ? '(-) KURANG' : '(+) TAMBAH'}] ${adj.keterangan || adj.uraian || adj.nama_akun}`,
          nama_akun_penerimaan: adj.nama_akun || 'Penyesuaian Penerimaan',
          kelompok_penerimaan: adj.kelompok_penerimaan || adj.kategori || adj.nama_akun || 'Penyesuaian Penerimaan',
          format_proposal: adj.kategori || adj.nama_akun || '',
          unit_kerja: adj.unit_kerja || 'Direktorat Keuangan',
          renterima_pagu: val,
          renterima_volume: 1,
          renterima_tarif: Math.abs(val),
          sumber_dana: adj.sumber_dana || 'Penyesuaian SK',
          status: adj.jenis_penyesuaian === 'kurang' ? 'Kurang' : 'Tambah',
          tahun: adj.tahun_anggaran || tahunFilter,
          is_penyesuaian: true,
        });
        existingAdjIds.add(adjRowId);
      });
    }
    const countRows = penerimaanRowsToExport.length;
    const infoRow = ws.addRow([
      `Sumber Data: Database rkat_penerimaan  |  Tahun: TA ${tahunFilter}  |  Versi Aktif: ${versiFilter.toUpperCase()}  |  Total: ${countRows.toLocaleString('id-ID')} Baris Data  |  Tanggal Unduh: ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`
    ]);
    infoRow.font = { name: 'Calibri', size: 9, italic: true, color: { argb: 'FF64748B' } };

    if (compVersions.length > 0) {
      const notesSummary = compVersions
        .map(v => `${v.kode.toUpperCase()}: ${v.keterangan?.trim() || v.nama}`)
        .join('  ||  ');
      const noteRow = ws.addRow([`Catatan Versi: ${notesSummary}`]);
      noteRow.font = { name: 'Calibri', size: 8.5, italic: true, color: { argb: 'FF334155' } };
    }

    ws.addRow([]); // Blank spacer

    const baseHeadersPen = [
      'NO',
      'UNIT KERJA',
      'KODE / NAMA AKUN',
      'KELOMPOK PENERIMAAN',
      'JENIS PENERIMAAN (DISTRIBUSI LAPORAN)',
      'KETERANGAN / RINCIAN',
      'VOLUME',
      'TARIF (RP)',
      'SUMBER DANA',
      '% ALOKASI UNIT',
      'STATUS',
      'TAHUN',
    ];
    const versionHeadersPen = showComparison
      ? [
        ...compVersions.map(v => `PAGU ${v.kode.toUpperCase()} (RP)`),
        `SELISIH (${versiFilter.toUpperCase()} vs ${baseVersiKode.toUpperCase()})`
      ]
      : ['PAGU PENERIMAAN (RP)'];
    const headers = [...baseHeadersPen, ...versionHeadersPen];
    const firstMoneyColIdxPen = baseHeadersPen.length + 1; // 13

    const headerRow = ws.addRow(headers);
    headerRow.height = 28;
    headerRow.eachCell((cell) => {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF065F46' }
      };
      cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FF94A3B8' } },
        left: { style: 'thin', color: { argb: 'FF94A3B8' } },
        bottom: { style: 'thin', color: { argb: 'FF94A3B8' } },
        right: { style: 'thin', color: { argb: 'FF94A3B8' } }
      };
    });

    // Peta distribusi setiap baris penerimaan ke pos/jenis penerimaan di laporan aktif
    const makePenMatchKey = (r: any) =>
      `${String(r?.unit_kerja || '').trim()}|${String(r?.nama_akun_penerimaan || r?.akun || '').trim()}|${String(r?.keterangan || '').trim()}|${Number(r?.renterima_pagu ?? r?.renterima_jumlah ?? 0)}`;

    const penDistById = new Map<string, string>();
    const penDistByKey = new Map<string, string>();

    if (isKemen && t2Data?.sheet7) {
      const s7Rows = Array.isArray(t2Data.sheet7) ? t2Data.sheet7 : (t2Data.sheet7.items || []);
      let curParent = '';
      s7Rows.forEach((it: any, sIdx: number) => {
        if (it.isHeader) return; // Skip header APBN / SELAIN APBN / TOTAL agar tidak menimpa distribusi anak!
        const noStr = String(it.no || '').trim();
        const ur = String(it.sumber || it.uraian || '').trim();
        const kat = String(it.kategori || '').trim();
        if (noStr && /^\d+$/.test(noStr)) {
          curParent = ur;
          const nextRow = s7Rows[sIdx + 1];
          if (nextRow && nextRow.isSubItem) {
            return; // Skip baris induk yang punya sub-item agar anak (leaf) yang memetakan detailRows
          }
        }
        if (Array.isArray(it.detailRows) && it.detailRows.length > 0) {
          const parts = [kat];
          if (curParent && curParent.toLowerCase() !== ur.toLowerCase() && curParent.toLowerCase() !== kat.toLowerCase()) {
            parts.push(curParent);
          }
          if (ur && ur.toLowerCase() !== kat.toLowerCase()) {
            parts.push(ur);
          }
          const distLabel = parts.filter(Boolean).join(' >> ');
          it.detailRows.forEach((dr: any) => {
            if (dr?.id !== undefined && dr?.id !== null) penDistById.set(String(dr.id), distLabel);
            penDistByKey.set(makePenMatchKey(dr), distLabel);
          });
        }
      });
    } else if (pptProposalData?.penerimaan) {
      (pptProposalData.penerimaan.sections || []).forEach((sec: any) => {
        const secTitle = String(sec.title || '').trim();
        (sec.items || []).forEach((item: any) => {
          const itemLabel = String(item.label || '').trim();
          if (Array.isArray(item.subItems) && item.subItems.length > 0) {
            item.subItems.forEach((sub: any) => {
              const distLabel = `${secTitle} >> ${itemLabel} >> ${String(sub.label || '').trim()}`;
              (sub.rows || []).forEach((dr: any) => {
                if (dr?.id !== undefined && dr?.id !== null) penDistById.set(String(dr.id), distLabel);
                penDistByKey.set(makePenMatchKey(dr), distLabel);
              });
            });
          } else {
            const distLabel = `${secTitle} >> ${itemLabel}`;
            (item.rows || []).forEach((dr: any) => {
              if (dr?.id !== undefined && dr?.id !== null) penDistById.set(String(dr.id), distLabel);
              penDistByKey.set(makePenMatchKey(dr), distLabel);
            });
          }
        });
      });
      (pptProposalData.penerimaan.lainnya?.rows || []).forEach((dr: any) => {
        const distLabel = pptProposalData.penerimaan.lainnya?.label || 'Penerimaan Lainnya / Surplus TA Lalu';
        if (dr?.id !== undefined && dr?.id !== null) penDistById.set(String(dr.id), distLabel);
        penDistByKey.set(makePenMatchKey(dr), distLabel);
      });
    }

    const makePenVersionKey = (r: any) => {
      if (r?.renterima_id && String(r.renterima_id).trim() !== '' && String(r.renterima_id).trim() !== '0') {
        return `rid:${String(r.renterima_id).trim()}`;
      }
      return `txt:${String(r?.unit_kerja || '').trim()}|${String(r?.nama_akun_penerimaan || r?.akun || '').trim()}|${String(r?.keterangan || '').trim()}`;
    };

    const versionTotalsPen: number[] = versionHeadersPen.map(() => 0);

    penerimaanRowsToExport.forEach((r, idx) => {
      const pagu = Number(r.renterima_pagu) || 0;
      const tarif = Number(r.renterima_tarif) || 0;
      const vol = Number(r.renterima_volume) || 0;

      const rowProp = r.prop_alokasi_prosentase_unit ?? r.propAlokasiProsentaseUnit;
      let propStr = '-';
      if (rowProp !== undefined && rowProp !== null && rowProp !== '') {
        propStr = String(rowProp).includes('%') ? String(rowProp) : `${rowProp}%`;
      }

      const isExcludedKemen = isKemen && isExcludedKemenPenerimaanAkun(r);

      const adjTextLower = r.is_penyesuaian
        ? `${r.nama_akun_penerimaan || ''} ${r.keterangan || ''} ${r.kelompok_penerimaan || ''} ${r.format_proposal || ''}`.toLowerCase()
        : '';
      let adjKemenDist = '';
      if (isKemen && r.is_penyesuaian) {
        if (adjTextLower.includes('equity')) {
          adjKemenDist = 'APBN >> Pendanaan dari K/L lain (termasuk Dana Abadi LPDP) >> a. Penelitian / EQUITY';
        } else if (adjTextLower.includes('gaji') || adjTextLower.includes('dukman') || adjTextLower.includes('7734')) {
          adjKemenDist = 'APBN >> (7734) Dukungan Manajemen dan Pelaksanaan tugas Teknis Lainnya Ditjen Pendidikan Tinggi';
        } else if (adjTextLower.includes('bpptnbh')) {
          adjKemenDist = 'APBN >> Alokasi BPPTNBH';
        } else if (
          adjTextLower.includes('42503') ||
          adjTextLower.includes('beasiswa') ||
          adjTextLower.includes('kontrak dan kerjasama') ||
          adjTextLower.includes('hilirisasi')
        ) {
          adjKemenDist = 'APBN >> Pendanaan dari K/L lain (termasuk Dana Abadi LPDP) >> b. Beasiswa dan Kontrak Kerjasama Pemerintah';
        } else if (adjTextLower.includes('science techno park') || adjTextLower.includes('adb')) {
          adjKemenDist = 'APBN >> Pendanaan dari K/L lain (termasuk Dana Abadi LPDP) >> b. Beasiswa dan Kontrak Kerjasama Pemerintah';
        }
      }

      const jenisDistribusi = isExcludedKemen
        ? ''
        : (
          adjKemenDist ||
          (r?.id !== undefined && r?.id !== null ? penDistById.get(String(r.id)) : undefined) ||
          penDistByKey.get(makePenMatchKey(r)) ||
          (r.tags && (r.tags['RKA Kementrian'] || r.tags['rka kementrian'])) ||
          r.format_proposal ||
          r.kelompok_penerimaan ||
          'Belum Terpetakan'
        );

      const kelompokBase = String(r.kelompok_penerimaan || r.format_proposal || '').trim();
      let kelompokPenerimaanDisplay = isExcludedKemen ? '' : (kelompokBase || '-');
      if (isKemen && !isExcludedKemen) {
        const distParts = String(jenisDistribusi || '').split('>>').map(s => s.trim()).filter(Boolean);
        const subDetail = distParts.length > 0 ? distParts[distParts.length - 1] : '';
        if (subDetail.toLowerCase() === 'b. beasiswa dan kontrak kerjasama pemerintah') {
          kelompokPenerimaanDisplay = 'Beasiswa dan Kontrak Kerjasama Pemerintah >> b. Beasiswa dan Kontrak Kerjasama Pemerintah';
        } else if (
          subDetail &&
          subDetail !== 'Belum Terpetakan' &&
          subDetail.toLowerCase() !== kelompokBase.toLowerCase()
        ) {
          kelompokPenerimaanDisplay = kelompokBase ? `${kelompokBase} >> ${subDetail}` : subDetail;
        }
      }

      let moneyValuesPen: number[] = [];
      if (showComparison) {
        const activeKodeLower = versiFilter.toLowerCase();
        const rowVerKey = makePenVersionKey(r);
        const perVersiVals = compVersions.map(v => {
          if (v.kode.toLowerCase() === activeKodeLower) return pagu;
          const m = versionComparison?.paguMaps?.[v.kode];
          return m ? (m.get(rowVerKey) ?? 0) : 0;
        });
        const baseVal = perVersiVals[baseVersiIdx] ?? perVersiVals[0] ?? 0;
        const diffVal = pagu - baseVal;
        moneyValuesPen = [...perVersiVals, diffVal];
      } else {
        moneyValuesPen = [pagu];
      }

      moneyValuesPen.forEach((mv, mi) => {
        versionTotalsPen[mi] += mv;
      });

      const dataRow = ws.addRow([
        idx + 1,
        r.unit_kerja || '-',
        r.nama_akun_penerimaan || r.akun || '-',
        kelompokPenerimaanDisplay,
        jenisDistribusi,
        r.keterangan || '-',
        vol,
        tarif,
        r.sumber_dana || 'Dana Masyarakat',
        propStr,
        r.status || 'Aktif',
        r.tahun || tahunFilter || '-',
        ...moneyValuesPen
      ]);

      dataRow.height = 20;
      const isZebra = idx % 2 === 1;
      dataRow.eachCell((cell, colIndex) => {
        cell.font = { name: 'Calibri', size: 9.5 };
        if (isZebra) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF0FDF4' } };
        }
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
        };

        if (colIndex === 1) {
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
        } else if (colIndex === 2) {
          cell.alignment = { horizontal: 'left', vertical: 'middle' };
          cell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FF065F46' } };
        } else if (colIndex === 7 || colIndex === 8) {
          cell.alignment = { horizontal: 'right', vertical: 'middle' };
          cell.numFmt = '#,##0';
        } else if (colIndex === 10 || colIndex === 11 || colIndex === 12) {
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
        } else if (colIndex >= firstMoneyColIdxPen) {
          cell.alignment = { horizontal: 'right', vertical: 'middle' };
          cell.numFmt = '#,##0';
          const isDiffCol = showComparison && colIndex === headers.length;
          const numVal = Number(cell.value) || 0;
          cell.font = {
            name: 'Calibri',
            size: 9.5,
            bold: true,
            color: {
              argb: isDiffCol
                ? (numVal < 0 ? 'FFBE123C' : numVal > 0 ? 'FF047857' : 'FF64748B')
                : 'FF065F46'
            }
          };
        } else {
          cell.alignment = { horizontal: 'left', vertical: 'middle' };
        }
      });
    });

    // Total Row Penerimaan
    const totalRow = ws.addRow([
      '', 'TOTAL KESELURUHAN PENERIMAAN', '', '', '', '', '', '', '',
      `TOTAL (${penerimaanRowsToExport.length.toLocaleString('id-ID')} BARIS DATA)`,
      '', '', ...versionTotalsPen
    ]);
    totalRow.height = 26;
    totalRow.eachCell((cell, colIndex) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } };
      cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FF065F46' } };
      cell.border = {
        top: { style: 'medium', color: { argb: 'FF059669' } },
        bottom: { style: 'double', color: { argb: 'FF065F46' } },
        left: { style: 'thin', color: { argb: 'FFA7F3D0' } },
        right: { style: 'thin', color: { argb: 'FFA7F3D0' } }
      };
      if (colIndex >= firstMoneyColIdxPen) {
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
        cell.numFmt = '#,##0';
      } else {
        cell.alignment = { horizontal: colIndex === 10 ? 'right' : 'left', vertical: 'middle' };
      }
    });

    ws.autoFilter = {
      from: { row: headerRow.number, column: 1 },
      to: { row: headerRow.number, column: headers.length }
    };
    ws.views = [{ showGridLines: true, state: 'frozen', ySplit: headerRow.number }];

    ws.columns = [
      { width: 6 }, { width: 35 }, { width: 30 }, { width: isKemen ? 46 : 28 }, { width: 42 }, { width: 40 },
      { width: 14 }, { width: 18 }, { width: 22 }, { width: 16 }, { width: 12 }, { width: 10 },
      ...versionHeadersPen.map(() => ({ width: 22 }))
    ];
  };

  // Helper 4: Build Sheet RKAT Pengeluaran (Raw DB Source + Sumber Dana + Sandingan Multi-Versi)
  const buildPengeluaranRawWorksheet = (
    wb: ExcelJS.Workbook,
    versionComparison?: {
      versions: { kode: string; nama: string; keterangan?: string }[];
      paguMaps: Record<string, Map<string, number>>;
      baseVersiKode?: string;
    }
  ) => {
    const ws = wb.addWorksheet('RKAT Pengeluaran', {
      views: [{ showGridLines: true }]
    });

    const titleRow = ws.addRow(['UNIVERSITAS GADJAH MADA']);
    titleRow.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FF0F172A' } };

    const subTitleRow = ws.addRow([`DATABASE SUMBER RKAT PENGELUARAN TA ${tahunFilter}`]);
    subTitleRow.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF1E293B' } };

    const rowsToExport = (() => {
      const list = [...dataList];
      if (sertakanPenyesuaian && penyesuaianData.list && penyesuaianData.list.length > 0) {
        penyesuaianData.list.forEach(adj => {
          if (adj.modul !== 'pengeluaran') return;
          const val = (adj.jenis_penyesuaian === 'kurang' ? -1 : 1) * Math.abs(Number(adj.nilai_penyesuaian) || 0);
          list.push({
            id: `adj-peng-${adj.id}`,
            kegiatan: `[PENYESUAIAN ${adj.jenis_penyesuaian === 'kurang' ? '(-) KURANG' : '(+) TAMBAH'}]`,
            lingkup_kegiatan: adj.no_sk || 'SK Pimpinan',
            uraian_belanja: adj.keterangan || adj.uraian || adj.nama_akun,
            akun_detail: adj.nama_akun || 'Penyesuaian Belanja',
            sumber_dana_nama: 'Penyesuaian',
            unit: adj.unit_kerja || 'Direktorat Keuangan',
            anggaran: val,
            tahun_anggaran: adj.tahun_anggaran,
            is_penyesuaian: true
          });
        });
      }
      return list;
    })();

    const compVersions = versionComparison?.versions || [];
    const showComparison = compVersions.length > 1;
    const requestedBase = (versionComparison?.baseVersiKode || '').toLowerCase();
    const baseVersiObj =
      compVersions.find(v => v.kode.toLowerCase() === requestedBase) ||
      compVersions[0];
    const baseVersiKode = baseVersiObj?.kode || 'v1';
    const baseVersiIdx = Math.max(0, compVersions.findIndex(v => v.kode.toLowerCase() === baseVersiKode.toLowerCase()));

    const infoRow = ws.addRow([
      `Sumber Data: Database rkat_pengeluaran  |  Tahun: TA ${tahunFilter}  |  Versi Aktif: ${versiFilter.toUpperCase()}  |  Total: ${rowsToExport.length.toLocaleString('id-ID')} Baris Data  |  Tanggal Unduh: ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`
    ]);
    infoRow.font = { name: 'Calibri', size: 9, italic: true, color: { argb: 'FF64748B' } };

    // Tampilkan catatan setiap versi jika tersedia
    if (compVersions.length > 0) {
      const notesSummary = compVersions
        .map(v => `${v.kode.toUpperCase()}: ${v.keterangan?.trim() || v.nama}`)
        .join('  ||  ');
      const noteRow = ws.addRow([`Catatan Versi: ${notesSummary}`]);
      noteRow.font = { name: 'Calibri', size: 8.5, italic: true, color: { argb: 'FF334155' } };
    }

    ws.addRow([]); // Blank spacer

    const baseHeaders = isKemen
      ? [
        'NO',
        'UNIT KERJA',
        'KODE / NAMA AKUN',
        'KLASIFIKASI / FORMAT LAPORAN',
        'JENIS PENGELUARAN (DISTRIBUSI LAPORAN)',
        'IKU',
        'PROGRAM',
        'KEGIATAN',
        'LINGKUP KEGIATAN',
        'URAIAN BELANJA',
        'SUMBER DANA',
        'PRIORITAS',
        'TAHUN',
      ]
      : [
        'NO',
        'UNIT KERJA',
        'KODE / NAMA AKUN',
        'KLASIFIKASI / FORMAT LAPORAN',
        'JENIS PENGELUARAN (DISTRIBUSI LAPORAN)',
        'PROGRAM',
        'KEGIATAN',
        'LINGKUP KEGIATAN',
        'URAIAN BELANJA',
        'SUMBER DANA',
        'PRIORITAS',
        'TAHUN',
      ];
    const colShiftPeng = isKemen ? 1 : 0;

    const versionHeaders = showComparison
      ? [
        ...compVersions.map(v => `PAGU ${v.kode.toUpperCase()} (RP)`),
        `SELISIH (${versiFilter.toUpperCase()} vs ${baseVersiKode.toUpperCase()})`
      ]
      : ['PAGU ANGGARAN (RP)'];

    const headers = [...baseHeaders, ...versionHeaders];
    const firstMoneyColIdx = baseHeaders.length + 1; // 1-indexed = 13

    const headerRow = ws.addRow(headers);
    headerRow.height = 28;
    headerRow.eachCell((cell) => {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF1E293B' }
      };
      cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FF94A3B8' } },
        left: { style: 'thin', color: { argb: 'FF94A3B8' } },
        bottom: { style: 'thin', color: { argb: 'FF94A3B8' } },
        right: { style: 'thin', color: { argb: 'FF94A3B8' } }
      };
    });

    const makeRowMatchKey = (r: any) => {
      if (r?.db_id && String(r.db_id).trim() !== '' && String(r.db_id).trim() !== '0') {
        return `db:${String(r.db_id).trim()}`;
      }
      return `txt:${String(r?.unit || '').trim()}|${String(r?.akun_detail || '').trim()}|${String(r?.kegiatan || '').trim()}|${String(r?.uraian_belanja || '').trim()}`;
    };

    // Peta distribusi setiap baris belanja ke pos/jenis pengeluaran di laporan aktif
    const distById = new Map<string, string>();
    const distByKey = new Map<string, string>();
    if (isKemen && lampiranRkaData?.items) {
      let curHeader = '';
      lampiranRkaData.items.forEach((it: any) => {
        if (it.isBlock) {
          curHeader = '';
        } else if (it.isHeader && it.level <= 2) {
          curHeader = String(it.uraian || '').trim();
        }
        if (Array.isArray(it.directRows) && it.directRows.length > 0) {
          const blk = String(it.block || '').trim();
          const ur = String(it.uraian || '').trim();
          const parts = [blk];
          if (curHeader && curHeader.toLowerCase() !== ur.toLowerCase() && curHeader.toLowerCase() !== blk.toLowerCase()) {
            parts.push(curHeader);
          }
          if (ur && ur.toLowerCase() !== blk.toLowerCase()) {
            parts.push(ur);
          }
          const distLabel = parts.filter(Boolean).join(' >> ');
          it.directRows.forEach((dr: any) => {
            if (dr?.id !== undefined && dr?.id !== null) {
              const sid = String(dr.id);
              distById.set(sid, distLabel);
              if (sid.startsWith('adj_')) {
                distById.set(`adj-peng-${sid.slice(4)}`, distLabel);
              }
            }
            distByKey.set(makeRowMatchKey(dr), distLabel);
          });
        }
      });
    } else if (pptProposalData?.pengeluaran) {
      (pptProposalData.pengeluaran.sections || []).forEach((sec: any) => {
        const secTitle = String(sec.title || '').trim();
        (sec.items || []).forEach((item: any) => {
          const distLabel = `${secTitle} >> ${String(item.label || '').trim()}`;
          (item.rows || []).forEach((dr: any) => {
            if (dr?.id !== undefined && dr?.id !== null) distById.set(String(dr.id), distLabel);
            distByKey.set(makeRowMatchKey(dr), distLabel);
          });
        });
      });
      (pptProposalData.pengeluaran.lainnya?.rows || []).forEach((dr: any) => {
        const distLabel = 'Pengeluaran Lainnya';
        if (dr?.id !== undefined && dr?.id !== null) distById.set(String(dr.id), distLabel);
        distByKey.set(makeRowMatchKey(dr), distLabel);
      });
    }

    const versionTotals: number[] = versionHeaders.map(() => 0);

    rowsToExport.forEach((r, idx) => {
      const pagu = Number(r.anggaran) || 0;
      const namaAkun = (r.akun_detail || r.nama_akun || r.akun || '-').trim();
      const sumberDana = (r.sumber_dana_nama || r.sumber_dana || '-').trim();
      const rowKey = makeRowMatchKey(r);

      const rawDist =
        (r?.id !== undefined && r?.id !== null ? distById.get(String(r.id)) : undefined) ||
        distByKey.get(rowKey) ||
        '';
      const rawClass = getRowClassification(r, modeLaporan) || '';
      const isExcludedPeng = isKemen && isExcludedByKemenRules(r, rulesList, rawClass);
      const isEquityPeng = isKemen && !isExcludedPeng && namaAkun.toLowerCase().includes('equity');

      const classification = isExcludedPeng
        ? ''
        : isEquityPeng
          ? (rawClass || 'Equity')
          : (rawClass || (isKemen && rawDist ? rawDist.split('>>').pop()?.trim() || rawDist : '') || 'Belum Terpetakan');
      const jenisDistribusi = isExcludedPeng
        ? ''
        : isEquityPeng
          ? 'ALOKASI DARI K/L LAINNYA >> Equity'
          : (rawDist || classification);

      let moneyValues: number[] = [];
      if (showComparison) {
        const activeKodeLower = versiFilter.toLowerCase();
        const perVersiVals = compVersions.map(v => {
          if (v.kode.toLowerCase() === activeKodeLower) return pagu;
          const m = versionComparison?.paguMaps?.[v.kode];
          return m ? (m.get(rowKey) ?? 0) : 0;
        });
        const baseVal = perVersiVals[baseVersiIdx] ?? perVersiVals[0] ?? 0;
        const diffVal = pagu - baseVal;
        moneyValues = [...perVersiVals, diffVal];
      } else {
        moneyValues = [pagu];
      }

      moneyValues.forEach((mv, mi) => {
        versionTotals[mi] += mv;
      });

      const pengRowCells = isKemen
        ? [
          idx + 1,
          r.unit || '-',
          namaAkun,
          classification,
          jenisDistribusi,
          isExcludedPeng ? '' : getIkuLabelByKegiatan(r.kegiatan || ''),
          r.program || '-',
          r.kegiatan || '-',
          r.lingkup_kegiatan || '-',
          r.uraian_belanja || '-',
          sumberDana,
          r.prioritas || '-',
          r.tahun_anggaran || tahunFilter || '-',
          ...moneyValues
        ]
        : [
          idx + 1,
          r.unit || '-',
          namaAkun,
          classification,
          jenisDistribusi,
          r.program || '-',
          r.kegiatan || '-',
          r.lingkup_kegiatan || '-',
          r.uraian_belanja || '-',
          sumberDana,
          r.prioritas || '-',
          r.tahun_anggaran || tahunFilter || '-',
          ...moneyValues
        ];
      const dataRow = ws.addRow(pengRowCells);

      dataRow.height = 20;
      const isZebra = idx % 2 === 1;
      dataRow.eachCell((cell, colIndex) => {
        cell.font = { name: 'Calibri', size: 9.5 };
        if (isZebra) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
        }
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
        };

        if (colIndex === 1) {
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
        } else if (colIndex === 2) {
          cell.alignment = { horizontal: 'left', vertical: 'middle' };
          cell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FF0F172A' } };
        } else if (colIndex === 11 + colShiftPeng || colIndex === 12 + colShiftPeng) {
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
        } else if (colIndex >= firstMoneyColIdx) {
          cell.alignment = { horizontal: 'right', vertical: 'middle' };
          cell.numFmt = '#,##0';
          const isDiffCol = showComparison && colIndex === headers.length;
          const numVal = Number(cell.value) || 0;
          cell.font = {
            name: 'Calibri',
            size: 9.5,
            bold: true,
            color: {
              argb: isDiffCol
                ? (numVal < 0 ? 'FFBE123C' : numVal > 0 ? 'FF047857' : 'FF64748B')
                : 'FF0F172A'
            }
          };
        } else {
          cell.alignment = { horizontal: 'left', vertical: 'middle' };
        }
      });
    });

    // Total Row Belanja
    const totalRow = ws.addRow(
      isKemen
        ? [
          '', 'TOTAL KESELURUHAN BELANJA', '', '', '', '', '', '', '',
          `TOTAL (${rowsToExport.length.toLocaleString('id-ID')} BARIS DATA)`,
          '', '', '', ...versionTotals
        ]
        : [
          '', 'TOTAL KESELURUHAN BELANJA', '', '', '', '', '', '',
          `TOTAL (${rowsToExport.length.toLocaleString('id-ID')} BARIS DATA)`,
          '', '', '', ...versionTotals
        ]
    );
    totalRow.height = 26;
    totalRow.eachCell((cell, colIndex) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
      cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FF0F172A' } };
      cell.border = {
        top: { style: 'medium', color: { argb: 'FF64748B' } },
        bottom: { style: 'double', color: { argb: 'FF0F172A' } },
        left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        right: { style: 'thin', color: { argb: 'FFCBD5E1' } }
      };
      if (colIndex >= firstMoneyColIdx) {
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
        cell.numFmt = '#,##0';
      } else {
        cell.alignment = { horizontal: colIndex === 9 + colShiftPeng ? 'right' : 'left', vertical: 'middle' };
      }
    });

    ws.autoFilter = {
      from: { row: headerRow.number, column: 1 },
      to: { row: headerRow.number, column: headers.length }
    };
    ws.views = [{ showGridLines: true, state: 'frozen', ySplit: headerRow.number }];

    ws.columns = isKemen
      ? [
        { width: 6 }, { width: 35 }, { width: 30 }, { width: 28 }, { width: 42 }, { width: 42 }, { width: 25 },
        { width: 30 }, { width: 25 }, { width: 45 }, { width: 26 }, { width: 14 }, { width: 10 },
        ...versionHeaders.map(() => ({ width: 22 }))
      ]
      : [
        { width: 6 }, { width: 35 }, { width: 30 }, { width: 28 }, { width: 42 }, { width: 25 },
        { width: 30 }, { width: 25 }, { width: 45 }, { width: 26 }, { width: 14 }, { width: 10 },
        ...versionHeaders.map(() => ({ width: 22 }))
      ];
  };

  // Export Excel Rekap Unit Kerja Satuan (Menggunakan ExcelJS)
  const handleExportExcelUnitRekap = async () => {
    if (unitRekapData.length === 0) return toast.error('Tidak ada data untuk diexport');

    try {
      const wb = new ExcelJS.Workbook();
      wb.creator = 'Universitas Gadjah Mada';
      wb.lastModifiedBy = 'RKAT Online';
      wb.created = new Date();

      const isPusdi = rekapFormat === 'pusdi';
      const isUpu = rekapFormat === 'upu';
      const isKptu = rekapFormat === 'kptu';
      const isFakultasAlokasi = rekapFormat === 'fakultas_alokasi';
      const formatTag = isKptu ? 'Format KPTU 9 Kolom' : isUpu ? 'Format UPU 10 Kolom' : isPusdi ? 'Format PUSDI 9 Kolom' : isFakultasAlokasi ? 'Format Fakultas (Alokasi) 11 Kolom' : 'Format Fakultas 11 Kolom';
      const sheetName = isKptu ? 'Rekap_KPTU' : isUpu ? 'Rekap_UPU' : isPusdi ? 'Rekap_PUSDI' : isFakultasAlokasi ? 'Rekap_Fakultas_Alokasi' : 'Rekap_Fakultas';

      const displayGroups = (rekapGroupFilter === 'ALL'
        ? groupedByOrg
        : groupedByOrg.filter(g => g.groupOrg.toLowerCase() === rekapGroupFilter.toLowerCase())
      ).filter(g => g.units.length > 0);

      if (displayGroups.length === 0) {
        return toast.error('Tidak ada data unit kerja yang sesuai filter untuk diexport');
      }

      const excelFmt = rekapFormat === 'tujuan_sasaran_program' ? 'fakultas' : rekapFormat;
      buildRekapWorksheet(wb, sheetName, excelFmt, displayGroups);

      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const unitSuffix = unitFilter !== 'ALL' ? `_${unitFilter.replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 20)}` : '';
      const groupSuffix = rekapGroupFilter !== 'ALL' ? `_${rekapGroupFilter.replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 20)}` : '';
      const fileName = isKptu
        ? `Rekap_Proposal_RKAT_KPTU_${tahunFilter}${groupSuffix}${unitSuffix}.xlsx`
        : isUpu
          ? `Rekap_Proposal_RKAT_UPU_${tahunFilter}${groupSuffix}${unitSuffix}.xlsx`
          : isPusdi
            ? `Rekap_Proposal_RKAT_PUSDI_${tahunFilter}${groupSuffix}${unitSuffix}.xlsx`
            : isFakultasAlokasi
              ? `Rekap_Proposal_RKAT_Fakultas_Alokasi_${tahunFilter}${groupSuffix}${unitSuffix}.xlsx`
              : `Rekap_Proposal_RKAT_Fakultas_${tahunFilter}${groupSuffix}${unitSuffix}.xlsx`;
      a.download = fileName;
      a.click();
      window.URL.revokeObjectURL(url);
      toast.success(`File Excel (${formatTag}) berhasil diexport!`);
    } catch (err: any) {
      console.error('Export Excel error:', err);
      toast.error('Gagal export Excel: ' + err.message);
    }
  };

  // Helper reusable: ambil perbandingan antar versi lalu tambahkan sheet RKAT Penerimaan & RKAT Pengeluaran ke workbook
  const appendRkatRawSheetsToWorkbook = async (
    wb: ExcelJS.Workbook,
    t2Data?: any,
    opts?: {
      includePenerimaan?: boolean;
      includePengeluaran?: boolean;
      compareVersiCodes?: string[];
      diffBaseVersi?: string;
    }
  ) => {
    const cfg = opts || excelExportConfigRef.current;
    const includePenerimaan = cfg?.includePenerimaan !== false;
    const includePengeluaran = cfg?.includePengeluaran !== false;
    if (!includePenerimaan && !includePengeluaran) return;

    let versions: { kode: string; nama: string; keterangan?: string }[] = [];
    const activeLower = versiFilter.toLowerCase();
    const needVersions = includePengeluaran || (includePenerimaan && isKemen);

    if (needVersions) {
      try {
        const vRes = await fetch(`/api/rka/versi?tahun=${encodeURIComponent(tahunFilter)}`);
        const vJson = await vRes.json();
        if (vJson.success && Array.isArray(vJson.data) && vJson.data.length > 0) {
          const allVersions = vJson.data.map((v: any) => ({
            kode: String(v.kode_versi),
            nama: String(v.nama_versi || v.kode_versi),
            keterangan: String(v.keterangan || ''),
          }));
          const selectedCodesLower =
            cfg?.compareVersiCodes && cfg.compareVersiCodes.length > 0
              ? new Set(cfg.compareVersiCodes.map(c => c.toLowerCase()))
              : null;

          versions = selectedCodesLower
            ? allVersions.filter((v: any) => v.kode.toLowerCase() === activeLower || selectedCodesLower.has(v.kode.toLowerCase()))
            : allVersions;
        }
      } catch (e) { }
    }

    const otherVersions = versions.filter((v: any) => v.kode.toLowerCase() !== activeLower).slice(0, 5);
    const baseVersiKodeChoice = cfg?.diffBaseVersi || versions[0]?.kode || 'v1';
    const failedFetchNotes: string[] = [];

    // Sheet: RKAT Penerimaan (DB + Distribusi Laporan + Sandingan Multi-Versi khusus RKA Kemen + Cache Memori)
    if (includePenerimaan) {
      let penVersionComparison:
        | {
          versions: { kode: string; nama: string; keterangan?: string }[];
          paguMaps: Record<string, Map<string, number>>;
          baseVersiKode?: string;
        }
        | undefined = undefined;

      if (isKemen && versions.length > 1) {
        const penPaguMaps: Record<string, Map<string, number>> = {};
        const penProgressId = otherVersions.length > 0
          ? toast.loading(`[1/2] Menyiapkan pembanding versi RKAT Penerimaan (${otherVersions.map(v => v.kode.toUpperCase()).join(', ')})...`)
          : null;
        for (const v of otherVersions) {
          const cacheKey = `pen|${tahunFilter}|${v.kode.toLowerCase()}|${unitFilter}|${sertakanPenyesuaian ? 1 : 0}`;
          const cached = versionPaguCacheRef.current.get(cacheKey);
          if (cached) {
            penPaguMaps[v.kode] = cached;
            continue;
          }
          let fetchedOk = false;
          for (let attempt = 0; attempt < 2; attempt++) {
            try {
              let uPen = `/api/rka/penerimaan?tahun=${encodeURIComponent(tahunFilter)}&versi=${encodeURIComponent(v.kode)}&slim=true`;
              if (unitFilter !== 'ALL') uPen += `&unit=${encodeURIComponent(unitFilter)}`;
              let uAdj = `/api/rka/penyesuaian?tahun=${encodeURIComponent(tahunFilter)}&versi=${encodeURIComponent(v.kode)}`;
              if (unitFilter !== 'ALL') uAdj += `&unit=${encodeURIComponent(unitFilter)}`;

              const [rPen, rAdj] = await Promise.all([
                fetch(uPen),
                sertakanPenyesuaian ? fetch(uAdj).catch(() => null) : Promise.resolve(null),
              ]);
              const [jPen, jAdj] = await Promise.all([
                rPen.json(),
                rAdj ? rAdj.json().catch(() => null) : Promise.resolve(null),
              ]);

              if (!jPen?.success || !Array.isArray(jPen.data)) {
                if (attempt === 0) continue;
                break;
              }

              const m = new Map<string, number>();
              jPen.data.forEach((row: any) => {
                if (row?.renterima_is_aktif === 0) return;
                const key =
                  row?.renterima_id && String(row.renterima_id).trim() !== '' && String(row.renterima_id).trim() !== '0'
                    ? `rid:${String(row.renterima_id).trim()}`
                    : `txt:${String(row?.unit_kerja || '').trim()}|${String(row?.nama_akun_penerimaan || '').trim()}|${String(row?.keterangan || '').trim()}`;
                const val = Number(row?.renterima_pagu) || Number(row?.renterima_jumlah) || 0;
                m.set(key, (m.get(key) || 0) + val);
              });
              if (sertakanPenyesuaian && jAdj?.success && Array.isArray(jAdj.data)) {
                jAdj.data.forEach((adj: any) => {
                  if (adj.modul !== 'penerimaan') return;
                  const val = (adj.jenis_penyesuaian === 'kurang' ? -1 : 1) * Math.abs(Number(adj.nilai_penyesuaian) || 0);
                  const unitStr = String(adj.unit_kerja || 'Direktorat Keuangan').trim();
                  const akunStr = String(adj.nama_akun || 'Penyesuaian Penerimaan').trim();
                  const ketStr = String(adj.keterangan || adj.uraian || adj.nama_akun || '').trim();
                  const key = `txt:${unitStr}|${akunStr}|${ketStr}`;
                  m.set(key, (m.get(key) || 0) + val);
                });
              }
              penPaguMaps[v.kode] = m;
              versionPaguCacheRef.current.set(cacheKey, m);
              fetchedOk = true;
              break;
            } catch (e) {
              if (attempt === 0) continue;
            }
          }
          if (!fetchedOk) {
            failedFetchNotes.push(`Penerimaan ${v.kode.toUpperCase()}`);
          }
        }
        if (penProgressId) toast.dismiss(penProgressId);
        penVersionComparison = {
          versions,
          paguMaps: penPaguMaps,
          baseVersiKode: baseVersiKodeChoice,
        };
      }

      buildPenerimaanRawWorksheet(wb, t2Data, penVersionComparison);
    }

    if (!includePengeluaran) {
      if (failedFetchNotes.length > 0) {
        toast(`Sebagian versi pembanding gagal dimuat (timeout): ${failedFetchNotes.join(', ')}. Coba ulangi agar angkanya lengkap.`, { icon: '⚠️', duration: 6000 });
      }
      return;
    }

    let versionComparison:
      | {
        versions: { kode: string; nama: string; keterangan?: string }[];
        paguMaps: Record<string, Map<string, number>>;
        baseVersiKode?: string;
      }
      | undefined = undefined;

    if (versions.length > 0) {
      const paguMaps: Record<string, Map<string, number>> = {};
      const pengProgressId = otherVersions.length > 0
        ? toast.loading(`[2/2] Menyiapkan pembanding versi RKAT Pengeluaran (${otherVersions.map(v => v.kode.toUpperCase()).join(', ')})...`)
        : null;

      // Fetch versi pembanding selain versi aktif secara berurutan + mode slim + cache memori (ringan & anti-timeout Supabase)
      for (const v of otherVersions) {
        const cacheKey = `peng|${tahunFilter}|${v.kode.toLowerCase()}|${unitFilter}|${sertakanPenyesuaian ? 1 : 0}`;
        const cached = versionPaguCacheRef.current.get(cacheKey);
        if (cached) {
          paguMaps[v.kode] = cached;
          continue;
        }
        let fetchedOk = false;
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            let u = `/api/rka/pengeluaran?tahun=${encodeURIComponent(tahunFilter)}&versi=${encodeURIComponent(v.kode)}&slim=true`;
            if (unitFilter !== 'ALL') u += `&unit=${encodeURIComponent(unitFilter)}`;
            let uAdj = `/api/rka/penyesuaian?tahun=${encodeURIComponent(tahunFilter)}&versi=${encodeURIComponent(v.kode)}`;
            if (unitFilter !== 'ALL') uAdj += `&unit=${encodeURIComponent(unitFilter)}`;

            const [r, rAdj] = await Promise.all([
              fetch(u),
              sertakanPenyesuaian ? fetch(uAdj).catch(() => null) : Promise.resolve(null),
            ]);
            const [j, jAdj] = await Promise.all([
              r.json(),
              rAdj ? rAdj.json().catch(() => null) : Promise.resolve(null),
            ]);

            if (!j?.success || !Array.isArray(j.data)) {
              if (attempt === 0) continue;
              break;
            }

            const m = new Map<string, number>();
            j.data.forEach((row: any) => {
              const key =
                row?.db_id && String(row.db_id).trim() !== '' && String(row.db_id).trim() !== '0'
                  ? `db:${String(row.db_id).trim()}`
                  : `txt:${String(row?.unit || '').trim()}|${String(row?.akun_detail || '').trim()}|${String(row?.kegiatan || '').trim()}|${String(row?.uraian_belanja || '').trim()}`;
              m.set(key, (m.get(key) || 0) + (Number(row?.anggaran) || 0));
            });
            if (sertakanPenyesuaian && jAdj?.success && Array.isArray(jAdj.data)) {
              jAdj.data.forEach((adj: any) => {
                if (adj.modul !== 'pengeluaran') return;
                const val = (adj.jenis_penyesuaian === 'kurang' ? -1 : 1) * Math.abs(Number(adj.nilai_penyesuaian) || 0);
                const unitStr = String(adj.unit_kerja || 'Direktorat Keuangan').trim();
                const akunStr = String(adj.nama_akun || 'Penyesuaian Belanja').trim();
                const kegStr = `[PENYESUAIAN ${adj.jenis_penyesuaian === 'kurang' ? '(-) KURANG' : '(+) TAMBAH'}]`;
                const urStr = String(adj.keterangan || adj.uraian || adj.nama_akun || '').trim();
                const key = `txt:${unitStr}|${akunStr}|${kegStr}|${urStr}`;
                m.set(key, (m.get(key) || 0) + val);
              });
            }
            paguMaps[v.kode] = m;
            versionPaguCacheRef.current.set(cacheKey, m);
            fetchedOk = true;
            break;
          } catch (e) {
            if (attempt === 0) continue;
          }
        }
        if (!fetchedOk) {
          failedFetchNotes.push(`Pengeluaran ${v.kode.toUpperCase()}`);
        }
      }
      if (pengProgressId) toast.dismiss(pengProgressId);
      versionComparison = {
        versions,
        paguMaps,
        baseVersiKode: baseVersiKodeChoice,
      };
    }

    if (failedFetchNotes.length > 0) {
      toast(`Sebagian versi pembanding gagal dimuat (timeout): ${failedFetchNotes.join(', ')}. Coba ulangi agar angkanya lengkap.`, { icon: '⚠️', duration: 6000 });
    }

    // Sheet: RKAT Pengeluaran (DB + Sumber Dana + Sandingan Multi-Versi)
    buildPengeluaranRawWorksheet(wb, versionComparison);
  };

  // Export Excel Kertas Kerja Lengkap Proposal RKAT (8 Sheet Lengkap Sesuai Permintaan / Pilihan Sheet)
  const handleExportKertasKerjaLengkap = async (opts?: {
    selectedSheets?: string[];
    compareVersiCodes?: string[];
    diffBaseVersi?: string;
  }) => {
    if (dataList.length === 0 && penerimaanList.length === 0) {
      return toast.error('Data anggaran belum termuat. Silakan tunggu atau klik Refresh.');
    }

    const chosen = opts?.selectedSheets && opts.selectedSheets.length > 0 ? opts.selectedSheets : null;
    const inc = (name: string) => !chosen || chosen.includes(name);

    setIsExportingKertasKerja(true);
    const toastId = toast.loading(`Menyusun Excel Proposal RKAT (${chosen ? chosen.length : 9} Sheet)...`);

    try {
      const wb = new ExcelJS.Workbook();
      wb.creator = 'Universitas Gadjah Mada';
      wb.lastModifiedBy = 'RKAT Online';
      wb.created = new Date();

      // Sheet 1 & 2: RKAT Penerimaan + RKAT Pengeluaran (DB + Sumber Dana + Sandingan Multi-Versi)
      await appendRkatRawSheetsToWorkbook(wb, undefined, {
        includePenerimaan: inc('RKAT Penerimaan'),
        includePengeluaran: inc('RKAT Pengeluaran'),
        compareVersiCodes: opts?.compareVersiCodes,
        diffBaseVersi: opts?.diffBaseVersi,
      });

      // Sheet 3: Ringkasan Usulan
      if (inc('Ringkasan Usulan')) {
        buildRingkasanUsulanWorksheet(wb);
      }

      // Filter grup-grup unit kerja dari groupedByOrg
      const fakultasGroups = groupedByOrg.filter(g =>
        g.groupOrg.toLowerCase() === 'fakultas' || g.groupOrg.toLowerCase() === 'sekolah' || g.groupOrg.toLowerCase().includes('fakultas')
      );
      const pusdiGroups = groupedByOrg.filter(g =>
        g.groupOrg.toLowerCase().includes('pusat studi') || g.groupOrg.toLowerCase().includes('pusdi')
      );
      const upuGroups = groupedByOrg.filter(g =>
        g.groupOrg.toLowerCase().includes('penunjang') || g.groupOrg.toLowerCase().includes('upu')
      );
      const kptuGroups = groupedByOrg.filter(g =>
        g.groupOrg.toLowerCase().includes('kptu') || g.groupOrg.toLowerCase() === 'kptu'
      );

      // Sheet 4: Khusus Fakultas
      if (inc('Khusus Fakultas')) {
        buildRekapWorksheet(
          wb,
          'Khusus Fakultas',
          'fakultas',
          fakultasGroups,
          `REKAPITULASI USULAN PROPOSAL RKAT - FORMAT KHUSUS FAKULTAS (11 KOLOM) TA ${tahunFilter}`
        );
      }

      // Sheet 5: Khusus Fakultas (Alokasi)
      if (inc('Khusus Fakultas (Alokasi)')) {
        buildRekapWorksheet(
          wb,
          'Khusus Fakultas (Alokasi)',
          'fakultas_alokasi',
          fakultasGroups,
          `REKAPITULASI USULAN PROPOSAL RKAT - FORMAT KHUSUS FAKULTAS (ALOKASI) (11 KOLOM) TA ${tahunFilter}`
        );
      }

      // Sheet 6: Khusus PUSDI
      if (inc('Khusus PUSDI')) {
        buildRekapWorksheet(
          wb,
          'Khusus PUSDI',
          'pusdi',
          pusdiGroups,
          `REKAPITULASI USULAN PROPOSAL RKAT - FORMAT KHUSUS PUSDI (9 KOLOM) TA ${tahunFilter}`
        );
      }

      // Sheet 7: Khusus UPU
      if (inc('Khusus UPU')) {
        buildRekapWorksheet(
          wb,
          'Khusus UPU',
          'upu',
          upuGroups,
          `REKAPITULASI USULAN PROPOSAL RKAT - FORMAT KHUSUS UPU (10 KOLOM) TA ${tahunFilter}`
        );
      }

      // Sheet 8: Khusus KPTU
      if (inc('Khusus KPTU')) {
        buildRekapWorksheet(
          wb,
          'Khusus KPTU',
          'kptu',
          kptuGroups,
          `REKAPITULASI USULAN PROPOSAL RKAT - FORMAT KHUSUS KPTU (9 KOLOM) TA ${tahunFilter}`
        );
      }

      // Sheet 9: Tujuan, Sasaran dan Program
      if (inc('Tujuan, Sasaran dan Program')) {
        appendTujuanSasaranProgramWorksheet(wb, {
          dataList,
          tahunFilter,
          versiFilter,
          unitFilter,
        });
      }

      const sheetTotal = wb.worksheets.length;
      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Kertas_Kerja_Lengkap_Proposal_RKAT_${sheetTotal}Sheet_TA${tahunFilter}_${versiFilter.toUpperCase()}.xlsx`;
      a.click();
      window.URL.revokeObjectURL(url);

      toast.dismiss(toastId);
      toast.success(`Kertas Kerja Proposal RKAT (${sheetTotal} Sheet) berhasil diexport!`);
    } catch (err: any) {
      console.error('Export Kertas Kerja error:', err);
      toast.dismiss(toastId);
      toast.error('Gagal export Kertas Kerja: ' + (err.message || 'Terjadi kesalahan'));
    } finally {
      setIsExportingKertasKerja(false);
    }
  };

  // Export Word Landscape Rekap Unit Kerja (Menggunakan docx: Orientasi Landscape, Pas 1 Halaman Lebar, kebawah multi halaman)
  const handleExportWordUnitRekap = async () => {
    if (rekapFormat === 'tujuan_sasaran_program') {
      if (dataList.length === 0) return toast.error('Tidak ada data untuk diexport');
      try {
        await exportTujuanSasaranProgramWord({
          dataList,
          tahunFilter,
          versiFilter,
          unitFilter,
          formatRp,
        });
        toast.success('File Word (Tujuan, Sasaran, dan Program) berhasil diexport!');
      } catch (err: any) {
        console.error('Export Word TSP error:', err);
        toast.error('Gagal export Word: ' + (err?.message || 'Terjadi kesalahan'));
      }
      return;
    }

    if (unitRekapData.length === 0) return toast.error('Tidak ada data untuk diexport');

    try {
      const isKptu = rekapFormat === 'kptu';
      const isUpu = rekapFormat === 'upu';
      const isPusdi = rekapFormat === 'pusdi';
      const isFakultasAlokasi = rekapFormat === 'fakultas_alokasi';

      const formatLabel = isKptu ? 'KPTU' : isUpu ? 'UPU' : isPusdi ? 'PUSDI' : isFakultasAlokasi ? 'Fakultas_Alokasi' : 'Fakultas';
      const formatSubtitle = isKptu
        ? `REKAPITULASI USULAN PROPOSAL RKAT - FORMAT KANTOR PUSAT / KPTU (9 KOLOM) TA ${tahunFilter}`
        : isUpu
          ? `REKAPITULASI USULAN PROPOSAL RKAT - FORMAT UNIT PENUNJANG UNIVERSITAS (UPU) (10 KOLOM) TA ${tahunFilter}`
          : isPusdi
            ? `REKAPITULASI USULAN PROPOSAL RKAT - FORMAT PUSAT STUDI / PUSDI (9 KOLOM) TA ${tahunFilter}`
            : isFakultasAlokasi
              ? `REKAPITULASI USULAN PROPOSAL RKAT - FORMAT FAKULTAS (ALOKASI) (11 KOLOM) TA ${tahunFilter}`
              : `REKAPITULASI USULAN PROPOSAL RKAT - FORMAT FAKULTAS (11 KOLOM) TA ${tahunFilter}`;

      // Kolom Word (Kolom Group dihilangkan sesuai permintaan user agar muat rapi 1 halaman lebar)
      const headers = isKptu
        ? [
          'NO',
          '0. UNIT KERJA',
          '1. PAGU',
          '2. KERJASAMA',
          '3. JUMLAH (1+2)',
          '4. PENGELUARAN OPS',
          '5. INVESTASI (MODAL)',
          '6. TOTAL PENGELUARAN (4+5)',
          '7. SURPLUS/(DEFISIT) OPS (3-4)',
          '8. S/D ANGGARAN (3-6)'
        ]
        : isUpu
          ? [
            'NO',
            '0. UNIT KERJA',
            '1. SUBSIDI',
            '2. PENERIMAAN',
            '3. LUNCURAN',
            '4. JML PEMBIAYAAN (1+2+3)',
            '5. PENGELUARAN OPS',
            '6. INVESTASI (MODAL)',
            '7. TOTAL PENGELUARAN (5+6)',
            '8. SURPLUS/(DEFISIT) OPS (1+2-5)',
            '9. S/D ANGGARAN'
          ]
          : isPusdi
            ? [
              'NO',
              '0. UNIT KERJA',
              '1. PENERIMAAN',
              '2. LUNCURAN',
              '3. JML PEMBIAYAAN (1+2)',
              '4. PENGELUARAN OPS',
              '5. INVESTASI (MODAL)',
              '6. TOTAL PENGELUARAN (4+5)',
              '7. SURPLUS/(DEFISIT) OPS (1-4)',
              '8. S/D ANGGARAN (3-6)'
            ]
            : isFakultasAlokasi
              ? [
                'NO',
                '0. UNIT KERJA',
                '1. PEN. PENDIDIKAN (ALOKASI)',
                '2. PEN. NON PENDIDIKAN (ALOKASI)',
                '3. JML PENERIMAAN (1+2)',
                '4. LUNCURAN',
                '5. JML PEMBIAYAAN (3+4)',
                '6. PENGELUARAN OPS',
                '7. INVESTASI (MODAL)',
                '8. TOTAL PENGELUARAN (6+7)',
                '9. SURPLUS/(DEFISIT) OPS (3-6)',
                '10. S/D ANGGARAN'
              ]
              : [
                'NO',
                '0. UNIT KERJA',
                '1. PEN. PENDIDIKAN',
                '2. PEN. NON PENDIDIKAN',
                '3. JML PENERIMAAN (1+2)',
                '4. LUNCURAN',
                '5. JML PEMBIAYAAN (3+4)',
                '6. PENGELUARAN OPS',
                '7. INVESTASI (MODAL)',
                '8. TOTAL PENGELUARAN (6+7)',
                '9. SURPLUS/(DEFISIT) OPS (3-6)',
                '10. S/D ANGGARAN'
              ];

      const numCols = isKptu ? 10 : isUpu ? 11 : isPusdi ? 10 : 12;

      // Lebar kolom tabel: Kolom berisikan nominal angka diseragamkan lebarnya secara presisi (Total A4 Landscape = 15398 dxa)
      const colWidths: number[] = isKptu
        ? [500, 3200, 1300, 1300, 1400, 1400, 1400, 1400, 1700, 1798]
        : isUpu
          ? [500, 3200, 1150, 1200, 1150, 1400, 1300, 1350, 1350, 1350, 1448]
          : isPusdi
            ? [500, 3200, 1300, 1200, 1400, 1400, 1400, 1400, 1750, 1848]
            : [450, 3050, 1080, 1400, 1080, 1050, 1200, 1200, 1250, 1150, 1250, 1268];

      // Header Fill Color and Cell Borders (Light Blue #9DC3E6 dengan border hitam solid)
      const headerFill = '9DC3E6';
      const borderSingle = { style: BorderStyle.SINGLE, size: 4, color: '000000' };
      const cellBorders = { top: borderSingle, bottom: borderSingle, left: borderSingle, right: borderSingle };
      const headerCellMargins = { top: 40, bottom: 40, left: 30, right: 30 };
      const headerSpacing = { before: 0, after: 0, line: 220 };
      const dataCellMargins = { top: 75, bottom: 75, left: 60, right: 60 };
      const dataSpacing = { before: 15, after: 15 };

      const makeHeaderCell = ({
        text,
        rowSpan,
        columnSpan,
        width,
        align = AlignmentType.CENTER,
        bold = true,
        size = 15
      }: {
        text: string;
        rowSpan?: number;
        columnSpan?: number;
        width?: number;
        align?: any;
        bold?: boolean;
        size?: number;
      }) => {
        const lines = text.split('\n');
        return new DocxTableCell({
          rowSpan,
          columnSpan,
          width: width ? { size: width, type: WidthType.DXA } : undefined,
          margins: headerCellMargins,
          children: lines.map(line => new Paragraph({
            children: [new TextRun({ text: line, bold, size, color: '000000', font: 'Times New Roman' })],
            alignment: align,
            spacing: headerSpacing
          })),
          shading: { fill: headerFill, type: ShadingType.CLEAR },
          verticalAlign: VerticalAlign.CENTER,
          borders: cellBorders,
        });
      };

      // Table Header Rows
      let headerRowsList: DocxTableRow[] = [];

      if (!isUpu && !isPusdi && !isKptu) {
        // === FORMAT FAKULTAS (2 baris kompak, font lebih besar, kolom Non Pendidikan diperlebar, rumus angka lengkap 1-10) ===
        // Baris 1: Header Utama (No & Unit Kerja rowSpan 2, Penerimaan colSpan 3, Kolom lain rowSpan 2)
        const fHeaderRow1 = new DocxTableRow({
          tableHeader: true,
          cantSplit: true,
          height: { value: 420, rule: HeightRule.ATLEAST },
          children: [
            makeHeaderCell({ text: 'No', rowSpan: 2, width: colWidths[0], size: 15 }),
            makeHeaderCell({ text: 'Unit Kerja', rowSpan: 2, width: colWidths[1], size: 15 }),
            makeHeaderCell({ text: 'Penerimaan', columnSpan: 3, width: colWidths[2] + colWidths[3] + colWidths[4], size: 15 }),
            makeHeaderCell({ text: 'Luncuran\n(4)', rowSpan: 2, width: colWidths[5], size: 15 }),
            makeHeaderCell({ text: 'Jumlah Sumber\nPembiayaan\n(5)=(3+4)', rowSpan: 2, width: colWidths[6], size: 14 }),
            makeHeaderCell({ text: 'Pengeluaran\nOperasional\n(6)', rowSpan: 2, width: colWidths[7], size: 14 }),
            makeHeaderCell({ text: 'Investasi\n(Belanja Modal)\n(7)', rowSpan: 2, width: colWidths[8], size: 14 }),
            makeHeaderCell({ text: 'Total\nPengeluaran\n(8)=(6+7)', rowSpan: 2, width: colWidths[9], size: 14 }),
            makeHeaderCell({ text: 'Surplus /\nDefisit Ops\n(9)=(3-6)', rowSpan: 2, width: colWidths[10], size: 14 }),
            makeHeaderCell({ text: 'Surplus /\nDefisit Anggaran\n(10)=(5-8)', rowSpan: 2, width: colWidths[11], size: 14 }),
          ]
        });

        // Baris 2: Sub-kolom Penerimaan (Pendidikan (1), Non Pendidikan (2) kolom lebar, Jumlah (3)=(1-2))
        const fHeaderRow2 = new DocxTableRow({
          tableHeader: true,
          cantSplit: true,
          height: { value: 260, rule: HeightRule.ATLEAST },
          children: [
            makeHeaderCell({ text: isFakultasAlokasi ? 'Pendidikan (Alokasi)\n(1)' : 'Pendidikan\n(1)', width: colWidths[2], size: 15 }),
            makeHeaderCell({ text: isFakultasAlokasi ? 'Non Pendidikan (Alokasi)\n(2)' : 'Non Pendidikan\n(2)', width: colWidths[3], size: 15 }),
            makeHeaderCell({ text: 'Jumlah\n(3)=(1+2)', width: colWidths[4], size: 15 }),
          ]
        });

        headerRowsList = [fHeaderRow1, fHeaderRow2];
      } else if (isPusdi) {
        // === FORMAT PUSDI (10 Kolom Data, 1 Baris Kompak) ===
        const pHeaderRow1 = new DocxTableRow({
          tableHeader: true,
          cantSplit: true,
          height: { value: 420, rule: HeightRule.ATLEAST },
          children: [
            makeHeaderCell({ text: 'No', width: colWidths[0], size: 18 }),
            makeHeaderCell({ text: 'Unit Kerja', width: colWidths[1], size: 18 }),
            makeHeaderCell({ text: 'Penerimaan\n(1)', width: colWidths[2], size: 18 }),
            makeHeaderCell({ text: 'Luncuran\n(2)', width: colWidths[3], size: 18 }),
            makeHeaderCell({ text: 'Jumlah Sumber\nPembiayaan\n(3)=(1+2)', width: colWidths[4], size: 18 }),
            makeHeaderCell({ text: 'Pengeluaran\nOperasional\n(4)', width: colWidths[5], size: 18 }),
            makeHeaderCell({ text: 'Investasi\n(Belanja Modal)\n(5)', width: colWidths[6], size: 18 }),
            makeHeaderCell({ text: 'Total\nPengeluaran\n(6)=(4+5)', width: colWidths[7], size: 18 }),
            makeHeaderCell({ text: 'Surplus /\nDefisit Operasional\n(7)=(1-4)', width: colWidths[8], size: 18 }),
            makeHeaderCell({ text: 'Surplus /\nDefisit Anggaran\n(8)=(3-6)', width: colWidths[9], size: 18 }),
          ]
        });

        headerRowsList = [pHeaderRow1];
      } else if (isKptu) {
        // === FORMAT KPTU (9 Kolom Data, 1 Baris Kompak) ===
        const kHeaderRow1 = new DocxTableRow({
          tableHeader: true,
          cantSplit: true,
          height: { value: 420, rule: HeightRule.ATLEAST },
          children: [
            makeHeaderCell({ text: 'No', width: colWidths[0], size: 18 }),
            makeHeaderCell({ text: 'Unit Kerja', width: colWidths[1], size: 18 }),
            makeHeaderCell({ text: 'Pagu\n(1)', width: colWidths[2], size: 18 }),
            makeHeaderCell({ text: 'Kerjasama\n(2)', width: colWidths[3], size: 18 }),
            makeHeaderCell({ text: 'Jumlah\n(3)=(1+2)', width: colWidths[4], size: 18 }),
            makeHeaderCell({ text: 'Pengeluaran\nOperasional\n(4)', width: colWidths[5], size: 18 }),
            makeHeaderCell({ text: 'Investasi\n(Belanja Modal)\n(5)', width: colWidths[6], size: 18 }),
            makeHeaderCell({ text: 'Total\nPengeluaran\n(6)=(4+5)', width: colWidths[7], size: 18 }),
            makeHeaderCell({ text: 'Surplus /\nDefisit Operasional\n(7)=(3-4)', width: colWidths[8], size: 18 }),
            makeHeaderCell({ text: 'Surplus /\nDefisit Anggaran\n(8)=(3-6)', width: colWidths[9], size: 18 }),
          ]
        });

        headerRowsList = [kHeaderRow1];
      } else {
        // === FORMAT UPU (11 Kolom Data, 1 Baris Kompak) ===
        const uHeaderRow1 = new DocxTableRow({
          tableHeader: true,
          cantSplit: true,
          height: { value: 420, rule: HeightRule.ATLEAST },
          children: [
            makeHeaderCell({ text: 'No', width: colWidths[0], size: 18 }),
            makeHeaderCell({ text: 'Unit Kerja', width: colWidths[1], size: 18 }),
            makeHeaderCell({ text: 'Subsidi\n(1)', width: colWidths[2], size: 18 }),
            makeHeaderCell({ text: 'Penerimaan\n(2)', width: colWidths[3], size: 18 }),
            makeHeaderCell({ text: 'Luncuran\n(3)', width: colWidths[4], size: 18 }),
            makeHeaderCell({ text: 'Jumlah Sumber\nPembiayaan\n(4)=(1+2+3)', width: colWidths[5], size: 18 }),
            makeHeaderCell({ text: 'Pengeluaran\nOperasional\n(5)', width: colWidths[6], size: 18 }),
            makeHeaderCell({ text: 'Investasi\n(Belanja Modal)\n(6)', width: colWidths[7], size: 18 }),
            makeHeaderCell({ text: 'Total\nPengeluaran\n(7)=(5+6)', width: colWidths[8], size: 18 }),
            makeHeaderCell({ text: 'Surplus /\nDefisit Operasional\n(8)=(1+2-5)', width: colWidths[9], size: 18 }),
            makeHeaderCell({ text: 'Surplus /\nDefisit Anggaran\n(9)=(4-7)', width: colWidths[10], size: 18 }),
          ]
        });

        headerRowsList = [uHeaderRow1];
      }

      const displayGroups = rekapGroupFilter === 'ALL'
        ? groupedByOrg
        : groupedByOrg.filter(g => g.groupOrg.toLowerCase() === rekapGroupFilter.toLowerCase());

      const tableRows: DocxTableRow[] = [...headerRowsList];
      let rowNum = 1;

      const isFakultas = !isUpu && !isPusdi && !isKptu;
      const tableDataFontSize = isFakultas ? 14 : 18; // Font 9 (18 half-points) untuk selain fakultas, font 7 (14 half-points) untuk fakultas

      displayGroups.forEach(group => {
        // Unit data rows (langsung list unit tanpa banner grup dan subtotal grup)
        group.units.forEach(u => {
          const cellsData = isKptu
            ? [
              { text: String(rowNum++), align: AlignmentType.CENTER, bold: false },
              { text: u.unit, align: AlignmentType.LEFT, bold: true },
              { text: formatRp(u.pagu || 0), align: AlignmentType.RIGHT, bold: false },
              { text: formatRp(u.kerjasama || 0), align: AlignmentType.RIGHT, bold: false },
              { text: formatRp(u.jumlahKptu || 0), align: AlignmentType.RIGHT, bold: true },
              { text: formatRp(u.operasional), align: AlignmentType.RIGHT, bold: false },
              { text: formatRp(u.modal), align: AlignmentType.RIGHT, bold: false },
              { text: formatRp(u.totalPengeluaran), align: AlignmentType.RIGHT, bold: true },
              { text: `${(u.surplusDefisitOperasionalKptu || 0) < 0 ? '- ' : ''}${formatRp(Math.abs(u.surplusDefisitOperasionalKptu || 0))}`, align: AlignmentType.RIGHT, bold: false },
              { text: `${(u.surplusDefisitAnggaranKptu || 0) < 0 ? '- ' : ''}${formatRp(Math.abs(u.surplusDefisitAnggaranKptu || 0))}`, align: AlignmentType.RIGHT, bold: true }
            ]
            : isUpu
              ? [
                { text: String(rowNum++), align: AlignmentType.CENTER, bold: false },
                { text: u.unit, align: AlignmentType.LEFT, bold: true },
                { text: formatRp(u.subsidi ?? u.pagu ?? 0), align: AlignmentType.RIGHT, bold: false },
                { text: formatRp(u.jumlahPenerimaan), align: AlignmentType.RIGHT, bold: false },
                { text: formatRp(u.luncuran), align: AlignmentType.RIGHT, bold: false },
                { text: formatRp(u.sumberPembiayaanUpu), align: AlignmentType.RIGHT, bold: true },
                { text: formatRp(u.operasional), align: AlignmentType.RIGHT, bold: false },
                { text: formatRp(u.modal), align: AlignmentType.RIGHT, bold: false },
                { text: formatRp(u.totalPengeluaran), align: AlignmentType.RIGHT, bold: true },
                { text: `${(u.surplusDefisitOperasionalUpu || 0) < 0 ? '- ' : ''}${formatRp(Math.abs(u.surplusDefisitOperasionalUpu || 0))}`, align: AlignmentType.RIGHT, bold: false },
                { text: `${(u.surplusDefisitAnggaranUpu || 0) < 0 ? '- ' : ''}${formatRp(Math.abs(u.surplusDefisitAnggaranUpu || 0))}`, align: AlignmentType.RIGHT, bold: true }
              ]
              : isPusdi
                ? [
                  { text: String(rowNum++), align: AlignmentType.CENTER, bold: false },
                  { text: u.unit, align: AlignmentType.LEFT, bold: true },
                  { text: formatRp(u.jumlahPenerimaan), align: AlignmentType.RIGHT, bold: false },
                  { text: formatRp(u.luncuran), align: AlignmentType.RIGHT, bold: false },
                  { text: formatRp(u.sumberPembiayaan), align: AlignmentType.RIGHT, bold: true },
                  { text: formatRp(u.operasional), align: AlignmentType.RIGHT, bold: false },
                  { text: formatRp(u.modal), align: AlignmentType.RIGHT, bold: false },
                  { text: formatRp(u.totalPengeluaran), align: AlignmentType.RIGHT, bold: true },
                  { text: `${u.surplusDefisitOperasional < 0 ? '- ' : ''}${formatRp(Math.abs(u.surplusDefisitOperasional))}`, align: AlignmentType.RIGHT, bold: false },
                  { text: `${u.surplusDefisitAnggaran < 0 ? '- ' : ''}${formatRp(Math.abs(u.surplusDefisitAnggaran))}`, align: AlignmentType.RIGHT, bold: true }
                ]
                : isFakultasAlokasi
                  ? [
                    { text: String(rowNum++), align: AlignmentType.CENTER, bold: false },
                    { text: u.unit, align: AlignmentType.LEFT, bold: true },
                    { text: formatRp(u.pendidikanAlokasi), align: AlignmentType.RIGHT, bold: false },
                    { text: formatRp(u.nonPendidikanAlokasi), align: AlignmentType.RIGHT, bold: false },
                    { text: formatRp(u.jumlahPenerimaanAlokasi), align: AlignmentType.RIGHT, bold: false },
                    { text: formatRp(u.luncuran), align: AlignmentType.RIGHT, bold: false },
                    { text: formatRp(u.sumberPembiayaanAlokasi), align: AlignmentType.RIGHT, bold: true },
                    { text: formatRp(u.operasional), align: AlignmentType.RIGHT, bold: false },
                    { text: formatRp(u.modal), align: AlignmentType.RIGHT, bold: false },
                    { text: formatRp(u.totalPengeluaran), align: AlignmentType.RIGHT, bold: true },
                    { text: `${(u.surplusDefisitOperasionalAlokasi || 0) < 0 ? '- ' : ''}${formatRp(Math.abs(u.surplusDefisitOperasionalAlokasi || 0))}`, align: AlignmentType.RIGHT, bold: false },
                    { text: `${(u.surplusDefisitAnggaranAlokasi || 0) < 0 ? '- ' : ''}${formatRp(Math.abs(u.surplusDefisitAnggaranAlokasi || 0))}`, align: AlignmentType.RIGHT, bold: true }
                  ]
                  : [
                    { text: String(rowNum++), align: AlignmentType.CENTER, bold: false },
                    { text: u.unit, align: AlignmentType.LEFT, bold: true },
                    { text: formatRp(u.pendidikan), align: AlignmentType.RIGHT, bold: false },
                    { text: formatRp(u.nonPendidikan), align: AlignmentType.RIGHT, bold: false },
                    { text: formatRp(u.jumlahPenerimaan), align: AlignmentType.RIGHT, bold: false },
                    { text: formatRp(u.luncuran), align: AlignmentType.RIGHT, bold: false },
                    { text: formatRp(u.sumberPembiayaan), align: AlignmentType.RIGHT, bold: true },
                    { text: formatRp(u.operasional), align: AlignmentType.RIGHT, bold: false },
                    { text: formatRp(u.modal), align: AlignmentType.RIGHT, bold: false },
                    { text: formatRp(u.totalPengeluaran), align: AlignmentType.RIGHT, bold: true },
                    { text: `${u.surplusDefisitOperasional < 0 ? '- ' : ''}${formatRp(Math.abs(u.surplusDefisitOperasional))}`, align: AlignmentType.RIGHT, bold: false },
                    { text: `${u.surplusDefisitAnggaran < 0 ? '- ' : ''}${formatRp(Math.abs(u.surplusDefisitAnggaran))}`, align: AlignmentType.RIGHT, bold: true }
                  ];

          const dRow = new DocxTableRow({
            cantSplit: true,
            height: { value: 310, rule: HeightRule.ATLEAST },
            children: cellsData.map((c, cIdx) => new DocxTableCell({
              width: { size: colWidths[cIdx], type: WidthType.DXA },
              margins: dataCellMargins,
              children: [new Paragraph({
                children: [new TextRun({ text: c.text, bold: c.bold, size: tableDataFontSize, font: 'Times New Roman' })],
                alignment: c.align,
                spacing: dataSpacing
              })],
              verticalAlign: VerticalAlign.CENTER,
              borders: cellBorders,
            }))
          });
          tableRows.push(dRow);
        });
      });

      // Grand Total row
      const grandTotalCells = isKptu
        ? [
          formatRp(displayedRekapTotals.pagu || 0),
          formatRp(displayedRekapTotals.kerjasama || 0),
          formatRp(displayedRekapTotals.jumlahKptu || 0),
          formatRp(displayedRekapTotals.operasional),
          formatRp(displayedRekapTotals.modal),
          formatRp(displayedRekapTotals.totalPengeluaran),
          `${(displayedRekapTotals.surplusDefisitOperasionalKptu || 0) < 0 ? '- ' : ''}${formatRp(Math.abs(displayedRekapTotals.surplusDefisitOperasionalKptu || 0))}`,
          `${(displayedRekapTotals.surplusDefisitAnggaranKptu || 0) < 0 ? '- ' : ''}${formatRp(Math.abs(displayedRekapTotals.surplusDefisitAnggaranKptu || 0))}`
        ]
        : isUpu
          ? [
            formatRp(displayedRekapTotals.subsidi || displayedRekapTotals.pagu || 0),
            formatRp(displayedRekapTotals.jumlahPenerimaan),
            formatRp(displayedRekapTotals.luncuran),
            formatRp(displayedRekapTotals.sumberPembiayaanUpu),
            formatRp(displayedRekapTotals.operasional),
            formatRp(displayedRekapTotals.modal),
            formatRp(displayedRekapTotals.totalPengeluaran),
            `${(displayedRekapTotals.surplusDefisitOperasionalUpu || 0) < 0 ? '- ' : ''}${formatRp(Math.abs(displayedRekapTotals.surplusDefisitOperasionalUpu || 0))}`,
            `${(displayedRekapTotals.surplusDefisitAnggaranUpu || 0) < 0 ? '- ' : ''}${formatRp(Math.abs(displayedRekapTotals.surplusDefisitAnggaranUpu || 0))}`
          ]
          : isPusdi
            ? [
              formatRp(displayedRekapTotals.jumlahPenerimaan),
              formatRp(displayedRekapTotals.luncuran),
              formatRp(displayedRekapTotals.sumberPembiayaan),
              formatRp(displayedRekapTotals.operasional),
              formatRp(displayedRekapTotals.modal),
              formatRp(displayedRekapTotals.totalPengeluaran),
              `${displayedRekapTotals.surplusDefisitOperasional < 0 ? '- ' : ''}${formatRp(Math.abs(displayedRekapTotals.surplusDefisitOperasional))}`,
              `${displayedRekapTotals.surplusDefisitAnggaran < 0 ? '- ' : ''}${formatRp(Math.abs(displayedRekapTotals.surplusDefisitAnggaran))}`
            ]
            : isFakultasAlokasi
              ? [
                formatRp(displayedRekapTotals.pendidikanAlokasi),
                formatRp(displayedRekapTotals.nonPendidikanAlokasi),
                formatRp(displayedRekapTotals.jumlahPenerimaanAlokasi),
                formatRp(displayedRekapTotals.luncuran),
                formatRp(displayedRekapTotals.sumberPembiayaanAlokasi),
                formatRp(displayedRekapTotals.operasional),
                formatRp(displayedRekapTotals.modal),
                formatRp(displayedRekapTotals.totalPengeluaran),
                `${(displayedRekapTotals.surplusDefisitOperasionalAlokasi || 0) < 0 ? '- ' : ''}${formatRp(Math.abs(displayedRekapTotals.surplusDefisitOperasionalAlokasi || 0))}`,
                `${(displayedRekapTotals.surplusDefisitAnggaranAlokasi || 0) < 0 ? '- ' : ''}${formatRp(Math.abs(displayedRekapTotals.surplusDefisitAnggaranAlokasi || 0))}`
              ]
              : [
                formatRp(displayedRekapTotals.pendidikan),
                formatRp(displayedRekapTotals.nonPendidikan),
                formatRp(displayedRekapTotals.jumlahPenerimaan),
                formatRp(displayedRekapTotals.luncuran),
                formatRp(displayedRekapTotals.sumberPembiayaan),
                formatRp(displayedRekapTotals.operasional),
                formatRp(displayedRekapTotals.modal),
                formatRp(displayedRekapTotals.totalPengeluaran),
                `${displayedRekapTotals.surplusDefisitOperasional < 0 ? '- ' : ''}${formatRp(Math.abs(displayedRekapTotals.surplusDefisitOperasional))}`,
                `${displayedRekapTotals.surplusDefisitAnggaran < 0 ? '- ' : ''}${formatRp(Math.abs(displayedRekapTotals.surplusDefisitAnggaran))}`
              ];

      const grandRow = new DocxTableRow({
        cantSplit: true,
        height: { value: 330, rule: HeightRule.ATLEAST },
        children: [
          new DocxTableCell({
            columnSpan: 2,
            width: { size: colWidths[0] + colWidths[1], type: WidthType.DXA },
            margins: dataCellMargins,
            children: [new Paragraph({
              children: [new TextRun({ text: `TOTAL KESELURUHAN (${displayedRekapTotals.totalUnits} UNIT)`, bold: true, size: tableDataFontSize, font: 'Times New Roman' })],
              alignment: AlignmentType.RIGHT,
              spacing: dataSpacing
            })],
            shading: { fill: 'BDD7EE', type: ShadingType.CLEAR },
            verticalAlign: VerticalAlign.CENTER,
            borders: cellBorders,
          }),
          ...grandTotalCells.map((val, gIdx) => new DocxTableCell({
            width: { size: colWidths[gIdx + 2], type: WidthType.DXA },
            margins: dataCellMargins,
            children: [new Paragraph({
              children: [new TextRun({ text: val, bold: true, size: tableDataFontSize, font: 'Times New Roman' })],
              alignment: AlignmentType.RIGHT,
              spacing: dataSpacing
            })],
            shading: { fill: 'BDD7EE', type: ShadingType.CLEAR },
            verticalAlign: VerticalAlign.CENTER,
            borders: cellBorders,
          }))
        ]
      });
      tableRows.push(grandRow);

      const docTable = new DocxTable({
        width: { size: 100, type: WidthType.PERCENTAGE },
        columnWidths: colWidths,
        rows: tableRows,
        borders: {
          top: borderSingle,
          bottom: borderSingle,
          left: borderSingle,
          right: borderSingle,
          insideHorizontal: borderSingle,
          insideVertical: borderSingle,
        }
      });

      const doc = new Document({
        styles: {
          default: {
            document: {
              run: {
                font: 'Times New Roman',
              },
            },
          },
        },
        sections: [{
          properties: {
            page: {
              size: {
                orientation: PageOrientation.LANDSCAPE,
              },
              margin: {
                top: 720,
                bottom: 720,
                left: 720,
                right: 720,
              },
            },
          },
          children: [
            new Paragraph({
              children: [new TextRun({ text: 'UNIVERSITAS GADJAH MADA', bold: true, size: 26, color: '0F172A', font: 'Times New Roman' })],
              alignment: AlignmentType.CENTER,
              spacing: { after: 80 },
            }),
            new Paragraph({
              children: [new TextRun({ text: formatSubtitle, bold: true, size: 20, color: '334155', font: 'Times New Roman' })],
              alignment: AlignmentType.CENTER,
              spacing: { after: 80 },
            }),
            new Paragraph({
              children: [
                new TextRun({
                  text: `Tanggal Unduh: ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}  |  Filter: ${rekapGroupFilter === 'ALL' ? 'Semua Group Unit Kerja' : rekapGroupFilter}`,
                  italics: true,
                  size: 16,
                  color: '64748B',
                  font: 'Times New Roman'
                })
              ],
              alignment: AlignmentType.CENTER,
              spacing: { after: 240 },
            }),
            docTable
          ],
        }]
      });

      const blob = await Packer.toBlob(doc);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const fileName = `Rekap_Proposal_RKAT_${formatLabel}_${tahunFilter}.docx`;
      a.download = fileName;
      a.click();
      window.URL.revokeObjectURL(url);
      toast.success(`File Word Landscape (${formatLabel}) berhasil diexport!`);
    } catch (err: any) {
      console.error('Export Word error:', err);
      toast.error('Gagal export Word: ' + err.message);
    }
  };

  // Export Excel Khusus Struktur Format PPT Proposal RKAT (Hierarki 3 Tingkat)
  const handleExportExcelPptFormat = () => {
    const aoa: any[][] = [];
    aoa.push(['UNIVERSITAS GADJAH MADA']);
    aoa.push([`FORMAT USULAN PROPOSAL RKAT TAHUN ANGGARAN ${tahunFilter}`]);
    aoa.push([`Standar Presentasi Eksekutif / Slide PPT  |  Tanggal Unduh: ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`]);
    aoa.push([]);

    aoa.push(['URAIAN PROPOSAL RKAT', 'JUMLAH DATA', 'PAGU USULAN (RP)', '% PROPORSI']);

    // 1. Bagian Penerimaan
    aoa.push([pptProposalData.penerimaan.title, '', '', '']);
    (pptProposalData.penerimaan.sections || []).forEach(sec => {
      const secPct = pptProposalData.penerimaan.totalPenerimaan > 0
        ? ((sec.subtotal / pptProposalData.penerimaan.totalPenerimaan) * 100).toFixed(1) + '%'
        : '0%';
      aoa.push([sec.title + ' (Sub Total)', sec.count > 0 ? `${sec.count} Akun` : '', sec.subtotal, secPct]);

      sec.items.forEach(item => {
        const itemPct = pptProposalData.penerimaan.totalPenerimaan > 0
          ? ((item.totalPagu / pptProposalData.penerimaan.totalPenerimaan) * 100).toFixed(1) + '%'
          : '0%';
        if (item.is_sum && item.subItems && item.subItems.length > 0) {
          aoa.push(['   ' + item.label + ' (Sub Total Pos)', item.count > 0 ? `${item.count} Akun` : '', item.totalPagu, itemPct]);
          item.subItems.forEach((sub: any) => {
            const subPct = pptProposalData.penerimaan.totalPenerimaan > 0
              ? ((sub.totalPagu / pptProposalData.penerimaan.totalPenerimaan) * 100).toFixed(1) + '%'
              : '0%';
            aoa.push(['      ↳ ' + sub.label, sub.count > 0 ? `${sub.count} Akun` : '', sub.totalPagu, subPct]);
          });
        } else {
          aoa.push(['   ' + item.label, item.count > 0 ? `${item.count} Akun` : '', item.totalPagu, itemPct]);
        }
      });
    });

    if (pptProposalData.penerimaan.lainnya.totalPagu > 0) {
      const lPct = pptProposalData.penerimaan.totalPenerimaan > 0
        ? ((pptProposalData.penerimaan.lainnya.totalPagu / pptProposalData.penerimaan.totalPenerimaan) * 100).toFixed(1) + '%'
        : '0%';
      aoa.push(['   ' + pptProposalData.penerimaan.lainnya.label, `${pptProposalData.penerimaan.lainnya.count} Akun`, pptProposalData.penerimaan.lainnya.totalPagu, lPct]);
    }

    aoa.push(['JUMLAH PENERIMAAN', '', pptProposalData.penerimaan.totalPenerimaan, '100%']);
    aoa.push([]);

    // 2. Bagian Pengeluaran
    aoa.push([pptProposalData.pengeluaran.title, '', '', '']);
    (pptProposalData.pengeluaran.sections || []).forEach(sec => {
      const secPct = pptProposalData.pengeluaran.totalPengeluaran > 0
        ? ((sec.subtotal / pptProposalData.pengeluaran.totalPengeluaran) * 100).toFixed(1) + '%'
        : '0%';
      aoa.push([sec.title + ' (Sub Total)', sec.count > 0 ? `${sec.count} Baris` : '', sec.subtotal, secPct]);

      sec.items.forEach(item => {
        const itemPct = pptProposalData.pengeluaran.totalPengeluaran > 0
          ? ((item.totalAnggaran / pptProposalData.pengeluaran.totalPengeluaran) * 100).toFixed(1) + '%'
          : '0%';
        if (item.is_sum && item.subItems && item.subItems.length > 0) {
          aoa.push(['   ' + item.label + ' (Sub Total Pos)', item.count > 0 ? `${item.count} Baris` : '', item.totalAnggaran, itemPct]);
          item.subItems.forEach((sub: any) => {
            const subPct = pptProposalData.pengeluaran.totalPengeluaran > 0
              ? ((sub.totalAnggaran / pptProposalData.pengeluaran.totalPengeluaran) * 100).toFixed(1) + '%'
              : '0%';
            aoa.push(['      ↳ ' + sub.label, sub.count > 0 ? `${sub.count} Baris` : '', sub.totalAnggaran, subPct]);
          });
        } else {
          aoa.push(['   ' + item.label, item.count > 0 ? `${item.count} Baris` : '', item.totalAnggaran, itemPct]);
        }
      });
    });

    if (pptProposalData.pengeluaran.lainnya.totalAnggaran > 0) {
      const lPct = pptProposalData.pengeluaran.totalPengeluaran > 0
        ? ((pptProposalData.pengeluaran.lainnya.totalAnggaran / pptProposalData.pengeluaran.totalPengeluaran) * 100).toFixed(1) + '%'
        : '0%';
      aoa.push(['   ' + pptProposalData.pengeluaran.lainnya.label, `${pptProposalData.pengeluaran.lainnya.count} Baris`, pptProposalData.pengeluaran.lainnya.totalAnggaran, lPct]);
    }

    aoa.push(['JUMLAH PENGELUARAN', '', pptProposalData.pengeluaran.totalPengeluaran, '100%']);
    aoa.push([]);

    // 3. Surplus / Defisit
    aoa.push([pptProposalData.surplusDefisit >= 0 ? 'SURPLUS ANGGARAN' : 'DEFISIT ANGGARAN', '', pptProposalData.surplusDefisit, '']);

    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [
      { wch: 55 },
      { wch: 16 },
      { wch: 28 },
      { wch: 16 }
    ];

    // Format number
    for (let r = 4; r < aoa.length; r++) {
      const cellRef = XLSX.utils.encode_cell({ r, c: 2 });
      if (ws[cellRef] && typeof ws[cellRef].v === 'number') {
        ws[cellRef].z = '#,##0';
      }
    }

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Format_PPT_Proposal_RKAT');
    XLSX.writeFile(wb, `Format_PPT_Proposal_RKAT_${tahunFilter}.xlsx`);
    toast.success('File Excel Format Slide PPT Proposal RKAT berhasil diexport!');
  };

  // Export Excel Khusus Tab Tabel Rincian Data (Menggunakan ExcelJS: Desain Elegan, Berwarna, Zebra Row, Format Angka Currency, Double Border Total)
  const handleExportExcelDetail = async () => {
    const hasBelanja = allDetailRows.length > 0;
    const hasPenerimaan = allDetailPenerimaanRows.length > 0;

    if (!hasBelanja && !hasPenerimaan) {
      return toast.error('Tidak ada data rincian untuk diexport');
    }

    try {
      const wb = new ExcelJS.Workbook();
      wb.creator = 'Universitas Gadjah Mada';
      wb.lastModifiedBy = 'RKAT Online';
      wb.created = new Date();

      const filterParts: string[] = [
        `Tanggal Unduh: ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`,
        `Tahun: ${tahunFilter === 'ALL' ? 'Semua Tahun' : `TA ${tahunFilter}`}`,
        `Unit: ${unitFilter === 'ALL' ? 'Semua Unit Kerja' : unitFilter}`
      ];
      if (kategoriFilter !== 'ALL') filterParts.push(`Group Belanja: ${kategoriFilter}`);
      if (search) filterParts.push(`Pencarian: "${search}"`);
      const filterSummary = filterParts.join('  |  ');

      // Helper styling banner
      const applyBanner = (ws: ExcelJS.Worksheet, title: string, countText: string) => {
        const titleRow = ws.addRow(['UNIVERSITAS GADJAH MADA']);
        titleRow.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FF0F172A' } };

        const subTitleRow = ws.addRow([title]);
        subTitleRow.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF334155' } };

        const infoRow = ws.addRow([`${filterSummary}  |  Total: ${countText}`]);
        infoRow.font = { name: 'Calibri', size: 9, italic: true, color: { argb: 'FF64748B' } };

        ws.addRow([]); // Blank spacer
      };

      const styleHeaderRow = (headerRow: ExcelJS.Row, bgArgb: string) => {
        headerRow.height = 28;
        headerRow.eachCell((cell) => {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: bgArgb }
          };
          cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
          cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
          cell.border = {
            top: { style: 'thin', color: { argb: 'FF94A3B8' } },
            left: { style: 'thin', color: { argb: 'FF94A3B8' } },
            bottom: { style: 'thin', color: { argb: 'FF94A3B8' } },
            right: { style: 'thin', color: { argb: 'FF94A3B8' } }
          };
        });
      };

      // 1. Sheet Rincian Belanja
      const createBelanjaSheet = () => {
        const ws = wb.addWorksheet('Rincian_Belanja', { views: [{ showGridLines: true }] });
        applyBanner(
          ws,
          `RINCIAN DATA USULAN BELANJA RKA - FORMAT ${activeTabObj?.label || 'PROPOSAL RKAT'}`,
          `${allDetailRows.length.toLocaleString('id-ID')} Baris Data`
        );

        const headers = [
          'NO',
          'UNIT KERJA',
          'KODE / NAMA AKUN',
          'KLASIFIKASI / GROUP FORMAT',
          'PROGRAM',
          'KEGIATAN',
          'LINGKUP KEGIATAN',
          'URAIAN BELANJA',
          'PRIORITAS',
          'TAHUN',
          'PAGU ANGGARAN (RP)'
        ];

        const headerRow = ws.addRow(headers);
        styleHeaderRow(headerRow, 'FF1E293B'); // Dark Slate Navy

        let totalPaguBelanja = 0;
        allDetailRows.forEach((r, idx) => {
          const pagu = Number(r.anggaran) || 0;
          totalPaguBelanja += pagu;
          const classification = getRowClassification(r, modeLaporan) || '-';
          const namaAkun = (r.akun_detail || r.nama_akun || r.akun || '-').trim();

          const dataRow = ws.addRow([
            idx + 1,
            r.unit || '-',
            namaAkun,
            classification,
            r.program || '-',
            r.kegiatan || '-',
            r.lingkup_kegiatan || '-',
            r.uraian_belanja || '-',
            r.prioritas || '-',
            r.tahun_anggaran || tahunFilter || '-',
            pagu
          ]);

          dataRow.height = 20;
          const isZebra = idx % 2 === 1;
          dataRow.eachCell((cell, colIndex) => {
            cell.font = { name: 'Calibri', size: 9.5 };
            if (isZebra) {
              cell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FFF8FAFC' }
              };
            }
            cell.border = {
              top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
              left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
              bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
              right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
            };

            if (colIndex === 1) {
              cell.alignment = { horizontal: 'center', vertical: 'middle' };
            } else if (colIndex === 2) {
              cell.alignment = { horizontal: 'left', vertical: 'middle' };
              cell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FF0F172A' } };
            } else if (colIndex === 9 || colIndex === 10) {
              cell.alignment = { horizontal: 'center', vertical: 'middle' };
            } else if (colIndex === 11) {
              cell.alignment = { horizontal: 'right', vertical: 'middle' };
              cell.numFmt = '#,##0';
              cell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FF0F172A' } };
            } else {
              cell.alignment = { horizontal: 'left', vertical: 'middle' };
            }
          });
        });

        // Total Row Belanja
        const totalRow = ws.addRow([
          '',
          'TOTAL KESELURUHAN BELANJA',
          '',
          '',
          '',
          '',
          '',
          `TOTAL (${allDetailRows.length.toLocaleString('id-ID')} BARIS DATA)`,
          '',
          '',
          totalPaguBelanja
        ]);
        totalRow.height = 26;
        totalRow.eachCell((cell, colIndex) => {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFE2E8F0' }
          };
          cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FF0F172A' } };
          cell.border = {
            top: { style: 'medium', color: { argb: 'FF64748B' } },
            bottom: { style: 'double', color: { argb: 'FF0F172A' } },
            left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
            right: { style: 'thin', color: { argb: 'FFCBD5E1' } }
          };
          if (colIndex === 11) {
            cell.alignment = { horizontal: 'right', vertical: 'middle' };
            cell.numFmt = '#,##0';
          } else {
            cell.alignment = { horizontal: colIndex === 8 ? 'right' : 'left', vertical: 'middle' };
          }
        });

        ws.columns = [
          { width: 6 },  // NO
          { width: 35 }, // UNIT KERJA
          { width: 30 }, // KODE / NAMA AKUN
          { width: 28 }, // KLASIFIKASI / GROUP FORMAT
          { width: 25 }, // PROGRAM
          { width: 30 }, // KEGIATAN
          { width: 25 }, // LINGKUP KEGIATAN
          { width: 45 }, // URAIAN BELANJA
          { width: 14 }, // PRIORITAS
          { width: 10 }, // TAHUN
          { width: 24 }  // PAGU ANGGARAN (RP)
        ];
      };

      // 2. Sheet Rincian Penerimaan
      const createPenerimaanSheet = () => {
        const ws = wb.addWorksheet('Rincian_Penerimaan', { views: [{ showGridLines: true }] });
        applyBanner(
          ws,
          'RINCIAN DATA USULAN PENERIMAAN / PENDAPATAN RKA',
          `${allDetailPenerimaanRows.length.toLocaleString('id-ID')} Baris Data`
        );

        const headers = [
          'NO',
          'UNIT KERJA',
          'KODE / NAMA AKUN',
          'KELOMPOK PENERIMAAN',
          'KETERANGAN / RINCIAN',
          'VOLUME',
          'TARIF (RP)',
          'SUMBER DANA',
          '% ALOKASI UNIT',
          'STATUS',
          'TAHUN',
          'PAGU PENERIMAAN (RP)'
        ];

        const headerRow = ws.addRow(headers);
        styleHeaderRow(headerRow, 'FF065F46'); // Deep Emerald Green

        let totalPaguPenerimaan = 0;
        allDetailPenerimaanRows.forEach((r, idx) => {
          const pagu = Number(r.renterima_pagu) || 0;
          const tarif = Number(r.renterima_tarif) || 0;
          const vol = Number(r.renterima_volume) || 0;
          totalPaguPenerimaan += pagu;

          const rowProp = r.prop_alokasi_prosentase_unit ?? r.propAlokasiProsentaseUnit;
          let propStr = '-';
          if (rowProp !== undefined && rowProp !== null && rowProp !== '') {
            propStr = String(rowProp).includes('%') ? String(rowProp) : `${rowProp}%`;
          }

          const dataRow = ws.addRow([
            idx + 1,
            r.unit_kerja || '-',
            r.nama_akun_penerimaan || r.akun || '-',
            r.kelompok_penerimaan || r.format_proposal || '-',
            r.keterangan || '-',
            vol,
            tarif,
            r.sumber_dana || 'Dana Masyarakat',
            propStr,
            r.status || 'Aktif',
            r.tahun || tahunFilter || '-',
            pagu
          ]);

          dataRow.height = 20;
          const isZebra = idx % 2 === 1;
          dataRow.eachCell((cell, colIndex) => {
            cell.font = { name: 'Calibri', size: 9.5 };
            if (isZebra) {
              cell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FFF0FDF4' }
              };
            }
            cell.border = {
              top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
              left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
              bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
              right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
            };

            if (colIndex === 1) {
              cell.alignment = { horizontal: 'center', vertical: 'middle' };
            } else if (colIndex === 2) {
              cell.alignment = { horizontal: 'left', vertical: 'middle' };
              cell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FF065F46' } };
            } else if (colIndex === 6 || colIndex === 7) {
              cell.alignment = { horizontal: 'right', vertical: 'middle' };
              cell.numFmt = '#,##0';
            } else if (colIndex === 9 || colIndex === 10 || colIndex === 11) {
              cell.alignment = { horizontal: 'center', vertical: 'middle' };
            } else if (colIndex === 12) {
              cell.alignment = { horizontal: 'right', vertical: 'middle' };
              cell.numFmt = '#,##0';
              cell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FF065F46' } };
            } else {
              cell.alignment = { horizontal: 'left', vertical: 'middle' };
            }
          });
        });

        // Total Row Penerimaan
        const totalRow = ws.addRow([
          '',
          'TOTAL KESELURUHAN PENERIMAAN',
          '',
          '',
          '',
          '',
          '',
          '',
          `TOTAL (${allDetailPenerimaanRows.length.toLocaleString('id-ID')} BARIS DATA)`,
          '',
          '',
          totalPaguPenerimaan
        ]);
        totalRow.height = 26;
        totalRow.eachCell((cell, colIndex) => {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFD1FAE5' }
          };
          cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FF065F46' } };
          cell.border = {
            top: { style: 'medium', color: { argb: 'FF059669' } },
            bottom: { style: 'double', color: { argb: 'FF065F46' } },
            left: { style: 'thin', color: { argb: 'FFA7F3D0' } },
            right: { style: 'thin', color: { argb: 'FFA7F3D0' } }
          };
          if (colIndex === 12) {
            cell.alignment = { horizontal: 'right', vertical: 'middle' };
            cell.numFmt = '#,##0';
          } else {
            cell.alignment = { horizontal: colIndex === 9 ? 'right' : 'left', vertical: 'middle' };
          }
        });

        ws.columns = [
          { width: 6 },  // NO
          { width: 35 }, // UNIT KERJA
          { width: 30 }, // KODE / NAMA AKUN
          { width: 28 }, // KELOMPOK PENERIMAAN
          { width: 40 }, // KETERANGAN / RINCIAN
          { width: 14 }, // VOLUME
          { width: 18 }, // TARIF
          { width: 22 }, // SUMBER DANA
          { width: 16 }, // % ALOKASI
          { width: 12 }, // STATUS
          { width: 10 }, // TAHUN
          { width: 24 }  // PAGU PENERIMAAN (RP)
        ];
      };

      // Buat sheets dengan urutan sesuai subtab yang aktif
      if (activeDetailSubtab === 'penerimaan') {
        if (hasPenerimaan) createPenerimaanSheet();
        if (hasBelanja) createBelanjaSheet();
      } else {
        if (hasBelanja) createBelanjaSheet();
        if (hasPenerimaan) createPenerimaanSheet();
      }

      // Download file
      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const subtabTag = activeDetailSubtab === 'penerimaan' ? 'Penerimaan' : 'Belanja';
      const unitTag = unitFilter !== 'ALL' ? `_${unitFilter.replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 20)}` : '';
      const catTag = kategoriFilter !== 'ALL' ? `_${kategoriFilter.replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 20)}` : '';
      a.download = `Rincian_Data_RKA_${subtabTag}_TA${tahunFilter}${unitTag}${catTag}.xlsx`;
      a.click();
      window.URL.revokeObjectURL(url);
      const countExported = activeDetailSubtab === 'penerimaan' ? allDetailPenerimaanRows.length : allDetailRows.length;
      toast.success(`File Excel Rincian Data (${countExported.toLocaleString('id-ID')} baris) berhasil diexport!`);
    } catch (err: any) {
      console.error('Export Excel detail error:', err);
      toast.error('Gagal export Excel rincian data: ' + err.message);
    }
  };

  // Export Excel (Switchable based on active view)
  const handleExportExcel = () => {
    if (activeViewTab === 'rekap_unit' || activeViewTab === 'sarpras') {
      return handleExportExcelUnitRekap();
    }
    if (activeViewTab === 'detail') {
      return handleExportExcelDetail();
    }
    if (modeLaporan === 'proposal rkat' && summaryStyle === 'ppt') {
      return handleExportExcelPptFormat();
    }
    if (groupedData.length === 0) return toast.error('Tidak ada data untuk di-export');

    const flatRows: any[] = [];
    groupedData.forEach(g => {
      g.rows.forEach(r => {
        flatRows.push({
          'Kategori Format Laporan': g.label,
          'Unit Kerja': r.unit,
          'Tahun': r.tahun_anggaran,
          'Program': r.program,
          'Kegiatan': r.kegiatan,
          'Lingkup Kegiatan': r.lingkup_kegiatan,
          'Uraian Belanja': r.uraian_belanja,
          'Akun Detail': r.akun_detail,
          'Pagu Anggaran (Rp)': Number(r.anggaran) || 0
        });
      });
    });

    const ws = XLSX.utils.json_to_sheet(flatRows);
    const wb = XLSX.utils.book_new();
    const curTab = availableTabs.find(t => t.id === modeLaporan);
    const sheetName = (curTab?.label || 'Rekap').replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 30);
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
    XLSX.writeFile(wb, `Rekap_RKA_${sheetName}_${tahunFilter}.xlsx`);
    toast.success('File Excel rekapitulasi berhasil diexport!');
  };

  const activeTabObj = availableTabs.find(t => t.id === modeLaporan) || availableTabs[0];
  const isKemen = modeLaporan === 'laporan_kementerian' || modeLaporan === 'RKA Kementrian' || modeLaporan.toLowerCase().includes('kementr') || modeLaporan.toLowerCase().includes('kementer');

  // Komputasi Struktur & Nilai Lampiran RKA Kementerian (Hierarkis sesuai template excel)
  const lampiranRkaData: LampiranRkaResult | null = useMemo(() => {
    if (!isKemen) return null;
    const penyesuaianBelanja = (sertakanPenyesuaian && penyesuaianData.list)
      ? penyesuaianData.list.filter(p => {
        if (p.modul !== 'pengeluaran') return false;
        const tgt = (p.target_laporan || 'semua').toLowerCase();
        const txt = `${p.uraian || ''} ${p.keterangan || ''} ${p.nama_akun || ''}`.toLowerCase();
        const isIkdAdj = txt.includes('ikd') || txt.includes('ibk') || txt.includes('insentif kinerja');
        const is52808Adj = txt.includes('52808') || txt.includes('applied research grant') || txt.includes('publikasi jurnal');
        return tgt === '' || tgt === 'semua' || tgt === 'laporan_kementerian' || tgt.includes('kement') || isIkdAdj || is52808Adj;
      })
      : [];
    return computeLampiranRka(dataList, getRowClassification, penyesuaianBelanja, rulesList);
  }, [isKemen, dataList, sertakanPenyesuaian, penyesuaianData, rulesList]);

  const [t2ExportSignal, setT2ExportSignal] = useState(0);
  const [t2ExportWordSignal, setT2ExportWordSignal] = useState(0);
  const [t2SelectedExcelSheets, setT2SelectedExcelSheets] = useState<string[] | undefined>(undefined);
  const [showEfisiensiModal, setShowEfisiensiModal] = useState(false);
  const [versiSelectorKey, setVersiSelectorKey] = useState(0);
  const [kemenVersions, setKemenVersions] = useState<{ kode_versi: string; nama_versi: string }[]>([]);

  // State Modal Pengaturan Export Excel (Pilih Sheet & Versi Pembanding Selisih)
  const PROPOSAL_EXCEL_SHEETS = [
    'RKAT Penerimaan',
    'RKAT Pengeluaran',
    'Ringkasan Usulan',
    'Khusus Fakultas',
    'Khusus Fakultas (Alokasi)',
    'Khusus PUSDI',
    'Khusus UPU',
    'Khusus KPTU',
    'Tujuan, Sasaran dan Program',
  ];
  const [showRekapWordModal, setShowRekapWordModal] = useState(false);
  const [selectedWordSections, setSelectedWordSections] = useState<RekapWordSectionKey[]>(
    REKAP_WORD_SECTION_OPTIONS.map(o => o.key)
  );
  const [isExportingRekapWord, setIsExportingRekapWord] = useState(false);

  const openRekapWordModal = () => {
    setSelectedWordSections(REKAP_WORD_SECTION_OPTIONS.map(o => o.key));
    setShowRekapWordModal(true);
  };

  const handleConfirmRekapWordExport = async () => {
    if (selectedWordSections.length === 0) {
      toast.error('Pilih minimal 1 bagian untuk diunduh.');
      return;
    }
    setIsExportingRekapWord(true);
    setShowRekapWordModal(false);
    const toastId = toast.loading(`Menyusun Dokumen Word (${selectedWordSections.length} Bagian)...`);
    try {
      await exportRekapGroupWordMultiSection({
        selectedSections: selectedWordSections,
        groupedByOrg,
        dataList,
        tahunFilter,
        versiFilter,
        unitFilter,
        formatRp,
      });
      toast.success(`Dokumen Word (${selectedWordSections.length} Bagian) berhasil diexport!`, { id: toastId });
    } catch (err: any) {
      console.error('Export Word multi-section error:', err);
      toast.error('Gagal export Word: ' + (err?.message || 'Terjadi kesalahan'), { id: toastId });
    } finally {
      setIsExportingRekapWord(false);
    }
  };
  const KEMEN_EXCEL_SHEETS = [
    '1. Pengesahan',
    '2. Kinerja',
    '3. Ringkasan Biaya',
    '4. Ringkasan Sumber Pembiayaan',
    '5. Rincian Biaya',
    '6. Rincian Sumber Pembiayaan',
    '7. Sarpras',
    '8. Kajian Risiko',
    '9. RKT',
    '10. Lampiran RKA',
    'RKAT Penerimaan',
    'RKAT Pengeluaran',
  ];
  const [showExcelExportModal, setShowExcelExportModal] = useState(false);
  const [excelExportMode, setExcelExportMode] = useState<'proposal' | 'kemen'>('proposal');
  const [excelExportVersions, setExcelExportVersions] = useState<{ kode_versi: string; nama_versi: string }[]>([]);
  const [excelSelectedSheets, setExcelSelectedSheets] = useState<string[]>(PROPOSAL_EXCEL_SHEETS);
  const [excelCompareVersions, setExcelCompareVersions] = useState<string[]>([]);
  const [excelDiffBaseVersi, setExcelDiffBaseVersi] = useState<string>('v1');
  const excelExportConfigRef = React.useRef<{
    includePenerimaan?: boolean;
    includePengeluaran?: boolean;
    compareVersiCodes?: string[];
    diffBaseVersi?: string;
  }>({});
  // Cache sementara di memori browser untuk pagu versi pembanding (hemat Disk IO Supabase & 5-10x lebih cepat)
  const versionPaguCacheRef = React.useRef<Map<string, Map<string, number>>>(new Map());

  const openExcelExportModal = async (mode: 'proposal' | 'kemen') => {
    setExcelExportMode(mode);
    setExcelSelectedSheets(mode === 'kemen' ? [...KEMEN_EXCEL_SHEETS] : [...PROPOSAL_EXCEL_SHEETS]);
    setShowExcelExportModal(true);
    try {
      const res = await fetch(`/api/rka/versi?tahun=${encodeURIComponent(tahunFilter)}`);
      const json = await res.json();
      if (json.success && Array.isArray(json.data) && json.data.length > 0) {
        const list = json.data.map((v: any) => ({
          kode_versi: String(v.kode_versi),
          nama_versi: String(v.nama_versi || v.kode_versi),
        }));
        setExcelExportVersions(list);
        const allCodes = list.map((v: any) => v.kode_versi);
        setExcelCompareVersions(allCodes);
        const activeIdx = allCodes.findIndex((c: string) => c.toLowerCase() === versiFilter.toLowerCase());
        const defaultBase =
          activeIdx > 0 ? allCodes[activeIdx - 1] : (allCodes.find((c: string) => c.toLowerCase() !== versiFilter.toLowerCase()) || allCodes[0] || 'v1');
        setExcelDiffBaseVersi(defaultBase);
      }
    } catch { }
  };

  const handleConfirmExcelExport = async () => {
    if (excelSelectedSheets.length === 0) {
      toast.error('Pilih minimal 1 sheet untuk diunduh.');
      return;
    }
    const activeLower = versiFilter.toLowerCase();
    const compareList = Array.from(
      new Set([
        ...excelCompareVersions,
        ...(excelExportVersions.some(v => v.kode_versi.toLowerCase() === activeLower) ? [versiFilter] : []),
      ])
    );
    const chosenBase = compareList.includes(excelDiffBaseVersi)
      ? excelDiffBaseVersi
      : (compareList.find(c => c.toLowerCase() !== activeLower) || compareList[0] || 'v1');

    excelExportConfigRef.current = {
      includePenerimaan: excelSelectedSheets.includes('RKAT Penerimaan'),
      includePengeluaran: excelSelectedSheets.includes('RKAT Pengeluaran'),
      compareVersiCodes: compareList,
      diffBaseVersi: chosenBase,
    };
    setShowExcelExportModal(false);

    if (excelExportMode === 'kemen') {
      setT2SelectedExcelSheets([...excelSelectedSheets]);
      ensureTemplate2Tab();
      setT2ExportSignal((prev) => prev + 1);
    } else {
      await handleExportKertasKerjaLengkap({
        selectedSheets: excelSelectedSheets,
        compareVersiCodes: compareList,
        diffBaseVersi: chosenBase,
      });
    }
  };

  const handleOpenEfisiensiModal = async () => {
    setShowEfisiensiModal(true);
    try {
      const res = await fetch(`/api/rka/versi?tahun=${encodeURIComponent(tahunFilter)}`);
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setKemenVersions(json.data);
      }
    } catch (e) { }
  };

  const ensureTemplate2Tab = () => {
    const t2Tabs = [
      't2_pengesahan',
      't2_ringkasan_biaya',
      't2_ringkasan_sumber',
      't2_rincian_biaya',
      't2_rincian_sumber',
      'template2',
    ];
    if (!t2Tabs.includes(activeViewTab)) {
      setActiveViewTab('t2_pengesahan');
    }
  };

  const handleTriggerTemplate2Export = () => {
    openExcelExportModal('kemen');
  };

  const handleTriggerTemplate2WordExport = () => {
    ensureTemplate2Tab();
    setT2ExportWordSignal((prev) => prev + 1);
  };

  // Handle Export Excel Baku Lampiran RKA Kementerian
  const handleExportLampiranRka = () => {
    if (!lampiranRkaData) return;
    const excelRows = lampiranRkaData.items.map(it => ({
      'No.': it.no || '',
      'Kegiatan/Sub  Kegiatan/Belanja/Detil Belanja': it.uraian,
      'Volume': it.volume !== null && it.volume !== undefined ? it.volume : '',
      'Satuan': it.satuan || '',
      'Harga Satuan': it.tarif !== null && it.tarif !== undefined ? it.tarif : '',
      'Jumlah Biaya': it.totalPagu > 0 ? it.totalPagu : (it.targetBiaya !== null ? it.targetBiaya : 0)
    }));

    const ws = XLSX.utils.json_to_sheet(excelRows);
    ws['!cols'] = [
      { wch: 8 },
      { wch: 60 },
      { wch: 10 },
      { wch: 12 },
      { wch: 18 },
      { wch: 22 }
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    XLSX.writeFile(wb, `Lampiran_RKA_Kementerian_${tahunFilter}_${versiFilter.toUpperCase()}.xlsx`);
    toast.success('File Excel Lampiran RKA Kementerian berhasil diexport!');
  };

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-300">

      {/* HEADER UTAMA (SERAGAM DENGAN RKA PENGELUARAN & RULES) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-gray-200/80 pb-4">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shadow-2xs shrink-0">
            <Layers size={22} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-black text-gray-900 tracking-tight">
                Rekapitulasi {activeTabObj?.label || 'Format Laporan'}
              </h1>
              <Badge variant="outline" className="bg-indigo-50 text-indigo-700 border-indigo-200 text-[10px] font-bold uppercase">
                REKAP RKA
              </Badge>
              <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200 text-[10px] font-bold uppercase font-mono">
                {versiFilter.toUpperCase()}
              </Badge>
            </div>
            <p className="text-xs text-gray-500 font-medium">
              Akumulasi Pagu Anggaran &amp; Realisasi Belanja RKAT Berdasarkan Format Pelaporan Resmi
            </p>
          </div>
        </div>

        {/* Action Buttons Top Bar */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Bantuan '?' Saja */}
          <RkaHelpModal currentPage="laporan" />

          {/* Selector Versi Anggaran Multi-Version */}
          <VersiAnggaranSelector
            key={versiSelectorKey}
            selectedVersi={versiFilter}
            onSelectVersi={setVersiFilter}
            tahun={tahunFilter}
            modul="all"
          />

          {/* Tombol Simulasi Efisiensi Per Akun & Kloning Versi Baru (Berlaku untuk RKA Kementerian & Proposal RKAT tanpa ubah versi sumber) */}
          <button
            type="button"
            onClick={handleOpenEfisiensiModal}
            className="h-9 px-3 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer bg-amber-600 hover:bg-amber-700 text-white shadow-xs"
            title="Simulasi Efisiensi Per Akun (%) & Kloning ke Versi Baru (misal v4)"
          >
            <Scissors size={14} />
            <span>Simulasi Efisiensi</span>
          </button>

          {/* Toggle Sertakan Penyesuaian Anggaran */}
          <button
            type="button"
            onClick={() => {
              setSertakanPenyesuaian(!sertakanPenyesuaian);
              toast.success(!sertakanPenyesuaian ? 'Penyesuaian anggaran disertakan' : 'Penyesuaian anggaran dinonaktifkan');
            }}
            className={`h-9 px-3 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer border ${sertakanPenyesuaian
              ? 'bg-blue-50 border-blue-300 text-blue-800 shadow-2xs'
              : 'bg-white border-gray-300 text-gray-600 hover:bg-gray-50'
              }`}
            title="Sertakan mutasi penyesuaian anggaran di laporan"
          >
            <Edit3 size={13} className={sertakanPenyesuaian ? 'text-blue-600' : 'text-gray-400'} />
            <span>Penyesuaian: {sertakanPenyesuaian ? 'Aktif' : 'Off'}</span>
            {penyesuaianData.list.length > 0 && (
              <span className="w-4 h-4 rounded-full bg-blue-600 text-white text-[9px] flex items-center justify-center font-bold">
                {penyesuaianData.list.length}
              </span>
            )}
          </button>

          {/* Tombol Jalankan Rule Engine */}
          <Button
            size="sm"
            onClick={handleRunRuleEngine}
            disabled={isRunningEngine || loading}
            className="h-9 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white text-xs font-black gap-1.5 shadow-sm cursor-pointer active:scale-95 disabled:opacity-50"
          >
            {isRunningEngine ? <RefreshCw className="animate-spin" size={14} /> : <Wand2 size={14} />}
            <span>{isRunningEngine ? 'Memetakan Data...' : 'Jalankan Rule Engine'}</span>
          </Button>

          {/* Tombol Bersihkan Riwayat Klasifikasi */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleCleanOldClassifications}
            disabled={loading || isRunningEngine}
            className="h-9 rounded-xl border-amber-200 bg-amber-50/60 text-amber-800 hover:bg-amber-100 text-xs font-bold gap-1.5 shadow-2xs cursor-pointer"
            title="Bersihkan penandaan lama yang aturannya sudah dihapus"
          >
            <RotateCcw size={14} className="text-amber-600" />
            <span>Bersihkan Riwayat</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={fetchData}
            disabled={loading}
            className="h-9 w-9 p-0 rounded-xl border-gray-300 text-gray-600 hover:bg-gray-50 shadow-2xs"
            title="Refresh Data"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </Button>
        </div>
      </div>

      {/* KPI METRIC CARDS (FOKUS TOTAL PENERIMAAN, PENGELUARAN & SURPLUS/DEFISIT) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">

        {/* Card 1: Total Usulan Penerimaan */}
        <Card className="rounded-2xl shadow-xs border-emerald-200 bg-gradient-to-b from-white to-emerald-50/40">
          <CardContent className="p-5 space-y-2">
            <span className="text-[10px] font-bold uppercase tracking-wider block flex items-center justify-between text-emerald-700">
              <span className="flex items-center gap-1">
                <Wallet size={13} />
                <span>Usulan Penerimaan</span>
              </span>
              <Badge variant="outline" className="bg-emerald-100/60 text-emerald-800 border-emerald-300 text-[9px] font-mono font-bold">
                PENDAPATAN
              </Badge>
            </span>
            <div className="text-xl sm:text-2xl font-black font-mono text-emerald-950">
              Rp {formatRp(unitRekapTotals.grandTotalPenerimaan)}
            </div>
            {sertakanPenyesuaian && penyesuaianData.totalPenyesuaianPenerimaan !== 0 && (
              <div className="flex items-center justify-between text-[10px] font-bold text-emerald-800 bg-emerald-100/70 px-2 py-0.5 rounded-md">
                <span>Penyesuaian:</span>
                <span className="font-mono">
                  {penyesuaianData.totalPenyesuaianPenerimaan >= 0 ? '+' : ''}Rp {formatRp(penyesuaianData.totalPenyesuaianPenerimaan)}
                </span>
              </div>
            )}
            <div className="text-xs font-semibold flex items-center justify-between pt-1 border-t border-emerald-200/60 text-emerald-800">
              <span>{grandTotalPenerimaan.totalItems.toLocaleString('id-ID')} Rincian Akun</span>
              <span className="text-[10px] font-mono font-bold">Pagu Penerimaan</span>
            </div>
          </CardContent>
        </Card>

        {/* Card 2: Total Usulan Belanja */}
        <Card className="rounded-2xl shadow-xs border-indigo-200 bg-gradient-to-b from-white to-indigo-50/40">
          <CardContent className="p-5 space-y-2">
            <span className="text-[10px] font-bold uppercase tracking-wider block flex items-center justify-between text-indigo-700">
              <span className="flex items-center gap-1">
                <FileSpreadsheet size={13} />
                <span>Usulan Belanja</span>
              </span>
              <Badge variant="outline" className="bg-indigo-100/60 text-indigo-800 border-indigo-300 text-[9px] font-mono font-bold">
                PENGELUARAN
              </Badge>
            </span>
            <div className="text-xl sm:text-2xl font-black font-mono text-indigo-950">
              Rp {formatRp(unitRekapTotals.grandTotalPengeluaran)}
            </div>
            {sertakanPenyesuaian && penyesuaianData.totalPenyesuaianPengeluaran !== 0 && (
              <div className="flex items-center justify-between text-[10px] font-bold text-indigo-800 bg-indigo-100/70 px-2 py-0.5 rounded-md">
                <span>Penyesuaian:</span>
                <span className="font-mono">
                  {penyesuaianData.totalPenyesuaianPengeluaran >= 0 ? '+' : ''}Rp {formatRp(penyesuaianData.totalPenyesuaianPengeluaran)}
                </span>
              </div>
            )}
            <div className="text-xs font-semibold flex items-center justify-between pt-1 border-t border-indigo-200/60 text-indigo-800">
              <span>{grandTotal.totalItems.toLocaleString('id-ID')} Rincian Belanja</span>
              <span className="text-[10px] font-mono font-bold">Pagu Belanja</span>
            </div>
          </CardContent>
        </Card>

        {/* Card 3: Posisi Surplus / Defisit Anggaran Riil */}
        <Card className={`rounded-2xl shadow-xs border ${unitRekapTotals.grandTotalSurplusDefisit >= 0
          ? 'border-teal-200 bg-gradient-to-b from-white to-teal-50/40'
          : 'border-rose-200 bg-gradient-to-b from-white to-rose-50/40'
          }`}>
          <CardContent className="p-5 space-y-2">
            <span className="text-[10px] font-bold uppercase tracking-wider block flex items-center justify-between">
              <span className={`flex items-center gap-1 ${unitRekapTotals.grandTotalSurplusDefisit >= 0 ? 'text-teal-700' : 'text-rose-700'
                }`}>
                {unitRekapTotals.grandTotalSurplusDefisit >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                <span>Surplus / (Defisit)</span>
              </span>
              <Badge
                variant="outline"
                className={`text-[9px] font-mono font-bold ${unitRekapTotals.grandTotalSurplusDefisit >= 0
                  ? 'bg-teal-100 text-teal-800 border-teal-300'
                  : 'bg-rose-100 text-rose-800 border-rose-300'
                  }`}
              >
                {unitRekapTotals.grandTotalSurplusDefisit >= 0 ? 'SURPLUS' : 'DEFISIT'}
              </Badge>
            </span>
            <div className={`text-xl sm:text-2xl font-black font-mono ${unitRekapTotals.grandTotalSurplusDefisit >= 0 ? 'text-teal-950' : 'text-rose-950'
              }`}>
              {unitRekapTotals.grandTotalSurplusDefisit < 0 && '- '}Rp {formatRp(Math.abs(unitRekapTotals.grandTotalSurplusDefisit))}
            </div>
            <div className={`text-xs font-semibold flex items-center justify-between pt-1 border-t ${unitRekapTotals.grandTotalSurplusDefisit >= 0 ? 'border-teal-200/60 text-teal-800' : 'border-rose-200/60 text-rose-800'
              }`}>
              <span>Penerimaan vs Pengeluaran</span>
              <span className="text-[10px] font-mono font-bold">Posisi Kas</span>
            </div>
          </CardContent>
        </Card>

        {/* Card 4: Format Laporan & Unit Terdaftar */}
        <Card className="rounded-2xl border-gray-200/80 shadow-xs">
          <CardContent className="p-5 space-y-2">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block flex items-center justify-between">
              <span>Unit Kerja &amp; Format</span>
              <Badge variant="outline" className="text-[9px] font-mono font-bold bg-gray-50">
                TA {tahunFilter}
              </Badge>
            </span>
            <div className="text-xl sm:text-2xl font-black text-gray-900 font-mono flex items-center gap-1.5">
              <span>{unitRekapData.length}</span>
              <span className="text-xs font-semibold text-gray-500 font-sans">Unit Kerja</span>
            </div>
            <div className="text-xs text-gray-500 font-semibold flex items-center justify-between pt-1 border-t border-gray-100">
              <span className="truncate max-w-[140px]">{activeTabObj?.label || 'Proposal RKAT'}</span>
              <span className="text-indigo-600 font-medium">Siap Dilaporkan</span>
            </div>
          </CardContent>
        </Card>

      </div>

      {/* FILTER CONTROL SECTION (SERAGAM DENGAN MODUL LAIN) */}
      <Card className="rounded-2xl border-gray-200/80 shadow-xs">
        <CardContent className="p-4 sm:p-5 space-y-4">

          {/* Baris 1: Mode Switcher Tab Laporan Dinamis */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pb-3 border-b border-gray-100">
            <div className="flex items-center gap-1.5 bg-gray-100 p-1.5 rounded-xl border border-gray-200 overflow-x-auto max-w-full">
              {availableTabs.map((tab) => {
                const isActive = modeLaporan === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setModeLaporan(tab.id)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${isActive
                      ? 'bg-indigo-600 text-white shadow-xs font-black'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200/60'
                      }`}
                  >
                    <span>{tab.icon}</span>
                    <span>{tab.label}</span>
                    <span className={`ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-mono ${isActive ? 'bg-white/20 text-white font-black' : 'bg-gray-200 text-gray-700 font-bold'
                      }`}>
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Baris 2: Pilihan Tampilan Tabel (Seragam dengan Menu Lain) */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pb-3 border-b border-gray-100">
            <div className="flex flex-wrap gap-1 bg-gray-100 p-1 rounded-xl w-max border border-gray-200">
              {isKemen ? (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveViewTab('t2_pengesahan')}
                    className={`px-3 py-2 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${activeViewTab === 't2_pengesahan' || activeViewTab === 'template2'
                      ? 'bg-white text-gray-900 shadow-xs font-black'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200/60'
                      }`}
                  >
                    <FileText size={14} className="text-indigo-600" />
                    <span>1. Pengesahan</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveViewTab('t2_kinerja')}
                    className={`px-3 py-2 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${activeViewTab === 't2_kinerja'
                      ? 'bg-white text-gray-900 shadow-xs font-black'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200/60'
                      }`}
                  >
                    <Target size={14} className="text-indigo-600" />
                    <span>2. Kinerja</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveViewTab('t2_ringkasan_biaya')}
                    className={`px-3 py-2 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${activeViewTab === 't2_ringkasan_biaya'
                      ? 'bg-white text-gray-900 shadow-xs font-black'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200/60'
                      }`}
                  >
                    <Layers size={14} className="text-indigo-600" />
                    <span>3. Ringkasan Biaya</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveViewTab('t2_ringkasan_sumber')}
                    className={`px-3 py-2 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${activeViewTab === 't2_ringkasan_sumber'
                      ? 'bg-white text-gray-900 shadow-xs font-black'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200/60'
                      }`}
                  >
                    <Wallet size={14} className="text-indigo-600" />
                    <span>4. Ringkasan Sumber Pembiayaan</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveViewTab('t2_rincian_biaya')}
                    className={`px-3 py-2 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${activeViewTab === 't2_rincian_biaya'
                      ? 'bg-white text-gray-900 shadow-xs font-black'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200/60'
                      }`}
                  >
                    <DollarSign size={14} className="text-indigo-600" />
                    <span>5. Rincian Biaya</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveViewTab('t2_rincian_sumber')}
                    className={`px-3 py-2 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${activeViewTab === 't2_rincian_sumber'
                      ? 'bg-white text-gray-900 shadow-xs font-black'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200/60'
                      }`}
                  >
                    <Landmark size={14} className="text-indigo-600" />
                    <span>6. Rincian Sumber Pembiayaan</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveViewTab('sarpras')}
                    className={`px-3 py-2 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${activeViewTab === 'sarpras' || activeViewTab === 'rekap_unit'
                      ? 'bg-white text-gray-900 shadow-xs font-black'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200/60'
                      }`}
                  >
                    <Building2 size={14} className="text-indigo-600" />
                    <span>7. Sarpras</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveViewTab('t2_kajian_risiko')}
                    className={`px-3 py-2 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${activeViewTab === 't2_kajian_risiko'
                      ? 'bg-white text-gray-900 shadow-xs font-black'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200/60'
                      }`}
                  >
                    <ShieldAlert size={14} className="text-indigo-600" />
                    <span>8. Kajian Risiko</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveViewTab('t2_rkt')}
                    className={`px-3 py-2 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${activeViewTab === 't2_rkt'
                      ? 'bg-white text-gray-900 shadow-xs font-black'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200/60'
                      }`}
                  >
                    <FileSpreadsheet size={14} className="text-indigo-600" />
                    <span>9. RKT</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveViewTab('summary')}
                    className={`px-3 py-2 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${activeViewTab === 'summary'
                      ? 'bg-white text-gray-900 shadow-xs font-black'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200/60'
                      }`}
                  >
                    <FileSpreadsheet size={14} className="text-indigo-600" />
                    <span>10. Lampiran RKA</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveViewTab('detail')}
                    className={`px-3 py-2 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${activeViewTab === 'detail'
                      ? 'bg-white text-gray-900 shadow-xs font-black'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200/60'
                      }`}
                  >
                    <BookOpen size={14} className="text-indigo-600" />
                    <span>Tabel Rincian Data ({allDetailRows.length.toLocaleString('id-ID')})</span>
                  </button>

                  <div className="ml-auto flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleTriggerTemplate2Export}
                      className="px-3 py-2 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
                      title="Export Excel 12 Sheet RKA Kementerian (1, 2. Kinerja, 3, 4, 5, 6, 7. Sarpras, 8. Kajian Risiko, 9. RKT, 10. Lampiran RKA, RKAT Penerimaan, RKAT Pengeluaran)"
                    >
                      <Download size={14} />
                      <span>Export Excel 12 Sheet</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleTriggerTemplate2WordExport}
                      className="px-3 py-2 text-xs font-bold rounded-lg bg-sky-600 hover:bg-sky-700 text-white shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
                      title="Export Word (.docx) RKA Kementerian Lengkap (7 Bagian)"
                    >
                      <FileText size={14} />
                      <span>Export Word</span>
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveViewTab('summary')}
                    className={`px-3.5 py-2 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${activeViewTab === 'summary'
                      ? 'bg-white text-gray-900 shadow-xs font-black'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200/60'
                      }`}
                  >
                    <FileSpreadsheet size={14} className="text-indigo-600" />
                    <span>Ringkasan Usulan</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveViewTab('rekap_unit')}
                    className={`px-3.5 py-2 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${activeViewTab === 'rekap_unit' || activeViewTab === 'sarpras'
                      ? 'bg-white text-gray-900 shadow-xs font-black'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200/60'
                      }`}
                  >
                    <Building2 size={14} className="text-indigo-600" />
                    <span>Rekap Group Unit Kerja</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveViewTab('detail')}
                    className={`px-3.5 py-2 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${activeViewTab === 'detail'
                      ? 'bg-white text-gray-900 shadow-xs font-black'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200/60'
                      }`}
                  >
                    <BookOpen size={14} className="text-indigo-600" />
                    <span>Tabel Rincian Data ({allDetailRows.length.toLocaleString('id-ID')})</span>
                  </button>

                  <div className="ml-auto flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openExcelExportModal('proposal')}
                      disabled={isExportingKertasKerja || loading}
                      className="px-3.5 py-2 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      title="Export Excel Kertas Kerja Lengkap Proposal RKAT (Pilih Sheet & Versi Pembanding)"
                    >
                      {isExportingKertasKerja ? (
                        <RefreshCw className="animate-spin" size={14} />
                      ) : (
                        <Download size={14} />
                      )}
                      <span>Export Excel (9 Sheet)</span>
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* Filter Group Belanja Khusus Tab Detail */}
            {activeViewTab === 'detail' && (
              <div className="flex items-center gap-2 self-end sm:self-center">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Group Belanja:</span>
                <select
                  value={kategoriFilter}
                  onChange={e => setKategoriFilter(e.target.value)}
                  className="h-8 bg-white border border-gray-300 text-gray-800 text-xs font-bold rounded-lg px-2.5 outline-none focus:ring-2 focus:ring-indigo-600 cursor-pointer shadow-2xs max-w-[240px]"
                >
                  <option value="ALL">Semua Group Belanja ({categoryOptions.length})</option>
                  {categoryOptions.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
                {kategoriFilter !== 'ALL' && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setKategoriFilter('ALL')}
                    className="h-8 px-2 text-[10px] text-rose-600 hover:text-rose-700 font-bold hover:bg-rose-50"
                  >
                    Reset
                  </Button>
                )}
              </div>
            )}
          </div>

          {/* Baris 3: Filter Tahun, Fakultas Autocomplete, dan Search Bar (Versi Anggaran terpusat di Top Bar) */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">

            {/* Filter Tahun */}
            <div className="sm:col-span-2">
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block mb-1">
                Tahun
              </label>
              <select
                value={tahunFilter}
                onChange={e => setTahunFilter(e.target.value)}
                className="w-full h-9 bg-white border border-gray-300 text-gray-800 text-xs font-bold rounded-xl px-2.5 outline-none focus:ring-2 focus:ring-indigo-600 cursor-pointer shadow-2xs"
              >
                <option value="2027">TA 2027</option>
                <option value="2026">TA 2026</option>
                <option value="2025">TA 2025</option>
                <option value="ALL">Semua TA</option>
              </select>
            </div>

            {/* Filter Fakultas Autocomplete (Lebih luas & leluasa) */}
            <div className="sm:col-span-6">
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block mb-1">
                Fakultas / Unit Kerja
              </label>
              <UnitAutocompleteFilter
                units={unitOptions}
                selectedUnit={unitFilter}
                onSelect={setUnitFilter}
              />
            </div>

            {/* Search Box */}
            <div className="sm:col-span-4">
              <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                Pencarian Data
              </label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
                <input
                  type="text"
                  placeholder="Cari uraian belanja, kegiatan, lingkup, akun, unit..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="w-full h-9 bg-gray-50 border border-gray-200 text-gray-900 placeholder-gray-400 rounded-xl pl-8 pr-8 focus:outline-none focus:ring-2 focus:ring-indigo-600 text-xs font-medium focus:bg-white transition-all shadow-2xs"
                />
                {search && (
                  <button
                    onClick={() => setSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
            </div>

          </div>

        </CardContent>
      </Card>

      {/* TABEL REKAPITULASI & TABEL DETAIL DATA (SERAGAM DENGAN MODUL LAIN) */}
      <div className="space-y-4">
        {loading ? (
          <Card className="rounded-2xl border-gray-200/80 shadow-xs">
            <CardContent className="p-16 flex flex-col items-center justify-center space-y-3">
              <RefreshCw className="animate-spin text-indigo-600" size={30} />
              <span className="text-xs font-bold text-gray-500">Menyusun tabel laporan belanja...</span>
            </CardContent>
          </Card>
        ) : groupedData.length === 0 ? (
          <Card className="rounded-2xl border-gray-200/80 shadow-xs">
            <CardContent className="p-16 text-center space-y-3">
              <Layers size={42} className="mx-auto text-gray-300" />
              <h3 className="text-sm font-bold text-gray-700">Belum ada data belanja yang terpetakan untuk format {activeTabObj?.label || ''}</h3>
              <p className="text-xs text-gray-400 max-w-md mx-auto">
                Aturan klasifikasi mungkin belum dijalankan pada data belanja, atau belum ada kata kunci belanja yang sesuai dengan kriteria aturan.
              </p>
              <div className="flex items-center justify-center gap-2 pt-2">
                <Button
                  onClick={handleRunRuleEngine}
                  disabled={isRunningEngine}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl gap-1.5 cursor-pointer"
                >
                  <Sparkles size={14} className={isRunningEngine ? 'animate-spin' : ''} />
                  <span>{isRunningEngine ? 'Memetakan Data...' : '⚡ Jalankan Rule Engine Sekarang'}</span>
                </Button>
                <Link href="/rka/rules">
                  <Button variant="outline" size="sm" className="text-xs font-bold rounded-xl gap-1.5">
                    <span>Atur Rule Engine</span>
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        ) : activeViewTab === 'summary' ? (
          /* ======================================================== */
          /* TAB VIEW 1: RINGKASAN FORMAT LAPORAN (PPT VS STANDAR)   */
          /* ======================================================== */
          <div className="space-y-6">
            {isKemen ? (
              <LampiranRkaView
                data={lampiranRkaData}
                tahunFilter={tahunFilter}
                versiFilter={versiFilter}
                formatRp={formatRp}
                onExportExcel={handleExportLampiranRka}
                totalDataCount={dataList.length}
                rules={rulesList}
              />
            ) : (
              <>
                {/* SWITCHER TAMPILAN KHUSUS PROPOSAL RKAT */}
                {modeLaporan === 'proposal rkat' && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-blue-200 shadow-2xs">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="bg-blue-50 text-blue-800 border-blue-200 text-xs font-bold font-mono">
                        PROPOSAL RKAT
                      </Badge>
                      <span className="text-xs font-bold text-gray-800">
                        Pilihan Gaya Tampilan Proposal:
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 bg-gray-100 p-1 rounded-xl border border-gray-200">
                      <button
                        type="button"
                        onClick={() => setSummaryStyle('ppt')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${summaryStyle === 'ppt'
                          ? 'bg-blue-600 text-white shadow-xs font-black'
                          : 'text-gray-600 hover:text-gray-900'
                          }`}
                      >
                        <span>🖥️</span>
                        <span>Format Proposal</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSummaryStyle('standard')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${summaryStyle === 'standard'
                          ? 'bg-white text-gray-900 shadow-xs font-black'
                          : 'text-gray-600 hover:text-gray-900'
                          }`}
                      >
                        <span>📊</span>
                        <span>Format Standar</span>
                      </button>
                    </div>
                  </div>
                )}

                {modeLaporan === 'proposal rkat' && summaryStyle === 'ppt' ? (
                  /* ========================================================================= */
                  /* TAMPILAN KHUSUS: FORMAT PRESENTASI SLIDE / PPT PROPOSAL RKAT (SESUAI GAMBAR) */
                  /* ========================================================================= */
                  <Card className="rounded-2xl border-slate-300 shadow-xs overflow-hidden">
                    <CardHeader className="bg-slate-50 p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <CardTitle className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-2">
                          <span>🏛️</span>
                          <span>Format Usulan Proposal RKAT (Standar Slide Presentasi / PPT)</span>
                        </CardTitle>
                        <CardDescription className="text-xs text-slate-600 font-medium mt-0.5">
                          Struktur hierarkis Penerimaan Dana Masyarakat &amp; Pengeluaran Belanja Usulan RKAT Universitas
                        </CardDescription>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-xs font-bold font-mono bg-white text-blue-700 border-blue-300">
                          TA {tahunFilter}
                        </Badge>

                        {/* Status Snapshot & Tombol Bekukan Laporan */}
                        {snapshotInfo.hasSnapshot ? (
                          <div className="flex items-center gap-1.5 bg-emerald-50 border border-emerald-300 text-emerald-800 px-2.5 py-1 rounded-xl text-xs font-bold shadow-2xs">
                            <Lock size={12} className="text-emerald-600 shrink-0" />
                            <span>Snapshot {versiFilter} Aktif ({snapshotInfo.count} pos)</span>
                            <button
                              type="button"
                              onClick={handleBukaSnapshot}
                              className="ml-1 text-[10px] text-red-600 hover:text-red-800 underline font-semibold cursor-pointer"
                              title="Buka kembali kunci snapshot"
                            >
                              Buka
                            </button>
                          </div>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={isFreezing}
                            onClick={handleBekukanLaporan}
                            className="h-8 rounded-xl border-amber-300 bg-amber-50/80 text-amber-900 hover:bg-amber-100 text-xs font-bold gap-1.5 shadow-2xs cursor-pointer"
                            title="Bekukan laporan versi ini ke rkat_laporan_snapshot agar angka fix permanen"
                          >
                            <Lock size={12} className="text-amber-700" />
                            <span>{isFreezing ? 'Membekukan...' : `Bekukan Laporan (${versiFilter})`}</span>
                          </Button>
                        )}

                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setTempTemplate(JSON.parse(JSON.stringify(pptTemplate)));
                            setIsTemplateModalOpen(true);
                          }}
                          className="h-8 rounded-xl border-indigo-300 bg-indigo-50 text-indigo-800 hover:bg-indigo-100 text-xs font-bold gap-1.5 shadow-2xs cursor-pointer"
                        >
                          <Settings2 size={13} className="text-indigo-600" />
                          <span>Atur Susunan Slide</span>
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="p-0">
                      <Table>
                        <TableHeader className="bg-slate-100 border-b-2 border-slate-300 text-slate-800 font-black uppercase text-[10px] tracking-wider">
                          <TableRow className="hover:bg-transparent">
                            <TableHead className="text-slate-900 text-xs uppercase font-black min-w-[340px] pl-4">
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={isAllSummaryExpanded ? collapseAllSummary : expandAllSummary}
                                  className={`px-1.5 py-1 rounded-md flex items-center justify-center gap-1 font-black text-[11px] transition-all shadow-2xs cursor-pointer border ${isAllSummaryExpanded
                                    ? 'bg-indigo-600 text-white border-indigo-700 hover:bg-indigo-700'
                                    : 'bg-white hover:bg-indigo-50 text-indigo-700 border-indigo-200'
                                    }`}
                                  title={isAllSummaryExpanded ? "Tutup Semua Rincian Pos RKAT" : "Buka Semua Rincian Pos RKAT"}
                                >
                                  {isAllSummaryExpanded ? <Minus size={11} /> : <Plus size={11} />}
                                  <span>#</span>
                                </button>
                                <span>Uraian / Format Proposal RKAT</span>
                              </div>
                            </TableHead>
                            <TableHead className="text-center text-slate-900 text-xs uppercase font-black w-32">
                              Jumlah Data
                            </TableHead>
                            <TableHead className="text-right text-slate-900 text-xs uppercase font-black min-w-[190px] pr-4">
                              Pagu Usulan (Rp)
                            </TableHead>
                            <TableHead className="text-center text-slate-900 text-xs uppercase font-black w-28">
                              % Proporsi
                            </TableHead>
                            <TableHead className="text-center text-slate-900 text-xs uppercase font-black w-20">
                              Aksi
                            </TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {/* 1. SECTION PENERIMAAN */}
                          {/* Header Utama: Judul Penerimaan */}
                          <TableRow className="bg-slate-100/90 font-black border-b border-slate-200">
                            <TableCell colSpan={5} className="py-2.5 px-4 text-xs font-black text-slate-950 uppercase tracking-wide">
                              {pptProposalData.penerimaan.title}
                            </TableCell>
                          </TableRow>

                          {/* Kelompok-Kelompok Penerimaan Dinamis (Jenjang 1) */}
                          {pptProposalData.penerimaan.sections.map((sec) => (
                            <React.Fragment key={sec.id}>
                              {/* Jenjang 1: Sub-Header Kelompok (Sub Total) */}
                              <TableRow className="bg-slate-100/90 font-black border-y border-slate-200">
                                <TableCell className="py-2.5 pl-8 font-black text-xs text-slate-900 flex items-center gap-2">
                                  <span>{sec.title}</span>
                                  <Badge variant="outline" className="text-[9px] bg-slate-50 text-slate-600 border-slate-300 font-bold px-1.5 py-0">
                                    Sub Total
                                  </Badge>
                                </TableCell>
                                <TableCell className="py-2.5 text-center text-xs font-mono font-bold text-slate-700">
                                  {sec.count.toLocaleString('id-ID')} Akun
                                </TableCell>
                                <TableCell className="py-2.5 text-right font-black font-mono text-xs text-slate-950 pr-4">
                                  Rp {formatRp(sec.subtotal)}
                                </TableCell>
                                <TableCell className="py-2.5 text-center text-xs font-mono font-bold text-slate-700">
                                  {pptProposalData.penerimaan.totalPenerimaan > 0
                                    ? ((sec.subtotal / pptProposalData.penerimaan.totalPenerimaan) * 100).toFixed(1) + '%'
                                    : '0%'}
                                </TableCell>
                                <TableCell className="py-2.5 text-center text-gray-400">-</TableCell>
                              </TableRow>

                              {/* Jenjang 2: Pos-Pos dalam Kelompok */}
                              {sec.items.map((item, idx) => {
                                const itemKey = item.id || item.label || `sec_item_${idx}`;
                                const isExpanded = expandedPptPenerimaanSet.has(itemKey);
                                const pct = pptProposalData.penerimaan.totalPenerimaan > 0
                                  ? ((item.totalPagu / pptProposalData.penerimaan.totalPenerimaan) * 100).toFixed(1)
                                  : '0';

                                // Kasus 2A: Pos adalah Sub Total dari Anaknya (is_sum true dengan subItems)
                                if (item.is_sum && item.subItems && item.subItems.length > 0) {
                                  return (
                                    <React.Fragment key={itemKey}>
                                      {/* Baris Jenjang 2: Sub Total Pos Induk */}
                                      <TableRow className="border-b border-slate-200 bg-slate-50/60 font-bold">
                                        <TableCell className="py-2 pl-12 text-xs font-bold text-slate-900 flex items-center gap-2">
                                          <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0" />
                                          <span>{item.label}</span>
                                          <Badge variant="outline" className="text-[9px] bg-indigo-50 text-indigo-700 border-indigo-200 font-bold px-1.5 py-0">
                                            Sub Total Pos ({item.subItems.length} Sub)
                                          </Badge>
                                        </TableCell>
                                        <TableCell className="py-2 text-center text-xs font-mono text-slate-600 font-semibold">
                                          {item.count.toLocaleString('id-ID')} Akun
                                        </TableCell>
                                        <TableCell className="py-2 text-right font-mono font-bold text-xs text-slate-900 pr-4">
                                          Rp {formatRp(item.totalPagu)}
                                        </TableCell>
                                        <TableCell className="py-2 text-center text-xs font-mono font-semibold text-slate-600">
                                          {pct}%
                                        </TableCell>
                                        <TableCell className="py-2 text-center text-gray-300">-</TableCell>
                                      </TableRow>

                                      {/* Baris-baris Anak dari Jenjang 2 -> Membuka Jenjang 3 (Data) */}
                                      {item.subItems.map((sub: any, sIdx: number) => {
                                        const subKey = sub.id || `${itemKey}_sub_${sIdx}`;
                                        const isSubExpanded = expandedPptPenerimaanSet.has(subKey);
                                        const subPct = pptProposalData.penerimaan.totalPenerimaan > 0
                                          ? ((sub.totalPagu / pptProposalData.penerimaan.totalPenerimaan) * 100).toFixed(1)
                                          : '0';
                                        return (
                                          <React.Fragment key={subKey}>
                                            <TableRow
                                              onClick={() => togglePptPenerimaan(subKey)}
                                              className={`border-b border-slate-100 hover:bg-slate-50 transition-colors cursor-pointer ${isSubExpanded ? 'bg-blue-50/50' : ''}`}
                                            >
                                              <TableCell className="py-2 pl-18 text-xs font-medium text-slate-700 flex items-center gap-2">
                                                <button
                                                  type="button"
                                                  onClick={(e) => { e.stopPropagation(); togglePptPenerimaan(subKey); }}
                                                  className="w-4 h-4 rounded flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-600 text-[10px] font-bold shrink-0 cursor-pointer shadow-2xs"
                                                >
                                                  {isSubExpanded ? <Minus size={10} /> : <Plus size={10} />}
                                                </button>
                                                <span className="text-slate-800 font-medium">{sub.label}</span>
                                                <AkunPembentukTooltip label={sub.label} rows={sub.rows} rules={rulesList} formatRp={formatRp} type="penerimaan" />
                                              </TableCell>
                                              <TableCell className="py-2 text-center text-xs font-mono text-slate-500">
                                                {sub.count.toLocaleString('id-ID')} Akun
                                              </TableCell>
                                              <TableCell className="py-2 text-right font-mono font-semibold text-xs text-slate-800 pr-4">
                                                Rp {formatRp(sub.totalPagu)}
                                              </TableCell>
                                              <TableCell className="py-2 text-center text-xs font-mono text-slate-500">
                                                {subPct}%
                                              </TableCell>
                                              <TableCell className="py-2 text-center" onClick={(e) => e.stopPropagation()}>
                                                <Button
                                                  variant="outline"
                                                  size="sm"
                                                  onClick={() => togglePptPenerimaan(subKey)}
                                                  className={`h-7 px-2 rounded-lg border text-xs font-bold gap-1 transition-all shadow-2xs cursor-pointer ${isSubExpanded
                                                    ? 'bg-blue-600 text-white border-blue-600 hover:bg-blue-700'
                                                    : 'border-slate-200 hover:bg-blue-50 text-slate-700 hover:text-blue-700'
                                                    }`}
                                                  title={isSubExpanded ? `Tutup rincian ${sub.label}` : `Buka rincian ${sub.label}`}
                                                >
                                                  {isSubExpanded ? <EyeOff size={13} /> : <Eye size={13} />}
                                                  <span className="text-[10px] hidden sm:inline">{isSubExpanded ? 'Tutup' : 'Rincian'}</span>
                                                </Button>
                                              </TableCell>
                                            </TableRow>

                                            {/* Jenjang 3: Inline Hierarchical Table Rincian Data Penerimaan */}
                                            {isSubExpanded && (
                                              <TableRow className="bg-slate-50/70 border-b border-slate-200 p-0">
                                                <TableCell colSpan={5} className="p-2 sm:p-4">
                                                  <HierarchicalInlineTable
                                                    rows={sub.rows}
                                                    type="penerimaan"
                                                    formatRp={formatRp}
                                                  />
                                                </TableCell>
                                              </TableRow>
                                            )}
                                          </React.Fragment>
                                        );
                                      })}
                                    </React.Fragment>
                                  );
                                }

                                // Kasus 2B: Pos Berdiri Sendiri (Jumlah Jenjang Itu Sendiri) -> Langsung Membuka Jenjang 3 (Data)
                                return (
                                  <React.Fragment key={itemKey}>
                                    <TableRow
                                      onClick={() => togglePptPenerimaan(itemKey)}
                                      className={`border-b border-slate-100 hover:bg-slate-50 transition-colors cursor-pointer ${isExpanded ? 'bg-blue-50/50' : ''}`}
                                    >
                                      <TableCell className="py-2 pl-12 text-xs font-medium text-slate-700 flex items-center gap-2">
                                        <button
                                          type="button"
                                          onClick={(e) => { e.stopPropagation(); togglePptPenerimaan(itemKey); }}
                                          className="w-4 h-4 rounded flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-600 text-[10px] font-bold shrink-0 cursor-pointer shadow-2xs"
                                        >
                                          {isExpanded ? <Minus size={10} /> : <Plus size={10} />}
                                        </button>
                                        <span className="font-semibold text-slate-900">{item.label}</span>
                                        <AkunPembentukTooltip label={item.label} rows={item.rows} rules={rulesList} formatRp={formatRp} type="penerimaan" />
                                      </TableCell>
                                      <TableCell className="py-2 text-center text-xs font-mono text-slate-500">
                                        {item.count.toLocaleString('id-ID')} Akun
                                      </TableCell>
                                      <TableCell className="py-2 text-right font-mono font-bold text-xs text-slate-900 pr-4">
                                        Rp {formatRp(item.totalPagu)}
                                      </TableCell>
                                      <TableCell className="py-2 text-center text-xs font-mono text-slate-500">
                                        {pct}%
                                      </TableCell>
                                      <TableCell className="py-2 text-center" onClick={(e) => e.stopPropagation()}>
                                        <Button
                                          variant="outline"
                                          size="sm"
                                          onClick={() => togglePptPenerimaan(itemKey)}
                                          className={`h-7 px-2 rounded-lg border text-xs font-bold gap-1 transition-all shadow-2xs cursor-pointer ${isExpanded
                                            ? 'bg-blue-600 text-white border-blue-600 hover:bg-blue-700'
                                            : 'border-slate-200 hover:bg-blue-50 text-slate-700 hover:text-blue-700'
                                            }`}
                                          title={isExpanded ? `Tutup rincian ${item.label}` : `Buka rincian ${item.label}`}
                                        >
                                          {isExpanded ? <EyeOff size={13} /> : <Eye size={13} />}
                                          <span className="text-[10px] hidden sm:inline">{isExpanded ? 'Tutup' : 'Rincian'}</span>
                                        </Button>
                                      </TableCell>
                                    </TableRow>

                                    {/* Jenjang 3: INLINE HIERARCHICAL TABLE DATA */}
                                    {isExpanded && (
                                      <TableRow className="bg-slate-50/70 border-b border-slate-200 p-0">
                                        <TableCell colSpan={5} className="p-2 sm:p-4">
                                          <HierarchicalInlineTable
                                            rows={item.rows}
                                            type="penerimaan"
                                            formatRp={formatRp}
                                          />
                                        </TableCell>
                                      </TableRow>
                                    )}
                                  </React.Fragment>
                                );
                              })}
                            </React.Fragment>
                          ))}

                          {/* Penerimaan Lainnya / Surplus TA Lalu jika ada */}
                          {pptProposalData.penerimaan.lainnya.totalPagu > 0 && (() => {
                            const isLainnyaOpen = expandedPptPenerimaanSet.has('p_lainnya');
                            return (
                              <React.Fragment>
                                <TableRow
                                  onClick={() => togglePptPenerimaan('p_lainnya')}
                                  className={`border-b border-slate-100 hover:bg-slate-50 transition-colors cursor-pointer ${isLainnyaOpen ? 'bg-blue-50/50' : ''}`}
                                >
                                  <TableCell className="py-2 pl-8 text-xs font-bold text-slate-800 flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={(e) => { e.stopPropagation(); togglePptPenerimaan('p_lainnya'); }}
                                      className="w-4 h-4 rounded flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-600 text-[10px] font-bold shrink-0 cursor-pointer shadow-2xs"
                                    >
                                      {isLainnyaOpen ? <Minus size={10} /> : <Plus size={10} />}
                                    </button>
                                    <span>{pptProposalData.penerimaan.lainnya.label}</span>
                                    <AkunPembentukTooltip
                                      label={pptProposalData.penerimaan.lainnya.label}
                                      rows={pptProposalData.penerimaan.lainnya.rows}
                                      rules={rulesList}
                                      formatRp={formatRp}
                                      type="penerimaan"
                                    />
                                  </TableCell>
                                  <TableCell className="py-2 text-center text-xs font-mono text-slate-500">
                                    {pptProposalData.penerimaan.lainnya.count.toLocaleString('id-ID')} Akun
                                  </TableCell>
                                  <TableCell className="py-2 text-right font-mono font-bold text-xs text-slate-900 pr-4">
                                    Rp {formatRp(pptProposalData.penerimaan.lainnya.totalPagu)}
                                  </TableCell>
                                  <TableCell className="py-2 text-center text-xs font-mono text-slate-500">
                                    {pptProposalData.penerimaan.totalPenerimaan > 0
                                      ? ((pptProposalData.penerimaan.lainnya.totalPagu / pptProposalData.penerimaan.totalPenerimaan) * 100).toFixed(1) + '%'
                                      : '0%'}
                                  </TableCell>
                                  <TableCell className="py-2 text-center" onClick={(e) => e.stopPropagation()}>
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() => togglePptPenerimaan('p_lainnya')}
                                      className={`h-7 px-2 rounded-lg border text-xs font-bold gap-1 transition-all shadow-2xs cursor-pointer ${isLainnyaOpen
                                        ? 'bg-blue-600 text-white border-blue-600 hover:bg-blue-700'
                                        : 'border-slate-200 hover:bg-blue-50 text-slate-700 hover:text-blue-700'
                                        }`}
                                      title={isLainnyaOpen ? 'Tutup rincian' : 'Buka rincian'}
                                    >
                                      {isLainnyaOpen ? <EyeOff size={13} /> : <Eye size={13} />}
                                      <span className="text-[10px] hidden sm:inline">{isLainnyaOpen ? 'Tutup' : 'Rincian'}</span>
                                    </Button>
                                  </TableCell>
                                </TableRow>
                                {isLainnyaOpen && (
                                  <TableRow className="bg-slate-50/70 border-b border-slate-200 p-0">
                                    <TableCell colSpan={5} className="p-2 sm:p-4">
                                      <HierarchicalInlineTable
                                        rows={pptProposalData.penerimaan.lainnya.rows}
                                        type="penerimaan"
                                        formatRp={formatRp}
                                      />
                                    </TableCell>
                                  </TableRow>
                                )}
                              </React.Fragment>
                            );
                          })()}

                          {/* BANNER BIRU JUMLAH PENERIMAAN (PERSIS SEPERTI GAMBAR) */}
                          <TableRow className="bg-[#2563eb] text-white hover:bg-[#1d4ed8] transition-colors border-y-2 border-blue-700">
                            <TableCell className="py-3 px-4 text-xs font-black uppercase tracking-wider text-white">
                              JUMLAH PENERIMAAN
                            </TableCell>
                            <TableCell className="py-3 text-center text-xs font-mono font-bold text-blue-100">
                              {grandTotalPenerimaan.totalItems.toLocaleString('id-ID')} Akun
                            </TableCell>
                            <TableCell className="py-3 text-right font-black font-mono text-sm text-white pr-4">
                              Rp {formatRp(pptProposalData.penerimaan.totalPenerimaan)}
                            </TableCell>
                            <TableCell className="py-3 text-center text-xs font-mono font-bold text-blue-100">
                              100%
                            </TableCell>
                            <TableCell className="py-3 text-center text-blue-200">-</TableCell>
                          </TableRow>

                          {/* SPACER ROW KOSONG SESUAI GAMBAR */}
                          <TableRow className="bg-white hover:bg-white border-b border-slate-200">
                            <TableCell colSpan={5} className="py-2"></TableCell>
                          </TableRow>

                          {/* 2. SECTION PENGELUARAN */}
                          <TableRow className="bg-slate-100/90 font-black border-b border-slate-200">
                            <TableCell colSpan={5} className="py-2.5 px-4 text-xs font-black text-slate-950 uppercase tracking-wide">
                              {pptProposalData.pengeluaran.title}
                            </TableCell>
                          </TableRow>

                          {/* Kelompok-Kelompok Pengeluaran Dinamis (Jenjang 1) */}
                          {(pptProposalData.pengeluaran.sections || []).map((sec) => (
                            <React.Fragment key={sec.id}>
                              {/* Jenjang 1: Sub-Header Kelompok (Sub Total) */}
                              <TableRow className="bg-slate-100/90 font-black border-y border-slate-200">
                                <TableCell className="py-2.5 pl-8 font-black text-xs text-slate-900 flex items-center gap-2">
                                  <span>{sec.title}</span>
                                  <Badge variant="outline" className="text-[9px] bg-slate-50 text-slate-600 border-slate-300 font-bold px-1.5 py-0">
                                    Sub Total
                                  </Badge>
                                </TableCell>
                                <TableCell className="py-2.5 text-center text-xs font-mono font-bold text-slate-700">
                                  {sec.count.toLocaleString('id-ID')} Baris
                                </TableCell>
                                <TableCell className="py-2.5 text-right font-black font-mono text-xs text-slate-950 pr-4">
                                  Rp {formatRp(sec.subtotal)}
                                </TableCell>
                                <TableCell className="py-2.5 text-center text-xs font-mono font-bold text-slate-700">
                                  {pptProposalData.pengeluaran.totalPengeluaran > 0
                                    ? ((sec.subtotal / pptProposalData.pengeluaran.totalPengeluaran) * 100).toFixed(1) + '%'
                                    : '0%'}
                                </TableCell>
                                <TableCell className="py-2.5 text-center text-gray-400">-</TableCell>
                              </TableRow>

                              {/* Jenjang 2: Pos-Pos Belanja dalam Kelompok */}
                              {sec.items.map((item, idx) => {
                                const itemKey = item.id || item.label || `sec_b_${idx}`;
                                const isExpanded = expandedPptPengeluaranSet.has(itemKey);
                                const pct = pptProposalData.pengeluaran.totalPengeluaran > 0
                                  ? ((item.totalAnggaran / pptProposalData.pengeluaran.totalPengeluaran) * 100).toFixed(1)
                                  : '0';

                                // Kasus 2A: Pos adalah Sub Total dari Anaknya
                                if (item.is_sum && item.subItems && item.subItems.length > 0) {
                                  return (
                                    <React.Fragment key={itemKey}>
                                      {/* Baris Jenjang 2: Sub Total Pos Induk */}
                                      <TableRow className="border-b border-slate-200 bg-slate-50/60 font-bold">
                                        <TableCell className="py-2 pl-12 text-xs font-bold text-slate-900 flex items-center gap-2">
                                          <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0" />
                                          <span>{item.label}</span>
                                          <Badge variant="outline" className="text-[9px] bg-indigo-50 text-indigo-700 border-indigo-200 font-bold px-1.5 py-0">
                                            Sub Total Pos ({item.subItems.length} Sub)
                                          </Badge>
                                        </TableCell>
                                        <TableCell className="py-2 text-center text-xs font-mono text-slate-600 font-semibold">
                                          {item.count.toLocaleString('id-ID')} Baris
                                        </TableCell>
                                        <TableCell className="py-2 text-right font-mono font-bold text-xs text-slate-950 pr-4">
                                          Rp {formatRp(item.totalAnggaran)}
                                        </TableCell>
                                        <TableCell className="py-2 text-center text-xs font-mono font-semibold text-slate-600">
                                          {pct}%
                                        </TableCell>
                                        <TableCell className="py-2 text-center text-gray-300">-</TableCell>
                                      </TableRow>

                                      {/* Baris-baris Anak dari Jenjang 2 -> Membuka Jenjang 3 (Data) */}
                                      {item.subItems.map((sub: any, sIdx: number) => {
                                        const subKey = sub.id || `${itemKey}_sub_${sIdx}`;
                                        const isSubExpanded = expandedPptPengeluaranSet.has(subKey);
                                        const subPct = pptProposalData.pengeluaran.totalPengeluaran > 0
                                          ? ((sub.totalAnggaran / pptProposalData.pengeluaran.totalPengeluaran) * 100).toFixed(1)
                                          : '0';
                                        return (
                                          <React.Fragment key={subKey}>
                                            <TableRow
                                              onClick={() => togglePptPengeluaran(subKey)}
                                              className={`border-b border-slate-100 hover:bg-slate-50 transition-colors cursor-pointer ${isSubExpanded ? 'bg-indigo-50/50' : ''}`}
                                            >
                                              <TableCell className="py-2 pl-18 text-xs font-medium text-slate-700 flex items-center gap-2">
                                                <button
                                                  type="button"
                                                  onClick={(e) => { e.stopPropagation(); togglePptPengeluaran(subKey); }}
                                                  className="w-4 h-4 rounded flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-600 text-[10px] font-bold shrink-0 cursor-pointer shadow-2xs"
                                                >
                                                  {isSubExpanded ? <Minus size={10} /> : <Plus size={10} />}
                                                </button>
                                                <span className="text-slate-800 font-medium">{sub.label}</span>
                                                <AkunPembentukTooltip label={sub.label} rows={sub.rows} rules={rulesList} formatRp={formatRp} type="belanja" />
                                              </TableCell>
                                              <TableCell className="py-2 text-center text-xs font-mono text-slate-500">
                                                {sub.count.toLocaleString('id-ID')} Baris
                                              </TableCell>
                                              <TableCell className="py-2 text-right font-mono font-semibold text-xs text-slate-800 pr-4">
                                                Rp {formatRp(sub.totalAnggaran)}
                                              </TableCell>
                                              <TableCell className="py-2 text-center text-xs font-mono text-slate-500">
                                                {subPct}%
                                              </TableCell>
                                              <TableCell className="py-2 text-center" onClick={(e) => e.stopPropagation()}>
                                                <Button
                                                  variant="outline"
                                                  size="sm"
                                                  onClick={() => togglePptPengeluaran(subKey)}
                                                  className={`h-7 px-2 text-xs font-bold rounded-lg border gap-1 transition-all shadow-2xs cursor-pointer ${isSubExpanded
                                                    ? 'bg-indigo-600 text-white border-indigo-600 hover:bg-indigo-700'
                                                    : 'border-slate-200 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700'
                                                    }`}
                                                  title={isSubExpanded ? `Tutup rincian ${sub.label}` : `Buka rincian ${sub.label}`}
                                                >
                                                  {isSubExpanded ? <EyeOff size={13} /> : <Eye size={13} />}
                                                  <span className="text-[10px] hidden sm:inline">{isSubExpanded ? 'Tutup' : 'Rincian'}</span>
                                                </Button>
                                              </TableCell>
                                            </TableRow>

                                            {/* Jenjang 3: INLINE HIERARCHICAL TABLE DATA */}
                                            {isSubExpanded && (
                                              <TableRow className="bg-slate-50/70 border-b border-slate-200 p-0">
                                                <TableCell colSpan={5} className="p-2 sm:p-4">
                                                  <HierarchicalInlineTable
                                                    rows={sub.rows}
                                                    type="belanja"
                                                    formatRp={formatRp}
                                                  />
                                                </TableCell>
                                              </TableRow>
                                            )}
                                          </React.Fragment>
                                        );
                                      })}
                                    </React.Fragment>
                                  );
                                }

                                // Kasus 2B: Pos Berdiri Sendiri (Jumlah Jenjang Itu Sendiri)
                                return (
                                  <React.Fragment key={itemKey}>
                                    <TableRow
                                      onClick={() => togglePptPengeluaran(itemKey)}
                                      className={`border-b border-slate-100 hover:bg-slate-50 transition-colors cursor-pointer ${isExpanded ? 'bg-indigo-50/50' : ''}`}
                                    >
                                      <TableCell className="py-2 pl-12 text-xs font-bold text-slate-800 flex items-center gap-2">
                                        <button
                                          type="button"
                                          onClick={(e) => { e.stopPropagation(); togglePptPengeluaran(itemKey); }}
                                          className="w-4 h-4 rounded flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-600 text-[10px] font-bold shrink-0 cursor-pointer shadow-2xs"
                                        >
                                          {isExpanded ? <Minus size={10} /> : <Plus size={10} />}
                                        </button>
                                        <span>{item.label}</span>
                                        <AkunPembentukTooltip label={item.label} rows={item.rows} rules={rulesList} formatRp={formatRp} type="belanja" />
                                      </TableCell>
                                      <TableCell className="py-2 text-center text-xs font-mono text-slate-500">
                                        {item.count.toLocaleString('id-ID')} Baris
                                      </TableCell>
                                      <TableCell className="py-2 text-right font-mono font-black text-xs text-slate-950 pr-4">
                                        Rp {formatRp(item.totalAnggaran)}
                                      </TableCell>
                                      <TableCell className="py-2 text-center text-xs font-mono text-slate-500">
                                        {pct}%
                                      </TableCell>
                                      <TableCell className="py-2 text-center" onClick={(e) => e.stopPropagation()}>
                                        <Button
                                          variant="outline"
                                          size="sm"
                                          onClick={() => togglePptPengeluaran(itemKey)}
                                          className={`h-7 px-2 text-xs font-bold rounded-lg border gap-1 transition-all shadow-2xs cursor-pointer ${isExpanded
                                            ? 'bg-indigo-600 text-white border-indigo-600 hover:bg-indigo-700'
                                            : 'border-slate-200 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700'
                                            }`}
                                          title={isExpanded ? `Tutup rincian ${item.label}` : `Buka rincian ${item.label}`}
                                        >
                                          {isExpanded ? <EyeOff size={13} /> : <Eye size={13} />}
                                          <span className="text-[10px] hidden sm:inline">{isExpanded ? 'Tutup' : 'Rincian'}</span>
                                        </Button>
                                      </TableCell>
                                    </TableRow>

                                    {/* Jenjang 3: INLINE HIERARCHICAL TABLE DATA */}
                                    {isExpanded && (
                                      <TableRow className="bg-slate-50/70 border-b border-slate-200 p-0">
                                        <TableCell colSpan={5} className="p-2 sm:p-4">
                                          <HierarchicalInlineTable
                                            rows={item.rows}
                                            type="belanja"
                                            formatRp={formatRp}
                                          />
                                        </TableCell>
                                      </TableRow>
                                    )}
                                  </React.Fragment>
                                );
                              })}
                            </React.Fragment>
                          ))}

                          {/* Belanja Lainnya jika ada */}
                          {pptProposalData.pengeluaran.lainnya.totalAnggaran > 0 && (() => {
                            const isBLainnyaOpen = expandedPptPengeluaranSet.has('b_lainnya');
                            return (
                              <React.Fragment>
                                <TableRow
                                  onClick={() => togglePptPengeluaran('b_lainnya')}
                                  className={`border-b border-slate-100 hover:bg-slate-50 transition-colors cursor-pointer ${isBLainnyaOpen ? 'bg-indigo-50/50' : ''}`}
                                >
                                  <TableCell className="py-2 pl-8 text-xs font-bold text-slate-800 flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={(e) => { e.stopPropagation(); togglePptPengeluaran('b_lainnya'); }}
                                      className="w-4 h-4 rounded flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-600 text-[10px] font-bold shrink-0 cursor-pointer shadow-2xs"
                                    >
                                      {isBLainnyaOpen ? <Minus size={10} /> : <Plus size={10} />}
                                    </button>
                                    <span>{pptProposalData.pengeluaran.lainnya.label}</span>
                                    <AkunPembentukTooltip
                                      label={pptProposalData.pengeluaran.lainnya.label}
                                      rows={pptProposalData.pengeluaran.lainnya.rows}
                                      rules={rulesList}
                                      formatRp={formatRp}
                                      type="belanja"
                                    />
                                  </TableCell>
                                  <TableCell className="py-2 text-center text-xs font-mono text-slate-500">
                                    {pptProposalData.pengeluaran.lainnya.count.toLocaleString('id-ID')} Baris
                                  </TableCell>
                                  <TableCell className="py-2 text-right font-mono font-black text-xs text-slate-950 pr-4">
                                    Rp {formatRp(pptProposalData.pengeluaran.lainnya.totalAnggaran)}
                                  </TableCell>
                                  <TableCell className="py-2 text-center text-xs font-mono text-slate-500">
                                    {pptProposalData.pengeluaran.totalPengeluaran > 0
                                      ? ((pptProposalData.pengeluaran.lainnya.totalAnggaran / pptProposalData.pengeluaran.totalPengeluaran) * 100).toFixed(1) + '%'
                                      : '0%'}
                                  </TableCell>
                                  <TableCell className="py-2 text-center" onClick={(e) => e.stopPropagation()}>
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() => togglePptPengeluaran('b_lainnya')}
                                      className={`h-7 px-2 text-xs font-bold rounded-lg border gap-1 transition-all shadow-2xs cursor-pointer ${isBLainnyaOpen
                                        ? 'bg-indigo-600 text-white border-indigo-600 hover:bg-indigo-700'
                                        : 'border-slate-200 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700'
                                        }`}
                                      title={isBLainnyaOpen ? 'Tutup rincian' : 'Buka rincian'}
                                    >
                                      {isBLainnyaOpen ? <EyeOff size={13} /> : <Eye size={13} />}
                                      <span className="text-[10px] hidden sm:inline">{isBLainnyaOpen ? 'Tutup' : 'Rincian'}</span>
                                    </Button>
                                  </TableCell>
                                </TableRow>
                                {isBLainnyaOpen && (
                                  <TableRow className="bg-slate-50/70 border-b border-slate-200 p-0">
                                    <TableCell colSpan={5} className="p-2 sm:p-4">
                                      <HierarchicalInlineTable
                                        rows={pptProposalData.pengeluaran.lainnya.rows}
                                        type="belanja"
                                        formatRp={formatRp}
                                      />
                                    </TableCell>
                                  </TableRow>
                                )}
                              </React.Fragment>
                            );
                          })()}

                          {/* BANNER BIRU JUMLAH PENGELUARAN (PERSIS SEPERTI GAMBAR) */}
                          <TableRow className="bg-[#2563eb] text-white hover:bg-[#1d4ed8] transition-colors border-y-2 border-blue-700">
                            <TableCell className="py-3 px-4 text-xs font-black uppercase tracking-wider text-white">
                              JUMLAH PENGELUARAN
                            </TableCell>
                            <TableCell className="py-3 text-center text-xs font-mono font-bold text-blue-100">
                              {grandTotal.totalItems.toLocaleString('id-ID')} Baris
                            </TableCell>
                            <TableCell className="py-3 text-right font-black font-mono text-sm text-white pr-4">
                              Rp {formatRp(pptProposalData.pengeluaran.totalPengeluaran)}
                            </TableCell>
                            <TableCell className="py-3 text-center text-xs font-mono font-bold text-blue-100">
                              100%
                            </TableCell>
                            <TableCell className="py-3 text-center text-blue-200">-</TableCell>
                          </TableRow>

                          {/* SURPLUS / (DEFISIT) ANGGARAN (BARIS POSISI KEUANGAN AKHIR) */}
                          <TableRow className={`${pptProposalData.surplusDefisit >= 0
                            ? 'bg-emerald-700 hover:bg-emerald-800'
                            : 'bg-rose-700 hover:bg-rose-800'
                            } text-white transition-colors border-t-2 border-white`}>
                            <TableCell className="py-3.5 px-4 text-xs font-black uppercase tracking-wider text-white">
                              POSISI SURPLUS / (DEFISIT) ANGGARAN
                            </TableCell>
                            <TableCell className="py-3.5 text-center text-xs font-mono font-bold text-white/90">
                              {pptProposalData.surplusDefisit >= 0 ? 'SURPLUS' : 'DEFISIT'}
                            </TableCell>
                            <TableCell className="py-3.5 text-right font-black font-mono text-sm text-white pr-4">
                              {pptProposalData.surplusDefisit < 0 && '- '}Rp {formatRp(Math.abs(pptProposalData.surplusDefisit))}
                            </TableCell>
                            <TableCell className="py-3.5 text-center text-xs font-mono font-bold text-white/90">
                              {pptProposalData.penerimaan.totalPenerimaan > 0
                                ? ((pptProposalData.surplusDefisit / pptProposalData.penerimaan.totalPenerimaan) * 100).toFixed(1) + '%'
                                : '0%'}
                            </TableCell>
                            <TableCell className="py-3.5 text-center text-white/70">-</TableCell>
                          </TableRow>
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>
                ) : (
                  /* ========================================================================= */
                  /* TAMPILAN STANDAR ATAS-BAWAH (UNTUK FORMAT LAPORAN STANDAR / LAINNYA)     */
                  /* ========================================================================= */
                  <>
                    {/* BAGIAN ATAS: RINGKASAN USULAN PENERIMAAN / PENDAPATAN */}
                    <Card className="rounded-2xl border-emerald-200/90 shadow-xs overflow-hidden">
                      <CardHeader className="bg-emerald-50/70 p-4 sm:p-5 border-b border-emerald-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <CardTitle className="text-sm sm:text-base font-black text-emerald-950 flex items-center gap-2">
                            <Wallet size={18} className="text-emerald-600" />
                            <span>1. Ringkasan Alokasi Usulan Penerimaan / Pendapatan</span>
                          </CardTitle>
                          <CardDescription className="text-xs text-emerald-800 font-medium mt-0.5">
                            Akumulasi alokasi usulan pagu penerimaan per format / kelompok pendapatan
                          </CardDescription>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-xs font-bold font-mono bg-white text-emerald-800 border-emerald-200">
                            {groupedPenerimaan.length} Kelompok Penerimaan
                          </Badge>
                          <Badge className="bg-emerald-600 text-white text-xs font-bold font-mono">
                            {grandTotalPenerimaan.totalItems.toLocaleString('id-ID')} Total Baris
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="p-0">
                        <Table>
                          <TableHeader className="bg-emerald-50/40 border-b border-emerald-100 text-emerald-800 font-black uppercase text-[10px] tracking-wider">
                            <TableRow className="hover:bg-transparent">
                              <TableHead className="w-12 text-center text-emerald-800 text-xs uppercase font-bold py-1 px-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (expandedStdPenerimaanSet.size === groupedPenerimaan.length && groupedPenerimaan.length > 0) {
                                      setExpandedStdPenerimaanSet(new Set());
                                    } else {
                                      setExpandedStdPenerimaanSet(new Set(groupedPenerimaan.map(g => g.label)));
                                    }
                                  }}
                                  className={`px-1.5 py-1 mx-auto rounded-md flex items-center justify-center gap-1 font-black text-[11px] transition-all shadow-2xs cursor-pointer border ${expandedStdPenerimaanSet.size === groupedPenerimaan.length && groupedPenerimaan.length > 0
                                    ? 'bg-emerald-700 text-white border-emerald-800 hover:bg-emerald-800'
                                    : 'bg-white hover:bg-emerald-50 text-emerald-800 border-emerald-300'
                                    }`}
                                  title={expandedStdPenerimaanSet.size === groupedPenerimaan.length ? "Tutup Semua Kelompok Penerimaan" : "Buka Semua Kelompok Penerimaan"}
                                >
                                  {expandedStdPenerimaanSet.size === groupedPenerimaan.length && groupedPenerimaan.length > 0 ? <Minus size={11} /> : <Plus size={11} />}
                                  <span>#</span>
                                </button>
                              </TableHead>
                              <TableHead className="text-emerald-800 text-xs uppercase font-bold min-w-[280px]">Format / Kelompok Penerimaan</TableHead>
                              <TableHead className="text-center text-emerald-800 text-xs uppercase font-bold w-36">Jumlah Baris</TableHead>
                              <TableHead className="text-right text-emerald-800 text-xs uppercase font-bold min-w-[180px]">Total Pagu Penerimaan</TableHead>
                              <TableHead className="text-center text-emerald-800 text-xs uppercase font-bold w-36">% Proporsi Penerimaan</TableHead>
                              <TableHead className="text-center text-emerald-800 text-xs uppercase font-bold w-24">Aksi</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {groupedPenerimaan.length === 0 ? (
                              <TableRow>
                                <TableCell colSpan={6} className="text-center py-10 text-gray-400 font-medium">
                                  Tidak ada data penerimaan yang sesuai kriteria filter.
                                </TableCell>
                              </TableRow>
                            ) : (
                              groupedPenerimaan.map((group, gIdx) => {
                                const isGroupOpen = expandedStdPenerimaanSet.has(group.label);
                                const proporsiPct = grandTotalPenerimaan.totalPagu > 0
                                  ? ((group.totalPagu / grandTotalPenerimaan.totalPagu) * 100).toFixed(1)
                                  : '0';

                                return (
                                  <React.Fragment key={group.label || gIdx}>
                                    <TableRow
                                      onClick={() => toggleStdPenerimaan(group.label)}
                                      className={`border-b border-gray-100 hover:bg-emerald-50/40 transition-colors cursor-pointer ${isGroupOpen ? 'bg-emerald-50/50' : ''}`}
                                    >
                                      <TableCell className="text-center font-mono font-bold text-gray-400 text-xs">
                                        <button
                                          type="button"
                                          onClick={(e) => { e.stopPropagation(); toggleStdPenerimaan(group.label); }}
                                          className="w-5 h-5 rounded flex items-center justify-center bg-emerald-100 hover:bg-emerald-200 text-emerald-800 text-[10px] font-bold mx-auto shadow-2xs cursor-pointer"
                                        >
                                          {isGroupOpen ? <Minus size={10} /> : <Plus size={10} />}
                                        </button>
                                      </TableCell>
                                      <TableCell>
                                        <div className="font-bold text-gray-900 text-xs sm:text-sm flex items-center gap-2">
                                          <span>💰</span>
                                          <span>{group.label}</span>
                                          <AkunPembentukTooltip label={group.label} rows={group.rows} rules={rulesList} formatRp={formatRp} type="penerimaan" />
                                        </div>
                                      </TableCell>
                                      <TableCell className="text-center">
                                        <span className="inline-block px-2.5 py-1 bg-emerald-50 text-emerald-800 rounded-lg text-xs font-bold font-mono border border-emerald-100">
                                          {group.rows.length.toLocaleString('id-ID')} Baris
                                        </span>
                                      </TableCell>
                                      <TableCell className="text-right">
                                        <span className="font-black font-mono text-emerald-950 text-sm">
                                          Rp {formatRp(group.totalPagu)}
                                        </span>
                                      </TableCell>
                                      <TableCell className="text-center">
                                        <div className="space-y-1 max-w-[110px] mx-auto">
                                          <div className="text-[11px] font-bold font-mono text-emerald-800 text-right">
                                            {proporsiPct}%
                                          </div>
                                          <div className="w-full bg-gray-200 h-1.5 rounded-full overflow-hidden">
                                            <div
                                              className="h-full bg-emerald-600 rounded-full"
                                              style={{ width: `${Math.min(100, parseFloat(proporsiPct))}%` }}
                                            />
                                          </div>
                                        </div>
                                      </TableCell>
                                      <TableCell className="text-center" onClick={(e) => e.stopPropagation()}>
                                        <Button
                                          variant="outline"
                                          size="sm"
                                          onClick={() => toggleStdPenerimaan(group.label)}
                                          className={`h-8 px-2.5 rounded-xl border text-xs font-bold gap-1 transition-all shadow-2xs cursor-pointer inline-flex items-center justify-center mx-auto ${isGroupOpen
                                            ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700'
                                            : 'border-emerald-200 bg-emerald-50/60 hover:bg-emerald-600 text-emerald-700 hover:text-white'
                                            }`}
                                          title={isGroupOpen ? `Tutup rincian penerimaan ${group.label}` : `Buka rincian penerimaan ${group.label}`}
                                        >
                                          {isGroupOpen ? <EyeOff size={14} /> : <Eye size={14} />}
                                          <span className="text-[10px] hidden sm:inline">{isGroupOpen ? 'Tutup' : 'Rincian'}</span>
                                        </Button>
                                      </TableCell>
                                    </TableRow>

                                    {/* INLINE HIERARCHICAL TABLE COLLAPSE */}
                                    {isGroupOpen && (
                                      <TableRow className="bg-emerald-50/20 border-b border-emerald-100 p-0">
                                        <TableCell colSpan={6} className="p-2 sm:p-4">
                                          <HierarchicalInlineTable
                                            rows={group.rows}
                                            type="penerimaan"
                                            formatRp={formatRp}
                                          />
                                        </TableCell>
                                      </TableRow>
                                    )}
                                  </React.Fragment>
                                );
                              })
                            )}
                          </TableBody>
                          <tfoot className="bg-emerald-50/80 font-bold border-t-2 border-emerald-200">
                            <tr>
                              <td colSpan={2} className="p-4 text-xs font-black uppercase tracking-wider text-emerald-950">
                                TOTAL KESELURUHAN PENERIMAAN ({groupedPenerimaan.length} KELOMPOK)
                              </td>
                              <td className="p-4 text-center text-xs font-black font-mono text-emerald-900">
                                {grandTotalPenerimaan.totalItems.toLocaleString('id-ID')} Baris
                              </td>
                              <td className="p-4 text-right text-sm font-black font-mono text-emerald-950">
                                Rp {formatRp(grandTotalPenerimaan.totalPagu)}
                              </td>
                              <td className="p-4 text-center text-xs font-black font-mono text-emerald-800">
                                100%
                              </td>
                              <td className="p-4 text-center text-gray-400 text-xs font-bold">
                                -
                              </td>
                            </tr>
                          </tfoot>
                        </Table>
                      </CardContent>
                    </Card>

                    {/* BAGIAN BAWAH: RINGKASAN USULAN PENGELUARAN / BELANJA */}
                    <Card className="rounded-2xl border-indigo-200/90 shadow-xs overflow-hidden">
                      <CardHeader className="bg-indigo-50/70 p-4 sm:p-5 border-b border-indigo-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <CardTitle className="text-sm sm:text-base font-black text-indigo-950 flex items-center gap-2">
                            <span>{activeTabObj?.icon || '📊'}</span>
                            <span>2. Ringkasan Alokasi Usulan Pengeluaran / Belanja ({activeTabObj?.label || 'Format Laporan'})</span>
                          </CardTitle>
                          <CardDescription className="text-xs text-indigo-800 font-medium mt-0.5">
                            Rekapitulasi total alokasi pagu belanja dan akumulasi item belanja per kelompok akun pelaporan
                          </CardDescription>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-xs font-bold font-mono bg-white text-indigo-800 border-indigo-200">
                            {groupedData.length} Group Belanja
                          </Badge>
                          <Badge className="bg-indigo-600 text-white text-xs font-bold font-mono">
                            {grandTotal.totalItems.toLocaleString('id-ID')} Total Baris
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="p-0">
                        <Table>
                          <TableHeader className="bg-indigo-50/40 border-b border-indigo-100 text-indigo-800 font-black uppercase text-[10px] tracking-wider">
                            <TableRow className="hover:bg-transparent">
                              <TableHead className="w-12 text-center text-indigo-800 text-xs uppercase font-bold py-1 px-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (expandedStdBelanjaSet.size === groupedData.length && groupedData.length > 0) {
                                      setExpandedStdBelanjaSet(new Set());
                                    } else {
                                      setExpandedStdBelanjaSet(new Set(groupedData.map((g: any) => g.label)));
                                    }
                                  }}
                                  className={`px-1.5 py-1 mx-auto rounded-md flex items-center justify-center gap-1 font-black text-[11px] transition-all shadow-2xs cursor-pointer border ${expandedStdBelanjaSet.size === groupedData.length && groupedData.length > 0
                                    ? 'bg-indigo-600 text-white border-indigo-700 hover:bg-indigo-700'
                                    : 'bg-white hover:bg-indigo-50 text-indigo-700 border-indigo-200'
                                    }`}
                                  title={expandedStdBelanjaSet.size === groupedData.length ? "Tutup Semua Kelompok Belanja" : "Buka Semua Kelompok Belanja"}
                                >
                                  {expandedStdBelanjaSet.size === groupedData.length && groupedData.length > 0 ? <Minus size={11} /> : <Plus size={11} />}
                                  <span>#</span>
                                </button>
                              </TableHead>
                              <TableHead className="text-indigo-800 text-xs uppercase font-bold min-w-[280px]">Group Belanja</TableHead>
                              <TableHead className="text-center text-indigo-800 text-xs uppercase font-bold w-36">Jumlah Baris</TableHead>
                              <TableHead className="text-right text-indigo-800 text-xs uppercase font-bold min-w-[180px]">Total Pagu Anggaran</TableHead>
                              <TableHead className="text-center text-indigo-800 text-xs uppercase font-bold w-36">% Proporsi Pagu</TableHead>
                              <TableHead className="text-center text-indigo-800 text-xs uppercase font-bold w-24">Aksi</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {groupedData.map((group, gIdx) => {
                              const isGroupOpen = expandedStdBelanjaSet.has(group.label);
                              const proporsiPct = grandTotal.anggaran > 0
                                ? ((group.totalAnggaran / grandTotal.anggaran) * 100).toFixed(1)
                                : '0';

                              return (
                                <React.Fragment key={group.label || gIdx}>
                                  <TableRow
                                    onClick={() => toggleStdBelanja(group.label)}
                                    className={`border-b border-gray-100 hover:bg-indigo-50/40 transition-colors cursor-pointer ${isGroupOpen ? 'bg-indigo-50/50' : ''}`}
                                  >
                                    <TableCell className="text-center font-mono font-bold text-gray-400 text-xs">
                                      <button
                                        type="button"
                                        onClick={(e) => { e.stopPropagation(); toggleStdBelanja(group.label); }}
                                        className="w-5 h-5 rounded flex items-center justify-center bg-indigo-100 hover:bg-indigo-200 text-indigo-800 text-[10px] font-bold mx-auto shadow-2xs cursor-pointer"
                                      >
                                        {isGroupOpen ? <Minus size={10} /> : <Plus size={10} />}
                                      </button>
                                    </TableCell>
                                    <TableCell>
                                      <div className="font-bold text-gray-900 text-xs sm:text-sm flex items-center gap-2">
                                        <span>🏷️</span>
                                        <span>{group.label}</span>
                                        <AkunPembentukTooltip label={group.label} rows={group.rows} rules={rulesList} formatRp={formatRp} type="belanja" />
                                      </div>
                                    </TableCell>
                                    <TableCell className="text-center">
                                      <span className="inline-block px-2.5 py-1 bg-indigo-50 text-indigo-800 rounded-lg text-xs font-bold font-mono border border-indigo-100">
                                        {group.rows.length.toLocaleString('id-ID')} Baris
                                      </span>
                                    </TableCell>
                                    <TableCell className="text-right">
                                      <span className="font-black font-mono text-gray-950 text-sm">
                                        Rp {formatRp(group.totalAnggaran)}
                                      </span>
                                    </TableCell>
                                    <TableCell className="text-center">
                                      <div className="space-y-1 max-w-[110px] mx-auto">
                                        <div className="text-[11px] font-bold font-mono text-gray-700 text-right">
                                          {proporsiPct}%
                                        </div>
                                        <div className="w-full bg-gray-200 h-1.5 rounded-full overflow-hidden">
                                          <div
                                            className="h-full bg-indigo-600 rounded-full"
                                            style={{ width: `${Math.min(100, parseFloat(proporsiPct))}%` }}
                                          />
                                        </div>
                                      </div>
                                    </TableCell>
                                    <TableCell className="text-center" onClick={(e) => e.stopPropagation()}>
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => toggleStdBelanja(group.label)}
                                        className={`h-8 px-2.5 rounded-xl border text-xs font-bold gap-1 transition-all shadow-2xs cursor-pointer inline-flex items-center justify-center mx-auto ${isGroupOpen
                                          ? 'bg-indigo-600 text-white border-indigo-600 hover:bg-indigo-700'
                                          : 'border-indigo-200 bg-indigo-50/60 hover:bg-indigo-600 text-indigo-700 hover:text-white'
                                          }`}
                                        title={isGroupOpen ? `Tutup rincian belanja ${group.label}` : `Buka rincian belanja ${group.label}`}
                                      >
                                        {isGroupOpen ? <EyeOff size={14} /> : <Eye size={14} />}
                                        <span className="text-[10px] hidden sm:inline">{isGroupOpen ? 'Tutup' : 'Rincian'}</span>
                                      </Button>
                                    </TableCell>
                                  </TableRow>

                                  {/* INLINE HIERARCHICAL TABLE COLLAPSE */}
                                  {isGroupOpen && (
                                    <TableRow className="bg-indigo-50/20 border-b border-indigo-100 p-0">
                                      <TableCell colSpan={6} className="p-2 sm:p-4">
                                        <HierarchicalInlineTable
                                          rows={group.rows}
                                          type="belanja"
                                          formatRp={formatRp}
                                        />
                                      </TableCell>
                                    </TableRow>
                                  )}
                                </React.Fragment>
                              );
                            })}
                          </TableBody>
                          <tfoot className="bg-indigo-50/80 font-bold border-t-2 border-indigo-200">
                            <tr>
                              <td colSpan={2} className="p-4 text-xs font-black uppercase tracking-wider text-indigo-950">
                                TOTAL KESELURUHAN PENGELUARAN ({groupedData.length} GROUP BELANJA)
                              </td>
                              <td className="p-4 text-center text-xs font-black font-mono text-gray-900">
                                {grandTotal.totalItems.toLocaleString('id-ID')} Baris
                              </td>
                              <td className="p-4 text-right text-sm font-black font-mono text-indigo-950">
                                Rp {formatRp(grandTotal.anggaran)}
                              </td>
                              <td className="p-4 text-center text-xs font-black font-mono text-gray-700">
                                100%
                              </td>
                              <td className="p-4 text-center text-gray-400 text-xs font-bold">
                                -
                              </td>
                            </tr>
                          </tfoot>
                        </Table>
                      </CardContent>
                    </Card>
                  </>
                )}
              </>
            )}

          </div>
        ) : activeViewTab === 't2_kinerja' && isKemen ? (
          /* ======================================================== */
          /* TAB VIEW: 2. KINERJA PTN BADAN HUKUM (IKU)               */
          /* ======================================================== */
          <KinerjaRkaView
            tahunFilter={tahunFilter}
            versiFilter={versiFilter}
          />
        ) : activeViewTab === 't2_kajian_risiko' && isKemen ? (
          /* ======================================================== */
          /* TAB VIEW: 8. KAJIAN RISIKO (PERMENDIKBUD 66/2015)        */
          /* ======================================================== */
          <KajianRisikoRkaView
            tahunFilter={tahunFilter}
            versiFilter={versiFilter}
          />
        ) : activeViewTab === 't2_rkt' && isKemen ? (
          /* ======================================================== */
          /* TAB VIEW: 9. RENCANA KINERJA TAHUNAN (RKT)               */
          /* ======================================================== */
          <RktRkaView
            dataList={dataList}
            tahunFilter={tahunFilter}
            versiFilter={versiFilter}
            formatRp={formatRp}
          />
        ) : (activeViewTab === 'template2' || activeViewTab.startsWith('t2_')) && isKemen ? (
          /* ======================================================== */
          /* TAB VIEW: PELAPORAN PTN-BH KEMENTERIAN (TEMPLATE 2)      */
          /* ======================================================== */
          <TemplateLaporan2View
            dataList={dataList}
            penyesuaianList={penyesuaianData.list || []}
            penerimaanList={penerimaanList}
            rulesList={rulesList}
            tahunFilter={tahunFilter}
            versiFilter={versiFilter}
            formatRp={formatRp}
            lampiranRkaData={lampiranRkaData}
            hideSubTabs={true}
            autoExportSignal={t2ExportSignal}
            autoExportWordSignal={t2ExportWordSignal}
            selectedExcelSheets={t2SelectedExcelSheets}
            onAppendExtraExcelSheets={appendRkatRawSheetsToWorkbook}
            controlledSheet={
              activeViewTab === 't2_ringkasan_biaya' ? 'ringkasan_biaya' :
                activeViewTab === 't2_ringkasan_sumber' ? 'ringkasan_sumber' :
                  activeViewTab === 't2_rincian_biaya' ? 'rincian_biaya' :
                    activeViewTab === 't2_rincian_sumber' ? 'rincian_sumber' :
                      'pengesahan'
            }
            onSheetChange={(s) => setActiveViewTab(`t2_${s}` as any)}
          />
        ) : (activeViewTab === 'rekap_unit' || activeViewTab === 'sarpras') ? (
          /* ======================================================== */
          /* TAB VIEW 2: TABEL REKAPITULASI UNIT KERJA / SARPRAS      */
          /* ======================================================== */
          isKemen ? (
            <SarprasRkaView
              dataList={dataList}
              tahunFilter={tahunFilter}
              versiFilter={versiFilter}
              formatRp={formatRp}
            />
          ) : (
            <Card className="rounded-2xl border-gray-200/80 shadow-xs overflow-hidden">
              <CardHeader className="bg-gray-50/60 p-4 sm:p-5 border-b border-gray-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-sm sm:text-base font-black text-gray-900 flex items-center gap-2">
                    <Building2 size={18} className="text-indigo-600" />
                    <span>
                      {rekapFormat === 'tujuan_sasaran_program'
                        ? 'Rekapitulasi Usulan RKAT — Tujuan, Sasaran, dan Program'
                        : rekapFormat === 'kptu'
                          ? 'Rekapitulasi Usulan RKAT per Unit Kerja (Format KPTU)'
                          : rekapFormat === 'upu'
                            ? 'Rekapitulasi Usulan RKAT per Unit Kerja (Format UPU)'
                            : rekapFormat === 'pusdi'
                              ? 'Rekapitulasi Usulan RKAT per Unit Kerja (Format PUSDI)'
                              : rekapFormat === 'fakultas_alokasi'
                                ? 'Rekapitulasi Usulan RKAT per Unit Kerja (Format Fakultas - Alokasi Unit)'
                                : 'Rekapitulasi Usulan RKAT per Unit Kerja (Format Fakultas)'}
                    </span>
                  </CardTitle>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {/* Filter Group Organisasi */}
                  <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200/80 text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => {
                        setRekapGroupFilter('Fakultas');
                        setRekapFormat('fakultas');
                      }}
                      className={`px-3 py-1 rounded-lg transition-all flex items-center gap-1 cursor-pointer ${rekapGroupFilter.toLowerCase() === 'fakultas' && rekapFormat === 'fakultas'
                        ? 'bg-white text-indigo-700 shadow-2xs font-black'
                        : 'text-slate-600 hover:text-indigo-600'
                        }`}
                    >
                      <span>🏛️</span>
                      <span>Khusus Fakultas</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRekapGroupFilter('Fakultas');
                        setRekapFormat('fakultas_alokasi');
                      }}
                      className={`px-3 py-1 rounded-lg transition-all flex items-center gap-1 cursor-pointer ${rekapFormat === 'fakultas_alokasi'
                        ? 'bg-white text-indigo-700 shadow-2xs font-black'
                        : 'text-slate-600 hover:text-indigo-600'
                        }`}
                    >
                      <span>🏛️</span>
                      <span>Khusus Fakultas (Alokasi)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRekapGroupFilter('Pusat Studi');
                        setRekapFormat('pusdi');
                      }}
                      className={`px-3 py-1 rounded-lg transition-all flex items-center gap-1 cursor-pointer ${rekapGroupFilter.toLowerCase() === 'pusat studi'
                        ? 'bg-white text-indigo-700 shadow-2xs font-black'
                        : 'text-slate-600 hover:text-indigo-600'
                        }`}
                    >
                      <span>🔬</span>
                      <span>Khusus PUSDI</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRekapGroupFilter('Unit Penunjang Universitas - UPU');
                        setRekapFormat('upu');
                      }}
                      className={`px-3 py-1 rounded-lg transition-all flex items-center gap-1 cursor-pointer ${rekapGroupFilter.toLowerCase().includes('penunjang') || rekapGroupFilter.toLowerCase().includes('upu')
                        ? 'bg-white text-indigo-700 shadow-2xs font-black'
                        : 'text-slate-600 hover:text-indigo-600'
                        }`}
                    >
                      <span>🏢</span>
                      <span>Khusus UPU</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRekapGroupFilter('KPTU');
                        setRekapFormat('kptu');
                      }}
                      className={`px-3 py-1 rounded-lg transition-all flex items-center gap-1 cursor-pointer ${rekapFormat === 'kptu'
                        ? 'bg-white text-indigo-700 shadow-2xs font-black'
                        : 'text-slate-600 hover:text-indigo-600'
                        }`}
                    >
                      <span>🏛️</span>
                      <span>Khusus KPTU</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRekapFormat('tujuan_sasaran_program');
                      }}
                      className={`px-3 py-1 rounded-lg transition-all flex items-center gap-1 cursor-pointer ${rekapFormat === 'tujuan_sasaran_program'
                        ? 'bg-white text-indigo-700 shadow-2xs font-black'
                        : 'text-slate-600 hover:text-indigo-600'
                        }`}
                    >
                      <span>🎯</span>
                      <span>Tujuan, Sasaran dan Program</span>
                    </button>
                    {groupedByOrg.filter(g =>
                      g.groupOrg.toLowerCase() !== 'fakultas' &&
                      g.groupOrg.toLowerCase() !== 'pusat studi' &&
                      !g.groupOrg.toLowerCase().includes('penunjang') &&
                      !g.groupOrg.toLowerCase().includes('upu') &&
                      g.groupOrg.toLowerCase() !== 'kptu'
                    ).map((g) => (
                      <button
                        key={g.groupOrg}
                        type="button"
                        onClick={() => setRekapGroupFilter(g.groupOrg)}
                        className={`px-2.5 py-1 rounded-lg transition-all hidden md:inline-block cursor-pointer ${rekapGroupFilter.toLowerCase() === g.groupOrg.toLowerCase()
                          ? 'bg-white text-indigo-700 shadow-2xs font-black'
                          : 'text-slate-500 hover:text-slate-800'
                          }`}
                      >
                        {g.groupOrg}
                      </button>
                    ))}
                  </div>

                  {/* Export Word Landscape Button (Dengan Modal Pilih Bagian) */}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={openRekapWordModal}
                    disabled={isExportingRekapWord}
                    className="h-8 px-2.5 rounded-xl border-sky-300 bg-sky-50 text-sky-800 hover:bg-sky-100 shadow-2xs cursor-pointer flex items-center gap-1.5 text-xs font-bold"
                    title="Export Word (Landscape) — Pilih Bagian yang Akan Diunduh"
                  >
                    <FileText size={13} className="text-sky-600" />
                    <span>Word</span>
                  </Button>

                  {/* Export Kertas Kerja Lengkap 9 Sheet Button */}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openExcelExportModal('proposal')}
                    disabled={isExportingKertasKerja}
                    className="h-8 px-2.5 rounded-xl border-indigo-300 bg-indigo-50 text-indigo-800 hover:bg-indigo-100 shadow-2xs cursor-pointer flex items-center gap-1.5 text-xs font-bold"
                    title="Export Excel Kertas Kerja Lengkap (9 Sheet: DB, Ringkasan, 5 Format Rekap Unit, & Tujuan Sasaran Program)"
                  >
                    <FileSpreadsheet size={13} className="text-indigo-600" />
                    <span>Kertas Kerja (9 Sheet)</span>
                  </Button>

                  <Badge variant="outline" className="text-xs font-bold font-mono bg-white">
                    {displayedRekapTotals.totalUnits} Unit
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="p-0 overflow-x-auto">
                {rekapFormat === 'tujuan_sasaran_program' ? (
                  <TujuanSasaranProgramView dataList={dataList} formatRp={formatRp} />
                ) : (
                <Table className={rekapFormat === 'kptu' ? 'min-w-[1350px]' : rekapFormat === 'pusdi' ? 'min-w-[1350px]' : rekapFormat === 'upu' ? 'min-w-[1450px]' : 'min-w-[1550px]'}>
                  <TableHeader className="bg-gray-100/90 border-b border-gray-200 text-gray-600 font-black uppercase text-[10px] tracking-wider">
                    {rekapFormat === 'kptu' ? (
                      /* Header Format KPTU (9 Kolom Utama: 0. Unit kerja, 1. Pagu, 2. Kerjasama, 3. Jumlah (1+2), 4. Pengeluaran Operasional, 5. Investasi (Belanja Modal), 6. Total Pengeluaran (4+5), 7. Surplus / Defisit Operasional (3-4), 8. Surplus / Defisit Anggaran (3-6)) */
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="w-12 text-center text-gray-500 text-xs uppercase font-bold py-1 px-1">
                          <button
                            type="button"
                            onClick={isAllRekapUnitsExpanded ? collapseAllRekapUnits : expandAllRekapUnits}
                            className={`px-1.5 py-1 mx-auto rounded-md flex items-center justify-center gap-1 font-black text-[11px] transition-all shadow-2xs cursor-pointer border ${isAllRekapUnitsExpanded
                              ? 'bg-indigo-600 text-white border-indigo-700 hover:bg-indigo-700'
                              : 'bg-white hover:bg-indigo-50 text-indigo-700 border-indigo-200'
                              }`}
                            title={isAllRekapUnitsExpanded ? "Tutup Semua Rincian Unit Kerja" : "Buka Semua Rincian Unit Kerja"}
                          >
                            {isAllRekapUnitsExpanded ? <Minus size={11} /> : <Plus size={11} />}
                            <span>#</span>
                          </button>
                        </TableHead>
                        <TableHead className="text-gray-700 text-xs uppercase font-bold min-w-[240px]">
                          0. Unit kerja
                        </TableHead>
                        <TableHead className="text-right text-emerald-800 text-xs uppercase font-bold min-w-[140px]">
                          1. Pagu
                        </TableHead>
                        <TableHead className="text-right text-emerald-700 text-xs uppercase font-bold min-w-[140px]">
                          2. Kerjasama
                        </TableHead>
                        <TableHead className="text-right text-emerald-950 text-xs uppercase font-black min-w-[150px] bg-emerald-50/60">
                          3. Jumlah (1+2)
                        </TableHead>
                        <TableHead className="text-right text-slate-800 text-xs uppercase font-bold min-w-[150px]">
                          4. Pengeluaran Operasional
                        </TableHead>
                        <TableHead className="text-right text-amber-800 text-xs uppercase font-bold min-w-[140px]">
                          5. Investasi (Belanja Modal)
                        </TableHead>
                        <TableHead className="text-right text-indigo-950 text-xs uppercase font-black min-w-[150px] bg-indigo-50/60">
                          6. Total Pengeluaran (4+5)
                        </TableHead>
                        <TableHead className="text-right text-slate-900 text-xs uppercase font-bold min-w-[160px]">
                          7. Surplus / Defisit Operasional (3-4)
                        </TableHead>
                        <TableHead className="text-right text-indigo-950 text-xs uppercase font-black min-w-[170px] bg-slate-50">
                          8. Surplus / Defisit Anggaran (3-6)
                        </TableHead>
                        <TableHead className="text-center text-gray-500 text-xs uppercase font-bold w-14">Aksi</TableHead>
                      </TableRow>
                    ) : rekapFormat === 'upu' ? (
                      /* Header Format UPU (10 Kolom Utama: 0 Unit Kerja, 1 Subsidi, 2 Penerimaan, 3 Luncuran, 4 Jml Sumber Pembiayaan, 5 Pengeluaran Ops, 6 Investasi Modal, 7 Total Pengeluaran, 8 Surplus/Defisit Ops, 9 Surplus/Defisit Anggaran) */
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="w-12 text-center text-gray-500 text-xs uppercase font-bold py-1 px-1">
                          <button
                            type="button"
                            onClick={isAllRekapUnitsExpanded ? collapseAllRekapUnits : expandAllRekapUnits}
                            className={`px-1.5 py-1 mx-auto rounded-md flex items-center justify-center gap-1 font-black text-[11px] transition-all shadow-2xs cursor-pointer border ${isAllRekapUnitsExpanded
                              ? 'bg-indigo-600 text-white border-indigo-700 hover:bg-indigo-700'
                              : 'bg-white hover:bg-indigo-50 text-indigo-700 border-indigo-200'
                              }`}
                            title={isAllRekapUnitsExpanded ? "Tutup Semua Rincian Unit Kerja" : "Buka Semua Rincian Unit Kerja"}
                          >
                            {isAllRekapUnitsExpanded ? <Minus size={11} /> : <Plus size={11} />}
                            <span>#</span>
                          </button>
                        </TableHead>
                        <TableHead className="text-gray-700 text-xs uppercase font-bold min-w-[240px]">
                          0. Unit Kerja
                        </TableHead>
                        <TableHead className="text-right text-gray-500 text-xs uppercase font-bold min-w-[120px]">
                          1. Subsidi
                        </TableHead>
                        <TableHead className="text-right text-emerald-950 text-xs uppercase font-black min-w-[150px] bg-emerald-50/60">
                          2. Penerimaan
                        </TableHead>
                        <TableHead className="text-right text-teal-800 text-xs uppercase font-bold min-w-[140px]">
                          3. Luncuran
                        </TableHead>
                        <TableHead className="text-right text-teal-950 text-xs uppercase font-black min-w-[160px] bg-teal-50/60">
                          4. Jml Pembiayaan (1+2+3)
                        </TableHead>
                        <TableHead className="text-right text-slate-800 text-xs uppercase font-bold min-w-[150px]">
                          5. Pengeluaran Ops
                        </TableHead>
                        <TableHead className="text-right text-amber-800 text-xs uppercase font-bold min-w-[140px]">
                          6. Investasi (Modal)
                        </TableHead>
                        <TableHead className="text-right text-indigo-950 text-xs uppercase font-black min-w-[150px] bg-indigo-50/60">
                          7. Total Pengeluaran (5+6)
                        </TableHead>
                        <TableHead className="text-right text-slate-900 text-xs uppercase font-bold min-w-[160px]">
                          8. Surplus/(Defisit) Ops (1+2-5)
                        </TableHead>
                        <TableHead className="text-right text-indigo-950 text-xs uppercase font-black min-w-[170px] bg-slate-50">
                          9. Surplus/(Defisit) Anggaran (4-7)
                        </TableHead>
                        <TableHead className="text-center text-gray-500 text-xs uppercase font-bold w-14">Aksi</TableHead>
                      </TableRow>
                    ) : rekapFormat === 'pusdi' ? (
                      /* Header Format PUSDI (9 Kolom Utama: 0 Unit Kerja, 1 Penerimaan, 2 Luncuran, 3 Jml Sumber Pembiayaan, 4 Pengeluaran Ops, 5 Investasi Modal, 6 Total Pengeluaran, 7 Surplus/Defisit Ops, 8 Surplus/Defisit Anggaran) */
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="w-12 text-center text-gray-500 text-xs uppercase font-bold py-1 px-1">
                          <button
                            type="button"
                            onClick={isAllRekapUnitsExpanded ? collapseAllRekapUnits : expandAllRekapUnits}
                            className={`px-1.5 py-1 mx-auto rounded-md flex items-center justify-center gap-1 font-black text-[11px] transition-all shadow-2xs cursor-pointer border ${isAllRekapUnitsExpanded
                              ? 'bg-indigo-600 text-white border-indigo-700 hover:bg-indigo-700'
                              : 'bg-white hover:bg-indigo-50 text-indigo-700 border-indigo-200'
                              }`}
                            title={isAllRekapUnitsExpanded ? "Tutup Semua Rincian Unit Kerja" : "Buka Semua Rincian Unit Kerja"}
                          >
                            {isAllRekapUnitsExpanded ? <Minus size={11} /> : <Plus size={11} />}
                            <span>#</span>
                          </button>
                        </TableHead>
                        <TableHead className="text-gray-700 text-xs uppercase font-bold min-w-[240px]">
                          0. Unit Kerja
                        </TableHead>
                        <TableHead className="text-right text-emerald-950 text-xs uppercase font-black min-w-[150px] bg-emerald-50/60">
                          1. Penerimaan
                        </TableHead>
                        <TableHead className="text-right text-teal-800 text-xs uppercase font-bold min-w-[140px]">
                          2. Luncuran
                        </TableHead>
                        <TableHead className="text-right text-teal-950 text-xs uppercase font-black min-w-[160px] bg-teal-50/60">
                          3. Jml Sumber Pembiayaan (1+2)
                        </TableHead>
                        <TableHead className="text-right text-slate-800 text-xs uppercase font-bold min-w-[150px]">
                          4. Pengeluaran Operasional
                        </TableHead>
                        <TableHead className="text-right text-amber-800 text-xs uppercase font-bold min-w-[140px]">
                          5. Investasi (Belanja Modal)
                        </TableHead>
                        <TableHead className="text-right text-indigo-950 text-xs uppercase font-black min-w-[150px] bg-indigo-50/60">
                          6. Total Pengeluaran (4+5)
                        </TableHead>
                        <TableHead className="text-right text-slate-900 text-xs uppercase font-bold min-w-[160px]">
                          7. Surplus/(Defisit) Ops (1-4)
                        </TableHead>
                        <TableHead className="text-right text-indigo-950 text-xs uppercase font-black min-w-[170px] bg-slate-50">
                          8. Surplus/(Defisit) Anggaran (3-6)
                        </TableHead>
                        <TableHead className="text-center text-gray-500 text-xs uppercase font-bold w-14">Aksi</TableHead>
                      </TableRow>
                    ) : (
                      /* Header Format Fakultas (11 Kolom Standar: 0 Unit, 1 Pendidikan, 2 Non Pendidikan, 3 Jml Penerimaan, 4 Luncuran, 5 Jml Pembiayaan, 6 Ops, 7 Modal, 8 Total Pengeluaran, 9 S/D Ops, 10 S/D Anggaran) */
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="w-12 text-center text-gray-500 text-xs uppercase font-bold py-1 px-1">
                          <button
                            type="button"
                            onClick={isAllRekapUnitsExpanded ? collapseAllRekapUnits : expandAllRekapUnits}
                            className={`px-1.5 py-1 mx-auto rounded-md flex items-center justify-center gap-1 font-black text-[11px] transition-all shadow-2xs cursor-pointer border ${isAllRekapUnitsExpanded
                              ? 'bg-indigo-600 text-white border-indigo-700 hover:bg-indigo-700'
                              : 'bg-white hover:bg-indigo-50 text-indigo-700 border-indigo-200'
                              }`}
                            title={isAllRekapUnitsExpanded ? "Tutup Semua Rincian Unit Kerja" : "Buka Semua Rincian Unit Kerja"}
                          >
                            {isAllRekapUnitsExpanded ? <Minus size={11} /> : <Plus size={11} />}
                            <span>#</span>
                          </button>
                        </TableHead>
                        <TableHead className="text-gray-700 text-xs uppercase font-bold min-w-[230px]">
                          0. Unit Kerja
                        </TableHead>
                        <TableHead className="text-right text-emerald-800 text-xs uppercase font-bold min-w-[140px]">
                          {rekapFormat === 'fakultas_alokasi' ? '1. Pen. Pendidikan (Alokasi)' : '1. Pen. Pendidikan'}
                        </TableHead>
                        <TableHead className="text-right text-emerald-700 text-xs uppercase font-bold min-w-[140px]">
                          {rekapFormat === 'fakultas_alokasi' ? '2. Pen. Non Pendidikan (Alokasi)' : '2. Pen. Non Pendidikan'}
                        </TableHead>
                        <TableHead className="text-right text-emerald-950 text-xs uppercase font-black min-w-[150px] bg-emerald-50/60">
                          3. Jml Penerimaan (1+2)
                        </TableHead>
                        <TableHead className="text-right text-teal-800 text-xs uppercase font-bold min-w-[140px]">
                          4. Luncuran
                        </TableHead>
                        <TableHead className="text-right text-teal-950 text-xs uppercase font-black min-w-[160px] bg-teal-50/60">
                          5. Jml Pembiayaan (3+4)
                        </TableHead>
                        <TableHead className="text-right text-slate-800 text-xs uppercase font-bold min-w-[150px]">
                          6. Pengeluaran Ops
                        </TableHead>
                        <TableHead className="text-right text-amber-800 text-xs uppercase font-bold min-w-[140px]">
                          7. Investasi (Modal)
                        </TableHead>
                        <TableHead className="text-right text-indigo-950 text-xs uppercase font-black min-w-[150px] bg-indigo-50/60">
                          8. Total Pengeluaran (6+7)
                        </TableHead>
                        <TableHead className="text-right text-slate-900 text-xs uppercase font-bold min-w-[160px]">
                          9. Surplus/(Defisit) Ops (3-6)
                        </TableHead>
                        <TableHead className="text-right text-indigo-950 text-xs uppercase font-black min-w-[170px] bg-slate-50">
                          10. Surplus/(Defisit) Anggaran (5-8)
                        </TableHead>
                        <TableHead className="text-center text-gray-500 text-xs uppercase font-bold w-14">Aksi</TableHead>
                      </TableRow>
                    )}
                  </TableHeader>
                  <TableBody>
                    {displayedRekapGroups.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={rekapFormat === 'kptu' ? 11 : rekapFormat === 'upu' ? 12 : rekapFormat === 'pusdi' ? 11 : 13} className="text-center py-12 text-gray-400 font-medium">
                          Tidak ada data unit kerja yang sesuai kriteria filter.
                        </TableCell>
                      </TableRow>
                    ) : (
                      displayedRekapGroups.map((group) => {
                        return (
                          <React.Fragment key={group.groupOrg}>
                            {/* Header Group Organisasi dari Master gov_units */}
                            <TableRow className="bg-indigo-50/80 border-t-2 border-b border-indigo-200 hover:bg-indigo-50/90">
                              <TableCell colSpan={rekapFormat === 'kptu' ? 11 : rekapFormat === 'upu' ? 12 : rekapFormat === 'pusdi' ? 11 : 13} className="px-4 py-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 font-black text-xs text-indigo-950 uppercase tracking-wide">
                                    <Building2 size={15} className="text-indigo-600" />
                                    <span>GROUP: {group.groupOrg}</span>
                                    <span className="text-[10px] font-bold font-mono px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800">
                                      {group.units.length} Unit Kerja
                                    </span>
                                  </div>
                                  <div className="text-[11px] font-bold font-mono text-indigo-900 flex flex-wrap items-center gap-3">
                                    <span className="text-teal-800 font-black">
                                      {rekapFormat === 'kptu'
                                        ? `Jumlah (1+2): Rp ${formatRp(group.totalJumlahKptu || 0)}`
                                        : `Pembiayaan: Rp ${formatRp(group.totalSumberPembiayaan)}`}
                                    </span>
                                    <span>•</span>
                                    <span className="text-indigo-950 font-black">Pengeluaran: Rp {formatRp(group.totalPengeluaran)}</span>
                                    <span>•</span>
                                    <span className={(rekapFormat === 'kptu' ? (group.totalSurplusDefisitAnggaranKptu || 0) : group.totalSurplusDefisitAnggaran) >= 0 ? 'text-emerald-700 font-black' : 'text-rose-700 font-black'}>
                                      S/D Anggaran: {(rekapFormat === 'kptu' ? (group.totalSurplusDefisitAnggaranKptu || 0) : group.totalSurplusDefisitAnggaran) < 0 && '- '}Rp {formatRp(Math.abs(rekapFormat === 'kptu' ? (group.totalSurplusDefisitAnggaranKptu || 0) : group.totalSurplusDefisitAnggaran))}
                                    </span>
                                  </div>
                                </div>
                              </TableCell>
                            </TableRow>

                            {/* Baris per Unit Kerja dalam Group */}
                            {group.units.map((item, uIdx) => {
                              const isUnitExpanded = expandedRekapUnits.has(item.unit);

                              if (rekapFormat === 'kptu') {
                                return (
                                  <React.Fragment key={item.unit || uIdx}>
                                    <TableRow
                                      onClick={() => toggleRekapUnit(item.unit)}
                                      className={`border-b border-gray-100 hover:bg-indigo-50/40 transition-colors text-xs cursor-pointer ${isUnitExpanded ? 'bg-indigo-50/50 font-medium' : ''}`}
                                    >
                                      <TableCell className="text-center font-mono font-bold text-gray-400 align-middle py-2 px-1" onClick={(e) => e.stopPropagation()}>
                                        <div className="flex items-center justify-center gap-1.5">
                                          <button
                                            type="button"
                                            onClick={() => toggleRekapUnit(item.unit)}
                                            className={`w-5 h-5 rounded flex items-center justify-center text-[10px] font-bold transition-all shadow-2xs cursor-pointer ${isUnitExpanded
                                              ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                                              : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200'
                                              }`}
                                          >
                                            {isUnitExpanded ? <Minus size={11} /> : <Plus size={11} />}
                                          </button>
                                          <span>{uIdx + 1}</span>
                                        </div>
                                      </TableCell>
                                      <TableCell className="align-middle py-2.5">
                                        <div className="font-bold text-gray-900 text-xs flex items-start gap-1.5">
                                          <span className="text-indigo-600 font-bold shrink-0 mt-0.5">•</span>
                                          <div>
                                            <span>{item.unit}</span>
                                            <div className="text-[10px] text-gray-400 font-mono font-medium flex items-center gap-1.5">
                                              <span>{item.count.toLocaleString('id-ID')} usulan</span>
                                              <span>•</span>
                                              <span className="text-emerald-700 font-semibold">{item.penerimaanCount.toLocaleString('id-ID')} penerimaan</span>
                                            </div>
                                          </div>
                                        </div>
                                      </TableCell>

                                      {/* 1. Pagu */}
                                      <TableCell className="text-right align-middle font-mono text-emerald-800 py-2.5">
                                        Rp {formatRp(item.pagu || 0)}
                                      </TableCell>

                                      {/* 2. Kerjasama */}
                                      <TableCell className="text-right align-middle font-mono text-emerald-700 py-2.5">
                                        Rp {formatRp(item.kerjasama || 0)}
                                      </TableCell>

                                      {/* 3. Jumlah (1+2) */}
                                      <TableCell className="text-right align-middle font-mono font-black text-emerald-950 bg-emerald-50/40 py-2.5">
                                        Rp {formatRp(item.jumlahKptu || 0)}
                                      </TableCell>

                                      {/* 4. Pengeluaran Operasional */}
                                      <TableCell className="text-right align-middle font-mono text-slate-800 py-2.5">
                                        Rp {formatRp(item.operasional)}
                                      </TableCell>

                                      {/* 5. Investasi (Belanja Modal) */}
                                      <TableCell className="text-right align-middle font-mono text-amber-900 py-2.5">
                                        Rp {formatRp(item.modal)}
                                      </TableCell>

                                      {/* 6. Total Pengeluaran (4+5) */}
                                      <TableCell className="text-right align-middle font-mono font-black text-indigo-950 bg-indigo-50/30 py-2.5">
                                        Rp {formatRp(item.totalPengeluaran)}
                                      </TableCell>

                                      {/* 7. Surplus / Defisit Operasional (3-4) */}
                                      <TableCell className="text-right align-middle font-mono font-bold py-2.5">
                                        <span className={`inline-block px-1.5 py-0.5 rounded text-[11px] ${(item.surplusDefisitOperasionalKptu || 0) >= 0
                                          ? 'bg-emerald-50 text-emerald-700'
                                          : 'bg-rose-50 text-rose-700'
                                          }`}>
                                          {(item.surplusDefisitOperasionalKptu || 0) < 0 && '- '}Rp {formatRp(Math.abs(item.surplusDefisitOperasionalKptu || 0))}
                                        </span>
                                      </TableCell>

                                      {/* 8. Surplus / Defisit Anggaran (3-6) */}
                                      <TableCell className="text-right align-middle font-mono font-black bg-slate-50/80 py-2.5">
                                        <span className={`inline-block px-2 py-0.5 rounded text-[11px] ${(item.surplusDefisitAnggaranKptu || 0) >= 0
                                          ? 'bg-emerald-100/80 text-emerald-800 font-black'
                                          : 'bg-rose-100/80 text-rose-800 font-black'
                                          }`}>
                                          {(item.surplusDefisitAnggaranKptu || 0) < 0 && '- '}Rp {formatRp(Math.abs(item.surplusDefisitAnggaranKptu || 0))}
                                        </span>
                                      </TableCell>

                                      {/* Aksi */}
                                      <TableCell className="text-center align-middle py-2.5" onClick={(e) => e.stopPropagation()}>
                                        <Button
                                          variant="outline"
                                          size="sm"
                                          onClick={() => toggleRekapUnit(item.unit)}
                                          className={`h-7 px-2 text-xs font-bold rounded-lg border gap-1 transition-all shadow-2xs cursor-pointer ${isUnitExpanded
                                            ? 'bg-indigo-600 text-white border-indigo-600 hover:bg-indigo-700'
                                            : 'border-slate-200 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700'
                                            }`}
                                          title={isUnitExpanded ? `Tutup rincian ${item.unit}` : `Buka rincian ${item.unit}`}
                                        >
                                          {isUnitExpanded ? <EyeOff size={13} /> : <Eye size={13} />}
                                          <span className="text-[10px] hidden sm:inline">{isUnitExpanded ? 'Tutup' : 'Rincian'}</span>
                                        </Button>
                                      </TableCell>
                                    </TableRow>

                                    {/* INLINE HIERARCHICAL TABLE PER UNIT (KPTU) */}
                                    {isUnitExpanded && (
                                      <TableRow className="bg-slate-50/70 border-b-2 border-indigo-200">
                                        <TableCell colSpan={11} className="p-1 sm:p-2">
                                          <UnitDetailHierarchyTable
                                            unitData={item}
                                            rekapFormat="kptu"
                                            formatRp={formatRp}
                                            modeLaporan={modeLaporan}
                                            expandAllTrigger={rekapExpandAllTrigger}
                                          />
                                        </TableCell>
                                      </TableRow>
                                    )}
                                  </React.Fragment>
                                );
                              }

                              if (rekapFormat === 'upu') {
                                return (
                                  <React.Fragment key={item.unit || uIdx}>
                                    <TableRow
                                      onClick={() => toggleRekapUnit(item.unit)}
                                      className={`border-b border-gray-100 hover:bg-indigo-50/40 transition-colors text-xs cursor-pointer ${isUnitExpanded ? 'bg-indigo-50/50 font-medium' : ''}`}
                                    >
                                      <TableCell className="text-center font-mono font-bold text-gray-400 align-middle py-2 px-1" onClick={(e) => e.stopPropagation()}>
                                        <div className="flex items-center justify-center gap-1.5">
                                          <button
                                            type="button"
                                            onClick={() => toggleRekapUnit(item.unit)}
                                            className={`w-5 h-5 rounded flex items-center justify-center text-[10px] font-bold transition-all shadow-2xs cursor-pointer ${isUnitExpanded
                                              ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                                              : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200'
                                              }`}
                                            title={isUnitExpanded ? `Tutup rincian ${item.unit}` : `Buka rincian ${item.unit}`}
                                          >
                                            {isUnitExpanded ? <Minus size={10} /> : <Plus size={10} />}
                                          </button>
                                          <span className="text-[10px] text-gray-400 font-mono hidden sm:inline">{uIdx + 1}</span>
                                        </div>
                                      </TableCell>

                                      {/* 0. Unit Kerja */}
                                      <TableCell className="align-middle py-2.5">
                                        <div className="font-bold text-gray-900 text-xs flex items-start gap-1.5">
                                          <span className="text-indigo-600 font-bold shrink-0 mt-0.5">•</span>
                                          <div>
                                            <span>{item.unit}</span>
                                            <div className="text-[10px] text-gray-400 font-mono font-medium flex items-center gap-1.5">
                                              <span>{item.count.toLocaleString('id-ID')} usulan</span>
                                              <span>•</span>
                                              <span className="text-emerald-700 font-semibold">{item.penerimaanCount.toLocaleString('id-ID')} penerimaan</span>
                                            </div>
                                          </div>
                                        </div>
                                      </TableCell>

                                      {/* 1. Subsidi (Dari tbl gov_pagu_anggaran Pagu Awal) */}
                                      <TableCell className="text-right align-middle font-mono text-emerald-800 py-2.5">
                                        Rp {formatRp(item.subsidi ?? item.pagu ?? 0)}
                                      </TableCell>

                                      {/* 2. Penerimaan */}
                                      <TableCell className="text-right align-middle font-mono font-bold text-emerald-900 bg-emerald-50/30 py-2.5">
                                        Rp {formatRp(item.jumlahPenerimaan)}
                                      </TableCell>

                                      {/* 3. Luncuran */}
                                      <TableCell className="text-right align-middle font-mono text-teal-800 py-2.5">
                                        Rp {formatRp(item.luncuran)}
                                      </TableCell>

                                      {/* 4. Jml Sumber Pembiayaan (1+2+3) */}
                                      <TableCell className="text-right align-middle font-mono font-black text-teal-950 bg-teal-50/40 py-2.5">
                                        Rp {formatRp(item.sumberPembiayaanUpu)}
                                      </TableCell>

                                      {/* 5. Pengeluaran Operasional */}
                                      <TableCell className="text-right align-middle font-mono text-slate-800 py-2.5">
                                        Rp {formatRp(item.operasional)}
                                      </TableCell>

                                      {/* 6. Investasi (Belanja Modal) */}
                                      <TableCell className="text-right align-middle font-mono text-amber-900 py-2.5">
                                        Rp {formatRp(item.modal)}
                                      </TableCell>

                                      {/* 7. Total Pengeluaran (5+6) */}
                                      <TableCell className="text-right align-middle font-mono font-black text-indigo-950 bg-indigo-50/30 py-2.5">
                                        Rp {formatRp(item.totalPengeluaran)}
                                      </TableCell>

                                      {/* 8. Surplus / (Defisit) Operasional (1+2-5) */}
                                      <TableCell className="text-right align-middle font-mono font-bold py-2.5">
                                        <span className={`inline-block px-1.5 py-0.5 rounded text-[11px] ${item.surplusDefisitOperasionalUpu >= 0
                                          ? 'bg-emerald-50 text-emerald-700'
                                          : 'bg-rose-50 text-rose-700'
                                          }`}>
                                          {item.surplusDefisitOperasionalUpu < 0 && '- '}Rp {formatRp(Math.abs(item.surplusDefisitOperasionalUpu))}
                                        </span>
                                      </TableCell>

                                      {/* 9. Surplus / (Defisit) Anggaran (4-7) */}
                                      <TableCell className="text-right align-middle font-mono font-black bg-slate-50/80 py-2.5">
                                        <span className={`inline-block px-2 py-0.5 rounded text-[11px] ${item.surplusDefisitAnggaranUpu >= 0
                                          ? 'bg-emerald-100/80 text-emerald-800 font-black'
                                          : 'bg-rose-100/80 text-rose-800 font-black'
                                          }`}>
                                          {item.surplusDefisitAnggaranUpu < 0 && '- '}Rp {formatRp(Math.abs(item.surplusDefisitAnggaranUpu))}
                                        </span>
                                      </TableCell>

                                      {/* Aksi */}
                                      <TableCell className="text-center align-middle py-2.5" onClick={(e) => e.stopPropagation()}>
                                        <Button
                                          variant="outline"
                                          size="sm"
                                          onClick={() => toggleRekapUnit(item.unit)}
                                          className={`h-7 px-2 text-xs font-bold rounded-lg border gap-1 transition-all shadow-2xs cursor-pointer ${isUnitExpanded
                                            ? 'bg-indigo-600 text-white border-indigo-600 hover:bg-indigo-700'
                                            : 'border-slate-200 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700'
                                            }`}
                                          title={isUnitExpanded ? `Tutup rincian ${item.unit}` : `Buka rincian ${item.unit}`}
                                        >
                                          {isUnitExpanded ? <EyeOff size={13} /> : <Eye size={13} />}
                                          <span className="text-[10px] hidden sm:inline">{isUnitExpanded ? 'Tutup' : 'Rincian'}</span>
                                        </Button>
                                      </TableCell>
                                    </TableRow>

                                    {/* INLINE HIERARCHICAL TABLE PER UNIT (UPU) */}
                                    {isUnitExpanded && (
                                      <TableRow className="bg-slate-50/70 border-b-2 border-indigo-200">
                                        <TableCell colSpan={12} className="p-1 sm:p-2">
                                          <UnitDetailHierarchyTable
                                            unitData={item}
                                            rekapFormat="upu"
                                            formatRp={formatRp}
                                            modeLaporan={modeLaporan}
                                            expandAllTrigger={rekapExpandAllTrigger}
                                          />
                                        </TableCell>
                                      </TableRow>
                                    )}
                                  </React.Fragment>
                                );
                              }

                              if (rekapFormat === 'pusdi') {
                                return (
                                  <React.Fragment key={item.unit || uIdx}>
                                    <TableRow
                                      onClick={() => toggleRekapUnit(item.unit)}
                                      className={`border-b border-gray-100 hover:bg-indigo-50/40 transition-colors text-xs cursor-pointer ${isUnitExpanded ? 'bg-indigo-50/50 font-medium' : ''}`}
                                    >
                                      <TableCell className="text-center font-mono font-bold text-gray-400 align-middle py-2 px-1" onClick={(e) => e.stopPropagation()}>
                                        <div className="flex items-center justify-center gap-1.5">
                                          <button
                                            type="button"
                                            onClick={() => toggleRekapUnit(item.unit)}
                                            className={`w-5 h-5 rounded flex items-center justify-center text-[10px] font-bold transition-all shadow-2xs cursor-pointer ${isUnitExpanded
                                              ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                                              : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200'
                                              }`}
                                            title={isUnitExpanded ? `Tutup rincian ${item.unit}` : `Buka rincian ${item.unit}`}
                                          >
                                            {isUnitExpanded ? <Minus size={10} /> : <Plus size={10} />}
                                          </button>
                                          <span className="text-[10px] text-gray-400 font-mono hidden sm:inline">{uIdx + 1}</span>
                                        </div>
                                      </TableCell>

                                      {/* 0. Unit Kerja */}
                                      <TableCell className="align-middle py-2.5">
                                        <div className="font-bold text-gray-900 text-xs flex items-start gap-1.5">
                                          <span className="text-indigo-600 font-bold shrink-0 mt-0.5">•</span>
                                          <div>
                                            <span>{item.unit}</span>
                                            <div className="text-[10px] text-gray-400 font-mono font-medium flex items-center gap-1.5">
                                              <span>{item.count.toLocaleString('id-ID')} usulan</span>
                                              <span>•</span>
                                              <span className="text-emerald-700 font-semibold">{item.penerimaanCount.toLocaleString('id-ID')} penerimaan</span>
                                            </div>
                                          </div>
                                        </div>
                                      </TableCell>

                                      {/* 1. Penerimaan */}
                                      <TableCell className="text-right align-middle font-mono font-bold text-emerald-900 bg-emerald-50/30 py-2.5">
                                        Rp {formatRp(item.jumlahPenerimaan)}
                                      </TableCell>

                                      {/* 2. Luncuran */}
                                      <TableCell className="text-right align-middle font-mono text-teal-800 py-2.5">
                                        Rp {formatRp(item.luncuran)}
                                      </TableCell>

                                      {/* 3. Jml Sumber Pembiayaan (1+2) */}
                                      <TableCell className="text-right align-middle font-mono font-black text-teal-950 bg-teal-50/40 py-2.5">
                                        Rp {formatRp(item.sumberPembiayaan)}
                                      </TableCell>

                                      {/* 4. Pengeluaran Operasional */}
                                      <TableCell className="text-right align-middle font-mono text-slate-800 py-2.5">
                                        Rp {formatRp(item.operasional)}
                                      </TableCell>

                                      {/* 5. Investasi (Belanja Modal) */}
                                      <TableCell className="text-right align-middle font-mono text-amber-900 py-2.5">
                                        Rp {formatRp(item.modal)}
                                      </TableCell>

                                      {/* 6. Total Pengeluaran (4+5) */}
                                      <TableCell className="text-right align-middle font-mono font-black text-indigo-950 bg-indigo-50/30 py-2.5">
                                        Rp {formatRp(item.totalPengeluaran)}
                                      </TableCell>

                                      {/* 7. Surplus / (Defisit) Operasional (1-4) */}
                                      <TableCell className="text-right align-middle font-mono font-bold py-2.5">
                                        <span className={`inline-block px-1.5 py-0.5 rounded text-[11px] ${item.surplusDefisitOperasional >= 0
                                          ? 'bg-emerald-50 text-emerald-700'
                                          : 'bg-rose-50 text-rose-700'
                                          }`}>
                                          {item.surplusDefisitOperasional < 0 && '- '}Rp {formatRp(Math.abs(item.surplusDefisitOperasional))}
                                        </span>
                                      </TableCell>

                                      {/* 8. Surplus / (Defisit) Anggaran (3-6) */}
                                      <TableCell className="text-right align-middle font-mono font-black bg-slate-50/80 py-2.5">
                                        <span className={`inline-block px-2 py-0.5 rounded text-[11px] ${item.surplusDefisitAnggaran >= 0
                                          ? 'bg-emerald-100/80 text-emerald-800 font-black'
                                          : 'bg-rose-100/80 text-rose-800 font-black'
                                          }`}>
                                          {item.surplusDefisitAnggaran < 0 && '- '}Rp {formatRp(Math.abs(item.surplusDefisitAnggaran))}
                                        </span>
                                      </TableCell>

                                      {/* Aksi */}
                                      <TableCell className="text-center align-middle py-2.5" onClick={(e) => e.stopPropagation()}>
                                        <Button
                                          variant="outline"
                                          size="sm"
                                          onClick={() => toggleRekapUnit(item.unit)}
                                          className={`h-7 px-2 text-xs font-bold rounded-lg border gap-1 transition-all shadow-2xs cursor-pointer ${isUnitExpanded
                                            ? 'bg-indigo-600 text-white border-indigo-600 hover:bg-indigo-700'
                                            : 'border-slate-200 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700'
                                            }`}
                                          title={isUnitExpanded ? `Tutup rincian ${item.unit}` : `Buka rincian ${item.unit}`}
                                        >
                                          {isUnitExpanded ? <EyeOff size={13} /> : <Eye size={13} />}
                                          <span className="text-[10px] hidden sm:inline">{isUnitExpanded ? 'Tutup' : 'Rincian'}</span>
                                        </Button>
                                      </TableCell>
                                    </TableRow>

                                    {/* INLINE HIERARCHICAL TABLE PER UNIT (PUSDI) */}
                                    {isUnitExpanded && (
                                      <TableRow className="bg-slate-50/70 border-b-2 border-indigo-200">
                                        <TableCell colSpan={11} className="p-1 sm:p-2">
                                          <UnitDetailHierarchyTable
                                            unitData={item}
                                            rekapFormat="pusdi"
                                            formatRp={formatRp}
                                            modeLaporan={modeLaporan}
                                            expandAllTrigger={rekapExpandAllTrigger}
                                          />
                                        </TableCell>
                                      </TableRow>
                                    )}
                                  </React.Fragment>
                                );
                              }

                              // Format Fakultas (Original 11 Kolom)
                              return (
                                <React.Fragment key={item.unit || uIdx}>
                                  <TableRow
                                    onClick={() => toggleRekapUnit(item.unit)}
                                    className={`border-b border-gray-100 hover:bg-indigo-50/40 transition-colors text-xs cursor-pointer ${isUnitExpanded ? 'bg-indigo-50/50 font-medium' : ''}`}
                                  >
                                    <TableCell className="text-center font-mono font-bold text-gray-400 align-middle py-2 px-1" onClick={(e) => e.stopPropagation()}>
                                      <div className="flex items-center justify-center gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => toggleRekapUnit(item.unit)}
                                          className={`w-5 h-5 rounded flex items-center justify-center text-[10px] font-bold transition-all shadow-2xs cursor-pointer ${isUnitExpanded
                                            ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                                            : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200'
                                            }`}
                                          title={isUnitExpanded ? `Tutup rincian ${item.unit}` : `Buka rincian ${item.unit}`}
                                        >
                                          {isUnitExpanded ? <Minus size={10} /> : <Plus size={10} />}
                                        </button>
                                        <span className="text-[10px] text-gray-400 font-mono hidden sm:inline">{uIdx + 1}</span>
                                      </div>
                                    </TableCell>

                                    {/* 0. Unit Kerja */}
                                    <TableCell className="align-middle py-2.5">
                                      <div className="font-bold text-gray-900 text-xs flex items-start gap-1.5">
                                        <span className="text-indigo-600 font-bold shrink-0 mt-0.5">•</span>
                                        <div>
                                          <span>{item.unit}</span>
                                          <div className="text-[10px] text-gray-400 font-mono font-medium flex items-center gap-1.5">
                                            <span>{item.count.toLocaleString('id-ID')} usulan</span>
                                            <span>•</span>
                                            <span className="text-emerald-700 font-semibold">{item.penerimaanCount.toLocaleString('id-ID')} penerimaan</span>
                                          </div>
                                        </div>
                                      </div>
                                    </TableCell>

                                    {/* 1. Penerimaan Pendidikan */}
                                    <TableCell className="text-right align-middle font-mono text-gray-800 py-2.5">
                                      Rp {formatRp(rekapFormat === 'fakultas_alokasi' ? item.pendidikanAlokasi : item.pendidikan)}
                                    </TableCell>

                                    {/* 2. Penerimaan Non Pendidikan */}
                                    <TableCell className="text-right align-middle font-mono text-gray-800 py-2.5">
                                      Rp {formatRp(rekapFormat === 'fakultas_alokasi' ? item.nonPendidikanAlokasi : item.nonPendidikan)}
                                    </TableCell>

                                    {/* 3. Jumlah Penerimaan (1+2) */}
                                    <TableCell className="text-right align-middle font-mono font-bold text-emerald-900 bg-emerald-50/30 py-2.5">
                                      Rp {formatRp(rekapFormat === 'fakultas_alokasi' ? item.jumlahPenerimaanAlokasi : item.jumlahPenerimaan)}
                                    </TableCell>

                                    {/* 4. Luncuran */}
                                    <TableCell className="text-right align-middle font-mono text-teal-800 py-2.5">
                                      Rp {formatRp(item.luncuran)}
                                    </TableCell>

                                    {/* 5. Jml Sumber Pembiayaan (3+4) */}
                                    <TableCell className="text-right align-middle font-mono font-black text-teal-950 bg-teal-50/40 py-2.5">
                                      Rp {formatRp(rekapFormat === 'fakultas_alokasi' ? item.sumberPembiayaanAlokasi : item.sumberPembiayaan)}
                                    </TableCell>

                                    {/* 6. Pengeluaran Operasional */}
                                    <TableCell className="text-right align-middle font-mono text-slate-800 py-2.5">
                                      Rp {formatRp(item.operasional)}
                                    </TableCell>

                                    {/* 7. Investasi (Belanja Modal) */}
                                    <TableCell className="text-right align-middle font-mono text-amber-900 py-2.5">
                                      Rp {formatRp(item.modal)}
                                    </TableCell>

                                    {/* 8. Total Pengeluaran (6+7) */}
                                    <TableCell className="text-right align-middle font-mono font-black text-indigo-950 bg-indigo-50/30 py-2.5">
                                      Rp {formatRp(item.totalPengeluaran)}
                                    </TableCell>

                                    {/* 9. Surplus / (Defisit) Operasional (3-6) */}
                                    <TableCell className="text-right align-middle font-mono font-bold py-2.5">
                                      {(() => {
                                        const sdo = rekapFormat === 'fakultas_alokasi' ? item.surplusDefisitOperasionalAlokasi : item.surplusDefisitOperasional;
                                        return (
                                          <span className={`inline-block px-1.5 py-0.5 rounded text-[11px] ${sdo >= 0
                                            ? 'bg-emerald-50 text-emerald-700'
                                            : 'bg-rose-50 text-rose-700'
                                            }`}>
                                            {sdo < 0 && '- '}Rp {formatRp(Math.abs(sdo))}
                                          </span>
                                        );
                                      })()}
                                    </TableCell>

                                    {/* 10. Surplus / (Defisit) Anggaran (5-8) */}
                                    <TableCell className="text-right align-middle font-mono font-black bg-slate-50/80 py-2.5">
                                      {(() => {
                                        const sda = rekapFormat === 'fakultas_alokasi' ? item.surplusDefisitAnggaranAlokasi : item.surplusDefisitAnggaran;
                                        return (
                                          <span className={`inline-block px-2 py-0.5 rounded text-[11px] ${sda >= 0
                                            ? 'bg-emerald-100/80 text-emerald-800 font-black'
                                            : 'bg-rose-100/80 text-rose-800 font-black'
                                            }`}>
                                            {sda < 0 && '- '}Rp {formatRp(Math.abs(sda))}
                                          </span>
                                        );
                                      })()}
                                    </TableCell>

                                    {/* Aksi */}
                                    <TableCell className="text-center align-middle py-2.5" onClick={(e) => e.stopPropagation()}>
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => toggleRekapUnit(item.unit)}
                                        className={`h-7 px-2 text-xs font-bold rounded-lg border gap-1 transition-all shadow-2xs cursor-pointer ${isUnitExpanded
                                          ? 'bg-indigo-600 text-white border-indigo-600 hover:bg-indigo-700'
                                          : 'border-slate-200 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700'
                                          }`}
                                        title={isUnitExpanded ? `Tutup rincian ${item.unit}` : `Buka rincian ${item.unit}`}
                                      >
                                        {isUnitExpanded ? <EyeOff size={13} /> : <Eye size={13} />}
                                        <span className="text-[10px] hidden sm:inline">{isUnitExpanded ? 'Tutup' : 'Rincian'}</span>
                                      </Button>
                                    </TableCell>
                                  </TableRow>

                                  {/* INLINE HIERARCHICAL TABLE PER UNIT (FAKULTAS) */}
                                  {isUnitExpanded && (
                                    <TableRow className="bg-slate-50/70 border-b-2 border-indigo-200">
                                      <TableCell colSpan={13} className="p-1 sm:p-2">
                                        <UnitDetailHierarchyTable
                                          unitData={item}
                                          rekapFormat="fakultas"
                                          formatRp={formatRp}
                                          modeLaporan={modeLaporan}
                                          expandAllTrigger={rekapExpandAllTrigger}
                                        />
                                      </TableCell>
                                    </TableRow>
                                  )}
                                </React.Fragment>
                              );
                            })}

                            {/* Subtotal Baris per Group Org */}
                            {rekapFormat === 'kptu' ? (
                              <TableRow className="bg-slate-100/90 font-bold border-b-2 border-slate-300 text-slate-900 text-xs">
                                <TableCell colSpan={2} className="px-3 py-2 text-[11px] font-black uppercase text-right tracking-wider">
                                  SUBTOTAL {group.groupOrg.toUpperCase()} ({group.units.length} UNIT)
                                </TableCell>
                                <TableCell className="px-3 py-2 text-right font-bold font-mono text-emerald-800">
                                  Rp {formatRp(group.totalPagu || 0)}
                                </TableCell>
                                <TableCell className="px-3 py-2 text-right font-bold font-mono text-emerald-700">
                                  Rp {formatRp(group.totalKerjasama || 0)}
                                </TableCell>
                                <TableCell className="px-3 py-2 text-right font-black font-mono text-emerald-950 bg-emerald-100/50">
                                  Rp {formatRp(group.totalJumlahKptu || 0)}
                                </TableCell>
                                <TableCell className="px-3 py-2 text-right font-bold font-mono text-slate-900">
                                  Rp {formatRp(group.totalOperasional)}
                                </TableCell>
                                <TableCell className="px-3 py-2 text-right font-bold font-mono text-amber-900">
                                  Rp {formatRp(group.totalModal)}
                                </TableCell>
                                <TableCell className="px-3 py-2 text-right font-black font-mono text-indigo-950 bg-indigo-100/50">
                                  Rp {formatRp(group.totalPengeluaran)}
                                </TableCell>
                                <TableCell className={`px-3 py-2 text-right font-bold font-mono ${(group.totalSurplusDefisitOperasionalKptu || 0) >= 0 ? 'text-emerald-700' : 'text-rose-700'
                                  }`}>
                                  {(group.totalSurplusDefisitOperasionalKptu || 0) < 0 && '- '}Rp {formatRp(Math.abs(group.totalSurplusDefisitOperasionalKptu || 0))}
                                </TableCell>
                                <TableCell className={`px-3 py-2 text-right font-black font-mono bg-slate-200/60 ${(group.totalSurplusDefisitAnggaranKptu || 0) >= 0 ? 'text-emerald-800' : 'text-rose-800'
                                  }`}>
                                  {(group.totalSurplusDefisitAnggaranKptu || 0) < 0 && '- '}Rp {formatRp(Math.abs(group.totalSurplusDefisitAnggaranKptu || 0))}
                                </TableCell>
                                <TableCell className="px-3 py-2 text-center text-gray-300">-</TableCell>
                              </TableRow>
                            ) : rekapFormat === 'upu' ? (
                              <TableRow className="bg-slate-100/90 font-bold border-b-2 border-slate-300 text-slate-900 text-xs">
                                <TableCell colSpan={2} className="px-3 py-2 text-[11px] font-black uppercase text-right tracking-wider">
                                  SUBTOTAL {group.groupOrg.toUpperCase()} ({group.units.length} UNIT)
                                </TableCell>
                                <TableCell className="px-3 py-2 text-right font-bold font-mono text-emerald-800">
                                  Rp {formatRp(group.totalSubsidi || group.totalPagu || 0)}
                                </TableCell>
                                <TableCell className="px-3 py-2 text-right font-black font-mono text-emerald-950 bg-emerald-100/50">
                                  Rp {formatRp(group.totalJumlahPenerimaan)}
                                </TableCell>
                                <TableCell className="px-3 py-2 text-right font-bold font-mono text-teal-800">
                                  Rp {formatRp(group.totalLuncuran)}
                                </TableCell>
                                <TableCell className="px-3 py-2 text-right font-black font-mono text-teal-950 bg-teal-100/50">
                                  Rp {formatRp(group.totalSumberPembiayaanUpu)}
                                </TableCell>
                                <TableCell className="px-3 py-2 text-right font-bold font-mono text-slate-900">
                                  Rp {formatRp(group.totalOperasional)}
                                </TableCell>
                                <TableCell className="px-3 py-2 text-right font-bold font-mono text-amber-900">
                                  Rp {formatRp(group.totalModal)}
                                </TableCell>
                                <TableCell className="px-3 py-2 text-right font-black font-mono text-indigo-950 bg-indigo-100/50">
                                  Rp {formatRp(group.totalPengeluaran)}
                                </TableCell>
                                <TableCell className={`px-3 py-2 text-right font-bold font-mono ${group.totalSurplusDefisitOperasionalUpu >= 0 ? 'text-emerald-700' : 'text-rose-700'
                                  }`}>
                                  {group.totalSurplusDefisitOperasionalUpu < 0 && '- '}Rp {formatRp(Math.abs(group.totalSurplusDefisitOperasionalUpu))}
                                </TableCell>
                                <TableCell className={`px-3 py-2 text-right font-black font-mono bg-slate-200/60 ${group.totalSurplusDefisitAnggaranUpu >= 0 ? 'text-emerald-800' : 'text-rose-800'
                                  }`}>
                                  {group.totalSurplusDefisitAnggaranUpu < 0 && '- '}Rp {formatRp(Math.abs(group.totalSurplusDefisitAnggaranUpu))}
                                </TableCell>
                                <TableCell className="px-3 py-2 text-center text-gray-300">-</TableCell>
                              </TableRow>
                            ) : rekapFormat === 'pusdi' ? (
                              <TableRow className="bg-slate-100/90 font-bold border-b-2 border-slate-300 text-slate-900 text-xs">
                                <TableCell colSpan={2} className="px-3 py-2 text-[11px] font-black uppercase text-right tracking-wider">
                                  SUBTOTAL {group.groupOrg.toUpperCase()} ({group.units.length} UNIT)
                                </TableCell>
                                <TableCell className="px-3 py-2 text-right font-black font-mono text-emerald-950 bg-emerald-100/50">
                                  Rp {formatRp(group.totalJumlahPenerimaan)}
                                </TableCell>
                                <TableCell className="px-3 py-2 text-right font-bold font-mono text-teal-800">
                                  Rp {formatRp(group.totalLuncuran)}
                                </TableCell>
                                <TableCell className="px-3 py-2 text-right font-black font-mono text-teal-950 bg-teal-100/50">
                                  Rp {formatRp(group.totalSumberPembiayaan)}
                                </TableCell>
                                <TableCell className="px-3 py-2 text-right font-bold font-mono text-slate-900">
                                  Rp {formatRp(group.totalOperasional)}
                                </TableCell>
                                <TableCell className="px-3 py-2 text-right font-bold font-mono text-amber-900">
                                  Rp {formatRp(group.totalModal)}
                                </TableCell>
                                <TableCell className="px-3 py-2 text-right font-black font-mono text-indigo-950 bg-indigo-100/50">
                                  Rp {formatRp(group.totalPengeluaran)}
                                </TableCell>
                                <TableCell className={`px-3 py-2 text-right font-bold font-mono ${group.totalSurplusDefisitOperasional >= 0 ? 'text-emerald-700' : 'text-rose-700'
                                  }`}>
                                  {group.totalSurplusDefisitOperasional < 0 && '- '}Rp {formatRp(Math.abs(group.totalSurplusDefisitOperasional))}
                                </TableCell>
                                <TableCell className={`px-3 py-2 text-right font-black font-mono bg-slate-200/60 ${group.totalSurplusDefisitAnggaran >= 0 ? 'text-emerald-800' : 'text-rose-800'
                                  }`}>
                                  {group.totalSurplusDefisitAnggaran < 0 && '- '}Rp {formatRp(Math.abs(group.totalSurplusDefisitAnggaran))}
                                </TableCell>
                                <TableCell className="px-3 py-2 text-center text-gray-300">-</TableCell>
                              </TableRow>
                            ) : (
                              <TableRow className="bg-slate-100/90 font-bold border-b-2 border-slate-300 text-slate-900 text-xs">
                                <TableCell colSpan={2} className="px-3 py-2 text-[11px] font-black uppercase text-right tracking-wider">
                                  SUBTOTAL {group.groupOrg.toUpperCase()} ({group.units.length} UNIT)
                                </TableCell>
                                <TableCell className="px-3 py-2 text-right font-bold font-mono text-emerald-900">
                                  Rp {formatRp(rekapFormat === 'fakultas_alokasi' ? group.totalPendidikanAlokasi : group.totalPendidikan)}
                                </TableCell>
                                <TableCell className="px-3 py-2 text-right font-bold font-mono text-emerald-800">
                                  Rp {formatRp(rekapFormat === 'fakultas_alokasi' ? group.totalNonPendidikanAlokasi : group.totalNonPendidikan)}
                                </TableCell>
                                <TableCell className="px-3 py-2 text-right font-black font-mono text-emerald-950 bg-emerald-100/50">
                                  Rp {formatRp(rekapFormat === 'fakultas_alokasi' ? group.totalJumlahPenerimaanAlokasi : group.totalJumlahPenerimaan)}
                                </TableCell>
                                <TableCell className="px-3 py-2 text-right font-bold font-mono text-teal-800">
                                  Rp {formatRp(group.totalLuncuran)}
                                </TableCell>
                                <TableCell className="px-3 py-2 text-right font-black font-mono text-teal-950 bg-teal-100/50">
                                  Rp {formatRp(rekapFormat === 'fakultas_alokasi' ? group.totalSumberPembiayaanAlokasi : group.totalSumberPembiayaan)}
                                </TableCell>
                                <TableCell className="px-3 py-2 text-right font-bold font-mono text-slate-900">
                                  Rp {formatRp(group.totalOperasional)}
                                </TableCell>
                                <TableCell className="px-3 py-2 text-right font-bold font-mono text-amber-900">
                                  Rp {formatRp(group.totalModal)}
                                </TableCell>
                                <TableCell className="px-3 py-2 text-right font-black font-mono text-indigo-950 bg-indigo-100/50">
                                  Rp {formatRp(group.totalPengeluaran)}
                                </TableCell>
                                <TableCell className={`px-3 py-2 text-right font-bold font-mono ${(rekapFormat === 'fakultas_alokasi' ? group.totalSurplusDefisitOperasionalAlokasi : group.totalSurplusDefisitOperasional) >= 0 ? 'text-emerald-700' : 'text-rose-700'
                                  }`}>
                                  {(() => {
                                    const val = rekapFormat === 'fakultas_alokasi' ? group.totalSurplusDefisitOperasionalAlokasi : group.totalSurplusDefisitOperasional;
                                    return `${val < 0 ? '- ' : ''}Rp ${formatRp(Math.abs(val))}`;
                                  })()}
                                </TableCell>
                                <TableCell className={`px-3 py-2 text-right font-black font-mono bg-slate-200/60 ${(rekapFormat === 'fakultas_alokasi' ? group.totalSurplusDefisitAnggaranAlokasi : group.totalSurplusDefisitAnggaran) >= 0 ? 'text-emerald-800' : 'text-rose-800'
                                  }`}>
                                  {(() => {
                                    const val = rekapFormat === 'fakultas_alokasi' ? group.totalSurplusDefisitAnggaranAlokasi : group.totalSurplusDefisitAnggaran;
                                    return `${val < 0 ? '- ' : ''}Rp ${formatRp(Math.abs(val))}`;
                                  })()}
                                </TableCell>
                                <TableCell className="px-3 py-2 text-center text-gray-300">-</TableCell>
                              </TableRow>
                            )}
                          </React.Fragment>
                        );
                      })
                    )}
                  </TableBody>

                  {/* Footer Total Keseluruhan */}
                  {rekapFormat === 'kptu' ? (
                    <tfoot className="bg-slate-200/90 font-bold border-t-2 border-slate-400 text-slate-900 text-xs">
                      <tr>
                        <td colSpan={2} className="p-3 text-xs font-black uppercase tracking-wider text-slate-900">
                          TOTAL {rekapGroupFilter === 'ALL' ? 'KESELURUHAN' : rekapGroupFilter.toUpperCase()} ({displayedRekapTotals.totalUnits} UNIT KERJA)
                        </td>
                        <td className="p-3 text-right font-bold font-mono text-emerald-800">
                          Rp {formatRp(displayedRekapTotals.pagu || 0)}
                        </td>
                        <td className="p-3 text-right font-bold font-mono text-emerald-700">
                          Rp {formatRp(displayedRekapTotals.kerjasama || 0)}
                        </td>
                        <td className="p-3 text-right font-black font-mono text-emerald-950 bg-emerald-100/70">
                          Rp {formatRp(displayedRekapTotals.jumlahKptu || 0)}
                        </td>
                        <td className="p-3 text-right font-bold font-mono text-slate-900">
                          Rp {formatRp(displayedRekapTotals.operasional)}
                        </td>
                        <td className="p-3 text-right font-bold font-mono text-amber-900">
                          Rp {formatRp(displayedRekapTotals.modal)}
                        </td>
                        <td className="p-3 text-right font-black font-mono text-indigo-950 bg-indigo-100/70">
                          Rp {formatRp(displayedRekapTotals.totalPengeluaran)}
                        </td>
                        <td className={`p-3 text-right font-bold font-mono ${(displayedRekapTotals.surplusDefisitOperasionalKptu || 0) >= 0 ? 'text-emerald-700' : 'text-rose-700'
                          }`}>
                          {(displayedRekapTotals.surplusDefisitOperasionalKptu || 0) < 0 && '- '}Rp {formatRp(Math.abs(displayedRekapTotals.surplusDefisitOperasionalKptu || 0))}
                        </td>
                        <td className={`p-3 text-right font-black font-mono bg-slate-300/80 ${(displayedRekapTotals.surplusDefisitAnggaranKptu || 0) >= 0 ? 'text-emerald-800' : 'text-rose-800'
                          }`}>
                          {(displayedRekapTotals.surplusDefisitAnggaranKptu || 0) < 0 && '- '}Rp {formatRp(Math.abs(displayedRekapTotals.surplusDefisitAnggaranKptu || 0))}
                        </td>
                        <td className="p-3 text-center text-gray-400 font-bold">
                          -
                        </td>
                      </tr>
                    </tfoot>
                  ) : rekapFormat === 'upu' ? (
                    <tfoot className="bg-slate-200/90 font-bold border-t-2 border-slate-400 text-slate-900 text-xs">
                      <tr>
                        <td colSpan={2} className="p-3 text-xs font-black uppercase tracking-wider text-slate-900">
                          TOTAL {rekapGroupFilter === 'ALL' ? 'KESELURUHAN' : rekapGroupFilter.toUpperCase()} ({displayedRekapTotals.totalUnits} UNIT KERJA)
                        </td>
                        <td className="p-3 text-right font-bold font-mono text-emerald-800">
                          Rp {formatRp(displayedRekapTotals.subsidi || displayedRekapTotals.pagu || 0)}
                        </td>
                        <td className="p-3 text-right font-black font-mono text-emerald-950 bg-emerald-100/70">
                          Rp {formatRp(displayedRekapTotals.jumlahPenerimaan)}
                        </td>
                        <td className="p-3 text-right font-bold font-mono text-teal-800">
                          Rp {formatRp(displayedRekapTotals.luncuran)}
                        </td>
                        <td className="p-3 text-right font-black font-mono text-teal-950 bg-teal-100/70">
                          Rp {formatRp(displayedRekapTotals.sumberPembiayaanUpu)}
                        </td>
                        <td className="p-3 text-right font-bold font-mono text-slate-900">
                          Rp {formatRp(displayedRekapTotals.operasional)}
                        </td>
                        <td className="p-3 text-right font-bold font-mono text-amber-900">
                          Rp {formatRp(displayedRekapTotals.modal)}
                        </td>
                        <td className="p-3 text-right font-black font-mono text-indigo-950 bg-indigo-100/70">
                          Rp {formatRp(displayedRekapTotals.totalPengeluaran)}
                        </td>
                        <td className={`p-3 text-right font-bold font-mono ${displayedRekapTotals.surplusDefisitOperasionalUpu >= 0 ? 'text-emerald-700' : 'text-rose-700'
                          }`}>
                          {displayedRekapTotals.surplusDefisitOperasionalUpu < 0 && '- '}Rp {formatRp(Math.abs(displayedRekapTotals.surplusDefisitOperasionalUpu))}
                        </td>
                        <td className={`p-3 text-right font-black font-mono bg-slate-300/80 ${displayedRekapTotals.surplusDefisitAnggaranUpu >= 0 ? 'text-emerald-800' : 'text-rose-800'
                          }`}>
                          {displayedRekapTotals.surplusDefisitAnggaranUpu < 0 && '- '}Rp {formatRp(Math.abs(displayedRekapTotals.surplusDefisitAnggaranUpu))}
                        </td>
                        <td className="p-3 text-center text-gray-400 font-bold">
                          -
                        </td>
                      </tr>
                    </tfoot>
                  ) : rekapFormat === 'pusdi' ? (
                    <tfoot className="bg-slate-200/90 font-bold border-t-2 border-slate-400 text-slate-900 text-xs">
                      <tr>
                        <td colSpan={2} className="p-3 text-xs font-black uppercase tracking-wider text-slate-900">
                          TOTAL {rekapGroupFilter === 'ALL' ? 'KESELURUHAN' : rekapGroupFilter.toUpperCase()} ({displayedRekapTotals.totalUnits} UNIT KERJA)
                        </td>
                        <td className="p-3 text-right font-black font-mono text-emerald-950 bg-emerald-100/70">
                          Rp {formatRp(displayedRekapTotals.jumlahPenerimaan)}
                        </td>
                        <td className="p-3 text-right font-bold font-mono text-teal-800">
                          Rp {formatRp(displayedRekapTotals.luncuran)}
                        </td>
                        <td className="p-3 text-right font-black font-mono text-teal-950 bg-teal-100/70">
                          Rp {formatRp(displayedRekapTotals.sumberPembiayaan)}
                        </td>
                        <td className="p-3 text-right font-bold font-mono text-slate-900">
                          Rp {formatRp(displayedRekapTotals.operasional)}
                        </td>
                        <td className="p-3 text-right font-bold font-mono text-amber-900">
                          Rp {formatRp(displayedRekapTotals.modal)}
                        </td>
                        <td className="p-3 text-right font-black font-mono text-indigo-950 bg-indigo-100/70">
                          Rp {formatRp(displayedRekapTotals.totalPengeluaran)}
                        </td>
                        <td className={`p-3 text-right font-bold font-mono ${displayedRekapTotals.surplusDefisitOperasional >= 0 ? 'text-emerald-700' : 'text-rose-700'
                          }`}>
                          {displayedRekapTotals.surplusDefisitOperasional < 0 && '- '}Rp {formatRp(Math.abs(displayedRekapTotals.surplusDefisitOperasional))}
                        </td>
                        <td className={`p-3 text-right font-black font-mono bg-slate-300/80 ${displayedRekapTotals.surplusDefisitAnggaran >= 0 ? 'text-emerald-800' : 'text-rose-800'
                          }`}>
                          {displayedRekapTotals.surplusDefisitAnggaran < 0 && '- '}Rp {formatRp(Math.abs(displayedRekapTotals.surplusDefisitAnggaran))}
                        </td>
                        <td className="p-3 text-center text-gray-400 font-bold">
                          -
                        </td>
                      </tr>
                    </tfoot>
                  ) : (
                    <tfoot className="bg-slate-200/90 font-bold border-t-2 border-slate-400 text-slate-900 text-xs">
                      <tr>
                        <td colSpan={2} className="p-3 text-xs font-black uppercase tracking-wider text-slate-900">
                          TOTAL {rekapGroupFilter === 'ALL' ? 'KESELURUHAN' : rekapGroupFilter.toUpperCase()} ({displayedRekapTotals.totalUnits} UNIT KERJA)
                        </td>
                        <td className="p-3 text-right font-bold font-mono text-emerald-900">
                          Rp {formatRp(rekapFormat === 'fakultas_alokasi' ? displayedRekapTotals.pendidikanAlokasi : displayedRekapTotals.pendidikan)}
                        </td>
                        <td className="p-3 text-right font-bold font-mono text-emerald-800">
                          Rp {formatRp(rekapFormat === 'fakultas_alokasi' ? displayedRekapTotals.nonPendidikanAlokasi : displayedRekapTotals.nonPendidikan)}
                        </td>
                        <td className="p-3 text-right font-black font-mono text-emerald-950 bg-emerald-100/70">
                          Rp {formatRp(rekapFormat === 'fakultas_alokasi' ? displayedRekapTotals.jumlahPenerimaanAlokasi : displayedRekapTotals.jumlahPenerimaan)}
                        </td>
                        <td className="p-3 text-right font-bold font-mono text-teal-800">
                          Rp {formatRp(displayedRekapTotals.luncuran)}
                        </td>
                        <td className="p-3 text-right font-black font-mono text-teal-950 bg-teal-100/70">
                          Rp {formatRp(rekapFormat === 'fakultas_alokasi' ? displayedRekapTotals.sumberPembiayaanAlokasi : displayedRekapTotals.sumberPembiayaan)}
                        </td>
                        <td className="p-3 text-right font-bold font-mono text-slate-900">
                          Rp {formatRp(displayedRekapTotals.operasional)}
                        </td>
                        <td className="p-3 text-right font-bold font-mono text-amber-900">
                          Rp {formatRp(displayedRekapTotals.modal)}
                        </td>
                        <td className="p-3 text-right font-black font-mono text-indigo-950 bg-indigo-100/70">
                          Rp {formatRp(displayedRekapTotals.totalPengeluaran)}
                        </td>
                        <td className={`p-3 text-right font-bold font-mono ${(rekapFormat === 'fakultas_alokasi' ? displayedRekapTotals.surplusDefisitOperasionalAlokasi : displayedRekapTotals.surplusDefisitOperasional) >= 0 ? 'text-emerald-700' : 'text-rose-700'
                          }`}>
                          {(() => {
                            const val = rekapFormat === 'fakultas_alokasi' ? displayedRekapTotals.surplusDefisitOperasionalAlokasi : displayedRekapTotals.surplusDefisitOperasional;
                            return `${val < 0 ? '- ' : ''}Rp ${formatRp(Math.abs(val))}`;
                          })()}
                        </td>
                        <td className={`p-3 text-right font-black font-mono bg-slate-300/80 ${(rekapFormat === 'fakultas_alokasi' ? displayedRekapTotals.surplusDefisitAnggaranAlokasi : displayedRekapTotals.surplusDefisitAnggaran) >= 0 ? 'text-emerald-800' : 'text-rose-800'
                          }`}>
                          {(() => {
                            const val = rekapFormat === 'fakultas_alokasi' ? displayedRekapTotals.surplusDefisitAnggaranAlokasi : displayedRekapTotals.surplusDefisitAnggaran;
                            return `${val < 0 ? '- ' : ''}Rp ${formatRp(Math.abs(val))}`;
                          })()}
                        </td>
                        <td className="p-3 text-center text-gray-400 font-bold">
                          -
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </Table>
                )}
              </CardContent>
            </Card>
          )
        ) : (
          /* ======================================================== */
          /* TAB VIEW 3: HIRARKI 3-LEVEL COLLAPSIBLE (AKUN > UNIT > DETAIL) */
          /* ======================================================== */
          <Card className="rounded-2xl border-slate-200 shadow-xs overflow-hidden">
            <CardHeader className="bg-slate-50/80 p-4 sm:p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <CardTitle className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-2">
                  <FolderTree size={18} className="text-indigo-600" />
                  <span>
                    {activeDetailSubtab === 'penerimaan'
                      ? `Struktur Usulan Penerimaan (${allDetailPenerimaanRows.length.toLocaleString('id-ID')} Rincian Data)`
                      : `Struktur Usulan Belanja (${allDetailRows.length.toLocaleString('id-ID')} Rincian Data)`}
                  </span>
                </CardTitle>
                <CardDescription className="text-xs text-slate-600 font-medium mt-1">
                  Format Hierarkis: <strong>Akun (Anak 1)</strong> ➔ <strong>Unit Kerja (Anak 2)</strong> ➔ <strong>Rincian Detail Transaksi (Anak 3)</strong>
                  {kategoriFilter !== 'ALL' && activeDetailSubtab === 'belanja' && (
                    <span className="font-bold text-indigo-700"> • Filter Kategori: {kategoriFilter}</span>
                  )}
                  {unitFilter !== 'ALL' && (
                    <span className="font-bold text-blue-700"> • Filter Unit: {unitFilter}</span>
                  )}
                </CardDescription>
              </div>

              {/* Subtab Toggle & Control Buttons */}
              <div className="flex flex-wrap items-center gap-2">
                {/* Subtab Toggle */}
                <div className="flex items-center gap-1 bg-slate-200/80 p-1 rounded-xl border border-slate-300">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveDetailSubtab('belanja');
                      setCurrentAkunPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${activeDetailSubtab === 'belanja'
                      ? 'bg-white text-indigo-950 shadow-xs font-black'
                      : 'text-slate-600 hover:text-slate-900'
                      }`}
                  >
                    📋 Rincian Belanja ({allDetailRows.length.toLocaleString('id-ID')})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveDetailSubtab('penerimaan');
                      setCurrentAkunPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      activeDetailSubtab === 'penerimaan'
                        ? 'bg-white text-emerald-950 shadow-xs font-black'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    💰 Rincian Penerimaan ({allDetailPenerimaanRows.length.toLocaleString('id-ID')})
                  </button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-4 sm:p-6 bg-slate-50/50">
              <HierarchicalInlineTable
                rows={activeDetailSubtab === 'penerimaan' ? allDetailPenerimaanRows : allDetailRows}
                type={activeDetailSubtab}
                formatRp={formatRp}
              />
            </CardContent>
          </Card>
        )}
      </div>

      {/* ========================================================================= */}
      {/* MODAL PENGATURAN SUSUNAN TEMPLATE SLIDE / PPT PROPOSAL RKAT               */}
      {/* ========================================================================= */}
      {isTemplateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-950 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center border border-white/20">
                  <Settings2 size={20} className="text-indigo-300" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black tracking-tight flex items-center gap-2">
                    <span>Pengaturan Susunan Template Slide PPT RKAT</span>
                  </h3>
                  <p className="text-xs text-slate-300">
                    Atur tata urutan pos, label tampilan, atau kata kunci pemetaan usulan RKAT
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsTemplateModalOpen(false)}
                className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-300 hover:text-white transition-all cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Tab Navigation in Modal */}
            <div className="flex border-b border-slate-200 bg-slate-50 px-4 sm:px-6 pt-2">
              <button
                type="button"
                onClick={() => setActiveTemplateTab('penerimaan')}
                className={`pb-2.5 px-4 text-xs font-black border-b-2 transition-all cursor-pointer flex items-center gap-2 ${
                  activeTemplateTab === 'penerimaan'
                    ? 'border-indigo-600 text-indigo-700'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                <span>📥 Bagian Penerimaan</span>
                <Badge variant="outline" className="text-[10px] bg-white border-slate-200">
                  {tempTemplate.penerimaanSections?.length || 0} Kelompok
                </Badge>
              </button>
              <button
                type="button"
                onClick={() => setActiveTemplateTab('pengeluaran')}
                className={`pb-2.5 px-4 text-xs font-black border-b-2 transition-all cursor-pointer flex items-center gap-2 ${
                  activeTemplateTab === 'pengeluaran'
                    ? 'border-indigo-600 text-indigo-700'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                <span>📤 Bagian Pengeluaran / Belanja</span>
                <Badge variant="outline" className="text-[10px] bg-white border-slate-200">
                  {(tempTemplate.pengeluaranSections || []).length} Kelompok
                </Badge>
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-6">
              {/* Header Title Editor */}
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Judul Header {activeTemplateTab === 'penerimaan' ? 'Penerimaan' : 'Pengeluaran'}:
                </label>
                <Input
                  type="text"
                  value={activeTemplateTab === 'penerimaan' ? tempTemplate.penerimaanTitle : tempTemplate.pengeluaranTitle}
                  onChange={(e) => {
                    if (activeTemplateTab === 'penerimaan') {
                      setTempTemplate({ ...tempTemplate, penerimaanTitle: e.target.value });
                    } else {
                      setTempTemplate({ ...tempTemplate, pengeluaranTitle: e.target.value });
                    }
                  }}
                  className="h-9 text-xs font-bold bg-white"
                  placeholder={activeTemplateTab === 'penerimaan' ? "Contoh: Jumlah Penerimaan Dana Masyarakat" : "Contoh: PENGELUARAN"}
                />
              </div>

              {/* Kelompok-Kelompok 3-Jenjang (Sections) */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                    Susunan Struktur Berjenjang 3 Tingkat ({activeTemplateTab === 'penerimaan' ? 'Penerimaan' : 'Belanja'}):
                  </span>
                  <span className="text-[11px] text-slate-500 font-medium">
                    Jenjang 1: Kelompok (Sub Total) ➔ Jenjang 2: Pos ➔ Jenjang 3: Data Rincian
                  </span>
                </div>

                {((activeTemplateTab === 'penerimaan' ? tempTemplate.penerimaanSections : tempTemplate.pengeluaranSections) || []).map((sec, secIdx, arr) => (
                  <div key={sec.id || `sec_${secIdx}`} className="p-4 rounded-2xl border-2 border-indigo-100 bg-slate-50/70 space-y-3 shadow-xs">
                    {/* Jenjang 1: Sub Total Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3 bg-white p-3 rounded-xl border">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <Badge className="bg-indigo-600 text-white font-bold text-[10px] px-2 py-0.5">
                            Jenjang 1 (Sub Total)
                          </Badge>
                          <span className="text-xs font-bold text-slate-700">Kelompok {secIdx + 1}</span>
                        </div>
                        <Input
                          type="text"
                          value={sec.title}
                          onChange={(e) => {
                            const copy = JSON.parse(JSON.stringify(tempTemplate));
                            const targetSections = activeTemplateTab === 'penerimaan' ? copy.penerimaanSections : copy.pengeluaranSections;
                            targetSections[secIdx].title = e.target.value;
                            if (activeTemplateTab === 'pengeluaran') {
                              copy.pengeluaranItems = copy.pengeluaranSections.flatMap((s: any) => s.items || []);
                            }
                            setTempTemplate(copy);
                          }}
                          className="h-8 text-xs font-black bg-white"
                          placeholder="Nama Kelompok (contoh: I. Belanja Operasional)"
                        />
                      </div>
                      <div className="flex items-center gap-1 self-end sm:self-center shrink-0">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={secIdx === 0}
                          onClick={() => {
                            const copy = JSON.parse(JSON.stringify(tempTemplate));
                            const targetSections = activeTemplateTab === 'penerimaan' ? copy.penerimaanSections : copy.pengeluaranSections;
                            const temp = targetSections[secIdx - 1];
                            targetSections[secIdx - 1] = targetSections[secIdx];
                            targetSections[secIdx] = temp;
                            if (activeTemplateTab === 'pengeluaran') {
                              copy.pengeluaranItems = copy.pengeluaranSections.flatMap((s: any) => s.items || []);
                            }
                            setTempTemplate(copy);
                          }}
                          className="h-7 w-7 p-0 rounded-lg"
                          title="Pindahkan Kelompok ke Atas"
                        >
                          <ArrowUp size={12} />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={secIdx === arr.length - 1}
                          onClick={() => {
                            const copy = JSON.parse(JSON.stringify(tempTemplate));
                            const targetSections = activeTemplateTab === 'penerimaan' ? copy.penerimaanSections : copy.pengeluaranSections;
                            const temp = targetSections[secIdx + 1];
                            targetSections[secIdx + 1] = targetSections[secIdx];
                            targetSections[secIdx] = temp;
                            if (activeTemplateTab === 'pengeluaran') {
                              copy.pengeluaranItems = copy.pengeluaranSections.flatMap((s: any) => s.items || []);
                            }
                            setTempTemplate(copy);
                          }}
                          className="h-7 w-7 p-0 rounded-lg"
                          title="Pindahkan Kelompok ke Bawah"
                        >
                          <ArrowDown size={12} />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const copy = JSON.parse(JSON.stringify(tempTemplate));
                            const targetSections = activeTemplateTab === 'penerimaan' ? copy.penerimaanSections : copy.pengeluaranSections;
                            targetSections.splice(secIdx, 1);
                            if (activeTemplateTab === 'pengeluaran') {
                              copy.pengeluaranItems = copy.pengeluaranSections.flatMap((s: any) => s.items || []);
                            }
                            setTempTemplate(copy);
                          }}
                          className="h-7 w-7 p-0 rounded-lg text-rose-600 hover:bg-rose-50 border-rose-200"
                          title="Hapus Kelompok"
                        >
                          <Trash2 size={12} />
                        </Button>
                      </div>
                    </div>

                    {/* Jenjang 2: List of Items inside Section */}
                    <div className="space-y-3 pl-2 sm:pl-4 border-l-2 border-indigo-200 ml-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-extrabold text-slate-700 uppercase tracking-wider">
                          Daftar Pos (Jenjang 2) di {sec.title || 'Kelompok Ini'}:
                        </span>
                      </div>

                      {(sec.items || []).map((item, itemIdx, itemArr) => (
                        <div key={item.id || `it_${itemIdx}`} className="p-3 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-2.5">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-2">
                              {/* Label Pos */}
                              <div className="sm:col-span-6">
                                <label className="text-[10px] font-bold text-slate-500 block mb-0.5">
                                  Label Pos Tampilan di Slide:
                                </label>
                                <Input
                                  type="text"
                                  value={item.label}
                                  onChange={(e) => {
                                    const copy = JSON.parse(JSON.stringify(tempTemplate));
                                    const targetSections = activeTemplateTab === 'penerimaan' ? copy.penerimaanSections : copy.pengeluaranSections;
                                    targetSections[secIdx].items[itemIdx].label = e.target.value;
                                    if (activeTemplateTab === 'pengeluaran') {
                                      copy.pengeluaranItems = copy.pengeluaranSections.flatMap((s: any) => s.items || []);
                                    }
                                    setTempTemplate(copy);
                                  }}
                                  className="h-7 text-xs font-bold"
                                  placeholder="Nama Pos"
                                />
                              </div>

                              {/* Tipe Pos (Jumlah Sendiri vs Sub Total Anaknya) */}
                              <div className="sm:col-span-6">
                                <label className="text-[10px] font-bold text-slate-500 block mb-0.5">
                                  Tipe Pos Jenjang 2:
                                </label>
                                <div className="flex items-center gap-1.5 h-7">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const copy = JSON.parse(JSON.stringify(tempTemplate));
                                      const targetSections = activeTemplateTab === 'penerimaan' ? copy.penerimaanSections : copy.pengeluaranSections;
                                      const cur = targetSections[secIdx].items[itemIdx];
                                      cur.is_sum = false;
                                      if (activeTemplateTab === 'pengeluaran') {
                                        copy.pengeluaranItems = copy.pengeluaranSections.flatMap((s: any) => s.items || []);
                                      }
                                      setTempTemplate(copy);
                                    }}
                                    className={`px-2 py-1 rounded text-[11px] font-bold border transition-all cursor-pointer ${
                                      !item.is_sum
                                        ? 'bg-blue-50 border-blue-400 text-blue-700 shadow-2xs'
                                        : 'bg-white border-slate-200 text-slate-500 hover:text-slate-800'
                                    }`}
                                  >
                                    🔘 Jumlah Pos Sendiri
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const copy = JSON.parse(JSON.stringify(tempTemplate));
                                      const targetSections = activeTemplateTab === 'penerimaan' ? copy.penerimaanSections : copy.pengeluaranSections;
                                      const cur = targetSections[secIdx].items[itemIdx];
                                      cur.is_sum = true;
                                      if (!cur.subItems || cur.subItems.length === 0) {
                                        cur.subItems = [
                                          {
                                            id: 'sub_' + Date.now(),
                                            label: cur.label + ' - Sub 1',
                                            matchKeys: cur.matchKeys && cur.matchKeys.length > 0 ? [...cur.matchKeys] : ['kata kunci']
                                          }
                                        ];
                                      }
                                      if (activeTemplateTab === 'pengeluaran') {
                                        copy.pengeluaranItems = copy.pengeluaranSections.flatMap((s: any) => s.items || []);
                                      }
                                      setTempTemplate(copy);
                                    }}
                                    className={`px-2 py-1 rounded text-[11px] font-bold border transition-all cursor-pointer ${
                                      item.is_sum
                                        ? 'bg-indigo-50 border-indigo-400 text-indigo-700 shadow-2xs'
                                        : 'bg-white border-slate-200 text-slate-500 hover:text-slate-800'
                                    }`}
                                  >
                                    📁 Sub Total Anaknya ({item.subItems?.length || 0})
                                  </button>
                                </div>
                              </div>
                            </div>

                            {/* Control Up / Down / Delete Item */}
                            <div className="flex items-center gap-1 self-end sm:self-center shrink-0">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={itemIdx === 0}
                                onClick={() => {
                                  const copy = JSON.parse(JSON.stringify(tempTemplate));
                                  const targetSections = activeTemplateTab === 'penerimaan' ? copy.penerimaanSections : copy.pengeluaranSections;
                                  const items = targetSections[secIdx].items;
                                  const temp = items[itemIdx - 1];
                                  items[itemIdx - 1] = items[itemIdx];
                                  items[itemIdx] = temp;
                                  if (activeTemplateTab === 'pengeluaran') {
                                    copy.pengeluaranItems = copy.pengeluaranSections.flatMap((s: any) => s.items || []);
                                  }
                                  setTempTemplate(copy);
                                }}
                                className="h-6 w-6 p-0 rounded-md"
                              >
                                <ArrowUp size={11} />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={itemIdx === itemArr.length - 1}
                                onClick={() => {
                                  const copy = JSON.parse(JSON.stringify(tempTemplate));
                                  const targetSections = activeTemplateTab === 'penerimaan' ? copy.penerimaanSections : copy.pengeluaranSections;
                                  const items = targetSections[secIdx].items;
                                  const temp = items[itemIdx + 1];
                                  items[itemIdx + 1] = items[itemIdx];
                                  items[itemIdx] = temp;
                                  if (activeTemplateTab === 'pengeluaran') {
                                    copy.pengeluaranItems = copy.pengeluaranSections.flatMap((s: any) => s.items || []);
                                  }
                                  setTempTemplate(copy);
                                }}
                                className="h-6 w-6 p-0 rounded-md"
                              >
                                <ArrowDown size={11} />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  const copy = JSON.parse(JSON.stringify(tempTemplate));
                                  const targetSections = activeTemplateTab === 'penerimaan' ? copy.penerimaanSections : copy.pengeluaranSections;
                                  targetSections[secIdx].items.splice(itemIdx, 1);
                                  if (activeTemplateTab === 'pengeluaran') {
                                    copy.pengeluaranItems = copy.pengeluaranSections.flatMap((s: any) => s.items || []);
                                  }
                                  setTempTemplate(copy);
                                }}
                                className="h-6 w-6 p-0 rounded-md text-rose-500 hover:text-rose-700 hover:bg-rose-50"
                              >
                                <Trash2 size={11} />
                              </Button>
                            </div>
                          </div>

                          {/* Body item: Jika Jumlah Pos Sendiri */}
                          {!item.is_sum ? (
                            <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                              <label className="text-[10px] font-bold text-slate-600 block mb-0.5">
                                Kata Kunci Klasifikasi Transaksi:
                              </label>
                              <Input
                                type="text"
                                value={(item.matchKeys || []).join(', ')}
                                onChange={(e) => {
                                  const copy = JSON.parse(JSON.stringify(tempTemplate));
                                  const targetSections = activeTemplateTab === 'penerimaan' ? copy.penerimaanSections : copy.pengeluaranSections;
                                  targetSections[secIdx].items[itemIdx].matchKeys = e.target.value.split(',').map(s => s.trim()).filter(Boolean);
                                  if (activeTemplateTab === 'pengeluaran') {
                                    copy.pengeluaranItems = copy.pengeluaranSections.flatMap((s: any) => s.items || []);
                                  }
                                  setTempTemplate(copy);
                                }}
                                placeholder="pisah koma, misal: pegawai, gaji atau: beasiswa"
                                className="h-7 text-xs font-mono bg-white"
                              />
                              <p className="text-[10px] text-slate-400 mt-1">
                                💡 Data transaksi dengan kata kunci ini akan langsung mengisi baris pos ini dan dapat dilihat rincian datanya (Jenjang 3).
                              </p>
                            </div>
                          ) : (
                            /* Body item: Jika Sub Total Anaknya -> Render List of Sub-Items */
                            <div className="p-3 bg-indigo-50/40 rounded-xl border border-dashed border-indigo-200 space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-black uppercase text-indigo-900 tracking-wider flex items-center gap-1.5">
                                  <span>Daftar Sub-Pos Anak:</span>
                                  <Badge className="bg-indigo-600 text-white text-[9px] px-1.5 py-0">
                                    {(item.subItems || []).length} Anak
                                  </Badge>
                                </span>
                              </div>

                              {(item.subItems || []).map((sub, sIdx, subArr) => (
                                <div key={sub.id || `sub_${sIdx}`} className="p-2 bg-white rounded-lg border border-indigo-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-2xs">
                                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <div>
                                      <label className="text-[9px] font-bold text-slate-400 block mb-0.5">
                                        Nama Sub-Pos Anak:
                                      </label>
                                      <Input
                                        type="text"
                                        value={sub.label}
                                        onChange={(e) => {
                                          const copy = JSON.parse(JSON.stringify(tempTemplate));
                                          const targetSections = activeTemplateTab === 'penerimaan' ? copy.penerimaanSections : copy.pengeluaranSections;
                                          targetSections[secIdx].items[itemIdx].subItems[sIdx].label = e.target.value;
                                          if (activeTemplateTab === 'pengeluaran') {
                                            copy.pengeluaranItems = copy.pengeluaranSections.flatMap((s: any) => s.items || []);
                                          }
                                          setTempTemplate(copy);
                                        }}
                                        className="h-6 text-xs font-medium"
                                        placeholder="Nama Sub-Pos"
                                      />
                                    </div>
                                    <div>
                                      <label className="text-[9px] font-bold text-slate-400 block mb-0.5">
                                        Kata Kunci Klasifikasi:
                                      </label>
                                      <Input
                                        type="text"
                                        value={(sub.matchKeys || []).join(', ')}
                                        onChange={(e) => {
                                          const copy = JSON.parse(JSON.stringify(tempTemplate));
                                          const targetSections = activeTemplateTab === 'penerimaan' ? copy.penerimaanSections : copy.pengeluaranSections;
                                          targetSections[secIdx].items[itemIdx].subItems[sIdx].matchKeys = e.target.value.split(',').map(s => s.trim()).filter(Boolean);
                                          if (activeTemplateTab === 'pengeluaran') {
                                            copy.pengeluaranItems = copy.pengeluaranSections.flatMap((s: any) => s.items || []);
                                          }
                                          setTempTemplate(copy);
                                        }}
                                        placeholder="pisah koma, misal: s1, sarjana"
                                        className="h-6 text-xs font-mono"
                                      />
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1 self-end sm:self-center shrink-0">
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      disabled={sIdx === 0}
                                      onClick={() => {
                                        const copy = JSON.parse(JSON.stringify(tempTemplate));
                                        const targetSections = activeTemplateTab === 'penerimaan' ? copy.penerimaanSections : copy.pengeluaranSections;
                                        const subs = targetSections[secIdx].items[itemIdx].subItems;
                                        const temp = subs[sIdx - 1];
                                        subs[sIdx - 1] = subs[sIdx];
                                        subs[sIdx] = temp;
                                        if (activeTemplateTab === 'pengeluaran') {
                                          copy.pengeluaranItems = copy.pengeluaranSections.flatMap((s: any) => s.items || []);
                                        }
                                        setTempTemplate(copy);
                                      }}
                                      className="h-5 w-5 p-0 rounded"
                                    >
                                      <ArrowUp size={10} />
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      disabled={sIdx === subArr.length - 1}
                                      onClick={() => {
                                        const copy = JSON.parse(JSON.stringify(tempTemplate));
                                        const targetSections = activeTemplateTab === 'penerimaan' ? copy.penerimaanSections : copy.pengeluaranSections;
                                        const subs = targetSections[secIdx].items[itemIdx].subItems;
                                        const temp = subs[sIdx + 1];
                                        subs[sIdx + 1] = subs[sIdx];
                                        subs[sIdx] = temp;
                                        if (activeTemplateTab === 'pengeluaran') {
                                          copy.pengeluaranItems = copy.pengeluaranSections.flatMap((s: any) => s.items || []);
                                        }
                                        setTempTemplate(copy);
                                      }}
                                      className="h-5 w-5 p-0 rounded"
                                    >
                                      <ArrowDown size={10} />
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => {
                                        const copy = JSON.parse(JSON.stringify(tempTemplate));
                                        const targetSections = activeTemplateTab === 'penerimaan' ? copy.penerimaanSections : copy.pengeluaranSections;
                                        targetSections[secIdx].items[itemIdx].subItems.splice(sIdx, 1);
                                        if (activeTemplateTab === 'pengeluaran') {
                                          copy.pengeluaranItems = copy.pengeluaranSections.flatMap((s: any) => s.items || []);
                                        }
                                        setTempTemplate(copy);
                                      }}
                                      className="h-5 w-5 p-0 rounded text-rose-500 hover:text-rose-700"
                                    >
                                      <Trash2 size={10} />
                                    </Button>
                                  </div>
                                </div>
                              ))}

                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  const copy = JSON.parse(JSON.stringify(tempTemplate));
                                  const targetSections = activeTemplateTab === 'penerimaan' ? copy.penerimaanSections : copy.pengeluaranSections;
                                  const cur = targetSections[secIdx].items[itemIdx];
                                  if (!cur.subItems) cur.subItems = [];
                                  cur.subItems.push({
                                    id: 'sub_' + Date.now(),
                                    label: 'Sub Pos Baru',
                                    matchKeys: ['kata kunci']
                                  });
                                  if (activeTemplateTab === 'pengeluaran') {
                                    copy.pengeluaranItems = copy.pengeluaranSections.flatMap((s: any) => s.items || []);
                                  }
                                  setTempTemplate(copy);
                                }}
                                className="h-6 text-[11px] font-bold text-indigo-700 border-dashed border-indigo-300 hover:bg-white w-full gap-1"
                              >
                                <Plus size={11} />
                                <span>Tambah Sub-Pos Anak di {item.label || 'Pos Ini'}</span>
                              </Button>
                            </div>
                          )}
                        </div>
                      ))}

                      {/* Tombol Tambah Pos di Kelompok Ini */}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const copy = JSON.parse(JSON.stringify(tempTemplate));
                          const targetSections = activeTemplateTab === 'penerimaan' ? copy.penerimaanSections : copy.pengeluaranSections;
                          if (!targetSections[secIdx].items) targetSections[secIdx].items = [];
                          targetSections[secIdx].items.push({
                            id: 'item_' + Date.now(),
                            label: 'Pos Baru',
                            matchKeys: ['kata kunci'],
                            is_sum: false,
                            subItems: []
                          });
                          if (activeTemplateTab === 'pengeluaran') {
                            copy.pengeluaranItems = copy.pengeluaranSections.flatMap((s: any) => s.items || []);
                          }
                          setTempTemplate(copy);
                        }}
                        className="h-7 text-xs font-bold text-indigo-700 border-dashed border-indigo-300 hover:bg-indigo-50 w-full gap-1"
                      >
                        <Plus size={12} />
                        <span>Tambah Pos (Jenjang 2) di {sec.title || 'Kelompok Ini'}</span>
                      </Button>
                    </div>
                  </div>
                ))}

                {/* Tombol Tambah Kelompok Baru */}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    const copy = JSON.parse(JSON.stringify(tempTemplate));
                    const targetSections = activeTemplateTab === 'penerimaan' ? copy.penerimaanSections : copy.pengeluaranSections;
                    targetSections.push({
                      id: 'sec_' + Date.now(),
                      title: activeTemplateTab === 'penerimaan' ? 'Kelompok Penerimaan Baru' : 'Kelompok Pengeluaran Baru',
                      items: [
                        {
                          id: 'item_' + Date.now(),
                          label: 'Pos Baru',
                          matchKeys: ['kata kunci'],
                          is_sum: false,
                          subItems: []
                        }
                      ]
                    });
                    if (activeTemplateTab === 'pengeluaran') {
                      copy.pengeluaranItems = copy.pengeluaranSections.flatMap((s: any) => s.items || []);
                    }
                    setTempTemplate(copy);
                  }}
                  className="h-8 text-xs font-bold text-indigo-800 border-indigo-200 bg-indigo-50/60 hover:bg-indigo-100/60 w-full gap-1.5"
                >
                  <Plus size={13} />
                  <span>Tambah Kelompok Baru (Jenjang 1)</span>
                </Button>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setTempTemplate(JSON.parse(JSON.stringify(DEFAULT_PPT_TEMPLATE)));
                  toast.success('Susunan dikembalikan ke Format Default Asli');
                }}
                className="text-xs font-bold text-slate-600 hover:text-slate-900 border-slate-300 w-full sm:w-auto"
              >
                <RotateCcw size={13} className="mr-1.5" />
                <span>Reset ke Template Default</span>
              </Button>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsTemplateModalOpen(false)}
                  className="text-xs font-bold border-slate-300 flex-1 sm:flex-initial"
                >
                  Batal
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setPptTemplate(tempTemplate);
                    try {
                      localStorage.setItem('rka_ppt_template_config_v7', JSON.stringify(tempTemplate));
                    } catch (e) {}
                    setIsTemplateModalOpen(false);
                    toast.success('Susunan template slide berhasil disimpan dan diterapkan!');
                  }}
                  className="text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs flex-1 sm:flex-initial"
                >
                  <Check size={13} className="mr-1.5" />
                  <span>Simpan &amp; Terapkan Susunan</span>
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PENGATURAN EXPORT EXCEL (PILIH SHEET & PEMBANDING SELISIH VERSI) */}
      {showExcelExportModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-5 py-4 bg-gradient-to-r from-emerald-700 to-teal-700 text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black flex items-center gap-2">
                  <FileSpreadsheet size={16} />
                  <span>Pengaturan Export Excel ({excelExportMode === 'kemen' ? 'RKA Kementerian' : 'Proposal RKAT'})</span>
                </h3>
                <p className="text-[11px] text-emerald-100 mt-0.5">
                  TA {tahunFilter} • Versi Aktif: <b>{versiFilter.toUpperCase()}</b>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowExcelExportModal(false)}
                className="p-1.5 rounded-lg hover:bg-white/15 text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              {/* 1. Pilihan Sheet */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black text-slate-800 uppercase tracking-wider">
                    1. Pilih Sheet yang Akan Diunduh ({excelSelectedSheets.length}/{(excelExportMode === 'kemen' ? KEMEN_EXCEL_SHEETS : PROPOSAL_EXCEL_SHEETS).length})
                  </label>
                  <div className="flex items-center gap-2">
                    {excelExportMode === 'kemen' && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setExcelSelectedSheets(
                              KEMEN_EXCEL_SHEETS.filter(s => s !== 'RKAT Penerimaan' && s !== 'RKAT Pengeluaran')
                            )
                          }
                          className="text-[11px] font-bold text-indigo-700 hover:underline cursor-pointer"
                          title="Hanya 10 sheet laporan resmi tanpa raw data 25.000+ baris (download super cepat < 2 detik)"
                        >
                          Laporan Resmi (1–10)
                        </button>
                        <span className="text-slate-300">|</span>
                        <button
                          type="button"
                          onClick={() => setExcelSelectedSheets(['RKAT Penerimaan', 'RKAT Pengeluaran'])}
                          className="text-[11px] font-bold text-amber-700 hover:underline cursor-pointer"
                          title="Hanya sheet RKAT Penerimaan & RKAT Pengeluaran"
                        >
                          Raw Saja
                        </button>
                        <span className="text-slate-300">|</span>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => setExcelSelectedSheets(excelExportMode === 'kemen' ? [...KEMEN_EXCEL_SHEETS] : [...PROPOSAL_EXCEL_SHEETS])}
                      className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
                    >
                      Pilih Semua
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={() => setExcelSelectedSheets([])}
                      className="text-[11px] font-bold text-slate-500 hover:underline cursor-pointer"
                    >
                      Kosongkan
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 p-3 rounded-xl bg-slate-50 border border-slate-200">
                  {(excelExportMode === 'kemen' ? KEMEN_EXCEL_SHEETS : PROPOSAL_EXCEL_SHEETS).map(sheet => {
                    const checked = excelSelectedSheets.includes(sheet);
                    return (
                      <label
                        key={sheet}
                        className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                          checked ? 'bg-emerald-50 text-emerald-950 border border-emerald-200' : 'bg-white text-slate-600 border border-slate-200/70 hover:bg-slate-100'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setExcelSelectedSheets(prev =>
                              prev.includes(sheet) ? prev.filter(s => s !== sheet) : [...prev, sheet]
                            )
                          }
                          className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                        />
                        <span className="truncate">{sheet}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* 2. Pembanding Versi & Acuan Selisih (RKAT Pengeluaran & RKAT Penerimaan untuk RKA Kemen) */}
              {(excelSelectedSheets.includes('RKAT Pengeluaran') || (excelExportMode === 'kemen' && excelSelectedSheets.includes('RKAT Penerimaan'))) && excelExportVersions.length > 1 && (
                <div className="space-y-3 p-3.5 rounded-xl bg-indigo-50/60 border border-indigo-200">
                  <div>
                    <label className="text-xs font-black text-indigo-950 uppercase tracking-wider block mb-1.5">
                      {excelExportMode === 'kemen'
                        ? '2. Kolom Versi Pembanding di Sheet "RKAT Penerimaan" & "RKAT Pengeluaran"'
                        : '2. Kolom Versi Pembanding di Sheet "RKAT Pengeluaran"'}
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {excelExportVersions.map(v => {
                        const isActive = v.kode_versi.toLowerCase() === versiFilter.toLowerCase();
                        const checked = isActive || excelCompareVersions.includes(v.kode_versi);
                        return (
                          <label
                            key={v.kode_versi}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border ${
                              isActive
                                ? 'bg-indigo-600 text-white border-indigo-600 cursor-not-allowed'
                                : checked
                                  ? 'bg-white text-indigo-900 border-indigo-300 cursor-pointer'
                                  : 'bg-slate-100 text-slate-500 border-slate-200 cursor-pointer'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={isActive}
                              onChange={() => {
                                if (isActive) return;
                                setExcelCompareVersions(prev => {
                                  const next = prev.includes(v.kode_versi)
                                    ? prev.filter(c => c !== v.kode_versi)
                                    : [...prev, v.kode_versi];
                                  if (!next.includes(excelDiffBaseVersi)) {
                                    const alt = next.find(c => c.toLowerCase() !== versiFilter.toLowerCase()) || versiFilter;
                                    setExcelDiffBaseVersi(alt);
                                  }
                                  return next;
                                });
                              }}
                              className="rounded"
                            />
                            <span>{v.kode_versi.toUpperCase()}{isActive ? ' (Aktif)' : ''}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-indigo-900 block mb-1">
                      Acuan Kolom SELISIH ({versiFilter.toUpperCase()} vs ...):
                    </label>
                    <select
                      value={excelDiffBaseVersi}
                      onChange={e => setExcelDiffBaseVersi(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg bg-white border border-indigo-300 text-xs font-bold text-indigo-950 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      {excelExportVersions
                        .filter(v => excelCompareVersions.includes(v.kode_versi) || v.kode_versi.toLowerCase() === versiFilter.toLowerCase())
                        .map(v => (
                          <option key={v.kode_versi} value={v.kode_versi}>
                            {v.kode_versi.toUpperCase()} — {v.nama_versi}
                          </option>
                        ))}
                    </select>
                    <p className="text-[11px] text-indigo-700 mt-1">
                      Kolom selisih akan dihitung: <b>PAGU {versiFilter.toUpperCase()} − PAGU {excelDiffBaseVersi.toUpperCase()}</b>.
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowExcelExportModal(false)}
                className="text-xs font-bold"
              >
                Batal
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={excelSelectedSheets.length === 0}
                onClick={handleConfirmExcelExport}
                className="text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 cursor-pointer"
              >
                <Download size={14} />
                <span>Download Excel ({excelSelectedSheets.length} Sheet)</span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PILIH BAGIAN EXPORT WORD (REKAP GROUP UNIT KERJA & TUJUAN SASARAN PROGRAM) */}
      {showRekapWordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-5 py-4 bg-gradient-to-r from-sky-700 to-indigo-700 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <FileText size={18} />
                <div>
                  <h3 className="text-sm font-black tracking-tight">Pilih Bagian Export Word (.docx)</h3>
                  <p className="text-[11px] text-sky-100">
                    Proposal RKAT • TA {tahunFilter} ({versiFilter.toUpperCase()}) • Orientasi Landscape
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowRekapWordModal(false)}
                className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-slate-800 uppercase tracking-wider">
                  Bagian yang Akan Diunduh ({selectedWordSections.length}/{REKAP_WORD_SECTION_OPTIONS.length})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedWordSections(REKAP_WORD_SECTION_OPTIONS.map(o => o.key))}
                    className="text-[11px] font-bold text-sky-700 hover:underline cursor-pointer"
                  >
                    Pilih Semua
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={() => setSelectedWordSections([])}
                    className="text-[11px] font-bold text-slate-500 hover:underline cursor-pointer"
                  >
                    Kosongkan
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
                {REKAP_WORD_SECTION_OPTIONS.map(opt => {
                  const checked = selectedWordSections.includes(opt.key);
                  return (
                    <label
                      key={opt.key}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                        checked
                          ? 'bg-sky-50 text-sky-950 border border-sky-300'
                          : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedWordSections(prev =>
                            prev.includes(opt.key) ? prev.filter(k => k !== opt.key) : [...prev, opt.key]
                          )
                        }
                        className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                      />
                      <span className="truncate">{opt.label}</span>
                    </label>
                  );
                })}
              </div>
              <p className="text-[11px] text-slate-500">
                Setiap bagian yang dicentang akan otomatis disusun pada halaman tersendiri dalam 1 file Word Landscape.
              </p>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowRekapWordModal(false)}
                className="text-xs font-bold"
              >
                Batal
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={selectedWordSections.length === 0 || isExportingRekapWord}
                onClick={handleConfirmRekapWordExport}
                className="text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white gap-1.5 cursor-pointer"
              >
                <Download size={14} />
                <span>Download Word ({selectedWordSections.length} Bagian)</span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL SIMULASI EFISIENSI PER AKUN & KLONING VERSI BARU */}
      <EfisiensiSimulatorModal
        open={showEfisiensiModal}
        onOpenChange={setShowEfisiensiModal}
        dataList={dataList}
        tahunFilter={tahunFilter}
        versiFilter={versiFilter}
        modeLaporan={modeLaporan}
        existingVersions={kemenVersions}
        formatRp={formatRp}
        onClonedSuccess={(newVersiKode) => {
          setVersiSelectorKey(prev => prev + 1);
          setVersiFilter(newVersiKode);
        }}
      />
    </div>
  );
}

