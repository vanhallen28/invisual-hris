// src/components/adsense/TabAkun.tsx — akun AdSense (tahap & checklist), akun Facebook Ads, dan pemilik akun (manajer).
// Aturan keras ditegakkan database: satu pemilik satu akun AdSense; tahap Ajukan hanya bila checklist 5/5.
// AkunSaya: tampilan baca saja untuk peran Pemilik akun.
"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { bacaKaryawanPublik } from "@/lib/karyawanPublik";
import { Dialog, Lencana, PesanGalat, kelasInput, kelasLabel, kelasTombol, kelasTombolUtama } from "@/components/management/ui";
import {
  CEKLIS, TAHAP_AKUN, alasanBelumAjukan, jumlahCeklis, panggil, rupiah, statusAnggaran, tglPendek,
  type Akun, type AkunFb, type DataAdsense, type Pemilik,
} from "@/lib/adsense/adsense";
import { Gulir, Kartu, kelasTabel, kelasTd, kelasTh, useAksi, type PropsTab } from "./ui";

/** Pemakaian anggaran bulan ini (adsense_pakai_fb). null = belum ada data tahap 2 → tanda strip. */
function Terpakai({ f, pakai }: { f: AkunFb; pakai: Record<string, number> | null }) {
  if (!pakai) return <span className="text-gray-500">—</span>;
  const n = pakai[f.id] ?? 0;
  const s = statusAnggaran(n, f.batas_bulan, f.ambang_persen);
  if (!s) return <span className="tabular-nums">{rupiah(n)}<span className="block text-[11px] text-gray-500">tanpa batas</span></span>;
  const warna = s.tingkat === "melewati" ? "merah" : s.tingkat === "mendekati" ? "kuning" : "hijau";
  return (
    <div className="grid gap-1" data-anggaran={s.tingkat}>
      <div className="h-2 overflow-hidden rounded-full border border-white/10 bg-white/5" role="img" aria-label={`${s.persen}% dari batas`}>
        <div className={`h-full ${warna === "merah" ? "bg-red-500/70" : warna === "kuning" ? "bg-amber-400/70" : "bg-emerald-500/60"}`} style={{ width: `${Math.min(100, s.persen)}%` }} />
      </div>
      <span className="flex flex-wrap items-center gap-1.5 text-xs tabular-nums">{rupiah(n)} · {s.persen}%
        <Lencana warna={warna}>{s.tingkat === "melewati" ? "Melewati" : s.tingkat === "mendekati" ? "Mendekati" : "Normal"}</Lencana>
      </span>
    </div>
  );
}

function Tahapan({ tahap }: { tahap: number }) {
  return (
    <ol className="grid grid-cols-5 gap-1" aria-label={`Tahap ${TAHAP_AKUN[tahap - 1]}`}>
      {TAHAP_AKUN.map((n, i) => {
        const k = i + 1;
        return (
          <li key={n} aria-current={k === tahap ? "step" : undefined}
            className={`rounded-md border px-1 py-1 text-center text-[10.5px] font-semibold leading-tight ${k < tahap ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-300" : k === tahap ? "border-amber-500/40 bg-amber-500/15 text-amber-200" : "border-white/10 text-gray-500"}`}>
            {n}
          </li>
        );
      })}
    </ol>
  );
}

