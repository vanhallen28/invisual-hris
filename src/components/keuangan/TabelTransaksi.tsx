// src/components/keuangan/TabelTransaksi.tsx
'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Lock, Pencil, Plus, Trash2 } from 'lucide-react';
import { useToast } from '@/components/Toast';
import BarisUbahTransaksi, { type KolomFokus } from '@/components/keuangan/BarisUbahTransaksi';
import { hapusTransaksi, simpanTransaksi, totalDari, ubahTransaksi } from '@/lib/keuangan/data';
import { formatDate, rp, todayISO, toPeriod } from '@/lib/keuangan/format';
import { asalTransaksi, isianBaru, isianDariTransaksi } from '@/lib/keuangan/pengeluaran';
import type { Akun, BarisTransaksi, Jenis, Kategori } from '@/lib/keuangan/tipe';

type Props = {
  baris: BarisTransaksi[];
  bisaTulis: boolean;
  onBerubah: () => void;
  /**
   * Bila kategori & akun diisi, baris bisa diubah langsung (klik kolomnya) dan
   * ditambah lewat "+ Tambah baris". Tanpa keduanya tabel hanya menampilkan.
   */
  kategori?: Kategori[];
  akun?: Akun[];
  /** Tab Pengeluaran: 'out'. */
  jenisTetap?: Jenis;
  /** Bulan untuk tanggal bawaan baris baru ("YYYY-MM"). */
  periodeTambah?: string;
  /** Transaksi yang tidak diubah di sini (mis. pemasukan berdetail Pendapatan). */
  terkunci?: Set<string>;
  /** Hanya admin keuangan yang boleh menghapus transaksi dari Payroll/Vault (aturan database). */
  bolehHapusImpor?: boolean;
  kosongJudul?: string;
  kosongTeks?: string;
};

const LENCANA: Record<string, { teks: string; kelas: string }> = {
  payroll: { teks: 'Payroll', kelas: 'bg-cyan-500/10 text-cyan-300' },
  langganan: { teks: 'Vault', kelas: 'bg-violet-500/10 text-violet-300' },
  salin: { teks: 'Disalin', kelas: 'bg-white/5 text-gray-400' },
};

