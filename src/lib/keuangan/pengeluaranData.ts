// src/lib/keuangan/pengeluaranData.ts
//
// Data untuk tab Pengeluaran yang berasal dari modul lain: Payroll (gaji) dan
// Corporate Vault (langganan). Hanya MEMBACA — pencatatannya ke buku lewat
// catatTertaut() di data.ts. Akses mengikuti RLS modul asalnya: akun yang tidak
// boleh membuka Payroll/Vault mendapat pesan, halaman tetap terbuka.

import { supabase } from '@/lib/supabase';
import { periodRange } from '@/lib/keuangan/format';
import { ringkasanPeriode, type SlipBaris } from '@/lib/payroll/hitung';
import {
  pilihPeriodePayroll, type Langganan, type PayrollBulan, type PeriodePayroll,
} from '@/lib/keuangan/pengeluaran';

export type Hasil<T> = { ok: true; data: T } | { ok: false; pesan: string };

const pesanGalat = (m: string, modul: string) =>
  /permission|denied|42501|row-level/i.test(m)
    ? `Akun ini tidak punya akses ke ${modul}.`
    : /does not exist|42P01|schema cache/i.test(m)
      ? `Tabel ${modul} belum tersedia.`
      : `${modul} tidak bisa dibaca: ${m}`;

/**
 * Hak baca PENUH lewat fungsi database yang dipakai RLS modul asalnya.
 * Penting untuk Payroll: karyawan non-HR boleh melihat slip MILIKNYA sendiri, jadi tanpa
 * pemeriksaan ini totalnya akan terlihat sah padahal hanya gajinya sendiri.
 */
async function bolehPenuh(fungsi: 'payroll_hr' | 'can_access_corporate'): Promise<boolean | null> {
  const { data, error } = await supabase.rpc(fungsi);
  if (error) return null;
  return data === true;
}

/** Periode payroll bulan `periode` (bulan dari tanggal `sampai`) beserta total gaji bersih (THP). */
export async function ambilPayrollBulan(periode: string): Promise<Hasil<PayrollBulan | null>> {
  const boleh = await bolehPenuh('payroll_hr');
  if (boleh !== true) {
    return { ok: false, pesan: boleh === false
      ? 'Akun ini tidak punya akses penuh ke Payroll, jadi total gaji tidak ditampilkan.'
      : 'Akses Payroll tidak bisa diperiksa — total gaji tidak ditampilkan.' };
  }
  const [awal, akhir] = periodRange(periode);
  const { data, error } = await supabase
    .from('payroll_periode')
    .select('id, label, dari, sampai, status')
    .gte('sampai', awal)
    .lte('sampai', akhir);
  if (error) return { ok: false, pesan: pesanGalat(error.message, 'Payroll') };
  const pilih = pilihPeriodePayroll((data ?? []) as PeriodePayroll[], periode);
  if (!pilih) return { ok: true, data: null };

  const { data: slip, error: e2 } = await supabase
    .from('payroll_slip')
    .select('gaji_pokok, bonus, potongan')
    .eq('periode_id', pilih.id)
    .limit(2000);
  if (e2) return { ok: false, pesan: pesanGalat(e2.message, 'Payroll') };
  const r = ringkasanPeriode((slip ?? []) as unknown as SlipBaris[]);
  return { ok: true, data: { ...pilih, orang: r.orang, total: Math.round(r.thp) } };
}

/** Semua langganan di Corporate Vault (penyaringan jatuh tempo di pengeluaran.ts). */
export async function ambilLangganan(): Promise<Hasil<Langganan[]>> {
  // Tanpa akses Vault RLS memulangkan daftar kosong — jangan sampai terbaca "tidak ada langganan".
  if ((await bolehPenuh('can_access_corporate')) === false) {
    return { ok: false, pesan: 'Akun ini tidak punya akses ke Corporate Vault, jadi langganan tidak ditampilkan.' };
  }
  const { data, error } = await supabase
    .from('subscriptions')
    .select('id, platform, plan, price, currency, billing_cycle, renewal_date, status, created_at')
    .order('platform');
  if (error) return { ok: false, pesan: pesanGalat(error.message, 'Corporate Vault') };
  return {
    ok: true,
    data: ((data ?? []) as Record<string, unknown>[]).map((r) => ({
      id: String(r.id),
      platform: String(r.platform ?? ''),
      plan: r.plan == null ? null : String(r.plan),
      price: r.price == null ? null : Number(r.price),
      currency: r.currency == null ? null : String(r.currency),
      billing_cycle: r.billing_cycle == null ? null : String(r.billing_cycle),
      renewal_date: r.renewal_date == null ? null : String(r.renewal_date),
      status: r.status == null ? null : String(r.status),
      created_at: r.created_at == null ? null : String(r.created_at),
    })),
  };
}
