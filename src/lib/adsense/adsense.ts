// src/lib/adsense/adsense.ts
// Modul AdSense (adsense-1/2/3.sql): tipe data, label, aturan tampilan, dan pemanggil RPC.
// Semua hak akses ditegakkan database (RPC security definer, galat 42501 → HTTP 403); berkas ini hanya
// menentukan apa yang ditampilkan. Murni (tanpa alias @/) agar bisa diuji dengan node --experimental-strip-types.
/* eslint-disable @typescript-eslint/no-explicit-any -- klien supabase & baris JSON diteruskan dari pemanggil */

export type Peran = "admin" | "manajer" | "pengembang" | "penulis" | "pemilik";
export type PeranTim = Exclude<Peran, "admin">;

export type Tim = { id: string; nama: string; nama_lengkap: string; jabatan: string | null; peran: PeranTim; kapasitas: number | null; aktif: boolean };
export type Pemilik = { id: string; nama: string; email: string; jenis: "internal" | "eksternal"; employee_id: string | null; aktif: boolean };
export type Situs = { id: string; nama: string; domain: string; kategori: string | null; mulai: string | null; status: "persiapan" | "aktif" | "nonaktif"; target_artikel: number; ambang_bayar: number | null;
  /** adsense-3.sql; belum dipasang → undefined (dianggap WordPress). */ platform?: Platform };
export type Platform = "wordpress" | "lainnya";
export type Ceklis = Partial<Record<KunciCeklis, boolean>>;
export type Akun = { id: string; kode_akun: string; website_id: string | null; owner_id: string; nama_akun: string | null; tahap: number; diajukan_pada: string | null; checklist: Ceklis; catatan: string | null };
export type AkunFb = { id: string; kode_akun: string; website_id: string | null; owner_id: string | null; batas_bulan: number; ambang_persen: number; aktif: boolean };
export type Plugin = { id: string; nama: string; versi: string | null; pic_id: string | null; tahap: TahapPlugin; tenggat: string | null; blokir: string | null; diubah_pada: string };
export type Tugas = { id: string; bagian: Bagian; terkait_id: string | null; judul: string; pic_id: string | null; status: StatusTugas; mulai: string | null; tenggat: string | null; selesai_pada: string | null };
export type Artikel = { id: string; website_id: string; penulis_id: string; judul: string; status: StatusArtikel; kata: number; orisinal: "belum" | "lolos" | "gagal"; kemiripan: number | null; dikirim_pada: string | null; disetujui_pada: string | null; terbit_pada: string | null; diubah_pada: string;
  wp_post_id?: number | null; wp_url?: string | null };
export type BarisLog = { id: number; waktu: string; pelaku: string; pelaku_nama: string | null; peran: string | null; aksi: string; objek_jenis: string | null; objek_id: string | null; objek_label: string | null; sebelum: Record<string, unknown> | null; sesudah: Record<string, unknown> | null };
export type DataAdsense = { peran: Peran; saya: string | null; hari_ini: string; tim: Tim[]; pemilik: Pemilik[]; situs: Situs[]; akun: Akun[]; fb: AkunFb[]; plugin: Plugin[]; tugas: Tugas[]; artikel: Artikel[]; log: BarisLog[];
  /** Pemakaian anggaran Facebook Ads bulan berjalan per akun (adsense-2.sql, manajer). null = belum tersedia. */
  fb_pakai: Record<string, number> | null;
  /** Situs WordPress yang punya akun aplikasi di Kredensial (adsense-3.sql, manajer & penulis). null = belum tersedia. */
  wp_siap: string[] | null };

export type TahapPlugin = "rencana" | "dikerjakan" | "uji" | "rilis";
export type StatusTugas = "belum" | "dikerjakan" | "selesai";
export type StatusArtikel = "draf" | "menunggu" | "disetujui" | "terbit";
export type Bagian = "plugin" | "akun" | "artikel" | "keuangan" | "umum";
export type KunciCeklis = "privasi" | "tentang" | "kontak" | "konten" | "ads_txt";

