// src/components/management/bankide/PapanIde.tsx — Papan: satu kolom per status, filter divisi/jenis/platform/PIC.
"use client";

import { useMemo, useState } from "react";
import { LABEL_DIVISI_BI, LABEL_JENIS_KARYA, LABEL_PLATFORM, LABEL_STATUS_IDE, URUTAN_STATUS, type DivisiBi, type JenisKarya, type Platform, type StatusIde } from "@/lib/management/bankIde";
import { kelasInput, kelasLabel } from "../ui";
import { KartuIde } from "./umum";
import type { KonteksBi } from "./TabBankIde";

const CABANG: StatusIde[] = ["arsip", "ditolak", "digabung"];

export default function PapanIde({ k }: { k: KonteksBi }) {
  const [f, setF] = useState({ divisi: "", jenis: "", platform: "", pic: "", cari: "" });
  const [cabang, setCabang] = useState(false);
  const pic = useMemo(() => Array.from(new Set(k.data.ide.map((i) => i.pic_nama).filter(Boolean) as string[])).sort(), [k.data.ide]);
  const cocok = useMemo(() => k.data.ide.filter((i) =>
    (!f.divisi || i.divisi_pengaju === f.divisi) && (!f.jenis || i.jenis === f.jenis) && (!f.platform || i.platform.includes(f.platform as Platform))
    && (!f.pic || i.pic_nama === f.pic)
    && (!f.cari || `${i.nomor} ${i.judul} ${i.ringkasan}`.toLowerCase().includes(f.cari.toLowerCase()))), [k.data.ide, f]);
  const kolom = URUTAN_STATUS.filter((s) => cabang || !CABANG.includes(s));
  const aktif = Object.values(f).some(Boolean);

  return (
    <div className="space-y-3" data-papan-ide>
      <div className="grid gap-2 rounded-xl border border-white/10 bg-kartu p-4 sm:grid-cols-2 lg:grid-cols-5">
        <label className={kelasLabel}>Cari<input className={kelasInput} value={f.cari} onChange={(e) => setF({ ...f, cari: e.target.value })} placeholder="BI-001 atau judul" data-filter-bi="cari" /></label>
        <label className={kelasLabel}>Divisi pengaju<select className={kelasInput} value={f.divisi} onChange={(e) => setF({ ...f, divisi: e.target.value })} data-filter-bi="divisi">
          <option value="">Semua divisi</option>{(Object.keys(LABEL_DIVISI_BI) as DivisiBi[]).map((d) => <option key={d} value={d}>{LABEL_DIVISI_BI[d]}</option>)}</select></label>
        <label className={kelasLabel}>Jenis karya<select className={kelasInput} value={f.jenis} onChange={(e) => setF({ ...f, jenis: e.target.value })} data-filter-bi="jenis">
          <option value="">Semua jenis</option>{(Object.keys(LABEL_JENIS_KARYA) as JenisKarya[]).map((j) => <option key={j} value={j}>{LABEL_JENIS_KARYA[j]}</option>)}</select></label>
        <label className={kelasLabel}>Platform tujuan<select className={kelasInput} value={f.platform} onChange={(e) => setF({ ...f, platform: e.target.value })} data-filter-bi="platform">
          <option value="">Semua platform</option>{(Object.keys(LABEL_PLATFORM) as Platform[]).map((p) => <option key={p} value={p}>{LABEL_PLATFORM[p]}</option>)}</select></label>
        <label className={kelasLabel}>PIC<select className={kelasInput} value={f.pic} onChange={(e) => setF({ ...f, pic: e.target.value })} data-filter-bi="pic">
          <option value="">Semua PIC</option>{pic.map((p) => <option key={p} value={p}>{p}</option>)}</select></label>
        <div className="flex flex-wrap items-center gap-3 text-xs text-gray-400 sm:col-span-2 lg:col-span-5">
          <label className="inline-flex cursor-pointer items-center gap-2"><input type="checkbox" checked={cabang} onChange={(e) => setCabang(e.target.checked)} data-tampil-cabang />Tampilkan Arsip, Ditolak, dan Digabung</label>
          {aktif && <button type="button" className="text-tint underline cursor-pointer" onClick={() => setF({ divisi: "", jenis: "", platform: "", pic: "", cari: "" })}>Hapus filter</button>}
          <span className="ml-auto">{cocok.length} ide</span>
        </div>
      </div>
      <div className="-mx-1 overflow-x-auto pb-2 [scrollbar-width:thin]" tabIndex={0} aria-label="Papan Bank Ide, gulir ke samping untuk status lain">
        <div className="flex min-w-max gap-3 px-1">
          {kolom.map((s) => {
            const isi = cocok.filter((i) => i.status === s).sort((a, b) => (a.urutan ?? 999) - (b.urutan ?? 999) || b.dibuat_pada.localeCompare(a.dibuat_pada));
            return (
              <section key={s} className="w-[248px] shrink-0 rounded-xl border border-white/10 bg-kartu/60 p-2.5" aria-label={`${LABEL_STATUS_IDE[s]}, ${isi.length} ide`} data-kolom-status={s}>
                <h3 className="mb-2 flex items-center justify-between px-1 text-[11px] font-bold uppercase tracking-wide text-gray-400">
                  <span>{LABEL_STATUS_IDE[s]}</span><span className="font-mono text-gray-500">{isi.length}</span>
                </h3>
                <div className="space-y-2">
                  {isi.length === 0 ? <p className="rounded-lg border border-dashed border-white/10 px-2 py-4 text-center text-[11px] text-gray-600">Kosong</p>
                    : isi.map((i) => <KartuIde key={i.id} ide={i} hari={k.hari} skorAktif={k.data.pengaturan.skor_bantu && ["masuk", "ditinjau", "prioritas"].includes(s)} onBuka={() => k.buka(i.id)} kecil />)}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
