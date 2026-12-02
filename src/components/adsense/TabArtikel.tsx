// src/components/adsense/TabArtikel.tsx — jalur artikel: draf → menunggu → disetujui → terbit.
// Database menolak terbit bila orisinalitas belum lolos atau < 600 kata, dan menolak penugasan di atas kapasitas penulis.
// Penulis hanya melihat artikelnya sendiri. Terbit lewat REST API WordPress menyusul di tahap 3.
"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { Dialog, Lencana, PesanGalat, kelasInput, kelasLabel, kelasTombol, kelasTombolUtama } from "@/components/management/ui";
import {
  MIN_KATA, STATUS_ARTIKEL, adalahManajer, alasanBelumTerbit, artikelAktif, panggil, tanggalWib, tglPendek,
  type Artikel, type DataAdsense,
} from "@/lib/adsense/adsense";
import { Kartu, KartuMini, Kolom, NamaTim, Papan, useAksi, type PropsTab } from "./ui";

const LANGKAH = ["Draf", "Orisinalitas lolos", "Menunggu persetujuan", "Disetujui manajer", `Terbit · ≥ ${MIN_KATA} kata`];

export default function TabArtikel({ d, segarkan }: PropsTab) {
  const man = adalahManajer(d.peran);
  const { sibuk, galat, jalankan } = useAksi(segarkan);
  const [form, setForm] = useState<Artikel | "baru" | null>(null);
  const [orisinal, setOrisinal] = useState<Artikel | null>(null);
  const daftar = man ? d.artikel : d.artikel.filter((a) => a.penulis_id === d.saya);
  const status = (a: Artikel, s: Artikel["status"]) => jalankan(a.id, () => panggil(supabase, "adsense_ubah_status_artikel", { p_id: a.id, p_status: s }));
  const penulis = d.tim.filter((t) => t.peran === "penulis");

  return (
    <div className="space-y-5" data-artikel-tab>
      <Kartu judul="Jalur terbit" sub="Satu-satunya jalan ke situs. Ditolak di langkah mana pun kembali ke draf. Terbit ke WordPress lewat REST API menyusul di tahap 3; sementara manajer menerbitkan di WordPress lalu menandai Sudah terbit.">
        <ol className="flex flex-wrap items-center gap-2 text-xs font-semibold text-gray-300">
          {LANGKAH.map((l, i) => (
            <li key={l} className="flex items-center gap-2">
              <span className="rounded-md border border-white/10 bg-white/5 px-2.5 py-1.5">{l}</span>
              {i < LANGKAH.length - 1 && <span aria-hidden className="text-gray-500">→</span>}
            </li>
          ))}
        </ol>
      </Kartu>

      <Kartu judul={man ? "Semua artikel" : "Artikel saya"} sub="Setiap pindah status tercatat di log beserta status sebelum dan sesudahnya."
        aksi={man ? <button type="button" className={kelasTombolUtama} onClick={() => setForm("baru")} data-tambah-artikel>+ Artikel</button> : null}>
        <PesanGalat pesan={galat} />
        <Papan>
          {STATUS_ARTIKEL.map((s) => {
            const isi = daftar.filter((a) => a.status === s.kunci);
            return (
              <Kolom key={s.kunci} judul={s.label} jumlah={isi.length}>
                {isi.map((a) => {
                  const milik = a.penulis_id === d.saya;
                  const alasan = alasanBelumTerbit(a);
                  return (
                    <KartuMini key={a.id} data-artikel={a.id}>
                      <div className="flex flex-wrap gap-1.5">
                        {a.orisinal === "lolos" ? <Lencana warna="hijau">Orisinal lolos</Lencana>
                          : a.orisinal === "gagal" ? <Lencana warna="merah">{a.kemiripan != null ? `Mirip ${a.kemiripan}% · gagal` : "Orisinal gagal"}</Lencana>
                          : <Lencana>Belum dicek</Lencana>}
                        <Lencana warna={a.kata < MIN_KATA ? "merah" : "abu"}>{`${a.kata.toLocaleString("id-ID")} kata${a.kata < MIN_KATA ? " · kurang" : ""}`}</Lencana>
                      </div>
                      <p className="text-sm font-semibold leading-snug text-white">{a.judul}</p>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <NamaTim tim={d.tim} id={a.penulis_id} />
                        <span className="text-xs text-gray-500">· {d.situs.find((x) => x.id === a.website_id)?.domain || "—"}</span>
                        {a.status === "menunggu" && a.dikirim_pada && <span className="text-xs text-gray-500">· dikirim {tglPendek(tanggalWib(a.dikirim_pada), d.hari_ini.slice(0, 4))}</span>}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {a.status === "draf" && (man || milik) && (
                          <>
                            <button type="button" className={kelasTombol} onClick={() => setForm(a)}>Ubah</button>
                            <button type="button" className={kelasTombol} onClick={() => setOrisinal(a)}>Catat orisinalitas</button>
                            <button type="button" className={kelasTombolUtama} disabled={sibuk === a.id} onClick={() => status(a, "menunggu")}>Kirim untuk persetujuan</button>
                          </>
                        )}
                        {a.status === "menunggu" && man && (
                          <>
                            <button type="button" className={kelasTombolUtama} disabled={sibuk === a.id} onClick={() => status(a, "disetujui")}>Setujui</button>
                            <button type="button" className={kelasTombol} onClick={() => setOrisinal(a)}>Catat orisinalitas</button>
                          </>
                        )}
                        {a.status === "menunggu" && (man || milik) && <button type="button" className={kelasTombol} disabled={sibuk === a.id} onClick={() => status(a, "draf")}>{man ? "Kembalikan ke draf" : "Tarik ke draf"}</button>}
                        {a.status === "disetujui" && man && (
                          <>
                            <button type="button" className={kelasTombolUtama} disabled={sibuk === a.id} onClick={() => status(a, "terbit")} title={alasan || undefined}>Sudah terbit</button>
                            <button type="button" className={kelasTombol} onClick={() => setForm(a)}>Ubah</button>
                            <button type="button" className={kelasTombol} disabled={sibuk === a.id} onClick={() => status(a, "draf")}>Kembalikan ke draf</button>
                          </>
                        )}
                      </div>
                      {a.status === "disetujui" && alasan && <p className="text-xs text-red-300">{alasan}. Database akan menolak terbit.</p>}
                    </KartuMini>
                  );
                })}
              </Kolom>
            );
          })}
        </Papan>
      </Kartu>

      {man && (
        <Kartu judul="Kapasitas penulis" sub="Artikel aktif = semua status sebelum Terbit. Kapasitas diatur di Edit karyawan → Akses AdSense.">
          {penulis.length === 0 ? <p className="text-sm text-gray-400">Belum ada karyawan dengan peran Penulis.</p> : (
            <div className="grid gap-2 sm:grid-cols-2">
              {penulis.map((p) => {
                const n = artikelAktif(d.artikel, p.id);
                const kap = p.kapasitas || 0;
                const penuh = kap > 0 && n >= kap;
                return (
                  <div key={p.id} className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)_auto] items-center gap-2 text-sm text-gray-300">
                    <span className="truncate">{p.nama}</span>
                    <div className="h-2 overflow-hidden rounded-full border border-white/10 bg-white/5" role="img" aria-label={`${n} dari ${kap}`}>
                      <div className={`h-full ${penuh ? "bg-red-500/70" : "bg-emerald-500/60"}`} style={{ width: `${kap ? Math.min(100, (n / kap) * 100) : 0}%` }} />
                    </div>
                    <span className="font-mono text-xs tabular-nums text-gray-400">{n}/{kap}{penuh ? " penuh" : ""}</span>
                  </div>
                );
              })}
            </div>
          )}
        </Kartu>
      )}

      {form && <FormArtikel d={d} awal={form === "baru" ? null : form} onTutup={() => setForm(null)} segarkan={segarkan} />}
      {orisinal && <FormOrisinal a={orisinal} onTutup={() => setOrisinal(null)} segarkan={segarkan} />}
    </div>
  );
}

