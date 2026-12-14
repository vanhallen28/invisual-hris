// src/lib/management/bankIdeData.ts
// Bank Ide — pemuat data (RLS: Management + Anggota Service aktif) & pemanggil RPC bi_* (bank-ide.sql).
// Semua penulisan lewat RPC; galat database diteruskan sebagai pesan Indonesia (panggilRpc).
// Murni (tanpa alias @/) agar bisa diuji dengan node --experimental-strip-types.
/* eslint-disable @typescript-eslint/no-explicit-any -- klien supabase & baris tabel diteruskan dari pemanggil */
import { panggilRpc } from "./usulan";
import { bacaPengaturan, type AnggotaBi, type BarisKap, type Ide, type Jeda, type Klien, type Komentar, type Pengaturan, type PeranBi, type Qc, type Rapat, type Riwayat } from "./bankIde";

export { adaBankIde } from "./bankIdeAda";
export type SayaBi = { peran: PeranBi[]; idk: string | null; uid: string | null };
/** Peran Bank Ide akun yang login (peran Management + "anggota_service"), id karyawan & uid. null = SQL belum dipasang / galat. */
export async function muatSayaBi(sb: any): Promise<SayaBi | null> {
  try {
    const { data, error } = await sb.rpc("bi_saya");
    if (error || !data || !Array.isArray(data.peran)) return null;
    return { peran: data.peran.filter((x: unknown) => typeof x === "string") as PeranBi[], idk: data.idk ?? null, uid: data.uid ?? null };
  } catch { return null; }
}

export type DataBi = {
  ide: Ide[]; riwayat: Riwayat[]; jeda: Jeda[]; qc: Qc[]; komentar: Komentar[]; anggota: AnggotaBi[]; klien: Klien[];
  pengaturan: Pengaturan; rapat: Rapat[];
};
const ambil = async (q: any): Promise<any[]> => { const { data, error } = await q; if (error) throw error; return data || []; };
const rapikanIde = (r: any): Ide => ({
  ...r, platform: Array.isArray(r.platform) ? r.platform : [], bukti: Array.isArray(r.bukti) ? r.bukti : [],
  mp_pendapatan_7h: r.mp_pendapatan_7h == null ? null : Number(r.mp_pendapatan_7h), mp_rating: r.mp_rating == null ? null : Number(r.mp_rating),
});
/** Semua data Bank Ide sekali muat (tabel kecil). null bila tabel belum ada / tidak berhak. */
export async function muatSemuaBi(sb: any): Promise<DataBi | null> {
  try {
    const [ide, riwayat, jeda, qc, komentar, anggota, klien, pengaturan, rapat] = await Promise.all([
      ambil(sb.from("bi_ide").select("*").order("dibuat_pada", { ascending: false })),
      ambil(sb.from("bi_riwayat").select("*").order("pada", { ascending: true }).order("id", { ascending: true })),
      ambil(sb.from("bi_jeda").select("*").order("mulai", { ascending: true })),
      ambil(sb.from("bi_qc").select("*").order("diajukan_pada", { ascending: true })),
      ambil(sb.from("bi_komentar").select("*").order("pada", { ascending: true })),
      ambil(sb.from("bi_anggota").select("id_karyawan, nama, aktif").order("nama", { ascending: true })),
      ambil(sb.from("bi_klien").select("*").order("mulai", { ascending: false })),
      ambil(sb.from("bi_pengaturan").select("kunci, nilai")),
      ambil(sb.from("bi_rapat").select("*").order("tanggal", { ascending: false }).limit(12)),
    ]);
    return {
      ide: ide.map(rapikanIde), riwayat: riwayat as Riwayat[], jeda: jeda as Jeda[], qc: qc as Qc[], komentar: komentar as Komentar[],
      anggota: anggota as AnggotaBi[], klien: klien as Klien[], pengaturan: bacaPengaturan(pengaturan), rapat: rapat as Rapat[],
    };
  } catch { return null; }
}
/** Status anggota per hari (bi_kapasitas). [] bila galat. */
export async function muatKapasitas(sb: any, dari: string, sampai: string): Promise<BarisKap[]> {
  const r = await panggilRpc<BarisKap[]>(sb, "bi_kapasitas", { p_mulai: dari, p_selesai: sampai });
  return r.ok && Array.isArray(r.data) ? r.data : [];
}

// ── RPC ──────────────────────────────────────────────────────────────────────────────
export type IsianIde = {
  judul?: string; ringkasan?: string; sumber?: string; jenis?: string; platform?: string[]; bukti?: { jenis: string; label: string; nilai: string }[];
  usaha?: string; tenggat_musiman?: string | null; tenggat_musiman_ket?: string | null; induk_id?: string | null; sebagai?: string;
};
export const ajukanIde = (sb: any, isi: IsianIde) => panggilRpc<{ id: string; nomor: string; versi: number }>(sb, "bi_ajukan", { p: isi });
export const suntingIde = (sb: any, id: string, versi: number, isi: IsianIde) => panggilRpc<{ id: string; versi: number }>(sb, "bi_sunting", { p_id: id, p_versi: versi, p: isi });
export const aksiIde = (sb: any, id: string, versi: number, aksi: string, isi: Record<string, unknown> = {}) =>
  panggilRpc<{ id: string; nomor: string; status: string; versi: number }>(sb, "bi_aksi", { p_id: id, p_versi: versi, p_aksi: aksi, p: isi });
export const tetapkanPrioritas = (sb: any, rapat: string, ide: string[], urutan: string[], alokasi: Record<string, string>) =>
  panggilRpc<{ prioritas: number; kembali: number }>(sb, "bi_tetapkan_prioritas", { p_rapat: rapat, p_ide: ide, p_urutan: urutan, p_alokasi: alokasi });
export const tambahKomentar = (sb: any, id: string, isi: string) => panggilRpc(sb, "bi_komentar_tambah", { p_id: id, p_isi: isi });
export const aturAnggota = (sb: any, idKaryawan: string, aktif: boolean) => panggilRpc(sb, "bi_atur_anggota", { p_id_karyawan: idKaryawan, p_aktif: aktif });
export const aturKlien = (sb: any, aksi: "tambah" | "akhiri" | "batal", isi: Record<string, unknown>) => panggilRpc(sb, "bi_atur_klien", { p_aksi: aksi, p: isi });
export const aturPengaturan = (sb: any, kunci: string, nilai: string) => panggilRpc(sb, "bi_atur_pengaturan", { p_kunci: kunci, p_nilai: nilai });
export const aturContoh = (sb: any, aksi: "isi" | "hapus") => panggilRpc<{ jumlah: number }>(sb, "bi_contoh", { p_aksi: aksi });