export default function TabelTransaksi({
  baris, bisaTulis, onBerubah, kategori, akun, jenisTetap, periodeTambah, terkunci,
  bolehHapusImpor = true, kosongJudul = 'Belum ada transaksi', kosongTeks = 'Tidak ada yang cocok dengan saringan saat ini.',
}: Props) {
  const toast = useToast();
  const [sedangHapus, setSedangHapus] = useState('');
  const [ubahId, setUbahId] = useState('');
  const [fokus, setFokus] = useState<KolomFokus | undefined>();
  const [tambah, setTambah] = useState(false);

  const total = totalDari(baris);
  const bisaUbah = bisaTulis && !!kategori && !!akun && kategori.length > 0 && akun.length > 0;
  const periode = periodeTambah ?? toPeriod(todayISO());

  // confirm() bawaan browser sudah dibuang dari seluruh HRIS — pakai
  // konfirmasi bertema dari komponen Toast.
  const hapus = async (t: BarisTransaksi) => {
    const ya = await toast.konfirmasi(
      `Hapus transaksi ${rp(t.amount)} (${t.category_name}, ${formatDate(t.occurred_on)})? Tindakan ini tidak bisa dibatalkan.`,
      { labelYa: 'Hapus', labelTidak: 'Batal' },
    );
    if (!ya) return;

    setSedangHapus(t.id);
    try {
      await hapusTransaksi(t.id);
      toast.sukses('Transaksi dihapus.');
      onBerubah();
    } catch (err: unknown) {
      toast.gagal(err instanceof Error ? err.message : 'Gagal menghapus transaksi.');
    }
    setSedangHapus('');
  };

  const bukaUbah = (t: BarisTransaksi, kolom: KolomFokus) => {
    if (!bisaUbah || terkunci?.has(t.id)) return;
    setTambah(false);
    setFokus(kolom);
    setUbahId(t.id);
  };

  const bukaTambah = () => { setUbahId(''); setTambah(true); };

  // Sel yang bisa diklik untuk mulai mengubah baris.
  const sel = (t: BarisTransaksi, kolom: KolomFokus) =>
    bisaUbah && !terkunci?.has(t.id)
      ? { onClick: () => bukaUbah(t, kolom), className: 'cursor-text', title: 'Klik untuk mengubah' }
      : {};

  const tombolTambah = bisaUbah && !tambah && (
    <button type="button" onClick={bukaTambah} data-tambah-tx
      className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-white/15 px-3 py-1.5 text-[12px] font-semibold text-gray-400 transition-colors hover:border-primer hover:text-white">
      <Plus size={13} /> Tambah baris
    </button>
  );

  if (baris.length === 0 && !tambah) {
    return (
      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-10 text-center" data-tabel-kosong>
        <p className="text-sm font-semibold text-gray-400">{kosongJudul}</p>
        <p className="mt-1 text-[13px] text-gray-600">{kosongTeks}</p>
        {tombolTambah && <div className="mt-4">{tombolTambah}</div>}
      </div>
    );
  }

  return (
    <div className="relative overflow-x-auto rounded-xl border border-white/10 bg-white/[0.03]" data-tabel-transaksi>
      <table className="tabel-baris-rapi w-full min-w-[760px] text-left text-[13.5px] text-gray-300">
        <thead className="bg-kartu-hover text-[11px] uppercase tracking-wider text-gray-400">
          <tr>
            <th className="rounded-tl-xl px-4 py-3 font-semibold whitespace-nowrap">Tanggal</th>
            <th className="px-4 py-3 font-semibold">Keterangan</th>
            <th className="px-4 py-3 font-semibold">Kategori</th>
            <th className="px-4 py-3 font-semibold">Akun</th>
            <th className="px-4 py-3 text-right font-semibold">Jumlah</th>
            <th className="rounded-tr-xl px-4 py-3" />
          </tr>
        </thead>

        <tbody>
          {baris.map((t) => {
            if (ubahId === t.id && kategori && akun) {
              return (
                <BarisUbahTransaksi
                  key={t.id}
                  mode="ubah"
                  awal={isianDariTransaksi(t)}
                  kategori={kategori}
                  akun={akun}
                  jenisTetap={jenisTetap}
                  fokus={fokus}
                  onSimpan={async (isian) => {
                    await ubahTransaksi(t.id, isian);
                    toast.sukses('Transaksi diubah.');
                    setUbahId('');
                    onBerubah();
                  }}
                  onTutup={() => setUbahId('')}
                />
              );
            }
            const asal = asalTransaksi(t);
            const kunci = terkunci?.has(t.id);
            const bolehHapus = t.source !== 'import' || bolehHapusImpor;
            return (
              <tr key={t.id} data-tx={t.id}>
                <td {...sel(t, 'tanggal')} className={`px-4 py-3 whitespace-nowrap text-gray-500 ${sel(t, 'tanggal').className ?? ''}`}>
                  {formatDate(t.occurred_on)}
                </td>
                <td {...sel(t, 'catatan')} className={`px-4 py-3 text-gray-200 ${sel(t, 'catatan').className ?? ''}`}>
                  {t.note || '—'}
                  {asal && (
                    <span className={`ml-2 rounded-full px-1.5 py-0.5 align-middle text-[10px] font-semibold ${LENCANA[asal].kelas}`} data-lencana={asal}>
                      {LENCANA[asal].teks}
                    </span>
                  )}
                </td>
                <td {...sel(t, 'kategori')} className={`px-4 py-3 ${sel(t, 'kategori').className ?? ''}`}>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      t.kind === 'in'
                        ? 'bg-green-500/10 text-green-400'
                        : 'bg-red-500/10 text-red-400'
                    }`}
                  >
                    {t.category_name}
                  </span>
                </td>
                <td {...sel(t, 'akun')} className={`px-4 py-3 text-gray-500 ${sel(t, 'akun').className ?? ''}`}>{t.account_name}</td>
                <td
                  {...sel(t, 'jumlah')}
                  className={`px-4 py-3 text-right font-semibold whitespace-nowrap ${
                    t.kind === 'in' ? 'text-green-400' : 'text-red-400'
                  } ${sel(t, 'jumlah').className ?? ''}`}
                >
                  {t.kind === 'in' ? '+' : '\u2212'}{rp(t.amount)}
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  {bisaTulis && (
                    <div className="inline-flex items-center gap-0.5">
                      {kunci ? (
                        <Link href="/admin/keuangan/pendapatan" title="Pemasukan ini berdetail Pendapatan — ubah di tab Pendapatan"
                          data-kunci-pendapatan
                          className="rounded-lg p-1.5 text-gray-500 transition-colors hover:bg-white/5 hover:text-white">
                          <Lock size={14} />
                        </Link>
                      ) : bisaUbah && (
                        <button type="button" onClick={() => bukaUbah(t, 'catatan')} title="Ubah transaksi" aria-label="Ubah transaksi" data-ubah-tx
                          className="rounded-lg p-1.5 text-gray-500 transition-colors hover:bg-white/5 hover:text-white">
                          <Pencil size={14} />
                        </button>
                      )}
                      {bolehHapus && (
                        <button
                          type="button"
                          onClick={() => hapus(t)}
                          disabled={sedangHapus === t.id}
                          title="Hapus transaksi"
                          aria-label="Hapus transaksi"
                          className="rounded-lg p-1.5 text-gray-500 transition-colors hover:bg-red-500/10 hover:text-red-400 disabled:opacity-40"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            );
          })}

          {tambah && kategori && akun && (
            <BarisUbahTransaksi
              mode="tambah"
              awal={isianBaru(baris[0], periode, todayISO(), kategori, akun, jenisTetap)}
              kategori={kategori}
              akun={akun}
              jenisTetap={jenisTetap}
              onSimpan={async (isian) => {
                await simpanTransaksi(isian);
                onBerubah();
              }}
              onTutup={() => setTambah(false)}
            />
          )}
        </tbody>
      </table>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-4 py-3">
        <span className="flex flex-wrap items-center gap-3 text-[12px] text-gray-500">
          {tombolTambah}
          {jenisTetap ? (
            <span>{baris.length} {jenisTetap === 'out' ? 'pengeluaran' : 'pemasukan'}</span>
          ) : (
            <span>
              {baris.length} baris · masuk{' '}
              <span className="font-semibold text-green-400">{rp(total.masuk)}</span> · keluar{' '}
              <span className="font-semibold text-red-400">{rp(total.keluar)}</span>
            </span>
          )}
        </span>
        <span className="text-[13px] font-bold text-white" data-tabel-total>
          {jenisTetap ? <>Total: {rp(jenisTetap === 'out' ? total.keluar : total.masuk)}</> : <>Selisih: {rp(total.bersih)}</>}
        </span>
      </div>
    </div>
  );
}
