// src/components/keuangan/pendapatan/PilihBulan.tsx
// Pemilih bulan khusus halaman Pendapatan, berukuran tetap: label bulan selebar nama bulan
// terpanjang dan tombol "Bulan ini" selalu memakan tempat (tak terlihat bila sudah di bulan ini),
// sehingga tombol ‹ › dan "Catat pendapatan" tidak bergeser saat bulan diganti.
// Komponen bersama PemilihPeriode (Ringkasan, Anggaran, Laporan) sengaja tidak diubah.
'use client';

import { periodLabel, shiftPeriod, toPeriod, todayISO } from '@/lib/keuangan/format';

type Props = { periode: string; onUbah: (p: string) => void };

export default function PilihBulan({ periode, onUbah }: Props) {
  const bulanIni = toPeriod(todayISO());
  const diBulanIni = periode === bulanIni;

  return (
    <div className="flex items-center gap-2" data-pilih-bulan>
      <div className="flex items-center rounded-lg border border-white/10 bg-input">
        <button type="button" onClick={() => onUbah(shiftPeriod(periode, -1))} aria-label="Bulan sebelumnya"
          className="px-3 py-2 text-gray-400 transition-colors hover:text-white">
          &lsaquo;
        </button>
        <span className="w-36 whitespace-nowrap text-center text-[13px] font-semibold text-white" aria-live="polite" data-label-bulan>
          {periodLabel(periode)}
        </span>
        <button type="button" onClick={() => onUbah(shiftPeriod(periode, 1))} aria-label="Bulan berikutnya"
          className="px-3 py-2 text-gray-400 transition-colors hover:text-white">
          &rsaquo;
        </button>
      </div>

      <button type="button" onClick={() => onUbah(bulanIni)} disabled={diBulanIni} aria-hidden={diBulanIni} tabIndex={diBulanIni ? -1 : 0}
        data-bulan-ini
        className={`rounded-lg border border-white/10 px-3 py-2 text-[12px] font-semibold text-gray-400 transition-colors hover:bg-white/[0.06] hover:text-white ${diBulanIni ? 'invisible' : ''}`}>
        Bulan ini
      </button>
    </div>
  );
}
