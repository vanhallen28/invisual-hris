# Modul AdSense — spesifikasi teknis (2 Des 2026)

Sumber: PRD "Modul AdSense di HRIS" (@vanhallen28, 2 Des 2026) + keputusan peninjauan 2 Des 2026 (lihat bagian 2).
Pratinjau yang disetujui: artifact "Modul AdSense HRIS" (`preview-hris-adsense.html`).

## 1. Tujuan dan batas

Tim AdSense (plugin, akun iklan, artikel, manajer) bekerja dari satu papan. Aturan AdSense yang sering dilanggar dijaga
database. Manajer melihat progres dan hambatan tanpa meminta laporan.

Syarat utama: **modul baru tidak memengaruhi kinerja dan fungsi HRIS yang sudah ada** (bagian 7).

## 2. Keputusan yang mengubah PRD

| # | PRD | Keputusan |
|---|---|---|
| 1 | Log memakai `audit_log`, dihapus > 30 hari | Tabel **`adsense_log`** sendiri. Hanya log AdSense yang dihapus. `audit_log` HRIS (914 baris sejak 16 Jul) tidak disentuh. |
| 2 | Kredensial di Corporate Vault | Brankas terenkripsi khusus AdSense (Supabase Vault). Email Hub tidak diubah. **Tahap 3.** |
| 6 | Akun aplikasi WordPress per situs? | **Ya** — tiap situs punya WordPress sendiri; sebagian situs memakai CMS lain (terbit manual). |
| 7 | Siapa boleh terbit? | **Manajer dan penulis** (artikelnya sendiri), tetap **setelah disetujui manajer**. |
| 3 | Batas CSV 5 MB | **4 MB** (Vercel menolak isi permintaan > ±4,5 MB), 20.000 baris. **Tahap 2.** |
| 4 | Peran awal dari divisi | HRIS tidak punya kolom divisi plugin/artikel. Peran diberikan **per karyawan** (no. 5). |
| 5 | — | **Gerbang**: modul tersembunyi; hanya akun @invisual.studio yang bisa membuka (selalu akses penuh). Karyawan lain mendapat akses hanya bila diberi peran di **Karyawan → Edit karyawan → Akses AdSense**. |

## 3. Peran

`adsense_peran_saya()` menghasilkan satu nilai:

| Nilai | Dari | Melihat | Mengubah |
|---|---|---|---|
| `admin` | email login @invisual.studio (`adalah_hr()`) | semua | semua + mengatur Akses AdSense karyawan |
| `manajer` | `adsense_roles` | semua | semua kecuali Akses AdSense |
| `pengembang` | `adsense_roles` | Ringkasan, Plugin | tahap/versi/blokir plugin, tugas plugin |
| `penulis` | `adsense_roles` (+ kapasitas) | Ringkasan, Artikel (miliknya) | judul/kata artikel draf miliknya, hasil orisinalitas, kirim untuk persetujuan, status tugasnya |
| `pemilik` | `adsense_roles` | Akun saya (akun yang terhubung dengan dirinya di `adsense_owners`) | tidak ada |
| `null` | tidak ada baris / karyawan diarsipkan / akses login ditutup | menu tidak tampil | — |

Semua penegakan di database (RPC `security definer`). Penolakan hak memakai SQLSTATE **42501**, yang oleh PostgREST
dijawab **HTTP 403** — bukan hanya tombol mati.

## 4. Model data (tahap 1)

Semua tabel `public.adsense_*`, RLS aktif, **tidak ada kebijakan baca/tulis langsung** untuk `anon`/`authenticated`:
data hanya keluar-masuk lewat RPC yang memeriksa peran. Tidak ada foreign key, trigger, atau kolom baru pada tabel lama.

