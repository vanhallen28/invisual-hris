// src/lib/keuangan/pengeluaran.ts
//
// Logika MURNI tab Pengeluaran: gaji dari Payroll, langganan dari Corporate Vault,
// "Salin dari bulan lalu", dan isian baris yang bisa diubah langsung di tabel.
// Tidak menyentuh database — data diambil di pengeluaranData.ts.

import { periodRange, toPeriod } from '@/lib/keuangan/format';
import type { Akun, BarisTransaksi, Jenis, Kategori } from '@/lib/keuangan/tipe';
import type { IsianTransaksi } from '@/lib/keuangan/data';

/* ─────────────── Penanda transaksi yang berasal dari sumber lain ───────────────
 * Transaksi dari Payroll/Corporate Vault disimpan dengan source = 'import' dan
 * source_ref di bawah ini. Database sudah punya indeks unik
 * (source, source_ref, source_line) untuk source <> 'manual', jadi satu periode
 * payroll / satu langganan per bulan tidak bisa tercatat dua kali.
 * Hasil "Salin dari bulan lalu" tetap source = 'manual' dengan source_ref
 * 'salin:<id asal>' supaya tidak tersalin dua kali.
 */
export const REF_PAYROLL = 'payroll:';
export const REF_LANGGANAN = 'langganan:';
export const REF_SALIN = 'salin:';

export const refPayroll = (periodeId: string) => `${REF_PAYROLL}${periodeId}`;
export const refLangganan = (langgananId: string) => `${REF_LANGGANAN}${langgananId}`;
export const refSalin = (transaksiId: string) => `${REF_SALIN}${transaksiId}`;

/** Asal transaksi untuk lencana kecil di tabel. */
export function asalTransaksi(b: Pick<BarisTransaksi, 'source_ref'>): 'payroll' | 'langganan' | 'salin' | null {
  const r = b.source_ref ?? '';
  if (r.startsWith(REF_PAYROLL)) return 'payroll';
  if (r.startsWith(REF_LANGGANAN)) return 'langganan';
  if (r.startsWith(REF_SALIN)) return 'salin';
  return null;
}

/** Transaksi yang tertaut ke sumber (ref + baris/bulan). Payroll: baris kosong. */
export function cariTertaut(baris: BarisTransaksi[], ref: string, line: string | null): BarisTransaksi | undefined {
  return baris.find((b) => b.source === 'import' && b.source_ref === ref && (b.source_line ?? null) === line);
}

/* ─────────────── Tanggal ─────────────── */

const pad2 = (n: number) => (n < 10 ? `0${n}` : String(n));
const tglSah = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}/.test(s);

export const hariTerakhir = (periode: string) => Number(periodRange(periode)[1].slice(8, 10));

/** Tanggal ke-`hari` di bulan `periode`, dipotong ke hari terakhir bulan itu (31 → 28/29/30). */
export function tanggalDiBulan(periode: string, hari: number): string {
  const h = Math.min(Math.max(1, Math.floor(hari) || 1), hariTerakhir(periode));
  return `${periode}-${pad2(h)}`;
}

/** Pindahkan tanggal ke bulan lain dengan hari yang sama (dipotong bila perlu). */
export const geserKeBulan = (iso: string, periode: string) => tanggalDiBulan(periode, Number(String(iso).slice(8, 10)));

/** Tanggal bawaan baris baru: hari ini bila masih di bulan itu; bulan lampau → hari terakhir; bulan depan → tanggal 1. */
export function tanggalBawaan(periode: string, hariIni: string): string {
  const kini = toPeriod(hariIni);
  if (kini === periode) return hariIni;
  return periode < kini ? periodRange(periode)[1] : `${periode}-01`;
}

/* ─────────────── Langganan (Corporate Vault) ─────────────── */

