// src/lib/management/bankIde.ts
// Bank Ide Studio Project — status, label, aturan tombol, hitungan hari kerja, agenda, laporan & CSV.
// CERMIN aturan RPC bi_* di bank-ide.sql: penegakan sebenarnya di database; berkas ini hanya untuk
// menampilkan tombol yang sah, menghitung tenggat/tanda terlambat, dan menyusun laporan.
// Murni (tanpa alias @/) agar bisa diuji dengan node --experimental-strip-types.
import type { PetaLibur } from "../hariLibur";
import type { PeranManagement } from "./akses";
import { JAM_MULAI, JAM_SELESAI, adalahHariKerja, instanWib, isoWib, rapatBerikutnya, tambahHariIso } from "./hariKerja";

// ── Tipe ─────────────────────────────────────────────────────────────────────────────
export type StatusIde = "masuk" | "ditinjau" | "prioritas" | "ditugaskan" | "dikerjakan" | "dijeda" | "menunggu_qc" | "revisi"
  | "selesai" | "dipublikasikan" | "dirilis" | "arsip" | "ditolak" | "digabung";
export type PeranBi = PeranManagement | "anggota_service";
export type Sumber = "produk_laris" | "dicari_pembeli" | "tren_konten" | "lainnya";
export type JenisKarya = "template_canva" | "template_adobe_express" | "ilustrasi" | "mockup" | "portofolio" | "lainnya";
export type Platform = "canva" | "adobe_express" | "marketplace_lain" | "behance" | "dribbble" | "instagram" | "tiktok";
export type Usaha = "S" | "M" | "L";
export type Bukti = { jenis: "tautan" | "angka" | "catatan" | "gambar"; label: string; nilai: string };
export type DivisiBi = "sosmed" | "service" | "marketplace";

export type Ide = {
  id: string; nomor: string; contoh: boolean; judul: string; ringkasan: string; sumber: Sumber;
  pengaju_uid: string | null; pengaju_email: string; pengaju_nama: string; pengaju_peran: string; divisi_pengaju: DivisiBi;
  jenis: JenisKarya; platform: Platform[]; bukti: Bukti[]; usaha: Usaha; tenggat_musiman: string | null; tenggat_musiman_ket: string | null;
  dampak: number | null; keyakinan: number | null; status: StatusIde; status_sebelum: string | null; ditinjau_pada: string | null;
  alasan_tolak: string | null; digabung_ke: string | null; induk_id: string | null;
  minggu_rapat: string | null; urutan: number | null; alokasi: string | null; catatan_pm: string | null; diprioritaskan_pada: string | null;
  pic_id: string | null; pic_nama: string | null; brief: string | null; ditugaskan_pada: string | null; ditugaskan_oleh: string | null;
  mulai_pada: string | null; target_selesai: string | null; progres: number; progres_catatan: string | null; hasil_tautan: string | null;
  minta_ambil_id: string | null; minta_ambil_nama: string | null; minta_ambil_pada: string | null;
  qc_putaran: number; qc_diajukan_pada: string | null; qc_tenggat: string | null; qc_penguji: string | null;
  qc_hasil: "lolos" | "revisi" | null; qc_catatan: string | null; qc_diputus_pada: string | null;
  url_behance: string | null; url_dribbble: string | null; diserahkan_sosmed_pada: string | null; jadwal_tayang: string | null;
  mp_platform: string | null; mp_rilis: string | null; mp_tautan: string | null; mp_penjualan_7h: number | null;
  mp_pendapatan_7h: number | null; mp_rating: number | null; mp_review: string | null;
  selesai_pada: string | null; dipublikasikan_pada: string | null; dirilis_pada: string | null; diarsipkan_pada: string | null;
  dibuat_pada: string; diubah_pada: string; versi: number;
};
export type Riwayat = { id: number; ide_id: string; pada: string; oleh_email: string; oleh_nama: string; aksi: string;
  dari_status: StatusIde | null; ke_status: StatusIde | null; pic_id: string | null; perubahan: Record<string, [unknown, unknown]>; catatan: string | null };
export type Jeda = { id: string; ide_id: string; mulai: string; selesai: string | null; alasan: "klien_masuk" | "lainnya"; kode_kartu: string | null; catatan: string | null; oleh: string; dilanjutkan_oleh: string | null };
export type Qc = { id: string; ide_id: string; putaran: number; diajukan_pada: string; diajukan_oleh: string; tenggat: string; penguji: string;
  hasil: "lolos" | "revisi" | null; catatan: string | null; diputus_pada: string | null; diputus_oleh: string | null };
