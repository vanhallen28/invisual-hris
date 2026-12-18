// src/lib/keuangan/pendapatan.ts
//
// Logika murni halaman Keuangan → Pendapatan: pemasukan InVisual dipilah ke
// Marketplace/Produk dan Service, beserta sumber (Envato, Behance, ...),
// akun/produk atau klien. Rincian disimpan di finance.income_details
// (pendapatan.sql); uangnya tetap satu baris di finance.transactions.
// Tidak menyentuh DOM maupun database.

import type { Akun, BarisTransaksi, Kategori } from '@/lib/keuangan/tipe';

export type Jalur = 'marketplace' | 'service';
export type Pembayaran = 'dp' | 'pelunasan' | 'lunas';
export type MataUang = 'IDR' | 'USD';

export const LABEL_JALUR: Record<Jalur, string> = { marketplace: 'Marketplace / Produk', service: 'Service' };
export const LABEL_PEMBAYARAN: Record<Pembayaran, string> = { dp: 'DP', pelunasan: 'Pelunasan', lunas: 'Lunas' };
export const KET_PEMBAYARAN: Record<Pembayaran, string> = {
  dp: 'uang muka sebelum dikerjakan',
  pelunasan: 'sisa pembayaran setelah DP',
  lunas: 'dibayar penuh sekaligus',
};

/** Saran sumber; tetap bisa diketik bebas. */
export const SUMBER_SARAN: Record<Jalur, string[]> = {
  marketplace: ['Envato', 'Creative Market', 'Canva', 'Gumroad', 'Shutterstock', 'Adobe Stock', 'MyFonts', 'Etsy', 'Freepik', 'Website sendiri'],
  service: ['Behance', 'Dribbble', 'Instagram', 'LinkedIn', 'Fiverr', 'Upwork', 'Website', 'Referensi', 'Klien langsung'],
};

export const BATAS = { sumber: 60, nama: 80, catatan: 300, akun: 60 } as const;

/** Satu baris finance.income_details. */
export type Rincian = {
  transaction_id: string;
  jalur: Jalur;
  sumber: string;
  akun_produk: string | null;
  klien: string | null;
  pembayaran: Pembayaran | null;
  mata_uang: MataUang;
  jumlah_asal: number;
  kurs: number | null;
};

/** Transaksi pemasukan + rinciannya (null = belum dipilah). */
export type BarisPendapatan = BarisTransaksi & { rincian: Rincian | null };

/** Isian form. `id` terisi = mengubah/mengategorikan transaksi yang sudah ada. */
export type IsianPendapatan = {
  id: string | null;
  tanggal: string;
  jalur: Jalur;
  sumber: string;
  akunProduk: string;
  klien: string;
  pembayaran: Pembayaran | '';
  mataUang: MataUang;
  jumlah: number;
  kurs: number;
  kategoriId: string;
  /** "Masuk ke": nama akun, diketik bebas. Nama baru dibuat sebagai akun Keuangan saat disimpan. */
  akunNama: string;
  keterangan: string;
};

const bersih = (s: string | null | undefined) => String(s ?? '').trim().replace(/\s+/g, ' ');

/** Nilai rupiah yang masuk ke buku (USD × kurs, dibulatkan — sama dengan SQL). */
export function keRupiah(jumlah: number, mataUang: MataUang, kurs: number): number {
  const j = Number(jumlah) || 0;
  return mataUang === 'USD' ? Math.round(j * (Number(kurs) || 0)) : Math.round(j);
}

/** "Envato · Invisual" / "Behance · Midway · DP" — nama pemasukan di buku Keuangan. */
export function susunLabel(i: Pick<IsianPendapatan, 'jalur' | 'sumber' | 'akunProduk' | 'klien' | 'pembayaran'>): string {
  const bagian = [bersih(i.sumber)];
  if (i.jalur === 'marketplace') {
    if (bersih(i.akunProduk)) bagian.push(bersih(i.akunProduk));
  } else {
    if (bersih(i.klien)) bagian.push(bersih(i.klien));
    if (i.pembayaran) bagian.push(LABEL_PEMBAYARAN[i.pembayaran]);
  }
  return bagian.filter(Boolean).join(' · ');
}

