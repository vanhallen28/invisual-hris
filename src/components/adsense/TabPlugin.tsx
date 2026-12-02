// src/components/adsense/TabPlugin.tsx — tahap plugin (papan) dan tugas plugin. Manajer: tambah/ubah/hapus plugin.
// Pengembang & manajer: pindah tahap, versi, catatan blokir.
"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { Dialog, Lencana, PesanGalat, kelasInput, kelasLabel, kelasTombol, kelasTombolUtama } from "@/components/management/ui";
import { STATUS_TUGAS, TAHAP_PLUGIN, adalahManajer, panggil, type Plugin, type Tugas } from "@/lib/adsense/adsense";
import { Gulir, Kartu, KartuMini, Kolom, LencanaTenggat, NamaTim, Papan, kelasTabel, kelasTd, kelasTh, useAksi, type PropsTab } from "./ui";
import { FormTugas } from "./TabRingkasan";

export default function TabPlugin({ d, segarkan }: PropsTab) {
  const man = adalahManajer(d.peran);
  const { sibuk, galat, jalankan } = useAksi(segarkan);
  const [form, setForm] = useState<Plugin | "baru" | null>(null);
  const [formTugas, setFormTugas] = useState<Tugas | "baru" | null>(null);
  const urut = TAHAP_PLUGIN.map((t) => t.kunci);
  const geser = (p: Plugin, arah: 1 | -1) => {
    const i = urut.indexOf(p.tahap) + arah;
    if (i < 0 || i >= urut.length) return;
    jalankan(p.id, () => panggil(supabase, "adsense_ubah_plugin", { p_id: p.id, p: { tahap: urut[i] } }));
  };
  const tugas = d.tugas.filter((t) => t.bagian === "plugin");

  return (
    <div className="space-y-5" data-plugin-adsense>
      <Kartu judul="Tahap plugin" sub="Setiap pindah tahap tercatat di log."
        aksi={man ? <button type="button" className={kelasTombolUtama} onClick={() => setForm("baru")}>+ Plugin</button> : null}>
        <PesanGalat pesan={galat} />
        <Papan>
          {TAHAP_PLUGIN.map((t, i) => {
            const isi = d.plugin.filter((p) => p.tahap === t.kunci);
            return (
              <Kolom key={t.kunci} judul={t.label} jumlah={isi.length}>
                {isi.map((p) => (
                  <KartuMini key={p.id} data-plugin={p.id}>
                    <div className="flex flex-wrap gap-1.5">
                      {p.versi && <Lencana warna="biru">v{p.versi}</Lencana>}
                      <LencanaTenggat tenggat={p.tenggat} hariIni={d.hari_ini} selesai={p.tahap === "rilis"} />
                    </div>
                    <p className="text-sm font-semibold text-white">{p.nama}</p>
                    {p.blokir && <p className="rounded-md border border-red-500/25 bg-red-500/10 px-2 py-1 text-xs text-red-300">Diblokir: {p.blokir}</p>}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <NamaTim tim={d.tim} id={p.pic_id} />
                      <div className="flex shrink-0 gap-1">
                        <button type="button" className={kelasTombol} aria-label={`Mundurkan tahap ${p.nama}`} disabled={i === 0 || sibuk === p.id} onClick={() => geser(p, -1)}>←</button>
                        <button type="button" className={kelasTombol} aria-label={`Majukan tahap ${p.nama}`} disabled={i === TAHAP_PLUGIN.length - 1 || sibuk === p.id} onClick={() => geser(p, 1)}>→</button>
                        <button type="button" className={kelasTombol} onClick={() => setForm(p)} aria-label={`Ubah ${p.nama}`}>Ubah</button>
                      </div>
                    </div>
                  </KartuMini>
                ))}
              </Kolom>
            );
          })}
        </Papan>
      </Kartu>

      <Kartu judul="Tugas plugin" aksi={<button type="button" className={kelasTombolUtama} onClick={() => setFormTugas("baru")}>+ Tugas plugin</button>}>
        {tugas.length === 0 ? <p className="text-sm text-gray-400">Belum ada tugas plugin.</p> : (
          <Gulir>
            <table className={kelasTabel}>
              <thead><tr><th className={kelasTh}>Tugas</th><th className={kelasTh}>PIC</th><th className={kelasTh}>Status</th><th className={kelasTh}>Tenggat</th><th className={kelasTh}><span className="sr-only">Aksi</span></th></tr></thead>
              <tbody>
                {tugas.map((t) => (
                  <tr key={t.id}>
                    <td className={`${kelasTd} text-white`}>{t.judul}</td>
                    <td className={kelasTd}><NamaTim tim={d.tim} id={t.pic_id} /></td>
                    <td className={kelasTd}>{STATUS_TUGAS.find((s) => s.kunci === t.status)?.label}</td>
                    <td className={kelasTd}><LencanaTenggat tenggat={t.tenggat} hariIni={d.hari_ini} selesai={t.status === "selesai"} /></td>
                    <td className={`${kelasTd} text-right`}><button type="button" className={kelasTombol} onClick={() => setFormTugas(t)}>Ubah</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Gulir>
        )}
      </Kartu>

      {form && <FormPlugin d={d} awal={form === "baru" ? null : form} onTutup={() => setForm(null)} segarkan={segarkan} />}
      {formTugas && <FormTugas d={d} awal={formTugas === "baru" ? null : formTugas} bagianTetap="plugin" onTutup={() => setFormTugas(null)} segarkan={segarkan} />}
    </div>
  );
}

function FormPlugin({ d, awal, onTutup, segarkan }: { d: PropsTab["d"]; awal: Plugin | null; onTutup: () => void; segarkan: () => Promise<void> }) {
  const man = adalahManajer(d.peran);
  const [f, setF] = useState({ nama: awal?.nama || "", versi: awal?.versi || "", pic_id: awal?.pic_id || "", tahap: awal?.tahap || "rencana", tenggat: awal?.tenggat || "", blokir: awal?.blokir || "" });
  const { sibuk, galat, jalankan } = useAksi(segarkan);
  const ubah = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const simpan = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = man
      ? await jalankan("simpan", () => panggil(supabase, "adsense_simpan_plugin", { p: { ...f, id: awal?.id || null } }))
      : await jalankan("simpan", () => panggil(supabase, "adsense_ubah_plugin", { p_id: awal!.id, p: { tahap: f.tahap, versi: f.versi, blokir: f.blokir } }));
    if (ok) onTutup();
  };
  const hapus = async () => { if (awal && (await jalankan("hapus", () => panggil(supabase, "adsense_hapus_plugin", { p_id: awal.id })))) onTutup(); };
  return (
    <Dialog judul={awal ? `Ubah ${awal.nama}` : "Plugin baru"} sub={man ? undefined : "Pengembang mengubah tahap, versi, dan catatan blokir."} onTutup={onTutup} sibuk={!!sibuk} data-form-plugin>
      <form onSubmit={simpan} className="grid gap-3">
        <label className={kelasLabel}>Nama plugin<input required maxLength={120} className={kelasInput} value={f.nama} onChange={ubah("nama")} disabled={!man} /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={kelasLabel}>Versi<input maxLength={30} className={kelasInput} value={f.versi} onChange={ubah("versi")} placeholder="mis. 1.0.0" /></label>
          <label className={kelasLabel}>Tahap
            <select className={kelasInput} value={f.tahap} onChange={ubah("tahap")}>{TAHAP_PLUGIN.map((t) => <option key={t.kunci} value={t.kunci}>{t.label}</option>)}</select>
          </label>
          <label className={kelasLabel}>PIC
            <select className={kelasInput} value={f.pic_id} onChange={ubah("pic_id")} disabled={!man}>
              <option value="">— Belum ditentukan —</option>
              {d.tim.map((t) => <option key={t.id} value={t.id}>{t.nama}</option>)}
            </select>
          </label>
          <label className={kelasLabel}>Tenggat<input type="date" className={kelasInput} value={f.tenggat} onChange={ubah("tenggat")} disabled={!man} /></label>
        </div>
        <label className={kelasLabel}>Catatan blokir (kosongkan bila tidak diblokir)<input maxLength={300} className={kelasInput} value={f.blokir} onChange={ubah("blokir")} placeholder="mis. Menunggu akses staging" /></label>
        <PesanGalat pesan={galat} />
        <div className="flex flex-wrap justify-between gap-2 pt-1">
          {awal && man ? <button type="button" className={kelasTombol} onClick={hapus} disabled={!!sibuk}>Hapus plugin</button> : <span />}
          <button type="submit" className={kelasTombolUtama} disabled={!!sibuk}>{sibuk === "simpan" ? "Menyimpan…" : "Simpan"}</button>
        </div>
      </form>
    </Dialog>
  );
}