export type Komentar = { id: string; ide_id: string; oleh_email: string; oleh_nama: string; isi: string; pada: string };
export type AnggotaBi = { id_karyawan: string; nama: string; aktif: boolean };
export type Klien = { id: string; id_karyawan: string; mulai: string; selesai: string | null; kode_kartu: string | null; catatan: string | null; batal: boolean; dicatat_oleh: string; dicatat_pada: string };
export type Rapat = { tanggal: string; digeser: boolean; ide: string[]; urutan_antrean: string[]; dikunci_pada: string; dikunci_oleh: string };
export type StatusKap = "klien" | "studio" | "kosong" | "cuti" | "libur";
export type BarisKap = { id_karyawan: string; nama: string; tanggal: string; status: StatusKap; ide: string | null; kode_kartu: string | null };
export type Pengaturan = {
  penguji_qc: PeranManagement; pengunggah_behance: string; pengunggah_dribbble: string;
  anggota_boleh_ambil: boolean; skor_bantu: boolean; batas_jeda_hari: number;
};
export const PENGATURAN_BAWAAN: Pengaturan = {
  penguji_qc: "leader_marketplace", pengunggah_behance: "belum", pengunggah_dribbble: "belum",
  anggota_boleh_ambil: true, skor_bantu: true, batas_jeda_hari: 5,
};
/** Baris bi_pengaturan → Pengaturan (nilai tak dikenal → bawaan). */
export function bacaPengaturan(baris: { kunci: string; nilai: string }[] | null | undefined): Pengaturan {
  const m = new Map((baris || []).map((b) => [b.kunci, String(b.nilai ?? "").trim()]));
  const jeda = Number(m.get("batas_jeda_hari"));
  return {
    penguji_qc: (m.get("penguji_qc") as PeranManagement) || PENGATURAN_BAWAAN.penguji_qc,
    pengunggah_behance: m.get("pengunggah_behance") || "belum",
    pengunggah_dribbble: m.get("pengunggah_dribbble") || "belum",
    anggota_boleh_ambil: m.has("anggota_boleh_ambil") ? m.get("anggota_boleh_ambil") === "true" : true,
    skor_bantu: m.has("skor_bantu") ? m.get("skor_bantu") === "true" : true,
    batas_jeda_hari: Number.isInteger(jeda) && jeda >= 1 && jeda <= 60 ? jeda : 5,
  };
}

// ── Label ────────────────────────────────────────────────────────────────────────────
/** Urutan kolom Papan (siklus hidup), lalu cabang. */
export const URUTAN_STATUS: StatusIde[] = ["masuk", "ditinjau", "prioritas", "ditugaskan", "dikerjakan", "dijeda", "menunggu_qc", "revisi",
  "selesai", "dipublikasikan", "dirilis", "arsip", "ditolak", "digabung"];
export const LABEL_STATUS_IDE: Record<StatusIde, string> = {
  masuk: "Masuk", ditinjau: "Ditinjau PM", prioritas: "Prioritas minggu ini", ditugaskan: "Ditugaskan", dikerjakan: "Dikerjakan",
  dijeda: "Dijeda", menunggu_qc: "Menunggu QC", revisi: "Revisi", selesai: "Selesai", dipublikasikan: "Dipublikasikan",
  dirilis: "Dirilis", arsip: "Arsip", ditolak: "Ditolak", digabung: "Digabung",
};
export const WARNA_STATUS_IDE: Record<StatusIde, "abu" | "hijau" | "kuning" | "merah" | "biru" | "ungu"> = {
  masuk: "abu", ditinjau: "biru", prioritas: "ungu", ditugaskan: "biru", dikerjakan: "biru", dijeda: "kuning", menunggu_qc: "kuning",
  revisi: "merah", selesai: "hijau", dipublikasikan: "hijau", dirilis: "hijau", arsip: "abu", ditolak: "merah", digabung: "abu",
};
export const LABEL_SUMBER: Record<Sumber, string> = {
  produk_laris: "Data produk laris", dicari_pembeli: "Dicari pembeli", tren_konten: "Tren konten", lainnya: "Lainnya",
};
export const LABEL_JENIS_KARYA: Record<JenisKarya, string> = {
  template_canva: "Template Canva", template_adobe_express: "Template Adobe Express", ilustrasi: "Ilustrasi",
  mockup: "Mockup", portofolio: "Karya portofolio", lainnya: "Lainnya",
};
export const LABEL_PLATFORM: Record<Platform, string> = {
  canva: "Canva", adobe_express: "Adobe Express", marketplace_lain: "Marketplace lain", behance: "Behance",
  dribbble: "Dribbble", instagram: "Instagram", tiktok: "TikTok",
};
export const LABEL_USAHA: Record<Usaha, string> = { S: "S · ≤ 2 hari kerja", M: "M · 3–5 hari kerja", L: "L · > 5 hari kerja" };
export const BOBOT_USAHA: Record<Usaha, number> = { S: 1, M: 2, L: 3 };
/** Usulan target selesai (hari kerja) saat menugaskan — hanya isian awal, bisa diubah Leader Service. */
export const HARI_USAHA: Record<Usaha, number | null> = { S: 2, M: 5, L: null };
export const LABEL_DIVISI_BI: Record<DivisiBi, string> = { sosmed: "Marketing Sosmed", service: "Service", marketplace: "Marketplace" };
export const LABEL_STATUS_KAP: Record<StatusKap, string> = { klien: "Proyek klien", studio: "Studio project", kosong: "Kosong", cuti: "Cuti/izin", libur: "Libur" };
export const LABEL_PERAN_BI: Record<string, string> = {
  leader_marketplace: "Leader Marketplace", leader_sosmed: "Leader Sosmed", leader_service: "Leader Service", pm: "PM",
  studio_manager: "Studio Manager", hr: "HR", owner: "Owner", anggota_service: "Anggota Service", pic: "PIC (anggota yang mengerjakan)", belum: "Belum ditetapkan",
};
export const LABEL_AKSI: Record<string, string> = {
  ajukan: "Diajukan", sunting: "Disunting", tinjau: "Ditinjau PM", tolak: "Ditolak", gabung: "Digabung", skor: "Skor bantu diisi",
  arsipkan: "Diarsipkan", pulihkan: "Dipulihkan dari arsip", minta_ambil: "Anggota mengajukan ambil", batal_ambil: "Permintaan ambil dibatalkan",
  tolak_ambil: "Permintaan ambil ditolak", tugaskan: "Ditugaskan", setujui_ambil: "Permintaan ambil disetujui", batal_tugas: "Penugasan dibatalkan",
  jeda: "Dijeda", lanjut: "Dilanjutkan", mulai: "Mulai dikerjakan", progres: "Progres diperbarui", kirim_qc: "Dikirim ke QC",
  qc_lolos: "QC lolos", qc_revisi: "QC: revisi", catat_publikasi: "Publikasi dicatat", publikasikan: "Dipublikasikan",
  rilis: "Dirilis di marketplace", penjualan: "Data penjualan diisi", tetapkan_prioritas: "Ditetapkan prioritas", keluar_prioritas: "Keluar dari prioritas",
};