/** Catatan transaksi = label + " — keterangan" bila ada. */
export function susunCatatan(i: IsianPendapatan): string {
  const label = susunLabel(i);
  const ket = bersih(i.keterangan);
  return ket ? `${label} — ${ket}` : label;
}

/** Keterangan tambahan dari catatan transaksi yang dibuat lewat halaman ini. */
export function ambilKeterangan(note: string, label: string): string {
  const n = bersih(note);
  if (!n || n === label) return '';
  if (n.startsWith(`${label} — `)) return n.slice(label.length + 3).trim();
  return n;
}

/** Pemeriksaan sebelum ke database; pesannya sama dengan RPC. Null = lolos. */
export function periksaIsianPendapatan(i: IsianPendapatan): string | null {
  if (!i.tanggal) return 'Tanggal wajib diisi.';
  if (i.jalur !== 'marketplace' && i.jalur !== 'service') return 'Pilih jalur: Marketplace/Produk atau Service.';
  const s = bersih(i.sumber);
  if (!s || s.length > BATAS.sumber) return 'Sumber pendapatan wajib diisi (maks. 60 karakter).';
  if (bersih(i.akunProduk).length > BATAS.nama || bersih(i.klien).length > BATAS.nama) return 'Nama akun/produk atau klien maks. 80 karakter.';
  if (i.mataUang !== 'IDR' && i.mataUang !== 'USD') return 'Mata uang harus Rp atau USD.';
  if (!(Number(i.jumlah) > 0)) return 'Jumlah harus lebih besar dari nol.';
  if (i.mataUang === 'USD' && !(Number(i.kurs) > 0)) return 'Kurs USD wajib diisi.';
  if (!(keRupiah(i.jumlah, i.mataUang, i.kurs) > 0)) return 'Jumlah dalam Rupiah harus lebih besar dari nol.';
  if (susunCatatan(i).length > BATAS.catatan) return 'Catatan maks. 300 karakter.';
  if (!i.kategoriId) return 'Pilih kategori pemasukan.';
  const akun = bersih(i.akunNama);
  if (!akun) return 'Isi "Masuk ke": akun tujuan uang masuk.';
  if (akun.length > BATAS.akun) return 'Nama akun "Masuk ke" maks. 60 karakter.';
  return null;
}

/* ─────────────── Kategori buku bawaan per jalur ─────────────── */

const RE_JASA = /jasa|service/i;
const RE_MARKET = /market/i;
const RE_PRODUK = /produk|penjualan/i;

/**
 * Kategori buku yang boleh dipilih di halaman Pendapatan: hanya kategori pendapatan InVisual
 * sesuai jalurnya. Service → "Pendapatan Jasa"; Marketplace/Produk → "Pendapatan Market" lalu
 * "Penjualan Produk". Bunga, Lain-lain, dan kategori lain tidak ditawarkan di sini (tetap ada di
 * tab Transaksi). Bila tidak ada yang cocok, semua kategori pemasukan ditampilkan agar form tidak buntu.
 */
export function kategoriJalur(jalur: Jalur, kategori: Kategori[]): Kategori[] {
  const masuk = kategori.filter((k) => k.kind === 'in');
  const cocok = jalur === 'service'
    ? masuk.filter((k) => RE_JASA.test(k.name))
    : [...masuk.filter((k) => RE_MARKET.test(k.name)), ...masuk.filter((k) => !RE_MARKET.test(k.name) && RE_PRODUK.test(k.name))];
  return cocok.length ? cocok : masuk;
}

/** Kategori isian dirapikan: bila di luar pilihan jalurnya, diganti kategori bawaan jalur. */
export function rapikanKategori(i: IsianPendapatan, kategori: Kategori[]): IsianPendapatan {
  const pilihan = kategoriJalur(i.jalur, kategori);
  if (pilihan.some((k) => k.id === i.kategoriId)) return i;
  return { ...i, kategoriId: kategoriBawaan(i.jalur, kategori, i.kategoriId) };
}

