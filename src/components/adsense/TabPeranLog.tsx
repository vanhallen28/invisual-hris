// src/components/adsense/TabPeranLog.tsx
// Peran dan akses: tampilan baca saja (peran diatur di Karyawan → Edit karyawan → Akses AdSense, hanya akun @invisual.studio).
// Log aktivitas: adsense_log 30 hari terakhir (ditulis server, tidak bisa diubah; Log Aktivitas HRIS terpisah).
"use client";

import { useState } from "react";
import Link from "next/link";
import { Lencana, kelasInput, type Warna } from "@/components/management/ui";
import { LABEL_PERAN, TAB, ringkasPerubahan, waktuWib, type Peran } from "@/lib/adsense/adsense";
import { Gulir, Kartu, kelasTabel, kelasTd, kelasTh, type PropsTab } from "./ui";

const WARNA_PERAN: Record<string, Warna> = { admin: "biru", manajer: "kuning", pengembang: "biru", penulis: "hijau", pemilik: "ungu" };
const KOLOM: Peran[] = ["manajer", "pengembang", "penulis"];
const UBAH: Record<string, Peran[]> = { plugin: ["manajer", "pengembang"], artikel: ["manajer", "penulis"] };

export function TabPeran({ d, portal }: PropsTab) {
  return (
    <div className="grid gap-5 lg:grid-cols-2" data-peran-tab>
      <Kartu judul="Anggota tim" sub="Peran diberikan per karyawan. Akun @invisual.studio selalu punya akses penuh. Karyawan tanpa peran tidak melihat menu AdSense."
        aksi={d.peran === "admin" && portal === "admin" ? <Link href="/admin/karyawan" className="inline-flex items-center rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-bold text-gray-200 hover:bg-white/10">Ubah di Edit karyawan</Link> : null}>
        {d.tim.length === 0 ? <p className="text-sm text-gray-400">Belum ada karyawan yang diberi peran. Buka Karyawan → Edit karyawan → Akses AdSense.</p> : (
          <Gulir>
            <table className="w-full text-left text-sm">
              <thead><tr><th className={kelasTh}>Karyawan</th><th className={kelasTh}>Peran AdSense</th><th className={kelasTh}>Kapasitas</th></tr></thead>
              <tbody>
                {d.tim.map((t) => (
                  <tr key={t.id}>
                    <td className={kelasTd}><p className="font-semibold text-white">{t.nama}{!t.aktif && <span className="ml-1.5"><Lencana>Diarsipkan</Lencana></span>}</p><p className="text-xs text-gray-500">{t.jabatan || "—"}</p></td>
                    <td className={kelasTd}><Lencana warna={WARNA_PERAN[t.peran]}>{LABEL_PERAN[t.peran]}</Lencana></td>
                    <td className={kelasTd}>{t.peran === "penulis" ? `${t.kapasitas} artikel` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Gulir>
        )}
      </Kartu>
      <Kartu judul="Siapa melihat apa" sub="Tab yang tidak berhak juga ditolak server (403). Pemilik akun hanya melihat akunnya sendiri, tanpa kredensial dan keuangan.">
        <Gulir>
          <table className="w-full text-left text-sm">
            <thead><tr><th className={kelasTh}>Tab</th>{KOLOM.map((k) => <th key={k} className={`${kelasTh} text-center`}>{LABEL_PERAN[k]}</th>)}</tr></thead>
            <tbody>
              {TAB.filter((t) => t.kunci !== "saya").map((t) => (
                <tr key={t.kunci}>
                  <td className={`${kelasTd} text-white`}>{t.label}</td>
                  {KOLOM.map((k) => (
                    <td key={k} className={`${kelasTd} text-center`}>
                      {!t.peran.includes(k) ? <span className="text-gray-600">—</span> : k === "manajer" || UBAH[t.kunci]?.includes(k) ? "Ubah" : "Lihat"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Gulir>
      </Kartu>
    </div>
  );
}

export function TabLog({ d }: PropsTab) {
  const [cari, setCari] = useState("");
  const q = cari.trim().toLowerCase();
  const baris = q ? d.log.filter((l) => [l.aksi, l.objek_label, l.pelaku_nama, l.pelaku].some((x) => String(x || "").toLowerCase().includes(q))) : d.log;
  return (
    <Kartu judul="Log aktivitas · 30 hari terakhir" data-log-adsense
      sub="Ditulis dari server dan tidak bisa diubah atau dihapus dari aplikasi. Log lebih dari 30 hari dihapus otomatis setiap malam. Log Aktivitas HRIS terpisah dan tidak terpengaruh."
      aksi={<input type="search" aria-label="Cari di log" placeholder="Cari aksi, objek, pelaku…" className={`${kelasInput} sm:w-64`} value={cari} onChange={(e) => setCari(e.target.value)} />}>
      {baris.length === 0 ? <p className="text-sm text-gray-400">{d.log.length === 0 ? "Belum ada aktivitas." : "Tidak ada yang cocok."}</p> : (
        <Gulir>
          <table className={kelasTabel}>
            <thead><tr><th className={kelasTh}>Waktu</th><th className={kelasTh}>Pelaku</th><th className={kelasTh}>Aksi</th><th className={kelasTh}>Objek</th><th className={kelasTh}>Perubahan</th></tr></thead>
            <tbody>
              {baris.map((l) => (
                <tr key={l.id}>
                  <td className={`${kelasTd} whitespace-nowrap text-xs`}>{waktuWib(l.waktu)}</td>
                  <td className={kelasTd}><p className="text-white">{l.pelaku_nama || l.pelaku}</p><p className="text-xs text-gray-500">{l.peran && l.peran in LABEL_PERAN ? LABEL_PERAN[l.peran as Peran] : l.peran || "—"}</p></td>
                  <td className={`${kelasTd} font-semibold text-white`}>{l.aksi}</td>
                  <td className={kelasTd}>{l.objek_label || "—"}</td>
                  <td className={`${kelasTd} text-xs`}>{ringkasPerubahan(l.sebelum, l.sesudah)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Gulir>
      )}
    </Kartu>
  );
}