export const LABEL_PERAN: Record<Peran, string> = { admin: "Admin", manajer: "Manajer", pengembang: "Pengembang", penulis: "Penulis", pemilik: "Pemilik akun" };
export const PERAN_TIM: PeranTim[] = ["manajer", "pengembang", "penulis", "pemilik"];
export const TAHAP_AKUN = ["Siapkan situs", "Konten minimal", "Ajukan", "Review Google", "Disetujui"] as const;   // tahap 1–5
export const CEKLIS: { kunci: KunciCeklis; label: string }[] = [
  { kunci: "privasi", label: "Halaman privasi" }, { kunci: "tentang", label: "Halaman tentang" }, { kunci: "kontak", label: "Halaman kontak" },
  { kunci: "konten", label: "Konten minimal" }, { kunci: "ads_txt", label: "ads.txt" },
];
export const TAHAP_PLUGIN: { kunci: TahapPlugin; label: string }[] = [
  { kunci: "rencana", label: "Rencana" }, { kunci: "dikerjakan", label: "Dikerjakan" }, { kunci: "uji", label: "Uji" }, { kunci: "rilis", label: "Rilis" },
];
export const STATUS_TUGAS: { kunci: StatusTugas; label: string }[] = [
  { kunci: "belum", label: "Belum mulai" }, { kunci: "dikerjakan", label: "Dikerjakan" }, { kunci: "selesai", label: "Selesai" },
];
export const STATUS_ARTIKEL: { kunci: StatusArtikel; label: string }[] = [
  { kunci: "draf", label: "Draf" }, { kunci: "menunggu", label: "Menunggu persetujuan" }, { kunci: "disetujui", label: "Disetujui" }, { kunci: "terbit", label: "Terbit" },
];
export const LABEL_BAGIAN: Record<Bagian, string> = { plugin: "Plugin", akun: "Akun iklan", artikel: "Artikel", keuangan: "Keuangan", umum: "Umum" };
export const LABEL_STATUS_SITUS: Record<Situs["status"], string> = { persiapan: "Persiapan", aktif: "Aktif", nonaktif: "Nonaktif" };
export const MIN_KATA = 600;
export const HARI_REVIEW_LAMA = 14;
export const HARI_MENUNGGU_LAMA = 2;

// ── Tab per peran (cermin hak di adsense-1.sql & adsense-2.sql) ─────────────────────
export type KunciTab = "ringkasan" | "plugin" | "akun" | "situs" | "artikel" | "keuangan" | "impor" | "kredensial" | "pengingat" | "peran" | "log" | "saya";
export const TAB: { kunci: KunciTab; label: string; peran: Peran[] }[] = [
  { kunci: "ringkasan", label: "Ringkasan", peran: ["admin", "manajer", "pengembang", "penulis"] },
  { kunci: "plugin", label: "Plugin", peran: ["admin", "manajer", "pengembang"] },
  { kunci: "akun", label: "Akun iklan", peran: ["admin", "manajer"] },
  { kunci: "situs", label: "Akun web", peran: ["admin", "manajer"] },
  { kunci: "artikel", label: "Artikel", peran: ["admin", "manajer", "penulis"] },
  { kunci: "keuangan", label: "Keuangan", peran: ["admin", "manajer"] },
  { kunci: "impor", label: "Impor data", peran: ["admin", "manajer"] },
  { kunci: "kredensial", label: "Kredensial", peran: ["admin", "manajer"] },
  { kunci: "pengingat", label: "Pengingat", peran: ["admin", "manajer"] },
  { kunci: "peran", label: "Peran dan akses", peran: ["admin", "manajer"] },
  { kunci: "log", label: "Log aktivitas", peran: ["admin", "manajer"] },
  { kunci: "saya", label: "Akun saya", peran: ["pemilik"] },
];
export const tabUntuk = (p: Peran) => TAB.filter((t) => t.peran.includes(p));
export const adalahManajer = (p: Peran | null | undefined) => p === "admin" || p === "manajer";

// ── Waktu & angka ───────────────────────────────────────────────────────────────────
const BLN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
/** "2026-12-02" → "2 Des 2026"; tahun dihilangkan bila sama dengan `tahunIni`. */
export function tglPendek(iso: string | null | undefined, tahunIni?: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
  if (!m) return "—";
  return `${+m[3]} ${BLN[+m[2] - 1]}${tahunIni && m[1] === tahunIni ? "" : ` ${m[1]}`}`;
}
/** Selisih hari kalender b − a (YYYY-MM-DD). */
export function selisihHari(a: string, b: string): number {
  return Math.round((Date.parse(b.slice(0, 10)) - Date.parse(a.slice(0, 10))) / 864e5);
}
/** Tanggal WIB dari cap waktu ISO. */
export const tanggalWib = (iso: string) => new Date(Date.parse(iso) + 7 * 3_600_000).toISOString().slice(0, 10);
export const rupiah = (n: number | null | undefined) => (n == null ? "—" : `${n < 0 ? "−" : ""}Rp${Math.abs(Math.round(n)).toLocaleString("id-ID")}`);
/** Cap waktu ISO → "2 Des 2026 · 14.05" (WIB). */
export function waktuWib(iso: string): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "—";
  const w = new Date(t + 7 * 3_600_000).toISOString();
  return `${tglPendek(w.slice(0, 10))} · ${w.slice(11, 13)}.${w.slice(14, 16)}`;
}

