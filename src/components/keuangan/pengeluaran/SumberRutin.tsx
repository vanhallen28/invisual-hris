// src/components/keuangan/pengeluaran/SumberRutin.tsx
// Bagian "Gaji & langganan" di tab Pengeluaran: angka diambil dari Payroll (total gaji bersih
// periode bulan itu) dan Corporate Vault (langganan aktif yang jatuh tempo), bisa diubah manual,
// lalu "Catat" → jadi transaksi pengeluaran di buku (source import, tidak bisa dobel).
//
// Semua kolom bisa diisi/diubah manual: keterangan, kategori, kurs (langganan valuta asing),
// tanggal, akun, dan jumlah — sebelum dicatat maupun sesudahnya (klik kolomnya).
'use client';

import { useMemo, useState, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { Check, Pencil, X } from 'lucide-react';
import { useToast } from '@/components/Toast';
import { catatTertaut, SUDAH_TERCATAT, ubahTransaksi, type IsianTransaksi } from '@/lib/keuangan/data';
import { digits, formatDate, periodLabel, rp } from '@/lib/keuangan/format';
import {
  akunPengeluaranBawaan, catatanLangganan, catatanPayroll, cariTertaut, kategoriSumber, kursDariJumlah,
  langgananJatuhTempo, refPayroll, rupiahDariKurs, tanggalBawaan, teksJumlahAsal,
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
  /** Kurs USD bawaan dari Pengaturan; bisa diganti manual di bagian ini (tidak mengubah Pengaturan). */
  kursUsd: number;
  bisaTulis: boolean;
  onBerubah: () => void;
};

type Item = {
  kunci: string;
  jenis: 'payroll' | 'langganan';
  judul: string;
  sub: string;
  /** Rupiah dari sumber — hanya untuk Payroll & langganan Rupiah (valuta asing bergantung kurs). */
  nilaiSumber: number | null;
  teksSumber: string;
  tanggal: string;
  catatan: string;
  kategori: Kategori | null;
  ref: string;
  line: string | null;
  /** Langganan dalam valuta asing (USD, Euro, …) → jumlah Rupiah = jumlah asal × kurs. */
  asing: JatuhTempo | null;
  tertaut?: BarisTransaksi;
  catatanSumber?: string;
};

/** Yang diketik pengguna per pos; kolom yang tidak diubah memakai nilai dari sumber. */
type Ubahan = { jumlah?: number; tanggal?: string; akun?: string; kurs?: number; catatan?: string; kategori?: string };
type Nilai = { jumlah: number; tanggal: string; akun: string; kurs: number | null; catatan: string; kategori: string };
type Kolom = 'catatan' | 'kurs' | 'tanggal' | 'akun' | 'jumlah';

const KELAS_DASAR = 'min-w-0 rounded-md border border-white/10 bg-input px-2 py-1.5 text-[13px] text-white outline-none placeholder-gray-600 focus:border-primer';
const KELAS = `w-full ${KELAS_DASAR}`;
const SIKLUS: Record<JatuhTempo['siklus'], string> = { bulanan: 'Bulanan', tahunan: 'Tahunan', sekali: 'Sekali bayar' };
const angka = (n: number | null | undefined) => (n ? n.toLocaleString('id-ID') : '');

export default function SumberRutin({
  periode, hariIni, baris, barisLalu, kategori, akun, payroll, langganan, kursUsd, bisaTulis, onBerubah,
}: Props) {
  const toast = useToast();
  const kat = useMemo(() => kategoriSumber(kategori), [kategori]);
  const kategoriKeluar = useMemo(() => kategori.filter((k) => k.kind === 'out'), [kategori]);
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
        catatan: catatanPayroll(p), kategori: kat.gaji, ref, line: null, asing: null,
        tertaut: cariTertaut(baris, ref, null),
        catatanSumber: p.status === 'final' ? undefined : 'Masih draf — angkanya bisa berubah sebelum difinalkan.',
      });
    }
    if (langganan.ok) {
      // Kurs tidak dipakai di sini: Rupiah valuta asing dihitung dari kurs yang diisi di bagian ini.
      for (const j of langgananJatuhTempo(langganan.data, periode, 0)) {
        const asing = j.jenis === 'IDR' ? null : j;
        out.push({
          kunci: `${j.ref}|${j.line}`, jenis: 'langganan', judul: j.nama,
          sub: `Corporate Vault · ${SIKLUS[j.siklus]}`,
          nilaiSumber: asing ? null : j.jumlahRp, teksSumber: asing ? teksJumlahAsal(j) : rp(j.jumlahRp ?? 0),
          tanggal: j.tanggal, catatan: catatanLangganan(j, null), kategori: kat.langganan, ref: j.ref, line: j.line,
          asing, tertaut: cariTertaut(baris, j.ref, j.line),
          catatanSumber: asing && j.jenis !== 'USD' ? `Mata uang ${j.mataUang} — isi kurs atau jumlah Rupiah-nya manual.` : undefined,
        });
      }
    }
    return out;
  }, [payroll, langganan, periode, hariIni, kat, baris]);

  // Komponen dipasang ulang per bulan (key={periode} di halaman), jadi isian tidak terbawa ke bulan lain.
  const [kursUmum, setKursUmum] = useState<number>(kursUsd > 0 ? kursUsd : 0);
  const [isian, setIsian] = useState<Record<string, Ubahan>>({});
  const [terbuka, setTerbuka] = useState<string>('');      // pos yang sedang diubah / dibuka detailnya
  const [fokus, setFokus] = useState<Kolom>('jumlah');
  const [sibuk, setSibuk] = useState<string>('');

  const kursBawaan = (it: Item): number | null => (it.asing?.jenis === 'USD' && kursUmum > 0 ? kursUmum : null);

  const nilai = (it: Item): Nilai => {
    const o = isian[it.kunci] ?? {};
    const kurs = it.asing ? (o.kurs ?? kursBawaan(it)) : null;
    const otomatis = it.asing ? (rupiahDariKurs(it.asing.jumlahAsal, kurs) ?? 0) : (it.nilaiSumber ?? 0);
    return {
      tanggal: o.tanggal ?? it.tanggal,
      akun: o.akun ?? akunBawaan,
      kurs,
      jumlah: o.jumlah ?? otomatis,
      catatan: o.catatan ?? (it.asing ? catatanLangganan(it.asing, kurs) : it.catatan),
      kategori: o.kategori ?? it.kategori?.id ?? '',
    };
  };

  const ubah = (it: Item, patch: Ubahan) => setIsian((s) => ({ ...s, [it.kunci]: { ...(s[it.kunci] ?? {}), ...patch } }));
  // Kurs diganti → jumlah Rupiah dihitung ulang dari kurs (jumlah ketikan sebelumnya dilepas).
  const ubahKurs = (it: Item, kurs: number) => setIsian((s) => {
    const o: Ubahan = { ...(s[it.kunci] ?? {}), kurs };
    delete o.jumlah;
    return { ...s, [it.kunci]: o };
  });
  const lupakan = (kunci: string) => setIsian((s) => { const n = { ...s }; delete n[kunci]; return n; });

  const isianTx = (v: Nilai): IsianTransaksi => ({
    occurred_on: v.tanggal, kind: 'out', category_id: v.kategori, account_id: v.akun, amount: v.jumlah, note: v.catatan.trim(),
  });

  const catat = async (it: Item, diam = false): Promise<boolean> => {
    const v = nilai(it);
    if (!v.kategori) { if (!diam) toast.gagal('Pilih kategorinya dulu (klik nama pengeluaran).'); return false; }
    if (!(v.jumlah > 0)) { if (!diam) toast.gagal(it.asing ? 'Isi kurs atau jumlah Rupiah-nya dulu.' : 'Isi jumlahnya dulu.'); return false; }
    try {
      await catatTertaut(isianTx(v), it.ref, it.line);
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
    if (await catat(it)) {
      toast.sukses(`Dicatat: ${it.judul}`);
      lupakan(it.kunci);
      if (terbuka === it.kunci) setTerbuka('');
      onBerubah();
    }
    setSibuk('');
  };

  const belum = items.filter((it) => !it.tertaut);
  const siapCatat = belum.filter((it) => { const v = nilai(it); return !!v.kategori && v.jumlah > 0 && !!v.akun; });

  const catatSemua = async () => {
    if (sibuk || !siapCatat.length) return;
    setSibuk('*');
    let n = 0;
    for (const it of siapCatat) if (await catat(it, true)) { n++; lupakan(it.kunci); }
    const lewat = belum.length - siapCatat.length;
    toast.sukses(`${n} pengeluaran dicatat${lewat ? ` · ${lewat} dilewati (jumlah/kurs/kategori belum ada)` : ''}.`);
    setTerbuka('');
    setSibuk('');
    onBerubah();
  };

  /** Buka pos untuk diubah. Yang sudah tercatat: isian diisi dari transaksinya, fokus ke kolom yang diklik. */
  const buka = (it: Item, kolom: Kolom) => {
    if (!bisaTulis || sibuk) return;
    const tx = it.tertaut;
    // Pos tercatat lain yang masih terbuka ditutup tanpa menyimpan (ketikannya dibuang).
    const sebelumnya = items.find((x) => x.kunci === terbuka && x.kunci !== it.kunci && x.tertaut);
    let o: Ubahan | null = null;
    if (tx) {
      o = { tanggal: tx.occurred_on, akun: tx.account_id, kategori: tx.category_id, jumlah: tx.amount };
      if (it.asing) { const k = kursDariJumlah(tx.amount, it.asing.jumlahAsal); if (k) o.kurs = k; }
      const otomatis = it.asing ? catatanLangganan(it.asing, o.kurs ?? null) : it.catatan;
      if ((tx.note ?? '') !== otomatis) o.catatan = tx.note ?? '';
    }
    if (o || sebelumnya) {
      setIsian((s) => {
        const n = { ...s };
        if (sebelumnya) delete n[sebelumnya.kunci];
        if (o) n[it.kunci] = o;
        return n;
      });
    }
    setFokus(kolom);
    setTerbuka(it.kunci);
  };

  const tutup = (it: Item) => {
    if (it.tertaut) lupakan(it.kunci);   // batal ubah → buang ketikan
    setTerbuka('');
  };

  const simpanUbah = async (it: Item) => {
    if (!it.tertaut || sibuk) return;
    const v = nilai(it);
    if (!v.kategori) { toast.gagal('Kategori wajib dipilih.'); return; }
    if (!(v.jumlah > 0)) { toast.gagal('Jumlah harus lebih besar dari nol.'); return; }
    setSibuk(it.kunci);
    try {
      await ubahTransaksi(it.tertaut.id, isianTx(v));
      toast.sukses('Diubah.');
      lupakan(it.kunci);
      setTerbuka('');
      onBerubah();
    } catch (e: unknown) {
      toast.gagal(e instanceof Error ? e.message : 'Gagal mengubah.');
    }
    setSibuk('');
  };

  const samakan = async (it: Item) => {
    const tx = it.tertaut;
    if (!tx || it.nilaiSumber == null || sibuk) return;
    setSibuk(it.kunci);
    try {
      await ubahTransaksi(tx.id, {
        occurred_on: tx.occurred_on, kind: 'out', category_id: tx.category_id, account_id: tx.account_id,
        amount: it.nilaiSumber, note: tx.note ?? '',
      });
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
  // "Dari sumber": Rupiah Payroll/Vault; valuta asing dihitung dengan kurs (yang tercatat: jumlah dicatat).
  const rpSumber = (it: Item) => it.asing
    ? (it.tertaut ? it.tertaut.amount : rupiahDariKurs(it.asing.jumlahAsal, nilai(it).kurs) ?? 0)
    : (it.nilaiSumber ?? 0);
  const totalSumber = items.reduce((a, it) => a + rpSumber(it), 0);
  const totalTercatat = items.reduce((a, it) => a + (it.tertaut?.amount ?? 0), 0);
  const adaUsd = items.some((it) => it.asing?.jenis === 'USD');

  const tombolKeyboard = (it: Item) => (e: KeyboardEvent) => {
    if (e.key === 'Enter') { e.preventDefault(); if (it.tertaut) simpanUbah(it); else catatSatu(it); }
    if (e.key === 'Escape') { e.preventDefault(); tutup(it); }
  };
  // Sel teks pada pos yang sudah tercatat: klik untuk mengubah, fokus ke kolom itu.
  const selKlik = (it: Item, kolom: Kolom) => (bisaTulis
    ? { onClick: () => buka(it, kolom), title: 'Klik untuk mengubah', className: 'cursor-pointer hover:bg-white/[0.04]' }
    : { className: '' });

  return (
    <section className="mb-7" data-sumber-rutin>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Gaji & langganan</h2>
          <p className="mt-1 text-[12.5px] text-gray-500">
            Diambil dari Payroll dan Corporate Vault untuk {periodLabel(periode)}. Semua kolom bisa diisi atau diubah manual —
            klik nama pengeluaran untuk keterangan &amp; kategori.
          </p>
        </div>
        {bisaTulis && (adaUsd || belum.length > 0) && (
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {adaUsd && (
              <label className="inline-flex items-center gap-2 text-[12px] font-semibold text-gray-400"
                title={`Dipakai untuk semua langganan dolar yang kursnya belum diisi per baris. Bawaan dari Pengaturan: ${angka(kursUsd) || '—'}. Tidak mengubah Pengaturan.`}>
                Kurs USD
                <span className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 text-[12px] text-gray-500">Rp</span>
                  <input type="text" inputMode="numeric" value={angka(kursUmum)} placeholder="0" data-kurs-umum
                    onChange={(e) => setKursUmum(digits(e.target.value))} aria-label="Kurs USD ke Rupiah untuk bulan ini"
                    className={`${KELAS_DASAR} w-[7.5rem] pl-7 text-right tabular-nums`} />
                </span>
              </label>
            )}
            {belum.length > 0 && (
              <button type="button" onClick={catatSemua} disabled={!!sibuk || siapCatat.length === 0} data-catat-semua
                className="rounded-lg bg-primer px-3.5 py-2 text-[12.5px] font-bold text-white transition-colors hover:bg-primer-terang disabled:opacity-50">
                {sibuk === '*' ? 'Mencatat…' : `Catat semua (${siapCatat.length})`}
              </button>
            )}
          </div>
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
        <table className="tabel-baris-rapi w-full min-w-[980px] text-left text-[13px] text-gray-300">
          <thead className="bg-kartu-hover text-[11px] uppercase tracking-wider text-gray-400">
            <tr>
              <th className="min-w-[15rem] rounded-tl-xl px-4 py-3 font-semibold">Pengeluaran</th>
              <th className="px-4 py-3 text-right font-semibold">Dari sumber</th>
              <th className="w-[8rem] px-3 py-3 text-right font-semibold">Kurs (Rp)</th>
              <th className="px-3 py-3 font-semibold">Tanggal</th>
              <th className="px-3 py-3 font-semibold">Akun</th>
              <th className="px-3 py-3 text-right font-semibold">Dicatat (Rp)</th>
              <th className="rounded-tr-xl px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {payroll.ok && !payroll.data && (
              <tr data-sumber-kosong="payroll">
                <td colSpan={7} className="px-4 py-3 text-[12.5px] text-gray-500">
                  Belum ada periode Payroll untuk {periodLabel(periode)}.{' '}
                  <Link href="/admin/payroll" className="font-semibold text-tint hover:underline">Buka Payroll</Link>
                </td>
              </tr>
            )}
            {items.map((it) => {
              const tx = it.tertaut;
              const v = nilai(it);
              // Valuta asing tidak dibandingkan: Rupiah-nya bergantung kurs saat membayar.
              const beda = !!tx && !it.asing && it.nilaiSumber != null && Math.round(tx.amount) !== Math.round(it.nilaiSumber);
              const status = tx ? (beda ? 'beda' : 'tercatat') : 'belum';
              const dibuka = terbuka === it.kunci;
              const pakaiIsian = bisaTulis && (!tx || dibuka);     // tampilkan kolom isian
              const onKey = tombolKeyboard(it);
              const af = (k: Kolom) => dibuka && fokus === k;
              const namaKat = tx && !dibuka ? tx.category_name : (kategori.find((k) => k.id === v.kategori)?.name ?? '');
              const kursTx = tx && it.asing ? kursDariJumlah(tx.amount, it.asing.jumlahAsal) : null;
              return (
                <tr key={it.kunci} data-sumber-baris={it.kunci} data-sumber-jenis={it.jenis} data-sumber-status={status}
                  data-sumber-terbuka={dibuka ? '' : undefined} className={tx && !dibuka ? '' : 'align-top'}>
                  <td className={`min-w-[15rem] px-4 py-3 ${bisaTulis && !dibuka ? 'cursor-pointer hover:bg-white/[0.04]' : ''}`}
                    onClick={bisaTulis && !dibuka ? () => buka(it, 'catatan') : undefined}>
                    {bisaTulis ? (
                      <button type="button" data-sumber-detail aria-expanded={dibuka}
                        aria-label={`${dibuka ? 'Tutup' : 'Ubah'} keterangan & kategori ${it.judul}`}
                        onClick={(e) => { e.stopPropagation(); if (dibuka) tutup(it); else buka(it, 'catatan'); }}
                        className="inline-flex items-center gap-1.5 text-left font-semibold text-gray-200 hover:text-white">
                        {it.judul}
                        <Pencil size={11} className="shrink-0 text-gray-500" aria-hidden />
                      </button>
                    ) : (
                      <p className="font-semibold text-gray-200">{it.judul}</p>
                    )}
                    <p className="text-[11.5px] text-gray-500">
                      {it.sub}{' · '}
                      {namaKat
                        ? <span data-sumber-nama-kategori>{namaKat}</span>
                        : <span className="font-semibold text-amber-300/90">kategori belum dipilih</span>}
                    </p>
                    {it.catatanSumber && <p className="mt-0.5 text-[11.5px] text-amber-300/90">{it.catatanSumber}</p>}
                    {dibuka && bisaTulis && (
                      <div className="mt-2 grid max-w-[22rem] gap-1.5" onClick={(e) => e.stopPropagation()}>
                        <input type="text" value={v.catatan} autoFocus={af('catatan')} onKeyDown={onKey}
                          onChange={(e) => ubah(it, { catatan: e.target.value })} placeholder="Keterangan"
                          aria-label={`Keterangan ${it.judul}`} data-sumber-catatan className={KELAS} />
                        <select value={v.kategori} onKeyDown={onKey} onChange={(e) => ubah(it, { kategori: e.target.value })}
                          aria-label={`Kategori ${it.judul}`} data-sumber-kategori className={KELAS}>
                          {!v.kategori && <option value="" className="bg-kartu">Pilih kategori…</option>}
                          {kategoriKeluar.map((k) => <option key={k.id} value={k.id} className="bg-kartu">{k.name}</option>)}
                        </select>
                        <p className="text-[11px] text-gray-500">Enter untuk {tx ? 'menyimpan' : 'mencatat'}, Esc untuk {tx ? 'batal' : 'menutup'}.</p>
                      </div>
                    )}
                  </td>

                  <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums text-gray-400" data-sumber-asal>
                    {it.teksSumber}
                    {it.asing && v.kurs && !tx && (
                      <p className="text-[11.5px] text-gray-500">= {rp(rupiahDariKurs(it.asing.jumlahAsal, v.kurs) ?? 0)}</p>
                    )}
                  </td>

                  {/* Kurs: hanya untuk valuta asing; diisi per baris, bawaan USD dari "Kurs USD" di atas. */}
                  {!it.asing ? (
                    <td className="px-3 py-3 text-right text-gray-600">—</td>
                  ) : pakaiIsian ? (
                    <td className="px-3 py-2">
                      <input type="text" inputMode="numeric" value={angka(v.kurs)} autoFocus={af('kurs')} onKeyDown={onKey}
                        placeholder={it.asing.jenis === 'USD' ? 'kurs $' : `kurs ${it.asing.mataUang}`}
                        onChange={(e) => ubahKurs(it, digits(e.target.value))}
                        title={`Rupiah per 1 ${it.asing.jenis === 'USD' ? 'USD' : it.asing.mataUang}`}
                        aria-label={`Kurs ${it.judul}`} data-sumber-kurs className={`${KELAS_DASAR} w-[6.5rem] text-right tabular-nums`} />
                    </td>
                  ) : tx ? (
                    <td {...selKlik(it, 'kurs')} className={`px-3 py-3 text-right whitespace-nowrap tabular-nums text-gray-500 ${selKlik(it, 'kurs').className}`}
                      data-sumber-kurs-teks>
                      {kursTx ? kursTx.toLocaleString('id-ID') : '—'}
                    </td>
                  ) : (
                    <td className="px-3 py-3 text-right tabular-nums text-gray-500" data-sumber-kurs-teks>{v.kurs ? v.kurs.toLocaleString('id-ID') : '—'}</td>
                  )}

                  {pakaiIsian ? (
                    <>
                      <td className="px-3 py-2">
                        <input type="date" value={v.tanggal} autoFocus={af('tanggal')} onKeyDown={onKey}
                          onChange={(e) => ubah(it, { tanggal: e.target.value })}
                          aria-label={`Tanggal ${it.judul}`} data-sumber-tanggal className={`${KELAS} min-w-[8.5rem]`} />
                      </td>
                      <td className="px-3 py-2">
                        <select value={v.akun} autoFocus={af('akun')} onKeyDown={onKey} onChange={(e) => ubah(it, { akun: e.target.value })}
                          aria-label={`Akun ${it.judul}`} data-sumber-akun className={`${KELAS} min-w-[7rem]`}>
                          {!v.akun && <option value="" className="bg-kartu">Pilih akun…</option>}
                          {akun.map((a) => <option key={a.id} value={a.id} className="bg-kartu">{a.name}</option>)}
                        </select>
                      </td>
                      <td className="px-3 py-2">
                        <input type="text" inputMode="numeric" placeholder="0" value={angka(v.jumlah)} autoFocus={af('jumlah')}
                          onChange={(e) => ubah(it, { jumlah: digits(e.target.value) })} onKeyDown={onKey}
                          aria-label={`Jumlah ${it.judul}`} data-sumber-jumlah className={`${KELAS} min-w-[7.5rem] text-right tabular-nums`} />
                      </td>
                    </>
                  ) : tx ? (
                    <>
                      <td {...selKlik(it, 'tanggal')} className={`px-3 py-3 whitespace-nowrap text-gray-500 ${selKlik(it, 'tanggal').className}`} data-sumber-sel="tanggal">
                        {formatDate(tx.occurred_on)}
                      </td>
                      <td {...selKlik(it, 'akun')} className={`px-3 py-3 text-gray-500 ${selKlik(it, 'akun').className}`} data-sumber-sel="akun">
                        {tx.account_name}
                      </td>
                      <td {...selKlik(it, 'jumlah')} className={`px-3 py-3 text-right font-semibold whitespace-nowrap text-red-400 tabular-nums ${selKlik(it, 'jumlah').className}`} data-sumber-sel="jumlah">
                        {'\u2212'}{rp(tx.amount)}
                        {beda && <p className="text-[11px] font-semibold text-amber-300">Beda dari sumber</p>}
                      </td>
                    </>
                  ) : (
                    <td colSpan={3} className="px-3 py-3 text-[12.5px] text-gray-500">Belum dicatat</td>
                  )}

                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {!bisaTulis ? (
                      tx ? <span className="rounded-full bg-green-500/10 px-2 py-0.5 text-[11px] font-semibold text-green-400">Tercatat</span> : null
                    ) : tx && dibuka ? (
                      <div className="inline-flex items-center gap-1">
                        <button type="button" onClick={() => simpanUbah(it)} disabled={!!sibuk} aria-label="Simpan" data-sumber-simpan
                          className="rounded-md bg-primer p-1.5 text-white hover:bg-primer-terang disabled:opacity-50"><Check size={14} /></button>
                        <button type="button" onClick={() => tutup(it)} aria-label="Batal" data-sumber-batal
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
                        <button type="button" data-sumber-ubah aria-label={`Ubah ${it.judul}`} onClick={() => buka(it, 'jumlah')}
                          className="rounded-md p-1.5 text-gray-500 hover:bg-white/5 hover:text-white"><Pencil size={14} /></button>
                      </div>
                    ) : (
                      <button type="button" onClick={() => catatSatu(it)} disabled={!!sibuk} data-sumber-catat
                        title={v.kategori ? 'Catat ke buku sebagai pengeluaran' : 'Pilih kategorinya dulu'}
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
                <td colSpan={7} className="px-4 py-3 text-[12.5px] text-gray-500">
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
