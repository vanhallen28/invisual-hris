// src/components/management/bankide/KapasitasService.tsx — Kapasitas Service hari ini: proyek klien / studio project / kosong / cuti.
// Leader Service: "Tugaskan dari antrean" untuk anggota kosong, dan mencatat periode proyek klien (selama belum tersambung ke HRIS).
"use client";

import { useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/components/Toast";
import { LABEL_STATUS_KAP, mingguKerja, tglBi, type Ide, type StatusKap } from "@/lib/management/bankIde";
import { tambahHariIso } from "@/lib/management/hariKerja";
import { aturKlien } from "@/lib/management/bankIdeData";
import { Dialog, Kosong, Lencana, PesanGalat, kelasInput, kelasLabel, kelasTombol, kelasTombolUtama, type Warna } from "../ui";
import { Bagian } from "./umum";
import DialogAksi from "./DialogAksi";
import type { KonteksBi } from "./TabBankIde";

const WARNA: Record<StatusKap, Warna> = { klien: "biru", studio: "hijau", kosong: "merah", cuti: "kuning", libur: "abu" };
const HURUF: Record<StatusKap, string> = { klien: "K", studio: "S", kosong: "–", cuti: "C", libur: "L" };
const HARI = ["Sen", "Sel", "Rab", "Kam", "Jum"];

export default function KapasitasService({ k }: { k: KonteksBi }) {
  const toast = useToast();
  const ls = k.saya.peran.includes("leader_service");
  const minggu = mingguKerja(k.hari, k.peta);
  const hariMinggu = HARI.map((_, n) => tambahHariIso(minggu.senin, n));
  const [pilihIde, setPilihIde] = useState<{ pic: string } | null>(null);
  const [tugas, setTugas] = useState<{ ide: Ide; pic: string } | null>(null);
  const [klien, setKlien] = useState<{ id_karyawan: string; nama: string } | null>(null);
  const [galat, setGalat] = useState("");
  const anggota = useMemo(() => {
    const per = new Map<string, { id: string; nama: string; hari: Record<string, { status: StatusKap; ide: string | null; kode: string | null }> }>();
    for (const r of k.kapMinggu) {
      const x = per.get(r.id_karyawan) || { id: r.id_karyawan, nama: r.nama, hari: {} };
      x.hari[r.tanggal] = { status: r.status, ide: r.ide, kode: r.kode_kartu };
      per.set(r.id_karyawan, x);
    }
    return [...per.values()];
  }, [k.kapMinggu]);
  const hitung = (s: StatusKap) => anggota.filter((a) => a.hari[k.hari]?.status === s).length;
  const prioritas = k.data.ide.filter((i) => i.status === "prioritas").sort((a, b) => (a.minggu_rapat || "").localeCompare(b.minggu_rapat || "") || (a.urutan ?? 99) - (b.urutan ?? 99));
  const klienAktif = k.data.klien.filter((c) => !c.batal && (!c.selesai || c.selesai >= k.hari));
  const nama = (id: string) => k.data.anggota.find((a) => a.id_karyawan === id)?.nama || id;
  const ideNomor = (nomor: string | null) => k.data.ide.find((i) => i.nomor === nomor);

  const ubahKlien = async (aksi: "akhiri" | "batal", id: string) => {
    setGalat("");
    if (aksi === "batal" && !(await toast.konfirmasi("Batalkan catatan proyek klien ini (salah catat)? Catatan tetap tersimpan tetapi tidak dihitung."))) return;
    const r = await aturKlien(supabase, aksi, { id, selesai: k.hari });
    if (!r.ok) return setGalat(r.pesan || "Gagal.");
    toast.sukses(aksi === "akhiri" ? "Proyek klien diakhiri hari ini." : "Catatan dibatalkan."); await k.muatUlang();
  };

  return (
    <div className="space-y-4" data-kapasitas-service>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(["klien", "studio", "kosong", "cuti"] as StatusKap[]).map((s) => (
          <div key={s} className="rounded-xl border border-white/10 bg-kartu p-4" data-ringkas-kap={s}>
            <p className="text-[10.5px] font-semibold uppercase tracking-wide text-gray-500">{LABEL_STATUS_KAP[s]}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-white">{hitung(s)}</p>
          </div>
        ))}
      </div>
      <Bagian judul={`Hari ini · ${tglBi(k.hari)}`} sub="Kosong = tidak memegang proyek klien, tidak memegang studio project (Ditugaskan/Dikerjakan/Revisi), dan tidak cuti. Kolom minggu: K klien · S studio · – kosong · C cuti/izin · L libur.">
        {anggota.length === 0 ? <Kosong>Belum ada Anggota Service aktif. Atur di Pengaturan.</Kosong> : (
          <div className="overflow-x-auto rounded-lg border border-white/10">
            <table className="w-full min-w-[640px] text-sm">
              <thead><tr className="border-b border-white/10 text-left text-[10.5px] uppercase tracking-wide text-gray-500">
                <th className="px-3 py-2 font-semibold">Anggota</th><th className="px-3 py-2 font-semibold">Hari ini</th>
                {hariMinggu.map((d, n) => <th key={d} className="px-1 py-2 text-center font-semibold">{HARI[n]}</th>)}
                <th className="px-3 py-2" />
              </tr></thead>
              <tbody>
                {anggota.map((a) => {
                  const h = a.hari[k.hari];
                  const ideIni = ideNomor(h?.ide || null);
                  return (
                    <tr key={a.id} className="border-b border-white/5 last:border-0" data-baris-kap={a.id}>
                      <td className="px-3 py-2.5 text-white">{a.nama}</td>
                      <td className="px-3 py-2.5">
                        {h ? <span className="flex flex-wrap items-center gap-1.5"><Lencana warna={WARNA[h.status]}>{LABEL_STATUS_KAP[h.status]}</Lencana>
                          {ideIni && <button type="button" className="font-mono text-xs text-tint underline cursor-pointer" onClick={() => k.buka(ideIni.id)}>{ideIni.nomor}</button>}
                          {h.kode && <span className="font-mono text-xs text-gray-400">{h.kode}</span>}</span> : "—"}
                      </td>
                      {hariMinggu.map((d) => { const x = a.hari[d]; return (
                        <td key={d} className={`px-1 py-2.5 text-center font-mono text-xs ${d === k.hari ? "font-bold text-white" : "text-gray-500"}`} title={x ? `${tglBi(d)}: ${LABEL_STATUS_KAP[x.status]}` : tglBi(d)}>{x ? HURUF[x.status] : ""}</td>); })}
                      <td className="px-3 py-2.5 text-right">
                        {ls && (
                          <span className="inline-flex flex-wrap justify-end gap-1.5">
                            {h?.status === "kosong" && <button type="button" className={kelasTombolUtama} disabled={!prioritas.length} onClick={() => setPilihIde({ pic: a.id })} data-tugaskan-dari-antrean={a.id}>Tugaskan dari antrean</button>}
                            <button type="button" className={kelasTombol} onClick={() => setKlien({ id_karyawan: a.id, nama: a.nama })} data-catat-klien={a.id}>Catat proyek klien</button>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {ls && !prioritas.length && <p className="text-xs text-gray-500">Antrean prioritas kosong — PM menetapkan prioritas di rapat Senin.</p>}
      </Bagian>

      <Bagian judul="Proyek klien yang sedang dipegang" sub="Diisi Leader Service selama status proyek klien belum tersambung ke HRIS.">
        {klienAktif.length === 0 ? <Kosong>Tidak ada.</Kosong> : (
          <ul className="space-y-2 text-sm" data-daftar-klien>
            {klienAktif.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 px-3 py-2">
                <span className="min-w-0 text-gray-200">{nama(c.id_karyawan)} · <span className="font-mono text-xs">{c.kode_kartu || "tanpa kode"}</span> · {tglBi(c.mulai)} – {c.selesai ? tglBi(c.selesai) : "sekarang"}{c.catatan ? <span className="text-gray-500"> · {c.catatan}</span> : null}</span>
                {ls && <span className="flex gap-1.5"><button type="button" className={kelasTombol} onClick={() => ubahKlien("akhiri", c.id)}>Selesai hari ini</button><button type="button" className={kelasTombol} onClick={() => ubahKlien("batal", c.id)}>Salah catat</button></span>}
              </li>
            ))}
          </ul>
        )}
        <PesanGalat pesan={galat} />
      </Bagian>

      {pilihIde && (
        <Dialog judul="Tugaskan dari antrean" sub={`Untuk ${nama(pilihIde.pic)} — urutan sesuai prioritas PM.`} onTutup={() => setPilihIde(null)} data-dialog-bi="pilih-antrean">
          <ol className="space-y-2">
            {prioritas.map((i) => (
              <li key={i.id}>
                <button type="button" className="flex w-full items-start gap-3 rounded-lg border border-white/10 bg-white/[0.03] p-3 text-left hover:bg-white/[0.07] cursor-pointer" data-pilih-ide-antrean={i.nomor}
                  onClick={() => { setTugas({ ide: i, pic: pilihIde.pic }); setPilihIde(null); }}>
                  <span className="font-mono text-sm font-bold text-gray-500">{i.urutan ?? "–"}</span>
                  <span className="min-w-0"><span className="font-mono text-xs text-gray-400">{i.nomor}</span> <span className="text-sm font-semibold text-white">{i.judul}</span>
                    <span className="block text-[11px] text-gray-500">Usaha {i.usaha}{i.alokasi ? ` · ${i.alokasi}` : ""}{i.minta_ambil_nama ? ` · diminta ${i.minta_ambil_nama}` : ""}</span></span>
                </button>
              </li>
            ))}
          </ol>
        </Dialog>
      )}
      {tugas && <DialogAksi aksi="tugaskan" ide={tugas.ide} k={k} picAwal={tugas.pic} onTutup={() => setTugas(null)} />}
      {klien && <DialogKlien k={k} a={klien} onTutup={() => setKlien(null)} />}
    </div>
  );
}

function DialogKlien({ k, a, onTutup }: { k: KonteksBi; a: { id_karyawan: string; nama: string }; onTutup: () => void }) {
  const toast = useToast();
  const [v, setV] = useState({ mulai: k.hari, selesai: "", kode_kartu: "", catatan: "" });
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState("");
  const kirim = async () => {
    setSibuk(true); setGalat("");
    const r = await aturKlien(supabase, "tambah", { id_karyawan: a.id_karyawan, mulai: v.mulai, selesai: v.selesai || null, kode_kartu: v.kode_kartu, catatan: v.catatan });
    setSibuk(false);
    if (!r.ok) return setGalat(r.pesan || "Gagal.");
    toast.sukses(`${a.nama}: proyek klien dicatat.`); onTutup(); await k.muatUlang();
  };
  return (
    <Dialog judul="Catat proyek klien" sub={a.nama} onTutup={onTutup} sibuk={sibuk} data-dialog-bi="klien">
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); kirim(); }}>
        <div className="grid grid-cols-2 gap-2">
          <label className={kelasLabel}>Mulai<input type="date" className={kelasInput} value={v.mulai} onChange={(e) => setV({ ...v, mulai: e.target.value })} required /></label>
          <label className={kelasLabel}>Selesai (opsional)<input type="date" className={kelasInput} value={v.selesai} onChange={(e) => setV({ ...v, selesai: e.target.value })} /></label>
        </div>
        <label className={kelasLabel}>Kode kartu proyek klien<input className={kelasInput} value={v.kode_kartu} maxLength={40} onChange={(e) => setV({ ...v, kode_kartu: e.target.value })} placeholder="mis. SRV-2026-118" /></label>
        <label className={kelasLabel}>Catatan<input className={kelasInput} value={v.catatan} maxLength={300} onChange={(e) => setV({ ...v, catatan: e.target.value })} /></label>
        <p className="text-[11px] text-gray-500">Studio project yang sedang dipegang anggota ini tidak otomatis dijeda — jeda lewat Detail ide (alasan: klien masuk).</p>
        <PesanGalat pesan={galat} />
        <div className="flex justify-end gap-2"><button type="button" className={kelasTombol} onClick={onTutup} disabled={sibuk}>Batal</button><button type="submit" className={kelasTombolUtama} disabled={sibuk}>Simpan</button></div>
      </form>
    </Dialog>
  );
}