// ── Waktu & hari kerja (CERMIN bi_tambah_hari_kerja / bi_tenggat_qc) ───────────────────
const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const BLN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
/** "2026-12-14" → "Sen, 14 Des 2026". */
export function tglBi(iso: string | null | undefined): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return "—";
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  return `${HARI[d.getUTCDay()]}, ${d.getUTCDate()} ${BLN[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
/** Instan → "Sen, 14 Des 2026 10.30" (WIB). */
export function waktuBi(t: string | Date | null | undefined): string {
  if (!t) return "—";
  const d = typeof t === "string" ? new Date(t) : t;
  if (Number.isNaN(d.getTime())) return "—";
  const w = new Date(d.getTime() + 7 * 3_600_000);
  return `${tglBi(isoWib(d))} ${String(w.getUTCHours()).padStart(2, "0")}.${String(w.getUTCMinutes()).padStart(2, "0")}`;
}
/** Tambah n hari kerja sesudah `iso` (iso sendiri tidak dihitung). */
export function tambahHariKerja(iso: string, n: number, peta?: PetaLibur | null): string {
  if (n <= 0) return iso;
  let d = iso, k = 0;
  for (let i = 0; i < 800; i++) {
    d = tambahHariIso(d, 1);
    if (adalahHariKerja(d, peta) && ++k >= n) return d;
  }
  throw new Error("tambahHariKerja: melewati 800 hari");
}
/** Tenggat QC = 2 hari kerja setelah tanggal (WIB) diajukan. */
export const tenggatQc = (diajukan: Date, peta?: PetaLibur | null): string => tambahHariKerja(isoWib(diajukan), 2, peta);
/** Jumlah hari kerja d dengan dari < d ≤ sampai. */
export function hariKerjaAntara(dariIso: string, sampaiIso: string, peta?: PetaLibur | null): number {
  let n = 0;
  for (let d = tambahHariIso(dariIso, 1), i = 0; d <= sampaiIso && i < 2000; d = tambahHariIso(d, 1), i++) if (adalahHariKerja(d, peta)) n++;
  return n;
}
/** Jam kerja (09.00–18.00 WIB, hari kerja) di antara dua instan. */
export function jamKerjaAntara(a: Date, b: Date, peta?: PetaLibur | null): number {
  if (b.getTime() <= a.getTime()) return 0;
  let ms = 0;
  for (let d = isoWib(a), i = 0; d <= isoWib(b) && i < 2000; d = tambahHariIso(d, 1), i++) {
    if (!adalahHariKerja(d, peta)) continue;
    const buka = Math.max(instanWib(d, JAM_MULAI).getTime(), a.getTime());
    const tutup = Math.min(instanWib(d, JAM_SELESAI).getTime(), b.getTime());
    if (tutup > buka) ms += tutup - buka;
  }
  return ms / 3_600_000;
}
/** Minggu Senin–Jumat yang memuat `iso`: hari kerja terakhir & tenggat 18.00 WIB (null bila seminggu libur). */
export function mingguKerja(iso: string, peta?: PetaLibur | null): { senin: string; jumat: string; akhir: string | null; tenggat: Date | null } {
  const hari = new Date(`${iso}T00:00:00Z`).getUTCDay();
  const senin = tambahHariIso(iso, -((hari + 6) % 7));
  const jumat = tambahHariIso(senin, 4);
  let akhir: string | null = null;
  for (let i = 4; i >= 0; i--) { const d = tambahHariIso(senin, i); if (adalahHariKerja(d, peta)) { akhir = d; break; } }
  return { senin, jumat, akhir, tenggat: akhir ? instanWib(akhir, JAM_SELESAI) : null };
}
/** Rapat mingguan berikutnya dari `sekarang` (rapat hari ini dianggap lewat 1 jam setelah dimulai). */
export function rapatBerikut(sekarang: Date, hariRapat: number, jamRapat: number, peta?: PetaLibur | null): { tanggal: string; digeser: boolean } {
  const hari = isoWib(sekarang);
  let tanggal = rapatBerikutnya(hari, hariRapat, peta);
  if (tanggal === hari && sekarang.getTime() >= instanWib(hari, jamRapat + 1).getTime()) tanggal = rapatBerikutnya(tambahHariIso(hari, 1), hariRapat, peta);
  return { tanggal, digeser: new Date(`${tanggal}T00:00:00Z`).getUTCDay() !== hariRapat % 7 };
}
/** Rapat yang prioritasnya dikunci di layar Antrean: rapat hari ini bila hari ini hari rapat, selain itu rapat berikutnya. */
export function rapatPrioritas(sekarang: Date, hariRapat: number, peta?: PetaLibur | null): { tanggal: string; digeser: boolean } {
  const tanggal = rapatBerikutnya(isoWib(sekarang), hariRapat, peta);
  return { tanggal, digeser: new Date(`${tanggal}T00:00:00Z`).getUTCDay() !== hariRapat % 7 };
}

// ── Aturan per ide ───────────────────────────────────────────────────────────────────
export const STATUS_PENGERJAAN: StatusIde[] = ["ditugaskan", "dikerjakan", "revisi"];
const STATUS_AKHIR: StatusIde[] = ["selesai", "dipublikasikan", "dirilis", "arsip", "ditolak", "digabung"];
/** Skor bantu = Dampak × Keyakinan ÷ Usaha (S=1, M=2, L=3). null bila belum diisi. */
export function skorBantu(i: Pick<Ide, "dampak" | "keyakinan" | "usaha">): number | null {
  if (!i.dampak || !i.keyakinan) return null;
  return Math.round((i.dampak * i.keyakinan / BOBOT_USAHA[i.usaha]) * 10) / 10;
}
export const teksSkor = (n: number | null): string => (n == null ? "—" : n.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 }));

/** QC terlambat: masih Menunggu QC dan hari ini (WIB) sudah melewati tanggal tenggat. */
export const qcTerlambat = (i: Pick<Ide, "status" | "qc_tenggat">, hariIso: string): boolean =>
  i.status === "menunggu_qc" && !!i.qc_tenggat && hariIso > i.qc_tenggat;

/** Tenggat terdekat yang relevan untuk kartu + tanda terlambat. */
export function tenggatTerdekat(i: Ide, hariIso: string): { tanggal: string; label: string; terlambat: boolean } | null {
  const calon: { tanggal: string; label: string }[] = [];
  if (i.status === "menunggu_qc" && i.qc_tenggat) calon.push({ tanggal: i.qc_tenggat, label: "QC" });
  if (STATUS_PENGERJAAN.includes(i.status) && i.target_selesai) calon.push({ tanggal: i.target_selesai, label: "Target" });
  if (!STATUS_AKHIR.includes(i.status) && i.tenggat_musiman) calon.push({ tanggal: i.tenggat_musiman, label: "Musiman" });
  if (!calon.length) return null;
  calon.sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  return { ...calon[0], terlambat: calon[0].tanggal < hariIso };
}

/** Jeda yang masih terbuka & lamanya dalam hari kerja. */
export function jedaTerbuka(jeda: Jeda[], ideId: string): Jeda | null {
  return jeda.filter((j) => j.ide_id === ideId && !j.selesai).sort((a, b) => b.mulai.localeCompare(a.mulai))[0] || null;
}
export const lamaJeda = (j: Jeda, sekarang: Date, peta?: PetaLibur | null): number => hariKerjaAntara(isoWib(new Date(j.mulai)), isoWib(sekarang), peta);

/** Waktu kerja (jam kerja) ide: jumlah selang berstatus Dikerjakan/Revisi; selang Dijeda tidak dihitung. */
export function jamKerjaIde(riwayat: Riwayat[], ideId: string, sekarang: Date, peta?: PetaLibur | null): number {
  const seg = riwayat.filter((r) => r.ide_id === ideId && r.ke_status).sort((a, b) => a.pada.localeCompare(b.pada) || a.id - b.id);
  let jam = 0;
  for (let k = 0; k < seg.length; k++) {
    if (seg[k].ke_status !== "dikerjakan" && seg[k].ke_status !== "revisi") continue;
    const akhir = k + 1 < seg.length ? new Date(seg[k + 1].pada) : sekarang;
    jam += jamKerjaAntara(new Date(seg[k].pada), akhir, peta);
  }
  return jam;
}
/** Waktu siklus Masuk → Selesai dalam hari kerja (desimal). null bila belum selesai. */
export function siklusHariKerja(i: Pick<Ide, "dibuat_pada" | "selesai_pada">, peta?: PetaLibur | null): number | null {
  if (!i.selesai_pada) return null;
  return Math.round((jamKerjaAntara(new Date(i.dibuat_pada), new Date(i.selesai_pada), peta) / (JAM_SELESAI - JAM_MULAI)) * 10) / 10;
}

export type KonteksAksi = { peran: PeranBi[]; idkSaya: string | null; uidSaya: string | null; pengaturan: Pengaturan };
/** Aksi yang boleh ditampilkan untuk satu ide (CERMIN cek peran + status di bi_aksi / bi_sunting). */
export function aksiTersedia(i: Ide, k: KonteksAksi): string[] {
  const p = new Set(k.peran);
  const pm = p.has("pm"), ls = p.has("leader_service"), sos = p.has("leader_sosmed"), lmp = p.has("leader_marketplace");
  const anggota = p.has("anggota_service");
  const pic = !!i.pic_id && i.pic_id === k.idkSaya;
  const leader = lmp || sos || ls;
  const terbit = pm || ls || sos || pic;
  const a: string[] = [];
  const s = i.status;
  if (["masuk", "ditinjau"].includes(s) && (pm || (leader && !!k.uidSaya && i.pengaju_uid === k.uidSaya))) a.push("sunting");
  if (s === "masuk" && pm) a.push("tinjau");
  if (["masuk", "ditinjau", "prioritas"].includes(s) && pm) a.push("skor", "tolak", "gabung");
  if (s === "prioritas") {
    if (anggota && k.pengaturan.anggota_boleh_ambil && !i.minta_ambil_id) a.push("minta_ambil");
    if (i.minta_ambil_id && ((anggota && i.minta_ambil_id === k.idkSaya) || ls)) a.push("batal_ambil");
    if (ls) a.push("tugaskan");
  }
  if (s === "ditugaskan" && ls) a.push("batal_tugas");
  if (s === "ditugaskan" && (pic || ls)) a.push("mulai");
  if (["ditugaskan", "dikerjakan", "revisi", "dijeda"].includes(s) && (pic || ls)) a.push("progres");
  if (["dikerjakan", "revisi"].includes(s) && (pic || ls)) a.push("kirim_qc");
  if (["ditugaskan", "dikerjakan", "revisi"].includes(s) && ls) a.push("jeda");
  if (s === "dijeda" && ls) a.push("lanjut");
  if (s === "menunggu_qc" && p.has(k.pengaturan.penguji_qc)) a.push("qc_lolos", "qc_revisi");
  if (["selesai", "dipublikasikan", "dirilis"].includes(s) && (terbit || pm || boleUnggah(k, pic))) a.push("catat_publikasi");
  if (s === "selesai" && (terbit || p.has(k.pengaturan.penguji_qc))) a.push("publikasikan");
  if (s === "dipublikasikan" && lmp) a.push("rilis");
  if ((s === "dirilis" || (s === "arsip" && i.status_sebelum === "dirilis")) && lmp) a.push("penjualan");
  if (["masuk", "ditinjau", "prioritas", "selesai", "dipublikasikan", "dirilis", "ditolak", "digabung"].includes(s) && pm) a.push("arsipkan");
  if (s === "arsip" && pm) a.push("pulihkan");
  return a;
}
function boleUnggah(k: KonteksAksi, pic: boolean): boolean {
  const cocok = (v: string) => v === "belum" ? false : v === "pic" ? pic : k.peran.includes(v as PeranBi);
  return cocok(k.pengaturan.pengunggah_behance) || cocok(k.pengaturan.pengunggah_dribbble);
}

// ── Ide mirip (cegah ide kembar) ─────────────────────────────────────────────────────
const KATA_UMUM = new Set(["untuk", "dan", "di", "yang", "ke", "dari", "dengan", "atau", "the", "for", "of", "set", "versi", "ide"]);
// Kata jenis/platform yang ada di hampir semua judul ("Template … untuk Canva") — tidak dipakai menilai kemiripan isi.
const KATA_GENERIK = new Set(["template", "canva", "adobe", "express", "desain", "design", "ilustrasi", "mockup", "konten", "instagram", "tiktok"]);
const kataDari = (t: string) => t.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => w.length > 1 && !KATA_UMUM.has(w));
function bigram(t: string): string[] {
  const s = ` ${t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;
  const out: string[] = [];
  for (let i = 0; i < s.length - 1; i++) out.push(s.slice(i, i + 2));
  return out;
}
function dice(a: string, b: string): number {
  const x = bigram(a), y = bigram(b);
  if (x.length < 3 || y.length < 3) return 0;
  const sisa = new Map<string, number>();
  for (const g of y) sisa.set(g, (sisa.get(g) || 0) + 1);
  let sama = 0;
  for (const g of x) { const n = sisa.get(g) || 0; if (n > 0) { sama++; sisa.set(g, n - 1); } }
  return (2 * sama) / (x.length + y.length);
}
const kataSama = (w: string, x: string) => w === x || (w.length >= 4 && x.length >= 4 && (x.includes(w) || w.includes(x)));
/** Kemiripan judul 0–1 dari kata bermakna (tanpa kata jenis/platform umum): maksimum dari kemiripan huruf (Dice) dan
 *  porsi kata ketikan yang ada di judul lain. Bila ketikan hanya berisi kata umum, dipakai kemiripan huruf apa adanya (diredam). */