function KartuAkun({ a, d, ubah, jalankan, sibuk, baca }: { a: Akun; d: DataAdsense; ubah?: () => void; jalankan?: ReturnType<typeof useAksi>["jalankan"]; sibuk?: string | null; baca?: boolean }) {
  const [catatan, setCatatan] = useState("");
  const s = d.situs.find((x) => x.id === a.website_id);
  const o = d.pemilik.find((x) => x.id === a.owner_id);
  const n = jumlahCeklis(a.checklist);
  const tahap = (t: number, cat?: string) => jalankan?.(a.id, () => panggil(supabase, "adsense_ubah_tahap_akun", { p_id: a.id, p_tahap: t, p_catatan: cat || null }));
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-white/10 bg-kartu p-4" data-akun-adsense={a.kode_akun}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-mono text-base font-bold text-white">{a.kode_akun}</h3>
        <Lencana warna={a.tahap === 5 ? "hijau" : a.tahap === 4 ? "kuning" : "abu"}>{TAHAP_AKUN[a.tahap - 1]}</Lencana>
      </div>
      <p className="text-xs text-gray-400">
        <span className="font-semibold text-white">{s?.domain || "Belum ada situs"}</span>
        {o && <> · pemilik {o.nama} <Lencana warna={o.jenis === "internal" ? "biru" : "abu"}>{o.jenis}</Lencana></>}
        {a.diajukan_pada && <> · diajukan {tglPendek(a.diajukan_pada)}</>}
      </p>
      <Tahapan tahap={a.tahap} />
      <fieldset className="rounded-lg border border-white/10 bg-white/[0.02] p-3">
        <legend className="px-1 text-xs font-semibold text-gray-400">Checklist sebelum ajukan · {n} dari 5</legend>
        <div className="grid gap-1.5 sm:grid-cols-2">
          {CEKLIS.map((c) => (
            <label key={c.kunci} className="flex items-center gap-2 text-sm text-gray-300">
              <input type="checkbox" className="h-4 w-4 accent-white" checked={a.checklist?.[c.kunci] === true} disabled={baca || a.tahap >= 3 || sibuk === a.id}
                onChange={(e) => jalankan?.(a.id, () => panggil(supabase, "adsense_checklist_akun", { p_id: a.id, p_item: c.kunci, p_nilai: e.target.checked }))} />
              {c.label}
            </label>
          ))}
        </div>
      </fieldset>
      {a.catatan && <p className="text-xs text-gray-400">Catatan: {a.catatan}</p>}
      {!baca && (
        <div className="flex flex-wrap items-end gap-2">
          {a.tahap === 1 && <button type="button" className={kelasTombolUtama} disabled={sibuk === a.id} onClick={() => tahap(2)}>Naikkan ke Konten minimal</button>}
          {a.tahap === 2 && (
            <>
              <button type="button" className={kelasTombolUtama} disabled={sibuk === a.id} onClick={() => tahap(3)} data-naik-ajukan>Naikkan ke Ajukan</button>
              {alasanBelumAjukan(a.checklist) && <span className="text-xs text-gray-500">{alasanBelumAjukan(a.checklist)}</span>}
            </>
          )}
          {a.tahap === 3 && <button type="button" className={kelasTombolUtama} disabled={sibuk === a.id} onClick={() => tahap(4)}>Sudah diajukan ke Google</button>}
          {a.tahap === 4 && (
            <>
              <label className={`${kelasLabel} min-w-[12rem] flex-1`}>Catatan bila ditolak
                <input className={kelasInput} value={catatan} maxLength={1000} onChange={(e) => setCatatan(e.target.value)} placeholder="mis. konten belum cukup" />
              </label>
              <button type="button" className={kelasTombolUtama} disabled={sibuk === a.id} onClick={() => tahap(5)}>Disetujui Google</button>
              <button type="button" className={kelasTombol} disabled={sibuk === a.id} onClick={() => tahap(2, catatan)}>Ditolak Google</button>
            </>
          )}
          {(a.tahap === 2 || a.tahap === 3 || a.tahap === 5) && <button type="button" className={kelasTombol} disabled={sibuk === a.id} onClick={() => tahap(a.tahap - 1)}>Mundur satu tahap</button>}
          {ubah && <button type="button" className={kelasTombol} onClick={ubah}>Ubah</button>}
        </div>
      )}
    </div>
  );
}

