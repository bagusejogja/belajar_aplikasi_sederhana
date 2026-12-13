'use client';
import React, { useState, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { FileSpreadsheet, Plus, Trash2, History, Paperclip, ClipboardPaste, BarChart3 } from 'lucide-react';
import { ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceLine } from 'recharts';
import { getSafeFileUrl } from '@/lib/fileHelper';

export default function DataPendukung({ mainData, setMainData, detailData, setDetailData, historisData, setHistorisData, renderMode = 'tabs', readOnly = false }: any) {
  const [activeSubTab, setActiveSubTab] = useState('realisasi');
  const [parsedPreview, setParsedPreview] = useState<any[]>([]);

  const parseNum = (str: string | number) => {
    if (typeof str === 'number') return str;
    let s = (str || '0').toString().trim();
    if (!s.includes(',') && s.includes('.')) {
       const parts = s.split('.');
       if (parts.length === 2 && parts[0].length > 3) {
          return parseFloat(s);
       }
    }
    const cleaned = s.replace(/\./g, '').replace(/,/g, '.');
    return parseFloat(cleaned.replace(/[^0-9.-]+/g, '')) || 0;
  };
  
  const formatRp = (num: number | string) => {
    const val = Math.round(parseNum(num) || 0);
    return new Intl.NumberFormat('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(val);
  };

  const showTambahPaguPenugasan = historisData?.some((d: any) => d.tambah_pagu_penugasan && d.tambah_pagu_penugasan !== '0');
  const showTambahPaguInisiatif = historisData?.some((d: any) => d.tambah_pagu_inisiatif && d.tambah_pagu_inisiatif !== '0');
  const showEfisiensi = historisData?.some((d: any) => d.efisiensi && d.efisiensi !== '0');
  const showTalangan = historisData?.some((d: any) => d.talangan && d.talangan !== '0');

  const syncFromHistoris = async (isManual = false) => {
    try {
      const targetDate = mainData?.created_at || new Date().toISOString();
      const res = await fetch(`/api/analisis/global-pagu?date=${encodeURIComponent(targetDate)}&year=2026`);
      const result = await res.json();
      if (result.success) {
        setMainData((prev: any) => {
          const p = prev.pagu_berjalan || {};
          return {
            ...prev,
            pagu_berjalan: {
              ...p,
              pagu_awal: p.pagu_awal || result.data.pagu_awal || '0',
              pengalihan: p.pengalihan || result.data.pengalihan || '0',
              tambah_inisiatif: p.tambah_inisiatif || result.data.tambah_inisiatif || '0',
              efisiensi: p.efisiensi || result.data.efisiensi || '0',
              tambah_penugasan: p.tambah_penugasan || result.data.tambah_penugasan || '0',
              luncuran: p.luncuran || result.data.talangan || '0',
              talangan_pindah: p.talangan_pindah || result.data.talangan_pindah || '0',
              rencana_penerimaan: p.rencana_penerimaan || result.data.rencana_penerimaan || '0',
              realisasi_penerimaan: p.realisasi_penerimaan || result.data.realisasi_penerimaan || '0'
            }
          };
        });
        if (isManual) {
          alert("Berhasil menarik data pagu keseluruhan dari seluruh unit!");
        }
      } else {
        if (isManual) alert("Gagal menarik data: " + result.error);
      }
    } catch (err: any) {
      if (isManual) alert("Terjadi kesalahan jaringan: " + err.message);
      console.error("Gagal sinkronisasi data global:", err);
    }
  };

  // Auto-sync immediately on mount if pagu_berjalan is empty
  useEffect(() => {
    if (mainData) {
      const p = mainData?.pagu_berjalan || {};
      if (!p.pagu_awal && !p.pengalihan && !p.tambah_inisiatif) {
        syncFromHistoris(false);
      }
    }
  }, [mainData?.id_analisis]);

  const handlePasteRealisasi = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    e.preventDefault();
    const pastedText = e.clipboardData.getData('text');
    if (!pastedText) return;

    // Fetch units dynamically only when pasting to save requests
    const { data: units } = await (await import('@/lib/supabase')).supabase.from('gov_units').select('id, kode_unit, nama_unit, is_pagu');

    const rows = pastedText.split('\n').filter(r => r.trim() !== '');
    let totalRealisasi = 0;
    let previewArray = [];

    for (let i = 1; i < rows.length; i++) {
      const cols = rows[i].split('\t');
      if (cols.length >= 4) {
        let rawUnit = cols[1].trim();
        let valString = cols[3].trim();
        
        let kodeUnit = '';
        if (rawUnit.includes('-')) {
          kodeUnit = rawUnit.split('-')[0].trim();
        }

        if (kodeUnit && units) {
          const cleanPastedKode = kodeUnit.replace(/^0+/, '');
          const matchedUnit = units.find((u: any) => u.kode_unit && u.kode_unit.replace(/^0+/, '') === cleanPastedKode);
          if (matchedUnit && matchedUnit.is_pagu === 'Y') {
            const parsedVal = parseNum(valString);
            totalRealisasi += parsedVal;
            previewArray.push({
               kode: matchedUnit.kode_unit,
               nama: matchedUnit.nama_unit,
               val: parsedVal
            });
          }
        }
      }
    }
    
    // Save to pagu_berjalan JSON object
    const newP = { ...(mainData?.pagu_berjalan || {}), realisasi_keseluruhan: totalRealisasi.toString() };
    setMainData({ ...mainData, pagu_berjalan: newP });
    setParsedPreview(previewArray);
    alert(`Berhasil menghitung Realisasi Keseluruhan untuk unit dengan is_pagu = 'Y'.\nTotal: Rp ${formatRp(totalRealisasi)}`);
  };


  const handleExcelUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const reader = new FileReader();
      reader.onload = (evt) => {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        
        // Baca sebagai array of arrays
        const data = XLSX.utils.sheet_to_json(ws, { header: 1 });
        
        // Simaster data usually starts at row 5 (index 4)
        const rows = data.slice(4); 
        
        let mapped: any[] = [];
        let totalAnggaranUpload = 0;

        rows.forEach((row: any) => {
           const uraian = row[3]; // D
           const anggaranRaw = row[4]; // E
           const realisasiRaw = row[5]; // F
           const sisaRaw = row[6]; // G (Sisa Anggaran)

           if (!uraian && !anggaranRaw) return; // Skip empty rows

           // Bersihkan angka
           const anggaran = typeof anggaranRaw === 'number' ? anggaranRaw : parseNum(anggaranRaw);
           
           if (anggaran > 0) {
              totalAnggaranUpload += anggaran;
              const realisasi = typeof realisasiRaw === 'number' ? realisasiRaw : parseNum(realisasiRaw);
              let sisa = typeof sisaRaw === 'number' ? sisaRaw : parseNum(sisaRaw);
              if (isNaN(sisa)) sisa = anggaran - realisasi;

              let serapanVal = (realisasi / anggaran) * 100;
              let serapanText = serapanVal.toFixed(2) + '%';

              // Format currency
              const formatRp = (num: number) => new Intl.NumberFormat('id-ID', { minimumFractionDigits: 0 }).format(num);
              
              let cleanUraian = String(uraian || '').replace(/^[^a-zA-Z]+/, '').trim();

              mapped.push({
                 uraian_kegiatan: cleanUraian || '-',
                 anggaran: formatRp(anggaran),
                 realisasi: formatRp(realisasi),
                 sisa_anggaran: formatRp(sisa),
                 persen_serapan: serapanText,
                 _serapanVal: serapanVal, // for sorting
                 _sisaVal: sisa // for sorting by sisa anggaran
              });
           }
        });

        // Sort by sisa anggaran descending (terbesar ke kecil)
        mapped.sort((a, b) => b._sisaVal - a._sisaVal);
        
        // Tambahkan nomor urut
        const finalMapped = mapped.map((m, idx) => ({
           no_urut: idx + 1,
           uraian_kegiatan: m.uraian_kegiatan,
           anggaran: m.anggaran,
           realisasi: m.realisasi,
           sisa_anggaran: m.sisa_anggaran,
           persen_serapan: m.persen_serapan
        }));

        setDetailData(finalMapped);
        const formatRp = (num: number) => new Intl.NumberFormat('id-ID', { minimumFractionDigits: 0 }).format(num);
      };
      reader.readAsBinaryString(e.target.files[0]);
    }
  };



  const isVertical = renderMode === 'vertical' || activeSubTab === 'semua';

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 flex flex-col h-full">
      <div className="flex justify-between items-end shrink-0">
        <div>
          <h2 className="text-xl font-black text-gray-900 flex items-center gap-2 mb-2"><FileSpreadsheet className="text-emerald-600"/> Data Pendukung</h2>
          <p className="text-gray-500 text-sm">{readOnly ? 'Rincian realisasi belanja, pagu historis, dan potret mutasi alokasi unit.' : 'Kelola rincian anggaran, pagu historis, dan lampiran.'}</p>
        </div>
      </div>

      {renderMode !== 'vertical' && (
        <div className="flex border-b border-gray-200 gap-2 overflow-x-auto pb-2">
          <button 
            type="button" 
            onClick={() => setActiveSubTab('semua')} 
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${activeSubTab === 'semua' ? 'bg-indigo-600 text-white shadow-xs' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
          >
            Tampilkan Semua
          </button>
          <button 
            type="button" 
            onClick={() => setActiveSubTab('realisasi')} 
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${activeSubTab === 'realisasi' ? 'bg-emerald-600 text-white shadow-xs' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
          >
            Detail Realisasi Belanja
          </button>
          <button 
            type="button" 
            onClick={() => setActiveSubTab('historis')} 
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${activeSubTab === 'historis' ? 'bg-emerald-600 text-white shadow-xs' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
          >
            Data Pagu Historis
          </button>
          <button 
            type="button" 
            onClick={() => setActiveSubTab('berjalan')} 
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${activeSubTab === 'berjalan' ? 'bg-emerald-600 text-white shadow-xs' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
          >
            Potret Mutasi Pagu Keseluruhan
          </button>
          <button 
            type="button" 
            onClick={() => setActiveSubTab('lampiran')} 
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${activeSubTab === 'lampiran' ? 'bg-emerald-600 text-white shadow-xs' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
          >
            Lampiran Dokumen
          </button>
        </div>
      )}

      {(isVertical || activeSubTab === 'realisasi') && (
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm flex-1 flex flex-col">
          {!readOnly && (
            <div className="p-4 bg-gray-50 flex justify-between gap-4 items-center flex-wrap">
              <p className="text-xs text-gray-500 font-medium">
                Unduh dari <a href="https://finance.simaster.ugm.ac.id/laporan/realisasi_detail_belanja/" target="_blank" rel="noreferrer" className="text-emerald-600 font-bold hover:underline">SIMASTER UGM (Realisasi Detail Belanja)</a>
              </p>
              <label className="cursor-pointer bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-xl font-bold text-sm transition-colors shadow-sm flex items-center gap-2">
                <FileSpreadsheet size={16}/> Upload Excel SIMASTER
                <input type="file" className="hidden" accept=".xlsx, .xls" onChange={handleExcelUpload} />
              </label>
            </div>
          )}
          <fieldset disabled={readOnly} className="overflow-y-auto custom-scrollbar flex-1">
            <table className="w-full text-left text-sm text-gray-700">
              <thead className="bg-gray-50 text-gray-500 uppercase font-black text-xs sticky top-0 border-b border-gray-200">
                <tr>
                  <th className="px-4 py-3 w-16 text-center whitespace-nowrap">No</th>
                  <th className="px-4 py-3 min-w-[280px]">Uraian Kegiatan</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">Anggaran</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">Realisasi</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">Sisa Anggaran</th>
                  <th className="px-4 py-3 text-center w-28 whitespace-nowrap">%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {[...(detailData || [])].sort((a: any, b: any) => (Number(a.no_urut) || 0) - (Number(b.no_urut) || 0)).map((d: any, idx: number) => {
                  const angVal = parseNum(d.anggaran);
                  const realVal = parseNum(d.realisasi);
                  let pctNum = 0;
                  if (d.persen_serapan && typeof d.persen_serapan === 'string') {
                    const parsed = parseFloat(d.persen_serapan.replace('%', '').replace(',', '.').trim());
                    if (!isNaN(parsed)) pctNum = parsed;
                  }
                  if (pctNum === 0 && angVal > 0 && realVal > 0) {
                    pctNum = (realVal / angVal) * 100;
                  }
                  const clampedPct = Math.min(100, Math.max(0, Math.round(pctNum)));
                  const barColor = clampedPct >= 80 ? 'bg-emerald-500' : clampedPct >= 50 ? 'bg-indigo-500' : 'bg-amber-500';

                  return (
                    <tr key={idx} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3 text-center font-bold text-gray-600 whitespace-nowrap">{d.no_urut}</td>
                      <td className="px-4 py-3 min-w-[280px] max-w-[500px] whitespace-normal break-words">
                        {readOnly ? (
                          <div className="whitespace-normal break-words leading-relaxed text-xs sm:text-sm text-gray-800 font-medium py-0.5">
                            {d.uraian_kegiatan || '-'}
                          </div>
                        ) : (
                          <textarea
                            rows={d.uraian_kegiatan && d.uraian_kegiatan.length > 40 ? Math.min(5, Math.ceil(d.uraian_kegiatan.length / 40)) : 1}
                            value={d.uraian_kegiatan || ''}
                            onChange={(e) => {
                              const newD = [...detailData];
                              const targetIdx = detailData.findIndex((item: any) => item === d || item.no_urut === d.no_urut);
                              if (targetIdx !== -1) newD[targetIdx].uraian_kegiatan = e.target.value;
                              setDetailData(newD);
                            }}
                            className="w-full bg-transparent outline-none focus:border-b border-emerald-500 resize-y text-xs sm:text-sm leading-relaxed whitespace-normal break-words py-1 block transition-all"
                            placeholder="Tuliskan uraian kegiatan..."
                          />
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {readOnly ? (
                          <span className="font-mono font-bold text-gray-700 text-xs sm:text-sm whitespace-nowrap">Rp {formatRp(parseNum(d.anggaran))}</span>
                        ) : (
                          <input type="text" value={d.anggaran} onChange={(e) => {
                            const newD = [...detailData];
                            newD[idx].anggaran = e.target.value;
                            setDetailData(newD);
                          }} className="w-full bg-transparent outline-none text-right focus:border-b border-emerald-500"/>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {readOnly ? (
                          <span className="font-mono font-bold text-emerald-700 text-xs sm:text-sm whitespace-nowrap">Rp {formatRp(parseNum(d.realisasi))}</span>
                        ) : (
                          <input type="text" value={d.realisasi} onChange={(e) => {
                            const newD = [...detailData];
                            newD[idx].realisasi = e.target.value;
                            setDetailData(newD);
                          }} className="w-full bg-transparent outline-none text-right focus:border-b border-emerald-500"/>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-emerald-600 font-mono text-xs sm:text-sm whitespace-nowrap">
                        Rp {formatRp((parseNum(d.anggaran) || 0) - (parseNum(d.realisasi) || 0))}
                      </td>
                      <td className="px-4 py-3 text-center align-middle">
                        <div className="flex flex-col items-center justify-center min-w-[70px] max-w-[100px] mx-auto gap-1">
                          {readOnly ? (
                            <span className={`font-bold font-mono text-xs whitespace-nowrap ${clampedPct >= 80 ? 'text-emerald-700' : clampedPct >= 50 ? 'text-indigo-700' : 'text-amber-700'}`}>
                              {d.persen_serapan || `${clampedPct}%`}
                            </span>
                          ) : (
                            <input 
                              type="text" 
                              value={d.persen_serapan} 
                              onChange={(e) => {
                                const newD = [...detailData];
                                newD[idx].persen_serapan = e.target.value;
                                setDetailData(newD);
                              }} 
                              className="w-full bg-transparent outline-none text-center font-bold text-emerald-600 focus:border-b border-emerald-500 font-mono text-xs"
                            />
                          )}
                          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden border border-slate-200/60 shadow-2xs">
                            <div 
                              className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                              style={{ width: `${clampedPct}%` }}
                            />
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {(!detailData || detailData.length === 0) && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-gray-500 italic">Belum ada rincian. Silakan Import Excel atau Tambah Baris.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </fieldset>
          {!readOnly && (
            <div className="p-3 bg-gray-50 border-t border-gray-100 shrink-0">
               <button onClick={() => setDetailData([...(detailData||[]), { no_urut: (detailData?.length||0) + 1, uraian_kegiatan: '', anggaran: '0', realisasi: '0', persen_serapan: '0%' }])} className="text-emerald-600 hover:text-emerald-700 font-bold text-sm flex items-center gap-1">
                 <Plus size={16}/> Tambah Baris Manual
               </button>
            </div>
          )}
        </div>
      )}

      {(isVertical || activeSubTab === 'historis') && (
        <div className="flex flex-col gap-6 flex-1">
          {historisData && historisData.length > 0 && (
             <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
                <div className="flex items-center gap-2 mb-4">
                  <BarChart3 className="text-indigo-600" size={20}/>
                  <h3 className="font-black text-gray-800 text-sm">Grafik Pagu vs Realisasi (Multi-Tahun)</h3>
                </div>
                <div className="w-full h-[320px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      stackOffset="sign"
                      data={historisData.map((d: any) => {
                        const rVal = parseNum(d.realisasi_historis);

                        return {
                          tahun: d.tahun,
                          PaguAwal: parseNum(d.pagu_awal),
                          Pengalihan: parseNum(d.pengalihan),
                          TambahPenugasan: parseNum(d.tambah_pagu_penugasan),
                          TambahInisiatif: parseNum(d.tambah_pagu_inisiatif),
                          Talangan: parseNum(d.talangan),
                          Efisiensi: -Math.abs(parseNum(d.efisiensi)),
                          total_pagu: parseNum(d.total_pagu),
                          Realisasi: rVal,
                        };
                      })}
                      margin={{ top: 20, right: 20, bottom: 20, left: 20 }}
                    >
                      <CartesianGrid stroke="#f1f5f9" strokeDasharray="3 3" />
                      <XAxis dataKey="tahun" axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 12, fontWeight: 600}} />
                      <YAxis tickFormatter={(value) => `${value < 0 ? '-' : ''}Rp ${new Intl.NumberFormat('id-ID', {notation: 'compact'}).format(Math.abs(value))}`} axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 11}} width={88} />
                      <ReferenceLine y={0} stroke="#64748b" strokeWidth={1.5} />
                      <Tooltip formatter={(value: any) => {
                        const num = Number(value) || 0;
                        return `${num < 0 ? '-' : ''}Rp ${new Intl.NumberFormat('id-ID').format(Math.abs(num))}`;
                      }} />
                      <Legend wrapperStyle={{fontSize: '12px'}} />
                      <Bar dataKey="PaguAwal" stackId="a" fill="#3b82f6" name="Pagu Awal" />
                      <Bar dataKey="Pengalihan" stackId="a" fill="#8b5cf6" name="Pengalihan (+/-)" />
                      {showTambahPaguPenugasan && <Bar dataKey="TambahPenugasan" stackId="a" fill="#10b981" name="Tmbh Penugasan" />}
                      {showTambahPaguInisiatif && <Bar dataKey="TambahInisiatif" stackId="a" fill="#34d399" name="Tmbh Inisiatif" />}
                      {showTalangan && <Bar dataKey="Talangan" stackId="a" fill="#f59e0b" name="Talangan (+)" />}
                      <Bar dataKey="Efisiensi" stackId="a" fill="#f43f5e" name="Efisiensi (-)" radius={[0, 0, 4, 4]} />
                      <Line type="monotone" dataKey="total_pagu" stroke="#06b6d4" strokeWidth={3} name="Total Pagu" dot={{r: 5, fill: '#06b6d4'}} activeDot={{r: 7}} />
                      <Line type="monotone" dataKey="Realisasi" stroke="#ea580c" strokeWidth={3} name="Realisasi" dot={{r: 5, fill: '#ea580c'}} activeDot={{r: 7}} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
             </div>
          )}
          <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="px-4 py-2.5 bg-gray-50/80 border-b border-gray-200 flex items-center justify-between gap-2">
              <span className="text-xs font-black text-gray-800 uppercase tracking-wider">
                Tabel Pagu vs Realisasi (Multi-Tahun)
              </span>
              <span className="text-[10px] font-bold text-gray-500 bg-white px-2 py-0.5 rounded-md border border-gray-200">
                Satuan: Rupiah (tanpa Rp)
              </span>
            </div>
            <fieldset disabled={readOnly} className="w-full overflow-x-auto">
              <table className="w-full text-left text-xs text-gray-700 border-collapse">
                <thead className="bg-gray-50 text-gray-500 uppercase font-black text-[10px] border-b border-gray-200">
                  <tr>
                    <th className="px-2 py-2.5 whitespace-nowrap">Tahun</th>
                    <th className="px-2 py-2.5 text-right leading-tight">Pagu Awal</th>
                    <th className="px-2 py-2.5 text-right leading-tight">Pengalihan</th>
                    {showTambahPaguPenugasan && <th className="px-2 py-2.5 text-right leading-tight">Tambah Penugasan</th>}
                    {showTambahPaguInisiatif && <th className="px-2 py-2.5 text-right leading-tight">Tambah Inisiatif</th>}
                    {showEfisiensi && <th className="px-2 py-2.5 text-right text-rose-500 leading-tight">Efisiensi (-)</th>}
                    {showTalangan && <th className="px-2 py-2.5 text-right text-amber-500 leading-tight">Talangan (+)</th>}
                    <th className="px-2 py-2.5 text-right font-bold text-indigo-600 leading-tight">Total Pagu</th>
                    <th className="px-2 py-2.5 text-right text-rose-500 leading-tight">Realisasi</th>
                    <th className="px-2 py-2.5 text-center leading-tight whitespace-nowrap">% Serapan</th>
                    {!readOnly && <th className="px-2 py-2.5 w-10 text-center">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {historisData?.map((d: any, idx: number) => {
                    const rVal = parseNum(d.realisasi_historis);

                    const tot = parseNum(d.total_pagu);
                    const pctStr = (tot > 0 && rVal > 0) ? `${((rVal / tot) * 100).toFixed(2)}%` : (d.persen_serapan || '0%');

                    return (
                      <tr key={idx} className="hover:bg-gray-50 transition-colors">
                        <td className="px-2 py-2 font-bold text-gray-700 whitespace-nowrap">
                          {readOnly ? d.tahun : (
                            <input type="text" value={d.tahun} onChange={(e) => {
                              const newD = [...historisData];
                              newD[idx].tahun = e.target.value;
                              setHistorisData(newD);
                            }} className="w-12 bg-transparent outline-none font-bold text-gray-700 focus:border-b border-indigo-500"/>
                          )}
                        </td>
                        <td className="px-2 py-2 text-right whitespace-nowrap">
                          {readOnly ? (
                            <span className="font-mono tabular-nums text-gray-700 text-[11px]">{formatRp(parseNum(d.pagu_awal))}</span>
                          ) : (
                            <input type="text" value={d.pagu_awal} onChange={(e) => {
                              const newD = [...historisData];
                              newD[idx].pagu_awal = e.target.value;
                              setHistorisData(newD);
                            }} className="w-full min-w-[78px] bg-transparent outline-none text-right font-mono text-[11px] focus:border-b border-indigo-500"/>
                          )}
                        </td>
                        <td className="px-2 py-2 text-right whitespace-nowrap">
                          {readOnly ? (
                            <span className="font-mono tabular-nums text-purple-700 text-[11px]">{parseNum(d.pengalihan) !== 0 ? formatRp(parseNum(d.pengalihan)) : '-'}</span>
                          ) : (
                            <input type="text" value={d.pengalihan} onChange={(e) => {
                              const newD = [...historisData];
                              newD[idx].pengalihan = e.target.value;
                              setHistorisData(newD);
                            }} className="w-full min-w-[70px] bg-transparent outline-none text-right font-mono text-[11px] focus:border-b border-indigo-500"/>
                          )}
                        </td>
                        {showTambahPaguPenugasan && (
                           <td className="px-2 py-2 text-right whitespace-nowrap">
                             {readOnly ? (
                               <span className="font-mono tabular-nums text-emerald-700 text-[11px]">{parseNum(d.tambah_pagu_penugasan) !== 0 ? formatRp(parseNum(d.tambah_pagu_penugasan)) : '-'}</span>
                             ) : (
                               <input type="text" value={d.tambah_pagu_penugasan} onChange={(e) => {
                                 const newD = [...historisData];
                                 newD[idx].tambah_pagu_penugasan = e.target.value;
                                 setHistorisData(newD);
                               }} className="w-full min-w-[70px] bg-transparent outline-none text-right font-mono text-[11px] focus:border-b border-indigo-500"/>
                             )}
                           </td>
                        )}
                        {showTambahPaguInisiatif && (
                           <td className="px-2 py-2 text-right whitespace-nowrap">
                             {readOnly ? (
                               <span className="font-mono tabular-nums text-teal-700 text-[11px]">{parseNum(d.tambah_pagu_inisiatif) !== 0 ? formatRp(parseNum(d.tambah_pagu_inisiatif)) : '-'}</span>
                             ) : (
                               <input type="text" value={d.tambah_pagu_inisiatif} onChange={(e) => {
                                 const newD = [...historisData];
                                 newD[idx].tambah_pagu_inisiatif = e.target.value;
                                 setHistorisData(newD);
                               }} className="w-full min-w-[70px] bg-transparent outline-none text-right font-mono text-[11px] focus:border-b border-indigo-500"/>
                             )}
                           </td>
                        )}
                        {showEfisiensi && (
                           <td className="px-2 py-2 text-right whitespace-nowrap">
                             {readOnly ? (
                               <span className="font-mono tabular-nums text-rose-600 text-[11px]">{parseNum(d.efisiensi) !== 0 ? formatRp(parseNum(d.efisiensi)) : '-'}</span>
                             ) : (
                               <input type="text" value={d.efisiensi} onChange={(e) => {
                                 const newD = [...historisData];
                                 newD[idx].efisiensi = e.target.value;
                                 setHistorisData(newD);
                               }} className="w-full min-w-[70px] bg-transparent outline-none text-right font-mono text-[11px] text-rose-600 focus:border-b border-indigo-500"/>
                             )}
                           </td>
                        )}
                        {showTalangan && (
                           <td className="px-2 py-2 text-right whitespace-nowrap">
                             {readOnly ? (
                               <span className="font-mono tabular-nums text-amber-600 text-[11px]">{parseNum(d.talangan) !== 0 ? formatRp(parseNum(d.talangan)) : '-'}</span>
                             ) : (
                               <input type="text" value={d.talangan} onChange={(e) => {
                                 const newD = [...historisData];
                                 newD[idx].talangan = e.target.value;
                                 setHistorisData(newD);
                               }} className="w-full min-w-[70px] bg-transparent outline-none text-right font-mono text-[11px] text-amber-600 focus:border-b border-indigo-500"/>
                             )}
                           </td>
                        )}
                        <td className="px-2 py-2 text-right whitespace-nowrap">
                          {readOnly ? (
                            <span className="font-mono tabular-nums font-black text-indigo-700 text-[11px]">{formatRp(parseNum(d.total_pagu))}</span>
                          ) : (
                            <input type="text" value={d.total_pagu} onChange={(e) => {
                              const newD = [...historisData];
                              newD[idx].total_pagu = e.target.value;
                              setHistorisData(newD);
                            }} className="w-full min-w-[78px] bg-transparent outline-none text-right font-mono text-[11px] font-bold text-indigo-700 focus:border-b border-indigo-500"/>
                          )}
                        </td>
                        <td className="px-2 py-2 text-right whitespace-nowrap">
                          {readOnly ? (
                            <span className="font-mono tabular-nums font-bold text-rose-600 text-[11px]">
                              {rVal > 0 ? formatRp(rVal) : '-'}
                            </span>
                          ) : (
                            <input type="text" value={d.realisasi_historis || ''} onChange={(e) => {
                              const newD = [...historisData];
                              newD[idx].realisasi_historis = e.target.value;
                              setHistorisData(newD);
                            }} className="w-full min-w-[78px] bg-transparent outline-none text-right font-mono text-[11px] text-rose-500 focus:border-b border-indigo-500" placeholder="0"/>
                          )}
                        </td>
                        <td className="px-2 py-2 text-center whitespace-nowrap">
                          {readOnly ? (
                            <span className="font-mono tabular-nums font-bold text-indigo-700 text-[11px]">{pctStr}</span>
                          ) : (
                            <input type="text" value={d.persen_serapan || ''} onChange={(e) => {
                              const newD = [...historisData];
                              newD[idx].persen_serapan = e.target.value;
                              setHistorisData(newD);
                            }} className="w-14 bg-transparent outline-none text-center font-mono text-[11px] focus:border-b border-indigo-500" placeholder="0%"/>
                          )}
                        </td>
                        {!readOnly && (
                          <td className="px-1.5 py-2 text-center">
                            <button onClick={() => setHistorisData(historisData.filter((_: any, i: number) => i !== idx))} className="p-1.5 text-rose-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors">
                              <Trash2 size={14} />
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                  {(!historisData || historisData.length === 0) && (
                    <tr>
                      <td colSpan={readOnly ? 10 : 11} className="px-4 py-8 text-center text-gray-500 italic">Belum ada data pagu historis.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </fieldset>
            {!readOnly && (
              <div className="p-3 bg-gray-50 border-t border-gray-100 shrink-0">
                 <button onClick={() => setHistorisData([...(historisData||[]), { tahun: new Date().getFullYear().toString(), pagu_awal: '0', pengalihan: '0', tambah_pagu_penugasan: '0', tambah_pagu_inisiatif: '0', efisiensi: '0', talangan: '0', total_pagu: '0', realisasi_historis: '0', persen_serapan: '0%' }])} className="text-indigo-600 hover:text-indigo-700 font-bold text-sm flex items-center gap-1">
                   <Plus size={16}/> Tambah Tahun
                 </button>
              </div>
            )}
          </div>
        </div>
      )}

      {(isVertical || activeSubTab === 'berjalan') && (() => {
        const p = mainData?.pagu_berjalan || {};
        
        let tanggalInput = '';
        if (mainData?.id_analisis && mainData.id_analisis.startsWith('ANL-')) {
          const ts = parseInt(mainData.id_analisis.split('-')[1]);
          if (!isNaN(ts)) {
            tanggalInput = ` (per ${new Date(ts).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })})`;
          }
        }
        
        const calcTotalBerjalan = () => {
           const paguAwal = parseNum(p.pagu_awal) || 0;
           const pengalihan = parseNum(p.pengalihan) || 0;
           const inisiatif = parseNum(p.tambah_inisiatif) || 0;
           const efisiensi = parseNum(p.efisiensi) || 0;
           const penugasan = parseNum(p.tambah_penugasan) || 0;
           const luncuran = parseNum(p.luncuran) || 0;
           return formatRp(paguAwal + pengalihan + inisiatif + efisiensi + penugasan + luncuran);
        };

        const getRealisasiKeseluruhan = () => {
           const val = parseNum(p.realisasi_keseluruhan);
           if (val > 0) return val;
           const fromDetail = detailData?.reduce((acc: number, d: any) => acc + parseNum(d.realisasi), 0) || 0;
           if (fromDetail > 0) return fromDetail;
           return parseNum(mainData?.total_realisasi) || 0;
        };
        
        const updatePaguBerjalan = (key: string, val: string) => {
           const newP = { ...p, [key]: val };
           setMainData({ ...mainData, pagu_berjalan: newP });
        };
        
        return (
          <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm flex-1 flex flex-col">
            <div className="p-4 bg-emerald-50/50 border-b border-emerald-100 flex items-center justify-between gap-2 text-emerald-800">
               <div className="flex items-center gap-2">
                 <BarChart3 size={18} />
                 <span className="font-bold text-sm uppercase tracking-widest">Potret Mutasi Pagu Keseluruhan</span>
               </div>
               {!readOnly && (
                 <button onClick={() => syncFromHistoris(true)} className="text-xs font-bold bg-emerald-600 text-white px-3 py-1.5 rounded-lg hover:bg-emerald-700 transition-colors">
                   Tarik Data Global
                 </button>
               )}
            </div>
            <fieldset disabled={readOnly} className="p-6">
               <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4 max-w-4xl">
                  <div className="flex flex-col gap-1">
                     <label className="text-xs font-bold text-gray-500 uppercase">Pagu Awal</label>
                     <input type="text" value={p.pagu_awal || ''} onChange={(e) => updatePaguBerjalan('pagu_awal', e.target.value)} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg outline-none focus:border-emerald-500 focus:bg-white text-right" placeholder="0"/>
                  </div>
                  <div className="flex flex-col gap-1">
                     <label className="text-xs font-bold text-gray-500 uppercase">Pengalihan (+/-)</label>
                     <input type="text" value={p.pengalihan || ''} onChange={(e) => updatePaguBerjalan('pengalihan', e.target.value)} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg outline-none focus:border-emerald-500 focus:bg-white text-right" placeholder="0"/>
                  </div>
                  <div className="flex flex-col gap-1">
                     <label className="text-xs font-bold text-emerald-600 uppercase">Tambah Pagu - Inisiatif (+)</label>
                     <input type="text" value={p.tambah_inisiatif || ''} onChange={(e) => updatePaguBerjalan('tambah_inisiatif', e.target.value)} className="w-full p-2.5 bg-gray-50 border border-emerald-200 rounded-lg outline-none focus:border-emerald-500 focus:bg-white text-right" placeholder="0"/>
                  </div>
                  <div className="flex flex-col gap-1">
                     <label className="text-xs font-bold text-rose-600 uppercase">Efisiensi (-)</label>
                     <input type="text" value={p.efisiensi || ''} onChange={(e) => updatePaguBerjalan('efisiensi', e.target.value)} className="w-full p-2.5 bg-gray-50 border border-rose-200 rounded-lg outline-none focus:border-rose-500 focus:bg-white text-right" placeholder="0"/>
                  </div>
                  <div className="flex flex-col gap-1">
                     <label className="text-xs font-bold text-emerald-600 uppercase">Tambah Pagu - Penugasan (+)</label>
                     <input type="text" value={p.tambah_penugasan || ''} onChange={(e) => updatePaguBerjalan('tambah_penugasan', e.target.value)} className="w-full p-2.5 bg-gray-50 border border-emerald-200 rounded-lg outline-none focus:border-emerald-500 focus:bg-white text-right" placeholder="0"/>
                  </div>
                  <div className="flex flex-col gap-1">
                     <label className="text-xs font-bold text-indigo-600 uppercase">Luncuran (+)</label>
                     <input type="text" value={p.luncuran || ''} onChange={(e) => updatePaguBerjalan('luncuran', e.target.value)} className="w-full p-2.5 bg-gray-50 border border-indigo-200 rounded-lg outline-none focus:border-indigo-500 focus:bg-white text-right" placeholder="0"/>
                  </div>
                  <div className="flex flex-col gap-1">
                     <label className="text-xs font-bold text-amber-600 uppercase">Talangan Pindah Fakultas</label>
                     <input type="text" value={p.talangan_pindah || ''} onChange={(e) => updatePaguBerjalan('talangan_pindah', e.target.value)} className="w-full p-2.5 bg-gray-50 border border-amber-200 rounded-lg outline-none focus:border-amber-500 focus:bg-white text-right" placeholder="0"/>
                  </div>
                  
                  <div className="col-span-1 md:col-span-2 border-t border-gray-100 my-2 pt-4">
                    <div className="bg-emerald-600 rounded-xl p-4 flex items-center justify-between text-white shadow-lg shadow-emerald-600/20 mb-3">
                       <span className="font-bold tracking-wide text-sm md:text-base">POTRET MUTASI PAGU KESELURUHAN</span>
                       <span className="font-black text-xl md:text-2xl">Rp {calcTotalBerjalan()}</span>
                    </div>

                    <div className="flex flex-col md:flex-row gap-3 mt-3">
                       {p.rencana_penerimaan && p.rencana_penerimaan !== '0' && (
                         <div className="bg-indigo-600 flex-1 rounded-xl p-4 flex flex-col justify-center text-white shadow-lg shadow-indigo-600/20">
                            <span className="font-bold tracking-wide text-[10px] md:text-xs mb-1">RENCANA PENERIMAAN</span>
                            <span className="font-black text-lg md:text-xl">Rp {p.rencana_penerimaan}</span>
                         </div>
                       )}
                       {p.realisasi_penerimaan && p.realisasi_penerimaan !== '0' && (
                         <div className="bg-sky-600 flex-1 rounded-xl p-4 flex flex-col justify-center text-white shadow-lg shadow-sky-600/20">
                            <span className="font-bold tracking-wide text-[10px] md:text-xs mb-1">REALISASI PENERIMAAN</span>
                            <span className="font-black text-lg md:text-xl">Rp {p.realisasi_penerimaan}</span>
                         </div>
                       )}
                       <div className="bg-cyan-600 flex-1 rounded-xl p-4 flex flex-col justify-center text-white shadow-lg shadow-cyan-600/20 relative overflow-hidden">
                          <span className="font-bold tracking-wide text-[10px] md:text-xs uppercase mb-1">TOTAL REALISASI PENGELUARAN TAHUN 2026{tanggalInput}</span>
                          <span className="font-black text-lg md:text-xl relative z-10">Rp {formatRp(getRealisasiKeseluruhan())}</span>
                       </div>
                    </div>

                    {!readOnly && (
                      <div className="mt-4 bg-gray-50 border border-gray-200 p-3 rounded-xl">
                        <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-2 flex items-center gap-1"><ClipboardPaste size={14}/> Paste Rekap Realisasi (Excel)</label>
                        <textarea 
                          className="w-full p-2 bg-white border border-gray-200 rounded-lg outline-none text-xs text-gray-700 focus:border-emerald-500 focus:bg-white transition-colors shadow-sm" 
                          rows={2} 
                          placeholder="Klik di sini lalu Paste (Ctrl+V) tabel dari Excel (Kolom 1: No, 2: Unit, 3: Anggaran, 4: Realisasi)" 
                          onPaste={handlePasteRealisasi}
                          value={""}
                          onChange={() => {}}
                        />
                        {parsedPreview.length > 0 && (
                          <div className="mt-3 bg-white rounded-lg border border-cyan-200 overflow-hidden text-xs max-h-60 overflow-y-auto shadow-inner">
                            <div className="bg-cyan-50 p-2 font-bold text-cyan-800 border-b border-cyan-200 flex justify-between">
                              <span>Data Terdeteksi ({parsedPreview.length} Unit)</span>
                              <button onClick={() => setParsedPreview([])} className="text-gray-500 hover:text-red-500 underline text-[10px]">Tutup Preview</button>
                            </div>
                            <table className="w-full text-left">
                              <tbody className="divide-y divide-gray-100">
                                {parsedPreview.map((item, idx) => (
                                  <tr key={idx} className="hover:bg-gray-50">
                                    <td className="p-2 text-gray-500 w-16">{item.kode}</td>
                                    <td className="p-2 text-gray-700">{item.nama}</td>
                                    <td className="p-2 text-right font-bold text-emerald-600">Rp {formatRp(item.val)}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
               </div>
            </fieldset>
          </div>
        );
      })()}

      {(isVertical || activeSubTab === 'lampiran') && (
        <div className="flex-1">
          <div className="bg-white border border-gray-200 rounded-2xl p-6 max-w-2xl space-y-6 shadow-sm">
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-2 flex items-center gap-2"><Paperclip size={14}/> File Lampiran Fisik</label>
              {readOnly ? (
                <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl flex items-center gap-2">
                  {mainData.file_lampiran ? (
                    <div className="text-emerald-600 font-bold flex items-center gap-2 cursor-pointer" onClick={() => alert("File lampiran fisik tidak bisa didownload secara langsung.")}>
                      <Paperclip size={16}/> {mainData.file_lampiran}
                    </div>
                  ) : (
                    <span className="text-gray-400 italic">Tidak ada file lampiran fisik</span>
                  )}
                </div>
              ) : (
                <input type="text" value={mainData.file_lampiran || ''} onChange={e => setMainData({...mainData, file_lampiran: e.target.value})} placeholder="Misal: lampiran_01.pdf" className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-emerald-500 text-gray-900 focus:bg-white" />
              )}
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-2 flex items-center gap-2"><Paperclip size={14}/> Link Dokumen (Google Drive / Cloud)</label>
              {readOnly ? (
                <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl flex items-center gap-2">
                  {mainData.link_lampiran ? (
                    <a href={getSafeFileUrl(mainData.link_lampiran)} target="_blank" rel="noopener noreferrer" className="text-emerald-600 hover:text-emerald-700 font-bold flex items-center gap-2">
                      <Paperclip size={16}/> Lihat Dokumen Lampiran
                    </a>
                  ) : (
                    <span className="text-gray-400 italic">Tidak ada link dokumen</span>
                  )}
                </div>
              ) : (
                <input type="text" value={mainData.link_lampiran || ''} onChange={e => setMainData({...mainData, link_lampiran: e.target.value})} placeholder="https://..." className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-emerald-500 text-gray-900 focus:bg-white" />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