export function kemiripan(ketik: string, judul: string): number {
  const semua = kataDari(ketik), q = semua.filter((w) => !KATA_GENERIK.has(w));
  const t = kataDari(judul).filter((w) => !KATA_GENERIK.has(w));
  if (!q.length) return dice(semua.join(" "), kataDari(judul).join(" ")) * 0.8;
  const cakup = q.filter((w) => t.some((x) => kataSama(w, x))).length / q.length;
  return Math.max(dice(q.join(" "), t.join(" ")), q.length >= 2 ? cakup : cakup * 0.8);
}
/** Ide yang judulnya mirip (maks. `n`), selain yang ditolak/digabung. */
export function ideMirip<T extends Pick<Ide, "id" | "judul" | "status">>(ketik: string, daftar: T[], n = 4, kecuali?: string): (T & { skor: number })[] {
  if (ketik.trim().length < 3) return [];
  return daftar.filter((i) => i.id !== kecuali && i.status !== "digabung")
    .map((i) => ({ ...i, skor: kemiripan(ketik, i.judul) }))
    .filter((i) => i.skor >= 0.5)
    .sort((a, b) => b.skor - a.skor).slice(0, n);
}

// ── Urutan antrean & agenda ──────────────────────────────────────────────────────────
/** Urutan usulan untuk rapat: skor bantu (bila aktif) ↓, tenggat musiman ↑, lalu yang paling lama masuk. */
export function urutkanUsulan(ide: Ide[], skorAktif: boolean): Ide[] {
  return [...ide].sort((a, b) => {
    if (skorAktif) { const d = (skorBantu(b) ?? -1) - (skorBantu(a) ?? -1); if (d) return d; }
    const ta = a.tenggat_musiman || "9999", tb = b.tenggat_musiman || "9999";
    if (ta !== tb) return ta.localeCompare(tb);
    return a.dibuat_pada.localeCompare(b.dibuat_pada);
  });
}

