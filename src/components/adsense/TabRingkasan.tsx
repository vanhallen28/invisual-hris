// src/components/adsense/TabRingkasan.tsx — angka utama, papan tugas tim, hambatan, dan progres (manajer).
"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { Dialog, Lencana, PesanGalat, kelasInput, kelasLabel, kelasTombol, kelasTombolUtama, type Warna } from "@/components/management/ui";
import {
  LABEL_BAGIAN, STATUS_TUGAS, TAHAP_AKUN, adalahManajer, artikelAktif, hitungHambatan, panggil, terbitPerSitus, tugasTerlihat,
  type Bagian, type DataAdsense, type Tugas,
} from "@/lib/adsense/adsense";
import { Kartu, KartuMini, Kolom, LencanaTenggat, NamaTim, Papan, useAksi, type PropsTab } from "./ui";

const WARNA_BAGIAN: Record<Bagian, Warna> = { plugin: "biru", akun: "ungu", artikel: "hijau", keuangan: "kuning", umum: "abu" };

function Angka({ label, nilai, ket }: { label: string; nilai: string; ket: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-kartu p-4" data-angka-adsense>
      <p className="text-xs font-semibold text-gray-400">{label}</p>
      <p className="mt-1 font-display text-2xl font-bold tracking-tight text-white tabular-nums">{nilai}</p>
      <p className="mt-0.5 text-xs text-gray-500">{ket}</p>
    </div>
  );
}

function angkaUtama(d: DataAdsense): [string, string, string][] {
  const berjalan = d.tugas.filter((t) => t.status !== "selesai" && tugasTerlihat(t, d.peran));
  const lewat = berjalan.filter((t) => t.tenggat && t.tenggat < d.hari_ini).length;
  if (d.peran === "pengembang") {
    return [
      ["Plugin berjalan", String(d.plugin.filter((p) => p.tahap !== "rilis").length), `dari ${d.plugin.length} plugin`],
      ["Tugas plugin saya", String(berjalan.filter((t) => t.pic_id === d.saya).length), "belum selesai"],
      ["Diblokir", String(d.plugin.filter((p) => p.blokir && p.tahap !== "rilis").length), "butuh bantuan manajer"],
      ["Lewat tenggat", String(lewat), "tugas plugin"],
    ];
  }
  if (d.peran === "penulis") {
    const saya = d.tim.find((t) => t.id === d.saya);
    const milik = d.artikel.filter((a) => a.penulis_id === d.saya);
    return [
      ["Artikel aktif saya", `${artikelAktif(d.artikel, d.saya || "")} / ${saya?.kapasitas ?? "—"}`, "terhadap kapasitas"],
      ["Menunggu persetujuan", String(milik.filter((a) => a.status === "menunggu").length), "artikel"],
      ["Sudah terbit", String(milik.filter((a) => a.status === "terbit").length), "artikel"],
      ["Belum lolos orisinalitas", String(milik.filter((a) => a.status !== "terbit" && a.orisinal !== "lolos").length), "artikel"],
    ];
  }
  return [
    ["Tugas berjalan", String(berjalan.length), `${lewat} lewat tenggat`],
    ["Akun AdSense disetujui", `${d.akun.filter((a) => a.tahap === 5).length} / ${d.akun.length}`, `${d.akun.filter((a) => a.tahap === 4).length} menunggu review Google`],
    ["Artikel terbit", String(d.artikel.filter((a) => a.status === "terbit").length), `${d.artikel.filter((a) => a.status === "menunggu").length} menunggu persetujuan`],
    ["Plugin berjalan", String(d.plugin.filter((p) => p.tahap !== "rilis").length), `${d.plugin.filter((p) => p.blokir && p.tahap !== "rilis").length} diblokir`],
  ];
}

