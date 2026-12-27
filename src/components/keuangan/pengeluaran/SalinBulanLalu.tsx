// src/components/keuangan/pengeluaran/SalinBulanLalu.tsx
// Jendela "Salin dari bulan lalu": pengeluaran manual bulan sebelumnya disalin ke bulan
// yang sedang dibuka sebagai titik awal (tanggal digeser ke bulan ini, jumlah bisa diubah).
// Tidak menghapus apa pun; yang sudah pernah disalin tidak bisa disalin lagi.
'use client';

import { useEffect, useMemo, useState } from 'react';
import { useToast } from '@/components/Toast';
import { salinTransaksi } from '@/lib/keuangan/data';
import { digits, periodLabel, rp, shiftPeriod } from '@/lib/keuangan/format';
import { kategoriSumber, rencanaSalin, refSalin, type CalonSalin } from '@/lib/keuangan/pengeluaran';
import type { BarisTransaksi, Kategori } from '@/lib/keuangan/tipe';

type Props = {
  periode: string;
  barisLalu: BarisTransaksi[];
  barisKini: BarisTransaksi[];
  kategori: Kategori[];
  onTutup: () => void;
  onTersalin: () => void;
};

const KELAS = 'w-full min-w-0 rounded-md border border-white/10 bg-input px-2 py-1.5 text-[13px] text-white outline-none focus:border-primer disabled:opacity-50';

