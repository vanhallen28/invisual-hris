// src/components/keuangan/pengeluaran/SumberRutin.tsx
// Bagian "Gaji & langganan" di tab Pengeluaran: angka diambil dari Payroll (total gaji bersih
// periode bulan itu) dan Corporate Vault (langganan aktif yang jatuh tempo), bisa diubah manual,
// lalu "Catat" → jadi transaksi pengeluaran di buku (source import, tidak bisa dobel).
'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Check, Pencil, X } from 'lucide-react';
import { useToast } from '@/components/Toast';
import { catatTertaut, SUDAH_TERCATAT, ubahTransaksi } from '@/lib/keuangan/data';
import { digits, formatDate, periodLabel, rp } from '@/lib/keuangan/format';
import {
  akunPengeluaranBawaan, catatanLangganan, catatanPayroll, cariTertaut, isianDariTransaksi,
  kategoriSumber, langgananJatuhTempo, refPayroll, tanggalBawaan,
  type JatuhTempo, type Langganan, type PayrollBulan,
} from '@/lib/keuangan/pengeluaran';
import type { Hasil } from '@/lib/keuangan/pengeluaranData';
import type { Akun, BarisTransaksi, Kategori } from '@/lib/keuangan/tipe';

type Props = {
  periode: string;
  hariIni: string;
  baris: BarisTransaksi[];          // semua transaksi bulan ini
  barisLalu: BarisTransaksi[];      // untuk akun bawaan
  kategori: Kategori[];
  akun: Akun[];
  payroll: Hasil<PayrollBulan | null>;
  langganan: Hasil<Langganan[]>;
  kursUsd: number;
  bisaTulis: boolean;
  onBerubah: () => void;
};

type Item = {
  kunci: string;
  jenis: 'payroll' | 'langganan';
  judul: string;
  sub: string;
  nilaiSumber: number | null;
  teksSumber: string;
  tanggal: string;
  catatan: string;
  kategori: Kategori | null;
  ref: string;
  line: string | null;
  tertaut?: BarisTransaksi;
  catatanSumber?: string;
};

type Isian = { jumlah: number; tanggal: string; akun: string };

const KELAS = 'w-full min-w-0 rounded-md border border-white/10 bg-input px-2 py-1.5 text-[13px] text-white outline-none placeholder-gray-600 focus:border-primer';
const SIKLUS: Record<JatuhTempo['siklus'], string> = { bulanan: 'Bulanan', tahunan: 'Tahunan', sekali: 'Sekali bayar' };

function teksAsal(j: JatuhTempo): string {
  if (j.jenis === 'IDR') return rp(j.jumlahAsal);
  if (j.jenis === 'USD') return `$${j.jumlahAsal.toLocaleString('en-US')}${j.kurs ? ` × ${j.kurs.toLocaleString('id-ID')}` : ''}`;
  return `${j.jumlahAsal.toLocaleString('id-ID')} ${j.mataUang}`;
}