function FormArtikel({ d, awal, onTutup, segarkan }: { d: DataAdsense; awal: Artikel | null; onTutup: () => void; segarkan: () => Promise<void> }) {
  const man = adalahManajer(d.peran);
  const penulis = d.tim.filter((t) => t.peran === "penulis");
  const [f, setF] = useState({ judul: awal?.judul || "", website_id: awal?.website_id || "", penulis_id: awal?.penulis_id || "", kata: String(awal?.kata ?? 0) });
  const { sibuk, galat, jalankan } = useAksi(segarkan);
  const ubah = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const simpan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await jalankan("simpan", () => panggil(supabase, "adsense_simpan_artikel", { p: { ...f, id: awal?.id || null } }))) onTutup();
  };
  const hapus = async () => { if (awal && (await jalankan("hapus", () => panggil(supabase, "adsense_hapus_artikel", { p_id: awal.id })))) onTutup(); };
  return (
    <Dialog judul={awal ? "Ubah artikel" : "Tugaskan artikel"} sub={awal ? undefined : "Database menolak bila artikel aktif penulis sudah sama dengan kapasitasnya."} onTutup={onTutup} sibuk={!!sibuk} data-form-artikel>
      <form onSubmit={simpan} className="grid gap-3">
        <label className={kelasLabel}>Judul<input required maxLength={200} className={kelasInput} value={f.judul} onChange={ubah("judul")} /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          {man && (
            <>
              <label className={kelasLabel}>Situs
                <select required className={kelasInput} value={f.website_id} onChange={ubah("website_id")}><option value="">— Pilih situs —</option>{d.situs.map((s) => <option key={s.id} value={s.id}>{s.domain}</option>)}</select>
              </label>
              <label className={kelasLabel}>Penulis
                <select required className={kelasInput} value={f.penulis_id} onChange={ubah("penulis_id")}>
                  <option value="">— Pilih penulis —</option>
                  {penulis.map((p) => <option key={p.id} value={p.id}>{p.nama} · {artikelAktif(d.artikel, p.id)}/{p.kapasitas ?? "—"}</option>)}
                </select>
              </label>
            </>
          )}
          <label className={kelasLabel}>Jumlah kata<input type="number" min={0} max={100000} className={kelasInput} value={f.kata} onChange={ubah("kata")} /></label>
        </div>
        <PesanGalat pesan={galat} />
        <div className="flex flex-wrap justify-between gap-2 pt-1">
          {awal && man && awal.status !== "terbit" ? <button type="button" className={kelasTombol} onClick={hapus} disabled={!!sibuk}>Hapus artikel</button> : <span />}
          <button type="submit" className={kelasTombolUtama} disabled={!!sibuk}>{sibuk === "simpan" ? "Menyimpan…" : awal ? "Simpan" : "Tugaskan"}</button>
        </div>
      </form>
    </Dialog>
  );
}

