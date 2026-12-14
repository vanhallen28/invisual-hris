// src/components/management/bankide/DialogAksi.tsx — dialog untuk setiap aksi alur ide (bi_aksi). Validasi akhir tetap di database.
"use client";

import { useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/components/Toast";
import { HARI_USAHA, LABEL_STATUS_KAP, LABEL_STATUS_IDE, ideMirip, tambahHariKerja, tenggatQc, tglBi, type Ide } from "@/lib/management/bankIde";
import { aksiIde } from "@/lib/management/bankIdeData";
import { Dialog, PesanGalat, kelasInput, kelasLabel, kelasTombol, kelasTombolUtama } from "../ui";
import type { KonteksBi } from "./TabBankIde";

export const LABEL_TOMBOL: Record<string, string> = {
  sunting: "Sunting", tinjau: "Tinjau → antrean", skor: "Skor bantu", tolak: "Tolak", gabung: "Gabungkan (ide kembar)",
  minta_ambil: "Ajukan ambil", batal_ambil: "Batalkan permintaan", tugaskan: "Tugaskan", batal_tugas: "Batalkan penugasan",
  mulai: "Mulai kerjakan", progres: "Perbarui progres", kirim_qc: "Kirim ke QC", jeda: "Jeda", lanjut: "Lanjutkan",
  qc_lolos: "QC lolos", qc_revisi: "Kembalikan untuk revisi", catat_publikasi: "Catat publikasi", publikasikan: "Tandai dipublikasikan",
  rilis: "Tautkan rilis marketplace", penjualan: "Isi penjualan 7 hari", arsipkan: "Arsipkan", pulihkan: "Pulihkan dari arsip",
};
/** Aksi tanpa isian — cukup konfirmasi. */
const SEDERHANA = new Set(["tinjau", "minta_ambil", "batal_ambil", "batal_tugas", "mulai", "arsipkan", "pulihkan"]);
const PENJELASAN: Record<string, string> = {
  tinjau: "Ide masuk antrean prioritas untuk rapat Senin.",
  minta_ambil: "Permintaan Anda menunggu persetujuan Leader Service. Penugasan tetap lewat Leader Service.",
  batal_ambil: "Permintaan ambil dihapus; ide tetap di antrean prioritas.",
  batal_tugas: "Ide kembali ke antrean prioritas tanpa PIC.",
  mulai: "Status menjadi Dikerjakan; waktu mulai dicatat sekarang.",
  arsipkan: "Ide tidak dihapus — bisa dipulihkan PM kapan saja.",
  pulihkan: "Ide kembali ke status sebelum diarsipkan (prioritas lama tidak dihidupkan lagi).",
};

export default function DialogAksi({ aksi, ide, k, onTutup, picAwal }: { aksi: string; ide: Ide; k: KonteksBi; onTutup: () => void; picAwal?: string }) {
  const toast = useToast();
  const hariIni = k.kapMinggu.filter((r) => r.tanggal === k.hari);
  const anggota = k.data.anggota.filter((a) => a.aktif);
  const statusHariIni = (id: string) => hariIni.find((r) => r.id_karyawan === id);
  const defaultPic = picAwal || ide.minta_ambil_id || anggota.find((a) => statusHariIni(a.id_karyawan)?.status === "kosong")?.id_karyawan || anggota[0]?.id_karyawan || "";
  const sosPm = k.saya.peran.includes("leader_sosmed") || k.saya.peran.includes("pm");
  const [v, setV] = useState<Record<string, string>>(() => ({
    catatan: "", alasan: aksi === "jeda" ? "klien_masuk" : "", kode_kartu: "", catat_klien: "1",
    pic_id: aksi === "lanjut" ? ide.pic_id || "" : defaultPic, brief: ide.brief || "",
    target_selesai: HARI_USAHA[ide.usaha] ? tambahHariKerja(k.hari, HARI_USAHA[ide.usaha] as number, k.peta) : "",
    progres: String(ide.progres ?? 0), progres_catatan: ide.progres_catatan || "", hasil_tautan: ide.hasil_tautan || "",
    dampak: ide.dampak ? String(ide.dampak) : "", keyakinan: ide.keyakinan ? String(ide.keyakinan) : "", catatan_pm: ide.catatan_pm || "",
    ke: "", url_behance: ide.url_behance || "", url_dribbble: ide.url_dribbble || "", diserahkan_sosmed: ide.diserahkan_sosmed_pada ? "1" : "",
    jadwal_tayang: ide.jadwal_tayang || "", mp_platform: ide.mp_platform || "", mp_rilis: ide.mp_rilis || k.hari, mp_tautan: ide.mp_tautan || "",
    mp_penjualan_7h: ide.mp_penjualan_7h?.toString() || "", mp_pendapatan_7h: ide.mp_pendapatan_7h?.toString() || "",
    mp_rating: ide.mp_rating?.toString() || "", mp_review: ide.mp_review || "",
  }));
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState("");
  const set = (key: string) => (e: { target: { value: string } }) => setV((x) => ({ ...x, [key]: e.target.value }));
  const tujuanGabung = useMemo(() => {
    const boleh = k.data.ide.filter((i) => i.id !== ide.id && !["digabung", "ditolak", "arsip"].includes(i.status));
    const mirip = new Set(ideMirip(ide.judul, boleh, 6).map((m) => m.id));
    return [...boleh].sort((a, b) => Number(mirip.has(b.id)) - Number(mirip.has(a.id)) || a.nomor.localeCompare(b.nomor)).map((i) => ({ ...i, mirip: mirip.has(i.id) }));
  }, [k.data.ide, ide.id, ide.judul]);

  const muatan = (): Record<string, unknown> => {
    switch (aksi) {
      case "tinjau": return v.catatan_pm ? { catatan_pm: v.catatan_pm } : {};
      case "skor": return { dampak: v.dampak, keyakinan: v.keyakinan, catatan_pm: v.catatan_pm };
      case "tolak": return { alasan: v.alasan };
      case "gabung": return { ke: v.ke, catatan: v.catatan };
      case "tugaskan": return { pic_id: v.pic_id, brief: v.brief, target_selesai: v.target_selesai || null };
      case "progres": return { progres: v.progres, progres_catatan: v.progres_catatan, ...(v.hasil_tautan ? { hasil_tautan: v.hasil_tautan } : {}) };
      case "kirim_qc": return { catatan: v.catatan, ...(v.hasil_tautan ? { hasil_tautan: v.hasil_tautan } : {}) };
      case "jeda": return { alasan: v.alasan, kode_kartu: v.kode_kartu, catatan: v.catatan, catat_klien: v.catat_klien === "1" };
      case "lanjut": return v.pic_id && v.pic_id !== ide.pic_id ? { pic_id: v.pic_id } : {};
      case "qc_lolos": case "qc_revisi": return { catatan: v.catatan };
      case "catat_publikasi": case "publikasikan": {
        const p: Record<string, unknown> = {};
        if (v.url_behance !== (ide.url_behance || "")) p.url_behance = v.url_behance;
        if (v.url_dribbble !== (ide.url_dribbble || "")) p.url_dribbble = v.url_dribbble;
        if ((v.diserahkan_sosmed === "1") !== !!ide.diserahkan_sosmed_pada) p.diserahkan_sosmed = v.diserahkan_sosmed === "1";
        if (sosPm && v.jadwal_tayang !== (ide.jadwal_tayang || "")) p.jadwal_tayang = v.jadwal_tayang;
        return p;
      }
      case "rilis": return { mp_platform: v.mp_platform, mp_rilis: v.mp_rilis, mp_tautan: v.mp_tautan };
      case "penjualan": return { mp_penjualan_7h: v.mp_penjualan_7h.replace(/[^\d]/g, ""), mp_pendapatan_7h: v.mp_pendapatan_7h.replace(/[^\d]/g, ""),
        mp_rating: v.mp_rating.replace(",", ".").trim(), mp_review: v.mp_review, mp_tautan: v.mp_tautan };
      default: return {};
    }
  };
  const kirim = async () => {
    setGalat("");
    if (aksi === "catat_publikasi" && Object.keys(muatan()).length === 0) return setGalat("Belum ada yang diubah.");
    setSibuk(true);
    const r = await aksiIde(supabase, ide.id, ide.versi, aksi, muatan());
    setSibuk(false);
    if (!r.ok) return setGalat(r.pesan || "Gagal menyimpan.");
    toast.sukses(`${ide.nomor}: ${LABEL_TOMBOL[aksi] || aksi} — ${LABEL_STATUS_IDE[(r.data?.status || ide.status) as Ide["status"]]}.`);
    onTutup();
    await k.muatUlang();
  };

  const tombolUtama = aksi === "batal_ambil" && k.saya.peran.includes("leader_service") && ide.minta_ambil_id !== k.saya.idk ? "Tolak permintaan" : LABEL_TOMBOL[aksi] || "Simpan";
  const judul = `${LABEL_TOMBOL[aksi] || aksi} · ${ide.nomor}`;
  const pratinjauQc = aksi === "kirim_qc" ? tenggatQc(new Date(), k.peta) : null;

  return (
    <Dialog judul={judul} sub={ide.judul} onTutup={onTutup} sibuk={sibuk} data-dialog-bi={aksi}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); kirim(); }}>
        {SEDERHANA.has(aksi) && <p className="text-sm text-gray-300">{PENJELASAN[aksi]}</p>}
        {aksi === "tinjau" && <label className={kelasLabel}>Catatan PM (opsional)<textarea className={`${kelasInput} min-h-[60px]`} value={v.catatan_pm} onChange={set("catatan_pm")} maxLength={1000} /></label>}
        {aksi === "skor" && (<>
          <p className="text-xs text-gray-500">Skor bantu = Dampak × Keyakinan ÷ Usaha (S=1, M=2, L=3). Hanya membantu mengurutkan; keputusan tetap di PM.</p>
          <div className="grid grid-cols-2 gap-2">
            <label className={kelasLabel}>Dampak (1–5)<select className={kelasInput} value={v.dampak} onChange={set("dampak")} data-isian="dampak"><option value="">—</option>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
            <label className={kelasLabel}>Keyakinan (1–5)<select className={kelasInput} value={v.keyakinan} onChange={set("keyakinan")} data-isian="keyakinan"><option value="">—</option>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
          </div>
          <label className={kelasLabel}>Catatan PM<textarea className={`${kelasInput} min-h-[60px]`} value={v.catatan_pm} onChange={set("catatan_pm")} maxLength={1000} /></label>
        </>)}
        {aksi === "tolak" && <label className={kelasLabel}>Alasan penolakan (wajib)<textarea className={`${kelasInput} min-h-[72px]`} value={v.alasan} onChange={set("alasan")} maxLength={1000} required data-isian="alasan" /></label>}
        {aksi === "gabung" && (<>
          <label className={kelasLabel}>Gabungkan ke ide<select className={kelasInput} value={v.ke} onChange={set("ke")} required data-isian="ke">
            <option value="">Pilih ide tujuan…</option>
            {tujuanGabung.map((i) => <option key={i.id} value={i.id}>{i.mirip ? "★ " : ""}{i.nomor} · {i.judul}</option>)}</select>
            <span className="font-normal text-gray-500">★ = judul mirip. Ide ini berstatus Digabung dan tetap tercatat.</span></label>
          <label className={kelasLabel}>Catatan (opsional)<input className={kelasInput} value={v.catatan} onChange={set("catatan")} maxLength={1000} /></label>
        </>)}
        {(aksi === "tugaskan" || aksi === "lanjut") && (
          <label className={kelasLabel}>{aksi === "lanjut" ? "PIC (bisa diganti)" : "Anggota Service"}
            <select className={kelasInput} value={v.pic_id} onChange={set("pic_id")} required data-isian="pic">
              {anggota.length === 0 && <option value="">Belum ada Anggota Service aktif</option>}
              {anggota.map((a) => { const st = statusHariIni(a.id_karyawan); return (
                <option key={a.id_karyawan} value={a.id_karyawan}>{a.nama}{st ? ` — ${LABEL_STATUS_KAP[st.status]}${st.ide ? ` ${st.ide}` : ""}${st.kode_kartu ? ` ${st.kode_kartu}` : ""}` : ""}{ide.minta_ambil_id === a.id_karyawan ? " · meminta" : ""}</option>); })}
            </select>
            {aksi === "tugaskan" && ide.minta_ambil_nama && <span className="font-normal text-amber-300">{ide.minta_ambil_nama} mengajukan diri mengambil ide ini.</span>}
          </label>
        )}
        {aksi === "tugaskan" && (<>
          <label className={kelasLabel}>Brief<textarea className={`${kelasInput} min-h-[96px]`} value={v.brief} onChange={set("brief")} maxLength={4000} placeholder="Lingkup, acuan, format hasil…" data-isian="brief" /></label>
          <label className={kelasLabel}>Target selesai<input type="date" className={kelasInput} value={v.target_selesai} onChange={set("target_selesai")} />
            <span className="font-normal text-gray-500">Isian awal dari estimasi usaha {ide.usaha}{HARI_USAHA[ide.usaha] ? ` (${HARI_USAHA[ide.usaha]} hari kerja)` : ""}; boleh diubah.</span></label>
        </>)}
        {aksi === "progres" && (<>
          <label className={kelasLabel}>Progres: {v.progres}%<input type="range" min={0} max={100} step={5} value={v.progres} onChange={set("progres")} className="w-full accent-white" data-isian="progres" /></label>
          <label className={kelasLabel}>Catatan progres<textarea className={`${kelasInput} min-h-[60px]`} value={v.progres_catatan} onChange={set("progres_catatan")} maxLength={1000} /></label>
          <label className={kelasLabel}>Tautan hasil (opsional)<input className={kelasInput} value={v.hasil_tautan} onChange={set("hasil_tautan")} placeholder="https://…" /></label>
        </>)}
        {aksi === "kirim_qc" && (<>
          <p className="rounded-lg bg-white/[0.05] px-3 py-2 text-xs text-gray-300" data-pratinjau-tenggat-qc>Tenggat QC: <b>{tglBi(pratinjauQc)}</b> (2 hari kerja). Penguji: {k.data.pengaturan.penguji_qc === "leader_marketplace" ? "Leader Marketplace" : k.data.pengaturan.penguji_qc.replace("_", " ")}.</p>
          <label className={kelasLabel}>Tautan hasil<input className={kelasInput} value={v.hasil_tautan} onChange={set("hasil_tautan")} placeholder="https://… (Drive/Figma)" data-isian="hasil" /></label>
          <label className={kelasLabel}>Catatan untuk penguji<textarea className={`${kelasInput} min-h-[60px]`} value={v.catatan} onChange={set("catatan")} maxLength={1000} /></label>
        </>)}
        {aksi === "jeda" && (<>
          <fieldset className="space-y-1.5"><legend className="text-xs font-semibold text-gray-400">Alasan jeda</legend>
            {[["klien_masuk", "Klien masuk (proyek klien didahulukan)"], ["lainnya", "Lainnya"]].map(([n, l]) => (
              <label key={n} className="flex cursor-pointer items-center gap-2 text-sm text-gray-200"><input type="radio" name="alasan-jeda" value={n} checked={v.alasan === n} onChange={set("alasan")} />{l}</label>))}
          </fieldset>
          {v.alasan === "klien_masuk" && (<>
            <label className={kelasLabel}>Kode kartu proyek klien (wajib)<input className={kelasInput} value={v.kode_kartu} onChange={set("kode_kartu")} maxLength={40} placeholder="mis. SRV-2026-118" required data-isian="kode-kartu" /></label>
            {ide.pic_nama && <label className="flex cursor-pointer items-center gap-2 text-xs text-gray-300"><input type="checkbox" checked={v.catat_klien === "1"} onChange={(e) => setV((x) => ({ ...x, catat_klien: e.target.checked ? "1" : "" }))} />Catat juga {ide.pic_nama} memegang proyek klien ini mulai hari ini (Kapasitas Service)</label>}
          </>)}
          <label className={kelasLabel}>{v.alasan === "lainnya" ? "Alasan (wajib)" : "Catatan (opsional)"}<textarea className={`${kelasInput} min-h-[60px]`} value={v.catatan} onChange={set("catatan")} maxLength={1000} required={v.alasan === "lainnya"} /></label>
          <p className="text-[11px] text-gray-500">Waktu jeda tidak dihitung sebagai waktu kerja. Jeda dan lanjut tercatat di riwayat.</p>
        </>)}
        {(aksi === "qc_lolos" || aksi === "qc_revisi") && (<>
          {ide.hasil_tautan && <p className="text-xs text-gray-400">Hasil: <a className="text-tint underline" href={ide.hasil_tautan} target="_blank" rel="noreferrer">{ide.hasil_tautan}</a></p>}
          <label className={kelasLabel}>{aksi === "qc_revisi" ? "Catatan revisi (wajib)" : "Catatan (opsional)"}<textarea className={`${kelasInput} min-h-[72px]`} value={v.catatan} onChange={set("catatan")} maxLength={1000} required={aksi === "qc_revisi"} data-isian="catatan-qc" /></label>
        </>)}
        {(aksi === "catat_publikasi" || aksi === "publikasikan") && (<>
          <label className={kelasLabel}>URL Behance<input className={kelasInput} value={v.url_behance} onChange={set("url_behance")} placeholder="https://www.behance.net/gallery/…" data-isian="behance" /></label>
          <label className={kelasLabel}>URL Dribbble<input className={kelasInput} value={v.url_dribbble} onChange={set("url_dribbble")} placeholder="https://dribbble.com/shots/…" /></label>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-200"><input type="checkbox" checked={v.diserahkan_sosmed === "1"} onChange={(e) => setV((x) => ({ ...x, diserahkan_sosmed: e.target.checked ? "1" : "" }))} data-isian="sosmed" />Diserahkan ke Sosmed sebagai konten proses</label>
          {sosPm && <label className={kelasLabel}>Jadwal tayang konten proses<input type="date" className={kelasInput} value={v.jadwal_tayang} onChange={set("jadwal_tayang")} /></label>}
          {aksi === "publikasikan" && <p className="text-[11px] text-gray-500">Butuh minimal satu tautan Behance/Dribbble atau tanda diserahkan ke Sosmed.</p>}
        </>)}
        {(aksi === "rilis" || aksi === "penjualan") && (<>
          {aksi === "rilis" && (<div className="grid gap-2 sm:grid-cols-2">
            <label className={kelasLabel}>Platform<input className={kelasInput} value={v.mp_platform} onChange={set("mp_platform")} list="bi-mp-platform" required placeholder="Canva / Adobe Express / …" data-isian="mp-platform" />
              <datalist id="bi-mp-platform"><option value="Canva" /><option value="Adobe Express" /><option value="Creative Market" /><option value="Envato" /></datalist></label>
            <label className={kelasLabel}>Tanggal rilis<input type="date" className={kelasInput} value={v.mp_rilis} onChange={set("mp_rilis")} required /></label>
          </div>)}
          <label className={kelasLabel}>Tautan listing<input className={kelasInput} value={v.mp_tautan} onChange={set("mp_tautan")} placeholder="https://…" /></label>
          {aksi === "penjualan" && (<>
            <div className="grid grid-cols-3 gap-2">
              <label className={kelasLabel}>Penjualan 7 hari<input inputMode="numeric" className={kelasInput} value={v.mp_penjualan_7h} onChange={set("mp_penjualan_7h")} data-isian="penjualan" /></label>
              <label className={kelasLabel}>Pendapatan (Rp)<input inputMode="numeric" className={kelasInput} value={v.mp_pendapatan_7h} onChange={set("mp_pendapatan_7h")} /></label>
              <label className={kelasLabel}>Rating (0–5)<input inputMode="decimal" className={kelasInput} value={v.mp_rating} onChange={set("mp_rating")} /></label>
            </div>
            <label className={kelasLabel}>Ringkasan review<textarea className={`${kelasInput} min-h-[72px]`} value={v.mp_review} onChange={set("mp_review")} maxLength={2000} /></label>
          </>)}
        </>)}
        <PesanGalat pesan={galat} />
        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <button type="button" className={kelasTombol} onClick={onTutup} disabled={sibuk}>Batal</button>
          <button type="submit" className={kelasTombolUtama} disabled={sibuk} data-kirim-aksi={aksi}>{sibuk ? "Menyimpan…" : tombolUtama}</button>
        </div>
      </form>
    </Dialog>
  );
}
