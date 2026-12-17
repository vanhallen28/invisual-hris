// src/lib/keuangan/pendapatanData.ts
//
// Akses data halaman Pendapatan. Uangnya tetap di finance.transactions
// (lewat cariTransaksi yang sudah ada); rinciannya di finance.income_details
// dan ditulis lewat RPC finance.catat_pendapatan (pendapatan.sql).
// Bila pendapatan.sql belum dijalankan, halaman tetap terbuka: semua
// pemasukan tampil sebagai "belum dipilah" dan form disembunyikan.

import { fin, jelaskanGalat } from '@/lib/keuangan/klien';
import { supabase } from '@/lib/supabase';
import { cariTransaksi } from '@/lib/keuangan/data';
import {
  cariAkun, periksaIsianPendapatan, susunCatatan, tebakJenisAkun,
  type BarisPendapatan, type IsianPendapatan, type Jalur, type Rincian,
} from '@/lib/keuangan/pendapatan';

/** Tabel/fungsi pendapatan.sql belum ada di database. */
function belumAda(e: { code?: string; message?: string } | null | undefined): boolean {
  if (!e) return false;
  if (e.code === '42P01' || e.code === 'PGRST205' || e.code === 'PGRST202' || e.code === '42883') return true;
  return /income_details|catat_pendapatan/i.test(e.message || '') && /does not exist|could not find|not find/i.test(e.message || '');
}

export const PESAN_BELUM_AKTIF =
  'Pemilahan pendapatan belum aktif di database (pendapatan.sql belum dijalankan). Pemasukan tetap tampil, tapi belum bisa dipilah.';

const angka = (v: unknown) => (typeof v === 'number' ? v : parseFloat(String(v ?? '0')) || 0);

function petakanRincian(r: Record<string, unknown>): Rincian {
  return {
    transaction_id: String(r.transaction_id),
    jalur: r.jalur === 'service' ? 'service' : 'marketplace',
    sumber: String(r.sumber ?? ''),
    akun_produk: r.akun_produk == null ? null : String(r.akun_produk),
    klien: r.klien == null ? null : String(r.klien),
    pembayaran: r.pembayaran === 'dp' || r.pembayaran === 'pelunasan' || r.pembayaran === 'lunas' ? r.pembayaran : null,
    mata_uang: r.mata_uang === 'USD' ? 'USD' : 'IDR',
    jumlah_asal: angka(r.jumlah_asal),
    kurs: r.kurs == null ? null : angka(r.kurs),
  };
}

const KOLOM_RINCIAN = 'transaction_id, jalur, sumber, akun_produk, klien, pembayaran, mata_uang, jumlah_asal, kurs';

/** Semua pemasukan satu bulan ("2026-12") beserta rinciannya. */
export async function muatPendapatan(periode: string): Promise<{ siap: boolean; baris: BarisPendapatan[] }> {
  const tx = await cariTransaksi({ periode, jenis: 'in' }, 1000);

  const peta = new Map<string, Rincian>();
  let siap = true;
  if (!tx.length) {
    const { error } = await fin().from('income_details').select('transaction_id').limit(1);
    if (error) {
      if (belumAda(error)) siap = false;
      else throw new Error(jelaskanGalat(error.message));
    }
  }
  // Dipotong per 100 id supaya alamat permintaan tidak terlalu panjang.
  for (let i = 0; i < tx.length && siap; i += 100) {
    const ids = tx.slice(i, i + 100).map((t) => t.id);
    const { data, error } = await fin().from('income_details').select(KOLOM_RINCIAN).in('transaction_id', ids);
    if (error) {
      if (belumAda(error)) { siap = false; break; }
      throw new Error(jelaskanGalat(error.message));
    }
    for (const r of (data ?? []) as Record<string, unknown>[]) {
      const rc = petakanRincian(r);
      peta.set(rc.transaction_id, rc);
    }
  }
  return { siap, baris: tx.map((t) => ({ ...t, rincian: siap ? peta.get(t.id) ?? null : null })) };
}

type AkunRingkas = { id: string; name: string; is_active: boolean; sort_order: number };

