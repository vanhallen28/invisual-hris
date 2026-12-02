// src/components/adsense/AdSense.tsx
// Modul AdSense (spesifikasi: docs/superpowers/specs/2026-12-02-adsense-design.md). Tab mengikuti peran dari database
// (adsense_peran_saya / adsense_muat). Tanpa peran atau SQL belum dipasang → kartu keterangan, tanpa data.
"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { LABEL_PERAN, muatAdsense, tabUntuk, type HasilMuat, type KunciTab } from "@/lib/adsense/adsense";
import TabRingkasan from "./TabRingkasan";
import TabPlugin from "./TabPlugin";
import TabAkun, { AkunSaya } from "./TabAkun";
import TabSitus from "./TabSitus";
import TabArtikel from "./TabArtikel";
import { TabLog, TabPeran } from "./TabPeranLog";
import TabKeuangan from "./TabKeuangan";
import TabImpor from "./TabImpor";
import TabPengingat from "./TabPengingat";
import TabKredensial from "./TabKredensial";

export default function AdSense({ portal }: { portal: "admin" | "user" }) {
  const [hasil, setHasil] = useState<HasilMuat | undefined>(undefined);
  const router = useRouter();
  const pathname = usePathname();
  const cari = useSearchParams();

  const segarkan = useCallback(async () => {
    const h = await muatAdsense(supabase);
    setHasil(h);
  }, []);
  useEffect(() => {
    let hidup = true;
    muatAdsense(supabase).then((h) => { if (hidup) setHasil(h); });
    return () => { hidup = false; };
  }, []);

  if (hasil === undefined) return <div className="py-20 text-center text-sm text-gray-500" aria-busy="true">Memuat AdSense…</div>;
  if (hasil.status !== "ok") {
    return (
      <section className="rounded-xl border border-white/10 bg-kartu p-5" data-adsense-tertutup>
        <h1 className="font-display text-2xl font-bold tracking-tight text-white">AdSense</h1>
        <p className="mt-2 text-sm text-gray-400">
          {hasil.status === "galat" ? `Gagal memuat: ${hasil.pesan}` : hasil.status === "belum_dipasang" ? "Modul AdSense belum tersedia." : "Akun Anda belum diberi akses AdSense."}
        </p>
      </section>
    );
  }

  const d = hasil.data;
  const tabs = tabUntuk(d.peran);
  const diminta = cari.get("tab") as KunciTab | null;
  const tab: KunciTab = tabs.some((t) => t.kunci === diminta) ? (diminta as KunciTab) : tabs[0].kunci;
  const pindah = (k: KunciTab) => router.replace(`${pathname}?tab=${k}`, { scroll: false });
  const props = { d, segarkan, portal };

  return (
    <div className="space-y-5" data-adsense data-peran-adsense={d.peran}>
      <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-6 md:flex-row md:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white">AdSense</h1>
          <p className="mt-1 text-xs text-gray-500">Plugin, akun iklan, situs, artikel, dan tugas tim AdSense dalam satu papan.</p>
        </div>
        <span className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[10.5px] font-bold uppercase tracking-wide text-gray-300" aria-label="Peran Anda">
          {LABEL_PERAN[d.peran]}
        </span>
      </div>

      {tabs.length > 1 && (
        <div role="tablist" aria-label="Bagian AdSense" className="flex gap-1 overflow-x-auto whitespace-nowrap border-b border-white/10 [scrollbar-width:thin]">
          {tabs.map((t) => (
            <button key={t.kunci} type="button" role="tab" id={`tab-${t.kunci}`} aria-selected={tab === t.kunci} aria-controls={`panel-${t.kunci}`}
              data-tab-adsense={t.kunci} onClick={() => pindah(t.kunci)}
              className={`-mb-px shrink-0 cursor-pointer border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${tab === t.kunci ? "border-white text-white" : "border-transparent text-gray-500 hover:text-gray-300"}`}>
              {t.label}
            </button>
          ))}
        </div>
      )}

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === "ringkasan" && <TabRingkasan {...props} />}
        {tab === "plugin" && <TabPlugin {...props} />}
        {tab === "akun" && <TabAkun {...props} />}
        {tab === "situs" && <TabSitus {...props} />}
        {tab === "artikel" && <TabArtikel {...props} />}
        {tab === "keuangan" && <TabKeuangan {...props} />}
        {tab === "impor" && <TabImpor {...props} />}
        {tab === "kredensial" && <TabKredensial {...props} />}
        {tab === "pengingat" && <TabPengingat {...props} />}
        {tab === "peran" && <TabPeran {...props} />}
        {tab === "log" && <TabLog {...props} />}
        {tab === "saya" && <AkunSaya {...props} />}
      </div>
    </div>
  );
}
