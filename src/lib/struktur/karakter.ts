// src/lib/struktur/karakter.ts
// Karakter di Struktur = avatar karyawan yang SAMA dengan halaman Karyawan & Kehadiran (komponen AvatarKaryawan,
// sumber employees.avatarUrl). Staf sudah membawa idKaryawan dari org_struktur(). Pemegang posisi management
// & owner hanya membawa nama, jadi di sini nama → idKaryawan dicocokkan lewat view employees_publik
// (idKaryawan, nama, panggilan — tanpa data pribadi). Gagal memuat → peta kosong → inisial. Murni agar bisa diuji node.
//
// Urutan pencocokan nama kartu (mis. "Riza", "Tryan" yang ditulis manual di kartu Owner):
//   1. TEPAT  — sama dengan panggilan atau nama lengkap karyawan ("Dea" = panggilan "Dea").
//   2. LONGGAR — sama dengan SATU KATA dari nama/panggilan, atau nama lengkap, dengan huruf kembar dianggap satu
//      ("Tryan" = "TRYAN PERMANA"; "Riza" = "RIZZA MAULANA"). Kata < 3 huruf tidak dipakai.
// Di kedua tahap, kunci yang cocok ke lebih dari satu karyawan diabaikan → tampil inisial, bukan foto orang lain.
/* eslint-disable @typescript-eslint/no-explicit-any -- klien supabase diteruskan dari pemanggil */
import { bacaKaryawanPublik } from "../karyawanPublik";

export type PetaIdKaryawan = { tepat: Map<string, string>; longgar: Map<string, string> };
export const PETA_KOSONG: PetaIdKaryawan = { tepat: new Map(), longgar: new Map() };

export const normNama = (v: unknown) => String(v ?? "").trim().toLowerCase().replace(/\s+/g, " ");
/** Untuk pencocokan longgar: huruf/angka saja per kata, huruf kembar → satu ("rizza" → "riza"). */
export const ringkasNama = (v: unknown) =>
  normNama(v).split(" ").map((k) => k.replace(/[^\p{L}\p{N}]/gu, "").replace(/(.)\1+/gu, "$1")).filter(Boolean).join(" ");

/** Masukkan kunci → id; kunci milik lebih dari satu karyawan dihapus dan dikunci sebagai ganda. */
function catat(peta: Map<string, string>, ganda: Set<string>, kunci: string, id: string) {
  if (!kunci || ganda.has(kunci)) return;
  if (peta.has(kunci) && peta.get(kunci) !== id) { peta.delete(kunci); ganda.add(kunci); return; }
  peta.set(kunci, id);
}

export function susunPetaId(baris: any[]): PetaIdKaryawan {
  const tepat = new Map<string, string>(), longgar = new Map<string, string>(), gandaT = new Set<string>(), gandaL = new Set<string>();
  for (const e of baris || []) {
    const id = e?.idKaryawan != null && e.idKaryawan !== "" ? String(e.idKaryawan) : "";
    if (!id) continue;
    for (const n of new Set([normNama(e?.panggilan), normNama(e?.nama)])) catat(tepat, gandaT, n, id);
    const kunciL = new Set<string>();
    for (const sumber of [e?.panggilan, e?.nama]) {
      const r = ringkasNama(sumber);
      if (!r) continue;
      kunciL.add(r);
      for (const kata of r.split(" ")) if (kata.length >= 3) kunciL.add(kata);
    }
    for (const k of kunciL) catat(longgar, gandaL, k, id);
  }
  return { tepat, longgar };
}

export function idKaryawanUntuk(peta: PetaIdKaryawan, nama: string | null | undefined): string | null {
  const n = normNama(nama);
  if (!n) return null;
  if (peta.tepat.has(n)) return peta.tepat.get(n)!;
  const r = ringkasNama(nama);
  return (r.length >= 3 && peta.longgar.get(r)) || null;
}

export async function muatPetaId(sb: any): Promise<PetaIdKaryawan> {
  try {
    const { data, error } = await bacaKaryawanPublik(sb, (q: any) => q.select("idKaryawan, nama, panggilan"));
    if (error || !Array.isArray(data)) return PETA_KOSONG;
    return susunPetaId(data);
  } catch {
    return PETA_KOSONG;
  }
}
