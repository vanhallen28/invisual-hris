// src/components/management/bankide/TugasSaya.tsx — Anggota Service: studio project yang sedang dipegang, permintaan ambil, dan riwayat.
"use client";

import { useState } from "react";
import { LABEL_STATUS_KAP, aksiTersedia, tglBi, type Ide } from "@/lib/management/bankIde";
import { Kosong, Lencana, kelasTombol, kelasTombolUtama } from "../ui";
import { Bagian, KartuIde } from "./umum";
import DialogAksi, { LABEL_TOMBOL } from "./DialogAksi";
import type { KonteksBi } from "./TabBankIde";

const PEGANG = ["ditugaskan", "dikerjakan", "revisi", "dijeda", "menunggu_qc"];

export default function TugasSaya({ k }: { k: KonteksBi }) {
  const [dialog, setDialog] = useState<{ aksi: string; ide: Ide } | null>(null);
  const saya = k.saya.idk;
  const pegang = k.data.ide.filter((i) => i.pic_id === saya && PEGANG.includes(i.status));
  const minta = k.data.ide.filter((i) => i.status === "prioritas" && i.minta_ambil_id === saya);
  const riwayat = k.data.ide.filter((i) => i.pic_id === saya && ["selesai", "dipublikasikan", "dirilis"].includes(i.status)).slice(0, 10);
  const hariIni = k.kapMinggu.find((r) => r.id_karyawan === saya && r.tanggal === k.hari);
  const ks = { peran: k.saya.peran, idkSaya: saya, uidSaya: k.saya.uid, pengaturan: k.data.pengaturan };

  return (
    <div className="space-y-4" data-tugas-saya>
      {hariIni && (
        <p className="rounded-xl border border-white/10 bg-kartu px-4 py-3 text-sm text-gray-300">
          Status Anda hari ini ({tglBi(k.hari)}): <Lencana warna={hariIni.status === "kosong" ? "merah" : hariIni.status === "studio" ? "hijau" : "biru"}>{LABEL_STATUS_KAP[hariIni.status]}</Lencana>
          {hariIni.status === "kosong" && <> — ambil ide dari <button type="button" className="text-tint underline cursor-pointer" onClick={() => k.pindah("antrean")}>Antrean prioritas</button>.</>}
        </p>
      )}
      <Bagian judul="Studio project yang saya pegang" sub="Proyek klien selalu didahulukan; jeda dilakukan Leader Service.">
        {pegang.length === 0 ? <Kosong>Belum ada. Ajukan diri dari Antrean prioritas — Leader Service yang menugaskan.</Kosong> : (
          <ul className="space-y-3">
            {pegang.map((i) => {
              const a = aksiTersedia(i, ks).filter((x) => ["mulai", "progres", "kirim_qc"].includes(x));
              return (
                <li key={i.id} className="space-y-2" data-pegang={i.nomor}>
                  <KartuIde ide={i} hari={k.hari} onBuka={() => k.buka(i.id)} />
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-gray-400">Progres {i.progres}%{i.status === "menunggu_qc" && i.qc_tenggat ? ` · menunggu QC s/d ${tglBi(i.qc_tenggat)}` : ""}{i.status === "revisi" && i.qc_catatan ? ` · revisi: ${i.qc_catatan}` : ""}</span>
                    {a.map((x) => <button key={x} type="button" className={x === "progres" ? kelasTombol : kelasTombolUtama} onClick={() => setDialog({ aksi: x, ide: i })} data-aksi-bi={x}>{LABEL_TOMBOL[x]}</button>)}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Bagian>
      {minta.length > 0 && (
        <Bagian judul="Permintaan ambil saya" sub="Menunggu persetujuan Leader Service.">
          <div className="grid gap-2 sm:grid-cols-2">{minta.map((i) => <KartuIde key={i.id} ide={i} hari={k.hari} onBuka={() => k.buka(i.id)} />)}</div>
        </Bagian>
      )}
      {riwayat.length > 0 && (
        <Bagian judul="Sudah selesai">
          <div className="grid gap-2 sm:grid-cols-2">{riwayat.map((i) => <KartuIde key={i.id} ide={i} hari={k.hari} onBuka={() => k.buka(i.id)} kecil />)}</div>
        </Bagian>
      )}
      {dialog && <DialogAksi aksi={dialog.aksi} ide={dialog.ide} k={k} onTutup={() => setDialog(null)} />}
    </div>
  );
}
