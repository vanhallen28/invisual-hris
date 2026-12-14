// src/components/management/bankide/FormIde.tsx — Ajukan / sunting ide. Ringkas untuk ponsel: 4 isian wajib, sisanya opsional.
// Saat judul diketik, ide yang mirip ditampilkan untuk mencegah ide kembar.
"use client";

import { useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/components/Toast";
import {
  LABEL_JENIS_KARYA, LABEL_PERAN_BI, LABEL_PLATFORM, LABEL_SUMBER, LABEL_USAHA, ideMirip,
  type Bukti, type Ide, type JenisKarya, type Platform, type Sumber, type Usaha,
} from "@/lib/management/bankIde";
import { ajukanIde, suntingIde } from "@/lib/management/bankIdeData";
import { PesanGalat, kelasInput, kelasLabel, kelasTombol, kelasTombolUtama } from "../ui";
import { LencanaStatus } from "./umum";
import type { KonteksBi } from "./TabBankIde";

const chip = (aktif: boolean) => `rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${aktif ? "border-white bg-white text-black" : "border-white/10 bg-white/[0.04] text-gray-300 hover:bg-white/[0.08]"}`;

export default function FormIde({ k, ide, induk, onSelesai, onBatal }: { k: KonteksBi; ide?: Ide; induk?: Ide | null; onSelesai: (id: string) => void; onBatal: () => void }) {
  const toast = useToast();
  const leader = k.saya.peran.filter((p) => p.startsWith("leader_"));
  const [isi, setIsi] = useState({
    judul: ide?.judul || "", sumber: (ide?.sumber || "") as Sumber | "", jenis: (ide?.jenis || "") as JenisKarya | "",
    platform: (ide?.platform || []) as Platform[], usaha: (ide?.usaha || "M") as Usaha, ringkasan: ide?.ringkasan || "",
    tenggat: ide?.tenggat_musiman || "", tenggatKet: ide?.tenggat_musiman_ket || "", induk: ide?.induk_id || induk?.id || "",
    sebagai: (leader[0] || "") as string,
  });
  const [bukti, setBukti] = useState<Bukti[]>(ide?.bukti || []);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState("");
  const mirip = useMemo(() => ideMirip(isi.judul, k.data.ide, 4, ide?.id), [isi.judul, k.data.ide, ide?.id]);
  const calonInduk = useMemo(() => k.data.ide.filter((i) => i.id !== ide?.id && ["selesai", "dipublikasikan", "dirilis", "arsip"].includes(i.status)), [k.data.ide, ide?.id]);
  const tambahan = !!(ide && (ide.ringkasan || ide.bukti.length || ide.tenggat_musiman || ide.induk_id)) || !!induk;

  const kirim = async () => {
    setGalat("");
    if (isi.judul.trim().length < 3) return setGalat("Isi judul ide (minimal 3 karakter).");
    if (!isi.sumber) return setGalat("Pilih sumber ide.");
    if (!isi.jenis) return setGalat("Pilih jenis karya.");
    if (!isi.platform.length) return setGalat("Pilih minimal satu platform tujuan.");
    const buktiSah = bukti.filter((b) => b.nilai.trim());
    const muatan = {
      judul: isi.judul.trim(), sumber: isi.sumber, jenis: isi.jenis, platform: isi.platform, usaha: isi.usaha, ringkasan: isi.ringkasan.trim(),
      bukti: buktiSah, tenggat_musiman: isi.tenggat || null, tenggat_musiman_ket: isi.tenggatKet.trim() || null, induk_id: isi.induk || null,
    };
    setSibuk(true);
    const r = ide ? await suntingIde(supabase, ide.id, ide.versi, muatan) : await ajukanIde(supabase, { ...muatan, sebagai: isi.sebagai || undefined });
    setSibuk(false);
    if (!r.ok) return setGalat(r.pesan || "Gagal menyimpan.");
    toast.sukses(ide ? `${ide.nomor} tersimpan.` : `${(r.data as { nomor?: string })?.nomor || "Ide"} tercatat — masuk antrean tinjau PM.`);
    await k.muatUlang();
    onSelesai(r.data?.id || ide?.id || "");
  };

  if (!ide && !leader.length) {
    return <div className="rounded-xl border border-white/10 bg-kartu p-5 text-sm text-gray-400">Ide diajukan oleh leader divisi (Marketplace, Sosmed, Service).</div>;
  }

  return (
    <form className="mx-auto max-w-2xl space-y-4 rounded-xl border border-white/10 bg-kartu p-4 sm:p-5" onSubmit={(e) => { e.preventDefault(); kirim(); }} data-form-ide>
      <div>
        <h3 className="text-sm font-bold text-white">{ide ? `Sunting ${ide.nomor}` : "Ajukan ide"}</h3>
        <p className="mt-0.5 text-xs text-gray-500">{ide ? "Bisa disunting selama belum diprioritaskan PM." : "Cukup judul, sumber, jenis, dan platform. Tanggal masuk dicap otomatis saat disimpan."}</p>
      </div>
      {!ide && leader.length > 1 && (
        <label className={kelasLabel}>Diajukan sebagai<select className={kelasInput} value={isi.sebagai} onChange={(e) => setIsi({ ...isi, sebagai: e.target.value })}>
          {leader.map((p) => <option key={p} value={p}>{LABEL_PERAN_BI[p]}</option>)}</select></label>
      )}
      <label className={kelasLabel}>Judul ide
        <input className={kelasInput} value={isi.judul} onChange={(e) => setIsi({ ...isi, judul: e.target.value })} maxLength={160} autoFocus={!ide}
          placeholder="mis. Template feed Instagram Ramadan untuk Canva" aria-describedby="mirip-ide" data-isian-ide="judul" />
      </label>
      {mirip.length > 0 && (
        <div id="mirip-ide" className="rounded-lg border border-amber-500/25 bg-amber-500/[0.07] p-3 text-xs" data-ide-mirip role="status">
          <p className="font-semibold text-amber-200">Ide mirip sudah ada — cek dulu agar tidak kembar:</p>
          <ul className="mt-1.5 space-y-1">
            {mirip.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-2 text-gray-300">
                <button type="button" className="font-mono text-tint underline cursor-pointer" onClick={() => k.buka(m.id)}>{(m as Ide).nomor}</button>
                <span className="min-w-0">{m.judul}</span><LencanaStatus s={m.status} />
              </li>
            ))}
          </ul>
        </div>
      )}
      <fieldset className="space-y-1.5">
        <legend className="text-xs font-semibold text-gray-400">Sumber ide</legend>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(LABEL_SUMBER) as Sumber[]).map((s) => (
            <button key={s} type="button" aria-pressed={isi.sumber === s} className={chip(isi.sumber === s)} onClick={() => setIsi({ ...isi, sumber: s })} data-pilih-sumber={s}>{LABEL_SUMBER[s]}</button>
          ))}
        </div>
      </fieldset>
      <label className={kelasLabel}>Jenis karya<select className={kelasInput} value={isi.jenis} onChange={(e) => setIsi({ ...isi, jenis: e.target.value as JenisKarya })} data-isian-ide="jenis">
        <option value="">Pilih jenis…</option>{(Object.keys(LABEL_JENIS_KARYA) as JenisKarya[]).map((j) => <option key={j} value={j}>{LABEL_JENIS_KARYA[j]}</option>)}</select></label>
      <fieldset className="space-y-1.5">
        <legend className="text-xs font-semibold text-gray-400">Platform tujuan <span className="font-normal text-gray-500">(boleh lebih dari satu)</span></legend>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(LABEL_PLATFORM) as Platform[]).map((p) => {
            const on = isi.platform.includes(p);
            return <button key={p} type="button" aria-pressed={on} className={chip(on)} data-pilih-platform={p}
              onClick={() => setIsi({ ...isi, platform: on ? isi.platform.filter((x) => x !== p) : [...isi.platform, p] })}>{LABEL_PLATFORM[p]}</button>;
          })}
        </div>
      </fieldset>
      <fieldset className="space-y-1.5">
        <legend className="text-xs font-semibold text-gray-400">Estimasi usaha</legend>
        <div className="grid grid-cols-3 gap-1.5">
          {(Object.keys(LABEL_USAHA) as Usaha[]).map((u) => (
            <button key={u} type="button" aria-pressed={isi.usaha === u} className={chip(isi.usaha === u)} onClick={() => setIsi({ ...isi, usaha: u })} data-pilih-usaha={u}>{LABEL_USAHA[u]}</button>
          ))}
        </div>
      </fieldset>
      <details open={tambahan} className="rounded-lg border border-white/10 p-3">
        <summary className="cursor-pointer select-none text-xs font-semibold text-gray-300">Tambahan (opsional): ringkasan, bukti, tenggat musiman, ide induk</summary>
        <div className="mt-3 space-y-3">
          <label className={kelasLabel}>Ringkasan<textarea className={`${kelasInput} min-h-[72px]`} value={isi.ringkasan} maxLength={2000} onChange={(e) => setIsi({ ...isi, ringkasan: e.target.value })} /></label>
          <div className="space-y-2">
            <p className="text-xs font-semibold text-gray-400">Bukti pendukung <span className="font-normal text-gray-500">(tautan, angka penjualan/pencarian/reach, catatan, tautan gambar)</span></p>
            {bukti.map((b, n) => (
              <div key={n} className="grid gap-1.5 sm:grid-cols-[120px_1fr_1.4fr_auto]" data-baris-bukti>
                <select className={kelasInput} value={b.jenis} aria-label="Jenis bukti" onChange={(e) => setBukti(bukti.map((x, i) => i === n ? { ...x, jenis: e.target.value as Bukti["jenis"] } : x))}>
                  <option value="angka">Angka</option><option value="tautan">Tautan</option><option value="catatan">Catatan</option><option value="gambar">Gambar (tautan)</option>
                </select>
                <input className={kelasInput} value={b.label} maxLength={80} placeholder="Label, mis. Penjualan 30 hari" aria-label="Label bukti" onChange={(e) => setBukti(bukti.map((x, i) => i === n ? { ...x, label: e.target.value } : x))} />
                <input className={kelasInput} value={b.nilai} maxLength={500} placeholder={b.jenis === "tautan" || b.jenis === "gambar" ? "https://…" : "Nilai"} aria-label="Nilai bukti" onChange={(e) => setBukti(bukti.map((x, i) => i === n ? { ...x, nilai: e.target.value } : x))} />
                <button type="button" className={kelasTombol} onClick={() => setBukti(bukti.filter((_, i) => i !== n))} aria-label="Hapus bukti">Hapus</button>
              </div>
            ))}
            {bukti.length < 10 && <button type="button" className={kelasTombol} onClick={() => setBukti([...bukti, { jenis: "angka", label: "", nilai: "" }])} data-tambah-bukti>+ Bukti</button>}
          </div>
          <div className="grid gap-2 sm:grid-cols-[180px_1fr]">
            <label className={kelasLabel}>Tenggat musiman<input type="date" className={kelasInput} value={isi.tenggat} onChange={(e) => setIsi({ ...isi, tenggat: e.target.value })} /></label>
            <label className={kelasLabel}>Keterangan<input className={kelasInput} value={isi.tenggatKet} maxLength={120} placeholder="mis. Harus siap sebelum awal Ramadan" onChange={(e) => setIsi({ ...isi, tenggatKet: e.target.value })} /></label>
          </div>
          <label className={kelasLabel}>Ide induk <span className="font-normal text-gray-500">(untuk ide turunan dari data penjualan/review)</span>
            <select className={kelasInput} value={isi.induk} onChange={(e) => setIsi({ ...isi, induk: e.target.value })}>
              <option value="">Tidak ada</option>{calonInduk.map((i) => <option key={i.id} value={i.id}>{i.nomor} · {i.judul}</option>)}</select></label>
        </div>
      </details>
      <PesanGalat pesan={galat} />
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" className={kelasTombol} onClick={onBatal} disabled={sibuk}>Batal</button>
        <button type="submit" className={kelasTombolUtama} disabled={sibuk} data-kirim-ide>{sibuk ? "Menyimpan…" : ide ? "Simpan" : "Ajukan ide"}</button>
      </div>
    </form>
  );
}