const nilaiLog = (v: unknown): string => {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "boolean") return v ? "ya" : "tidak";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
};
/** Perubahan di log dalam satu baris: "status: menunggu → disetujui; kata: 540 → 1120". Buat/hapus: isi baru/lama saja. */
export function ringkasPerubahan(sebelum: Record<string, unknown> | null, sesudah: Record<string, unknown> | null): string {
  if (!sebelum && !sesudah) return "—";
  if (!sebelum) return Object.entries(sesudah!).filter(([, v]) => v !== null && v !== "").map(([k, v]) => `${k}: ${nilaiLog(v)}`).join("; ") || "—";
  if (!sesudah) return `dihapus (${Object.entries(sebelum).map(([k, v]) => `${k}: ${nilaiLog(v)}`).join("; ")})`;
  const kunci = Array.from(new Set([...Object.keys(sebelum), ...Object.keys(sesudah)]));
  const beda = kunci.filter((k) => JSON.stringify(sebelum[k] ?? null) !== JSON.stringify(sesudah[k] ?? null));
  return beda.map((k) => `${k}: ${nilaiLog(sebelum[k])} → ${nilaiLog(sesudah[k])}`).join("; ") || "tidak ada perubahan";
}

export type InfoTenggat = { teks: string; warna: "merah" | "kuning" | "abu" | "hijau" };
export function infoTenggat(tenggat: string | null, hariIni: string, selesai = false): InfoTenggat | null {
  if (selesai) return { teks: "Selesai", warna: "hijau" };
  if (!tenggat) return null;
  const d = selisihHari(hariIni, tenggat);
  if (d < 0) return { teks: `Lewat ${-d} hari`, warna: "merah" };
  if (d === 0) return { teks: "Hari ini", warna: "kuning" };
  if (d === 1) return { teks: "Besok", warna: "kuning" };
  return { teks: tglPendek(tenggat, hariIni.slice(0, 4)), warna: "abu" };
}

// ── Aturan tampilan ─────────────────────────────────────────────────────────────────
export const jumlahCeklis = (c: Ceklis | null | undefined) => CEKLIS.filter((x) => c?.[x.kunci] === true).length;
export const namaTim = (tim: Tim[], id: string | null | undefined) => (id ? tim.find((t) => t.id === id)?.nama || "Bukan anggota tim" : "—");
export const artikelAktif = (artikel: Artikel[], penulis: string) => artikel.filter((a) => a.penulis_id === penulis && a.status !== "terbit").length;

/** Pesan bila artikel belum boleh terbit (cermin trigger adsense__cek_artikel); null bila boleh. */
export function alasanBelumTerbit(a: Pick<Artikel, "orisinal" | "kata">): string | null {
  if (a.orisinal !== "lolos") return "Artikel belum lolos orisinalitas";
  if (a.kata < MIN_KATA) return `Artikel kurang dari ${MIN_KATA} kata`;
  return null;
}

/** Pesan bila tahap akun belum boleh dinaikkan ke Ajukan (cermin trigger adsense__cek_akun); null bila boleh. */
export function alasanBelumAjukan(c: Ceklis | null | undefined): string | null {
  const n = jumlahCeklis(c);
  return n < 5 ? `Checklist belum lengkap: ${n} dari 5` : null;
}

/** Tugas yang tampil di papan untuk peran ini (cermin filter adsense_muat). */
export function tugasTerlihat(t: Tugas, p: Peran): boolean {
  if (adalahManajer(p)) return true;
  if (p === "pengembang") return t.bagian === "plugin";
  if (p === "penulis") return t.bagian === "artikel";
  return false;
}

/** Status anggaran Facebook Ads (cermin adsense__antrean): melewati bila pakai > batas, mendekati bila pakai ≥ ambang% batas. */
export type StatusAnggaran = { tingkat: "normal" | "mendekati" | "melewati"; persen: number } | null;
export function statusAnggaran(pakai: number | null | undefined, batas: number, ambang: number): StatusAnggaran {
  if (pakai == null || !(batas > 0)) return null;
  const persen = Math.round((pakai * 100) / batas);
  if (pakai > batas) return { tingkat: "melewati", persen };
  if (pakai * 100 >= batas * ambang) return { tingkat: "mendekati", persen };
  return { tingkat: "normal", persen };
}

