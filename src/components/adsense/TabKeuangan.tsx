// src/components/adsense/TabKeuangan.tsx — ringkasan pendapatan/biaya per situs dan rekonsiliasi pembayaran (manajer).
// Data dari adsense_keuangan (adsense-2.sql), dimuat saat tab dibuka. Keuangan HRIS (skema finance) tidak dibaca.
"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Lencana, PesanGalat, kelasInput, kelasTombol } from "@/components/management/ui";
import { RPC_TIDAK_ADA, panggil, rupiah, tglPendek } from "@/lib/adsense/adsense";
import { BATAS_SELISIH, csvRingkasan, namaBulan, normalKeuangan, roi, statusRekon, totalKeuangan, type BarisRekon, type DataKeuangan } from "@/lib/adsense/keuangan";
import { Gulir, Kartu, kelasTabel, kelasTd, kelasTh, type PropsTab } from "./ui";

type Muat = { status: "memuat" } | { status: "ok"; data: DataKeuangan } | { status: "belum" } | { status: "galat"; pesan: string };
const persen = (n: number | null) => (n == null ? "—" : `${n}%`);
async function ambilKeuangan(b: string | null): Promise<Muat> {
  try {
    const { data, error } = await supabase.rpc("adsense_keuangan", b ? { p_bulan: b } : {});
    if (error) return RPC_TIDAK_ADA(error) ? { status: "belum" } : { status: "galat", pesan: error.message };
    return { status: "ok", data: normalKeuangan(data) };
  } catch (e) {
    return { status: "galat", pesan: e instanceof Error ? e.message : "Gagal memuat." };
  }
}

