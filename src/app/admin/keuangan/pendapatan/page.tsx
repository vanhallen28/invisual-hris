// src/app/admin/keuangan/pendapatan/page.tsx
//
// Pendapatan InVisual per bulan, dipilah ke Marketplace/Produk dan Service.
// Diisi manual (sumber, akun/produk atau klien); setiap isian langsung menjadi
// transaksi pemasukan di buku Keuangan, rinciannya di finance.income_details.
// (Estimasi otomatis dari template Approved Daily Task dilepas dulu atas
// permintaan pemilik, 16 Des 2026 — datanya tetap utuh di database.)
'use client';

import { useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import LoadingLogo from '@/components/LoadingLogo';
import { useToast } from '@/components/Toast';
import FormPendapatan, { type ModeForm } from '@/components/keuangan/pendapatan/FormPendapatan';
import RingkasanPendapatan from '@/components/keuangan/pendapatan/RingkasanPendapatan';
import TabelPendapatan from '@/components/keuangan/pendapatan/TabelPendapatan';
import BelumDipilah from '@/components/keuangan/pendapatan/BelumDipilah';
import PilihBulan from '@/components/keuangan/pendapatan/PilihBulan';
import { ambilAkun, ambilKategori, hapusTransaksi } from '@/lib/keuangan/data';
import { formatDate, periodLabel, rp, toPeriod, todayISO } from '@/lib/keuangan/format';
import { useKeuangan } from '@/lib/keuangan/konteks';
import {
  isianDariBaris, isianDariInduk, kategoriBawaan, ringkasPendapatan, saranAkun, tebakDariTransaksi,
  type BarisPendapatan, type IsianPendapatan, type Jalur,
} from '@/lib/keuangan/pendapatan';
import { PESAN_BELUM_AKTIF, kursBawaan, muatPendapatan, penggunaanAkun, sumberTerpakai } from '@/lib/keuangan/pendapatanData';
import type { Akun, Kategori } from '@/lib/keuangan/tipe';

type Form = { isian: IsianPendapatan; mode: ModeForm; catatanLama?: string };

export default function PendapatanPage() {
  const { bisaTulis } = useKeuangan();
  const toast = useToast();

  const [periode, setPeriode] = useState(toPeriod(todayISO()));
  const [kategori, setKategori] = useState<Kategori[]>([]);
  const [akun, setAkun] = useState<Akun[]>([]);
  const [pakaiAkun, setPakaiAkun] = useState<Record<string, number>>({});
  const [kurs, setKurs] = useState(16000);
  const [terpakai, setTerpakai] = useState<{ jalur: string; sumber: string }[]>([]);
  const [memuatMaster, setMemuatMaster] = useState(true);

  const [data, setData] = useState<{ siap: boolean; baris: BarisPendapatan[] } | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState('');
  const [form, setForm] = useState<Form | null>(null);
  const [sedangHapus, setSedangHapus] = useState('');

  useEffect(() => {
    let hidup = true;
    (async () => {
      try {
        const [k, a, kr, t, pa] = await Promise.all([ambilKategori(), ambilAkun(), kursBawaan(), sumberTerpakai(), penggunaanAkun()]);
        if (!hidup) return;
        setKategori(k); setAkun(a); setKurs(kr); setTerpakai(t); setPakaiAkun(pa);
      } catch (e: unknown) {
        if (hidup) setGalat(e instanceof Error ? e.message : String(e));
      } finally {
        if (hidup) setMemuatMaster(false);
      }
    })();
    return () => { hidup = false; };
  }, []);

  // Dimuat ulang setiap bulan berganti atau `versi` dinaikkan (setelah simpan/hapus).
  // Jawaban lama yang datang terlambat diabaikan (flag `hidup`).
  const [versi, setVersi] = useState(0);
  useEffect(() => {
    let hidup = true;
    muatPendapatan(periode)
      .then((d) => { if (hidup) { setData(d); setGalat(''); } })
      .catch((e: unknown) => { if (hidup) setGalat(e instanceof Error ? e.message : String(e)); })
      .finally(() => { if (hidup) setMemuat(false); });
    return () => { hidup = false; };
  }, [periode, versi]);

  const gantiPeriode = (p: string) => { if (p === periode) return; setMemuat(true); setPeriode(p); };
  const muatUlang = () => { setMemuat(true); setVersi((v) => v + 1); };

  const baris = useMemo(() => data?.baris ?? [], [data]);
  const ringkas = useMemo(() => ringkasPendapatan(baris), [baris]);
  const daftarAkun = useMemo(() => saranAkun(akun, pakaiAkun), [akun, pakaiAkun]);
  const siap = !!data?.siap;
  const bolehIsi = bisaTulis && siap && kategori.some((k) => k.kind === 'in');

  // "Masuk ke" bawaan: akun yang paling sering menerima pemasukan (di produksi: Bank).
  const akunBawaan = () => daftarAkun[0] ?? '';
  const tanggalBawaan = () => {
    const hariIni = todayISO();
    return toPeriod(hariIni) === periode ? hariIni : `${periode}-01`;
  };

  const bukaBaru = (jalur: Jalur) => setForm({
    mode: 'baru',
    isian: {
      id: null, tanggal: tanggalBawaan(), jalur, sumber: '', akunProduk: '', klien: '', pembayaran: '',
      mataUang: 'IDR', jumlah: 0, kurs, kategoriId: kategoriBawaan(jalur, kategori), akunNama: akunBawaan(), keterangan: '',
    },
  });
  const bukaUbah = (b: BarisPendapatan) => {
    const isian = isianDariBaris(b, kurs);
    if (isian) setForm({ mode: 'ubah', isian });
  };
  const bukaPilah = (b: BarisPendapatan) => setForm({ mode: 'pilah', isian: tebakDariTransaksi(b, kategori, kurs), catatanLama: b.note || undefined });

  const tersimpan = () => {
    setForm(null);
    muatUlang();
    sumberTerpakai().then(setTerpakai);
    // Akun "Masuk ke" yang baru diketik ikut jadi saran berikutnya.
    Promise.all([ambilAkun(), penggunaanAkun()]).then(([a, pa]) => { setAkun(a); setPakaiAkun(pa); }).catch(() => {});
  };

  // Baris yang ditambah langsung di tabel: muat ulang angka, saran sumber & akun; baris isian tetap terbuka.
  const barisTersimpan = () => {
    muatUlang();
    sumberTerpakai().then(setTerpakai);
    Promise.all([ambilAkun(), penggunaanAkun()]).then(([a, pa]) => { setAkun(a); setPakaiAkun(pa); }).catch(() => {});
  };

  const hapus = async (b: BarisPendapatan) => {
    const ya = await toast.konfirmasi(
      `Hapus pendapatan ${b.note || ''} ${rp(b.amount)} (${formatDate(b.occurred_on)})? Transaksinya juga hilang dari buku Keuangan.`,
      { labelYa: 'Hapus', labelTidak: 'Batal' },
    );
    if (!ya) return;
    setSedangHapus(b.id);
    try {
      await hapusTransaksi(b.id);
      toast.sukses('Pendapatan dihapus.');
      muatUlang();
    } catch (e: unknown) {
      toast.gagal(e instanceof Error ? e.message : 'Gagal menghapus.');
    }
    setSedangHapus('');
  };

  const perJalur = (j: Jalur) => baris.filter((b) => b.rincian?.jalur === j);
  const belum = baris.filter((b) => !b.rincian);

  return (
    <div className="flex flex-col gap-5">
      {/* Judul di barisnya sendiri; bilah alat di bawahnya berukuran tetap (pemilih bulan kiri, tombol kanan)
          supaya tidak ada yang melompat saat bulan diganti. */}
      <div className="flex flex-col gap-4">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-white">Pendapatan</h1>
          <p className="mt-1 max-w-2xl text-sm text-gray-400">
            Pemasukan InVisual dari Marketplace/Produk dan Service. Setiap isian langsung tercatat sebagai transaksi pemasukan di buku Keuangan.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2" data-bilah-alat>
          <PilihBulan periode={periode} onUbah={gantiPeriode} />
          {bolehIsi && (
            <button type="button" onClick={() => bukaBaru('marketplace')} data-catat-pendapatan
              className="inline-flex items-center gap-1.5 rounded-lg bg-primer px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-primer-terang">
              <Plus size={15} /> Catat pendapatan
            </button>
          )}
        </div>
      </div>

      {data && !data.siap && (
        <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-4" data-belum-aktif>
          <p className="text-[13px] text-amber-200">{PESAN_BELUM_AKTIF}</p>
        </div>
      )}
      {galat && (
        <div className="rounded-xl border border-red-500/25 bg-red-500/10 p-4">
          <p className="text-[13px] text-red-200">{galat}</p>
        </div>
      )}

      {memuatMaster || (memuat && !data) ? (
        <div className="flex min-h-[40vh] items-center justify-center">
          <LoadingLogo size={44} text="Memuat pendapatan" />
        </div>
      ) : data ? (
        <div className={`flex flex-col gap-6 transition-opacity ${memuat ? 'opacity-60' : ''}`} aria-busy={memuat}>
          <RingkasanPendapatan r={ringkas} periode={periode} />
          <BelumDipilah baris={belum} bisaPilah={bisaTulis && siap} onPilah={bukaPilah} />
          {(['marketplace', 'service'] as const).map((j) => (
            <TabelPendapatan key={j} jalur={j} baris={perJalur(j)} bisaTulis={bolehIsi} sedangHapus={sedangHapus}
              onTambah={() => bukaBaru(j)} onUbah={bukaUbah} onHapus={hapus}
              buatBaris={(induk) => isianDariInduk(induk, tanggalBawaan(), kurs, kategori)}
              akun={akun} saranAkun={daftarAkun} terpakai={terpakai} onBarisTersimpan={barisTersimpan} />
          ))}
          {!bisaTulis && (
            <p className="text-center text-[12.5px] text-gray-500">Peran Anda hanya bisa melihat, jadi tombol pencatatan disembunyikan.</p>
          )}
          <p className="sr-only" aria-live="polite">{memuat ? `Memuat ${periodLabel(periode)}` : ''}</p>
        </div>
      ) : null}

      {form && (
        <FormPendapatan awal={form.isian} mode={form.mode} catatanLama={form.catatanLama}
          kategori={kategori} akun={akun} saranAkun={daftarAkun} terpakai={terpakai}
          onTutup={() => setForm(null)} onTersimpan={tersimpan} />
      )}
    </div>
  );
}
