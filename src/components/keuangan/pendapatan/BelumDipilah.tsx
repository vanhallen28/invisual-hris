// src/components/keuangan/pendapatan/BelumDipilah.tsx
// Pemasukan yang belum punya rincian (dicatat lewat tab Transaksi atau sebelum fitur ini ada).
'use client';

import { formatDate, rp } from '@/lib/keuangan/format';
import type { BarisPendapatan } from '@/lib/keuangan/pendapatan';

type Props = {
  baris: BarisPendapatan[];
  /** false = pendapatan.sql belum dijalankan, tombol Pilah disembunyikan. */
  bisaPilah: boolean;
  onPilah: (b: BarisPendapatan) => void;
};

export default function BelumDipilah({ baris, bisaPilah, onPilah }: Props) {
  if (!baris.length) return null;
  const total = baris.reduce((s, b) => s + b.amount, 0);

  return (
    <section className="rounded-xl border border-amber-500/25 bg-amber-500/[0.06]" data-belum-dipilah aria-labelledby="judul-belum-dipilah">
      <div className="px-4 pb-2 pt-4">
        <h2 id="judul-belum-dipilah" className="text-[14px] font-bold text-amber-300">
          {baris.length} pemasukan belum dipilah · {rp(total)}
        </h2>
        <p className="mt-1 text-[12.5px] text-gray-400">
          {bisaPilah
            ? 'Dicatat lewat tab Transaksi atau sebelum halaman ini ada. Klik Pilah untuk menandai Marketplace/Produk atau Service beserta sumbernya. Pemasukan di luar keduanya (mis. bunga bank) boleh dibiarkan.'
            : 'Pemasukan ini tetap dihitung di total. Pemilahan aktif setelah pendapatan.sql dijalankan.'}
        </p>
      </div>
      <ul className="divide-y divide-white/[0.06]">
        {baris.map((b) => (
          <li key={b.id} className="flex items-center gap-3 px-4 py-2.5" data-baris-lama={b.id}>
            <span className="hidden w-14 shrink-0 text-[12.5px] text-gray-500 sm:block">{formatDate(b.occurred_on)}</span>
            <div className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-4">
              <p className="min-w-0 text-[13.5px] text-gray-200 sm:flex-1">{b.note || <span className="text-gray-600">Tanpa catatan</span>}</p>
              <p className="text-[12px] text-gray-500"><span className="sm:hidden">{formatDate(b.occurred_on)} · </span>{b.category_name} · {b.account_name}</p>
            </div>
            <span className="shrink-0 text-right text-[13.5px] font-semibold text-green-400 tabular-nums sm:w-32">+{rp(b.amount)}</span>
            {bisaPilah && (
              <button type="button" onClick={() => onPilah(b)} data-pilah={b.id}
                className="rounded-lg border border-white/10 px-3 py-1 text-[12px] font-semibold text-gray-300 transition-colors hover:border-white/25 hover:text-white">
                Pilah
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
