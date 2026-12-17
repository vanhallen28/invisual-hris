// src/components/keuangan/pendapatan/FormPendapatan.tsx
// Jendela isi pendapatan: jalur (Marketplace/Produk · Service), sumber, akun/produk atau klien,
// jumlah Rp/USD, akun tujuan & kategori buku. Simpan = transaksi pemasukan + rinciannya.
'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useToast } from '@/components/Toast';
import { digits, groupDigits, rp } from '@/lib/keuangan/format';
import {
  BATAS, KET_PEMBAYARAN, LABEL_JALUR, LABEL_JENIS_AKUN, LABEL_PEMBAYARAN, cariAkun, tebakJenisAkun,
  kategoriBawaan, kategoriJalur, keRupiah, periksaIsianPendapatan, rapikanKategori, saranSumber, susunCatatan, usd,
  type IsianPendapatan, type Jalur, type Pembayaran,
} from '@/lib/keuangan/pendapatan';
import { simpanPendapatan } from '@/lib/keuangan/pendapatanData';
import type { Akun, Kategori } from '@/lib/keuangan/tipe';

export type ModeForm = 'baru' | 'ubah' | 'pilah';

type Props = {
  awal: IsianPendapatan;
  mode: ModeForm;
  kategori: Kategori[];
  akun: Akun[];
  /** Nama akun untuk saran "Masuk ke", yang paling sering menerima pemasukan dulu. */
  saranAkun: string[];
  terpakai: { jalur: string; sumber: string }[];
  /** Catatan transaksi lama (mode pilah), ditampilkan sebagai pengingat. */
  catatanLama?: string;
  onTutup: () => void;
  onTersimpan: () => void;
};

const KELAS_ISIAN =
  'mt-1.5 w-full rounded-lg border border-white/10 bg-input px-3 py-2.5 text-sm text-white outline-none transition-colors placeholder-gray-600 focus:border-primer';
const KELAS_LABEL = 'text-[11px] font-bold uppercase tracking-wider text-gray-500';
const KELAS_BANTU = 'mt-1 text-[11.5px] text-gray-500';

const JUDUL: Record<ModeForm, string> = {
  baru: 'Catat pendapatan',
  ubah: 'Ubah pendapatan',
  pilah: 'Pilah pemasukan lama',
};

const teksUsd = (n: number) => (n ? String(n) : '');