export type RingkasPengaju = { nama: string; email: string; peran: string; ide: Ide[] };
/** Ide baru per pengaju dalam satu minggu kerja (Senin 00.00 s/d 18.00 hari kerja terakhir). Contoh tidak dihitung. */
export function ideMingguIni(ide: Ide[], hariIso: string, peta?: PetaLibur | null): { minggu: ReturnType<typeof mingguKerja>; pengaju: RingkasPengaju[] } {
  const minggu = mingguKerja(hariIso, peta);
  const dari = instanWib(minggu.senin, 0).getTime();
  const sampai = minggu.tenggat ? minggu.tenggat.getTime() : dari;
  const per = new Map<string, RingkasPengaju>();
  for (const i of ide) {
    if (i.contoh) continue;
    const t = Date.parse(i.dibuat_pada);
    if (t < dari || t > sampai) continue;
    const kunci = (i.pengaju_uid || i.pengaju_email).toLowerCase();
    const r = per.get(kunci) || { nama: i.pengaju_nama || i.pengaju_email, email: i.pengaju_email, peran: i.pengaju_peran, ide: [] };
    r.ide.push(i); per.set(kunci, r);
  }
  return { minggu, pengaju: [...per.values()].sort((a, b) => b.ide.length - a.ide.length || a.nama.localeCompare(b.nama)) };
}
export const TARGET_MP5 = 3;

