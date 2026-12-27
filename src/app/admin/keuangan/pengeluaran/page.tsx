// src/app/admin/keuangan/pengeluaran/page.tsx
// Tab Pengeluaran (pengganti Anggaran): gaji dari Payroll & langganan dari Corporate Vault yang bisa
// dicatat ke buku, daftar pengeluaran bulan ini yang bisa diubah/ditambah langsung di tabel,
// dan "Salin dari bulan lalu" di pojok kanan atas.
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Copy } from 'lucide-react';
import LoadingLogo from '@/components/LoadingLogo';
import KartuKpi from '@/components/keuangan/KartuKpi';
import TabelTransaksi from '@/components/keuangan/TabelTransaksi';
import PilihBulan from '@/components/keuangan/pendapatan/PilihBulan';
import SalinBulanLalu from '@/components/keuangan/pengeluaran/SalinBulanLalu';
import SumberRutin from '@/components/keuangan/pengeluaran/SumberRutin';
import { ambilAkun, ambilKategori, totalDari, transaksiBulan } from '@/lib/keuangan/data';
import { periodLabel, shiftPeriod, toPeriod, todayISO } from '@/lib/keuangan/format';
import { useKeuangan } from '@/lib/keuangan/konteks';
import { kursBawaan } from '@/lib/keuangan/pendapatanData';
import { ambilLangganan, ambilPayrollBulan, type Hasil } from '@/lib/keuangan/pengeluaranData';
import type { Langganan, PayrollBulan } from '@/lib/keuangan/pengeluaran';
import type { Akun, BarisTransaksi, Kategori } from '@/lib/keuangan/tipe';

