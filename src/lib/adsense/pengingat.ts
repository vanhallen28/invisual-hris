// src/lib/adsense/pengingat.ts
// Pengingat email AdSense 07.00 WIB (adsense-2.sql + /api/adsense/pengingat). Antrean disusun database
// (adsense__pengingat_siapkan, service_role); berkas ini mengelompokkan per penerima menjadi satu email ringkas,
// mengirim lewat Resend (atau mensimulasikan), lalu mencatat hasil. Murni (tanpa alias @/) agar bisa diuji.
/* eslint-disable @typescript-eslint/no-explicit-any -- klien supabase & JSON RPC */

export type JenisPengingat = "tenggat" | "jatuh_tempo" | "review" | "artikel" | "anggaran";
export const LABEL_PENGINGAT: Record<JenisPengingat, string> = {
  tenggat: "Tugas lewat tenggat", jatuh_tempo: "Tugas jatuh tempo", review: "Review Google lama", artikel: "Artikel menunggu", anggaran: "Anggaran Facebook Ads",
};
export type ItemPengingat = { kunci: string; jenis: JenisPengingat; objek_id: string | null; penerima: string; penerima_nama: string | null; judul: string };
export type EmailPengingat = { to: string; nama: string | null; subject: string; html: string; text: string; item: ItemPengingat[] };

/** Hanya Vercel Cron (header Authorization: Bearer CRON_SECRET). Secret kosong → selalu ditolak. */
export const cronSah = (header: string | null | undefined, rahasia: string | null | undefined): boolean =>
  !!rahasia && rahasia.trim().length > 0 && header === `Bearer ${rahasia}`;

const esc = (s: string) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const BLN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const tgl = (iso: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso); return m ? `${+m[3]} ${BLN[+m[2] - 1]} ${m[1]}` : iso; };

