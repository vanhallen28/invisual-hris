// src/components/management/bankide/TabBankIde.tsx
// Bank Ide Studio Project (bank-ide.sql): Papan, Ajukan, Antrean prioritas, Agenda Jumat, Kapasitas, Detail, Laporan, Pengaturan.
// Dipakai tab "Bank Ide" di Management dan halaman "Studio Project" Anggota Service (/user/bank-ide).
// Data dimuat hanya saat bagian ini dibuka; semua perubahan lewat RPC bi_* (lib/management/bankIdeData).
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { muatPetaLibur } from "@/lib/hariLiburData";
import type { PetaLibur } from "@/lib/hariLibur";
import { isoWib, tambahHariIso } from "@/lib/management/hariKerja";
import { mingguKerja, type BarisKap } from "@/lib/management/bankIde";
import { muatKapasitas, muatSayaBi, muatSemuaBi, type DataBi, type SayaBi } from "@/lib/management/bankIdeData";
import { Kosong } from "../ui";
import { SubNav } from "./umum";
import PapanIde from "./PapanIde";
import FormIde from "./FormIde";
import DetailIde from "./DetailIde";
import AntreanPrioritas from "./AntreanPrioritas";
import AgendaJumat from "./AgendaJumat";
import KapasitasService from "./KapasitasService";
import LaporanIde from "./LaporanIde";
import PengaturanIde from "./PengaturanIde";
import TugasSaya from "./TugasSaya";

export type Sub = "papan" | "ajukan" | "antrean" | "agenda" | "kapasitas" | "laporan" | "pengaturan" | "tugas";
const MGMT = ["studio_manager", "pm", "hr", "leader_sosmed", "leader_service", "leader_marketplace", "owner"];

export type KonteksBi = {
  saya: SayaBi; data: DataBi; peta: PetaLibur | null; hari: string; hariRapat: number; jamRapat: number;
  kapMinggu: BarisKap[]; muatUlang: () => Promise<void>; buka: (id: string) => void; pindah: (s: Sub) => void;
};