export type Langganan = {
  id: string;
  platform: string;
  plan: string | null;
  price: number | null;
  currency: string | null;
  billing_cycle: string | null;
  renewal_date: string | null;
  status: string | null;
  created_at: string | null;
};

export type JenisUang = 'IDR' | 'USD' | 'LAIN';

/** Mata uang di Vault diketik bebas ("IDR", "USD", "Euro"…). */
export function jenisUang(c: string | null | undefined): JenisUang {
  const s = String(c ?? '').trim().toUpperCase().replace(/\s+/g, '');
  if (!s || ['IDR', 'RP', 'RP.', 'RUPIAH'].includes(s)) return 'IDR';
  if (['USD', 'US$', '$', 'DOLLAR', 'DOLAR', 'USDOLLAR'].includes(s)) return 'USD';
  return 'LAIN';
}

export type JatuhTempo = {
  langganan: Langganan;
  nama: string;
  siklus: 'bulanan' | 'tahunan' | 'sekali';
  tanggal: string;
  mataUang: string;      // label asli dari Vault
  jenis: JenisUang;
  jumlahAsal: number;
  kurs: number | null;   // hanya USD
  /** Null bila mata uang selain IDR/USD — harus diisi manual. */
  jumlahRp: number | null;
  ref: string;
  line: string;          // bulan "YYYY-MM"
};

export const namaLangganan = (l: Pick<Langganan, 'platform' | 'plan'>) =>
  [String(l.platform ?? '').trim(), String(l.plan ?? '').trim()].filter(Boolean).join(' ');

/**
 * Langganan yang jatuh tempo di `periode`:
 *  • hanya status "active" (trial & berhenti tidak dihitung) dengan harga > 0;
 *  • bulanan  → setiap bulan sejak bulan dibuat, tanggal = hari perpanjangan (atau tgl 1);
 *  • tahunan  → hanya di bulan perpanjangannya (bulan dari renewal_date), sejak bulan dibuat;
 *  • sekali   → hanya di bulan renewal_date.
 */
export function langgananJatuhTempo(subs: Langganan[], periode: string, kursUsd: number): JatuhTempo[] {
  const out: JatuhTempo[] = [];
  for (const s of subs) {
    if (String(s.status ?? '').toLowerCase() !== 'active') continue;
    const harga = Number(s.price);
    if (!(harga > 0)) continue;
    const perpanjang = tglSah(s.renewal_date) ? s.renewal_date.slice(0, 10) : null;
    const mulai = tglSah(s.created_at) ? toPeriod(s.created_at) : null;
    if (mulai && periode < mulai) continue;

    const siklusAsli = String(s.billing_cycle ?? '').toLowerCase();
    let siklus: JatuhTempo['siklus'];
    let tanggal: string;
    if (siklusAsli === 'monthly') {
      siklus = 'bulanan';
      tanggal = tanggalDiBulan(periode, perpanjang ? Number(perpanjang.slice(8, 10)) : 1);
    } else if (siklusAsli === 'yearly') {
      if (!perpanjang || perpanjang.slice(5, 7) !== periode.slice(5, 7)) continue;
      siklus = 'tahunan';
      tanggal = tanggalDiBulan(periode, Number(perpanjang.slice(8, 10)));
    } else if (siklusAsli === 'one_time') {
      if (!perpanjang || toPeriod(perpanjang) !== periode) continue;
      siklus = 'sekali';
      tanggal = perpanjang;
    } else {
      continue;
    }

    const jenis = jenisUang(s.currency);
    const kurs = jenis === 'USD' && kursUsd > 0 ? kursUsd : null;
    const jumlahRp = jenis === 'IDR' ? Math.round(harga) : kurs ? Math.round(harga * kurs) : null;
    out.push({
      langganan: s, nama: namaLangganan(s) || 'Langganan', siklus, tanggal,
      mataUang: String(s.currency ?? 'IDR').trim() || 'IDR', jenis, jumlahAsal: harga, kurs, jumlahRp,
      ref: refLangganan(s.id), line: periode,
    });
  }
  return out.sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.nama.localeCompare(b.nama, 'id'));
}

