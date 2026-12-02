// src/components/adsense/TabKredensial.tsx — kredensial akun AdSense, Facebook Ads, dan akun aplikasi WordPress per situs
// (manajer). Sandi disimpan terenkripsi di Supabase Vault (adsense-3.sql); daftar hanya memuat nama pengguna. Tampilkan =
// konfirmasi → 30 detik → tertutup lagi; tiap tampil tercatat di log. Email Hub di Corporate Vault tidak disentuh.
"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Dialog, Lencana, PesanGalat, kelasInput, kelasLabel, kelasTombol, kelasTombolUtama } from "@/components/management/ui";
import { RPC_TIDAK_ADA, panggil, waktuWib, type DataAdsense } from "@/lib/adsense/adsense";
import { Gulir, Kartu, kelasTabel, kelasTd, kelasTh, useAksi, type PropsTab } from "./ui";

type Jenis = "adsense" | "facebook" | "wordpress";
type Kred = { id: string; jenis: Jenis; account_id: string | null; fb_account_id: string | null; website_id: string | null; label: string; pengguna: string;
  url_situs: string | null; dibuat_oleh: string; diubah_pada: string; terakhir_tampil: string | null };
type Muat = { status: "memuat" } | { status: "ok"; data: Kred[] } | { status: "belum" } | { status: "galat"; pesan: string };
const LABEL_JENIS: Record<Jenis, string> = { adsense: "AdSense", facebook: "Facebook Ads", wordpress: "WordPress" };
const DETIK = 30;

async function ambil(): Promise<Muat> {
  try {
    const { data, error } = await supabase.rpc("adsense_kredensial");
    if (error) return RPC_TIDAK_ADA(error) ? { status: "belum" } : { status: "galat", pesan: error.message };
    return { status: "ok", data: Array.isArray(data) ? data : [] };
  } catch (e) {
    return { status: "galat", pesan: e instanceof Error ? e.message : "Gagal memuat." };
  }
}

export default function TabKredensial({ d }: PropsTab) {
  const [muat, setMuat] = useState<Muat>({ status: "memuat" });
  const [form, setForm] = useState<Kred | "baru" | null>(null);
  const segarkan = useCallback(async () => { setMuat(await ambil()); }, []);
  useEffect(() => {
    let hidup = true;
    ambil().then((m) => { if (hidup) setMuat(m); });
    return () => { hidup = false; };
  }, []);

  if (muat.status === "memuat") return <p className="py-10 text-center text-sm text-gray-500" aria-busy="true">Memuat kredensial…</p>;
  if (muat.status === "belum") return <Kartu judul="Kredensial"><p className="text-sm text-gray-400">Kredensial aktif setelah adsense-3.sql dijalankan.</p></Kartu>;
  if (muat.status === "galat") return <Kartu judul="Kredensial"><PesanGalat pesan={muat.pesan} /></Kartu>;
  const daftar = muat.data;

  return (
    <div className="space-y-5" data-kredensial-adsense>
      <Kartu judul="Kredensial" sub="Terenkripsi di Supabase Vault. Layar hanya menampilkan nama pengguna; sandi tampil 30 detik setelah dikonfirmasi dan setiap tampil tercatat di log. Email Hub di Corporate Vault tidak berubah."
        aksi={<button type="button" className={kelasTombolUtama} onClick={() => setForm("baru")} data-tambah-kredensial>+ Kredensial</button>}>
        {daftar.length === 0 ? <p className="text-sm text-gray-400">Belum ada kredensial.</p> : (
          <Gulir>
            <table className={kelasTabel}>
              <thead><tr><th className={kelasTh}>Akun / situs</th><th className={kelasTh}>Pengguna</th><th className={kelasTh}>Kata sandi / application password</th><th className={kelasTh}>Terakhir ditampilkan</th><th className={kelasTh}><span className="sr-only">Aksi</span></th></tr></thead>
              <tbody>{daftar.map((k) => <BarisKred key={k.id} k={k} ubah={() => setForm(k)} />)}</tbody>
            </table>
          </Gulir>
        )}
      </Kartu>
      <Kartu judul="Akun aplikasi WordPress" sub="Satu per situs WordPress. Dipakai server HRIS untuk menerbitkan draf yang sudah disetujui; sandinya tidak pernah dikirim ke browser penulis.">
        <ol className="list-decimal space-y-1 pl-5 text-sm text-gray-300">
          <li>Di WordPress situs, buat pengguna berperan <b className="text-white">Editor</b> (mis. <span className="font-mono">hris-penerbit</span>). Penulis cukup berperan <b className="text-white">Contributor</b>.</li>
          <li>Masuk sebagai pengguna itu → Profil → <b className="text-white">Application Passwords</b> → buat sandi baru.</li>
          <li>Simpan di sini: jenis WordPress, situsnya, nama pengguna, dan application password.</li>
        </ol>
      </Kartu>
      {form && <FormKred d={d} daftar={daftar} awal={form === "baru" ? null : form} onTutup={() => setForm(null)} segarkan={segarkan} />}
    </div>
  );
}

