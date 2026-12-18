// src/components/keuangan/pendapatan/TabelPendapatan.tsx
// Daftar pemasukan satu jalur (Marketplace/Produk atau Service) di bulan terpilih.
'use client';

import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import BarisIsi from '@/components/keuangan/pendapatan/BarisIsi';
import { formatDate, rp } from '@/lib/keuangan/format';
import {
  LABEL_JALUR, LABEL_PEMBAYARAN, ambilKeterangan, susunLabel, usd,
  type BarisPendapatan, type IsianPendapatan, type Jalur, type Pembayaran,
} from '@/lib/keuangan/pendapatan';
import type { Akun } from '@/lib/keuangan/tipe';

type Props = {
  jalur: Jalur;
  baris: BarisPendapatan[];
  bisaTulis: boolean;
  sedangHapus: string;
  onTambah: () => void;
  onUbah: (b: BarisPendapatan) => void;
  onHapus: (b: BarisPendapatan) => void;
  /** Isian baris baru yang disalin dari induk (baris terbaru). Null = tidak bisa tambah baris langsung. */
  buatBaris: (induk: BarisPendapatan) => IsianPendapatan | null;
  akun: Akun[];
  saranAkun: string[];
  terpakai: { jalur: string; sumber: string }[];
  onBarisTersimpan: () => void;
};

const keterangan = (b: BarisPendapatan) => {
  const r = b.rincian!;
  return ambilKeterangan(b.note, susunLabel({
    jalur: r.jalur, sumber: r.sumber, akunProduk: r.akun_produk ?? '', klien: r.klien ?? '', pembayaran: (r.pembayaran ?? '') as Pembayaran | '',
  }));
};