export type Hambatan = { jenis: "tenggat" | "blokir" | "review" | "artikel" | "anggaran"; teks: string };
/** Hambatan untuk Ringkasan (tahap 2: anggaran Facebook Ads mendekati/melewati batas). */
export function hitungHambatan(d: Pick<DataAdsense, "peran" | "hari_ini" | "tim" | "situs" | "akun" | "plugin" | "tugas" | "artikel"> & { fb?: AkunFb[]; fb_pakai?: Record<string, number> | null }): Hambatan[] {
  const h: Hambatan[] = [];
  const man = adalahManajer(d.peran);
  for (const t of d.tugas) {
    if (t.status !== "selesai" && t.tenggat && selisihHari(d.hari_ini, t.tenggat) < 0 && tugasTerlihat(t, d.peran)) {
      h.push({ jenis: "tenggat", teks: `${t.judul} (${namaTim(d.tim, t.pic_id)}) lewat ${-selisihHari(d.hari_ini, t.tenggat)} hari` });
    }
  }
  if (man || d.peran === "pengembang") for (const p of d.plugin) if (p.blokir && p.tahap !== "rilis") h.push({ jenis: "blokir", teks: `${p.nama}: ${p.blokir}` });
  if (man) {
    for (const a of d.akun) {
      if (a.tahap === 4 && a.diajukan_pada && selisihHari(a.diajukan_pada, d.hari_ini) > HARI_REVIEW_LAMA) {
        h.push({ jenis: "review", teks: `${a.kode_akun} menunggu review Google ${selisihHari(a.diajukan_pada, d.hari_ini)} hari` });
      }
    }
  }
  if (man || d.peran === "penulis") {
    for (const r of d.artikel) {
      if (r.status === "menunggu" && r.dikirim_pada && selisihHari(tanggalWib(r.dikirim_pada), d.hari_ini) >= HARI_MENUNGGU_LAMA) {
        h.push({ jenis: "artikel", teks: `“${r.judul}” menunggu persetujuan ${selisihHari(tanggalWib(r.dikirim_pada), d.hari_ini)} hari` });
      }
    }
  }
  if (man && d.fb_pakai) {
    for (const f of d.fb || []) {
      const s = f.aktif ? statusAnggaran(d.fb_pakai[f.id] ?? 0, f.batas_bulan, f.ambang_persen) : null;
      if (s && s.tingkat !== "normal") h.push({ jenis: "anggaran", teks: `Anggaran ${f.kode_akun} ${s.tingkat === "melewati" ? "melewati batas" : "mendekati ambang"}: ${s.persen}% dari batas bulan ini` });
    }
  }
  const urut: Hambatan["jenis"][] = ["tenggat", "blokir", "anggaran", "review", "artikel"];
  return h.sort((a, b) => urut.indexOf(a.jenis) - urut.indexOf(b.jenis));
}

/** Artikel terbit per situs (untuk progres terhadap target). */
export function terbitPerSitus(artikel: Artikel[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const a of artikel) if (a.status === "terbit") m.set(a.website_id, (m.get(a.website_id) || 0) + 1);
  return m;
}

/** Cara terbit artikel (adsense-3.sql): WordPress bila situs memakai WordPress dan punya akun aplikasi; selain itu manual. */
export function caraTerbit(a: Pick<Artikel, "website_id">, d: Pick<DataAdsense, "situs" | "wp_siap">): "wordpress" | "manual" {
  const s = d.situs.find((x) => x.id === a.website_id);
  return (s?.platform ?? "wordpress") === "wordpress" && !!d.wp_siap?.includes(a.website_id) ? "wordpress" : "manual";
}
/** Boleh menerbitkan (keputusan PRD no. 7): manajer/admin, atau penulis untuk artikelnya sendiri; selalu setelah disetujui. */
export const bolehTerbit = (a: Pick<Artikel, "status" | "penulis_id">, d: Pick<DataAdsense, "peran" | "saya">) =>
  a.status === "disetujui" && (adalahManajer(d.peran) || (d.peran === "penulis" && a.penulis_id === d.saya));

/** "https://www.Contoh.com/abc" → "contoh.com" (cermin normalisasi di adsense_simpan_situs). */
export const normalDomain = (s: string) => String(s || "").trim().toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/\/.*$/, "");

// ── Pemanggil RPC ───────────────────────────────────────────────────────────────────
export type Hasil<T = any> = { ok: true; data: T } | { ok: false; pesan: string; kode?: string; terlarang?: boolean };
export const RPC_TIDAK_ADA = (e: any) => e?.code === "PGRST202" || e?.code === "42883" || /could not find the function|does not exist/i.test(String(e?.message || ""));
export const pesanGalat = (e: any): string => String(e?.message || "Gagal menyimpan.").replace(/^.*?ERROR:\s*/, "");

