// src/components/keuangan/BarisUbahTransaksi.tsx
// Baris isian langsung di tabel transaksi — dipakai untuk MENGUBAH baris yang ada
// maupun MENAMBAH baris baru (tab Transaksi & tab Pengeluaran).
// Enter = simpan, Esc = tutup. Mode tambah: setelah tersimpan baris tetap terbuka.
'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import { digits, rp } from '@/lib/keuangan/format';
import { periksaIsian, type IsianTransaksi } from '@/lib/keuangan/data';
import { isianBerikutnya, kategoriUntukJenis } from '@/lib/keuangan/pengeluaran';
import type { Akun, Jenis, Kategori } from '@/lib/keuangan/tipe';

export type KolomFokus = 'tanggal' | 'catatan' | 'kategori' | 'akun' | 'jumlah';

type Props = {
  mode: 'ubah' | 'tambah';
  awal: IsianTransaksi;
  kategori: Kategori[];
  akun: Akun[];
  /** Diisi di tab Pengeluaran ('out'): tombol jenis disembunyikan. */
  jenisTetap?: Jenis;
  fokus?: KolomFokus;
  onSimpan: (isian: IsianTransaksi) => Promise<void>;
  onTutup: () => void;
};

const KELAS = 'w-full min-w-0 rounded-md border border-white/10 bg-input px-2 py-1.5 text-[13px] text-white outline-none placeholder-gray-600 focus:border-primer';

