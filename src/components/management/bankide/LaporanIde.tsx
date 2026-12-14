// src/components/management/bankide/LaporanIde.tsx — Laporan Bank Ide + ekspor CSV per minggu/bulan untuk sheet KPI sementara (MP5 & SV4).
"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { isoWib, tambahHariIso } from "@/lib/management/hariKerja";
import {
  LABEL_PERAN_BI, TARGET_MP5, csvIde, csvMp5, csvSv4, hitungSv4, jamKerjaIde, kepatuhanQc, mp5PerMinggu, periodeDari, seninDalam, siklusHariKerja, tglBi,
  type BarisKap, type Periode,
} from "@/lib/management/bankIde";
import { muatKapasitas } from "@/lib/management/bankIdeData";
import { Kosong, Lencana, kelasTombol } from "../ui";
import { Bagian, unduhTeks } from "./umum";
import type { KonteksBi } from "./TabBankIde";

const th = "px-3 py-2 font-semibold";
const td = "px-3 py-2";
const persen = (a: number, b: number) => (b ? `${Math.round((a / b) * 1000) / 10}%` : "—");
const desimal = (n: number | null) => (n == null ? "—" : n.toLocaleString("id-ID", { maximumFractionDigits: 1 }));

export default function LaporanIde({ k }: { k: KonteksBi }) {
  const [jenis, setJenis] = useState<"minggu" | "bulan">("minggu");
  const [acuan, setAcuan] = useState(k.hari);
  const p: Periode = useMemo(() => periodeDari(jenis, acuan), [jenis, acuan]);
  const [kap, setKap] = useState<BarisKap[] | null>(null);
  const [lmp, setLmp] = useState<{ nama: string; email: string }[]>([]);
  useEffect(() => {
    let hidup = true;
    (async () => {
      const sampai = p.sampai < k.hari ? p.sampai : k.hari;
      const rows = p.dari <= k.hari ? await muatKapasitas(supabase, p.dari, sampai) : [];
      if (hidup) setKap(rows);
    })();
    return () => { hidup = false; };
  }, [p, k.hari]);
  useEffect(() => {
    let hidup = true;
    Promise.resolve(supabase.from("mgmt_anggota").select("nama, email").eq("peran", "leader_marketplace").eq("aktif", true))
      .then(({ data }) => { if (hidup) setLmp(((data as { nama: string; email: string }[]) || [])); }).catch(() => {});
    return () => { hidup = false; };
  }, []);

  const nyata = useMemo(() => k.data.ide.filter((i) => !i.contoh), [k.data.ide]);
  const contoh = useMemo(() => new Set(k.data.ide.filter((i) => i.contoh).map((i) => i.id)), [k.data.ide]);
  const mp5 = useMemo(() => mp5PerMinggu(nyata, p, k.peta, lmp), [nyata, p, k.peta, lmp]);
  const qcMinggu = useMemo(() => seninDalam(p).map((senin) => ({ senin, k: kepatuhanQc(k.data.qc, senin, tambahHariIso(senin, 6), k.hari, contoh) })), [p, k.data.qc, k.hari, contoh]);
  const qcTotal = useMemo(() => kepatuhanQc(k.data.qc, p.dari, p.sampai, k.hari, contoh), [k.data.qc, p, k.hari, contoh]);
  const sv4 = useMemo(() => (kap ? hitungSv4(kap, k.hari) : []), [kap, k.hari]);
  const dalam = (t: string | null) => !!t && isoWib(new Date(t)) >= p.dari && isoWib(new Date(t)) <= p.sampai;
  const selesai = nyata.filter((i) => dalam(i.selesai_pada));
  const siklus = selesai.map((i) => siklusHariKerja(i, k.peta)).filter((x): x is number => x != null).sort((a, b) => a - b);
  const kerja = selesai.map((i) => jamKerjaIde(k.data.riwayat, i.id, new Date(), k.peta) / 9);
  const rata = (x: number[]) => (x.length ? x.reduce((a, b) => a + b, 0) / x.length : null);
  const median = siklus.length ? siklus[Math.floor((siklus.length - 1) / 2)] : null;
  const jeda = k.data.jeda.filter((j) => !contoh.has(j.ide_id) && dalam(j.mulai));
  const kohort = nyata.filter((i) => dalam(i.dibuat_pada));
  const dirilis = nyata.filter((i) => i.dirilis_pada).sort((a, b) => (b.mp_rilis || "").localeCompare(a.mp_rilis || ""));
  const nama = (s: string) => `bank-ide-${s}-${p.jenis}-${p.dari}.csv`;
  const geser = (arah: number) => setAcuan((a) => (jenis === "minggu" ? tambahHariIso(periodeDari("minggu", a).dari, arah * 7)
    : (() => { const d = new Date(Date.UTC(Number(a.slice(0, 4)), Number(a.slice(5, 7)) - 1 + arah, 1)); return d.toISOString().slice(0, 10); })()));

  return (
    <div className="space-y-4" data-laporan-ide>
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-kartu p-4">
        <div className="inline-flex rounded-lg border border-white/10 p-0.5" role="group" aria-label="Periode">
          {(["minggu", "bulan"] as const).map((j) => (
            <button key={j} type="button" aria-pressed={jenis === j} onClick={() => setJenis(j)} data-jenis-periode={j}
              className={`rounded-md px-3 py-1.5 text-xs font-bold cursor-pointer ${jenis === j ? "bg-white text-black" : "text-gray-300 hover:bg-white/[0.06]"}`}>{j === "minggu" ? "Per minggu" : "Per bulan"}</button>
          ))}
        </div>
        <button type="button" className={kelasTombol} onClick={() => geser(-1)} aria-label="Periode sebelumnya">‹</button>
        <span className="min-w-[200px] text-center text-sm font-semibold text-white" data-label-periode>{p.label}</span>
        <button type="button" className={kelasTombol} onClick={() => geser(1)} aria-label="Periode berikutnya">›</button>
        <div className="ml-auto flex flex-wrap gap-2">
          <button type="button" className={kelasTombol} onClick={() => unduhTeks(nama("kpi-mp5"), csvMp5(p, mp5, qcMinggu))} data-csv="mp5">CSV KPI MP5</button>
          <button type="button" className={kelasTombol} disabled={!kap} onClick={() => unduhTeks(nama("kpi-sv4"), csvSv4(p, sv4))} data-csv="sv4">CSV KPI SV4</button>
          <button type="button" className={kelasTombol} onClick={() => unduhTeks(`bank-ide-semua-${k.hari}.csv`, csvIde(k.data.ide, k.data.jeda, k.peta))} data-csv="ide">CSV semua ide</button>
        </div>
      </div>
      <p className="text-[11px] text-gray-500">Data contoh tidak dihitung. Hari kerja = Senin–Jumat di luar kalender libur HRIS. MP5: target {TARGET_MP5} ide per minggu (tenggat 18.00 hari kerja terakhir) dan QC ≤ 2 hari kerja. SV4: hari terisi ÷ hari kerja di luar cuti, target 100%.</p>

      <Bagian judul="Ide per pengaju per minggu (MP5)">
        {mp5.length === 0 ? <Kosong>Belum ada ide pada periode ini.</Kosong> : (
          <div className="overflow-x-auto rounded-lg border border-white/10">
            <table className="w-full min-w-[620px] text-sm">
              <thead><tr className="border-b border-white/10 text-left text-[10.5px] uppercase tracking-wide text-gray-500"><th className={th}>Minggu</th><th className={th}>Pengaju</th><th className={th}>Peran</th><th className={th}>Ide</th><th className={th}>Target</th><th className={th}>Nomor</th></tr></thead>
              <tbody>{mp5.map((r, n) => (
                <tr key={n} className="border-b border-white/5 last:border-0" data-baris-mp5={r.pengaju}>
                  <td className={`${td} whitespace-nowrap text-gray-400`}>{tglBi(r.senin)}</td><td className={`${td} text-white`}>{r.pengaju}</td>
                  <td className={`${td} text-gray-400`}>{LABEL_PERAN_BI[r.peran] || r.peran}</td><td className={`${td} font-mono`}>{r.ide}</td>
                  <td className={td}>{r.target == null ? <span className="text-gray-500">—</span> : r.tercapai ? <Lencana warna="hijau">{r.ide}/{r.target} ✓</Lencana> : <Lencana warna="merah">Kurang · {r.ide}/{r.target}</Lencana>}</td>
                  <td className={`${td} font-mono text-xs text-gray-400`}>{r.nomor.join(", ") || "—"}</td>
                </tr>))}</tbody>
            </table>
          </div>
        )}
      </Bagian>

      <div className="grid gap-4 lg:grid-cols-2">
        <Bagian judul="Kepatuhan QC ≤ 2 hari kerja" sub={`${qcTotal.diajukan} putaran QC diajukan pada periode ini`}>
          <p className="text-2xl font-bold text-white" data-kepatuhan-qc>{qcTotal.persen == null ? "—" : `${qcTotal.persen.toLocaleString("id-ID")}%`}</p>
          <p className="text-xs text-gray-400">Tepat waktu {qcTotal.tepat} · terlambat {qcTotal.terlambat} · masih berjalan {qcTotal.berjalan}</p>
          {jenis === "bulan" && <ul className="space-y-1 text-xs text-gray-400">{qcMinggu.map((x) => <li key={x.senin}>Minggu {tglBi(x.senin)}: {x.k.diajukan} diajukan · {x.k.persen == null ? "—" : `${x.k.persen}%`} tepat waktu</li>)}</ul>}
        </Bagian>
        <Bagian judul="Waktu siklus & jeda" sub={`${selesai.length} ide selesai (lolos QC) pada periode ini`}>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-[10.5px] uppercase tracking-wide text-gray-500">Siklus Masuk → Selesai</dt><dd className="font-bold text-white">{desimal(rata(siklus))} <span className="text-xs font-normal text-gray-500">hari kerja (median {desimal(median)})</span></dd></div>
            <div><dt className="text-[10.5px] uppercase tracking-wide text-gray-500">Waktu kerja (tanpa jeda)</dt><dd className="font-bold text-white">{desimal(rata(kerja))} <span className="text-xs font-normal text-gray-500">hari kerja</span></dd></div>
            <div><dt className="text-[10.5px] uppercase tracking-wide text-gray-500">Jeda dimulai</dt><dd className="font-bold text-white">{jeda.length} <span className="text-xs font-normal text-gray-500">(klien masuk {jeda.filter((j) => j.alasan === "klien_masuk").length})</span></dd></div>
          </dl>
        </Bagian>
      </div>

      <Bagian judul="Konversi ide" sub="Ide yang masuk pada periode ini dan seluruh waktu.">
        <div className="grid gap-3 sm:grid-cols-2 text-sm">
          {[{ l: "Periode ini", x: kohort }, { l: "Seluruh waktu", x: nyata }].map(({ l, x }) => {
            const pub = x.filter((i) => i.dipublikasikan_pada).length, rel = x.filter((i) => i.dirilis_pada).length;
            return (
              <div key={l} className="rounded-lg border border-white/10 p-3" data-konversi={l}>
                <p className="text-[10.5px] font-semibold uppercase tracking-wide text-gray-500">{l}</p>
                <p className="mt-1 text-gray-200"><b className="text-white">{x.length}</b> ide → <b className="text-white">{pub}</b> dipublikasikan ({persen(pub, x.length)}) → <b className="text-white">{rel}</b> dirilis ({persen(rel, x.length)})</p>
              </div>
            );
          })}
        </div>
      </Bagian>

      <Bagian judul="Performa marketplace per ide">
        {dirilis.length === 0 ? <Kosong>Belum ada ide yang dirilis.</Kosong> : (
          <div className="overflow-x-auto rounded-lg border border-white/10">
            <table className="w-full min-w-[640px] text-sm">
              <thead><tr className="border-b border-white/10 text-left text-[10.5px] uppercase tracking-wide text-gray-500"><th className={th}>Ide</th><th className={th}>Platform</th><th className={th}>Rilis</th><th className={th}>Penjualan 7 hari</th><th className={th}>Pendapatan</th><th className={th}>Rating</th></tr></thead>
              <tbody>{dirilis.map((i) => (
                <tr key={i.id} className="border-b border-white/5 last:border-0">
                  <td className={td}><button type="button" className="font-mono text-xs text-tint underline cursor-pointer" onClick={() => k.buka(i.id)}>{i.nomor}</button> <span className="text-white">{i.judul}</span></td>
                  <td className={`${td} text-gray-400`}>{i.mp_platform || "—"}</td><td className={`${td} whitespace-nowrap text-gray-400`}>{tglBi(i.mp_rilis)}</td>
                  <td className={`${td} font-mono`}>{i.mp_penjualan_7h ?? "—"}</td><td className={`${td} font-mono`}>{i.mp_pendapatan_7h == null ? "—" : `Rp${i.mp_pendapatan_7h.toLocaleString("id-ID")}`}</td>
                  <td className={`${td} font-mono`}>{i.mp_rating ?? "—"}</td>
                </tr>))}</tbody>
            </table>
          </div>
        )}
      </Bagian>

      <Bagian judul="SV4 — anggota tidak menganggur" sub={p.sampai > k.hari ? `Dihitung sampai hari ini (${tglBi(k.hari)}).` : undefined}>
        {kap === null ? <p className="text-sm text-gray-500" aria-busy="true">Menghitung…</p> : sv4.length === 0 ? <Kosong>Tidak ada data anggota untuk periode ini.</Kosong> : (
          <div className="overflow-x-auto rounded-lg border border-white/10">
            <table className="w-full min-w-[560px] text-sm">
              <thead><tr className="border-b border-white/10 text-left text-[10.5px] uppercase tracking-wide text-gray-500">{["Anggota", "Hari kerja", "Cuti/izin", "Terisi", "Kosong", "SV4"].map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
              <tbody>{sv4.map((r) => (
                <tr key={r.id_karyawan} className="border-b border-white/5 last:border-0" data-baris-sv4={r.id_karyawan}>
                  <td className={`${td} text-white`}>{r.nama}</td><td className={`${td} font-mono`}>{r.hariKerja}</td><td className={`${td} font-mono`}>{r.cuti}</td>
                  <td className={`${td} font-mono`}>{r.terisi}</td><td className={`${td} font-mono`}>{r.kosong}</td>
                  <td className={td}>{r.persen == null ? "—" : <Lencana warna={r.persen >= 100 ? "hijau" : "kuning"}>{r.persen.toLocaleString("id-ID")}%</Lencana>}</td>
                </tr>))}</tbody>
            </table>
          </div>
        )}
      </Bagian>
    </div>
  );
}