export default function TabKeuangan({ d }: PropsTab) {
  const [bulan, setBulan] = useState<string | null>(null);
  const [muat, setMuat] = useState<Muat>({ status: "memuat" });

  const segarkan = useCallback(async (b: string | null) => { setMuat(await ambilKeuangan(b)); }, []);
  useEffect(() => {
    let hidup = true;
    ambilKeuangan(bulan).then((m) => { if (hidup) setMuat(m); });
    return () => { hidup = false; };
  }, [bulan]);

  if (muat.status === "memuat") return <p className="py-10 text-center text-sm text-gray-500" aria-busy="true">Memuat keuangan…</p>;
  if (muat.status === "belum") return <Kartu judul="Keuangan"><p className="text-sm text-gray-400">Keuangan aktif setelah adsense-2.sql dijalankan.</p></Kartu>;
  if (muat.status === "galat") return <Kartu judul="Keuangan"><PesanGalat pesan={muat.pesan} /></Kartu>;
  const k = muat.data;
  const t = totalKeuangan(k);
  const unduh = () => {
    const blob = new Blob([csvRingkasan(k)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `ringkasan-adsense-${k.bulan.slice(0, 7)}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const tahun = d.hari_ini.slice(0, 4);

  return (
    <div className="space-y-5" data-keuangan-adsense>
      <Kartu judul={`Ringkasan ${namaBulan(k.bulan)}`}
        sub={`Pendapatan dari laporan AdSense, biaya dari laporan Facebook Ads yang diimpor. Laporan terakhir: AdSense ${tglPendek(k.laporan_terakhir.adsense, tahun)}, Facebook ${tglPendek(k.laporan_terakhir.facebook, tahun)}.`}
        aksi={<>
          <label className="sr-only" htmlFor="bulan-keuangan">Bulan</label>
          <select id="bulan-keuangan" className={`${kelasInput.replace("w-full ", "")} w-44`} value={k.bulan} onChange={(e) => { setMuat({ status: "memuat" }); setBulan(e.target.value); }} data-pilih-bulan>
            {Array.from(new Set([k.bulan, ...k.bulan_data])).sort().reverse().map((m) => <option key={m} value={m}>{namaBulan(m)}</option>)}
          </select>
          <button type="button" className={kelasTombol} onClick={unduh} data-unduh-csv>Unduh CSV</button>
        </>}>
        <Gulir>
          <table className={kelasTabel}>
            <thead><tr><th className={kelasTh}>Situs</th><th className={`${kelasTh} text-right`}>Pendapatan</th><th className={`${kelasTh} text-right`}>Biaya iklan</th><th className={`${kelasTh} text-right`}>Laba</th><th className={`${kelasTh} text-right`}>ROI</th></tr></thead>
            <tbody>
              {k.situs.map((s) => (
                <tr key={s.website_id}>
                  <td className={kelasTd}><p className="font-semibold text-white">{s.domain}</p><p className="text-xs text-gray-500">{s.nama}</p></td>
                  <td className={`${kelasTd} text-right tabular-nums`}>{rupiah(s.pendapatan)}</td>
                  <td className={`${kelasTd} text-right tabular-nums`}>{rupiah(s.biaya)}</td>
                  <td className={`${kelasTd} text-right tabular-nums ${s.pendapatan - s.biaya < 0 ? "text-red-300" : ""}`}>{rupiah(s.pendapatan - s.biaya)}</td>
                  <td className={`${kelasTd} text-right tabular-nums`}>{persen(roi(s.pendapatan, s.biaya))}</td>
                </tr>
              ))}
              {(k.tanpa_situs.pendapatan > 0 || k.tanpa_situs.biaya > 0) && (
                <tr>
                  <td className={kelasTd}><p className="text-white">Akun tanpa situs</p><p className="text-xs text-gray-500">hubungkan akun ke situs di Akun iklan</p></td>
                  <td className={`${kelasTd} text-right tabular-nums`}>{rupiah(k.tanpa_situs.pendapatan)}</td>
                  <td className={`${kelasTd} text-right tabular-nums`}>{rupiah(k.tanpa_situs.biaya)}</td>
                  <td className={`${kelasTd} text-right tabular-nums`}>{rupiah(k.tanpa_situs.pendapatan - k.tanpa_situs.biaya)}</td>
                  <td className={`${kelasTd} text-right tabular-nums`}>{persen(roi(k.tanpa_situs.pendapatan, k.tanpa_situs.biaya))}</td>
                </tr>
              )}
              <tr data-total-keuangan>
                <td className={`${kelasTd} font-bold text-white`}>Total</td>
                <td className={`${kelasTd} text-right font-bold tabular-nums text-white`}>{rupiah(t.pendapatan)}</td>
                <td className={`${kelasTd} text-right font-bold tabular-nums text-white`}>{rupiah(t.biaya)}</td>
                <td className={`${kelasTd} text-right font-bold tabular-nums text-white`}>{rupiah(t.laba)}</td>
                <td className={`${kelasTd} text-right font-bold tabular-nums text-white`}>{persen(t.roi)}</td>
              </tr>
            </tbody>
          </table>
        </Gulir>
        <p className="mt-3 text-xs text-gray-500">
          {k.hari_laporan} hari berlaporan AdSense di bulan ini. Total dihitung dari baris per situs. Keuangan HRIS tidak dibaca dan tidak diubah.
        </p>
      </Kartu>

      <Rekonsiliasi rekon={k.rekon} tahun={tahun} segarkan={() => segarkan(bulan)} />
    </div>
  );
}

function Rekonsiliasi({ rekon, tahun, segarkan }: { rekon: BarisRekon[]; tahun: string; segarkan: () => Promise<void> }) {
  return (
    <Kartu judul="Rekonsiliasi pembayaran"
      sub={`Selisih = saldo tercatat di laporan AdSense − dana diterima di rekening. Ditandai bila lebih dari ${rupiah(BATAS_SELISIH)}. Disimpan per situs per bulan (6 bulan terakhir).`}>
      {rekon.length === 0 ? <p className="text-sm text-gray-400">Belum ada laporan AdSense bulan-bulan lalu untuk dicocokkan.</p> : (
        <Gulir>
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead><tr>
              <th className={kelasTh}>Situs</th><th className={kelasTh}>Periode</th><th className={`${kelasTh} text-right`}>Saldo tercatat</th>
              <th className={kelasTh}>Dana diterima</th><th className={kelasTh}>Catatan</th><th className={`${kelasTh} text-right`}>Selisih</th><th className={kelasTh}>Status</th><th className={kelasTh}><span className="sr-only">Aksi</span></th>
            </tr></thead>
            <tbody>{rekon.map((r) => <BarisRekonsiliasi key={`${r.website_id}-${r.periode}`} r={r} tahun={tahun} segarkan={segarkan} />)}</tbody>
          </table>
        </Gulir>
      )}
    </Kartu>
  );
}

function BarisRekonsiliasi({ r, tahun, segarkan }: { r: BarisRekon; tahun: string; segarkan: () => Promise<void> }) {
  const [diterima, setDiterima] = useState(r.diterima == null ? "" : String(r.diterima));
  const [catatan, setCatatan] = useState(r.catatan || "");
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const angka = diterima.replace(/\D/g, "");
  const nilai = angka === "" ? null : Number(angka);
  const berubah = nilai !== r.diterima || (catatan.trim() || null) !== (r.catatan || null);
  const st = statusRekon(r.tercatat, nilai);
  const simpan = async () => {
    setSibuk(true); setGalat(null);
    const h = await panggil(supabase, "adsense_simpan_rekonsiliasi", { p_website_id: r.website_id, p_periode: r.periode, p_diterima: nilai, p_catatan: catatan.trim() || null });
    setSibuk(false);
    if (!h.ok) { setGalat(h.pesan); return; }
    await segarkan();
  };
  return (
    <tr data-rekon={`${r.website_id}-${r.periode}`}>
      <td className={`${kelasTd} text-white`}>{r.domain}</td>
      <td className={`${kelasTd} whitespace-nowrap`}>{namaBulan(r.periode)}</td>
      <td className={`${kelasTd} text-right tabular-nums`}>{rupiah(r.tercatat)}</td>
      <td className={kelasTd}>
        <input className={`${kelasInput} w-36 tabular-nums`} inputMode="numeric" aria-label={`Dana diterima ${r.domain} ${namaBulan(r.periode)}`} placeholder="Rp"
          value={diterima} onChange={(e) => setDiterima(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && berubah) simpan(); }} />
        {galat && <p role="alert" className="mt-1 text-xs text-red-300">{galat}</p>}
      </td>
      <td className={kelasTd}>
        <input className={`${kelasInput} w-40`} maxLength={300} aria-label={`Catatan ${r.domain} ${namaBulan(r.periode)}`} placeholder="mis. transfer 21"
          value={catatan} onChange={(e) => setCatatan(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && berubah) simpan(); }} />
        {r.diubah_pada && <p className="mt-1 text-[11px] text-gray-500">{r.diubah_oleh || "—"} · {tglPendek(r.diubah_pada.slice(0, 10), tahun)}</p>}
      </td>
      <td className={`${kelasTd} text-right tabular-nums`}>{st.selisih == null ? "—" : rupiah(st.selisih)}</td>
      <td className={kelasTd}>
        <Lencana warna={st.status === "cocok" ? "hijau" : st.status === "selisih" ? "merah" : "abu"}>
          {st.status === "cocok" ? "Cocok" : st.status === "selisih" ? `Selisih > ${rupiah(BATAS_SELISIH)}` : "Belum diisi"}
        </Lencana>
      </td>
      <td className={`${kelasTd} text-right`}>
        <button type="button" className={kelasTombol} disabled={!berubah || sibuk} onClick={simpan}>{sibuk ? "Menyimpan…" : "Simpan"}</button>
      </td>
    </tr>
  );
}