export default function TabBankIde({ halamanAnggota = false }: { halamanAnggota?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const cari = useSearchParams();
  const [saya, setSaya] = useState<SayaBi | null | undefined>(undefined);
  const [data, setData] = useState<DataBi | null | undefined>(undefined);
  const [peta, setPeta] = useState<PetaLibur | null>(null);
  const [rapat, setRapat] = useState({ hari: 1, jam: 10 });
  const [kapMinggu, setKapMinggu] = useState<BarisKap[]>([]);
  const [hari, setHari] = useState(() => isoWib(new Date()));

  const muatKap = useCallback(async (h: string, p: PetaLibur | null) => {
    const m = mingguKerja(h, p);
    setKapMinggu(await muatKapasitas(supabase, m.senin, tambahHariIso(m.senin, 6)));
  }, []);
  const muatUlang = useCallback(async () => {
    const h = isoWib(new Date());
    setHari(h);
    const d = await muatSemuaBi(supabase);
    setData(d);
    await muatKap(h, peta);
  }, [muatKap, peta]);

  useEffect(() => {
    let hidup = true;
    (async () => {
      const h = isoWib(new Date());
      const [s, d, p, pr] = await Promise.all([
        muatSayaBi(supabase), muatSemuaBi(supabase),
        muatPetaLibur(supabase, tambahHariIso(h, -400), tambahHariIso(h, 200)).catch(() => null),
        Promise.resolve(supabase.from("pengaturan").select("kunci, nilai").in("kunci", ["mgmt_hari_rapat", "mgmt_jam_rapat"])).catch(() => ({ data: null })),
      ]);
      if (!hidup) return;
      setSaya(s); setData(d); setPeta(p);
      const baris = ((pr as { data: { kunci: string; nilai: string }[] | null })?.data) || [];
      const hr = String(baris.find((b) => b.kunci === "mgmt_hari_rapat")?.nilai || "").trim();
      const jr = String(baris.find((b) => b.kunci === "mgmt_jam_rapat")?.nilai || "").trim();
      setRapat({ hari: /^[1-7]$/.test(hr) ? Number(hr) : 1, jam: /^\d{1,2}:\d{2}$/.test(jr) ? Number(jr.split(":")[0]) : 10 });
      if (s && d) await muatKap(h, p);
    })();
    return () => { hidup = false; };
  }, [muatKap]);

  // Perubahan orang lain terlihat saat kembali ke tab ini (tanpa polling).
  useEffect(() => {
    const segarkan = () => { if (document.visibilityState === "visible" && saya && data) muatUlang(); };
    document.addEventListener("visibilitychange", segarkan);
    return () => document.removeEventListener("visibilitychange", segarkan);
  }, [saya, data, muatUlang]);

  const peran = useMemo(() => saya?.peran || [], [saya]);
  const anggotaSaja = peran.includes("anggota_service") && !peran.some((p) => MGMT.includes(p));
  const leader = peran.some((p) => p.startsWith("leader_"));
  const menu = useMemo(() => {
    const m: { k: Sub; l: string; jumlah?: number }[] = [];
    const ide = data?.ide || [];
    if (anggotaSaja) {
      m.push({ k: "tugas", l: "Tugas saya", jumlah: ide.filter((i) => i.pic_id && i.pic_id === saya?.idk && ["ditugaskan", "dikerjakan", "revisi", "dijeda", "menunggu_qc"].includes(i.status)).length });
      m.push({ k: "antrean", l: "Antrean prioritas", jumlah: ide.filter((i) => i.status === "prioritas").length });
      m.push({ k: "papan", l: "Papan" });
      return m;
    }
    m.push({ k: "papan", l: "Papan" });
    if (leader) m.push({ k: "ajukan", l: "+ Ajukan ide" });
    m.push({ k: "antrean", l: "Antrean prioritas", jumlah: ide.filter((i) => i.status === "masuk" || i.status === "ditinjau").length });
    m.push({ k: "agenda", l: "Agenda Jumat" }, { k: "kapasitas", l: "Kapasitas hari ini" }, { k: "laporan", l: "Laporan" }, { k: "pengaturan", l: "Pengaturan" });
    return m;
  }, [anggotaSaja, leader, data, saya]);

  const subDiminta = cari.get("sub") as Sub | null;
  const sub: Sub = menu.some((x) => x.k === subDiminta) ? (subDiminta as Sub) : menu[0]?.k || "papan";
  const idDetail = cari.get("id");
  const setUrl = useCallback((s: Sub, id?: string | null) => {
    const q = new URLSearchParams(Array.from(cari.entries()));
    if (!halamanAnggota) q.set("tab", "bank-ide");
    q.set("sub", s);
    if (id) q.set("id", id); else q.delete("id");
    router.replace(`${pathname}?${q.toString()}`, { scroll: false });
  }, [cari, halamanAnggota, pathname, router]);

  if (saya === undefined || data === undefined) return <p className="py-10 text-center text-sm text-gray-500" aria-busy="true">Memuat Bank Ide…</p>;
  if (saya === null || data === null) return <Kosong>Bank Ide belum tersedia.</Kosong>;
  if (!peran.length) return <Kosong>Bank Ide hanya untuk anggota Management dan Anggota Service.</Kosong>;

  const k: KonteksBi = {
    saya, data, peta, hari, hariRapat: rapat.hari, jamRapat: rapat.jam, kapMinggu, muatUlang,
    buka: (id) => setUrl(sub, id), pindah: (s) => setUrl(s),
  };
  const ideDetail = idDetail ? data.ide.find((i) => i.id === idDetail || i.nomor === idDetail) : null;

  return (
    <div className="space-y-4" data-bank-ide>
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-white/10 bg-kartu p-4 sm:p-5">
        <div className="max-w-[70ch]">
          <h2 className="text-sm font-bold text-white">Bank Ide Studio Project</h2>
          <p className="mt-0.5 text-xs text-gray-500">
            Ide dari leader divisi (produk laris, dicari pembeli, tren konten). PM menetapkan prioritas di rapat Senin; Leader Service menugaskan ke anggota saat tidak ada proyek klien. Proyek klien selalu didahulukan.
          </p>
        </div>
        <button type="button" onClick={muatUlang} className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-bold text-gray-300 hover:bg-white/[0.08] cursor-pointer" data-muat-ulang-bi>Muat ulang</button>
      </div>
      {ideDetail ? (
        <DetailIde key={ideDetail.id + ideDetail.versi} ide={ideDetail} k={k} onKembali={() => setUrl(sub)} />
      ) : (
        <>
          <SubNav item={menu} aktif={sub} onPilih={(s) => setUrl(s)} />
          {idDetail && <Kosong>Ide tidak ditemukan.</Kosong>}
          {sub === "papan" && <PapanIde k={k} />}
          {sub === "ajukan" && <FormIde k={k} onSelesai={(id) => setUrl("papan", id)} onBatal={() => setUrl("papan")} />}
          {sub === "antrean" && <AntreanPrioritas k={k} />}
          {sub === "agenda" && <AgendaJumat k={k} />}
          {sub === "kapasitas" && <KapasitasService k={k} />}
          {sub === "laporan" && <LaporanIde k={k} />}
          {sub === "pengaturan" && <PengaturanIde k={k} />}
          {sub === "tugas" && <TugasSaya k={k} />}
        </>
      )}
    </div>
  );
}
