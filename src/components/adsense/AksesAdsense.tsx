// src/components/adsense/AksesAdsense.tsx
// Bagian "Akses AdSense" di form Edit karyawan. Tampil hanya bila adsense-1.sql terpasang DAN yang membuka adalah akun
// @invisual.studio (database menolak selain itu → bagian tidak dirender sama sekali). Disimpan sendiri lewat tombolnya,
// tidak ikut tombol Simpan form karyawan; berlaku saat itu juga dan tercatat di log AdSense.
"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { LABEL_PERAN, PERAN_TIM, aturAkses, bacaAksesKaryawan, type PeranTim } from "@/lib/adsense/adsense";

export default function AksesAdsense({ idKaryawan }: { idKaryawan: string }) {
  const [awal, setAwal] = useState<{ peran: PeranTim | null; kapasitas: number | null; artikel_aktif: number } | null>(null);
  const [peran, setPeran] = useState<PeranTim | "">("");
  const [kapasitas, setKapasitas] = useState("3");
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null);

  useEffect(() => {
    let hidup = true;
    bacaAksesKaryawan(supabase, idKaryawan).then((r) => {
      if (!hidup || r.status !== "ok") return;
      setAwal(r);
      setPeran(r.peran || "");
      setKapasitas(String(r.kapasitas ?? 3));
    });
    return () => { hidup = false; };
  }, [idKaryawan]);

  if (!awal) return null;
  const kap = Math.round(Number(kapasitas));
  const berubah = (peran || null) !== awal.peran || (peran === "penulis" && kap !== awal.kapasitas);
  const kapSah = peran !== "penulis" || (Number.isFinite(kap) && kap >= 1 && kap <= 50);

  const simpan = async () => {
    if (!berubah || !kapSah) return;
    setSibuk(true);
    setPesan(null);
    const r = await aturAkses(supabase, idKaryawan, peran || null, peran === "penulis" ? kap : null);
    setSibuk(false);
    if (!r.ok) { setPesan({ ok: false, teks: r.pesan }); return; }
    setAwal({ ...awal, peran: peran || null, kapasitas: peran === "penulis" ? kap : null });
    setPesan({ ok: true, teks: peran ? `Tersimpan: ${LABEL_PERAN[peran]}. Menu AdSense muncul saat karyawan ini memuat ulang HRIS.` : "Tersimpan: tanpa akses. Menu AdSense tidak tampil lagi untuk karyawan ini." });
  };
  const cegahEnter = (e: React.KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); simpan(); } };   // jangan mengirim form karyawan

  return (
    <div className="bg-input p-5 rounded-xl border border-white/10" data-bagian-adsense>
      <h3 className="text-xs font-bold text-gray-400 uppercase mb-1 font-mono">Akses AdSense</h3>
      <p className="text-[11px] text-gray-500">
        {awal.peran ? `Saat ini: ${LABEL_PERAN[awal.peran]}${awal.peran === "penulis" ? ` · kapasitas ${awal.kapasitas} artikel (${awal.artikel_aktif} aktif)` : ""}.` : "Saat ini tanpa akses — menu AdSense tidak tampil untuk karyawan ini."}
        {" "}Disimpan lewat tombol di bawah, terpisah dari tombol simpan form ini.
      </p>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <label className="grid gap-1.5 text-xs font-semibold text-gray-400">Peran
          <select value={peran} onChange={(e) => { setPeran(e.target.value as PeranTim | ""); setPesan(null); }} className="rounded-lg border border-white/10 bg-input px-3 py-2 text-sm text-white focus:border-white/30 focus:outline-none" data-pilih-peran-adsense>
            <option value="">Tanpa akses (bawaan)</option>
            {PERAN_TIM.map((p) => <option key={p} value={p}>{LABEL_PERAN[p]}</option>)}
          </select>
        </label>
        {peran === "penulis" && (
          <label className="grid gap-1.5 text-xs font-semibold text-gray-400">Kapasitas artikel aktif
            <input type="number" min={1} max={50} value={kapasitas} onChange={(e) => setKapasitas(e.target.value)} onKeyDown={cegahEnter}
              className="w-28 rounded-lg border border-white/10 bg-input px-3 py-2 text-sm text-white focus:border-white/30 focus:outline-none" />
          </label>
        )}
        <button type="button" onClick={simpan} disabled={!berubah || !kapSah || sibuk} data-simpan-akses-adsense
          className="px-3 py-2 rounded-lg text-xs font-bold border bg-white/5 text-gray-200 border-white/10 hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed">
          {sibuk ? "Menyimpan…" : "Simpan akses AdSense"}
        </button>
      </div>
      {!kapSah && <p className="mt-2 text-xs text-red-300">Kapasitas penulis harus 1–50 artikel.</p>}
      {pesan && <p role={pesan.ok ? "status" : "alert"} className={`mt-2 text-xs ${pesan.ok ? "text-green-400" : "text-red-300"}`}>{pesan.teks}</p>}
    </div>
  );
}