/**
 * Kategori pemasukan yang cocok untuk jalur:
 * Service → "Pendapatan Jasa"; Marketplace → kategori sekarang bila sudah Market/Produk,
 * selain itu "Pendapatan Market", lalu "Penjualan Produk".
 */
export function kategoriBawaan(jalur: Jalur, kategori: Kategori[], sekarang?: string): string {
  const masuk = kategori.filter((k) => k.kind === 'in');
  const kini = masuk.find((k) => k.id === sekarang);
  if (jalur === 'service') {
    if (kini && RE_JASA.test(kini.name)) return kini.id;
    return masuk.find((k) => RE_JASA.test(k.name))?.id ?? kini?.id ?? masuk[0]?.id ?? '';
  }
  if (kini && (RE_MARKET.test(kini.name) || RE_PRODUK.test(kini.name))) return kini.id;
  return masuk.find((k) => RE_MARKET.test(k.name))?.id ?? masuk.find((k) => RE_PRODUK.test(k.name))?.id ?? kini?.id ?? masuk[0]?.id ?? '';
}

/* ─────────────── Tebakan untuk pemasukan lama ─────────────── */

const ALIAS: { kata: string[]; sumber: string; jalur: Jalur }[] = [
  { kata: ['creative market', 'creativemarket'], sumber: 'Creative Market', jalur: 'marketplace' },
  { kata: ['adobe stock', 'adobestock', 'adobe'], sumber: 'Adobe Stock', jalur: 'marketplace' },
  { kata: ['envato', 'themeforest', 'graphicriver'], sumber: 'Envato', jalur: 'marketplace' },
  { kata: ['canva'], sumber: 'Canva', jalur: 'marketplace' },
  { kata: ['gumroad'], sumber: 'Gumroad', jalur: 'marketplace' },
  { kata: ['shutterstock'], sumber: 'Shutterstock', jalur: 'marketplace' },
  { kata: ['myfonts', 'myfont'], sumber: 'MyFonts', jalur: 'marketplace' },
  { kata: ['etsy'], sumber: 'Etsy', jalur: 'marketplace' },
  { kata: ['freepik'], sumber: 'Freepik', jalur: 'marketplace' },
  { kata: ['behance'], sumber: 'Behance', jalur: 'service' },
  { kata: ['dribbble'], sumber: 'Dribbble', jalur: 'service' },
  { kata: ['fiverr'], sumber: 'Fiverr', jalur: 'service' },
  { kata: ['upwork'], sumber: 'Upwork', jalur: 'service' },
  { kata: ['instagram'], sumber: 'Instagram', jalur: 'service' },
];

const KATA_BAYAR: Record<string, Pembayaran> = { dp: 'dp', pelunasan: 'pelunasan', pelunsan: 'pelunasan', pelunasn: 'pelunasan', lunas: 'lunas' };

/**
 * Isian awal untuk memilah pemasukan lama (tanpa rincian), ditebak dari catatan & kategorinya:
 * "Envato Invisual" → Marketplace · Envato · Invisual; "DP Bakery" → Service · klien Bakery · DP.
 * Hanya saran — pengguna tetap memeriksa sebelum menyimpan. Sumber yang tak bisa ditebak dibiarkan kosong.
 */