function FormOrisinal({ a, onTutup, segarkan }: { a: Artikel; onTutup: () => void; segarkan: () => Promise<void> }) {
  const [hasil, setHasil] = useState<"lolos" | "gagal">(a.orisinal === "gagal" ? "gagal" : "lolos");
  const [mirip, setMirip] = useState(a.kemiripan != null ? String(a.kemiripan) : "");
  const { sibuk, galat, jalankan } = useAksi(segarkan);
  const simpan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await jalankan("simpan", () => panggil(supabase, "adsense_catat_orisinalitas", { p_id: a.id, p_hasil: hasil, p_kemiripan: mirip === "" ? null : Number(mirip) }))) onTutup();
  };
  return (
    <Dialog judul="Catat hasil orisinalitas" sub={a.judul} onTutup={onTutup} sibuk={!!sibuk} data-form-orisinal>
      <form onSubmit={simpan} className="grid gap-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={kelasLabel}>Hasil
            <select className={kelasInput} value={hasil} onChange={(e) => setHasil(e.target.value as "lolos" | "gagal")}><option value="lolos">Lolos</option><option value="gagal">Gagal</option></select>
          </label>
          <label className={kelasLabel}>Kemiripan (%)<input type="number" min={0} max={100} step="0.1" className={kelasInput} value={mirip} onChange={(e) => setMirip(e.target.value)} placeholder="mis. 6" /></label>
        </div>
        <p className="text-xs text-gray-500">Isi dari hasil alat cek plagiarisme yang dipakai tim. Tercatat di log.</p>
        <PesanGalat pesan={galat} />
        <div className="flex justify-end pt-1"><button type="submit" className={kelasTombolUtama} disabled={!!sibuk}>{sibuk ? "Menyimpan…" : "Simpan"}</button></div>
      </form>
    </Dialog>
  );
}