function BarisKred({ k, ubah }: { k: Kred; ubah: () => void }) {
  const [tanya, setTanya] = useState(false);
  const [tampil, setTampil] = useState<{ sandi: string; sisa: number } | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const [tersalin, setTersalin] = useState(false);
  useEffect(() => {
    if (!tampil) return;
    const t = setInterval(() => setTampil((x) => (!x || x.sisa <= 1 ? null : { ...x, sisa: x.sisa - 1 })), 1000);
    return () => clearInterval(t);
  }, [tampil]);
  const buka = async () => {
    setSibuk(true); setGalat(null);
    const h = await panggil<{ sandi: string; detik?: number }>(supabase, "adsense_tampilkan_kredensial", { p_id: k.id });
    setSibuk(false); setTanya(false);
    if (!h.ok) { setGalat(h.pesan); return; }
    setTampil({ sandi: String(h.data?.sandi ?? ""), sisa: Number(h.data?.detik) || DETIK });
  };
  const salin = async () => {
    try { await navigator.clipboard.writeText(tampil?.sandi || ""); setTersalin(true); setTimeout(() => setTersalin(false), 1500); } catch { /* abaikan */ }
  };
  return (
    <tr data-kredensial={k.id}>
      <td className={kelasTd}>
        <p className="font-mono text-white">{k.label || "—"}</p>
        <p className="mt-1"><Lencana warna={k.jenis === "wordpress" ? "biru" : k.jenis === "facebook" ? "ungu" : "kuning"}>{LABEL_JENIS[k.jenis]}</Lencana></p>
      </td>
      <td className={kelasTd}><p className="text-white">{k.pengguna}</p>{k.url_situs && <p className="text-xs text-gray-500">{k.url_situs}</p>}</td>
      <td className={`${kelasTd} min-w-[15rem]`}>
        {tampil ? (
          <div className="flex flex-wrap items-center gap-2" data-sandi-tampil>
            <code className="rounded-md border border-white/10 bg-white/5 px-2 py-1 font-mono text-xs text-white">{tampil.sandi}</code>
            <button type="button" className={kelasTombol} onClick={salin}>{tersalin ? "Tersalin" : "Salin"}</button>
            <button type="button" className={kelasTombol} onClick={() => setTampil(null)}>Tutup</button>
            <span className="text-[11px] text-gray-500 tabular-nums" aria-live="polite">tertutup dalam {tampil.sisa} dtk</span>
          </div>
        ) : tanya ? (
          <div className="flex flex-wrap items-center gap-2" role="alertdialog" aria-label="Konfirmasi tampilkan sandi" data-tanya-tampil>
            <span className="text-xs text-gray-300">Tampilkan? Tindakan ini dicatat.</span>
            <button type="button" className={kelasTombolUtama} disabled={sibuk} onClick={buka} data-ya-tampil>Ya, tampilkan</button>
            <button type="button" className={kelasTombol} disabled={sibuk} onClick={() => setTanya(false)}>Batal</button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-gray-500" aria-label="tersembunyi">••••••••••</span>
            <button type="button" className={kelasTombol} onClick={() => setTanya(true)} data-tampilkan>Tampilkan</button>
          </div>
        )}
        {galat && <p role="alert" className="mt-1 text-xs text-red-300">{galat}</p>}
      </td>
      <td className={`${kelasTd} whitespace-nowrap text-xs`}>{k.terakhir_tampil ? waktuWib(k.terakhir_tampil) : "—"}</td>
      <td className={`${kelasTd} text-right`}><button type="button" className={kelasTombol} onClick={ubah}>Ubah</button></td>
    </tr>
  );
}

