// src/components/adsense/TabSitus.tsx — daftar situs (akun web): status, platform (WordPress / CMS lain), target artikel,
// akun yang terhubung, ambang bayar. Platform tersimpan lewat adsense_simpan_platform (adsense-3.sql).
"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { Dialog, Lencana, PesanGalat, kelasInput, kelasLabel, kelasTombol, kelasTombolUtama } from "@/components/management/ui";
import { LABEL_STATUS_SITUS, TAHAP_AKUN, panggil, rupiah, terbitPerSitus, tglPendek, type Platform, type Situs } from "@/lib/adsense/adsense";
import { Gulir, Kartu, kelasTabel, kelasTd, kelasTh, useAksi, type PropsTab } from "./ui";

export default function TabSitus({ d, segarkan }: PropsTab) {
  const [form, setForm] = useState<Situs | "baru" | null>(null);
  const terbit = terbitPerSitus(d.artikel);
  return (
    <div className="space-y-5" data-situs-tab>
      <Kartu judul="Situs" sub="Satu baris per situs. Platform menentukan cara terbit: WordPress lewat HRIS (akun aplikasi di Kredensial), CMS lain ditandai manual."
        aksi={<button type="button" className={kelasTombolUtama} onClick={() => setForm("baru")}>+ Situs</button>}>
        {d.situs.length === 0 ? <p className="text-sm text-gray-400">Belum ada situs.</p> : (
          <Gulir>
            <table className={kelasTabel}>
              <thead>
                <tr>
                  <th className={kelasTh}>Situs</th><th className={kelasTh}>Kategori</th><th className={kelasTh}>Mulai</th><th className={kelasTh}>Status</th><th className={kelasTh}>Platform</th>
                  <th className={kelasTh}>Artikel terbit</th><th className={kelasTh}>AdSense</th><th className={kelasTh}>Facebook Ads</th>
                  <th className={`${kelasTh} text-right`}>Ambang bayar</th><th className={kelasTh}><span className="sr-only">Aksi</span></th>
                </tr>
              </thead>
              <tbody>
                {d.situs.map((s) => {
                  const a = d.akun.find((x) => x.website_id === s.id);
                  const f = d.fb.filter((x) => x.website_id === s.id);
                  const n = terbit.get(s.id) || 0;
                  return (
                    <tr key={s.id} data-situs={s.domain}>
                      <td className={kelasTd}><p className="font-semibold text-white">{s.nama}</p><p className="text-xs text-gray-500">{s.domain}</p></td>
                      <td className={kelasTd}>{s.kategori || "—"}</td>
                      <td className={`${kelasTd} whitespace-nowrap`}>{tglPendek(s.mulai)}</td>
                      <td className={kelasTd}><Lencana warna={s.status === "aktif" ? "hijau" : s.status === "persiapan" ? "kuning" : "abu"}>{LABEL_STATUS_SITUS[s.status]}</Lencana></td>
                      <td className={`${kelasTd} whitespace-nowrap`} data-platform={s.platform ?? "wordpress"}>
                        {(s.platform ?? "wordpress") === "wordpress" ? <Lencana warna="biru">WordPress</Lencana> : <Lencana>CMS lain</Lencana>}
                        {(s.platform ?? "wordpress") === "wordpress" && d.wp_siap && (
                          <p className={`mt-1 text-[11px] ${d.wp_siap.includes(s.id) ? "text-emerald-300" : "text-gray-500"}`}>{d.wp_siap.includes(s.id) ? "akun aplikasi tersambung" : "akun aplikasi belum ada"}</p>
                        )}
                      </td>
                      <td className={`${kelasTd} min-w-[8rem]`}>
                        <div className="h-2 overflow-hidden rounded-full border border-white/10 bg-white/5" role="img" aria-label={`${n} dari ${s.target_artikel}`}>
                          <div className="h-full bg-emerald-500/60" style={{ width: `${s.target_artikel > 0 ? Math.min(100, (n / s.target_artikel) * 100) : 0}%` }} />
                        </div>
                        <p className="mt-1 text-xs text-gray-500">{n} dari {s.target_artikel}</p>
                      </td>
                      <td className={kelasTd}>{a ? <><p className="font-mono text-white">{a.kode_akun}</p><p className="text-xs text-gray-500">{TAHAP_AKUN[a.tahap - 1]}</p></> : "—"}</td>
                      <td className={`${kelasTd} font-mono`}>{f.length ? f.map((x) => x.kode_akun).join(", ") : "—"}</td>
                      <td className={`${kelasTd} whitespace-nowrap text-right tabular-nums`}>{rupiah(s.ambang_bayar)}</td>
                      <td className={`${kelasTd} text-right`}><button type="button" className={kelasTombol} onClick={() => setForm(s)}>Ubah</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Gulir>
        )}
      </Kartu>
      {form && <FormSitus awal={form === "baru" ? null : form} onTutup={() => setForm(null)} segarkan={segarkan} />}
    </div>
  );
}

function FormSitus({ awal, onTutup, segarkan }: { awal: Situs | null; onTutup: () => void; segarkan: () => Promise<void> }) {
  const [platform, setPlatform] = useState<Platform>(awal?.platform ?? "wordpress");
  const [f, setF] = useState({
    nama: awal?.nama || "", domain: awal?.domain || "", kategori: awal?.kategori || "", mulai: awal?.mulai || "", status: awal?.status || "persiapan",
    target_artikel: String(awal?.target_artikel ?? 0), ambang_bayar: awal?.ambang_bayar != null ? String(awal.ambang_bayar) : "",
  });
  const { sibuk, galat, jalankan } = useAksi(segarkan);
  const ubah = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const simpan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await jalankan("simpan", async () => {
      const r = await panggil<{ id: string }>(supabase, "adsense_simpan_situs", { p: { ...f, ambang_bayar: f.ambang_bayar.replace(/\D/g, ""), id: awal?.id || null } });
      if (!r.ok || platform === (awal?.platform ?? "wordpress")) return r;
      const p = await panggil(supabase, "adsense_simpan_platform", { p_website_id: r.data.id, p_platform: platform });
      return p.ok || p.kode === "PGRST202" ? r : p;   // adsense-3.sql belum dipasang → platform diabaikan
    })) onTutup();
  };
  return (
    <Dialog judul={awal ? `Ubah ${awal.domain}` : "Situs baru"} onTutup={onTutup} sibuk={!!sibuk} data-form-situs>
      <form onSubmit={simpan} className="grid gap-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={kelasLabel}>Nama<input required maxLength={120} className={kelasInput} value={f.nama} onChange={ubah("nama")} /></label>
          <label className={kelasLabel}>Domain<input required maxLength={200} className={kelasInput} value={f.domain} onChange={ubah("domain")} placeholder="contoh.com" /></label>
          <label className={kelasLabel}>Kategori<input maxLength={60} className={kelasInput} value={f.kategori} onChange={ubah("kategori")} /></label>
          <label className={kelasLabel}>Mulai<input type="date" className={kelasInput} value={f.mulai} onChange={ubah("mulai")} /></label>
          <label className={kelasLabel}>Status
            <select className={kelasInput} value={f.status} onChange={ubah("status")}>
              {(["persiapan", "aktif", "nonaktif"] as const).map((s) => <option key={s} value={s}>{LABEL_STATUS_SITUS[s]}</option>)}
            </select>
          </label>
          <label className={kelasLabel}>Target artikel<input type="number" min={0} max={10000} className={kelasInput} value={f.target_artikel} onChange={ubah("target_artikel")} /></label>
          <label className={kelasLabel}>Ambang bayar (Rp)<input inputMode="numeric" className={kelasInput} value={f.ambang_bayar} onChange={ubah("ambang_bayar")} /></label>
          <label className={kelasLabel}>Platform
            <select className={kelasInput} value={platform} onChange={(e) => setPlatform(e.target.value as Platform)} data-platform-situs>
              <option value="wordpress">WordPress (terbit lewat HRIS)</option><option value="lainnya">CMS lain (tandai terbit manual)</option>
            </select>
          </label>
        </div>
        <PesanGalat pesan={galat} />
        <div className="flex justify-end pt-1"><button type="submit" className={kelasTombolUtama} disabled={!!sibuk}>{sibuk ? "Menyimpan…" : "Simpan"}</button></div>
      </form>
    </Dialog>
  );
}
