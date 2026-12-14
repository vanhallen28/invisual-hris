// src/components/management/bankide/umum.tsx — potongan tampilan bersama Bank Ide (tema Gelap & Neo-Brutal).
"use client";

import type { ReactNode } from "react";
import { useToast } from "@/components/Toast";
import { LABEL_JENIS_KARYA, LABEL_STATUS_IDE, LABEL_SUMBER, WARNA_STATUS_IDE, skorBantu, teksSkor, tenggatTerdekat, tglBi, type Ide } from "@/lib/management/bankIde";
import { Lencana } from "../ui";

/** Label kecil untuk setiap pengaturan yang belum diatur Pedoman (spesifikasi bagian 8). */
export function BelumDiatur() {
  return <span className="ml-1.5 inline-flex items-center rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-px text-[10px] font-semibold text-amber-300" data-belum-diatur>belum diatur Pedoman</span>;
}

export function Bagian({ judul, sub, kanan, children, ...rest }: { judul: string; sub?: ReactNode; kanan?: ReactNode; children: ReactNode } & Record<`data-${string}`, string | undefined>) {
  return (
    <section {...rest} className="space-y-3 rounded-xl border border-white/10 bg-kartu p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-white">{judul}</h3>
          {sub ? <p className="mt-0.5 text-xs text-gray-500">{sub}</p> : null}
        </div>
        {kanan}
      </div>
      {children}
    </section>
  );
}

export function Isian({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[10.5px] font-semibold uppercase tracking-wide text-gray-500">{label}</dt>
      <dd className="mt-0.5 break-words text-sm text-gray-200">{children}</dd>
    </div>
  );
}

export function TombolSalin({ teks, label = "Salin", className = "" }: { teks: string; label?: string; className?: string }) {
  const toast = useToast();
  const salin = async () => {
    try { await navigator.clipboard.writeText(teks); toast.sukses("Tersalin."); }
    catch { toast.gagal("Gagal menyalin — pilih teks lalu salin manual."); }
  };
  return <button type="button" onClick={salin} className={className} data-salin>{label}</button>;
}

/** Unduh teks sebagai berkas (CSV). */
export function unduhTeks(nama: string, teks: string, tipe = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([teks], { type: tipe }));
  const a = document.createElement("a");
  a.href = url; a.download = nama; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function LencanaStatus({ s }: { s: Ide["status"] }) {
  return <Lencana warna={WARNA_STATUS_IDE[s]} data-status-ide={s}>{LABEL_STATUS_IDE[s]}</Lencana>;
}

/** Kartu ide di Papan & daftar: ID, judul, sumber, PIC, tenggat terdekat, tanda terlambat. */
export function KartuIde({ ide, hari, skorAktif, onBuka, kecil = false }: { ide: Ide; hari: string; skorAktif?: boolean; onBuka: () => void; kecil?: boolean }) {
  const t = tenggatTerdekat(ide, hari);
  const skor = skorAktif ? skorBantu(ide) : null;
  return (
    <button type="button" onClick={onBuka} data-kartu-ide={ide.nomor}
      className="group block w-full rounded-lg border border-white/10 bg-white/[0.03] p-3 text-left transition-colors hover:border-white/25 hover:bg-white/[0.06] focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40 cursor-pointer">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] font-bold text-gray-400">{ide.nomor}</span>
        <span className="flex flex-wrap justify-end gap-1">
          {ide.contoh && <Lencana warna="ungu">Contoh</Lencana>}
          {t?.terlambat && <Lencana warna="merah" data-terlambat>Terlambat</Lencana>}
        </span>
      </div>
      <p className={`mt-1 font-semibold leading-snug text-white ${kecil ? "text-xs" : "text-[13px]"}`}>{ide.judul}</p>
      <p className="mt-1 text-[11px] text-gray-500">{LABEL_SUMBER[ide.sumber]} · {LABEL_JENIS_KARYA[ide.jenis]}</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-gray-400">
        {ide.pic_nama && <span>PIC {ide.pic_nama}</span>}
        {ide.minta_ambil_nama && ide.status === "prioritas" && <span className="text-amber-300">Diminta {ide.minta_ambil_nama}</span>}
        {t && <span className={t.terlambat ? "font-semibold text-red-300" : ""}>{t.label} {tglBi(t.tanggal)}</span>}
        {skor != null && <span className="font-mono">skor {teksSkor(skor)}</span>}
      </div>
    </button>
  );
}

/** Navigasi sub-bagian Bank Ide. */
export function SubNav<K extends string>({ item, aktif, onPilih }: { item: { k: K; l: string; jumlah?: number }[]; aktif: K; onPilih: (k: K) => void }) {
  return (
    <div role="tablist" aria-label="Bagian Bank Ide" className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:thin]">
      {item.map((t) => (
        <button key={t.k} type="button" role="tab" aria-selected={aktif === t.k} onClick={() => onPilih(t.k)} data-sub-bi={t.k}
          className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${aktif === t.k ? "border-white bg-white text-black" : "border-white/10 bg-white/[0.04] text-gray-300 hover:bg-white/[0.08]"}`}>
          {t.l}{t.jumlah ? <span className={`ml-1.5 rounded px-1 font-mono text-[10px] ${aktif === t.k ? "bg-black/10" : "bg-white/10"}`}>{t.jumlah}</span> : null}
        </button>
      ))}
    </div>
  );
}
