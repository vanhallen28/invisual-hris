// src/components/adsense/ui.tsx — potongan tampilan bersama modul AdSense (tema Gelap & Neo-Brutal memakai kelas yang sama
// dengan Management/Struktur, jadi tidak ada CSS baru).
"use client";

import { useState, type ReactNode } from "react";
import { Lencana, type Warna } from "@/components/management/ui";
import { infoTenggat, namaTim, type DataAdsense, type Hasil, type Tim } from "@/lib/adsense/adsense";

export type PropsTab = { d: DataAdsense; segarkan: () => Promise<void>; portal: "admin" | "user" };

export function Kartu({ judul, aksi, sub, children, className = "", ...rest }: { judul?: ReactNode; aksi?: ReactNode; sub?: ReactNode; children: ReactNode; className?: string } & Record<`data-${string}`, string | undefined>) {
  return (
    <section {...rest} className={`min-w-0 rounded-xl border border-white/10 bg-kartu p-5 ${className}`}>
      {(judul || aksi) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {judul && <h2 className="text-base font-bold text-white">{judul}</h2>}
            {sub && <p className="mt-0.5 text-xs text-gray-400">{sub}</p>}
          </div>
          {aksi && <div className="flex flex-wrap gap-2">{aksi}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

/** Kolom papan (kanban). Pada layar sempit papan digulir ke samping. */
export function Papan({ children }: { children: ReactNode }) {
  return <div className="grid auto-cols-[minmax(200px,1fr)] grid-flow-col gap-3 overflow-x-auto pb-2 [scrollbar-width:thin]">{children}</div>;
}
export function Kolom({ judul, jumlah, children }: { judul: string; jumlah: number; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-white/10 bg-white/[0.02] p-3" data-kolom-adsense>
      <div className="flex items-center justify-between gap-2 text-sm font-bold text-white">
        <span>{judul}</span>
        <Lencana>{String(jumlah)}</Lencana>
      </div>
      {jumlah === 0 ? <p className="py-3 text-center text-xs text-gray-500">Kosong</p> : children}
    </div>
  );
}
export function KartuMini({ children, ...rest }: { children: ReactNode } & Record<`data-${string}`, string | undefined>) {
  return <div {...rest} className="flex flex-col gap-2 rounded-lg border border-white/10 bg-kartu p-3">{children}</div>;
}

export function LencanaTenggat({ tenggat, hariIni, selesai }: { tenggat: string | null; hariIni: string; selesai?: boolean }) {
  const i = infoTenggat(tenggat, hariIni, selesai);
  if (!i) return null;
  const warna: Warna = i.warna === "merah" ? "merah" : i.warna === "kuning" ? "kuning" : i.warna === "hijau" ? "hijau" : "abu";
  return <Lencana warna={warna}>{i.teks}</Lencana>;
}

export function Inisial({ nama }: { nama: string }) {
  return (
    <span aria-hidden className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-[10px] font-bold text-white">
      {(nama || "?").trim().charAt(0).toUpperCase()}
    </span>
  );
}
export function NamaTim({ tim, id }: { tim: Tim[]; id: string | null }) {
  const n = namaTim(tim, id);
  return <span className="inline-flex min-w-0 items-center gap-1.5 text-xs text-gray-400"><Inisial nama={n} /><span className="truncate">{n}</span></span>;
}

/** Menjalankan satu RPC: tanda sibuk per tombol, pesan galat, lalu muat ulang data bila berhasil. */
export function useAksi(segarkan: () => Promise<unknown>) {
  const [sibuk, setSibuk] = useState<string | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const jalankan = async (kunci: string, fn: () => Promise<Hasil>): Promise<boolean> => {
    setSibuk(kunci);
    setGalat(null);
    const r = await fn();
    if (!r.ok) {
      setSibuk(null);
      setGalat(r.terlarang ? `Ditolak: ${r.pesan}` : r.pesan);
      return false;
    }
    await segarkan();
    setSibuk(null);
    return true;
  };
  return { sibuk, galat, setGalat, jalankan };
}

export const kelasTabel = "w-full min-w-[640px] text-left text-sm";
export const kelasTh = "border-b border-white/10 px-3 py-2.5 text-[11px] font-bold uppercase tracking-wider text-gray-500 font-mono";
export const kelasTd = "border-b border-white/5 px-3 py-2.5 align-top text-gray-300";
export function Gulir({ children }: { children: ReactNode }) {
  return <div className="relative overflow-x-auto rounded-lg border border-white/10 [scrollbar-width:thin]">{children}</div>;
}