export async function panggil<T = any>(sb: any, nama: string, args?: Record<string, unknown>): Promise<Hasil<T>> {
  try {
    const { data, error } = await sb.rpc(nama, args || {});
    if (error) return { ok: false, pesan: pesanGalat(error), kode: error.code, terlarang: error.code === "42501" };
    return { ok: true, data: data as T };
  } catch (e: any) {
    return { ok: false, pesan: pesanGalat(e) };
  }
}

/** Peran akun yang login. null = tanpa akses ATAU SQL belum dipasang (menu tidak tampil). */
export async function bacaPeran(sb: any): Promise<Peran | null> {
  try {
    const { data, error } = await sb.rpc("adsense_peran_saya");
    if (error) return null;
    return (["admin", "manajer", "pengembang", "penulis", "pemilik"] as const).includes(data) ? (data as Peran) : null;
  } catch {
    return null;
  }
}

export type HasilMuat = { status: "ok"; data: DataAdsense } | { status: "belum_dipasang" } | { status: "tanpa_akses" } | { status: "galat"; pesan: string };
export async function muatAdsense(sb: any): Promise<HasilMuat> {
  try {
    const { data, error } = await sb.rpc("adsense_muat");
    if (error) {
      if (RPC_TIDAK_ADA(error)) return { status: "belum_dipasang" };
      if (error.code === "42501") return { status: "tanpa_akses" };
      return { status: "galat", pesan: pesanGalat(error) };
    }
    const d = normalData(data);
    // Tahap 2 & 3 (bila dipasang): pemakaian anggaran FB bulan ini (manajer), situs siap terbit WordPress (manajer & penulis).
    const man = adalahManajer(d.peran);
    const [p, w] = await Promise.all([
      man ? panggil<any>(sb, "adsense_pakai_fb") : Promise.resolve(null),
      man || d.peran === "penulis" ? panggil<any>(sb, "adsense_wp_siap") : Promise.resolve(null),
    ]);
    if (p?.ok && p.data?.pakai && typeof p.data.pakai === "object") d.fb_pakai = Object.fromEntries(Object.entries(p.data.pakai).map(([k, v]) => [k, Number(v) || 0]));
    if (w?.ok && Array.isArray(w.data)) d.wp_siap = w.data.map(String);
    return { status: "ok", data: d };
  } catch (e: any) {
    return { status: "galat", pesan: pesanGalat(e) };
  }
}

/** Isi bawaan untuk kolom yang kosong agar tampilan tidak pernah memegang undefined. */
export function normalData(raw: any): DataAdsense {
  const arr = (x: any) => (Array.isArray(x) ? x : []);
  return {
    peran: raw?.peran, saya: raw?.saya ?? null, hari_ini: String(raw?.hari_ini || new Date().toISOString().slice(0, 10)),
    tim: arr(raw?.tim), pemilik: arr(raw?.pemilik), situs: arr(raw?.situs),
    akun: arr(raw?.akun).map((a: any) => ({ ...a, checklist: a?.checklist && typeof a.checklist === "object" ? a.checklist : {} })),
    fb: arr(raw?.fb), plugin: arr(raw?.plugin), tugas: arr(raw?.tugas), artikel: arr(raw?.artikel), log: arr(raw?.log),
    fb_pakai: raw?.fb_pakai && typeof raw.fb_pakai === "object" ? raw.fb_pakai : null,
    wp_siap: Array.isArray(raw?.wp_siap) ? raw.wp_siap.map(String) : null,
  };
}

// Akses AdSense satu karyawan (bagian Edit karyawan, hanya akun @invisual.studio).
export type AksesKaryawan = { status: "ok"; peran: PeranTim | null; kapasitas: number | null; artikel_aktif: number } | { status: "sembunyi" };
export async function bacaAksesKaryawan(sb: any, idKaryawan: string): Promise<AksesKaryawan> {
  const r = await panggil<any>(sb, "adsense_akses_karyawan", { p_employee_id: idKaryawan });
  if (!r.ok) return { status: "sembunyi" };   // SQL belum dipasang atau bukan admin → bagian tidak tampil
  return { status: "ok", peran: r.data?.peran ?? null, kapasitas: r.data?.kapasitas ?? null, artikel_aktif: Number(r.data?.artikel_aktif) || 0 };
}
export const aturAkses = (sb: any, idKaryawan: string, peran: PeranTim | null, kapasitas: number | null) =>
  panggil(sb, "adsense_atur_akses", { p_employee_id: idKaryawan, p_peran: peran || "", p_kapasitas: peran === "penulis" ? kapasitas : null });