export type DataAgenda = {
  ide: Ide[]; jeda: Jeda[]; kapasitasHariIni: BarisKap[]; sekarang: Date; peta?: PetaLibur | null;
  pengaturan: Pengaturan; hariRapat: number; jamRapat: number;
};
/** Teks Ringkasan agenda Jumat 17.00 (siap disalin ke grup). */
export function teksAgenda(d: DataAgenda): string {
  const hari = isoWib(d.sekarang);
  const rapat = rapatBerikut(d.sekarang, d.hariRapat, d.jamRapat, d.peta);
  const { minggu, pengaju } = ideMingguIni(d.ide, hari, d.peta);
  const baris: string[] = [];
  baris.push(`AGENDA BANK IDE — Rapat Management ${tglBi(rapat.tanggal)} ${String(d.jamRapat).padStart(2, "0")}.00${rapat.digeser ? " (digeser)" : ""}`);
  baris.push(`Disusun ${waktuBi(d.sekarang)} · slot 10 menit "Prioritas minggu ini & Bank Ide"`);
  baris.push("");
  const total = pengaju.reduce((n, p) => n + p.ide.length, 0);
  baris.push(`1. Ide baru minggu ini (${tglBi(minggu.senin)} – ${tglBi(minggu.jumat)}): ${total}`);
  if (!pengaju.length) baris.push("   • Belum ada ide baru.");
  for (const p of pengaju) {
    const lmp = p.peran === "leader_marketplace";
    baris.push(`   • ${p.nama} (${LABEL_PERAN_BI[p.peran] || p.peran}): ${p.ide.length}${lmp ? ` dari target ${TARGET_MP5}${p.ide.length < TARGET_MP5 ? " — KURANG" : " ✓"}` : ""} — ${p.ide.map((i) => i.nomor).join(", ")}`);
  }
  if (!pengaju.some((p) => p.peran === "leader_marketplace")) baris.push(`   • Leader Marketplace: 0 dari target ${TARGET_MP5} — KURANG`);
  baris.push("");
  const antre = urutkanUsulan(d.ide.filter((i) => i.status === "ditinjau" || i.status === "prioritas"), d.pengaturan.skor_bantu);
  baris.push(`2. Usulan urutan prioritas${d.pengaturan.skor_bantu ? " (skor bantu; keputusan tetap di PM)" : ""}:`);
  if (!antre.length) baris.push("   • Antrean kosong.");
  antre.forEach((i, k) => {
    const info = [d.pengaturan.skor_bantu ? `skor ${teksSkor(skorBantu(i))}` : null, `usaha ${i.usaha}`, i.tenggat_musiman ? `tenggat musiman ${tglBi(i.tenggat_musiman)}` : null, i.contoh ? "contoh" : null].filter(Boolean).join(" · ");
    baris.push(`   ${k + 1}) ${i.nomor} ${i.judul} — ${info}`);
  });
  baris.push("");
  const qc = d.ide.filter((i) => qcTerlambat(i, hari));
  baris.push(`3. QC terlambat (> 2 hari kerja): ${qc.length}`);
  for (const i of qc) baris.push(`   • ${i.nomor} ${i.judul} — tenggat ${tglBi(i.qc_tenggat)}, terlambat ${hariKerjaAntara(i.qc_tenggat as string, hari, d.peta)} hari kerja`);
  baris.push("");
  const lama = d.ide.filter((i) => i.status === "dijeda").map((i) => ({ i, j: jedaTerbuka(d.jeda, i.id) }))
    .filter((x) => x.j && lamaJeda(x.j, d.sekarang, d.peta) > d.pengaturan.batas_jeda_hari);
  baris.push(`4. Dijeda lebih dari ${d.pengaturan.batas_jeda_hari} hari kerja: ${lama.length}`);
  for (const { i, j } of lama) baris.push(`   • ${i.nomor} ${i.judul} — sejak ${tglBi(isoWib(new Date(j!.mulai)))} (${lamaJeda(j!, d.sekarang, d.peta)} hari kerja), ${j!.alasan === "klien_masuk" ? `klien masuk ${j!.kode_kartu || ""}`.trim() : j!.catatan || "lainnya"}`);
  baris.push("");
  const kosong = d.kapasitasHariIni.filter((r) => r.status === "kosong");
  baris.push(`5. Anggota Service kosong hari ini: ${kosong.length ? kosong.map((r) => r.nama).join(", ") : "tidak ada"}`);
  return baris.join("\n");
}

