// src/components/management/bankide/DetailIde.tsx — Detail ide: semua data, linimasa status, komentar, riwayat lengkap, tombol sesuai peran.
"use client";

import { useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/components/Toast";
import { isoWib } from "@/lib/management/hariKerja";
import {
  LABEL_AKSI, LABEL_DIVISI_BI, LABEL_JENIS_KARYA, LABEL_PERAN_BI, LABEL_PLATFORM, LABEL_STATUS_IDE, LABEL_SUMBER, LABEL_USAHA,
  aksiTersedia, jamKerjaIde, lamaJeda, qcTerlambat, skorBantu, teksSkor, tenggatTerdekat, tglBi, waktuBi, type Ide,
} from "@/lib/management/bankIde";
import { tambahKomentar } from "@/lib/management/bankIdeData";
import { Lencana, PesanGalat, kelasInput, kelasTombol, kelasTombolUtama } from "../ui";
import { Bagian, Isian, LencanaStatus, TombolSalin } from "./umum";
import DialogAksi, { LABEL_TOMBOL } from "./DialogAksi";
import FormIde from "./FormIde";
import type { KonteksBi } from "./TabBankIde";

const UTAMA = new Set(["tinjau", "tugaskan", "mulai", "kirim_qc", "qc_lolos", "publikasikan", "rilis", "minta_ambil", "lanjut"]);
const rupiah = (n: number | null) => (n == null ? "—" : `Rp${n.toLocaleString("id-ID")}`);
const tautan = (u: string | null) => (u ? <a href={u} target="_blank" rel="noreferrer" className="break-all text-tint underline">{u}</a> : "—");
const teksNilai = (x: unknown): string => {
  if (x == null || x === "") return "—";
  if (Array.isArray(x)) return x.length ? x.map((v) => (typeof v === "object" ? JSON.stringify(v) : String(v))).join(", ") : "—";
  if (typeof x === "object") return JSON.stringify(x);
  const s = String(x);
  return /^\d{4}-\d{2}-\d{2}T/.test(s) ? waktuBi(s) : s.length > 80 ? `${s.slice(0, 80)}…` : s;
};

export default function DetailIde({ ide, k, onKembali }: { ide: Ide; k: KonteksBi; onKembali: () => void }) {
  const toast = useToast();
  const [aksi, setAksi] = useState<string | null>(null);
  const [sunting, setSunting] = useState(false);
  const [turunan, setTurunan] = useState(false);
  const [komentar, setKomentar] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState("");
  const sekarang = useMemo(() => new Date(), []);
  const tersedia = aksiTersedia(ide, { peran: k.saya.peran, idkSaya: k.saya.idk, uidSaya: k.saya.uid, pengaturan: k.data.pengaturan });
  const riwayat = k.data.riwayat.filter((r) => r.ide_id === ide.id);
  const jeda = k.data.jeda.filter((j) => j.ide_id === ide.id);
  const qc = k.data.qc.filter((q) => q.ide_id === ide.id).sort((a, b) => a.putaran - b.putaran);
  const kom = k.data.komentar.filter((c) => c.ide_id === ide.id);
  const induk = ide.induk_id ? k.data.ide.find((i) => i.id === ide.induk_id) : null;
  const ke = ide.digabung_ke ? k.data.ide.find((i) => i.id === ide.digabung_ke) : null;
  const turun = k.data.ide.filter((i) => i.induk_id === ide.id);
  const kembar = k.data.ide.filter((i) => i.digabung_ke === ide.id);
  const t = tenggatTerdekat(ide, k.hari);
  const jam = jamKerjaIde(k.data.riwayat, ide.id, sekarang, k.peta);
  const skor = skorBantu(ide);
  const leader = k.saya.peran.some((p) => p.startsWith("leader_"));

  if (sunting) return <FormIde k={k} ide={ide} onSelesai={() => setSunting(false)} onBatal={() => setSunting(false)} />;
  if (turunan) return <FormIde k={k} induk={ide} onSelesai={(id) => { setTurunan(false); k.buka(id); }} onBatal={() => setTurunan(false)} />;

  const kirimKomentar = async () => {
    if (!komentar.trim()) return;
    setSibuk(true); setGalat("");
    const r = await tambahKomentar(supabase, ide.id, komentar.trim());
    setSibuk(false);
    if (!r.ok) return setGalat(r.pesan || "Gagal mengirim komentar.");
    setKomentar(""); toast.sukses("Komentar terkirim."); await k.muatUlang();
  };

  return (
    <div className="space-y-4" data-detail-ide={ide.nomor}>
      <button type="button" className={kelasTombol} onClick={onKembali}>← Kembali</button>
      <div className="space-y-3 rounded-xl border border-white/10 bg-kartu p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-sm font-bold text-gray-300">{ide.nomor}</span>
          <TombolSalin teks={ide.nomor} label="Salin ID" className="rounded border border-white/10 px-1.5 py-0.5 text-[10.5px] font-semibold text-gray-400 hover:text-white cursor-pointer" />
          <LencanaStatus s={ide.status} />
          {ide.contoh && <Lencana warna="ungu">Contoh</Lencana>}
          {t?.terlambat && <Lencana warna="merah">Terlambat · {t.label}</Lencana>}
        </div>
        <h2 className="text-lg font-bold leading-snug text-white">{ide.judul}</h2>
        <p className="text-xs text-gray-500">Diajukan {ide.pengaju_nama || ide.pengaju_email} ({LABEL_PERAN_BI[ide.pengaju_peran] || ide.pengaju_peran}, {LABEL_DIVISI_BI[ide.divisi_pengaju]}) · {waktuBi(ide.dibuat_pada)}</p>
        {tersedia.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1" data-aksi-ide>
            {tersedia.map((a) => (
              <button key={a} type="button" className={UTAMA.has(a) ? kelasTombolUtama : kelasTombol} data-aksi-bi={a}
                onClick={() => (a === "sunting" ? setSunting(true) : setAksi(a))}>
                {a === "tugaskan" && ide.minta_ambil_nama ? `Setujui / tugaskan` : a === "batal_ambil" && k.saya.peran.includes("leader_service") && ide.minta_ambil_id !== k.saya.idk ? "Tolak permintaan ambil" : LABEL_TOMBOL[a]}
              </button>
            ))}
            {leader && ["dirilis", "dipublikasikan", "selesai"].includes(ide.status) && <button type="button" className={kelasTombol} onClick={() => setTurunan(true)} data-aksi-bi="turunan">Ajukan ide turunan</button>}
          </div>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-4">
          <Bagian judul="Ide">
            {ide.ringkasan && <p className="whitespace-pre-line text-sm text-gray-200">{ide.ringkasan}</p>}
            <dl className="grid gap-3 sm:grid-cols-2">
              <Isian label="Sumber">{LABEL_SUMBER[ide.sumber]}</Isian>
              <Isian label="Jenis karya">{LABEL_JENIS_KARYA[ide.jenis]}</Isian>
              <Isian label="Platform tujuan">{ide.platform.map((p) => LABEL_PLATFORM[p] || p).join(", ") || "—"}</Isian>
              <Isian label="Estimasi usaha">{LABEL_USAHA[ide.usaha]}</Isian>
              <Isian label="Tenggat musiman">{ide.tenggat_musiman ? `${tglBi(ide.tenggat_musiman)}${ide.tenggat_musiman_ket ? ` — ${ide.tenggat_musiman_ket}` : ""}` : "—"}</Isian>
              {k.data.pengaturan.skor_bantu && <Isian label="Skor bantu">{skor == null ? "Belum diisi" : `${teksSkor(skor)} (dampak ${ide.dampak} × keyakinan ${ide.keyakinan} ÷ ${ide.usaha})`}</Isian>}
            </dl>
            {ide.bukti.length > 0 && (
              <div>
                <p className="text-[10.5px] font-semibold uppercase tracking-wide text-gray-500">Bukti pendukung</p>
                <ul className="mt-1 space-y-1 text-sm text-gray-200">
                  {ide.bukti.map((b, n) => <li key={n}><span className="text-gray-500">{b.label || b.jenis}:</span> {b.jenis === "tautan" || b.jenis === "gambar" ? tautan(b.nilai) : b.nilai}</li>)}
                </ul>
              </div>
            )}
            {ide.status === "ditolak" && <p className="rounded-lg border border-red-500/25 bg-red-500/10 px-3 py-2 text-xs text-red-300">Ditolak: {ide.alasan_tolak}</p>}
            {ke && <p className="text-xs text-gray-400">Digabung ke <button type="button" className="font-mono text-tint underline cursor-pointer" onClick={() => k.buka(ke.id)}>{ke.nomor}</button> {ke.judul}</p>}
            {(induk || turun.length > 0 || kembar.length > 0) && (
              <dl className="grid gap-2 text-xs">
                {induk && <Isian label="Ide induk"><button type="button" className="font-mono text-tint underline cursor-pointer" onClick={() => k.buka(induk.id)}>{induk.nomor}</button> {induk.judul}</Isian>}
                {turun.length > 0 && <Isian label="Ide turunan">{turun.map((i) => <button key={i.id} type="button" className="mr-2 font-mono text-tint underline cursor-pointer" onClick={() => k.buka(i.id)}>{i.nomor}</button>)}</Isian>}
                {kembar.length > 0 && <Isian label="Ide kembar yang digabung ke sini">{kembar.map((i) => <button key={i.id} type="button" className="mr-2 font-mono text-tint underline cursor-pointer" onClick={() => k.buka(i.id)}>{i.nomor}</button>)}</Isian>}
              </dl>
            )}
          </Bagian>

          {(ide.minggu_rapat || ide.catatan_pm) && (
            <Bagian judul="Prioritas">
              <dl className="grid gap-3 sm:grid-cols-3">
                <Isian label="Rapat">{tglBi(ide.minggu_rapat)}</Isian>
                <Isian label="Urutan">{ide.urutan ?? "—"}</Isian>
                <Isian label="Alokasi">{ide.alokasi || "—"}</Isian>
              </dl>
              {ide.catatan_pm && <p className="text-sm text-gray-300"><span className="text-gray-500">Catatan PM:</span> {ide.catatan_pm}</p>}
            </Bagian>
          )}

          {(ide.pic_nama || ide.minta_ambil_nama || jeda.length > 0) && (
            <Bagian judul="Pengerjaan" sub={jam > 0 ? `Waktu kerja ${(jam / 9).toLocaleString("id-ID", { maximumFractionDigits: 1 })} hari kerja (${Math.round(jam)} jam; waktu jeda tidak dihitung)` : undefined}>
              {ide.minta_ambil_nama && ide.status === "prioritas" && <p className="rounded-lg border border-amber-500/25 bg-amber-500/[0.07] px-3 py-2 text-xs text-amber-200">{ide.minta_ambil_nama} mengajukan diri mengambil ide ini · {waktuBi(ide.minta_ambil_pada)}. Menunggu Leader Service.</p>}
              {ide.pic_nama && (
                <dl className="grid gap-3 sm:grid-cols-3">
                  <Isian label="PIC">{ide.pic_nama}</Isian>
                  <Isian label="Ditugaskan">{ide.ditugaskan_pada ? `${waktuBi(ide.ditugaskan_pada)} · ${ide.ditugaskan_oleh || ""}` : "—"}</Isian>
                  <Isian label="Mulai">{waktuBi(ide.mulai_pada)}</Isian>
                  <Isian label="Target selesai">{tglBi(ide.target_selesai)}</Isian>
                  <Isian label="Progres">
                    <span className="flex items-center gap-2"><span className="h-1.5 w-24 overflow-hidden rounded-full bg-white/10"><span className="block h-full bg-emerald-400" style={{ width: `${ide.progres}%` }} /></span><span className="font-mono text-xs">{ide.progres}%</span></span>
                  </Isian>
                  <Isian label="Hasil">{tautan(ide.hasil_tautan)}</Isian>
                </dl>
              )}
              {ide.brief && <div><p className="text-[10.5px] font-semibold uppercase tracking-wide text-gray-500">Brief</p><p className="mt-0.5 whitespace-pre-line text-sm text-gray-200">{ide.brief}</p></div>}
              {ide.progres_catatan && <p className="text-sm text-gray-300"><span className="text-gray-500">Catatan progres:</span> {ide.progres_catatan}</p>}
              {jeda.length > 0 && (
                <div>
                  <p className="text-[10.5px] font-semibold uppercase tracking-wide text-gray-500">Riwayat jeda</p>
                  <ul className="mt-1 space-y-1 text-xs text-gray-300" data-riwayat-jeda>
                    {jeda.map((j) => (
                      <li key={j.id}>{waktuBi(j.mulai)} → {j.selesai ? waktuBi(j.selesai) : <b className="text-amber-300">masih dijeda ({lamaJeda(j, sekarang, k.peta)} hari kerja)</b>} · {j.alasan === "klien_masuk" ? `Klien masuk ${j.kode_kartu || ""}` : "Lainnya"}{j.catatan ? ` — ${j.catatan}` : ""}</li>
                    ))}
                  </ul>
                </div>
              )}
            </Bagian>
          )}

          {qc.length > 0 && (
            <Bagian judul="QC" sub={`Penguji: ${LABEL_PERAN_BI[ide.qc_penguji || k.data.pengaturan.penguji_qc] || ide.qc_penguji}. Tenggat 2 hari kerja setelah diajukan.`}>
              <div className="overflow-x-auto rounded-lg border border-white/10">
                <table className="w-full min-w-[520px] text-xs">
                  <thead><tr className="border-b border-white/10 text-left text-[10.5px] uppercase tracking-wide text-gray-500">{["Putaran", "Diajukan", "Tenggat", "Hasil", "Diputus", "Catatan"].map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr></thead>
                  <tbody>{qc.map((q) => {
                    const lewat = q.diputus_pada ? isoWib(new Date(q.diputus_pada)) > q.tenggat : k.hari > q.tenggat;
                    return (
                      <tr key={q.id} className="border-b border-white/5 last:border-0">
                        <td className="px-3 py-2 font-mono">{q.putaran}</td>
                        <td className="px-3 py-2">{waktuBi(q.diajukan_pada)}</td>
                        <td className="px-3 py-2">{tglBi(q.tenggat)} {lewat && <Lencana warna="merah">Lewat</Lencana>}</td>
                        <td className="px-3 py-2">{q.hasil ? <Lencana warna={q.hasil === "lolos" ? "hijau" : "kuning"}>{q.hasil === "lolos" ? "Lolos" : "Revisi"}</Lencana> : qcTerlambat(ide, k.hari) ? <Lencana warna="merah">Terlambat</Lencana> : <Lencana>Menunggu</Lencana>}</td>
                        <td className="px-3 py-2">{q.diputus_pada ? `${waktuBi(q.diputus_pada)} · ${q.diputus_oleh || ""}` : "—"}</td>
                        <td className="px-3 py-2 text-gray-400">{q.catatan || "—"}</td>
                      </tr>);
                  })}</tbody>
                </table>
              </div>
            </Bagian>
          )}

          {(ide.url_behance || ide.url_dribbble || ide.diserahkan_sosmed_pada || ide.jadwal_tayang || ["selesai", "dipublikasikan", "dirilis"].includes(ide.status)) && (
            <Bagian judul="Publikasi">
              <dl className="grid gap-3 sm:grid-cols-2">
                <Isian label="Behance">{tautan(ide.url_behance)}</Isian>
                <Isian label="Dribbble">{tautan(ide.url_dribbble)}</Isian>
                <Isian label="Diserahkan ke Sosmed">{waktuBi(ide.diserahkan_sosmed_pada)}</Isian>
                <Isian label="Jadwal tayang konten proses">{tglBi(ide.jadwal_tayang)}</Isian>
              </dl>
            </Bagian>
          )}

          {(ide.mp_platform || ide.status === "dirilis") && (
            <Bagian judul="Marketplace">
              <dl className="grid gap-3 sm:grid-cols-3">
                <Isian label="Platform">{ide.mp_platform || "—"}</Isian>
                <Isian label="Tanggal rilis">{tglBi(ide.mp_rilis)}</Isian>
                <Isian label="Listing">{tautan(ide.mp_tautan)}</Isian>
                <Isian label="Penjualan 7 hari pertama">{ide.mp_penjualan_7h ?? "—"}</Isian>
                <Isian label="Pendapatan 7 hari">{rupiah(ide.mp_pendapatan_7h)}</Isian>
                <Isian label="Rating">{ide.mp_rating ?? "—"}</Isian>
              </dl>
              {ide.mp_review && <p className="text-sm text-gray-300"><span className="text-gray-500">Review:</span> {ide.mp_review}</p>}
            </Bagian>
          )}

          <Bagian judul={`Komentar (${kom.length})`}>
            {kom.length > 0 && (
              <ul className="space-y-2" data-komentar-ide>
                {kom.map((c) => <li key={c.id} className="rounded-lg border border-white/10 px-3 py-2"><p className="text-[11px] text-gray-500">{c.oleh_nama || c.oleh_email} · {waktuBi(c.pada)}</p><p className="mt-0.5 whitespace-pre-line text-sm text-gray-200">{c.isi}</p></li>)}
              </ul>
            )}
            <div className="flex flex-col gap-2 sm:flex-row">
              <textarea className={`${kelasInput} min-h-[44px] flex-1`} value={komentar} onChange={(e) => setKomentar(e.target.value)} maxLength={2000} placeholder="Tulis komentar…" aria-label="Komentar" data-isian-komentar />
              <button type="button" className={kelasTombol} onClick={kirimKomentar} disabled={sibuk || !komentar.trim()} data-kirim-komentar>Kirim</button>
            </div>
            <PesanGalat pesan={galat} />
          </Bagian>
        </div>

        <div className="space-y-4">
          <Bagian judul="Linimasa status">
            <ol className="border-l-2 border-white/10 pl-4" data-linimasa-ide>
              {riwayat.filter((r) => r.ke_status).map((r) => (
                <li key={r.id} className="relative pb-3 text-sm text-gray-200 before:absolute before:-left-[21px] before:top-1.5 before:h-2.5 before:w-2.5 before:rounded-full before:border-2 before:border-white/20 before:bg-kartu">
                  {LABEL_STATUS_IDE[r.ke_status as Ide["status"]]}
                  <span className="block text-xs text-gray-500">{waktuBi(r.pada)} · {r.oleh_nama || r.oleh_email}{r.catatan ? ` · ${r.catatan}` : ""}</span>
                </li>
              ))}
            </ol>
          </Bagian>
          <Bagian judul="Riwayat lengkap" sub="Siapa, kapan, dan apa yang berubah.">
            <details>
              <summary className="cursor-pointer select-none text-xs font-semibold text-gray-300">Tampilkan {riwayat.length} catatan</summary>
              <ul className="mt-2 space-y-2 text-xs" data-riwayat-ide>
                {[...riwayat].reverse().map((r) => (
                  <li key={r.id} className="rounded-lg border border-white/10 px-2.5 py-2">
                    <p className="text-gray-300"><b>{LABEL_AKSI[r.aksi] || r.aksi}</b> · {r.oleh_nama || r.oleh_email}</p>
                    <p className="text-gray-500">{waktuBi(r.pada)}</p>
                    {r.catatan && <p className="mt-0.5 text-gray-400">{r.catatan}</p>}
                    {Object.entries(r.perubahan || {}).filter(([kol]) => !["status_sebelum"].includes(kol)).slice(0, 12).map(([kol, [lama, baru]]) => (
                      <p key={kol} className="mt-0.5 text-gray-400"><span className="font-mono text-gray-500">{kol}</span>: {teksNilai(lama)} → {teksNilai(baru)}</p>
                    ))}
                  </li>
                ))}
              </ul>
            </details>
          </Bagian>
        </div>
      </div>
      {aksi && <DialogAksi aksi={aksi} ide={ide} k={k} onTutup={() => setAksi(null)} />}
    </div>
  );
}