| Tabel | Kolom kunci | Aturan |
|---|---|---|
| `adsense_roles` | employee_id (pk), peran, kapasitas | penulis wajib kapasitas 1–50 |
| `adsense_owners` | id, nama, email, jenis, employee_id, aktif | email unik; internal ⇔ employee_id terisi |
| `adsense_websites` | id, nama, domain, kategori, mulai, status, target_artikel, ambang_bayar | domain unik |
| `adsense_accounts` | id, kode_akun, website_id, owner_id, nama_akun, tahap 1–5, diajukan_pada, checklist jsonb | **unique owner_id**; **trigger: tahap ≥ 3 hanya bila checklist 5/5** |
| `adsense_fb_accounts` | id, kode_akun, website_id, owner_id, batas_bulan, ambang_persen | kode unik |
| `adsense_plugins` | id, nama, versi, pic_id, tahap, tenggat, blokir | nama unik |
| `adsense_tasks` | id, bagian, terkait_id, judul, pic_id, status, mulai, tenggat, selesai_pada | satu tabel untuk semua bagian |
| `adsense_articles` | id, website_id, penulis_id, judul, status, kata, orisinal, kemiripan | **constraint + trigger: terbit ⇒ orisinal = lolos dan kata ≥ 600**; **trigger kapasitas penulis** |
| `adsense_log` | waktu, pelaku, peran, aksi, objek, sebelum, sesudah (jsonb) | hanya ditulis fungsi; trigger menolak UPDATE dan DELETE baris < 30 hari |

Tahap akun: 1 Siapkan situs → 2 Konten minimal → 3 Ajukan → 4 Review Google → 5 Disetujui. Ditolak Google: 4 → 2 dengan
catatan wajib. Checklist: privasi, tentang, kontak, konten, ads_txt.

Status artikel: draf → menunggu → disetujui → terbit. Kirim perlu orisinal = lolos. Kembali ke draf dari menunggu/disetujui.

Tahap 2: lihat bagian 9. Tahap 3 menambah `adsense_credentials` (referensi `vault.secrets`) dan kolom WordPress.

## 5. RPC tahap 1

Baca: `adsense_peran_saya()`, `adsense_muat()` (satu panggilan berisi semua yang boleh dilihat peran itu; log 30 hari, maks. 300 baris),
`adsense_akses_karyawan(employee_id)`.

Tulis (semuanya menulis `adsense_log` dengan nilai sebelum/sesudah):
`adsense_atur_akses` (admin), `adsense_simpan_pemilik`, `adsense_hapus_pemilik`, `adsense_simpan_situs`, `adsense_simpan_akun`,
`adsense_checklist_akun`, `adsense_ubah_tahap_akun`, `adsense_simpan_fb`, `adsense_simpan_plugin`, `adsense_ubah_plugin`,
`adsense_simpan_tugas`, `adsense_ubah_status_tugas`, `adsense_hapus_tugas`, `adsense_simpan_artikel`,
`adsense_catat_orisinalitas`, `adsense_ubah_status_artikel`, `adsense_hapus_artikel`.

Jadwal: pg_cron `adsense-bersihkan-log` setiap hari 01.20 WIB (`20 18 * * *` UTC) menghapus `adsense_log` > 30 hari.

## 6. Antarmuka tahap 1

- Menu **AdSense** di grup Kolaborasi (portal HR) dan portal karyawan, hanya bila `adsense_peran_saya()` tidak null.
  SQL belum dipasang atau galat → menu tidak tampil.
  - Ponsel, portal HR: masuk lembar "Lainnya" seperti menu lain di luar 5 tujuan utama.
  - Ponsel, portal karyawan: nav bawah sudah 7 item (Dasbor, Absen, Profil, Task, Chat, Pedoman, Struktur); item ke-8 meluap
    di layar 390 px. Karena itu AdSense ditandai `hanyaDesktop` (tidak masuk nav bawah) dan dibuka dari tombol ikon megafon di
    kepala halaman ponsel, yang hanya tampil bagi pemegang peran. Karyawan tanpa peran tidak melihat perubahan apa pun.
- Papan (kanban) bergulir ke samping di dalam kartunya bila layar sempit (ponsel, tablet); halaman sendiri tidak pernah
  bergulir ke samping. Ringkasan: papan tugas selebar penuh, Hambatan & Progres berdampingan di bawahnya; berdampingan dengan
  papan hanya di layar ≥ 1536 px.
- Halaman `/admin/adsense` dan `/user/adsense` → komponen `AdSense` dengan tab sesuai peran: Ringkasan, Plugin, Akun iklan,
  Akun web, Artikel, Peran dan akses (baca saja), Log aktivitas. Pemilik akun: Akun saya.
- **Edit karyawan → Akses AdSense** (`AksesAdsense`): hanya tampil untuk akun @invisual.studio dan bila SQL terpasang; disimpan
  sendiri lewat tombolnya (tidak ikut tombol Simpan form karyawan).
