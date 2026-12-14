// src/components/management/bankide/PengaturanIde.tsx — Pengaturan Bank Ide: anggota Service, butir "belum diatur Pedoman",
// kalender libur (tabel hari_libur HRIS, impor CSV untuk HR), dan data contoh.
"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/components/Toast";
import { JENIS_LIBUR, LABEL_JENIS, type JenisLibur } from "@/lib/hariLibur";
import { tambahLibur } from "@/lib/hariLiburData";
import { LABEL_PERAN_BI, tglBi } from "@/lib/management/bankIde";
import { aturAnggota, aturContoh, aturPengaturan } from "@/lib/management/bankIdeData";
import { Kosong, Lencana, PesanGalat, kelasInput, kelasLabel, kelasTombol, kelasTombolUtama } from "../ui";
import { Bagian, BelumDiatur } from "./umum";
import type { KonteksBi } from "./TabBankIde";

const PENGUJI = ["leader_marketplace", "leader_sosmed", "leader_service", "pm", "studio_manager"];
const PENGUNGGAH = ["belum", "pic", "leader_sosmed", "leader_service", "leader_marketplace", "pm"];

export default function PengaturanIde({ k }: { k: KonteksBi }) {
  const toast = useToast();
  const pm = k.saya.peran.includes("pm");
  const bolehAnggota = k.saya.peran.some((p) => ["pm", "leader_service", "studio_manager", "hr"].includes(p));
  const hr = k.saya.peran.includes("hr");
  const s = k.data.pengaturan;
  const [sibuk, setSibuk] = useState<string | null>(null);
  const [galat, setGalat] = useState("");
  const [karyawan, setKaryawan] = useState<{ idKaryawan: string; nama: string; jabatan: string | null }[]>([]);
  const [tambah, setTambah] = useState("");
  const [batas, setBatas] = useState(String(s.batas_jeda_hari));
  useEffect(() => {
    if (!bolehAnggota) return;
    let hidup = true;
    Promise.resolve(supabase.from("employees_publik").select('"idKaryawan", nama, jabatan, "isAktif"').order("nama"))
      .then(({ data }) => { if (hidup) setKaryawan(((data as { idKaryawan: string; nama: string; jabatan: string | null; isAktif: boolean | null }[]) || []).filter((e) => e.isAktif !== false)); })
      .catch(() => {});
    return () => { hidup = false; };
  }, [bolehAnggota]);
  const calon = karyawan.filter((e) => !k.data.anggota.some((a) => a.id_karyawan === e.idKaryawan));
  const libur = useMemo(() => [...(k.peta?.values() || [])].filter((h) => h.tanggal >= k.hari).sort((a, b) => a.tanggal.localeCompare(b.tanggal)).slice(0, 12), [k.peta, k.hari]);
  const jumlahContoh = k.data.ide.filter((i) => i.contoh).length;

  const simpan = async (kunci: string, nilai: string) => {
    setSibuk(kunci); setGalat("");
    const r = await aturPengaturan(supabase, kunci, nilai);
    setSibuk(null);
    if (!r.ok) return setGalat(r.pesan || "Gagal menyimpan.");
    toast.sukses("Pengaturan tersimpan."); await k.muatUlang();
  };
  const ubahAnggota = async (id: string, aktif: boolean) => {
    setSibuk(id); setGalat("");
    const r = await aturAnggota(supabase, id, aktif);
    setSibuk(null);
    if (!r.ok) return setGalat(r.pesan || "Gagal menyimpan.");
    setTambah(""); toast.sukses(aktif ? "Anggota aktif." : "Anggota dinonaktifkan."); await k.muatUlang();
  };
  const contoh = async (aksi: "isi" | "hapus") => {
    if (aksi === "hapus" && !(await toast.konfirmasi(`Hapus ${jumlahContoh} ide contoh beserta riwayatnya? Ide asli tidak tersentuh.`))) return;
    setSibuk("contoh"); setGalat("");
    const r = await aturContoh(supabase, aksi);
    setSibuk(null);
    if (!r.ok) return setGalat(r.pesan || "Gagal.");
    toast.sukses(aksi === "hapus" ? "Semua contoh dihapus." : "Data contoh diisi."); await k.muatUlang();
  };
  const pilih = (kunci: string, nilai: string, opsi: string[]) => (
    <select className={kelasInput} value={nilai} disabled={!pm || sibuk === kunci} onChange={(e) => simpan(kunci, e.target.value)} data-setel={kunci}>
      {opsi.map((o) => <option key={o} value={o}>{LABEL_PERAN_BI[o] || o}</option>)}
    </select>
  );
  const sakelar = (kunci: string, nyala: boolean, label: string, ket: string) => (
    <div className="flex items-start justify-between gap-3 rounded-lg border border-white/10 p-3" data-sakelar-bi={kunci}>
      <div className="min-w-0"><p className="text-sm font-semibold text-white">{label}<BelumDiatur /></p><p className="mt-0.5 text-xs text-gray-500">{ket}</p></div>
      <button type="button" role="switch" aria-checked={nyala} aria-label={label} disabled={!pm || sibuk === kunci} onClick={() => simpan(kunci, nyala ? "false" : "true")}
        className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors disabled:opacity-50 cursor-pointer ${nyala ? "border-emerald-500/50 bg-emerald-500/60" : "border-white/15 bg-white/[0.08]"}`}>
        <span className={`absolute top-0.5 h-4.5 w-4.5 rounded-full bg-white shadow transition-all ${nyala ? "left-[22px]" : "left-0.5"}`} style={{ width: 18, height: 18 }} />
      </button>
    </div>
  );

  return (
    <div className="space-y-4" data-pengaturan-bi>
      <PesanGalat pesan={galat} />
      <Bagian judul="Butir yang belum diatur Pedoman" sub={pm ? "Diubah oleh PM. Setiap perubahan tercatat di Log Aktivitas." : "Hanya PM yang dapat mengubah pengaturan ini."}>
        <div className="grid gap-3 md:grid-cols-3">
          <label className={`${kelasLabel} content-start`}><span>Penguji QC studio project<BelumDiatur /></span>{pilih("penguji_qc", s.penguji_qc, PENGUJI)}
            <span className="font-normal leading-snug text-gray-500">KPI MP5 menaruh QC pada Leader Marketplace; bawaan mengikuti itu.</span></label>
          <label className={`${kelasLabel} content-start`}><span>Pengunggah Behance<BelumDiatur /></span>{pilih("pengunggah_behance", s.pengunggah_behance, PENGUNGGAH)}
            <span className="font-normal leading-snug text-gray-500">Behance tercatat sebagai kanal Sosmed. Belum ditetapkan = PIC, Leader Service, Leader Sosmed, atau PM boleh mencatat tautan.</span></label>
          <label className={`${kelasLabel} content-start`}><span>Pengunggah Dribbble<BelumDiatur /></span>{pilih("pengunggah_dribbble", s.pengunggah_dribbble, PENGUNGGAH)}
            <span className="font-normal leading-snug text-gray-500">Sama seperti Behance.</span></label>
        </div>
        {sakelar("anggota_boleh_ambil", s.anggota_boleh_ambil, "Anggota boleh mengajukan diri mengambil ide", "Tetap butuh persetujuan Leader Service. Bawaan: boleh.")}
        {sakelar("skor_bantu", s.skor_bantu, "Skor bantu prioritas", "Dampak (1–5) × Keyakinan (1–5) ÷ Usaha (S=1, M=2, L=3). Hanya membantu mengurutkan di layar rapat; keputusan tetap di PM. Bawaan: aktif.")}
        <div className="flex flex-wrap items-end justify-between gap-3 rounded-lg border border-white/10 p-3" data-sakelar-bi="batas_jeda_hari">
          <label className={`${kelasLabel} max-w-xs`}><span>Batas &quot;dijeda terlalu lama&quot; (hari kerja)<BelumDiatur /></span>
            <input type="number" min={1} max={60} className={kelasInput} value={batas} disabled={!pm} onChange={(e) => setBatas(e.target.value)} />
            <span className="font-normal text-gray-500">Dipakai di Agenda Jumat. Bawaan: 5.</span></label>
          {pm && <button type="button" className={kelasTombol} disabled={sibuk === "batas_jeda_hari" || batas === String(s.batas_jeda_hari)} onClick={() => simpan("batas_jeda_hari", batas)}>Simpan</button>}
        </div>
      </Bagian>

      <Bagian judul={`Anggota Service (${k.data.anggota.filter((a) => a.aktif).length} aktif)`} sub="Dipakai Kapasitas, penugasan, dan SV4. Diisi awal dari penempatan divisi Service; Anggota Service melihat menu Studio Project setelah Management dibuka untuk anggota.">
        {k.data.anggota.length === 0 ? <Kosong>Belum ada anggota.</Kosong> : (
          <ul className="divide-y divide-white/5 rounded-lg border border-white/10">
            {k.data.anggota.map((a) => (
              <li key={a.id_karyawan} className="flex items-center justify-between gap-2 px-3 py-2 text-sm" data-anggota-bi={a.id_karyawan}>
                <span className="min-w-0 text-gray-200">{a.nama} {!a.aktif && <Lencana>Nonaktif</Lencana>}</span>
                {bolehAnggota && <button type="button" className={kelasTombol} disabled={sibuk === a.id_karyawan} onClick={() => ubahAnggota(a.id_karyawan, !a.aktif)}>{a.aktif ? "Nonaktifkan" : "Aktifkan"}</button>}
              </li>
            ))}
          </ul>
        )}
        {bolehAnggota && (
          <div className="flex flex-col gap-2 sm:flex-row">
            <select className={kelasInput} value={tambah} onChange={(e) => setTambah(e.target.value)} aria-label="Tambah anggota" data-tambah-anggota-bi>
              <option value="">Tambah dari daftar karyawan…</option>{calon.map((e) => <option key={e.idKaryawan} value={e.idKaryawan}>{e.nama}{e.jabatan ? ` — ${e.jabatan}` : ""}</option>)}
            </select>
            <button type="button" className={kelasTombolUtama} disabled={!tambah || sibuk === tambah} onClick={() => ubahAnggota(tambah, true)}>Tambah</button>
          </div>
        )}
      </Bagian>

      <Bagian judul="Kalender libur" sub="Memakai tabel hari libur HRIS (dikelola HR di Pengaturan › Hari Libur & Cuti Bersama). Semua hitungan hari kerja, tenggat QC, dan rapat yang digeser memakai daftar ini.">
        {libur.length === 0 ? <Kosong>Tidak ada hari libur terdekat di kalender.</Kosong> : (
          <ul className="grid gap-1.5 text-sm sm:grid-cols-2" data-libur-bi>
            {libur.map((h) => <li key={h.tanggal} className="flex items-center justify-between gap-2 rounded-lg border border-white/10 px-3 py-1.5"><span className="text-gray-200">{tglBi(h.tanggal)} · {h.nama}</span>{h.libur ? <Lencana warna="merah">{LABEL_JENIS[h.jenis]}</Lencana> : <Lencana>Masuk kerja</Lencana>}</li>)}
          </ul>
        )}
        {hr && <ImporLibur k={k} />}
      </Bagian>

      <Bagian judul="Data contoh" sub="6 ide bertanda Contoh agar aplikasi langsung terlihat terpakai. Tidak dihitung di laporan KPI.">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm text-gray-300">{jumlahContoh} ide contoh</span>
          {pm && (jumlahContoh > 0
            ? <button type="button" className={kelasTombol} disabled={sibuk === "contoh"} onClick={() => contoh("hapus")} data-hapus-contoh>Hapus semua contoh</button>
            : <button type="button" className={kelasTombol} disabled={sibuk === "contoh"} onClick={() => contoh("isi")} data-isi-contoh>Isi data contoh</button>)}
        </div>
      </Bagian>
    </div>
  );
}

/** Impor hari libur dari CSV (tanggal,nama,jenis) ke tabel hari_libur — hanya HR (RLS hari_libur). Tanggal yang sudah ada dilewati. */
function ImporLibur({ k }: { k: KonteksBi }) {
  const toast = useToast();
  const [teks, setTeks] = useState("");
  const [hasil, setHasil] = useState<string[]>([]);
  const [sibuk, setSibuk] = useState(false);
  const baris = useMemo(() => teks.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !/^tanggal\b/i.test(l)).map((l) => {
    const [tanggal = "", nama = "", jenis = "nasional"] = l.split(/[,;\t]/).map((x) => x.trim().replace(/^"|"$/g, ""));
    const j = (JENIS_LIBUR.includes(jenis as JenisLibur) ? jenis : jenis.toLowerCase().includes("cuti") ? "cuti_bersama" : jenis.toLowerCase().includes("kantor") ? "kantor" : "nasional") as JenisLibur;
    return { tanggal, nama, jenis: j, sah: /^\d{4}-\d{2}-\d{2}$/.test(tanggal) && !!nama, ada: !!k.peta?.has(tanggal) };
  }), [teks, k.peta]);
  const baca = async (f: File | undefined) => { if (f) setTeks(await f.text()); };
  const impor = async () => {
    setSibuk(true);
    const out: string[] = [];
    for (const b of baris) {
      if (!b.sah) { out.push(`${b.tanggal || "(kosong)"}: format tidak sah`); continue; }
      if (b.ada) { out.push(`${b.tanggal}: sudah ada, dilewati`); continue; }
      const r = await tambahLibur(supabase, { tanggal: b.tanggal, nama: b.nama, jenis: b.jenis });
      out.push(`${b.tanggal}: ${r.ok ? "ditambahkan" : r.pesan}`);
    }
    setSibuk(false); setHasil(out);
    toast.sukses("Impor selesai. Muat ulang untuk menerapkan ke hitungan hari kerja.");
    await k.muatUlang();
  };
  return (
    <details className="rounded-lg border border-white/10 p-3" data-impor-libur>
      <summary className="cursor-pointer select-none text-xs font-semibold text-gray-300">Impor hari libur dari CSV (HR)</summary>
      <div className="mt-3 space-y-2">
        <p className="text-xs text-gray-500">Kolom: <span className="font-mono">tanggal,nama,jenis</span> — tanggal YYYY-MM-DD; jenis nasional / cuti_bersama / kantor. Tanggal yang sudah ada dilewati.</p>
        <input type="file" accept=".csv,text/csv,text/plain" onChange={(e) => baca(e.target.files?.[0])} className="text-xs text-gray-400" />
        <textarea className={`${kelasInput} min-h-[96px] font-mono text-xs`} value={teks} onChange={(e) => setTeks(e.target.value)} placeholder={"tanggal,nama,jenis\n2027-03-10,Hari Suci Nyepi,nasional"} aria-label="Isi CSV hari libur" />
        {baris.length > 0 && <p className="text-xs text-gray-400">{baris.filter((b) => b.sah && !b.ada).length} baru · {baris.filter((b) => b.ada).length} sudah ada · {baris.filter((b) => !b.sah).length} tidak sah</p>}
        <button type="button" className={kelasTombol} disabled={sibuk || !baris.some((b) => b.sah && !b.ada)} onClick={impor}>{sibuk ? "Mengimpor…" : "Impor"}</button>
        {hasil.length > 0 && <ul className="max-h-40 overflow-auto text-xs text-gray-400">{hasil.map((h, n) => <li key={n}>{h}</li>)}</ul>}
      </div>
    </details>
  );
}
