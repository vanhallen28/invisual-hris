// src/lib/adsense/impor.ts
// Impor CSV modul AdSense (adsense-2.sql): pembaca CSV, pemeriksa per baris (cermin adsense_impor_terapkan), dan pengirim
// bertahap (mulai → tambah per 2.000 baris → terapkan). Server memeriksa ulang semuanya dan menerapkan semua atau tidak sama
// sekali; pemeriksaan di sini hanya agar galat terlihat sebelum apa pun dikirim. Murni (tanpa alias @/) agar bisa diuji.
/* eslint-disable @typescript-eslint/no-explicit-any -- klien supabase diteruskan dari pemanggil */
import { normalDomain, panggil } from "./adsense";

export type JenisImpor = "pemilik" | "akun-situs" | "laporan-adsense" | "laporan-facebook";
export const BATAS_BYTE = 4 * 1024 * 1024;
export const BATAS_BARIS = 20000;
export const POTONGAN = 2000;
const POLA_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const POLA_ANGKA = /^\d{1,12}$/;

export const JENIS_IMPOR: Record<JenisImpor, { berkas: string; judul: string; kolom: string[]; kunci: string[]; contoh: string; catatan: string }> = {
  "laporan-adsense": {
    berkas: "laporan-adsense.csv", judul: "Laporan harian AdSense",
    kolom: ["tanggal", "kode_akun", "tayangan_halaman", "impresi", "klik", "pendapatan"], kunci: ["tanggal", "kode_akun"],
    contoh: "tanggal,kode_akun,tayangan_halaman,impresi,klik,pendapatan\n2026-11-30,AS-001,1600,2100,34,62000\n2026-12-01,AS-001,1710,2240,36,64500\n",
    catatan: "Pendapatan dalam Rupiah tanpa titik ribuan. Akun AdSense harus sudah ada di Akun iklan.",
  },
  "laporan-facebook": {
    berkas: "laporan-facebook.csv", judul: "Laporan harian Facebook Ads",
    kolom: ["tanggal", "kode_akun", "pengeluaran", "klik", "tayangan"], kunci: ["tanggal", "kode_akun"],
    contoh: "tanggal,kode_akun,pengeluaran,klik,tayangan\n2026-11-30,FB-001,40000,80,4200\n",
    catatan: "Pengeluaran dalam Rupiah tanpa titik ribuan. Dipakai untuk biaya iklan dan pemantauan batas anggaran.",
  },
  "pemilik": {
    berkas: "pemilik.csv", judul: "Pemilik akun",
    kolom: ["email", "nama", "jenis", "employee_email"], kunci: ["email"],
    contoh: "email,nama,jenis,employee_email\nbudi@contoh.id,Budi Santoso,internal,budi@invisual.studio\nrina@contoh.id,Rina Kartika,eksternal,\n",
    catatan: "Internal: employee_email = email karyawan di HRIS. Eksternal: employee_email dikosongkan.",
  },
  "akun-situs": {
    berkas: "akun-situs.csv", judul: "Akun & situs",
    kolom: ["kode_akun", "jenis_akun", "situs_domain", "pemilik_email", "batas_bulan", "ambang_persen"], kunci: ["kode_akun"],
    contoh: "kode_akun,jenis_akun,situs_domain,pemilik_email,batas_bulan,ambang_persen\nAS-001,adsense,dapur-hemat.example,budi@contoh.id,,\nFB-001,facebook,dapur-hemat.example,budi@contoh.id,1500000,80\n",
    catatan: "jenis_akun adsense atau facebook. Situs dan pemilik harus sudah terdaftar. Batas & ambang hanya untuk facebook (bawaan 0 dan 80%).",
  },
};
export const URUTAN_IMPOR: JenisImpor[] = ["laporan-adsense", "laporan-facebook", "pemilik", "akun-situs"];

/** CSV RFC 4180: koma, tanda kutip ganda (dengan "" di dalamnya), CRLF/LF. */
export function parseCsv(teks: string): string[][] {
  const baris: string[][] = [];
  let kol: string[] = [], sel = "", kutip = false;
  for (let i = 0; i < teks.length; i++) {
    const c = teks[i];
    if (kutip) {
      if (c === '"' && teks[i + 1] === '"') { sel += '"'; i++; } else if (c === '"') kutip = false; else sel += c;
      continue;
    }
    if (c === '"') kutip = true;
    else if (c === ",") { kol.push(sel); sel = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && teks[i + 1] === "\n") i++; kol.push(sel); baris.push(kol); kol = []; sel = ""; }
    else sel += c;
  }
  if (sel !== "" || kol.length) { kol.push(sel); baris.push(kol); }
  return baris;
}

