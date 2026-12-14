// src/components/management/bankide/AgendaJumat.tsx — Ringkasan agenda Jumat 17.00 untuk rapat Senin; bisa disalin sebagai teks.
"use client";

import { useMemo } from "react";
import { ideMingguIni, qcTerlambat, rapatBerikut, TARGET_MP5, teksAgenda, tglBi, waktuBi } from "@/lib/management/bankIde";
import { Lencana, kelasTombolUtama } from "../ui";
import { Bagian, TombolSalin } from "./umum";
import type { KonteksBi } from "./TabBankIde";

export default function AgendaJumat({ k }: { k: KonteksBi }) {
  const sekarang = useMemo(() => new Date(), []);
  const kapHariIni = k.kapMinggu.filter((r) => r.tanggal === k.hari);
  const teks = useMemo(() => teksAgenda({ ide: k.data.ide, jeda: k.data.jeda, kapasitasHariIni: kapHariIni, sekarang, peta: k.peta,
    pengaturan: k.data.pengaturan, hariRapat: k.hariRapat, jamRapat: k.jamRapat }), [k, kapHariIni, sekarang]);
  const rapat = rapatBerikut(sekarang, k.hariRapat, k.jamRapat, k.peta);
  const { pengaju } = ideMingguIni(k.data.ide, k.hari, k.peta);
  const lmp = pengaju.filter((p) => p.peran === "leader_marketplace");
  const qc = k.data.ide.filter((i) => qcTerlambat(i, k.hari)).length;
  const jumat = new Date(Date.parse(`${k.hari}T00:00:00Z`)).getUTCDay() === 5;

  return (
    <div className="space-y-4" data-agenda-jumat>
      <div className="grid gap-3 sm:grid-cols-3">
        <Bagian judul="Rapat berikutnya"><p className="text-lg font-bold text-white">{tglBi(rapat.tanggal)} {k.jamRapat}.00</p>{rapat.digeser && <Lencana warna="kuning">Digeser — Senin libur</Lencana>}</Bagian>
        <Bagian judul="Ide Leader Marketplace minggu ini">
          <p className="text-lg font-bold text-white">{lmp.reduce((n, p) => n + p.ide.length, 0)} <span className="text-sm font-normal text-gray-500">/ target {TARGET_MP5}</span></p>
          {lmp.reduce((n, p) => n + p.ide.length, 0) < TARGET_MP5 && <Lencana warna="merah">Kurang dari 3</Lencana>}
        </Bagian>
        <Bagian judul="QC terlambat"><p className="text-lg font-bold text-white">{qc}</p></Bagian>
      </div>
      <Bagian judul="Teks agenda" sub={`Dibagikan PM setiap Jumat 17.00.${jumat ? "" : " Hari ini bukan Jumat — isi tetap dihitung dari data terbaru."} Disusun ${waktuBi(sekarang)}.`}
        kanan={<TombolSalin teks={teks} label="Salin teks" className={kelasTombolUtama} />}>
        <pre className="max-h-[60vh] overflow-auto whitespace-pre-wrap rounded-lg border border-white/10 bg-white/[0.03] p-3 font-mono text-[12px] leading-relaxed text-gray-200" data-teks-agenda>{teks}</pre>
      </Bagian>
    </div>
  );
}
