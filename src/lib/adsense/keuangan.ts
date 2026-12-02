// src/lib/adsense/keuangan.ts
// Keuangan & rekonsiliasi modul AdSense (adsense-2.sql, manajer): bentuk data adsense_keuangan(), laba/ROI, status
// selisih rekonsiliasi, dan CSV ringkasan yang dibuat di browser. Keuangan HRIS (skema finance) tidak dibaca.
// Murni (tanpa alias @/) agar bisa diuji dengan node --experimental-strip-types.
/* eslint-disable @typescript-eslint/no-explicit-any -- baris JSON dari RPC */

export const BATAS_SELISIH = 1000;   // Rupiah; selisih di atas ini ditandai

export type BarisKeuangan = { website_id: string; nama: string; domain: string; status: string; pendapatan: number; biaya: number };
export type BarisRekon = { website_id: string; domain: string; periode: string; tercatat: number; diterima: number | null; catatan: string | null; diubah_oleh: string | null; diubah_pada: string | null };
export type DataKeuangan = {
  bulan: string; bulan_ini: string; situs: BarisKeuangan[]; tanpa_situs: { pendapatan: number; biaya: number };
  hari_laporan: number; laporan_terakhir: { adsense: string | null; facebook: string | null }; bulan_data: string[]; rekon: BarisRekon[];
};

const angka = (x: any) => (Number.isFinite(Number(x)) ? Number(x) : 0);
export function normalKeuangan(raw: any): DataKeuangan {
  const arr = (x: any) => (Array.isArray(x) ? x : []);
  return {
    bulan: String(raw?.bulan || "").slice(0, 10), bulan_ini: String(raw?.bulan_ini || "").slice(0, 10),
    situs: arr(raw?.situs).map((s: any) => ({ ...s, pendapatan: angka(s?.pendapatan), biaya: angka(s?.biaya) })),
    tanpa_situs: { pendapatan: angka(raw?.tanpa_situs?.pendapatan), biaya: angka(raw?.tanpa_situs?.biaya) },
    hari_laporan: angka(raw?.hari_laporan),
    laporan_terakhir: { adsense: raw?.laporan_terakhir?.adsense ?? null, facebook: raw?.laporan_terakhir?.facebook ?? null },
    bulan_data: arr(raw?.bulan_data).map((m: any) => String(m).slice(0, 10)),
    rekon: arr(raw?.rekon).map((r: any) => ({ ...r, periode: String(r?.periode || "").slice(0, 10), tercatat: angka(r?.tercatat), diterima: r?.diterima == null ? null : angka(r.diterima) })),
  };
}

/** ROI dalam persen (dibulatkan); null bila biaya 0. */
export const roi = (pendapatan: number, biaya: number): number | null => (biaya > 0 ? Math.round(((pendapatan - biaya) / biaya) * 100) : null);

export type Total = { pendapatan: number; biaya: number; laba: number; roi: number | null };
/** Total dari baris per situs (+ akun tanpa situs), bukan dari angka terpisah. */
export function totalKeuangan(d: Pick<DataKeuangan, "situs" | "tanpa_situs">): Total {
  const p = d.situs.reduce((a, s) => a + s.pendapatan, 0) + d.tanpa_situs.pendapatan;
  const b = d.situs.reduce((a, s) => a + s.biaya, 0) + d.tanpa_situs.biaya;
  return { pendapatan: p, biaya: b, laba: p - b, roi: roi(p, b) };
}

export type StatusRekon = { selisih: number | null; status: "cocok" | "selisih" | "belum" };
/** Selisih = saldo tercatat (laporan AdSense) − dana diterima di rekening. */
export function statusRekon(tercatat: number, diterima: number | null): StatusRekon {
  if (diterima == null) return { selisih: null, status: "belum" };
  const selisih = tercatat - diterima;
  return { selisih, status: Math.abs(selisih) > BATAS_SELISIH ? "selisih" : "cocok" };
}

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
/** "2026-11-01" → "November 2026". */
export const namaBulan = (iso: string) => { const m = /^(\d{4})-(\d{2})/.exec(iso); return m ? `${BULAN[+m[2] - 1]} ${m[1]}` : "—"; };

const selCsv = (x: string | number) => { const s = String(x); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
/** CSV ringkasan satu bulan: situs, pendapatan, biaya, laba, roi (angka tanpa titik ribuan). */
export function csvRingkasan(d: DataKeuangan): string {
  const t = totalKeuangan(d);
  const baris: (string | number)[][] = [["situs", "pendapatan", "biaya_iklan", "laba", "roi_persen"]];
  for (const s of d.situs) baris.push([s.domain, s.pendapatan, s.biaya, s.pendapatan - s.biaya, roi(s.pendapatan, s.biaya) ?? ""]);
  if (d.tanpa_situs.pendapatan || d.tanpa_situs.biaya) baris.push(["(akun tanpa situs)", d.tanpa_situs.pendapatan, d.tanpa_situs.biaya, d.tanpa_situs.pendapatan - d.tanpa_situs.biaya, roi(d.tanpa_situs.pendapatan, d.tanpa_situs.biaya) ?? ""]);
  baris.push(["total", t.pendapatan, t.biaya, t.laba, t.roi ?? ""]);
  return baris.map((r) => r.map(selCsv).join(",")).join("\n") + "\n";
}