export default function TabAkun({ d, segarkan }: PropsTab) {
  const { sibuk, galat, jalankan } = useAksi(segarkan);
  const [formAkun, setFormAkun] = useState<Akun | "baru" | null>(null);
  const [formFb, setFormFb] = useState<AkunFb | "baru" | null>(null);
  const [formPemilik, setFormPemilik] = useState<Pemilik | "baru" | null>(null);
  const nama = (id: string | null) => d.pemilik.find((o) => o.id === id)?.nama || "—";
  const domain = (id: string | null) => d.situs.find((s) => s.id === id)?.domain || "—";

  return (
    <div className="space-y-5" data-akun-tab>
      <Kartu judul="Akun AdSense" sub="Satu pemilik hanya boleh punya satu akun AdSense. Tahap Ajukan terbuka setelah checklist lima dari lima."
        aksi={<button type="button" className={kelasTombolUtama} onClick={() => setFormAkun("baru")}>+ Akun AdSense</button>}>
        <PesanGalat pesan={galat} />
        {d.akun.length === 0 ? <p className="text-sm text-gray-400">Belum ada akun AdSense.</p> : (
          <div className="mt-1 grid gap-4 lg:grid-cols-2">
            {d.akun.map((a) => <KartuAkun key={a.id} a={a} d={d} jalankan={jalankan} sibuk={sibuk} ubah={() => setFormAkun(a)} />)}
          </div>
        )}
      </Kartu>

      <Kartu judul="Facebook Ads" sub="Batas dan ambang per bulan. Terpakai = pengeluaran bulan ini dari laporan Facebook Ads yang diimpor (tab Impor data)."
        aksi={<button type="button" className={kelasTombolUtama} onClick={() => setFormFb("baru")}>+ Akun Facebook Ads</button>}>
        {d.fb.length === 0 ? <p className="text-sm text-gray-400">Belum ada akun Facebook Ads.</p> : (
          <Gulir>
            <table className={kelasTabel}>
              <thead><tr><th className={kelasTh}>Kode</th><th className={kelasTh}>Situs</th><th className={kelasTh}>Pemilik</th><th className={`${kelasTh} text-right`}>Batas/bulan</th><th className={`${kelasTh} text-right`}>Ambang</th><th className={kelasTh}>Terpakai bulan ini</th><th className={kelasTh}>Status</th><th className={kelasTh}><span className="sr-only">Aksi</span></th></tr></thead>
              <tbody>
                {d.fb.map((f) => (
                  <tr key={f.id}>
                    <td className={`${kelasTd} font-mono text-white`}>{f.kode_akun}</td>
                    <td className={kelasTd}>{domain(f.website_id)}</td>
                    <td className={kelasTd}>{nama(f.owner_id)}</td>
                    <td className={`${kelasTd} text-right tabular-nums`}>{rupiah(f.batas_bulan)}</td>
                    <td className={`${kelasTd} text-right tabular-nums`}>{f.ambang_persen}%</td>
                    <td className={`${kelasTd} min-w-[10rem]`}><Terpakai f={f} pakai={d.fb_pakai} /></td>
                    <td className={kelasTd}><Lencana warna={f.aktif ? "hijau" : "abu"}>{f.aktif ? "Aktif" : "Nonaktif"}</Lencana></td>
                    <td className={`${kelasTd} text-right`}><button type="button" className={kelasTombol} onClick={() => setFormFb(f)}>Ubah</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Gulir>
        )}
      </Kartu>

      <Kartu judul="Pemilik akun" sub="Pemilik eksternal tidak punya login HRIS; datanya diisi di sini."
        aksi={<button type="button" className={kelasTombolUtama} onClick={() => setFormPemilik("baru")}>+ Pemilik</button>}>
        {d.pemilik.length === 0 ? <p className="text-sm text-gray-400">Belum ada pemilik.</p> : (
          <Gulir>
            <table className={kelasTabel}>
              <thead><tr><th className={kelasTh}>Nama</th><th className={kelasTh}>Email</th><th className={kelasTh}>Jenis</th><th className={kelasTh}>Akun AdSense</th><th className={kelasTh}><span className="sr-only">Aksi</span></th></tr></thead>
              <tbody>
                {d.pemilik.map((o) => (
                  <tr key={o.id}>
                    <td className={`${kelasTd} text-white`}>{o.nama}{!o.aktif && <span className="ml-1.5"><Lencana>Nonaktif</Lencana></span>}</td>
                    <td className={kelasTd}>{o.email}</td>
                    <td className={kelasTd}><Lencana warna={o.jenis === "internal" ? "biru" : "abu"}>{o.jenis}</Lencana></td>
                    <td className={`${kelasTd} font-mono`}>{d.akun.find((a) => a.owner_id === o.id)?.kode_akun || <span className="font-sans text-gray-500">belum ada</span>}</td>
                    <td className={`${kelasTd} text-right`}><button type="button" className={kelasTombol} onClick={() => setFormPemilik(o)}>Ubah</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Gulir>
        )}
      </Kartu>

      {formAkun && <FormAkun d={d} awal={formAkun === "baru" ? null : formAkun} onTutup={() => setFormAkun(null)} segarkan={segarkan} />}
      {formFb && <FormFb d={d} awal={formFb === "baru" ? null : formFb} onTutup={() => setFormFb(null)} segarkan={segarkan} />}
      {formPemilik && <FormPemilik awal={formPemilik === "baru" ? null : formPemilik} onTutup={() => setFormPemilik(null)} segarkan={segarkan} />}
    </div>
  );
}

function FormAkun({ d, awal, onTutup, segarkan }: { d: DataAdsense; awal: Akun | null; onTutup: () => void; segarkan: () => Promise<void> }) {
  const [f, setF] = useState({ kode_akun: awal?.kode_akun || "", website_id: awal?.website_id || "", owner_id: awal?.owner_id || "", nama_akun: awal?.nama_akun || "" });
  const { sibuk, galat, jalankan } = useAksi(segarkan);
  const ubah = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const simpan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await jalankan("simpan", () => panggil(supabase, "adsense_simpan_akun", { p: { ...f, id: awal?.id || null } }))) onTutup();
  };
  return (
    <Dialog judul={awal ? `Ubah ${awal.kode_akun}` : "Akun AdSense baru"} sub="Mulai di tahap Siapkan situs." onTutup={onTutup} sibuk={!!sibuk} data-form-akun>
      <form onSubmit={simpan} className="grid gap-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={kelasLabel}>Kode akun<input required maxLength={40} pattern="[A-Za-z0-9_-]+" className={kelasInput} value={f.kode_akun} onChange={ubah("kode_akun")} placeholder="AS-001" /></label>
          <label className={kelasLabel}>Nama akun<input maxLength={120} className={kelasInput} value={f.nama_akun} onChange={ubah("nama_akun")} /></label>
          <label className={kelasLabel}>Pemilik
            <select required className={kelasInput} value={f.owner_id} onChange={ubah("owner_id")}>
              <option value="">— Pilih pemilik —</option>
              {d.pemilik.map((o) => {
                const punya = d.akun.find((a) => a.owner_id === o.id && a.id !== awal?.id);
                return <option key={o.id} value={o.id}>{o.nama}{punya ? ` · sudah punya ${punya.kode_akun}` : ""}</option>;
              })}
            </select>
          </label>
          <label className={kelasLabel}>Situs
            <select className={kelasInput} value={f.website_id} onChange={ubah("website_id")}>
              <option value="">— Belum ada —</option>
              {d.situs.map((s) => <option key={s.id} value={s.id}>{s.domain}</option>)}
            </select>
          </label>
        </div>
        <PesanGalat pesan={galat} />
        <div className="flex justify-end pt-1"><button type="submit" className={kelasTombolUtama} disabled={!!sibuk}>{sibuk ? "Menyimpan…" : "Simpan"}</button></div>
      </form>
    </Dialog>
  );
}

function FormFb({ d, awal, onTutup, segarkan }: { d: DataAdsense; awal: AkunFb | null; onTutup: () => void; segarkan: () => Promise<void> }) {
  const [f, setF] = useState({ kode_akun: awal?.kode_akun || "", website_id: awal?.website_id || "", owner_id: awal?.owner_id || "", batas_bulan: String(awal?.batas_bulan ?? ""), ambang_persen: String(awal?.ambang_persen ?? 80), aktif: awal?.aktif ?? true });
  const { sibuk, galat, jalankan } = useAksi(segarkan);
  const ubah = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const simpan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await jalankan("simpan", () => panggil(supabase, "adsense_simpan_fb", { p: { ...f, batas_bulan: f.batas_bulan.replace(/\D/g, ""), id: awal?.id || null } }))) onTutup();
  };
  return (
    <Dialog judul={awal ? `Ubah ${awal.kode_akun}` : "Akun Facebook Ads baru"} onTutup={onTutup} sibuk={!!sibuk} data-form-fb>
      <form onSubmit={simpan} className="grid gap-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={kelasLabel}>Kode akun<input required maxLength={40} pattern="[A-Za-z0-9_-]+" className={kelasInput} value={f.kode_akun} onChange={ubah("kode_akun")} placeholder="FB-001" /></label>
          <label className={kelasLabel}>Situs
            <select className={kelasInput} value={f.website_id} onChange={ubah("website_id")}><option value="">— Belum ada —</option>{d.situs.map((s) => <option key={s.id} value={s.id}>{s.domain}</option>)}</select>
          </label>
          <label className={kelasLabel}>Pemilik
            <select className={kelasInput} value={f.owner_id} onChange={ubah("owner_id")}><option value="">— Belum ada —</option>{d.pemilik.map((o) => <option key={o.id} value={o.id}>{o.nama}</option>)}</select>
          </label>
          <label className={kelasLabel}>Batas per bulan (Rp)<input inputMode="numeric" className={kelasInput} value={f.batas_bulan} onChange={ubah("batas_bulan")} placeholder="1500000" /></label>
          <label className={kelasLabel}>Ambang peringatan (%)<input type="number" min={1} max={100} className={kelasInput} value={f.ambang_persen} onChange={ubah("ambang_persen")} /></label>
          <label className="flex items-center gap-2 self-end pb-2 text-sm text-gray-300"><input type="checkbox" className="h-4 w-4 accent-white" checked={f.aktif} onChange={(e) => setF({ ...f, aktif: e.target.checked })} />Aktif</label>
        </div>
        <PesanGalat pesan={galat} />
        <div className="flex justify-end pt-1"><button type="submit" className={kelasTombolUtama} disabled={!!sibuk}>{sibuk ? "Menyimpan…" : "Simpan"}</button></div>
      </form>
    </Dialog>
  );
}

function FormPemilik({ awal, onTutup, segarkan }: { awal: Pemilik | null; onTutup: () => void; segarkan: () => Promise<void> }) {
  const [f, setF] = useState({ nama: awal?.nama || "", email: awal?.email || "", jenis: awal?.jenis || "eksternal", employee_id: awal?.employee_id || "", aktif: awal?.aktif ?? true });
  const [karyawan, setKaryawan] = useState<{ id: string; nama: string }[]>([]);
  const { sibuk, galat, jalankan } = useAksi(segarkan);
  useEffect(() => {
    let hidup = true;
    bacaKaryawanPublik(supabase, (q: any) => q.select("idKaryawan, nama").order("nama")).then(({ data }) => {   // eslint-disable-line @typescript-eslint/no-explicit-any
      if (hidup && Array.isArray(data)) setKaryawan(data.map((e: { idKaryawan: string; nama: string }) => ({ id: String(e.idKaryawan), nama: e.nama })));
    });
    return () => { hidup = false; };
  }, []);
  const ubah = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const simpan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await jalankan("simpan", () => panggil(supabase, "adsense_simpan_pemilik", { p: { ...f, id: awal?.id || null } }))) onTutup();
  };
  const hapus = async () => { if (awal && (await jalankan("hapus", () => panggil(supabase, "adsense_hapus_pemilik", { p_id: awal.id })))) onTutup(); };
  return (
    <Dialog judul={awal ? `Ubah ${awal.nama}` : "Pemilik baru"} sub="Pemilik internal terhubung ke data karyawan; eksternal tidak punya login HRIS." onTutup={onTutup} sibuk={!!sibuk} data-form-pemilik>
      <form onSubmit={simpan} className="grid gap-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={kelasLabel}>Nama<input required maxLength={120} className={kelasInput} value={f.nama} onChange={ubah("nama")} /></label>
          <label className={kelasLabel}>Email<input required type="email" maxLength={200} className={kelasInput} value={f.email} onChange={ubah("email")} /></label>
          <label className={kelasLabel}>Jenis
            <select className={kelasInput} value={f.jenis} onChange={ubah("jenis")}><option value="eksternal">Eksternal</option><option value="internal">Internal (karyawan)</option></select>
          </label>
          {f.jenis === "internal" && (
            <label className={kelasLabel}>Karyawan
              <select required className={kelasInput} value={f.employee_id} onChange={ubah("employee_id")}>
                <option value="">— Pilih karyawan —</option>
                {karyawan.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}
              </select>
            </label>
          )}
          <label className="flex items-center gap-2 self-end pb-2 text-sm text-gray-300"><input type="checkbox" className="h-4 w-4 accent-white" checked={f.aktif} onChange={(e) => setF({ ...f, aktif: e.target.checked })} />Aktif</label>
        </div>
        <PesanGalat pesan={galat} />
        <div className="flex flex-wrap justify-between gap-2 pt-1">
          {awal ? <button type="button" className={kelasTombol} onClick={hapus} disabled={!!sibuk}>Hapus pemilik</button> : <span />}
          <button type="submit" className={kelasTombolUtama} disabled={!!sibuk}>{sibuk === "simpan" ? "Menyimpan…" : "Simpan"}</button>
        </div>
      </form>
    </Dialog>
  );
}

/** Peran Pemilik akun: akun yang terhubung dengan dirinya, baca saja. */
export function AkunSaya({ d }: PropsTab) {
  if (d.akun.length === 0 && d.fb.length === 0) {
    return <Kartu judul="Akun saya"><p className="text-sm text-gray-400">Belum ada akun AdSense atau Facebook Ads yang terhubung dengan Anda.</p></Kartu>;
  }
  return (
    <div className="space-y-5" data-akun-saya>
      {d.akun.map((a) => <KartuAkun key={a.id} a={a} d={d} baca />)}
      {d.fb.length > 0 && (
        <Kartu judul="Facebook Ads">
          <ul className="space-y-1.5 text-sm text-gray-300">
            {d.fb.map((f) => <li key={f.id}><span className="font-mono text-white">{f.kode_akun}</span> · batas {rupiah(f.batas_bulan)} per bulan</li>)}
          </ul>
        </Kartu>
      )}
      <p className="text-xs text-gray-500">Pemilik akun hanya melihat akunnya sendiri. Kredensial dan keuangan tidak ditampilkan.</p>
    </div>
  );
}