export default function TabRingkasan({ d, segarkan }: PropsTab) {
  const { sibuk, galat, jalankan } = useAksi(segarkan);
  const [form, setForm] = useState<Tugas | "baru" | null>(null);
  const man = adalahManajer(d.peran);
  const bolehKelola = man || d.peran === "pengembang";
  const tugas = d.tugas.filter((t) => tugasTerlihat(t, d.peran));
  const hambatan = hitungHambatan(d);
  const terbit = terbitPerSitus(d.artikel);
  const bolehGeser = (t: Tugas) => man || t.pic_id === d.saya || (d.peran === "pengembang" && t.bagian === "plugin");

  return (
    <div className="space-y-5" data-ringkasan-adsense>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {angkaUtama(d).map(([l, n, k]) => <Angka key={l} label={l} nilai={n} ket={k} />)}
      </div>

      <div className="grid gap-5 2xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Kartu judul="Papan tugas" sub={man ? "Semua bagian" : d.peran === "pengembang" ? "Bagian plugin" : "Bagian artikel"}
          aksi={bolehKelola ? <button type="button" className={kelasTombolUtama} onClick={() => setForm("baru")} data-tambah-tugas>+ Tugas</button> : null}>
          <PesanGalat pesan={galat} />
          <Papan>
            {STATUS_TUGAS.map((s) => {
              const isi = tugas.filter((t) => t.status === s.kunci);
              return (
                <Kolom key={s.kunci} judul={s.label} jumlah={isi.length}>
                  {isi.map((t) => (
                    <KartuMini key={t.id} data-tugas-adsense={t.id}>
                      <div className="flex flex-wrap gap-1.5">
                        <Lencana warna={WARNA_BAGIAN[t.bagian]}>{LABEL_BAGIAN[t.bagian]}</Lencana>
                        <LencanaTenggat tenggat={t.tenggat} hariIni={d.hari_ini} selesai={t.status === "selesai"} />
                      </div>
                      <p className="text-sm font-semibold leading-snug text-white">{t.judul}</p>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <NamaTim tim={d.tim} id={t.pic_id} />
                        <div className="flex shrink-0 gap-1">
                          {bolehKelola && (man || t.bagian === "plugin") && (
                            <button type="button" className={kelasTombol} onClick={() => setForm(t)} aria-label={`Ubah tugas ${t.judul}`}>Ubah</button>
                          )}
                          {t.status !== "selesai" && bolehGeser(t) && (
                            <button type="button" className={kelasTombol} disabled={sibuk === t.id} data-geser-tugas
                              onClick={() => jalankan(t.id, () => panggil(supabase, "adsense_ubah_status_tugas", { p_id: t.id, p_status: t.status === "belum" ? "dikerjakan" : "selesai" }))}>
                              {t.status === "belum" ? "Mulai" : "Selesai"}
                            </button>
                          )}
                        </div>
                      </div>
                    </KartuMini>
                  ))}
                </Kolom>
              );
            })}
          </Papan>
        </Kartu>

        <div className={`grid items-start gap-5 ${man ? "lg:grid-cols-2 2xl:grid-cols-1" : ""}`}>
          <Kartu judul="Hambatan" aksi={<Lencana warna={hambatan.length ? "merah" : "hijau"}>{String(hambatan.length)}</Lencana>} data-hambatan-adsense>
            {hambatan.length === 0 ? <p className="text-sm text-gray-400">Tidak ada hambatan.</p> : (
              <ul className="space-y-2.5">
                {hambatan.map((h, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-gray-300">
                    <Lencana warna={h.jenis === "tenggat" || h.jenis === "blokir" || (h.jenis === "anggaran" && h.teks.includes("melewati")) ? "merah" : "kuning"}>
                      {h.jenis === "tenggat" ? "Tenggat" : h.jenis === "blokir" ? "Diblokir" : h.jenis === "anggaran" ? "Anggaran" : h.jenis === "review" ? "Review" : "Artikel"}
                    </Lencana>
                    <span className="min-w-0">{h.teks}</span>
                  </li>
                ))}
              </ul>
            )}
          </Kartu>
          {man && (
            <Kartu judul="Progres">
              <p className="text-xs font-semibold text-gray-400">Akun AdSense per tahap</p>
              <div className="mt-2 grid grid-cols-5 gap-1">
                {TAHAP_AKUN.map((n, i) => (
                  <div key={n} className="rounded-md border border-white/10 bg-white/[0.03] px-1 py-1.5 text-center">
                    <p className="text-[10px] leading-tight text-gray-400">{n}</p>
                    <p className="text-sm font-bold text-white tabular-nums">{d.akun.filter((a) => a.tahap === i + 1).length}</p>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-xs font-semibold text-gray-400">Artikel terbit terhadap target</p>
              {d.situs.length === 0 ? <p className="mt-2 text-xs text-gray-500">Belum ada situs.</p> : (
                <div className="mt-2 space-y-2">
                  {d.situs.map((s) => {
                    const n = terbit.get(s.id) || 0;
                    const pct = s.target_artikel > 0 ? Math.min(100, (n / s.target_artikel) * 100) : 0;
                    return (
                      <div key={s.id} className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)_auto] items-center gap-2 text-xs text-gray-300">
                        <span className="truncate">{s.nama}</span>
                        <div className="h-2 overflow-hidden rounded-full border border-white/10 bg-white/5" role="img" aria-label={`${n} dari ${s.target_artikel}`}>
                          <div className="h-full bg-emerald-500/60" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="font-mono tabular-nums text-gray-400">{n}/{s.target_artikel}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </Kartu>
          )}
        </div>
      </div>

      {form && <FormTugas d={d} awal={form === "baru" ? null : form} onTutup={() => setForm(null)} segarkan={segarkan} />}
    </div>
  );
}

export function FormTugas({ d, awal, bagianTetap, onTutup, segarkan }: { d: DataAdsense; awal: Tugas | null; bagianTetap?: Bagian; onTutup: () => void; segarkan: () => Promise<void> }) {
  const man = adalahManajer(d.peran);
  const [f, setF] = useState({
    judul: awal?.judul || "", bagian: (awal?.bagian || bagianTetap || (man ? "umum" : "plugin")) as Bagian, pic_id: awal?.pic_id || "",
    status: awal?.status || "belum", mulai: awal?.mulai || "", tenggat: awal?.tenggat || "",
  });
  const { sibuk, galat, jalankan } = useAksi(segarkan);
  const ubah = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const bagianBoleh: Bagian[] = man ? ["umum", "plugin", "akun", "artikel", "keuangan"] : ["plugin"];
  const simpan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await jalankan("simpan", () => panggil(supabase, "adsense_simpan_tugas", { p: { ...f, id: awal?.id || null } }))) onTutup();
  };
  const hapus = async () => { if (awal && (await jalankan("hapus", () => panggil(supabase, "adsense_hapus_tugas", { p_id: awal.id })))) onTutup(); };
  return (
    <Dialog judul={awal ? "Ubah tugas" : "Tugas baru"} sub="Tersimpan di papan tim dan tercatat di log." onTutup={onTutup} sibuk={!!sibuk} data-form-tugas>
      <form onSubmit={simpan} className="grid gap-3">
        <label className={kelasLabel}>Judul<input required maxLength={200} className={kelasInput} value={f.judul} onChange={ubah("judul")} /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={kelasLabel}>Bagian
            <select className={kelasInput} value={f.bagian} onChange={ubah("bagian")} disabled={!!bagianTetap || bagianBoleh.length === 1}>
              {bagianBoleh.map((b) => <option key={b} value={b}>{LABEL_BAGIAN[b]}</option>)}
            </select>
          </label>
          <label className={kelasLabel}>PIC
            <select className={kelasInput} value={f.pic_id} onChange={ubah("pic_id")}>
              <option value="">— Belum ditentukan —</option>
              {d.tim.map((t) => <option key={t.id} value={t.id}>{t.nama}</option>)}
            </select>
          </label>
          <label className={kelasLabel}>Mulai<input type="date" className={kelasInput} value={f.mulai} onChange={ubah("mulai")} /></label>
          <label className={kelasLabel}>Tenggat<input type="date" className={kelasInput} value={f.tenggat} onChange={ubah("tenggat")} /></label>
          <label className={kelasLabel}>Status
            <select className={kelasInput} value={f.status} onChange={ubah("status")}>
              {STATUS_TUGAS.map((s) => <option key={s.kunci} value={s.kunci}>{s.label}</option>)}
            </select>
          </label>
        </div>
        <PesanGalat pesan={galat} />
        <div className="flex flex-wrap justify-between gap-2 pt-1">
          {awal ? <button type="button" className={kelasTombol} onClick={hapus} disabled={!!sibuk}>Hapus tugas</button> : <span />}
          <button type="submit" className={kelasTombolUtama} disabled={!!sibuk}>{sibuk === "simpan" ? "Menyimpan…" : "Simpan"}</button>
        </div>
      </form>
    </Dialog>
  );
}