/** Data yang sudah diketahui browser untuk memeriksa rujukan (email karyawan hanya diperiksa server). */
export type Rujukan = {
  hariIni: string;
  akun: { kode_akun: string; owner_id: string }[];
  fb: { kode_akun: string }[];
  situs: { domain: string }[];
  pemilik: { id: string; email: string }[];
};
export type HasilPeriksa =
  | { henti: string }
  | { kepala: string[]; baris: string[][]; galat: string[]; jumlahGalat: number; siap: number };

const tanggalSah = (t: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return false;
  const d = new Date(`${t}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === t;
};

export function periksaCsv(jenis: JenisImpor, teks: string, ukuran: number, ruj: Rujukan): HasilPeriksa {
  const J = JENIS_IMPOR[jenis];
  if (ukuran > BATAS_BYTE) return { henti: "Berkas lebih dari 4 MB." };
  const semua = parseCsv(teks.replace(/^﻿/, "").replace(/[\r\n\s]+$/, ""));
  if (!semua.length || (semua.length === 1 && semua[0].every((x) => x.trim() === ""))) return { henti: "Berkas kosong." };
  const kepala = semua[0].map((x) => x.trim().toLowerCase());
  const hilang = J.kolom.filter((k) => !kepala.includes(k));
  if (hilang.length) return { henti: `Kolom wajib tidak ada: ${hilang.join(", ")}.` };
  const baris = semua.slice(1);
  if (!baris.length) return { henti: "Berkas tidak berisi baris data." };
  if (baris.length > BATAS_BARIS) return { henti: "Lebih dari 20.000 baris." };

  const ix = (k: string) => kepala.indexOf(k);
  const galat: { no: number; k: string; m: string }[] = [];
  const kodeAkun = new Set(ruj.akun.map((a) => a.kode_akun.toUpperCase()));
  const kodeFb = new Set(ruj.fb.map((f) => f.kode_akun.toUpperCase()));
  const domain = new Set(ruj.situs.map((s) => s.domain.toLowerCase()));
  const pemilik = new Map(ruj.pemilik.map((o) => [o.email.toLowerCase(), o.id]));
  const akunPemilik = new Map(ruj.akun.map((a) => [a.owner_id, a.kode_akun.toUpperCase()]));
  const kunciPertama = new Map<string, number>();
  const pemilikAdsensePertama = new Map<string, number>();
  let salahBaris = 0;

  baris.forEach((r, n) => {
    const no = n + 1;
    const v = (k: string) => (ix(k) < 0 ? "" : (r[ix(k)] ?? "").trim());
    const salah = (k: string, m: string) => galat.push({ no, k, m });
    const awal = galat.length;
    if (r.every((x) => x.trim() === "")) { salah("—", "baris kosong di tengah berkas"); salahBaris++; return; }

    if (jenis === "laporan-adsense" || jenis === "laporan-facebook") {
      const tgl = v("tanggal"), kode = v("kode_akun").toUpperCase();
      if (!tanggalSah(tgl)) salah("tanggal", `“${tgl}” bukan YYYY-MM-DD`);
      else if (tgl > ruj.hariIni) salah("tanggal", `${tgl} masih di masa depan`);
      if (jenis === "laporan-adsense" ? !kodeAkun.has(kode) : !kodeFb.has(kode)) salah("kode_akun", `akun ${jenis === "laporan-adsense" ? "AdSense" : "Facebook Ads"} “${kode}” tidak ditemukan`);
      for (const k of J.kolom.slice(2)) if (!POLA_ANGKA.test(v(k))) salah(k, `“${v(k)}” harus angka tanpa titik ribuan`);
      const kunci = `${tgl} + ${kode}`;
      if (kunciPertama.has(kunci)) salah("tanggal + kode_akun", `kunci ${kunci} sama dengan baris ${kunciPertama.get(kunci)! + 1}`); else kunciPertama.set(kunci, no);
    } else if (jenis === "pemilik") {
      const em = v("email").toLowerCase(), jn = v("jenis").toLowerCase(), emp = v("employee_email");
      if (!POLA_EMAIL.test(em) || em.length > 200) salah("email", "format email salah");
      if (v("nama").length < 1 || v("nama").length > 120) salah("nama", "wajib diisi (maks. 120 huruf)");
      if (jn !== "internal" && jn !== "eksternal") salah("jenis", "harus internal atau eksternal");
      if (jn === "internal" && !emp) salah("employee_email", "wajib untuk pemilik internal");
      if (jn === "eksternal" && emp) salah("employee_email", "harus kosong untuk pemilik eksternal");
      if (kunciPertama.has(em)) salah("email", `kunci ${em} sama dengan baris ${kunciPertama.get(em)! + 1}`); else kunciPertama.set(em, no);
    } else {
      const kode = v("kode_akun").toUpperCase(), jn = v("jenis_akun").toLowerCase(), dom = normalDomain(v("situs_domain")), pem = v("pemilik_email").toLowerCase();
      const batas = v("batas_bulan"), ambang = v("ambang_persen"), pid = pemilik.get(pem);
      if (!/^[A-Z0-9_-]{1,40}$/.test(kode)) salah("kode_akun", "huruf, angka, - atau _ (maks. 40)");
      if (jn !== "adsense" && jn !== "facebook") salah("jenis_akun", "harus adsense atau facebook");
      if (dom && !domain.has(dom)) salah("situs_domain", `situs “${dom}” belum terdaftar di Akun web`);
      if (jn === "adsense" && !pem) salah("pemilik_email", "wajib untuk akun AdSense");
      if (pem && !pid) salah("pemilik_email", `pemilik “${pem}” belum terdaftar`);
      if (jn === "adsense" && pid) {
        const lain = akunPemilik.get(pid);
        if (lain && lain !== kode) salah("pemilik_email", `pemilik ini sudah punya akun AdSense ${lain}`);
        if (pemilikAdsensePertama.has(pid)) salah("pemilik_email", `pemilik sama dengan akun AdSense di baris ${pemilikAdsensePertama.get(pid)! + 1}`); else pemilikAdsensePertama.set(pid, no);
      }
      if (jn === "adsense" && kodeFb.has(kode)) salah("kode_akun", `kode ${kode} sudah dipakai akun Facebook Ads`);
      if (jn === "facebook" && kodeAkun.has(kode)) salah("kode_akun", `kode ${kode} sudah dipakai akun AdSense`);
      if (jn === "facebook" && batas && !POLA_ANGKA.test(batas)) salah("batas_bulan", `“${batas}” harus angka tanpa titik ribuan`);
      if (jn === "facebook" && ambang && !(/^\d{1,3}$/.test(ambang) && +ambang >= 1 && +ambang <= 100)) salah("ambang_persen", `“${ambang}” harus 1–100`);
      if (kunciPertama.has(kode)) salah("kode_akun", `kunci ${kode} sama dengan baris ${kunciPertama.get(kode)! + 1}`); else kunciPertama.set(kode, no);
    }
    if (galat.length > awal) salahBaris++;
  });
  galat.sort((a, b) => a.no - b.no || (a.k < b.k ? -1 : a.k > b.k ? 1 : 0));
  return {
    kepala: semua[0].map((x) => x.trim()), baris, jumlahGalat: galat.length, siap: baris.length - salahBaris,
    galat: galat.slice(0, 50).map((g) => `Baris ${g.no + 1}, kolom ${g.k}: ${g.m}`),
  };
}

export type HasilImpor =
  | { ok: true; baru: number; diperbarui: number; jumlah: number }
  | { ok: false; galat: string[]; jumlahGalat: number }
  | { ok: false; pesan: string };

/** Kirim ke Supabase langsung (bukan lewat Vercel) dalam potongan, lalu terapkan dalam satu transaksi. */
export async function kirimImpor(sb: any, jenis: JenisImpor, berkas: string, kepala: string[], baris: string[][],
  kemajuan?: (terkirim: number, total: number) => void): Promise<HasilImpor> {
  const m = await panggil<string>(sb, "adsense_impor_mulai", { p_jenis: jenis, p_berkas: berkas, p_kolom: kepala, p_jumlah: baris.length });
  if (!m.ok) return { ok: false, pesan: m.pesan };
  const id = m.data;
  for (let i = 0; i < baris.length; i += POTONGAN) {
    const t = await panggil(sb, "adsense_impor_tambah", { p_id: id, p_mulai: i + 1, p_baris: baris.slice(i, i + POTONGAN) });
    if (!t.ok) { await panggil(sb, "adsense_impor_batal", { p_id: id }); return { ok: false, pesan: t.pesan }; }
    kemajuan?.(Math.min(i + POTONGAN, baris.length), baris.length);
  }
  const r = await panggil<any>(sb, "adsense_impor_terapkan", { p_id: id });
  if (!r.ok) { await panggil(sb, "adsense_impor_batal", { p_id: id }); return { ok: false, pesan: r.pesan }; }
  if (r.data?.ok) return { ok: true, baru: Number(r.data.baru) || 0, diperbarui: Number(r.data.diperbarui) || 0, jumlah: Number(r.data.jumlah) || baris.length };
  const g = Array.isArray(r.data?.galat) ? r.data.galat.map(String) : ["Database menolak berkas."];
  return { ok: false, galat: g, jumlahGalat: Number(r.data?.jumlah_galat) || g.length };
}
