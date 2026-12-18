// src/components/keuangan/pendapatan/BarisIsi.tsx
// Baris isian langsung di tabel Rincian: disalin dari baris induk (pemasukan terbaru di tabel),
// cukup ketik jumlahnya lalu Enter. Setelah tersimpan, baris tetap terbuka untuk pemasukan berikutnya.
'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import { digits, rp } from '@/lib/keuangan/format';
import {
  BATAS, LABEL_PEMBAYARAN, barisBerikutnya, cariAkun, keRupiah, periksaIsianPendapatan, saranSumber,
  type IsianPendapatan, type Pembayaran,
} from '@/lib/keuangan/pendapatan';
import { simpanPendapatan } from '@/lib/keuangan/pendapatanData';
import type { Akun } from '@/lib/keuangan/tipe';

type Props = {
  awal: IsianPendapatan;
  akun: Akun[];
  saranAkun: string[];
  terpakai: { jalur: string; sumber: string }[];
  onTersimpan: () => void;
  onTutup: () => void;
};

const KELAS = 'w-full min-w-0 rounded-md border border-white/10 bg-input px-2 py-1.5 text-[13px] text-white outline-none placeholder-gray-600 focus:border-primer';

export default function BarisIsi({ awal, akun, saranAkun, terpakai, onTersimpan, onTutup }: Props) {
  const [isian, setIsian] = useState<IsianPendapatan>(awal);
  const [teksJumlah, setTeksJumlah] = useState('');
  const [menyimpan, setMenyimpan] = useState(false);
  const [salah, setSalah] = useState('');
  const [terakhir, setTerakhir] = useState('');
  const jumlahRef = useRef<HTMLInputElement>(null);
  const service = isian.jalur === 'service';
  const idSaran = `baris-${isian.jalur}`;

  // Fokus ke Jumlah: biasanya hanya itu yang berbeda dari induk.
  useEffect(() => { jumlahRef.current?.focus(); }, []);

  const ubah = (patch: Partial<IsianPendapatan>) => { setIsian((i) => ({ ...i, ...patch })); setSalah(''); };
  const nilaiRp = keRupiah(isian.jumlah, isian.mataUang, isian.kurs);
  const namaAkun = isian.akunNama.trim().replace(/\s+/g, ' ');
  const akunBaru = namaAkun && !cariAkun(namaAkun, akun);

  const simpan = async () => {
    if (menyimpan) return;
    const pesan = periksaIsianPendapatan(isian);
    if (pesan) { setSalah(pesan); return; }
    setMenyimpan(true);
    try {
      await simpanPendapatan(isian);
      setTerakhir(`Tersimpan: ${isian.sumber.trim()} +${rp(nilaiRp)}`);
      setIsian(barisBerikutnya(isian));
      setTeksJumlah('');
      onTersimpan();
      jumlahRef.current?.focus();
    } catch (e: unknown) {
      setSalah(e instanceof Error ? e.message : 'Gagal menyimpan.');
    }
    setMenyimpan(false);
  };

  // Enter = simpan, Esc = tutup. Enter di kolom bersaran (datalist) dibiarkan untuk memilih saran.
  const tekan = (e: React.KeyboardEvent<HTMLTableRowElement>) => {
    if (e.key === 'Escape') { e.preventDefault(); onTutup(); return; }
    // Enter hanya dari kolom isian (bukan tombol, supaya Enter di ✕ tetap menutup).
    const t = e.target as HTMLInputElement;
    const kolom = (t.tagName === 'INPUT' && !t.list) || t.tagName === 'SELECT';
    if (e.key === 'Enter' && !e.nativeEvent.isComposing && kolom) { e.preventDefault(); simpan(); }
  };

  const kolomJumlah = (
    <div className="flex flex-col items-end gap-1">
      <div className="flex w-full items-center gap-1">
        <button type="button" onClick={() => { ubah({ mataUang: isian.mataUang === 'USD' ? 'IDR' : 'USD', jumlah: 0 }); setTeksJumlah(''); }}
          title="Ganti mata uang" data-baris-uang
          className="shrink-0 rounded-md border border-white/10 px-1.5 py-1.5 text-[11.5px] font-bold text-tint">
          {isian.mataUang === 'USD' ? '$' : 'Rp'}
        </button>
        {isian.mataUang === 'IDR' ? (
          <input ref={jumlahRef} inputMode="numeric" placeholder="0" aria-label="Jumlah (Rp)" data-baris-jumlah
            value={isian.jumlah ? Math.round(isian.jumlah).toLocaleString('id-ID') : ''}
            onChange={(e) => ubah({ jumlah: digits(e.target.value) })} className={`${KELAS} text-right tabular-nums`} />
        ) : (
          <input ref={jumlahRef} inputMode="decimal" placeholder="0.00" aria-label="Jumlah (USD)" data-baris-jumlah
            value={teksJumlah}
            onChange={(e) => {
              const t = e.target.value.replace(',', '.').replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');
              setTeksJumlah(t); ubah({ jumlah: Number(t) || 0 });
            }} className={`${KELAS} text-right tabular-nums`} />
        )}
      </div>
      {isian.mataUang === 'USD' && (
        <label className="flex items-center gap-1 text-[11px] text-gray-500">
          × kurs
          <input inputMode="numeric" aria-label="Kurs USD" data-baris-kurs value={isian.kurs ? isian.kurs.toLocaleString('id-ID') : ''}
            onChange={(e) => ubah({ kurs: digits(e.target.value) })} className={`${KELAS} w-20 py-0.5 text-right text-[11.5px]`} />
        </label>
      )}
      {nilaiRp > 0 && isian.mataUang === 'USD' && <span className="text-[11px] text-green-400 tabular-nums">= {rp(nilaiRp)}</span>}
    </div>
  );

  return (
    <>
      <tr data-baris-isi={isian.jalur} onKeyDown={tekan} className="bg-primer/[0.06] align-top">
        <td className="px-2 py-2"><input type="date" aria-label="Tanggal" value={isian.tanggal} onChange={(e) => ubah({ tanggal: e.target.value })} className={KELAS} data-baris-tanggal /></td>
        <td className="px-2 py-2">
          <input list={`${idSaran}-sumber`} aria-label="Sumber" value={isian.sumber} maxLength={BATAS.sumber} onChange={(e) => ubah({ sumber: e.target.value })}
            onFocus={(e) => e.target.select()} className={KELAS} data-baris-sumber />
          <datalist id={`${idSaran}-sumber`}>{saranSumber(isian.jalur, terpakai).map((s) => <option key={s} value={s} />)}</datalist>
        </td>
        <td className="px-2 py-2">
          {service
            ? <input aria-label="Klien" value={isian.klien} maxLength={BATAS.nama} onChange={(e) => ubah({ klien: e.target.value })} onFocus={(e) => e.target.select()} className={KELAS} data-baris-klien />
            : <input aria-label="Akun / produk" value={isian.akunProduk} maxLength={BATAS.nama} onChange={(e) => ubah({ akunProduk: e.target.value })} onFocus={(e) => e.target.select()} className={KELAS} data-baris-produk />}
        </td>
        {service && (
          <td className="px-2 py-2">
            <select aria-label="Pembayaran" value={isian.pembayaran} onChange={(e) => ubah({ pembayaran: e.target.value as Pembayaran | '' })} className={KELAS} data-baris-bayar>
              <option value="" className="bg-kartu">—</option>
              {(['dp', 'pelunasan', 'lunas'] as const).map((p) => <option key={p} value={p} className="bg-kartu">{LABEL_PEMBAYARAN[p]}</option>)}
            </select>
          </td>
        )}
        <td className="px-2 py-2"><input aria-label="Keterangan" value={isian.keterangan} placeholder="opsional" onChange={(e) => ubah({ keterangan: e.target.value })} className={KELAS} data-baris-ket /></td>
        <td className="px-2 py-2">
          <input list={`${idSaran}-akun`} aria-label="Masuk ke" value={isian.akunNama} maxLength={BATAS.akun} onChange={(e) => ubah({ akunNama: e.target.value })}
            onFocus={(e) => e.target.select()} className={KELAS} data-baris-akun />
          <datalist id={`${idSaran}-akun`}>{saranAkun.map((n) => <option key={n} value={n} />)}</datalist>
        </td>
        <td className="w-44 px-2 py-2">{kolomJumlah}</td>
        <td className="px-2 py-2 text-right whitespace-nowrap">
          <button type="button" onClick={simpan} disabled={menyimpan} title="Simpan (Enter)" aria-label="Simpan baris" data-baris-simpan
            className="rounded-lg p-1.5 text-green-400 transition-colors hover:bg-green-500/10 disabled:opacity-40">
            <Check size={16} />
          </button>
          <button type="button" onClick={onTutup} disabled={menyimpan} title="Tutup (Esc)" aria-label="Tutup baris" data-baris-tutup
            className="rounded-lg p-1.5 text-gray-500 transition-colors hover:bg-white/[0.06] hover:text-white disabled:opacity-40">
            <X size={16} />
          </button>
        </td>
      </tr>
      <tr data-baris-isi-ket>
        <td colSpan={service ? 8 : 7} className="px-3 pb-2.5 pt-0 text-[11.5px]">
          {salah
            ? <span className="text-red-300" role="alert">{salah}</span>
            : <span className="text-gray-500" aria-live="polite">
                {terakhir ? <span className="font-semibold text-green-400">{terakhir}. </span> : null}
                Disalin dari baris terbaru — ubah yang perlu, Enter untuk simpan, Esc untuk tutup.
                {akunBaru ? ` Akun "${namaAkun}" akan dibuat.` : ''}
              </span>}
        </td>
      </tr>
    </>
  );
}
