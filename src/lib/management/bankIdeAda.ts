// src/lib/management/bankIdeAda.ts — pemeriksa ringan "Bank Ide terpasang?" (tanpa memuat logika Bank Ide ke bundel Management).
/* eslint-disable @typescript-eslint/no-explicit-any -- klien supabase diteruskan dari pemanggil */

/** Fitur terpasang? (tabel bi_ide ada & terbaca). Dipakai Management untuk menampilkan tab — sebelum SQL: false, perilaku lama. */
export async function adaBankIde(sb: any): Promise<boolean> {
  try {
    const { error } = await sb.from("bi_ide").select("id", { head: true, count: "exact" }).limit(1);
    return !error;
  } catch { return false; }
}