/** Satu email per penerima, item dikelompokkan per jenis. `tautan` = alamat HRIS (opsional). */
export function susunEmail(item: ItemPengingat[], tanggal: string, tautan?: string): EmailPengingat[] {
  const per = new Map<string, ItemPengingat[]>();
  for (const i of item) {
    const k = String(i.penerima || "").toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(k)) continue;
    per.set(k, [...(per.get(k) || []), i]);
  }
  const urut = Object.keys(LABEL_PENGINGAT) as JenisPengingat[];
  return [...per.entries()].map(([to, xs]) => {
    const nama = xs[0].penerima_nama || null;
    const kelompok = urut.map((j) => [j, xs.filter((x) => x.jenis === j)] as const).filter(([, a]) => a.length);
    const subject = `Pengingat AdSense · ${tgl(tanggal)} · ${xs.length} hal`;
    const text = [`Halo${nama ? ` ${nama}` : ""},`, "", `Ada ${xs.length} hal AdSense yang perlu dicek hari ini:`, "",
      ...kelompok.flatMap(([j, a]) => [`${LABEL_PENGINGAT[j]}:`, ...a.map((x) => `- ${x.judul}`), ""]),
      tautan ? `Buka HRIS: ${tautan}` : "", "Email otomatis dari HRIS InVisual. Pengingat yang sama tidak dikirim dua kali di hari yang sama."].join("\n").trim();
    const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:#111">
<p>Halo${nama ? ` ${esc(nama)}` : ""},</p><p>Ada <b>${xs.length}</b> hal AdSense yang perlu dicek hari ini:</p>
${kelompok.map(([j, a]) => `<p style="margin:14px 0 4px;font-weight:bold">${esc(LABEL_PENGINGAT[j])}</p><ul style="margin:0;padding-left:20px">${a.map((x) => `<li>${esc(x.judul)}</li>`).join("")}</ul>`).join("\n")}
${tautan ? `<p style="margin-top:18px"><a href="${esc(tautan)}">Buka AdSense di HRIS</a></p>` : ""}
<p style="margin-top:18px;color:#666;font-size:12px">Email otomatis dari HRIS InVisual. Pengingat yang sama tidak dikirim dua kali di hari yang sama.</p></div>`;
    return { to, nama, subject, html, text, item: xs };
  });
}

export type KirimFn = (email: EmailPengingat[]) => Promise<{ to: string; ok: boolean; pesan?: string }[]>;
export type HasilJalan =
  | { ok: true; dilewati: "belum-dipasang" | "libur" | "kosong"; tanggal?: string }
  | { ok: true; tanggal: string; mode: "simulasi" | "aktif"; item: number; penerima: number; terkirim: number; gagal: number; simulasi: number };

/**
 * Satu jalan pengingat. `sb` = klien service_role. Mode aktif tanpa `kirim` (RESEND_API_KEY kosong) → simulasi.
 * Hasil tiap item dicatat di adsense_reminders (status simulasi/terkirim/gagal) + satu baris log ringkasan.
 */
export async function jalankanPengingat(sb: any, kirim: KirimFn | null, tautan?: string): Promise<HasilJalan> {
  const { data, error } = await sb.rpc("adsense__pengingat_siapkan", {});
  if (error) {
    if (error.code === "PGRST202" || error.code === "42883" || /could not find the function/i.test(String(error.message || ""))) return { ok: true, dilewati: "belum-dipasang" };
    throw new Error(error.message || "Gagal menyusun antrean pengingat.");
  }
  const tanggal = String(data?.tanggal || "").slice(0, 10);
  if (data?.libur) return { ok: true, dilewati: "libur", tanggal };
  const item: ItemPengingat[] = Array.isArray(data?.item) ? data.item : [];
  if (!item.length) return { ok: true, dilewati: "kosong", tanggal };
  const email = susunEmail(item, tanggal, tautan);
  const mode: "simulasi" | "aktif" = data?.mode === "aktif" ? "aktif" : "simulasi";
  const kirimSungguhan = mode === "aktif" && !!kirim;
  const hasil = new Map<string, { ok: boolean; pesan?: string }>();
  if (kirimSungguhan) for (const h of await kirim!(email)) hasil.set(h.to, h);
  const catatan = email.flatMap((e) => e.item.map((i) => {
    const h = hasil.get(e.to);
    const status = !kirimSungguhan ? "simulasi" : h?.ok ? "terkirim" : "gagal";
    return { kunci: i.kunci, jenis: i.jenis, objek_id: i.objek_id, penerima: e.to, judul: i.judul, status,
      pesan: status === "gagal" ? String(h?.pesan || "Gagal kirim").slice(0, 300) : status === "simulasi" && mode === "aktif" ? "RESEND_API_KEY belum diset" : null };
  }));
  const c = await sb.rpc("adsense__pengingat_catat", { p_tanggal: tanggal, p_mode: mode, p_hasil: catatan });
  if (c.error) throw new Error(c.error.message || "Gagal mencatat hasil pengingat.");
  return {
    ok: true, tanggal, mode, item: catatan.length, penerima: email.length,
    terkirim: catatan.filter((x) => x.status === "terkirim").length, gagal: catatan.filter((x) => x.status === "gagal").length,
    simulasi: catatan.filter((x) => x.status === "simulasi").length,
  };
}

/** Pengirim Resend: satu email per penerima, batch maks. 100 per panggilan (sama dengan /api/email). */
export function pengirimResend(apiKey: string, from: string, ambil: typeof fetch = fetch): KirimFn {
  return async (email) => {
    const hasil: { to: string; ok: boolean; pesan?: string }[] = [];
    for (let i = 0; i < email.length; i += 100) {
      const potong = email.slice(i, i + 100);
      try {
        const res = await ambil("https://api.resend.com/emails/batch", {
          method: "POST",
          headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
          body: JSON.stringify(potong.map((e) => ({ from, to: [e.to], subject: e.subject, html: e.html, text: e.text }))),
        });
        const j: any = await res.json().catch(() => ({}));
        const pesan = res.ok ? undefined : String(j?.message || j?.error?.message || `Resend ${res.status}`);
        for (const e of potong) hasil.push({ to: e.to, ok: res.ok, pesan });
      } catch (err: any) {
        for (const e of potong) hasil.push({ to: e.to, ok: false, pesan: String(err?.message || "Jaringan gagal") });
      }
    }
    return hasil;
  };
}