export default function FormPendapatan({ awal, mode, kategori, akun, saranAkun, terpakai, catatanLama, onTutup, onTersimpan }: Props) {
  const toast = useToast();
  // Kategori di luar jalurnya (mis. diubah lewat tab Transaksi) langsung dirapikan ke kategori jalur.
  const [isian, setIsian] = useState<IsianPendapatan>(() => rapikanKategori(awal, kategori));
  const [teksJumlah, setTeksJumlah] = useState(awal.mataUang === 'USD' ? teksUsd(awal.jumlah) : '');
  const [menyimpan, setMenyimpan] = useState(false);
  const [salah, setSalah] = useState('');
  const pertama = useRef<HTMLInputElement>(null);

  const ubah = (patch: Partial<IsianPendapatan>) => { setIsian((i) => ({ ...i, ...patch })); setSalah(''); };

  useEffect(() => { pertama.current?.focus(); }, []);
  useEffect(() => {
    const tekan = (e: KeyboardEvent) => { if (e.key === 'Escape' && !menyimpan) onTutup(); };
    window.addEventListener('keydown', tekan);
    return () => window.removeEventListener('keydown', tekan);
  }, [menyimpan, onTutup]);

  const pilihanKategori = kategoriJalur(isian.jalur, kategori);
  // Nama "Masuk ke" yang belum ada di akun Keuangan → akan dibuat saat disimpan.
  const namaAkun = isian.akunNama.trim().replace(/\s+/g, ' ');
  const akunBaru = namaAkun && !cariAkun(namaAkun, akun) ? namaAkun : '';
  const saran = useMemo(() => saranSumber(isian.jalur, terpakai), [isian.jalur, terpakai]);
  const nilaiRp = keRupiah(isian.jumlah, isian.mataUang, isian.kurs);
  const catatan = isian.sumber.trim() ? susunCatatan(isian) : '';

  const gantiJalur = (j: Jalur) => {
    if (j === isian.jalur) return;
    ubah({ jalur: j, kategoriId: kategoriBawaan(j, kategori, isian.kategoriId) });
  };

  const gantiMataUang = (m: 'IDR' | 'USD') => {
    if (m === isian.mataUang) return;
    // Angka Rupiah tidak sama dengan angka Dolar: jumlah dikosongkan supaya diisi ulang.
    setTeksJumlah('');
    ubah({ mataUang: m, jumlah: 0 });
  };

  const kirim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (menyimpan) return;
    const pesan = periksaIsianPendapatan(isian);
    if (pesan) { setSalah(pesan); return; }
    setMenyimpan(true);
    try {
      await simpanPendapatan(isian);
      toast.sukses(mode === 'baru' ? 'Pendapatan tercatat di buku Keuangan.' : 'Pendapatan diperbarui.');
      onTersimpan();
    } catch (err: unknown) {
      setSalah(err instanceof Error ? err.message : 'Gagal menyimpan pendapatan.');
    }
    setMenyimpan(false);
  };

  // z-[130]: di atas nav bawah ponsel (z-[100]), sama dengan jendela lain di HRIS.
  return (
    <div className="fixed inset-0 z-[130] flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4" onClick={() => !menyimpan && onTutup()}>
      <form
        onSubmit={kirim}
        onClick={(e) => e.stopPropagation()}
        data-form-pendapatan={mode}
        role="dialog"
        aria-modal="true"
        aria-labelledby="judul-form-pendapatan"
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-2xl border border-white/10 bg-kartu p-5 sm:rounded-2xl"
      >
        <h3 id="judul-form-pendapatan" className="text-base font-bold text-white">{JUDUL[mode]}</h3>
        <p className="mt-1 text-[12px] text-gray-500">
          {mode === 'pilah'
            ? 'Pilih jalur dan sumbernya. Jumlah, tanggal, dan akun mengikuti transaksi yang sudah tercatat (bisa disesuaikan).'
            : 'Tersimpan langsung sebagai transaksi pemasukan di buku Keuangan.'}
        </p>
        {catatanLama && (
          <p className="mt-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-[12px] text-gray-400" data-catatan-lama>
            Catatan lama: <span className="font-semibold text-gray-200">{catatanLama}</span>
          </p>
        )}

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <span className={KELAS_LABEL}>Jalur</span>
            <div className="mt-1.5 grid grid-cols-2 overflow-hidden rounded-lg border border-white/10 bg-input" role="group" aria-label="Jalur pendapatan">
              {(['marketplace', 'service'] as const).map((j) => (
                <button key={j} type="button" onClick={() => gantiJalur(j)} aria-pressed={isian.jalur === j} data-pilih-jalur={j}
                  className={`px-3 py-2.5 text-[13px] font-bold transition-colors ${isian.jalur === j
                    ? j === 'marketplace' ? 'bg-blue-500/20 text-blue-300' : 'bg-emerald-500/20 text-emerald-300'
                    : 'text-gray-500 hover:text-gray-300'}`}>
                  {LABEL_JALUR[j]}
                </button>
              ))}
            </div>
            <p className={KELAS_BANTU}>
              {isian.jalur === 'marketplace'
                ? 'Penjualan template, font, atau aset di marketplace & toko produk.'
                : 'Jasa desain untuk klien (proyek, retainer, revisi berbayar).'}
            </p>
          </div>

          <div>
            <label className={KELAS_LABEL} htmlFor="pdp-sumber">Sumber</label>
            <input ref={pertama} id="pdp-sumber" list={`saran-sumber-${isian.jalur}`} value={isian.sumber} maxLength={BATAS.sumber}
              onChange={(e) => ubah({ sumber: e.target.value })}
              placeholder={isian.jalur === 'marketplace' ? 'mis. Envato' : 'mis. Behance'} className={KELAS_ISIAN} />
            <datalist id={`saran-sumber-${isian.jalur}`}>
              {saran.map((s) => <option key={s} value={s} />)}
            </datalist>
            <p className={KELAS_BANTU}>Dari mana uangnya masuk. Ketik bebas atau pilih saran.</p>
          </div>

          {isian.jalur === 'marketplace' ? (
            <div>
              <label className={KELAS_LABEL} htmlFor="pdp-akun-produk">Akun / produk <span className="normal-case tracking-normal text-gray-600">(opsional)</span></label>
              <input id="pdp-akun-produk" value={isian.akunProduk} maxLength={BATAS.nama} onChange={(e) => ubah({ akunProduk: e.target.value })}
                placeholder="mis. Invisual, Zero, nama template" className={KELAS_ISIAN} />
              <p className={KELAS_BANTU}>Akun toko atau produk yang terjual.</p>
            </div>
          ) : (
            <div>
              <label className={KELAS_LABEL} htmlFor="pdp-klien">Nama klien</label>
              <input id="pdp-klien" value={isian.klien} maxLength={BATAS.nama} onChange={(e) => ubah({ klien: e.target.value })}
                placeholder="mis. Midway" className={KELAS_ISIAN} />
              <p className={KELAS_BANTU}>Kosongkan bila belum tahu.</p>
            </div>
          )}

          {isian.jalur === 'service' && (
            <div className="sm:col-span-2">
              <span className={KELAS_LABEL}>Pembayaran</span>
              <div className="mt-1.5 grid grid-cols-4 overflow-hidden rounded-lg border border-white/10 bg-input" role="group" aria-label="Jenis pembayaran">
                {(['', 'dp', 'pelunasan', 'lunas'] as const).map((p) => (
                  <button key={p || 'kosong'} type="button" onClick={() => ubah({ pembayaran: p as Pembayaran | '' })} aria-pressed={isian.pembayaran === p}
                    title={p ? `${LABEL_PEMBAYARAN[p]}: ${KET_PEMBAYARAN[p]}` : 'Tidak dicatat'} data-pilih-bayar={p || 'kosong'}
                    className={`px-2 py-2 text-[12.5px] font-bold transition-colors ${isian.pembayaran === p ? 'bg-primer/20 text-tint' : 'text-gray-500 hover:text-gray-300'}`}>
                    {p ? LABEL_PEMBAYARAN[p] : '—'}
                  </button>
                ))}
              </div>
              <p className={KELAS_BANTU}>{isian.pembayaran ? `${LABEL_PEMBAYARAN[isian.pembayaran]}: ${KET_PEMBAYARAN[isian.pembayaran]}.` : 'DP, pelunasan, atau lunas sekaligus.'}</p>
            </div>
          )}

          <div className="sm:col-span-2">
            <span className={KELAS_LABEL}>Jumlah</span>
            <div className="mt-1.5 flex gap-2">
              <div className="flex shrink-0 overflow-hidden rounded-lg border border-white/10 bg-input" role="group" aria-label="Mata uang">
                {(['IDR', 'USD'] as const).map((m) => (
                  <button key={m} type="button" onClick={() => gantiMataUang(m)} aria-pressed={isian.mataUang === m} data-pilih-uang={m}
                    className={`px-3 py-2 text-[12.5px] font-bold transition-colors ${isian.mataUang === m ? 'bg-primer/20 text-tint' : 'text-gray-500 hover:text-gray-300'}`}>
                    {m === 'IDR' ? 'Rp' : 'USD'}
                  </button>
                ))}
              </div>
              {isian.mataUang === 'IDR' ? (
                <input id="pdp-jumlah" type="text" inputMode="numeric" placeholder="0" aria-label="Jumlah dalam Rupiah"
                  value={isian.jumlah ? Math.round(isian.jumlah).toLocaleString('id-ID') : ''}
                  onChange={(e) => ubah({ jumlah: digits(groupDigits(e.target.value)) })}
                  className="w-full min-w-0 rounded-lg border border-white/10 bg-input px-3 py-2.5 text-sm text-white outline-none transition-colors placeholder-gray-600 focus:border-primer" />
              ) : (
                <input id="pdp-jumlah" type="text" inputMode="decimal" placeholder="0.00" aria-label="Jumlah dalam USD"
                  value={teksJumlah}
                  onChange={(e) => {
                    const t = e.target.value.replace(',', '.').replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');
                    setTeksJumlah(t);
                    ubah({ jumlah: Number(t) || 0 });
                  }}
                  className="w-full min-w-0 rounded-lg border border-white/10 bg-input px-3 py-2.5 text-sm text-white outline-none transition-colors placeholder-gray-600 focus:border-primer" />
              )}
            </div>
            {isian.mataUang === 'USD' && (
              <div className="mt-2 flex flex-wrap items-center gap-2 text-[12.5px] text-gray-400">
                <label htmlFor="pdp-kurs">Kurs $1 = Rp</label>
                <input id="pdp-kurs" type="text" inputMode="numeric" value={isian.kurs ? isian.kurs.toLocaleString('id-ID') : ''}
                  onChange={(e) => ubah({ kurs: digits(e.target.value) })}
                  className="w-28 rounded-lg border border-white/10 bg-input px-2.5 py-1.5 text-right text-sm text-white outline-none focus:border-primer" />
                {isian.jumlah > 0 && isian.kurs > 0 && <span>{usd(isian.jumlah)} = <span className="font-semibold text-gray-200">{rp(nilaiRp)}</span></span>}
              </div>
            )}
          </div>

          <div>
            <label className={KELAS_LABEL} htmlFor="pdp-tanggal">Tanggal masuk</label>
            <input id="pdp-tanggal" type="date" required value={isian.tanggal} onChange={(e) => ubah({ tanggal: e.target.value })} className={KELAS_ISIAN} />
          </div>

          <div>
            <label className={KELAS_LABEL} htmlFor="pdp-akun">Masuk ke</label>
            <input id="pdp-akun" list="saran-akun-masuk" value={isian.akunNama} maxLength={BATAS.akun} autoComplete="off"
              onChange={(e) => ubah({ akunNama: e.target.value })} placeholder="mis. BCA Invisual, Payoneer" className={KELAS_ISIAN} />
            <datalist id="saran-akun-masuk">
              {saranAkun.map((n) => <option key={n} value={n} />)}
            </datalist>
            <p className={KELAS_BANTU} data-ket-akun>
              {akunBaru
                ? <>Akun baru <span className="font-semibold text-gray-300">{akunBaru}</span> ({LABEL_JENIS_AKUN[tebakJenisAkun(akunBaru)]}) dibuat saat disimpan.</>
                : 'Ketik bebas atau pilih yang pernah dipakai.'}
            </p>
          </div>

          <div>
            <label className={KELAS_LABEL} htmlFor="pdp-kategori">Kategori buku</label>
            {pilihanKategori.length === 1 ? (
              // Hanya satu kategori untuk jalur ini (Service → Pendapatan Jasa): ditampilkan, tidak perlu dipilih.
              <p id="pdp-kategori" className={`${KELAS_ISIAN} cursor-default text-gray-300`} data-kategori-buku>{pilihanKategori[0].name}</p>
            ) : (
              <select id="pdp-kategori" value={isian.kategoriId} onChange={(e) => ubah({ kategoriId: e.target.value })} className={KELAS_ISIAN} data-kategori-buku>
                {pilihanKategori.map((k) => <option key={k.id} value={k.id} className="bg-kartu">{k.name}</option>)}
              </select>
            )}
            <p className={KELAS_BANTU}>Mengikuti jalur. Dipakai di Ringkasan &amp; Laporan.</p>
          </div>

          <div>
            <label className={KELAS_LABEL} htmlFor="pdp-ket">Keterangan <span className="normal-case tracking-normal text-gray-600">(opsional)</span></label>
            <input id="pdp-ket" value={isian.keterangan} onChange={(e) => ubah({ keterangan: e.target.value })}
              placeholder="mis. payout Desember, invoice #12" className={KELAS_ISIAN} />
          </div>
        </div>

        <div className="mt-4 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5 text-[12.5px] text-gray-400" data-pratinjau-catatan>
          Tercatat di buku sebagai{' '}
          <span className="font-semibold text-gray-200">{catatan || '…'}</span>
          {nilaiRp > 0 && <> · <span className="font-semibold text-green-400">+{rp(nilaiRp)}</span></>}
        </div>

        {salah && <p className="mt-3 rounded-lg border border-red-500/25 bg-red-500/10 px-3 py-2 text-[12.5px] text-red-300" role="alert">{salah}</p>}

        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onTutup} disabled={menyimpan} className="rounded-lg px-4 py-2 text-sm font-bold text-gray-400 hover:text-white disabled:opacity-50">Batal</button>
          <button type="submit" disabled={menyimpan} className="rounded-lg bg-primer px-5 py-2 text-sm font-bold text-white transition-colors hover:bg-primer-terang disabled:opacity-50">
            {menyimpan ? 'Menyimpan…' : mode === 'baru' ? 'Simpan pendapatan' : 'Simpan perubahan'}
          </button>
        </div>
      </form>
    </div>
  );
}