// ── Laporan ──────────────────────────────────────────────────────────────────────────
export type Sv4 = { id_karyawan: string; nama: string; hariKerja: number; cuti: number; dihitung: number; terisi: number; kosong: number; persen: number | null };
/** SV4 = hari terisi (klien/studio) ÷ hari kerja di luar cuti. Hanya sampai `sampaiIso` (hari ini). */
export function hitungSv4(baris: BarisKap[], sampaiIso: string): Sv4[] {
  const per = new Map<string, Sv4>();
  for (const b of baris) {
    if (b.tanggal > sampaiIso || b.status === "libur") continue;
    const r = per.get(b.id_karyawan) || { id_karyawan: b.id_karyawan, nama: b.nama, hariKerja: 0, cuti: 0, dihitung: 0, terisi: 0, kosong: 0, persen: null };
    r.hariKerja++;
    if (b.status === "cuti") r.cuti++;
    else { r.dihitung++; if (b.status === "kosong") r.kosong++; else r.terisi++; }
    per.set(b.id_karyawan, r);
  }
  return [...per.values()].map((r) => ({ ...r, persen: r.dihitung ? Math.round((r.terisi / r.dihitung) * 1000) / 10 : null }))
    .sort((a, b) => a.nama.localeCompare(b.nama));
}

export type KepatuhanQc = { diajukan: number; tepat: number; terlambat: number; berjalan: number; persen: number | null };
/** Kepatuhan QC ≤ 2 hari kerja per putaran QC yang diajukan dalam rentang [dari, sampai] (tanggal WIB). */
export function kepatuhanQc(qc: Qc[], dariIso: string, sampaiIso: string, hariIso: string, abaikan?: Set<string>): KepatuhanQc {
  let diajukan = 0, tepat = 0, terlambat = 0, berjalan = 0;
  for (const q of qc) {
    if (abaikan?.has(q.ide_id)) continue;
    const t = isoWib(new Date(q.diajukan_pada));
    if (t < dariIso || t > sampaiIso) continue;
    diajukan++;
    if (q.diputus_pada) { if (isoWib(new Date(q.diputus_pada)) <= q.tenggat) tepat++; else terlambat++; }
    else if (hariIso > q.tenggat) terlambat++;
    else berjalan++;
  }
  const selesai = tepat + terlambat;
  return { diajukan, tepat, terlambat, berjalan, persen: selesai ? Math.round((tepat / selesai) * 1000) / 10 : null };
}

export type Periode = { jenis: "minggu" | "bulan"; dari: string; sampai: string; label: string };
const BULAN_PANJANG = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
/** Periode laporan yang memuat `iso`: minggu Senin–Minggu atau bulan kalender. */
export function periodeDari(jenis: "minggu" | "bulan", iso: string): Periode {
  if (jenis === "minggu") {
    const hari = new Date(`${iso}T00:00:00Z`).getUTCDay();
    const dari = tambahHariIso(iso, -((hari + 6) % 7));
    const sampai = tambahHariIso(dari, 6);
    return { jenis, dari, sampai, label: `Minggu ${tglBi(dari)} – ${tglBi(sampai)}` };
  }
  const dari = `${iso.slice(0, 7)}-01`;
  const akhir = new Date(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)), 0)).toISOString().slice(0, 10);
  return { jenis, dari, sampai: akhir, label: `${BULAN_PANJANG[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}` };
}
/** Senin-Senin dalam periode (untuk MP5 per minggu). */
export function seninDalam(p: Periode): string[] {
  const out: string[] = [];
  let d = tambahHariIso(p.dari, -((new Date(`${p.dari}T00:00:00Z`).getUTCDay() + 6) % 7));
  for (let i = 0; i < 60 && d <= p.sampai; i++, d = tambahHariIso(d, 7)) out.push(d);
  return out;
}

export type BarisMp5 = { senin: string; jumat: string; pengaju: string; email: string; peran: string; ide: number; target: number | null;
  tercapai: boolean | null; nomor: string[] };