export default function TabelPendapatan({
  jalur, baris, bisaTulis, sedangHapus, onTambah, onUbah, onHapus, buatBaris, akun, saranAkun, terpakai, onBarisTersimpan,
}: Props) {
  const total = baris.reduce((s, b) => s + b.amount, 0);
  const service = jalur === 'service';
  // Baris isian langsung: induk = pemasukan terbaru di tabel ini (baris pertama, urut tanggal terbaru).
  const [barisAwal, setBarisAwal] = useState<IsianPendapatan | null>(null);
  const bukaBaris = () => { if (baris[0]) setBarisAwal(buatBaris(baris[0])); };

  return (
    <section className="flex flex-col gap-2.5" data-tabel={jalur} aria-labelledby={`judul-tabel-${jalur}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={`judul-tabel-${jalur}`} className="flex items-center gap-2 text-[15px] font-bold text-white">
          <span aria-hidden className={`h-2 w-2 rounded-full ${service ? 'bg-emerald-400' : 'bg-blue-400'}`} />
          Rincian {LABEL_JALUR[jalur]}
        </h2>
        {bisaTulis && (
          <button type="button" onClick={onTambah} data-tambah={jalur}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-[12.5px] font-semibold text-gray-300 transition-colors hover:border-white/25 hover:text-white">
            <Plus size={14} /> Catat {service ? 'service' : 'marketplace/produk'}
          </button>
        )}
      </div>

      {baris.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/10 px-4 py-6 text-center text-[13px] text-gray-500">
          {service ? 'Belum ada pembayaran service di bulan ini.' : 'Belum ada penjualan marketplace/produk di bulan ini.'}
          {bisaTulis && <span className="mt-1 block text-[12px]">Catat yang pertama lewat tombol Catat di atas; berikutnya bisa ditambah langsung di tabel.</span>}
        </div>
      ) : (
        <div className="relative overflow-x-auto rounded-xl border border-white/10 bg-white/[0.03]">
          {/* relative: label sr-only di kolom aksi ikut terpotong di dalam gulir, tidak melebarkan halaman. */}
          <table className={`tabel-baris-rapi w-full ${service ? 'min-w-[860px]' : 'min-w-[760px]'} text-left text-[13.5px] text-gray-300`}>
            <thead className="bg-kartu-hover text-[11px] uppercase tracking-wider text-gray-400">
              <tr>
                <th className="rounded-tl-xl px-4 py-3 font-semibold whitespace-nowrap">Tanggal</th>
                <th className="px-4 py-3 font-semibold">Sumber</th>
                <th className="px-4 py-3 font-semibold">{service ? 'Klien' : 'Akun / produk'}</th>
                {service && <th className="px-4 py-3 font-semibold">Pembayaran</th>}
                <th className="px-4 py-3 font-semibold">Keterangan</th>
                <th className="px-4 py-3 font-semibold">Masuk ke</th>
                <th className="px-4 py-3 text-right font-semibold">Jumlah</th>
                <th className="rounded-tr-xl px-4 py-3"><span className="sr-only">Aksi</span></th>
              </tr>
            </thead>
            <tbody>
              {baris.map((b) => {
                const r = b.rincian!;
                return (
                  <tr key={b.id} data-baris-pendapatan={b.id}>
                    <td className="px-4 py-3 whitespace-nowrap text-gray-500">{formatDate(b.occurred_on)}</td>
                    <td className="px-4 py-3 font-semibold text-gray-100">{r.sumber}</td>
                    <td className="px-4 py-3 text-gray-200">{(service ? r.klien : r.akun_produk) || <span className="text-gray-600">—</span>}</td>
                    {service && (
                      <td className="px-4 py-3">
                        {r.pembayaran
                          ? <span className="rounded-full bg-primer/15 px-2 py-0.5 text-[11px] font-semibold text-tint">{LABEL_PEMBAYARAN[r.pembayaran]}</span>
                          : <span className="text-gray-600">—</span>}
                      </td>
                    )}
                    <td className="px-4 py-3 text-gray-400">{keterangan(b) || <span className="text-gray-600">—</span>}</td>
                    <td className="px-4 py-3 text-gray-500">{b.account_name}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <span className="font-semibold text-green-400 tabular-nums">+{rp(b.amount)}</span>
                      {r.mata_uang === 'USD' && (
                        <span className="block text-[11px] text-gray-500 tabular-nums">{usd(r.jumlah_asal)} × {Number(r.kurs).toLocaleString('id-ID')}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {bisaTulis && (
                        <>
                          <button type="button" onClick={() => onUbah(b)} title="Ubah" aria-label={`Ubah ${b.note}`} data-ubah={b.id}
                            className="rounded-lg p-1.5 text-gray-500 transition-colors hover:bg-white/[0.06] hover:text-white">
                            <Pencil size={14} />
                          </button>
                          <button type="button" onClick={() => onHapus(b)} disabled={sedangHapus === b.id} title="Hapus" aria-label={`Hapus ${b.note}`} data-hapus={b.id}
                            className="rounded-lg p-1.5 text-gray-500 transition-colors hover:bg-red-500/10 hover:text-red-400 disabled:opacity-40">
                            <Trash2 size={14} />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
              {barisAwal && (
                <BarisIsi awal={barisAwal} akun={akun} saranAkun={saranAkun} terpakai={terpakai}
                  onTersimpan={onBarisTersimpan} onTutup={() => setBarisAwal(null)} />
              )}
            </tbody>
          </table>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-4 py-3">
            <span className="flex flex-wrap items-center gap-3 text-[12px] text-gray-500">
              {baris.length} pemasukan
              {bisaTulis && !barisAwal && (
                <button type="button" onClick={bukaBaris} data-tambah-baris={jalur}
                  title="Tambah pemasukan langsung di tabel, disalin dari baris terbaru"
                  className="inline-flex items-center gap-1 rounded-md border border-dashed border-white/20 px-2.5 py-1 text-[12px] font-semibold text-gray-300 transition-colors hover:border-white/40 hover:text-white">
                  <Plus size={13} /> Tambah baris
                </button>
              )}
            </span>
            <span className="text-[13px] font-bold text-white tabular-nums">Total {rp(total)}</span>
          </div>
        </div>
      )}
    </section>
  );
}