export default function SumberRutin({
  periode, hariIni, baris, barisLalu, kategori, akun, payroll, langganan, kursUsd, bisaTulis, onBerubah,
}: Props) {
  const toast = useToast();
  const kat = useMemo(() => kategoriSumber(kategori), [kategori]);
  const akunBawaan = useMemo(() => akunPengeluaranBawaan([...baris, ...barisLalu], akun), [baris, barisLalu, akun]);

  const items = useMemo<Item[]>(() => {
    const out: Item[] = [];
    if (payroll.ok && payroll.data) {
      const p = payroll.data;
      const ref = refPayroll(p.id);
      out.push({
        kunci: ref, jenis: 'payroll', judul: 'Gaji karyawan',
        sub: `Payroll ${p.label} · ${p.orang} slip · ${p.status === 'final' ? 'Final' : 'Draf'}`,
        nilaiSumber: p.total, teksSumber: rp(p.total),
        // Gaji dibayar untuk periode yang berakhir di tanggal `sampai` (selalu di bulan ini).
        tanggal: p.sampai.startsWith(periode) ? p.sampai : tanggalBawaan(periode, hariIni),
        catatan: catatanPayroll(p), kategori: kat.gaji, ref, line: null,
        tertaut: cariTertaut(baris, ref, null),
        catatanSumber: p.status === 'final' ? undefined : 'Masih draf — angkanya bisa berubah sebelum difinalkan.',
      });
    }
    if (langganan.ok) {
      for (const j of langgananJatuhTempo(langganan.data, periode, kursUsd)) {
        out.push({
          kunci: `${j.ref}|${j.line}`, jenis: 'langganan', judul: j.nama,
          sub: `Corporate Vault · ${SIKLUS[j.siklus]}`,
          nilaiSumber: j.jumlahRp, teksSumber: teksAsal(j),
          tanggal: j.tanggal, catatan: catatanLangganan(j), kategori: kat.langganan, ref: j.ref, line: j.line,
          tertaut: cariTertaut(baris, j.ref, j.line),
          catatanSumber: j.jumlahRp == null ? `Mata uang ${j.mataUang} — isi jumlah Rupiah-nya manual.` : undefined,
        });
      }
    }
    return out;
  }, [payroll, langganan, periode, hariIni, kursUsd, kat, baris]);

  // Isian yang diketik pengguna (jumlah/tanggal/akun) per item; item tanpa isian memakai nilai
  // dari sumber. Komponen dipasang ulang per bulan (key={periode} di halaman), jadi tidak ada sisa.
  const [isian, setIsian] = useState<Record<string, Isian>>({});
  const [diubah, setDiubah] = useState<string>('');
  const [sibuk, setSibuk] = useState<string>('');

  const bawaan = (it: Item): Isian => ({ jumlah: it.nilaiSumber ?? 0, tanggal: it.tanggal, akun: akunBawaan });
  const nilaiIsian = (it: Item): Isian => isian[it.kunci] ?? bawaan(it);

  const ubahIsian = (it: Item, patch: Partial<Isian>) =>
    setIsian((s) => ({ ...s, [it.kunci]: { ...(s[it.kunci] ?? bawaan(it)), ...patch } }));

  const catat = async (it: Item, diam = false): Promise<boolean> => {
    const v = nilaiIsian(it);
    if (!it.kategori) { if (!diam) toast.gagal(`Kategori ${it.jenis === 'payroll' ? '"Gaji & Upah"' : '"Subscription"'} tidak ditemukan — tambahkan di tab Kategori.`); return false; }
    if (!v || !(v.jumlah > 0)) { if (!diam) toast.gagal('Isi jumlahnya dulu.'); return false; }
    try {
      await catatTertaut({
        occurred_on: v.tanggal, kind: 'out', category_id: it.kategori.id, account_id: v.akun,
        amount: v.jumlah, note: it.catatan,
      }, it.ref, it.line);
      return true;
    } catch (e: unknown) {
      const m = e instanceof Error ? e.message : String(e);
      if (m === SUDAH_TERCATAT) { if (!diam) toast.info('Sudah tercatat sebelumnya.'); return true; }
      toast.gagal(m);
      return false;
    }
  };

  const catatSatu = async (it: Item) => {
    if (sibuk) return;
    setSibuk(it.kunci);
    if (await catat(it)) { toast.sukses(`Dicatat: ${it.judul}`); onBerubah(); }
    setSibuk('');
  };

  const belum = items.filter((it) => !it.tertaut);
  const siapCatat = belum.filter((it) => it.kategori && nilaiIsian(it).jumlah > 0 && !!nilaiIsian(it).akun);

  const catatSemua = async () => {
    if (sibuk || !siapCatat.length) return;
    setSibuk('*');
    let n = 0;
    for (const it of siapCatat) if (await catat(it, true)) n++;
    const lewat = belum.length - siapCatat.length;
    toast.sukses(`${n} pengeluaran dicatat${lewat ? ` · ${lewat} dilewati (jumlah/kategori belum ada)` : ''}.`);
    setSibuk('');
    onBerubah();
  };

  const simpanUbah = async (it: Item) => {
    if (!it.tertaut || sibuk) return;
    const v = nilaiIsian(it);
    if (!v || !(v.jumlah > 0)) { toast.gagal('Jumlah harus lebih besar dari nol.'); return; }
    setSibuk(it.kunci);
    try {
      await ubahTransaksi(it.tertaut.id, { ...isianDariTransaksi(it.tertaut), amount: v.jumlah, occurred_on: v.tanggal, account_id: v.akun });
      toast.sukses('Diubah.');
      setDiubah('');
      onBerubah();
    } catch (e: unknown) {
      toast.gagal(e instanceof Error ? e.message : 'Gagal mengubah.');
    }
    setSibuk('');
  };

  const samakan = async (it: Item) => {
    if (!it.tertaut || it.nilaiSumber == null || sibuk) return;
    setSibuk(it.kunci);
    try {
      await ubahTransaksi(it.tertaut.id, { ...isianDariTransaksi(it.tertaut), amount: it.nilaiSumber });
      toast.sukses(`Disamakan dengan ${it.jenis === 'payroll' ? 'Payroll' : 'Corporate Vault'}.`);
      onBerubah();
    } catch (e: unknown) {
      toast.gagal(e instanceof Error ? e.message : 'Gagal mengubah.');
    }
    setSibuk('');
  };

  // Pengeluaran manual di kategori gaji/langganan bulan ini → ingatkan supaya tidak dobel.
  const manualSerupa = baris.filter((b) => b.kind === 'out' && b.source !== 'import'
    && (b.category_id === kat.gaji?.id || b.category_id === kat.langganan?.id));
  const totalSumber = items.reduce((a, it) => a + (it.nilaiSumber ?? 0), 0);
  const totalTercatat = items.reduce((a, it) => a + (it.tertaut?.amount ?? 0), 0);

  const kolomIsian = (it: Item) => {
    const v = nilaiIsian(it);
    return (
      <>
        <td className="px-3 py-2">
          <input type="date" value={v.tanggal} onChange={(e) => ubahIsian(it, { tanggal: e.target.value })}
            aria-label={`Tanggal ${it.judul}`} data-sumber-tanggal className={`${KELAS} min-w-[8.5rem]`} />
        </td>
        <td className="px-3 py-2">
          <select value={v.akun} onChange={(e) => ubahIsian(it, { akun: e.target.value })}
            aria-label={`Akun ${it.judul}`} data-sumber-akun className={`${KELAS} min-w-[7rem]`}>
            {akun.map((a) => <option key={a.id} value={a.id} className="bg-kartu">{a.name}</option>)}
          </select>
        </td>
        <td className="px-3 py-2">
          <input type="text" inputMode="numeric" placeholder="0" value={v.jumlah ? v.jumlah.toLocaleString('id-ID') : ''}
            onChange={(e) => ubahIsian(it, { jumlah: digits(e.target.value) })}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (it.tertaut) simpanUbah(it); else catatSatu(it); } if (e.key === 'Escape' && it.tertaut) setDiubah(''); }}
            aria-label={`Jumlah ${it.judul}`} data-sumber-jumlah className={`${KELAS} min-w-[7.5rem] text-right tabular-nums`} />
        </td>
      </>
    );
  };

  return (
    <section className="mb-7" data-sumber-rutin>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Gaji & langganan</h2>
          <p className="mt-1 text-[12.5px] text-gray-500">
            Diambil dari Payroll dan Corporate Vault untuk {periodLabel(periode)}. Jumlah, tanggal, dan akun bisa diubah sebelum dicatat.
          </p>
        </div>
        {bisaTulis && belum.length > 0 && (
          <button type="button" onClick={catatSemua} disabled={!!sibuk || siapCatat.length === 0} data-catat-semua
            className="rounded-lg bg-primer px-3.5 py-2 text-[12.5px] font-bold text-white transition-colors hover:bg-primer-terang disabled:opacity-50">
            {sibuk === '*' ? 'Mencatat…' : `Catat semua (${siapCatat.length})`}
          </button>
        )}
      </div>

      {(!payroll.ok || !langganan.ok) && (
        <div className="mb-3 rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-[12.5px] text-amber-200" data-sumber-galat>
          {!payroll.ok && <p>{payroll.pesan}</p>}
          {!langganan.ok && <p>{langganan.pesan}</p>}
        </div>
      )}
      {manualSerupa.length > 0 && (
        <div className="mb-3 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-[12.5px] text-gray-400" data-sumber-ingat>
          Sudah ada {manualSerupa.length} pengeluaran gaji/langganan yang dicatat manual bulan ini
          ({rp(manualSerupa.reduce((a, b) => a + b.amount, 0))}). Pastikan tidak tercatat dua kali.
        </div>
      )}

      <div className="relative overflow-x-auto rounded-xl border border-white/10 bg-white/[0.03]">
        <table className="tabel-baris-rapi w-full min-w-[860px] text-left text-[13px] text-gray-300">
          <thead className="bg-kartu-hover text-[11px] uppercase tracking-wider text-gray-400">
            <tr>
              <th className="rounded-tl-xl px-4 py-3 font-semibold">Pengeluaran</th>
              <th className="px-4 py-3 text-right font-semibold">Dari sumber</th>
              <th className="px-3 py-3 font-semibold">Tanggal</th>
              <th className="px-3 py-3 font-semibold">Akun</th>
              <th className="px-3 py-3 text-right font-semibold">Dicatat (Rp)</th>
              <th className="rounded-tr-xl px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {payroll.ok && !payroll.data && (
              <tr data-sumber-kosong="payroll">
                <td colSpan={6} className="px-4 py-3 text-[12.5px] text-gray-500">
                  Belum ada periode Payroll untuk {periodLabel(periode)}.{' '}
                  <Link href="/admin/payroll" className="font-semibold text-tint hover:underline">Buka Payroll</Link>
                </td>
              </tr>
            )}
            {items.map((it) => {
              const tx = it.tertaut;
              const beda = tx && it.nilaiSumber != null && Math.round(tx.amount) !== Math.round(it.nilaiSumber);
              const status = tx ? (beda ? 'beda' : 'tercatat') : 'belum';
              const sedangUbah = diubah === it.kunci && tx;
              return (
                <tr key={it.kunci} data-sumber-baris={it.kunci} data-sumber-jenis={it.jenis} data-sumber-status={status}
                  className={tx && !sedangUbah ? '' : 'align-top'}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-gray-200">{it.judul}</p>
                    <p className="text-[11.5px] text-gray-500">{it.sub}</p>
                    {it.catatanSumber && <p className="mt-0.5 text-[11.5px] text-amber-300/90">{it.catatanSumber}</p>}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums text-gray-400">
                    {it.teksSumber}
                    {it.nilaiSumber != null && it.teksSumber !== rp(it.nilaiSumber) && (
                      <p className="text-[11.5px] text-gray-500">= {rp(it.nilaiSumber)}</p>
                    )}
                  </td>
                  {tx && !sedangUbah ? (
                    <>
                      <td className="px-3 py-3 whitespace-nowrap text-gray-500">{formatDate(tx.occurred_on)}</td>
                      <td className="px-3 py-3 text-gray-500">{tx.account_name}</td>
                      <td className="px-3 py-3 text-right font-semibold whitespace-nowrap text-red-400 tabular-nums">
                        {'\u2212'}{rp(tx.amount)}
                        {beda && <p className="text-[11px] font-semibold text-amber-300">Beda dari sumber</p>}
                      </td>
                    </>
                  ) : bisaTulis ? kolomIsian(it) : (
                    <td colSpan={3} className="px-3 py-3 text-[12.5px] text-gray-500">Belum dicatat</td>
                  )}
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {!bisaTulis ? (
                      tx ? <span className="rounded-full bg-green-500/10 px-2 py-0.5 text-[11px] font-semibold text-green-400">Tercatat</span> : null
                    ) : sedangUbah ? (
                      <div className="inline-flex items-center gap-1">
                        <button type="button" onClick={() => simpanUbah(it)} disabled={!!sibuk} aria-label="Simpan" data-sumber-simpan
                          className="rounded-md bg-primer p-1.5 text-white hover:bg-primer-terang disabled:opacity-50"><Check size={14} /></button>
                        <button type="button" onClick={() => setDiubah('')} aria-label="Batal"
                          className="rounded-md p-1.5 text-gray-500 hover:bg-white/5 hover:text-white"><X size={14} /></button>
                      </div>
                    ) : tx ? (
                      <div className="inline-flex items-center gap-1">
                        <span className="rounded-full bg-green-500/10 px-2 py-0.5 text-[11px] font-semibold text-green-400">Tercatat</span>
                        {beda && (
                          <button type="button" onClick={() => samakan(it)} disabled={!!sibuk} data-sumber-samakan
                            title={`Samakan dengan ${rp(it.nilaiSumber ?? 0)}`}
                            className="rounded-md border border-white/10 px-2 py-1 text-[11.5px] font-semibold text-gray-300 hover:bg-white/5 disabled:opacity-50">
                            Samakan
                          </button>
                        )}
                        <button type="button" data-sumber-ubah aria-label={`Ubah ${it.judul}`}
                          onClick={() => { ubahIsian(it, { jumlah: tx.amount, tanggal: tx.occurred_on, akun: tx.account_id }); setDiubah(it.kunci); }}
                          className="rounded-md p-1.5 text-gray-500 hover:bg-white/5 hover:text-white"><Pencil size={14} /></button>
                      </div>
                    ) : (
                      <button type="button" onClick={() => catatSatu(it)} disabled={!!sibuk || !it.kategori} data-sumber-catat
                        title={it.kategori ? 'Catat ke buku sebagai pengeluaran' : 'Kategori belum ada'}
                        className="rounded-lg bg-primer px-3 py-1.5 text-[12px] font-bold text-white transition-colors hover:bg-primer-terang disabled:opacity-50">
                        {sibuk === it.kunci ? 'Mencatat…' : 'Catat'}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
            {langganan.ok && !items.some((it) => it.jenis === 'langganan') && (
              <tr data-sumber-kosong="langganan">
                <td colSpan={6} className="px-4 py-3 text-[12.5px] text-gray-500">
                  Tidak ada langganan aktif yang jatuh tempo di {periodLabel(periode)}.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-4 py-3 text-[12px] text-gray-500">
          <span>
            {items.length} pos · dari sumber <span className="font-semibold text-gray-300">{rp(totalSumber)}</span>
          </span>
          <span className="text-[13px] font-bold text-white" data-sumber-total>Tercatat: {rp(totalTercatat)}</span>
        </div>
      </div>
    </section>
  );
}