export default function SalinBulanLalu({ periode, barisLalu, barisKini, kategori, onTutup, onTersalin }: Props) {
  const toast = useToast();
  const lalu = shiftPeriod(periode, -1);
  const awal = useMemo(() => {
    const k = kategoriSumber(kategori);
    const otomatis = new Set([k.gaji?.id, k.langganan?.id].filter((x): x is string => !!x));
    return rencanaSalin(barisLalu, barisKini, periode, otomatis);
  }, [barisLalu, barisKini, periode, kategori]);
  // Jendela dipasang baru setiap dibuka, jadi isian awal cukup diambil sekali.
  const [calon, setCalon] = useState<CalonSalin[]>(awal);
  const [menyimpan, setMenyimpan] = useState(false);
  useEffect(() => {
    const tekan = (e: KeyboardEvent) => { if (e.key === 'Escape' && !menyimpan) onTutup(); };
    window.addEventListener('keydown', tekan);
    return () => window.removeEventListener('keydown', tekan);
  }, [menyimpan, onTutup]);

  const ubah = (i: number, patch: Partial<CalonSalin>) => setCalon((c) => c.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const dipilih = calon.filter((c) => c.terpilih && !c.sudahAda);
  const total = dipilih.reduce((a, c) => a + c.jumlah, 0);
  const semuaDipilih = calon.some((c) => !c.sudahAda) && calon.every((c) => c.sudahAda || c.terpilih);

  const salin = async () => {
    if (menyimpan || !dipilih.length) return;
    if (dipilih.some((c) => !(c.jumlah > 0))) { toast.gagal('Jumlah setiap pengeluaran yang dipilih harus lebih besar dari nol.'); return; }
    setMenyimpan(true);
    try {
      const n = await salinTransaksi(dipilih.map((c) => ({
        isian: {
          occurred_on: c.tanggal, kind: 'out', category_id: c.asal.category_id,
          account_id: c.asal.account_id, amount: c.jumlah, note: c.asal.note,
        },
        refAsal: refSalin(c.asal.id),
      })));
      toast.sukses(`${n} pengeluaran disalin ke ${periodLabel(periode)}.`);
      onTersalin();
    } catch (e: unknown) {
      toast.gagal(e instanceof Error ? e.message : 'Gagal menyalin.');
      setMenyimpan(false);
    }
  };

  // z-[130]: di atas nav bawah ponsel (z-[100]), sama dengan jendela lain di HRIS.
  return (
    <div className="fixed inset-0 z-[130] flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4" onClick={() => !menyimpan && onTutup()}>
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="judul-salin"
        data-salin-bulan-lalu
        className="flex max-h-[92vh] w-full max-w-3xl flex-col rounded-t-2xl border border-white/10 bg-kartu sm:rounded-2xl"
      >
        <div className="border-b border-white/10 p-5">
          <h3 id="judul-salin" className="text-base font-bold text-white">Salin pengeluaran dari {periodLabel(lalu)}</h3>
          <p className="mt-1 text-[12.5px] leading-relaxed text-gray-500">
            Pengeluaran manual {periodLabel(lalu)} disalin ke {periodLabel(periode)} sebagai titik awal — tanggal digeser ke bulan ini,
            jumlah bisa diubah. Tidak ada yang dihapus. Gaji & langganan dicatat dari bagian Gaji & langganan.
          </p>
        </div>

        <div className="min-h-0 flex-1 overflow-auto">
          {calon.length === 0 ? (
            <p className="p-8 text-center text-[13px] text-gray-500" data-salin-kosong>
              Tidak ada pengeluaran manual di {periodLabel(lalu)} untuk disalin.
            </p>
          ) : (
            <table className="w-full min-w-[640px] text-left text-[13px] text-gray-300">
              <thead className="sticky top-0 bg-kartu text-[11px] uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-4 py-2.5">
                    <input type="checkbox" checked={semuaDipilih} aria-label="Pilih semua" data-salin-semua
                      onChange={(e) => setCalon((c) => c.map((x) => (x.sudahAda ? x : { ...x, terpilih: e.target.checked })))} />
                  </th>
                  <th className="px-2 py-2.5 font-semibold">Tanggal</th>
                  <th className="px-2 py-2.5 font-semibold">Keterangan</th>
                  <th className="px-2 py-2.5 font-semibold">Kategori</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Jumlah (Rp)</th>
                </tr>
              </thead>
              <tbody>
                {calon.map((c, i) => (
                  <tr key={c.asal.id} data-salin-baris={c.asal.id} className={`border-t border-white/5 align-top ${c.sudahAda ? 'opacity-50' : ''}`}>
                    <td className="px-4 py-2.5">
                      <input type="checkbox" checked={c.terpilih && !c.sudahAda} disabled={c.sudahAda}
                        onChange={(e) => ubah(i, { terpilih: e.target.checked })} aria-label={`Pilih ${c.asal.note || c.asal.category_name}`} data-salin-pilih />
                    </td>
                    <td className="px-2 py-2">
                      <input type="date" value={c.tanggal} disabled={c.sudahAda || !c.terpilih} onChange={(e) => ubah(i, { tanggal: e.target.value })}
                        aria-label="Tanggal" className={`${KELAS} min-w-[8.5rem]`} data-salin-tanggal />
                    </td>
                    <td className="px-2 py-2.5">
                      <p className="text-gray-200">{c.asal.note || '—'}</p>
                      {c.alasan && <p className="text-[11.5px] text-gray-500" data-salin-alasan>{c.alasan}</p>}
                    </td>
                    <td className="px-2 py-2.5 text-gray-400">{c.asal.category_name}</td>
                    <td className="px-4 py-2">
                      <input type="text" inputMode="numeric" value={c.jumlah ? c.jumlah.toLocaleString('id-ID') : ''} disabled={c.sudahAda || !c.terpilih}
                        onChange={(e) => ubah(i, { jumlah: digits(e.target.value) })} aria-label="Jumlah"
                        className={`${KELAS} min-w-[7.5rem] text-right tabular-nums`} data-salin-jumlah />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 p-4">
          <span className="text-[12.5px] text-gray-500" data-salin-ringkas>
            {dipilih.length} dipilih · <span className="font-semibold text-gray-300">{rp(total)}</span>
          </span>
          <div className="flex gap-2">
            <button type="button" onClick={onTutup} disabled={menyimpan}
              className="rounded-lg border border-white/10 px-4 py-2 text-[13px] font-semibold text-gray-300 hover:bg-white/5 disabled:opacity-50">
              Batal
            </button>
            <button type="button" onClick={salin} disabled={menyimpan || dipilih.length === 0} data-salin-simpan
              className="rounded-lg bg-primer px-4 py-2 text-[13px] font-bold text-white transition-colors hover:bg-primer-terang disabled:opacity-50">
              {menyimpan ? 'Menyalin…' : `Salin ${dipilih.length} pengeluaran`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