/** Jumlah asli langganan dalam mata uangnya, mis. "$15" atau "16,65 Euro". */
export const teksJumlahAsal = (j: Pick<JatuhTempo, 'jenis' | 'jumlahAsal' | 'mataUang'>) =>
  j.jenis === 'USD' ? `$${j.jumlahAsal.toLocaleString('en-US')}` : `${j.jumlahAsal.toLocaleString('id-ID')} ${j.mataUang}`;

/**
 * Keterangan transaksi langganan, mis. "Langganan · Figma Pro ($15 × 17.000)".
 * `kurs` = kurs yang dipakai saat mencatat (diisi manual di tab Pengeluaran); bawaan: kurs Pengaturan.
 */
export function catatanLangganan(j: JatuhTempo, kurs: number | null = j.kurs): string {
  const dasar = `Langganan · ${j.nama}`;
  if (j.jenis === 'IDR') return dasar;
  const asal = teksJumlahAsal(j);
  return kurs && kurs > 0 ? `${dasar} (${asal} × ${kurs.toLocaleString('id-ID')})` : `${dasar} (${asal})`;
}

/** Rupiah dari jumlah valuta asing × kurs (dibulatkan); null bila kurs belum diisi. */
export const rupiahDariKurs = (jumlahAsal: number, kurs: number | null | undefined): number | null =>
  kurs && kurs > 0 && jumlahAsal > 0 ? Math.round(jumlahAsal * kurs) : null;

/** Kurs yang tersirat dari transaksi yang sudah dicatat (Rp ÷ jumlah asal), dibulatkan ke rupiah. */
export const kursDariJumlah = (rupiah: number, jumlahAsal: number): number | null =>
  rupiah > 0 && jumlahAsal > 0 ? Math.round(rupiah / jumlahAsal) : null;

/* ─────────────── Payroll ─────────────── */

export type PeriodePayroll = { id: string; label: string; dari: string; sampai: string; status: string };

/** Periode payroll milik bulan `periode` = bulan dari tanggal `sampai` (sama dengan label Payroll). Final didahulukan. */
export function pilihPeriodePayroll(daftar: PeriodePayroll[], periode: string): PeriodePayroll | null {
  const cocok = daftar.filter((p) => tglSah(p.sampai) && toPeriod(p.sampai) === periode);
  if (!cocok.length) return null;
  return [...cocok].sort((a, b) =>
    Number(b.status === 'final') - Number(a.status === 'final') || b.sampai.localeCompare(a.sampai))[0];
}

export type PayrollBulan = PeriodePayroll & { orang: number; total: number };

export const catatanPayroll = (p: PayrollBulan) =>
  `Gaji karyawan · Payroll ${p.label} (${p.orang} slip)`;

/* ─────────────── Kategori bawaan untuk sumber ─────────────── */

const normal = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

/** Kategori pengeluaran untuk gaji ("Gaji & Upah") dan langganan ("Subscription"/"Langganan"). */
export function kategoriSumber(kategori: Kategori[]): { gaji: Kategori | null; langganan: Kategori | null } {
  const keluar = kategori.filter((k) => k.kind === 'out');
  const cari = (nama: string[]) => keluar.find((k) => nama.includes(normal(k.name))) ?? null;
  return {
    gaji: cari(['gaji & upah', 'gaji dan upah', 'gaji']),
    langganan: cari(['subscription', 'subscriptions', 'langganan', 'langganan software']),
  };
}

/* ─────────────── Salin dari bulan lalu ─────────────── */

export type CalonSalin = {
  asal: BarisTransaksi;
  tanggal: string;
  jumlah: number;
  terpilih: boolean;
  sudahAda: boolean;
  alasan: string | null;
};