export default function KeuanganPengeluaranPage() {
  const { bisaTulis, peran } = useKeuangan();
  const [periode, setPeriode] = useState(toPeriod(todayISO()));

  const [kategori, setKategori] = useState<Kategori[]>([]);
  const [akun, setAkun] = useState<Akun[]>([]);
  const [langganan, setLangganan] = useState<Hasil<Langganan[]>>({ ok: true, data: [] });
  const [kursUsd, setKursUsd] = useState(16000);
  const [baris, setBaris] = useState<BarisTransaksi[]>([]);
  const [barisLalu, setBarisLalu] = useState<BarisTransaksi[]>([]);
  const [payroll, setPayroll] = useState<Hasil<PayrollBulan | null>>({ ok: true, data: null });

  const [memuatMaster, setMemuatMaster] = useState(true);
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState('');
  const [salinBuka, setSalinBuka] = useState(false);

  // Master: kategori, akun, langganan Vault & kurs — sekali saat halaman dibuka.
  useEffect(() => {
    let hidup = true;
    (async () => {
      try {
        const [k, a, l, kurs] = await Promise.all([ambilKategori(), ambilAkun(), ambilLangganan(), kursBawaan()]);
        if (!hidup) return;
        setKategori(k); setAkun(a); setLangganan(l); setKursUsd(kurs);
      } catch (e: unknown) {
        if (hidup) setGalat(e instanceof Error ? e.message : String(e));
      } finally {
        if (hidup) setMemuatMaster(false);
      }
    })();
    return () => { hidup = false; };
  }, []);

  // Per bulan: transaksi bulan ini & bulan lalu, periode Payroll.
  // diam = muat ulang tanpa layar memuat (setelah mencatat/mengubah langsung di tabel).
  const muat = useCallback(async (diam = false) => {
    if (!diam) setMemuat(true);
    try {
      const [b, bl, p] = await Promise.all([
        transaksiBulan(periode), transaksiBulan(shiftPeriod(periode, -1)), ambilPayrollBulan(periode),
      ]);
      setBaris(b); setBarisLalu(bl); setPayroll(p);
      setGalat('');
    } catch (e: unknown) {
      setGalat(e instanceof Error ? e.message : String(e));
    }
    setMemuat(false);
  }, [periode]);

  useEffect(() => { muat(); }, [muat]);
  const muatDiam = useCallback(() => { void muat(true); }, [muat]);

  const keluar = useMemo(() => baris.filter((b) => b.kind === 'out'), [baris]);
  const kategoriKeluar = useMemo(() => kategori.filter((k) => k.kind === 'out'), [kategori]);
  const tKini = totalDari(baris);
  const tLalu = totalDari(barisLalu);
  const selisih = tLalu.keluar > 0 ? Math.round(((tKini.keluar - tLalu.keluar) / tLalu.keluar) * 100) : null;

  return (
    <div data-halaman-pengeluaran>
      {/* Judul + "Salin dari bulan lalu" di pojok kanan atas; pemilih bulan di baris sendiri
          (lebarnya tetap, jadi tombol & isi tidak bergeser saat bulan diganti). */}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-white">Pengeluaran</h1>
          <p className="mt-1 text-sm text-gray-400">
            Gaji, langganan, dan biaya operasional per bulan. Klik kolom mana pun di tabel untuk mengubahnya.
          </p>
        </div>
        {bisaTulis && (
          <button type="button" onClick={() => setSalinBuka(true)} disabled={memuat || memuatMaster} data-salin-buka
            title={`Salin pengeluaran ${periodLabel(shiftPeriod(periode, -1))} ke ${periodLabel(periode)}`}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-[12.5px] font-semibold text-gray-300 transition-colors hover:bg-white/[0.06] hover:text-white disabled:opacity-50">
            <Copy size={14} /> Salin dari bulan lalu
          </button>
        )}
      </div>
      <div className="mb-6">
        <PilihBulan periode={periode} onUbah={setPeriode} />
      </div>

      {galat && (
        <div className="mb-4 rounded-xl border border-red-500/25 bg-red-500/10 p-4">
          <p className="text-[13px] text-red-200">{galat}</p>
        </div>
      )}

      {memuat || memuatMaster ? (
        <div className="flex min-h-[30vh] items-center justify-center">
          <LoadingLogo size={40} text="Memuat pengeluaran" />
        </div>
      ) : (
        <>
          <div className="mb-7 grid grid-cols-1 gap-3 sm:grid-cols-3" data-ringkas-pengeluaran>
            <KartuKpi label={`Pengeluaran ${periodLabel(periode)}`} nilai={tKini.keluar} warna="keluar"
              kaki={`${keluar.length} transaksi`} />
            <KartuKpi label={`Bulan lalu (${periodLabel(shiftPeriod(periode, -1))})`} nilai={tLalu.keluar}
              kaki={selisih == null ? '—' : selisih === 0 ? 'sama dengan bulan lalu' : `${selisih > 0 ? 'naik' : 'turun'} ${Math.abs(selisih)}% bulan ini`} />
            <KartuKpi label="Selisih bulan ini" nilai={tKini.bersih} warna={tKini.bersih >= 0 ? 'masuk' : 'keluar'}
              kaki="pemasukan dikurangi pengeluaran" />
          </div>

          <SumberRutin
            key={periode}
            periode={periode}
            hariIni={todayISO()}
            baris={baris}
            barisLalu={barisLalu}
            kategori={kategori}
            akun={akun}
            payroll={payroll}
            langganan={langganan}
            kursUsd={kursUsd}
            bisaTulis={bisaTulis}
            onBerubah={muatDiam}
          />

          <section>
            <h2 className="mb-3 text-[11px] font-bold uppercase tracking-wider text-gray-500">
              Daftar pengeluaran {periodLabel(periode)}
            </h2>
            <TabelTransaksi
              baris={keluar}
              bisaTulis={bisaTulis}
              onBerubah={muatDiam}
              kategori={kategoriKeluar}
              akun={akun}
              jenisTetap="out"
              periodeTambah={periode}
              bolehHapusImpor={peran === 'admin'}
              kosongJudul="Belum ada pengeluaran"
              kosongTeks={`Belum ada pengeluaran di ${periodLabel(periode)}. Catat dari bagian Gaji & langganan, salin dari bulan lalu, atau tambah langsung.`}
            />
          </section>
        </>
      )}

      {salinBuka && (
        <SalinBulanLalu
          periode={periode}
          barisLalu={barisLalu}
          barisKini={baris}
          kategori={kategori}
          onTutup={() => setSalinBuka(false)}
          onTersalin={() => { setSalinBuka(false); muatDiam(); }}
        />
      )}
    </div>
  );
}