/** Ide per pengaju per minggu (semua leader). Target 3 hanya untuk Leader Marketplace. */
export function mp5PerMinggu(ide: Ide[], p: Periode, peta: PetaLibur | null | undefined, lmp: { nama: string; email: string }[]): BarisMp5[] {
  const out: BarisMp5[] = [];
  for (const senin of seninDalam(p)) {
    const { minggu, pengaju } = ideMingguIni(ide, senin, peta);
    const ada = new Set(pengaju.map((x) => x.email.toLowerCase()));
    for (const x of pengaju) {
      const t = x.peran === "leader_marketplace" ? TARGET_MP5 : null;
      out.push({ senin: minggu.senin, jumat: minggu.jumat, pengaju: x.nama, email: x.email, peran: x.peran, ide: x.ide.length, target: t,
        tercapai: t == null ? null : x.ide.length >= t, nomor: x.ide.map((i) => i.nomor) });
    }
    if (minggu.akhir) for (const l of lmp) if (!ada.has(l.email.toLowerCase()))
      out.push({ senin: minggu.senin, jumat: minggu.jumat, pengaju: l.nama, email: l.email, peran: "leader_marketplace", ide: 0, target: TARGET_MP5, tercapai: false, nomor: [] });
  }
  return out;
}

// ── CSV ──────────────────────────────────────────────────────────────────────────────
const sel = (v: unknown): string => {
  const s = v == null ? "" : String(v);
  return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
/** Baris → teks CSV (koma, BOM UTF-8 agar Excel/Sheets membaca huruf Indonesia dengan benar). */
export const keCsv = (kepala: string[], baris: unknown[][]): string =>
  "﻿" + [kepala, ...baris].map((r) => r.map(sel).join(",")).join("\r\n") + "\r\n";

export function csvMp5(p: Periode, mp5: BarisMp5[], qcMinggu: { senin: string; k: KepatuhanQc }[]): string {
  const qc = new Map(qcMinggu.map((x) => [x.senin, x.k]));
  return keCsv(
    ["periode", "minggu_mulai", "minggu_selesai", "pengaju", "email", "peran", "ide_masuk", "target_ide", "target_tercapai", "nomor_ide",
      "qc_diajukan", "qc_tepat_waktu", "qc_terlambat", "qc_berjalan", "qc_kepatuhan_persen"],
    mp5.map((r) => {
      const k = r.peran === "leader_marketplace" ? qc.get(r.senin) : undefined;
      return [p.label, r.senin, r.jumat, r.pengaju, r.email, LABEL_PERAN_BI[r.peran] || r.peran, r.ide, r.target ?? "", r.tercapai == null ? "" : r.tercapai ? "Ya" : "Tidak",
        r.nomor.join(" "), k?.diajukan ?? "", k?.tepat ?? "", k?.terlambat ?? "", k?.berjalan ?? "", k?.persen ?? ""];
    }));
}
export function csvSv4(p: Periode, sv4: Sv4[]): string {
  return keCsv(["periode", "dari", "sampai", "id_karyawan", "anggota", "hari_kerja", "hari_cuti", "hari_dihitung", "hari_terisi", "hari_kosong", "sv4_persen", "target_persen"],
    sv4.map((r) => [p.label, p.dari, p.sampai, r.id_karyawan, r.nama, r.hariKerja, r.cuti, r.dihitung, r.terisi, r.kosong, r.persen ?? "", 100]));
}
export function csvIde(ide: Ide[], jeda: Jeda[], peta?: PetaLibur | null): string {
  return keCsv(["nomor", "judul", "status", "sumber", "pengaju", "divisi_pengaju", "jenis", "platform", "usaha", "skor_bantu", "tanggal_masuk",
    "minggu_rapat", "pic", "mulai", "qc_putaran", "qc_tenggat", "qc_hasil", "selesai", "siklus_hari_kerja", "jumlah_jeda", "url_behance", "url_dribbble",
    "diserahkan_sosmed", "jadwal_tayang", "mp_platform", "mp_rilis", "mp_penjualan_7h", "mp_pendapatan_7h", "mp_rating", "contoh"],
  ide.map((i) => [i.nomor, i.judul, LABEL_STATUS_IDE[i.status], LABEL_SUMBER[i.sumber], i.pengaju_nama, LABEL_DIVISI_BI[i.divisi_pengaju], LABEL_JENIS_KARYA[i.jenis],
    i.platform.map((x) => LABEL_PLATFORM[x] || x).join(" "), i.usaha, skorBantu(i) ?? "", isoWib(new Date(i.dibuat_pada)), i.minggu_rapat || "", i.pic_nama || "",
    i.mulai_pada ? isoWib(new Date(i.mulai_pada)) : "", i.qc_putaran || "", i.qc_tenggat || "", i.qc_hasil || "", i.selesai_pada ? isoWib(new Date(i.selesai_pada)) : "",
    siklusHariKerja(i, peta) ?? "", jeda.filter((j) => j.ide_id === i.id).length, i.url_behance || "", i.url_dribbble || "",
    i.diserahkan_sosmed_pada ? isoWib(new Date(i.diserahkan_sosmed_pada)) : "", i.jadwal_tayang || "", i.mp_platform || "", i.mp_rilis || "",
    i.mp_penjualan_7h ?? "", i.mp_pendapatan_7h ?? "", i.mp_rating ?? "", i.contoh ? "Ya" : ""]));
}