export function tebakDariTransaksi(tx: BarisTransaksi, kategori: Kategori[], kurs: number): IsianPendapatan {
  const note = bersih(tx.note);
  const kecil = note.toLowerCase();
  const kata = note.split(' ').filter(Boolean);
  const dasar = { id: tx.id, tanggal: tx.occurred_on, mataUang: 'IDR' as MataUang, jumlah: tx.amount, kurs, akunNama: tx.account_name };

  const bayar = kata.length ? KATA_BAYAR[kata[0].toLowerCase()] : undefined;
  if (bayar) {
    return { ...dasar, jalur: 'service', sumber: '', akunProduk: '', klien: kata.slice(1).join(' '), pembayaran: bayar,
      kategoriId: kategoriBawaan('service', kategori, tx.category_id), keterangan: '' };
  }
  for (const a of ALIAS) {
    const k = a.kata.find((x) => kecil === x || kecil.startsWith(`${x} `));
    if (!k) continue;
    const sisa = note.slice(k.length).trim();
    return { ...dasar, jalur: a.jalur, sumber: a.sumber,
      akunProduk: a.jalur === 'marketplace' ? sisa : '', klien: a.jalur === 'service' ? sisa : '', pembayaran: '',
      kategoriId: kategoriBawaan(a.jalur, kategori, tx.category_id), keterangan: '' };
  }
  const jalur: Jalur = RE_JASA.test(tx.category_name) ? 'service' : 'marketplace';
  return { ...dasar, jalur, sumber: '', akunProduk: '', klien: jalur === 'service' ? note : '', pembayaran: '',
    kategoriId: kategoriBawaan(jalur, kategori, tx.category_id), keterangan: jalur === 'service' ? '' : note };
}

/** Isian untuk mengubah pemasukan yang sudah dipilah. */
export function isianDariBaris(b: BarisPendapatan, kursBawaan: number): IsianPendapatan | null {
  const r = b.rincian;
  if (!r) return null;
  const dasar = {
    jalur: r.jalur, sumber: r.sumber, akunProduk: r.akun_produk ?? '', klien: r.klien ?? '',
    pembayaran: (r.pembayaran ?? '') as Pembayaran | '',
  };
  return {
    id: b.id, tanggal: b.occurred_on, ...dasar, mataUang: r.mata_uang, jumlah: Number(r.jumlah_asal) || b.amount,
    kurs: Number(r.kurs) || kursBawaan, kategoriId: b.category_id, akunNama: b.account_name,
    keterangan: ambilKeterangan(b.note, susunLabel(dasar)),
  };
}

/* ─────────────── Ringkasan per bulan ─────────────── */

export type PerSumber = { sumber: string; total: number; jumlah: number };
export type Kelompok = { total: number; jumlah: number; perSumber: PerSumber[] };
export type RingkasanPendapatan = {
  total: number;
  marketplace: Kelompok;
  service: Kelompok & { klien: number };
  /** Pemasukan tanpa rincian: belum dipilah, atau memang di luar keduanya (mis. bunga bank). */
  lain: { total: number; jumlah: number };
};

function kelompokkan(baris: BarisPendapatan[]): Kelompok {
  const peta = new Map<string, PerSumber>();
  for (const b of baris) {
    const nama = bersih(b.rincian?.sumber) || '—';
    const kunci = nama.toLowerCase();
    const ada = peta.get(kunci) ?? { sumber: nama, total: 0, jumlah: 0 };
    ada.total += b.amount;
    ada.jumlah += 1;
    peta.set(kunci, ada);
  }
  const perSumber = [...peta.values()].sort((a, b) => b.total - a.total || a.sumber.localeCompare(b.sumber));
  return { total: baris.reduce((s, b) => s + b.amount, 0), jumlah: baris.length, perSumber };
}

export function ringkasPendapatan(baris: BarisPendapatan[]): RingkasanPendapatan {
  const mp = baris.filter((b) => b.rincian?.jalur === 'marketplace');
  const sv = baris.filter((b) => b.rincian?.jalur === 'service');
  const lain = baris.filter((b) => !b.rincian);
  const klien = new Set(sv.map((b) => bersih(b.rincian?.klien).toLowerCase()).filter(Boolean));
  return {
    total: baris.reduce((s, b) => s + b.amount, 0),
    marketplace: kelompokkan(mp),
    service: { ...kelompokkan(sv), klien: klien.size },
    lain: { total: lain.reduce((s, b) => s + b.amount, 0), jumlah: lain.length },
  };
}