export default function BarisUbahTransaksi({ mode, awal, kategori, akun, jenisTetap, fokus, onSimpan, onTutup }: Props) {
  const [isian, setIsian] = useState<IsianTransaksi>(awal);
  const [menyimpan, setMenyimpan] = useState(false);
  const [salah, setSalah] = useState('');
  const [terakhir, setTerakhir] = useState('');
  const ref = useRef<Partial<Record<KolomFokus, HTMLInputElement | HTMLSelectElement | null>>>({});
  const kolomAwal: KolomFokus = fokus ?? (mode === 'tambah' ? 'jumlah' : 'catatan');

  useEffect(() => {
    const el = ref.current[kolomAwal];
    el?.focus();
    if (el instanceof HTMLInputElement && el.type === 'text') el.select();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const ubah = (patch: Partial<IsianTransaksi>) => { setIsian((i) => ({ ...i, ...patch })); setSalah(''); };
  const pilihanKategori = kategori.filter((k) => k.kind === isian.kind);
  const akunTerpilihAda = akun.some((a) => a.id === isian.account_id);

  const gantiJenis = () => {
    const kind: Jenis = isian.kind === 'in' ? 'out' : 'in';
    ubah({ kind, category_id: kategoriUntukJenis(kategori, kind, isian.category_id) });
  };

  const simpan = async () => {
    if (menyimpan) return;
    const pesan = periksaIsian(isian);
    if (pesan) { setSalah(pesan); return; }
    if (!kategori.some((k) => k.id === isian.category_id && k.kind === isian.kind)) {
      setSalah('Kategori tidak cocok dengan jenis transaksi.'); return;
    }
    setMenyimpan(true);
    try {
      await onSimpan(isian);
      if (mode === 'tambah') {
        setTerakhir(`Tersimpan: ${isian.note.trim() || 'transaksi'} ${isian.kind === 'in' ? '+' : '\u2212'}${rp(isian.amount)}`);
        setIsian(isianBerikutnya(isian));
        ref.current.jumlah?.focus();
      }
    } catch (e: unknown) {
      setSalah(e instanceof Error ? e.message : 'Gagal menyimpan.');
    }
    setMenyimpan(false);
  };

  const tekan = (e: React.KeyboardEvent<HTMLTableRowElement>) => {
    if (e.key === 'Escape') { e.preventDefault(); onTutup(); return; }
    const t = e.target as HTMLElement;
    const kolom = t.tagName === 'INPUT' || t.tagName === 'SELECT';
    if (e.key === 'Enter' && !e.nativeEvent.isComposing && kolom) { e.preventDefault(); simpan(); }
  };

  const keluar = isian.kind === 'out';

  return (
    <>
      <tr data-baris-ubah={mode} onKeyDown={tekan} className="bg-primer/[0.06] align-top">
        <td className="px-3 py-2">
          <input type="date" value={isian.occurred_on} onChange={(e) => ubah({ occurred_on: e.target.value })}
            ref={(el) => { ref.current.tanggal = el; }} aria-label="Tanggal" data-ubah-tanggal className={`${KELAS} min-w-[8.5rem]`} />
        </td>
        <td className="px-3 py-2">
          <input type="text" value={isian.note} onChange={(e) => ubah({ note: e.target.value })} placeholder="Keterangan"
            ref={(el) => { ref.current.catatan = el; }} aria-label="Keterangan" data-ubah-catatan className={`${KELAS} min-w-[10rem]`} />
        </td>
        <td className="px-3 py-2">
          <select value={isian.category_id} onChange={(e) => ubah({ category_id: e.target.value })}
            ref={(el) => { ref.current.kategori = el; }} aria-label="Kategori" data-ubah-kategori className={`${KELAS} min-w-[9rem]`}>
            {!pilihanKategori.some((k) => k.id === isian.category_id) && <option value="" className="bg-kartu">Pilih kategori</option>}
            {pilihanKategori.map((k) => <option key={k.id} value={k.id} className="bg-kartu">{k.name}</option>)}
          </select>
        </td>
        <td className="px-3 py-2">
          <select value={isian.account_id} onChange={(e) => ubah({ account_id: e.target.value })}
            ref={(el) => { ref.current.akun = el; }} aria-label="Akun" data-ubah-akun className={`${KELAS} min-w-[7rem]`}>
            {!akunTerpilihAda && <option value={isian.account_id} className="bg-kartu">{isian.account_id ? 'Akun nonaktif' : 'Pilih akun'}</option>}
            {akun.map((a) => <option key={a.id} value={a.id} className="bg-kartu">{a.name}</option>)}
          </select>
        </td>
        <td className="px-3 py-2">
          <div className="flex items-center gap-1">
            {!jenisTetap && (
              <button type="button" onClick={gantiJenis} data-ubah-jenis={isian.kind}
                title={keluar ? 'Pengeluaran — klik untuk ubah jadi pemasukan' : 'Pemasukan — klik untuk ubah jadi pengeluaran'}
                aria-label={keluar ? 'Jenis: keluar' : 'Jenis: masuk'}
                className={`shrink-0 rounded-md border border-white/10 px-2 py-1.5 text-[12px] font-bold ${keluar ? 'text-red-400' : 'text-green-400'}`}>
                {keluar ? '\u2212' : '+'}
              </button>
            )}
            <input type="text" inputMode="numeric" placeholder="0" value={isian.amount ? isian.amount.toLocaleString('id-ID') : ''}
              onChange={(e) => ubah({ amount: digits(e.target.value) })}
              ref={(el) => { ref.current.jumlah = el; }} aria-label="Jumlah (Rp)" data-ubah-jumlah
              className={`${KELAS} min-w-[7.5rem] text-right tabular-nums`} />
          </div>
        </td>
        <td className="px-3 py-2">
          <div className="flex items-center justify-end gap-1">
            <button type="button" onClick={simpan} disabled={menyimpan} title="Simpan (Enter)" aria-label="Simpan" data-ubah-simpan
              className="rounded-md bg-primer p-1.5 text-white transition-colors hover:bg-primer-terang disabled:opacity-50">
              <Check size={14} />
            </button>
            <button type="button" onClick={onTutup} disabled={menyimpan} title="Tutup (Esc)" aria-label="Tutup" data-ubah-tutup
              className="rounded-md p-1.5 text-gray-500 transition-colors hover:bg-white/5 hover:text-white disabled:opacity-50">
              <X size={14} />
            </button>
          </div>
        </td>
      </tr>
      <tr data-baris-ubah-ket className="bg-primer/[0.06]">
        <td colSpan={6} className="px-3 pb-2 pt-0 text-[11.5px]">
          {salah ? (
            <span role="alert" className="font-semibold text-red-400">{salah}</span>
          ) : terakhir ? (
            <span className="font-semibold text-green-400">{terakhir}. Lanjut ketik baris berikutnya, atau Esc untuk menutup.</span>
          ) : (
            <span className="text-gray-500">
              {mode === 'tambah'
                ? 'Disalin dari baris terbaru — ubah yang perlu, Enter untuk simpan, Esc untuk tutup.'
                : 'Ubah kolom yang perlu, Enter untuk simpan, Esc untuk batal.'}
              {isian.amount > 0 && <> · {rp(isian.amount)}</>}
            </span>
          )}
        </td>
      </tr>
    </>
  );
}
