// src/components/adsense/TabPengingat.tsx — pengingat email 07.00 WIB (manajer): mode Simulasi/Aktif, antrean jalan
// berikutnya, riwayat 30 hari. Pengiriman sendiri dijalankan Vercel Cron (/api/adsense/pengingat), bukan dari halaman ini.
"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Lencana, PesanGalat, kelasTombol, kelasTombolUtama } from "@/components/management/ui";
import { RPC_TIDAK_ADA, panggil, tglPendek, waktuWib } from "@/lib/adsense/adsense";
import { LABEL_PENGINGAT, type JenisPengingat } from "@/lib/adsense/pengingat";
import { Gulir, Kartu, kelasTabel, kelasTd, kelasTh, type PropsTab } from "./ui";

type Antre = { jenis: JenisPengingat; judul: string; penerima: string; penerima_nama: string | null; terkirim: string | null };
type Riwayat = { waktu: string; jenis: JenisPengingat; judul: string; penerima: string; status: "simulasi" | "terkirim" | "gagal"; pesan: string | null };
type Data = { mode: "simulasi" | "aktif"; tanggal: string; manajer: number; antrean: Antre[]; riwayat: Riwayat[] };
type Muat = { status: "memuat" } | { status: "ok"; data: Data } | { status: "belum" } | { status: "galat"; pesan: string };
async function ambilPengingat(): Promise<Muat> {
  try {
    const { data, error } = await supabase.rpc("adsense_pengingat");
    if (error) return RPC_TIDAK_ADA(error) ? { status: "belum" } : { status: "galat", pesan: error.message };
    return { status: "ok", data: { mode: data?.mode === "aktif" ? "aktif" : "simulasi", tanggal: String(data?.tanggal || ""), manajer: Number(data?.manajer) || 0,
      antrean: Array.isArray(data?.antrean) ? data.antrean : [], riwayat: Array.isArray(data?.riwayat) ? data.riwayat : [] } };
  } catch (e) {
    return { status: "galat", pesan: e instanceof Error ? e.message : "Gagal memuat." };
  }
}

