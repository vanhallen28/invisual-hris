// src/components/adsense/TabImpor.tsx — impor CSV (manajer): pratinjau & pemeriksaan di browser, lalu dikirim bertahap ke
// Supabase dan diterapkan database dalam satu transaksi (semua atau tidak sama sekali). Berkas tidak disimpan.
"use client";

import { useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { kelasInput, kelasLabel, kelasTombol, kelasTombolUtama } from "@/components/management/ui";
import { BATAS_BYTE, JENIS_IMPOR, URUTAN_IMPOR, kirimImpor, periksaCsv, type HasilImpor, type HasilPeriksa, type JenisImpor } from "@/lib/adsense/impor";
import { Gulir, Kartu, kelasTd, kelasTh, type PropsTab } from "./ui";

export default function TabImpor({ d, segarkan }: PropsTab) {
  const [jenis, setJenis] = useState<JenisImpor>("laporan-adsense");
  const [berkas, setBerkas] = useState<{ nama: string; periksa: HasilPeriksa } | null>(null);
  const [kirim, setKirim] = useState<{ terkirim: number; total: number } | null>(null);
  const [hasil, setHasil] = useState<HasilImpor | null>(null);
  const masukan = useRef<HTMLInputElement>(null);
  const J = JENIS_IMPOR[jenis];

  const ruj = { hariIni: d.hari_ini, akun: d.akun, fb: d.fb, situs: d.situs, pemilik: d.pemilik };
  const reset = () => { setBerkas(null); setHasil(null); if (masukan.current) masukan.current.value = ""; };
  const pilih = async (f: File | undefined) => {
    setHasil(null);
    if (!f) { setBerkas(null); return; }
    if (f.size > BATAS_BYTE) { setBerkas({ nama: f.name, periksa: { henti: "Berkas lebih dari 4 MB." } }); return; }
    const teks = await f.text();
    setBerkas({ nama: f.name, periksa: periksaCsv(jenis, teks, f.size, ruj) });
  };
  const unduhContoh = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([J.contoh], { type: "text/csv;charset=utf-8" }));
    a.download = `contoh-${J.berkas}`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const terapkan = async () => {
    if (!berkas || "henti" in berkas.periksa || berkas.periksa.jumlahGalat) return;
    const p = berkas.periksa;
    setKirim({ terkirim: 0, total: p.baris.length });
    const h = await kirimImpor(supabase, jenis, berkas.nama, p.kepala, p.baris, (terkirim, total) => setKirim({ terkirim, total }));
    setKirim(null);
    setHasil(h);
    if (h.ok) { setBerkas(null); if (masukan.current) masukan.current.value = ""; await segarkan(); }
  };

  const p = berkas?.periksa;
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]" data-impor-adsense>
      <Kartu judul="Unggah CSV" sub="UTF-8, pemisah koma, baris pertama nama kolom. Maks. 4 MB dan 20.000 baris. Berkas tidak disimpan; yang tercatat hanya ringkasan di log.">
        <div className="grid gap-4">
          <label className={kelasLabel}>Jenis berkas
            <select className={kelasInput} value={jenis} onChange={(e) => { setJenis(e.target.value as JenisImpor); reset(); }} data-jenis-impor>
              {URUTAN_IMPOR.map((k) => <option key={k} value={k}>{JENIS_IMPOR[k].berkas} — {JENIS_IMPOR[k].judul}</option>)}
            </select>
          </label>
          <div className="grid gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] p-3 text-xs text-gray-300">
            <p><span className="font-bold text-white">Kolom wajib:</span> <span className="font-mono">{J.kolom.join(", ")}</span></p>
            <p><span className="font-bold text-white">Kunci unik:</span> {J.kunci.join(" + ")} · impor ulang memperbarui, tidak menggandakan</p>
            <p className="text-gray-400">{J.catatan}</p>
          </div>
          <label className={kelasLabel}>Berkas .csv
            <input ref={masukan} type="file" accept=".csv,text/csv" className={`${kelasInput} file:mr-3 file:rounded-md file:border-0 file:bg-white/10 file:px-3 file:py-1 file:text-xs file:font-bold file:text-gray-200`}
              onChange={(e) => pilih(e.target.files?.[0])} disabled={!!kirim} data-berkas-impor />
          </label>
          <div className="flex flex-wrap gap-2"><button type="button" className={kelasTombol} onClick={unduhContoh}>Unduh contoh {J.berkas}</button></div>
        </div>
      </Kartu>

      <Kartu judul="Pratinjau" sub={berkas ? berkas.nama : "Pilih berkas untuk melihat pratinjau sebelum data disimpan."}>
        <div className="grid gap-4" aria-live="polite">
          {hasil?.ok && (
            <p role="status" className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300" data-impor-berhasil>
              Impor selesai: {hasil.baru} baru, {hasil.diperbarui} diperbarui dari {hasil.jumlah} baris. Berkas tidak disimpan; ringkasan masuk log.
            </p>
          )}
          {hasil && !hasil.ok && (
            <div role="alert" className="rounded-lg border border-red-500/25 bg-red-500/10 px-3 py-2 text-sm text-red-200" data-impor-ditolak>
              <p className="font-bold">Database menolak berkas — tidak ada yang berubah.</p>
              {"pesan" in hasil ? <p className="mt-1">{hasil.pesan}</p> : (
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs">{hasil.galat.map((g) => <li key={g}>{g}</li>)}
                  {hasil.jumlahGalat > hasil.galat.length && <li>… dan {hasil.jumlahGalat - hasil.galat.length} galat lain</li>}</ul>
              )}
            </div>
          )}
          {!p ? (!hasil && <p className="text-sm text-gray-400">Belum ada berkas.</p>) : "henti" in p ? (
            <div role="alert" className="rounded-lg border border-red-500/25 bg-red-500/10 px-3 py-2 text-sm text-red-200" data-impor-henti>
              <p className="font-bold">Impor dihentikan</p><p>{p.henti}</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2">
                <Angka label="Baris siap" nilai={p.siap.toLocaleString("id-ID")} />
                <Angka label="Galat" nilai={p.jumlahGalat.toLocaleString("id-ID")} merah={p.jumlahGalat > 0} />
                <Angka label="Bila diterapkan" nilai={p.jumlahGalat ? "Seluruh berkas ditolak" : "Semua baris disimpan"} kecil />
              </div>
              {p.jumlahGalat > 0 && (
                <ul className="max-h-56 list-disc space-y-0.5 overflow-y-auto rounded-lg border border-red-500/25 bg-red-500/[0.06] py-2 pl-7 pr-3 text-xs text-red-200" data-galat-impor>
                  {p.galat.map((g) => <li key={g}>{g}</li>)}
                  {p.jumlahGalat > p.galat.length && <li>… dan {p.jumlahGalat - p.galat.length} galat lain</li>}
                </ul>
              )}
              <Gulir>
                <table className="w-full min-w-[520px] text-left text-sm">
                  <thead><tr><th className={kelasTh}>Baris</th>{p.kepala.map((k, i) => <th key={i} className={kelasTh}>{k}</th>)}</tr></thead>
                  <tbody>{p.baris.slice(0, 8).map((r, i) => (
                    <tr key={i}><td className={`${kelasTd} font-mono text-xs text-gray-500`}>{i + 2}</td>{p.kepala.map((_, j) => <td key={j} className={`${kelasTd} whitespace-nowrap`}>{r[j] ?? ""}</td>)}</tr>
                  ))}</tbody>
                </table>
              </Gulir>
              {p.baris.length > 8 && <p className="text-xs text-gray-500">Menampilkan 8 dari {p.baris.length.toLocaleString("id-ID")} baris.</p>}
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" className={kelasTombolUtama} disabled={p.jumlahGalat > 0 || !!kirim} onClick={terapkan} data-terapkan-impor>
                  {kirim ? `Mengunggah ${kirim.terkirim.toLocaleString("id-ID")} dari ${kirim.total.toLocaleString("id-ID")}…` : `Terapkan ${p.baris.length.toLocaleString("id-ID")} baris`}
                </button>
                {p.jumlahGalat > 0 && <span className="text-xs text-gray-400">Tidak ada impor sebagian: perbaiki berkas lalu pilih ulang.</span>}
              </div>
            </>
          )}
        </div>
      </Kartu>
    </div>
  );
}

function Angka({ label, nilai, merah, kecil }: { label: string; nilai: string; merah?: boolean; kecil?: boolean }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.03] p-3">
      <p className="text-[11px] font-semibold text-gray-400">{label}</p>
      <p className={`mt-1 font-bold tabular-nums ${kecil ? "text-xs leading-snug" : "text-xl"} ${merah ? "text-red-300" : "text-white"}`}>{nilai}</p>
    </div>
  );
}
