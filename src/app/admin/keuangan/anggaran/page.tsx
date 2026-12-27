// src/app/admin/keuangan/anggaran/page.tsx
// Tab Anggaran diganti tab Pengeluaran (27 Des 2026). Alamat lama dialihkan supaya
// tautan/markah yang tersimpan tetap berfungsi. Data anggaran (finance.budgets) tidak dihapus.
import { redirect } from 'next/navigation';

export default function KeuanganAnggaranLama() {
  redirect('/admin/keuangan/pengeluaran');
}