export default function TabPengingat({ d }: PropsTab) {
  const [muat, setMuat] = useState<Muat>({ status: "memuat" });
  const [tanya, setTanya] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  const segarkan = useCallback(async () => { setMuat(await ambilPengingat()); }, []);
  useEffect(() => {
    let hidup = true;
    ambilPengingat().then((m) => { if (hidup) setMuat(m); });
    return () => { hidup = false; };
  }, []);

  if (muat.status === "memuat") return <p className="py-10 text-center text-sm text-gray-500" aria-busy="true">Memuat pengingat…</p>;
  if (muat.status === "belum") return <Kartu judul="Pengingat"><p className="text-sm text-gray-400">Pengingat aktif setelah adsense-2.sql dijalankan.</p></Kartu>;
  if (muat.status === "galat") return <Kartu judul="Pengingat"><PesanGalat pesan={muat.pesan} /></Kartu>;
  const p = muat.data;
  const sim = p.mode === "simulasi";
  const tahun = d.hari_ini.slice(0, 4);
  const atur = async (mode: "simulasi" | "aktif") => {
    setSibuk(true); setGalat(null);
    const h = await panggil(supabase, "adsense_atur_pengingat", { p_mode: mode });
    setSibuk(false); setTanya(false);
    if (!h.ok) { setGalat(h.pesan); return; }
    await segarkan();
  };

  return (
    <div className="space-y-5" data-pengingat-adsense data-mode-pengingat={p.mode}>
      <Kartu judul={`Antrean · ${tglPendek(p.tanggal, tahun)} 07.00 WIB`}
        sub={sim
          ? "Mode simulasi: tidak ada email yang dikirim; tiap pengingat hanya dicatat di riwayat."
          : "Mode aktif: email dikirim lewat Resend. Bila kunci Resend belum diset di server, tetap disimulasikan. Gagal kirim dicoba lagi hari kerja berikutnya."}
        aksi={
          <span role="group" aria-label="Mode kirim" className="inline-flex overflow-hidden rounded-lg border border-white/10">
            {(["simulasi", "aktif"] as const).map((m) => (
              <button key={m} type="button" aria-pressed={p.mode === m} disabled={sibuk}
                className={`px-3 py-2 text-xs font-bold ${p.mode === m ? "bg-white text-black" : "bg-white/5 text-gray-300 hover:bg-white/10"}`}
                onClick={() => { if (m === p.mode) return; if (m === "aktif") setTanya(true); else atur("simulasi"); }} data-mode={m}>
                {m === "simulasi" ? "Simulasi" : "Aktif"}
              </button>
            ))}
          </span>
        }>
        <PesanGalat pesan={galat} />
        {tanya && (
          <div role="alertdialog" aria-label="Aktifkan pengingat email" className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-3 text-sm text-amber-100" data-tanya-aktif>
            <span className="min-w-0 flex-1">Email sungguhan akan dikirim ke karyawan berperan AdSense setiap hari kerja pukul 07.00 WIB. Aktifkan?</span>
            <button type="button" className={kelasTombolUtama} disabled={sibuk} onClick={() => atur("aktif")} data-ya-aktif>Ya, aktifkan</button>
            <button type="button" className={kelasTombol} disabled={sibuk} onClick={() => setTanya(false)}>Batal</button>
          </div>
        )}
        {p.manajer === 0 && (
          <p className="mb-4 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-100" data-tanpa-manajer>
            Belum ada karyawan berperan Manajer dengan email. Pengingat review, artikel, dan anggaran tidak punya penerima. Atur di Karyawan → Edit karyawan → Akses AdSense.
          </p>
        )}
        {p.antrean.length === 0 ? <p className="text-sm text-gray-400">Tidak ada yang perlu diingatkan untuk jalan berikutnya.</p> : (
          <Gulir>
            <table className={kelasTabel}>
              <thead><tr><th className={kelasTh}>Jenis</th><th className={kelasTh}>Tentang</th><th className={kelasTh}>Penerima</th><th className={kelasTh}>Status</th></tr></thead>
              <tbody>
                {p.antrean.map((a, i) => (
                  <tr key={i}>
                    <td className={`${kelasTd} whitespace-nowrap`}>{LABEL_PENGINGAT[a.jenis] || a.jenis}</td>
                    <td className={`${kelasTd} text-white`}>{a.judul}</td>
                    <td className={kelasTd}><p className="text-white">{a.penerima_nama || "—"}</p><p className="text-xs text-gray-500">{a.penerima}</p></td>
                    <td className={kelasTd}>
                      {a.terkirim ? <><Lencana>Dilewati</Lencana><span className="mt-1 block text-[11px] text-gray-500">sudah terkirim {waktuWib(a.terkirim)}</span></>
                        : <Lencana warna={sim ? "ungu" : "hijau"}>{sim ? "Akan disimulasikan" : "Akan dikirim"}</Lencana>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Gulir>
        )}
        <p className="mt-3 text-xs text-gray-500">
          Satu email ringkas per penerima, hanya hari kerja. Pengingat yang sama tidak dikirim dua kali di hari yang sama; anggaran Facebook Ads sekali per bulan per tingkat. Hanya email.
        </p>
      </Kartu>

      <Kartu judul="Riwayat · 30 hari">
        {p.riwayat.length === 0 ? <p className="text-sm text-gray-400">Belum ada pengingat yang dijalankan.</p> : (
          <Gulir>
            <table className={kelasTabel}>
              <thead><tr><th className={kelasTh}>Waktu</th><th className={kelasTh}>Jenis</th><th className={kelasTh}>Tentang</th><th className={kelasTh}>Penerima</th><th className={kelasTh}>Status</th></tr></thead>
              <tbody>
                {p.riwayat.map((r, i) => (
                  <tr key={i}>
                    <td className={`${kelasTd} whitespace-nowrap text-xs`}>{waktuWib(r.waktu)}</td>
                    <td className={`${kelasTd} whitespace-nowrap`}>{LABEL_PENGINGAT[r.jenis] || r.jenis}</td>
                    <td className={kelasTd}>{r.judul}</td>
                    <td className={`${kelasTd} text-xs`}>{r.penerima}</td>
                    <td className={kelasTd}>
                      <Lencana warna={r.status === "terkirim" ? "hijau" : r.status === "gagal" ? "merah" : "ungu"}>{r.status === "terkirim" ? "Terkirim" : r.status === "gagal" ? "Gagal" : "Simulasi"}</Lencana>
                      {r.pesan && <span className="mt-1 block text-[11px] text-gray-500">{r.pesan}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Gulir>
        )}
      </Kartu>
    </div>
  );
}