/**
 * "Masuk ke" diketik bebas: kembalikan id akun bernama sama (abaikan huruf besar/spasi),
 * atau buat akun Keuangan baru (jenis ditebak dari nama, mis. "Payoneer" → E-Wallet).
 * Akun yang pernah dinonaktifkan dipakai lagi dan diaktifkan, karena namanya unik di database.
 */
export async function pastikanAkun(nama: string): Promise<string> {
  const rapi = nama.trim().replace(/\s+/g, ' ');
  const ambil = async () => {
    const { data, error } = await fin().from('accounts').select('id, name, is_active, sort_order');
    if (error) throw new Error(jelaskanGalat(error.message));
    return (data ?? []) as AkunRingkas[];
  };
  const semua = await ambil();
  const ada = cariAkun(rapi, semua);
  if (ada) {
    if (!ada.is_active) {
      const { error } = await fin().from('accounts').update({ is_active: true }).eq('id', ada.id);
      if (error) throw new Error(jelaskanGalat(error.message));
    }
    return ada.id;
  }
  const urutan = semua.reduce((m, a) => Math.max(m, Number(a.sort_order) || 0), 0) + 1;
  const { data, error } = await fin().from('accounts')
    .insert({ name: rapi, kind: tebakJenisAkun(rapi), is_active: true, sort_order: urutan })
    .select('id').single();
  if (error) {
    // Dibuat orang lain bersamaan (nama unik): pakai yang sudah ada.
    if (error.code === '23505') {
      const lagi = cariAkun(rapi, await ambil());
      if (lagi) return lagi.id;
    }
    throw new Error(jelaskanGalat(error.message));
  }
  return String((data as { id: string }).id);
}

/** Berapa kali tiap akun menerima pemasukan (untuk urutan saran "Masuk ke"). Gagal = kosong. */
export async function penggunaanAkun(): Promise<Record<string, number>> {
  const { data, error } = await fin().from('transactions').select('account_id').eq('kind', 'in').limit(5000);
  if (error) return {};
  const hitung: Record<string, number> = {};
  for (const r of (data ?? []) as { account_id: string }[]) hitung[r.account_id] = (hitung[r.account_id] ?? 0) + 1;
  return hitung;
}

/** Catat baru (id null) atau ubah/pilah pemasukan yang sudah ada. Mengembalikan id transaksi. */
export async function simpanPendapatan(i: IsianPendapatan): Promise<string> {
  const salah = periksaIsianPendapatan(i);
  if (salah) throw new Error(salah);
  const akunId = await pastikanAkun(i.akunNama);
  const { data, error } = await fin().rpc('catat_pendapatan', {
    p_id: i.id,
    p_tanggal: i.tanggal,
    p_jalur: i.jalur,
    p_sumber: i.sumber.trim(),
    p_akun_produk: i.jalur === 'marketplace' ? i.akunProduk.trim() || null : null,
    p_klien: i.jalur === 'service' ? i.klien.trim() || null : null,
    p_pembayaran: i.jalur === 'service' ? i.pembayaran || null : null,
    p_mata_uang: i.mataUang,
    p_jumlah: i.jumlah,
    p_kurs: i.mataUang === 'USD' ? i.kurs : null,
    p_kategori: i.kategoriId,
    p_akun: akunId,
    p_catatan: susunCatatan(i),
  });
  if (error) {
    if (belumAda(error)) throw new Error(PESAN_BELUM_AKTIF);
    throw new Error(jelaskanGalat(error.message));
  }
  return String(data);
}

/** Sumber yang pernah dipakai, untuk saran isian. Gagal = daftar kosong (saran bawaan tetap ada). */
export async function sumberTerpakai(): Promise<{ jalur: Jalur; sumber: string }[]> {
  const { data, error } = await fin().from('income_details').select('jalur, sumber').limit(1000);
  if (error) return [];
  return ((data ?? []) as { jalur: Jalur; sumber: string }[]);
}

/** Kurs USD→IDR bawaan dari Pengaturan (kunci kurs_usd_idr, dipakai halaman lama). */
export async function kursBawaan(): Promise<number> {
  try {
    const { data } = await supabase.from('pengaturan').select('nilai').eq('kunci', 'kurs_usd_idr').maybeSingle();
    return Number((data as { nilai?: string } | null)?.nilai) || 16000;
  } catch {
    return 16000;
  }
}