- Gaya memakai kelas yang sama dengan Management/Struktur, sehingga tema gelap dan Neo-Brutal mengikuti tanpa CSS baru.

## 7. Pagar agar HRIS tidak terpengaruh

1. Kode modul di rute sendiri; Next memecahnya per rute, halaman lain tidak memuatnya.
2. Tata letak bersama: satu entri menu per portal, satu panggilan RPC kecil saat tata letak dimuat.
3. Form Edit karyawan: satu komponen tambahan yang berdiri sendiri; alur simpan karyawan tidak diubah.
4. Tidak ada CSS global baru; `globals.css`, `neo-brutal.css`, dan tema gelap tidak disentuh.
5. Database: hanya objek `adsense_*`; tabel lama hanya dibaca (`employees`); tidak masuk publikasi realtime; indeks di kolom saring.
6. Pemutus darurat: `revoke execute on function public.adsense_peran_saya(), public.adsense_muat() from authenticated;`
   → menu dan halaman hilang untuk semua, data utuh.
7. Bukti: uji SQL lokal (84 cek), uji unit (8), e2e dengan Supabase tiruan (69 + 10 di form Edit karyawan asli), A/B piksel
   halaman lama terhadap build origin/main (gelap & Neo-Brutal, 1440 & 390 px; SQL belum dipasang dan karyawan tanpa peran).

## 8. Tahap

1. Peran, gerbang, Akses AdSense, pemilik, situs, akun, plugin, tugas, artikel, log. (PRD fase 1–3)
2. Impor CSV + laporan harian, Keuangan & rekonsiliasi, pengingat email 07.00 WIB. (PRD fase 4–6)
3. Kredensial terenkripsi, terbit ke WordPress. (PRD fase 7; keputusan 6 & 7 PRD masih usulan)

## 9. Tahap 2 — Impor, Keuangan, Pengingat (`adsense-2.sql`)

### 9.1 Data
| Tabel | Kolom | Aturan |
|---|---|---|
| `adsense_report_adsense` | tanggal, account_id, tayangan_halaman, impresi, klik, pendapatan (Rp) | unik (account_id, tanggal); impor ulang memperbarui |
| `adsense_report_fb` | tanggal, fb_account_id, pengeluaran (Rp), klik, tayangan | unik (fb_account_id, tanggal) |
| `adsense_import_batches` / `adsense_import_rows` | jenis, berkas, kolom, jumlah / no, isi text[] | staging sementara; dihapus saat diterapkan atau ditolak, sisa > 1 hari dihapus cron malam |
| `adsense_reconciliations` | website_id, periode (tgl 1), diterima, catatan | unik (website_id, periode); saldo tercatat dihitung langsung dari laporan |
| `adsense_reminders` | kunci (unik), jenis, objek, penerima, judul, status (simulasi/terkirim/gagal), waktu | kunci memuat tanggal (atau bulan + tingkat untuk anggaran) → tidak terkirim dua kali |
| `adsense_settings` | kunci, nilai | `pengingat_mode` = simulasi (bawaan) / aktif |

Tanpa view (view milik postgres melewati RLS); semua bacaan lewat RPC. Pendapatan dan biaya per situs mengikuti
hubungan akun → situs saat ini.

### 9.2 Impor CSV (manajer)
Jenis: `pemilik.csv` (email, nama, jenis, employee_email), `akun-situs.csv` (kode_akun, jenis_akun, situs_domain,
pemilik_email, batas_bulan, ambang_persen), `laporan-adsense.csv` (tanggal, kode_akun, tayangan_halaman, impresi, klik,
pendapatan), `laporan-facebook.csv` (tanggal, kode_akun, pengeluaran, klik, tayangan).
- Browser: maks. 4 MB, 20.000 baris; UTF-8, koma, baris pertama nama kolom; pratinjau 8 baris + daftar galat per baris/kolom.
- Dikirim langsung ke Supabase (bukan lewat Vercel) dalam potongan 2.000 baris ke staging, lalu `adsense_impor_terapkan`
  memeriksa ulang semua aturan di server dan menerapkan **semua atau tidak sama sekali** dalam satu transaksi.
  Galat dikembalikan sebagai daftar (maks. 50), staging dihapus, tidak ada yang berubah.
