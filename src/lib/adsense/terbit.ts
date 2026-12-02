// src/lib/adsense/terbit.ts
// Terbit ke WordPress (adsense-3.sql + /api/adsense/terbit). Izin & syarat diperiksa database atas nama pengguna
// (adsense_siap_terbit → tiket sekali pakai); kata sandi aplikasi dibaca dari Vault hanya oleh server (service_role).
// Jumlah kata dihitung dari isi draf WordPress, bukan dari angka yang diketik. Murni (tanpa alias @/) agar bisa diuji.
/* eslint-disable @typescript-eslint/no-explicit-any -- klien supabase & JSON WordPress */

export const MIN_KATA_TERBIT = 600;
const BATAS_WAKTU_MS = 15000;

/** ID draf dari angka, link editor (post.php?post=123), pratinjau (?p=123 / ?page_id=), atau /wp-json/wp/v2/posts/123. */
export function idDrafWp(input: string | null | undefined): number | null {
  const s = String(input || "").trim();
  if (!s) return null;
  if (/^\d{1,12}$/.test(s)) return Number(s) > 0 ? Number(s) : null;
  const m = /[?&](?:post|p|page_id|preview_id)=(\d{1,12})(?:[&#]|$)/.exec(s) || /\/wp-json\/wp\/v2\/posts\/(\d{1,12})(?:[/?#]|$)/.exec(s);
  return m && Number(m[1]) > 0 ? Number(m[1]) : null;
}

/** Cermin adsense__url_situs_sah: https, host = domain situs atau subdomainnya. */
export function urlSitusSah(url: string, domain: string): boolean {
  const u = String(url || "").toLowerCase();
  const m = /^https:\/\/([a-z0-9.-]+)(:[0-9]{2,5})?(\/[^?#\s]*)?$/.exec(u);
  if (!m) return false;
  const d = String(domain || "").toLowerCase();
  return m[1] === d || m[1].endsWith(`.${d}`);
}

const ENTITAS: Record<string, string> = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", hellip: "…", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“" };
/** Jumlah kata isi artikel: tanpa tag HTML, komentar blok Gutenberg, shortcode, skrip/gaya. */
export function hitungKata(html: string | null | undefined): number {
  const teks = String(html || "")
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\[\/?[a-z_][^\]]*\]/gi, " ")
    .replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (_, e: string) => (e[0] === "#" ? " " : ENTITAS[e.toLowerCase()] ?? " "));
  return teks.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

export type Ambil = (url: string, init: any) => Promise<{ ok: boolean; status: number; headers: { get(n: string): string | null }; json(): Promise<any>; text(): Promise<string> }>;
export type HasilTerbit = { ok: true; url: string | null; kata: number } | { ok: false; pesan: string; kode?: number };

/** Hanya dipakai di server (route Node), jadi Buffer tersedia. */
const basicAuth = (u: string, p: string) => Buffer.from(`${u}:${p}`, "utf8").toString("base64");

/** Satu permintaan REST WordPress; coba /wp-json lalu ?rest_route= (situs tanpa permalink cantik). Tanpa ikut pengalihan. */
async function wp(ambil: Ambil, dasar: string, id: number, auth: string, metode: "GET" | "POST", isi?: any): Promise<{ status: number; data: any; lokasi?: string | null }> {
  const alamat = [`${dasar}/wp-json/wp/v2/posts/${id}?context=edit`, `${dasar}/?rest_route=/wp/v2/posts/${id}&context=edit`];
  let akhir: { status: number; data: any; lokasi?: string | null } = { status: 0, data: null };
  for (const url of alamat) {
    const kendali = new AbortController();
    const jam = setTimeout(() => kendali.abort(), BATAS_WAKTU_MS);
    try {
      const res = await ambil(url, {
        method: metode, redirect: "manual", signal: kendali.signal,
        headers: { Authorization: `Basic ${auth}`, Accept: "application/json", ...(isi ? { "Content-Type": "application/json" } : {}) },
        ...(isi ? { body: JSON.stringify(isi) } : {}),
      });
      const teks = await res.text();
      let data: any = null;
      try { data = JSON.parse(teks); } catch { data = null; }
      akhir = { status: res.status, data, lokasi: res.headers.get("location") };
      if (!(res.status === 404 && data === null)) return akhir;   // 404 bukan-JSON = REST tidak di /wp-json → coba rest_route
    } finally {
      clearTimeout(jam);
    }
  }
  return akhir;
}

function pesanWp(status: number, data: any, id: number, domain: string, lokasi?: string | null): string {
  if (status >= 300 && status < 400) return `Situs mengalihkan ke ${lokasi || "alamat lain"}; perbarui URL situs di Kredensial.`;
  if (status === 401) return "WordPress menolak akun aplikasi. Periksa nama pengguna dan application password di Kredensial.";
  if (status === 403) return "Akun aplikasi WordPress tidak punya hak menerbitkan (butuh peran Editor atau Administrator).";
  if (status === 404) return `Draf WordPress #${id} tidak ditemukan di ${domain}.`;
  return `WordPress menjawab ${status}${data?.message ? `: ${String(data.message).slice(0, 200)}` : "."}`;
}

/**
 * Terbitkan satu artikel. `sbPengguna` = klien dengan token pengguna (izin), `sbServer` = klien service_role.
 * Draf < 600 kata ditolak sebelum apa pun berubah di WordPress.
 */
export async function terbitkanWp(sbPengguna: any, sbServer: any, ambil: Ambil, idArtikel: string): Promise<HasilTerbit> {
  const siap = await sbPengguna.rpc("adsense_siap_terbit", { p_id: idArtikel });
  if (siap.error) return { ok: false, pesan: String(siap.error.message || "Tidak bisa diterbitkan."), kode: siap.error.code === "42501" ? 403 : 400 };
  const tiket = siap.data?.tiket;
  const batal = async (kata?: number) => { await sbServer.rpc("adsense__wp_batal", { p_tiket: tiket, p_kata: kata ?? null }); };

  const kon = await sbServer.rpc("adsense__wp_koneksi", { p_tiket: tiket });
  if (kon.error) { await batal(); return { ok: false, pesan: String(kon.error.message || "Koneksi WordPress tidak tersedia."), kode: 400 }; }
  const { url_situs, domain, pengguna, sandi, wp_post_id } = kon.data || {};
  const dasar = String(url_situs || "").replace(/\/+$/, "");
  const id = Number(wp_post_id);
  if (!urlSitusSah(dasar, domain) || !(id > 0) || !pengguna || !sandi) { await batal(); return { ok: false, pesan: "Data akun aplikasi WordPress tidak lengkap. Periksa Kredensial.", kode: 400 }; }
  const auth = basicAuth(String(pengguna), String(sandi));

  try {
    const baca = await wp(ambil, dasar, id, auth, "GET");
    if (baca.status !== 200 || !baca.data) { await batal(); return { ok: false, pesan: pesanWp(baca.status, baca.data, id, domain, baca.lokasi), kode: 400 }; }
    if (baca.data.status === "trash") { await batal(); return { ok: false, pesan: `Draf WordPress #${id} ada di tempat sampah.`, kode: 400 }; }
    const kata = hitungKata(baca.data?.content?.raw ?? baca.data?.content?.rendered ?? "");
    if (kata < MIN_KATA_TERBIT) { await batal(kata); return { ok: false, pesan: `Draf WordPress baru ${kata.toLocaleString("id-ID")} kata (minimal ${MIN_KATA_TERBIT}). Lengkapi draf lalu coba lagi.`, kode: 400 }; }
    let link: string | null = baca.data.link || null;
    if (baca.data.status !== "publish") {
      const tulis = await wp(ambil, dasar, id, auth, "POST", { status: "publish" });
      if (tulis.status !== 200 || !tulis.data) { await batal(kata); return { ok: false, pesan: pesanWp(tulis.status, tulis.data, id, domain, tulis.lokasi), kode: 400 }; }
      link = tulis.data.link || link;
    }
    const url = link && urlSitusSah(String(link).split(/[?#]/)[0], domain) ? String(link) : null;
    const tandai = await sbServer.rpc("adsense__wp_terbit", { p_tiket: tiket, p_url: url, p_kata: kata });
    if (tandai.error) return { ok: false, pesan: `Sudah terbit di WordPress, tetapi HRIS gagal mencatat: ${tandai.error.message}. Hubungi admin.`, kode: 500 };
    return { ok: true, url, kata };
  } catch (e: any) {
    await batal();
    return { ok: false, pesan: e?.name === "AbortError" ? `Situs ${domain} tidak menjawab dalam 15 detik.` : `Situs ${domain} tidak bisa dihubungi.`, kode: 502 };
  }
}