/** Saran sumber: yang sudah pernah dipakai (terbanyak dulu) lalu saran bawaan, tanpa duplikat. */
export function saranSumber(jalur: Jalur, terpakai: { jalur: string; sumber: string }[]): string[] {
  const hitung = new Map<string, { nama: string; n: number }>();
  for (const t of terpakai) {
    if (t.jalur !== jalur) continue;
    const nama = bersih(t.sumber);
    if (!nama) continue;
    const k = nama.toLowerCase();
    const ada = hitung.get(k) ?? { nama, n: 0 };
    ada.n += 1;
    hitung.set(k, ada);
  }
  const hasil = [...hitung.values()].sort((a, b) => b.n - a.n || a.nama.localeCompare(b.nama)).map((x) => x.nama);
  const ada = new Set(hasil.map((x) => x.toLowerCase()));
  for (const s of SUMBER_SARAN[jalur]) if (!ada.has(s.toLowerCase())) hasil.push(s);
  return hasil;
}

/** "$1,250.50" */
export const usd = (n: number) =>
  '$' + (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/* ─────────────── "Masuk ke": akun diketik bebas ─────────────── */

export type JenisAkun = Akun['kind'];
export const LABEL_JENIS_AKUN: Record<JenisAkun, string> = { cash: 'Kas', bank: 'Bank', ewallet: 'E-Wallet', receivable: 'Piutang' };

/** Kunci pembanding nama akun: tanpa beda huruf besar & spasi ganda ("bca  invisual" = "BCA Invisual"). */
export const kunciAkun = (nama: string) => bersih(nama).toLowerCase();

/** Akun yang namanya sama (abaikan huruf besar/spasi), bila ada. */
export function cariAkun<T extends { name: string }>(nama: string, akun: T[]): T | undefined {
  const k = kunciAkun(nama);
  return k ? akun.find((a) => kunciAkun(a.name) === k) : undefined;
}

/** Jenis untuk akun baru, ditebak dari namanya. Bawaan Bank. */
export function tebakJenisAkun(nama: string): JenisAkun {
  const n = kunciAkun(nama);
  if (/\b(kas|cash|tunai)\b/.test(n)) return 'cash';
  if (/piutang|receivable/.test(n)) return 'receivable';
  if (/e-?wallet|\b(ovo|gopay|go-pay|dana|shopeepay|shopee pay|linkaja|paypal|payoneer|wise|skrill)\b/.test(n)) return 'ewallet';
  return 'bank';
}

/** Saran "Masuk ke": akun yang paling sering menerima pemasukan dulu, lalu urutan akun. */
export function saranAkun(akun: Akun[], pakai: Record<string, number>): string[] {
  return akun
    .map((a, i) => ({ a, i, n: pakai[a.id] ?? 0 }))
    .sort((x, y) => y.n - x.n || x.i - y.i)
    .map((x) => x.a.name);
}

/* ─────────────── Tambah baris langsung di tabel (dari "induk") ─────────────── */

/**
 * Isian baris baru di tabel, disalin dari baris induk (pemasukan terbaru di tabel itu):
 * sumber, akun/produk atau klien, pembayaran, "Masuk ke", mata uang, kurs, dan kategori buku ikut;
 * jumlah & keterangan dikosongkan. Tanggal diberikan pemanggil (hari ini bila bulan berjalan).
 */
export function isianDariInduk(induk: BarisPendapatan, tanggal: string, kurs: number, kategori: Kategori[]): IsianPendapatan | null {
  const r = induk.rincian;
  if (!r) return null;
  return rapikanKategori({
    id: null, tanggal, jalur: r.jalur, sumber: r.sumber,
    akunProduk: r.jalur === 'marketplace' ? r.akun_produk ?? '' : '',
    klien: r.jalur === 'service' ? r.klien ?? '' : '',
    pembayaran: r.jalur === 'service' ? ((r.pembayaran ?? '') as Pembayaran | '') : '',
    mataUang: r.mata_uang, jumlah: 0, kurs: Number(r.kurs) || kurs,
    kategoriId: induk.category_id, akunNama: induk.account_name, keterangan: '',
  }, kategori);
}

/** Setelah satu baris tersimpan: baris berikutnya mewarisi semuanya kecuali jumlah & keterangan. */
export const barisBerikutnya = (i: IsianPendapatan): IsianPendapatan => ({ ...i, id: null, jumlah: 0, keterangan: '' });
