export interface EfisiensiConfig {
  persenEfisiensi: number; // contoh: 5 untuk efisiensi 5%
  excludedAccounts: string[]; // daftar eksak akun_detail yang dikecualikan (per akun)
  excludedSumberDana: string[]; // daftar eksak sumber_dana_nama yang dikecualikan
  kecualikanBpptnbh: boolean; // opsional: lindungi pos BPPTNBH
  kecualikanKataKunci: string; // opsional, pisah koma (contoh: "beasiswa, listrik")
}

export const DEFAULT_EFISIENSI_CONFIG: EfisiensiConfig = {
  persenEfisiensi: 5,
  excludedAccounts: [],
  excludedSumberDana: [],
  kecualikanBpptnbh: false,
  kecualikanKataKunci: '',
};

export interface RowEfisiensiResult {
  affected: boolean;
  reason: string;
  originalAnggaran: number;
  newAnggaran: number;
  efisiensiNominal: number;
}

export function normalizeAkunKey(row: any): string {
  return String(row?.akun_detail || row?.kode_akun || '(Tanpa Akun)').trim();
}

export function normalizeSumberDanaKey(row: any): string {
  return String(row?.sumber_dana_nama || row?.sumber_dana || '(Tanpa Sumber Dana)').trim();
}

/**
 * Helper cepat untuk mendeteksi akun pegawai/honor/tunjangan (untuk preset centang awal).
 */
export function isDefaultProtectedAccount(akunName: string): boolean {
  const lower = String(akunName || '').trim().toLowerCase();
  return (
    lower.startsWith('51') ||
    lower.includes('honor') ||
    lower.includes('tunjangan') ||
    lower.includes('insentif') ||
    lower.includes('gaji')
  );
}

/**
 * Mengevaluasi 1 baris rkat_pengeluaran apakah terkena efisiensi (%) atau dikecualikan per akun.
 * Digunakan bersama oleh UI Simulator (preview real-time) dan API Kloning Versi agar 100% identik.
 */
export function evaluateRowEfisiensi(
  row: any,
  config: EfisiensiConfig,
  excludedSet?: Set<string>,
  excludedSumberDanaSet?: Set<string>
): RowEfisiensiResult {
  const orig = Number(row?.anggaran) || 0;
  const persen = Math.max(0, Math.min(100, Number(config.persenEfisiensi) || 0));

  if (orig <= 0 || persen <= 0) {
    return {
      affected: false,
      reason: orig <= 0 ? 'Nominal 0' : 'Persentase 0%',
      originalAnggaran: orig,
      newAnggaran: orig,
      efisiensiNominal: 0,
    };
  }

  const akunRaw = normalizeAkunKey(row);
  const akunLower = akunRaw.toLowerCase();
  const sumberDanaRaw = normalizeSumberDanaKey(row);
  const sumberDanaLower = sumberDanaRaw.toLowerCase();
  const uraian = String(row?.uraian_belanja || '').toLowerCase();
  const keg = String(row?.kegiatan || '').toLowerCase();
  const klas = String(row?.laporan_kementerian || row?.tags?.['RKA Kementrian'] || '').trim().toLowerCase();

  // 0. Pengecualian Per Sumber Dana (exact match sumber_dana_nama)
  const isSumberDanaExcluded = excludedSumberDanaSet
    ? excludedSumberDanaSet.has(sumberDanaLower)
    : (config.excludedSumberDana || []).some(s => String(s).trim().toLowerCase() === sumberDanaLower);

  if (isSumberDanaExcluded) {
    return {
      affected: false,
      reason: `Sumber dana dikecualikan`,
      originalAnggaran: orig,
      newAnggaran: orig,
      efisiensiNominal: 0,
    };
  }

  // 1. Pengecualian Per Akun (exact match akun_detail)
  const isAccountExcluded = excludedSet
    ? excludedSet.has(akunLower)
    : (config.excludedAccounts || []).some(a => String(a).trim().toLowerCase() === akunLower);

  if (isAccountExcluded) {
    return {
      affected: false,
      reason: `Akun dikecualikan`,
      originalAnggaran: orig,
      newAnggaran: orig,
      efisiensiNominal: 0,
    };
  }

  // 2. Pengecualian BPPTNBH (opsional)
  if (config.kecualikanBpptnbh) {
    if (
      klas === '1. gaji dan tunjangan' ||
      klas === '1. gaji dan tunjangan tendik' ||
      klas.includes('bpptnbh')
    ) {
      return { affected: false, reason: 'BPPTNBH', originalAnggaran: orig, newAnggaran: orig, efisiensiNominal: 0 };
    }
  }

  // 3. Pengecualian Kata Kunci Kustom (pisah koma)
  if (config.kecualikanKataKunci && config.kecualikanKataKunci.trim()) {
    const keywords = config.kecualikanKataKunci
      .split(',')
      .map(k => k.trim().toLowerCase())
      .filter(Boolean);
    const combined = `${akunLower} ${uraian} ${keg} ${klas}`;
    for (const kw of keywords) {
      if (combined.includes(kw)) {
        return {
          affected: false,
          reason: `Kata kunci: "${kw}"`,
          originalAnggaran: orig,
          newAnggaran: orig,
          efisiensiNominal: 0,
        };
      }
    }
  }

  // Terkena efisiensi: dibulatkan ke rupiah penuh
  const newAnggaran = Math.round(orig * (1 - persen / 100));
  return {
    affected: true,
    reason: `Efisiensi -${persen}%`,
    originalAnggaran: orig,
    newAnggaran,
    efisiensiNominal: orig - newAnggaran,
  };
}