function FormKred({ d, daftar, awal, onTutup, segarkan }: { d: DataAdsense; daftar: Kred[]; awal: Kred | null; onTutup: () => void; segarkan: () => Promise<void> }) {
  const [jenis, setJenis] = useState<Jenis>(awal?.jenis || "wordpress");
  const [target, setTarget] = useState(awal?.account_id || awal?.fb_account_id || awal?.website_id || "");
  const [pengguna, setPengguna] = useState(awal?.pengguna || "");
  const [sandi, setSandi] = useState("");
  const [url, setUrl] = useState(awal?.url_situs || "");
  const { sibuk, galat, jalankan } = useAksi(segarkan);
  const terpakai = new Set(daftar.filter((k) => k.id !== awal?.id).map((k) => k.account_id || k.fb_account_id || k.website_id));
  const pilihan = jenis === "adsense" ? d.akun.map((a) => ({ id: a.id, label: a.kode_akun }))
    : jenis === "facebook" ? d.fb.map((f) => ({ id: f.id, label: f.kode_akun }))
    : d.situs.filter((s) => (s.platform ?? "wordpress") === "wordpress").map((s) => ({ id: s.id, label: s.domain }));
  const domain = d.situs.find((s) => s.id === target)?.domain;
  const simpan = async (e: React.FormEvent) => {
    e.preventDefault();
    const p: Record<string, unknown> = { id: awal?.id || null, jenis, pengguna, sandi, url_situs: jenis === "wordpress" ? url : "" };
    if (jenis === "adsense") p.account_id = target; else if (jenis === "facebook") p.fb_account_id = target; else p.website_id = target;
    if (await jalankan("simpan", () => panggil(supabase, "adsense_simpan_kredensial", { p }))) onTutup();
  };
  const hapus = async () => { if (awal && (await jalankan("hapus", () => panggil(supabase, "adsense_hapus_kredensial", { p_id: awal.id })))) onTutup(); };
  return (
    <Dialog judul={awal ? `Ubah kredensial ${awal.label}` : "Kredensial baru"} sub="Sandi dienkripsi di Supabase Vault sebelum disimpan." onTutup={onTutup} sibuk={!!sibuk} data-form-kredensial>
      <form onSubmit={simpan} className="grid gap-3" autoComplete="off">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={kelasLabel}>Jenis
            <select className={kelasInput} value={jenis} disabled={!!awal} onChange={(e) => { setJenis(e.target.value as Jenis); setTarget(""); }} data-jenis-kredensial>
              <option value="wordpress">WordPress (akun aplikasi situs)</option><option value="adsense">Akun AdSense</option><option value="facebook">Akun Facebook Ads</option>
            </select>
          </label>
          <label className={kelasLabel}>{jenis === "wordpress" ? "Situs" : "Akun"}
            <select required className={kelasInput} value={target} disabled={!!awal} onChange={(e) => setTarget(e.target.value)} data-target-kredensial>
              <option value="">— Pilih —</option>
              {pilihan.map((o) => <option key={o.id} value={o.id} disabled={terpakai.has(o.id)}>{o.label}{terpakai.has(o.id) ? " · sudah ada" : ""}</option>)}
            </select>
          </label>
        </div>
        <label className={kelasLabel}>Nama pengguna{jenis === "wordpress" ? " WordPress" : " / email login"}
          <input required maxLength={200} className={kelasInput} value={pengguna} onChange={(e) => setPengguna(e.target.value)} autoComplete="off" />
        </label>
        <label className={kelasLabel}>{jenis === "wordpress" ? "Application password" : "Kata sandi"}{awal ? " (kosongkan bila tidak diubah)" : ""}
          <input type="password" required={!awal} maxLength={500} className={kelasInput} value={sandi} onChange={(e) => setSandi(e.target.value)} autoComplete="new-password" data-sandi-baru />
        </label>
        {jenis === "wordpress" && (
          <label className={kelasLabel}>URL WordPress
            <input className={kelasInput} value={url} onChange={(e) => setUrl(e.target.value)} placeholder={domain ? `https://${domain}` : "https://domain-situs"} />
            <span className="text-[11px] font-normal text-gray-500">Kosongkan = https://{domain || "domain situs"}. Harus https dan memakai domain situs itu.</span>
          </label>
        )}
        <PesanGalat pesan={galat} />
        <div className="flex flex-wrap justify-between gap-2 pt-1">
          {awal ? <button type="button" className={kelasTombol} onClick={hapus} disabled={!!sibuk}>Hapus kredensial</button> : <span />}
          <button type="submit" className={kelasTombolUtama} disabled={!!sibuk}>{sibuk === "simpan" ? "Menyimpan…" : "Simpan"}</button>
        </div>
      </form>
    </Dialog>
  );
}
