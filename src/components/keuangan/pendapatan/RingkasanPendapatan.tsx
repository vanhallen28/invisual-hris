// src/components/keuangan/pendapatan/RingkasanPendapatan.tsx
// Total bulan ini + porsi Marketplace/Produk vs Service + rincian per sumber.
'use client';

import { periodLabel, rp } from '@/lib/keuangan/format';
import { LABEL_JALUR, type Kelompok, type RingkasanPendapatan as Ringkasan } from '@/lib/keuangan/pendapatan';

const WARNA = {
  marketplace: { bar: 'bg-blue-400', teks: 'text-blue-300', titik: 'bg-blue-400' },
  service: { bar: 'bg-emerald-400', teks: 'text-emerald-300', titik: 'bg-emerald-400' },
  lain: { bar: 'bg-gray-500', teks: 'text-gray-400', titik: 'bg-gray-500' },
} as const;

const persen = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 100) : 0);

function KartuJalur({ jalur, k, kaki, kosong }: { jalur: 'marketplace' | 'service'; k: Kelompok; kaki: string; kosong: string }) {
  const maks = k.perSumber[0]?.total || 1;
  return (
    <div className="relative overflow-hidden rounded-xl border border-white/10 bg-white/[0.03] p-5 kartu-glow" data-kelompok={jalur}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-gray-500">
            <span aria-hidden className={`h-2 w-2 rounded-full ${WARNA[jalur].titik}`} />
            {LABEL_JALUR[jalur]}
          </p>
          <p className={`mt-1.5 text-2xl font-black ${WARNA[jalur].teks}`}>{rp(k.total)}</p>
          <p className="mt-0.5 text-[12px] text-gray-500">{kaki}</p>
        </div>
      </div>
      {k.perSumber.length === 0 ? (
        <p className="mt-4 text-[13px] text-gray-500">{kosong}</p>
      ) : (
        <ul className="mt-4 flex flex-col gap-2.5" aria-label={`Per sumber ${LABEL_JALUR[jalur]}`}>
          {k.perSumber.map((s) => (
            <li key={s.sumber} data-sumber={s.sumber}>
              <div className="mb-1 flex items-baseline justify-between gap-3 text-[13px]">
                <span className="min-w-0 truncate font-medium text-gray-200">
                  {s.sumber} <span className="text-[11.5px] font-normal text-gray-500">· {s.jumlah}×</span>
                </span>
                <span className="shrink-0 text-gray-400 tabular-nums">{rp(s.total)}</span>
              </div>
              <div className="h-[6px] overflow-hidden rounded-full bg-white/[0.06]">
                <div className={`h-full rounded-full ${WARNA[jalur].bar}`} style={{ width: `${Math.max(2, (s.total / maks) * 100)}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function RingkasanPendapatan({ r, periode }: { r: Ringkasan; periode: string }) {
  const bagian = [
    { kunci: 'marketplace' as const, label: LABEL_JALUR.marketplace, nilai: r.marketplace.total },
    { kunci: 'service' as const, label: LABEL_JALUR.service, nilai: r.service.total },
    { kunci: 'lain' as const, label: 'Belum dipilah / lainnya', nilai: r.lain.total },
  ].filter((b) => b.nilai > 0);

  return (
    <div className="flex flex-col gap-4" data-ringkasan>
      <div className="relative overflow-hidden rounded-xl border border-white/10 bg-white/[0.03] p-5 kartu-glow">
        <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Total pendapatan {periodLabel(periode)}</p>
        <p className="mt-1.5 text-3xl font-black text-white tabular-nums" data-total>{rp(r.total)}</p>
        {r.total > 0 ? (
          <>
            <div className="mt-4 flex h-3 w-full overflow-hidden rounded-full bg-white/[0.06]" role="img"
              aria-label={bagian.map((b) => `${b.label} ${persen(b.nilai, r.total)}%`).join(', ')}>
              {bagian.map((b) => (
                <div key={b.kunci} className={`h-full ${WARNA[b.kunci].bar}`} style={{ width: `${(b.nilai / r.total) * 100}%` }} />
              ))}
            </div>
            <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[12.5px]">
              {bagian.map((b) => (
                <li key={b.kunci} className="flex items-center gap-2 text-gray-400">
                  <span aria-hidden className={`h-2 w-2 rounded-full ${WARNA[b.kunci].titik}`} />
                  {b.label} <span className="font-semibold text-gray-200 tabular-nums">{persen(b.nilai, r.total)}%</span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="mt-2 text-[13px] text-gray-500">Belum ada pemasukan di bulan ini.</p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <KartuJalur jalur="marketplace" k={r.marketplace}
          kaki={`${r.marketplace.jumlah} pemasukan · ${r.marketplace.perSumber.length} sumber`}
          kosong="Belum ada penjualan marketplace/produk yang dicatat." />
        <KartuJalur jalur="service" k={r.service}
          kaki={`${r.service.jumlah} pemasukan · ${r.service.klien} klien`}
          kosong="Belum ada pembayaran service yang dicatat." />
      </div>
    </div>
  );
}