/**
 * Pengeluaran manual bulan lalu yang bisa disalin ke `periodeKini`.
 *  • Transaksi dari Payroll/Vault (source import) tidak ikut — dicatat dari bagian Gaji & langganan.
 *  • Yang sudah pernah disalin ke bulan ini (source_ref salin:<id>) tidak dipilih dan tidak bisa dipilih.
 *  • Kategori gaji/langganan tidak dipilih bawaan supaya tidak dobel dengan Payroll/Vault.
 */
export function rencanaSalin(
  lalu: BarisTransaksi[], kini: BarisTransaksi[], periodeKini: string, idKategoriOtomatis: Set<string>,
): CalonSalin[] {
  const sudah = new Set(kini.map((b) => b.source_ref ?? '').filter((r) => r.startsWith(REF_SALIN)));
  return lalu
    .filter((b) => b.kind === 'out' && b.source !== 'import')
    .map((b) => {
      const sudahAda = sudah.has(refSalin(b.id));
      const otomatis = idKategoriOtomatis.has(b.category_id);
      return {
        asal: b,
        tanggal: geserKeBulan(b.occurred_on, periodeKini),
        jumlah: b.amount,
        terpilih: !sudahAda && !otomatis,
        sudahAda,
        alasan: sudahAda ? 'Sudah disalin ke bulan ini' : otomatis ? 'Gaji/langganan — sebaiknya dicatat dari Payroll/Vault' : null,
      };
    })
    .sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.asal.note.localeCompare(b.asal.note, 'id'));
}

/* ─────────────── Isian baris yang diubah/ditambah langsung ─────────────── */

export const isianDariTransaksi = (b: BarisTransaksi): IsianTransaksi => ({
  occurred_on: b.occurred_on, kind: b.kind, category_id: b.category_id,
  account_id: b.account_id, amount: b.amount, note: b.note,
});

/** Kategori pertama yang cocok dengan jenis, dipertahankan bila sudah cocok. */
export function kategoriUntukJenis(kategori: Kategori[], jenis: Jenis, idSekarang: string): string {
  if (kategori.some((k) => k.id === idSekarang && k.kind === jenis)) return idSekarang;
  return kategori.find((k) => k.kind === jenis)?.id ?? '';
}

/**
 * Isian baris baru: jenis, kategori & akun disalin dari baris terbaru (induk) agar
 * tinggal mengetik jumlah. Tanggal mengikuti bulan yang sedang dibuka.
 */
export function isianBaru(
  induk: BarisTransaksi | undefined, periode: string, hariIni: string,
  kategori: Kategori[], akun: Akun[], jenisTetap?: Jenis,
): IsianTransaksi {
  const kind: Jenis = jenisTetap ?? induk?.kind ?? 'out';
  const akunAda = induk && akun.some((a) => a.id === induk.account_id) ? induk.account_id : akun[0]?.id ?? '';
  return {
    occurred_on: tanggalBawaan(periode, hariIni),
    kind,
    category_id: kategoriUntukJenis(kategori, kind, induk?.category_id ?? ''),
    account_id: akunAda,
    amount: 0,
    note: '',
  };
}

/** Setelah tersimpan: baris tetap terbuka, jumlah & keterangan dikosongkan. */
export const isianBerikutnya = (i: IsianTransaksi): IsianTransaksi => ({ ...i, amount: 0, note: '' });

/** Akun yang paling sering dipakai untuk pengeluaran (bawaan Gaji & langganan). */
export function akunPengeluaranBawaan(baris: BarisTransaksi[], akun: Akun[]): string {
  const hitung = new Map<string, number>();
  for (const b of baris) if (b.kind === 'out') hitung.set(b.account_id, (hitung.get(b.account_id) ?? 0) + 1);
  const urut = [...akun].sort((a, b) => (hitung.get(b.id) ?? 0) - (hitung.get(a.id) ?? 0));
  return urut[0]?.id ?? '';
}