- Log hanya ringkasan (berkas, jumlah baris, baru, diperbarui). Isi berkas tidak disimpan.

### 9.3 Keuangan (manajer)
`adsense_keuangan(bulan)`: per situs pendapatan, biaya iklan, laba, ROI + total; rekonsiliasi 6 bulan terakhir
(saldo tercatat dari laporan − dana diterima; selisih > Rp1.000 ditandai). Unduh CSV dibuat di browser.
`adsense_muat` menambah pemakaian anggaran Facebook bulan berjalan (manajer) → status Normal / Mendekati ambang / Melewati batas
di Akun iklan dan Hambatan. Keuangan HRIS (skema `finance`) tidak dibaca dan tidak diubah.

### 9.4 Pengingat email 07.00 WIB
- Vercel Cron `0 0 * * *` → `/api/adsense/pengingat` (header `Bearer CRON_SECRET`), hanya hari kerja (Sabtu, Minggu,
  `hari_libur.libur` dilewati).
- Isi: tugas lewat tenggat & tugas jatuh tempo besok → PIC; review Google ≥ 14 hari, artikel menunggu ≥ 2 hari,
  anggaran Facebook mendekati/melewati batas → semua karyawan berperan Manajer. Satu email ringkasan per penerima.
- Mode **simulasi** (bawaan): tidak ada email, hanya dicatat. Mode **aktif** dinyalakan manajer di tab Pengingat; tanpa
  `RESEND_API_KEY` tetap simulasi. Gagal kirim dicoba lagi di hari kerja berikutnya.
- RPC penyusun antrean dan pencatat hasil hanya untuk `service_role`; tab Pengingat memakai RPC baca untuk manajer.

## 10. Tahap 3 — Kredensial & terbit (`adsense-3.sql`)

### 10.1 Data
| Objek | Isi | Aturan |
|---|---|---|
| `adsense_websites.platform` | wordpress (bawaan) / lainnya | CMS lain → terbit manual |
| `adsense_articles.wp_post_id` | ID draf WordPress | ditautkan manajer atau penulis pemilik artikel, sebelum terbit |
| `adsense_credentials` | jenis (adsense / facebook / wordpress), target (akun / akun FB / situs), pengguna, url_situs, `secret_id` | satu kredensial per target; sandi hanya di `vault.secrets`; hapus kredensial/target → rahasia ikut dihapus (trigger) |
| `adsense_publish_tickets` | artikel, pelaku, peran | tiket sekali pakai, berlaku 5 menit; sisa > 1 jam dihapus pg_cron 01.30 WIB |

URL WordPress: `https://` dan host = domain situs atau subdomainnya (diperiksa database dan route) — server tidak bisa
diarahkan ke alamat lain.

### 10.2 Kredensial (manajer)
Daftar hanya nama pengguna & URL. **Tampilkan** = konfirmasi → sandi tampil 30 detik lalu tertutup; setiap tampil
mencatat waktu dan baris log (tanpa sandi). Ubah tanpa mengisi sandi = sandi lama tetap. Jenis & target tidak bisa dipindah.

### 10.3 Terbit
- Penulis menulis **draf di WordPress situsnya** (disarankan peran WordPress *Contributor*, tidak bisa terbit sendiri) dan
  menautkan link/ID draf di HRIS. Akun aplikasi HRIS di WordPress (application password) berperan *Editor*.
- Setelah **disetujui manajer**, manajer **atau penulis artikel itu** menekan **Terbitkan ke WordPress** →
  `/api/adsense/terbit`: (1) `adsense_siap_terbit` atas nama pengguna → izin & syarat → tiket; (2) `adsense__wp_koneksi`
  (service_role) → URL, pengguna, sandi dari Vault; (3) baca draf (`context=edit`), **hitung kata dari isi draf**; < 600 →
  ditolak, jumlah kata dicatat; (4) `status=publish`; (5) `adsense__wp_terbit` → status terbit, kata, URL, log atas nama pengguna.
- Situs CMS lain, atau situs WordPress yang belum punya akun aplikasi: **Sudah terbit** (+ URL opsional di domain situs)
  lewat `adsense_tandai_terbit`, aturan siapa & kapan sama. Situs WordPress yang sudah terhubung hanya lewat tombol WordPress.

