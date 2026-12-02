// src/app/admin/karyawan/page.tsx
"use client";

import { useState, useEffect } from "react";
import { Clock } from "lucide-react";
import { supabase } from "@/lib/supabase";
import PerformancePanel from "@/components/PerformancePanel";
import { logAudit } from "@/lib/audit";
import { headerAuth } from "@/lib/authHeader";
import Avatar from "@/components/Avatar";
import { unggahMediaPublik } from "@/lib/media";
import { useToast } from "@/components/Toast";
import { teksTanggal } from "@/lib/tanggalTampil";
import { KerangkaTabel, KerangkaKepala, KeadaanKosong } from "@/components/Kerangka";
import { ambilAturanJamKerjaDetail } from "@/lib/jamKerja";
import { kolomAksesAda } from "@/lib/aksesLogin";
import { BagianAksesForm, DialogAkses, KeteranganAkses, LencanaAkses, PanelAkses, TombolAkses, useEmailSaya, type ModeAkses } from "@/components/admin/AksesLogin";
import dynamic from "next/dynamic";
// Akses AdSense: dimuat hanya saat form Edit karyawan dibuka; tidak tampil bila adsense-1.sql belum dipasang atau bukan akun @invisual.studio.
const AksesAdsense = dynamic(() => import("@/components/adsense/AksesAdsense"), { ssr: false });

export default function AdminKaryawanPage() {
  const toast = useToast();
  const [employees, setEmployees] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  // State untuk Modal Form (Tambah/Edit)
  const [showModal, setShowModal] = useState(false);
  const [showArchived, setShowArchived] = useState(false); // filter daftar: false=aktif, true=arsip
  const [isEditMode, setIsEditMode] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // State Profil Detail
  const [selectedProfile, setSelectedProfile] = useState<any | null>(null);

  // Akses login (akses-login.sql) — terpisah dari Arsip. Menu tersembunyi bila kolomnya belum ada.
  const [aksesTarget, setAksesTarget] = useState<{ emp: any; mode: ModeAkses } | null>(null);
  const emailSaya = useEmailSaya();

  // Pencarian & Filter
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStatusFilter, setSelectedStatusFilter] = useState("Semua");

  // POPUP TOAST & KONFIRMASI HAPUS CUSTOM
  const [deleteConfirm, setDeleteConfirm] = useState<{ show: boolean; id: string; nama: string } | null>(null);

  // Diarahkan ke toast global standar. Tanda tangan lama (msg, type)
  // dipertahankan agar semua pemanggilan showToast(...) tetap jalan.
  const showToast = (msg: string, type: "success" | "error") => {
    if (type === "error") toast.gagal(msg); else toast.sukses(msg);
  };

  // FITUR NPWP TELAH DIHAPUS DARI STATE
  const [formData, setFormData] = useState({
    idKaryawan: "", nama: "", panggilan: "", email: "", noPonsel: "", nikKtp: "",
    alamatDomisili: "", jabatan: "UI/UX Designer", status: "PKWT (Kontrak)",
    tanggalBergabung: "", sisaCuti: 12, gajiPokok: "", namaBank: "", 
    noRekening: "", isAktif: true, role: "member",
    institusiMagang: "", tanggalSelesaiMagang: "",
    boardAccess: [] as string[], contentHub: true, corporateAccess: false,
    jamMasuk: "09:00", jamKeluar: "17:00", avatarUrl: "", tanggalLahir: "", accBrief: false,
    tanggalBerakhirKontrak: "",
    tempatLahir: "", alamatKtp: "", domisiliSamaKtp: false,
    pendidikanNama: "", pendidikanJurusan: "", pendidikanStatus: "",
    toleransiTelat: 5,
    isFreelancer: false
  });
  const [roleMap, setRoleMap] = useState<Record<string, string>>({}); // user_id -> role Tracker
  const [allBoards, setAllBoards] = useState<string[]>([]); // nama board Daily Task untuk pembatasan akses
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  // Bawaan jam kerja untuk karyawan BARU — dari Pengaturan bila HR sudah menyimpannya,
  // selain itu tetap bawaan lama (09:00, 17:00, 5 menit).
  const [bawaanJK, setBawaanJK] = useState({ jamMasuk: "09:00", jamKeluar: "17:00", toleransiTelat: 5 });

  const fetchEmployees = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase.from("employees").select("*").order("nama", { ascending: true });
      if (error) throw error;
      setEmployees(data || []);
      const { data: mem } = await supabase.from("members").select("id, role");
      if (mem) { const map: Record<string, string> = {}; mem.forEach((m: any) => { map[m.id] = m.role; }); setRoleMap(map); }
      const { data: bnodes } = await supabase.from("tree_nodes").select("name").eq("kind", "board");
      const names = Array.from(new Set((bnodes || []).map((b: any) => String(b.name || "").trim()).filter(Boolean)));
      setAllBoards(names.sort((a, b) => a.localeCompare(b)));
    } catch (error: any) {
      showToast("Gagal mengambil data dari server.", "error");
    } finally {
      setIsLoading(false);
    }
  };

  const fetchEmployeesBackground = async () => {
    try {
      const { data, error } = await supabase.from("employees").select("*").order("nama", { ascending: true });
      if (!error && data) setEmployees(data);
    } catch (error) {}
  };

  useEffect(() => {
    ambilAturanJamKerjaDetail(supabase).then(({ aturan, diatur }) => {
      setBawaanJK({
        jamMasuk: diatur.jamMasuk ? aturan.jamMasuk : "09:00",
        jamKeluar: diatur.jamPulang ? aturan.jamPulang : "17:00",
        toleransiTelat: diatur.toleransiMenit ? aturan.toleransiMenit : 5,
      });
    });
  }, []);

  useEffect(() => {
    fetchEmployees();

    const channel = supabase
      .channel('realtime-karyawan')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'employees' },
        (payload) => {
          fetchEmployeesBackground(); 
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    if (employees.length > 0) {
      const params = new URLSearchParams(window.location.search);
      const editId = params.get("edit");
      if (editId) {
        const empToEdit = employees.find(e => e.idKaryawan === editId);
        if (empToEdit) {
          setSearchQuery(empToEdit.nama);
          openEditModal(empToEdit);
          window.history.replaceState(null, '', '/admin/karyawan');
        }
      }
    }
  }, [employees]);

  const calculateMasaKerja = (joinDateString: string) => {
    if (!joinDateString || joinDateString === "") return "Belum ditentukan HRD";
    const joinDate = new Date(joinDateString);
    const now = new Date();
    if (isNaN(joinDate.getTime())) return "Format Tanggal Invalid";

    let years = now.getFullYear() - joinDate.getFullYear();
    let months = now.getMonth() - joinDate.getMonth();
    
    if (months < 0) { years--; months += 12; }
    if (years === 0 && months === 0) return "Pegawai Baru (< 1 Bulan)";
    return `${years > 0 ? years + " Tahun " : ""}${months > 0 ? months + " Bulan" : ""}`.trim();
  };

  const formatRupiah = (angka: number) => {
    if (!angka) return "Rp 0";
    return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(angka);
  };

  const openAddModal = () => {
    setIsEditMode(false);
    setFormData({
      idKaryawan: "", nama: "", panggilan: "", email: "", noPonsel: "", nikKtp: "",
      alamatDomisili: "", jabatan: "UI/UX Designer", status: "PKWT (Kontrak)",
      tanggalBergabung: new Date().toISOString().split('T')[0],
      sisaCuti: 12, gajiPokok: "", namaBank: "", noRekening: "", isAktif: true, role: "member",
      institusiMagang: "", tanggalSelesaiMagang: "",
      boardAccess: [] as string[], contentHub: true, corporateAccess: false,
      jamMasuk: bawaanJK.jamMasuk, jamKeluar: bawaanJK.jamKeluar, avatarUrl: "", tanggalLahir: "", accBrief: false,
      tanggalBerakhirKontrak: "",
      tempatLahir: "", alamatKtp: "", domisiliSamaKtp: false,
      pendidikanNama: "", pendidikanJurusan: "", pendidikanStatus: "",
      toleransiTelat: bawaanJK.toleransiTelat,
      isFreelancer: false
    });
    setShowModal(true);
  };

  const openEditModal = (emp: any) => {
    setIsEditMode(true);
    headerAuth(false).then((h) => fetch(`/api/employees?idKaryawan=${encodeURIComponent(emp.idKaryawan)}`, { headers: h }))
      .then((r) => r.json())
      .then((d) => { if (d && !d.error) setFormData((prev) => ({ ...prev, boardAccess: Array.isArray(d.boardAccess) ? d.boardAccess : [], contentHub: d.contentHub !== false, corporateAccess: d.corporateAccess === true, accBrief: d.accBrief === true, role: d.role || prev.role })); })
      .catch(() => {});
    setFormData({
      idKaryawan: emp.idKaryawan || "",
      nama: emp.nama || "",
      panggilan: emp.panggilan || "",
      email: emp.email || "",
      noPonsel: emp.noPonsel || "",
      nikKtp: emp.nikKtp || "",
      alamatDomisili: emp.alamatDomisili || "",
      jabatan: emp.jabatan || emp.departemen || "UI/UX Designer", 
      status: emp.status || "PKWT (Kontrak)",
      tanggalBergabung: emp.tanggalBergabung || "",
      sisaCuti: emp.sisaCuti !== undefined && emp.sisaCuti !== null ? emp.sisaCuti : 12,
      gajiPokok: emp.gajiPokok || emp.gajipokok || "", 
      namaBank: emp.namaBank || "",
      noRekening: emp.noRekening || "",
      isAktif: emp.isAktif ?? true,
      role: (emp.user_id && roleMap[emp.user_id]) || "member",
      institusiMagang: emp.institusiMagang || "",
      tanggalSelesaiMagang: emp.tanggalSelesaiMagang || "",
      boardAccess: [], contentHub: true, corporateAccess: false,
      jamMasuk: emp.jamMasuk || "09:00", jamKeluar: emp.jamKeluar || "17:00", fleksibel: emp.fleksibel === true,
      avatarUrl: emp.avatarUrl || "", tanggalLahir: emp.tanggalLahir || "", accBrief: false,
      tanggalBerakhirKontrak: emp.tanggalBerakhirKontrak || "",
      tempatLahir: emp.tempatLahir || "", alamatKtp: emp.alamatKtp || "", domisiliSamaKtp: emp.domisiliSamaKtp === true,
      pendidikanNama: emp.pendidikanNama || "", pendidikanJurusan: emp.pendidikanJurusan || "", pendidikanStatus: emp.pendidikanStatus || "",
      toleransiTelat: emp.toleransiTelat ?? bawaanJK.toleransiTelat,
      isFreelancer: emp.isFreelancer === true
    });
    setShowModal(true);
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) return showToast("File avatar harus berupa gambar.", "error");
    if (file.size > 3 * 1024 * 1024) return showToast("Ukuran gambar maksimal 3MB.", "error");
    setUploadingAvatar(true);
    try {
      // Avatar → Cloudinary (dikompres otomatis, maks 512 px). Tak bisa/gagal → alur lama (Supabase).
      const cdn = await unggahMediaPublik(supabase, file, "avatar");
      if (cdn) { setFormData((f) => ({ ...f, avatarUrl: cdn.url })); return; }
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
      const safe = String(formData.idKaryawan || "new-" + Date.now()).replace(/[^a-zA-Z0-9-_]/g, "");
      const path = `avatars/${safe}-${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from("doc-assets").upload(path, file, { upsert: true });
      if (error) throw error;
      const { data } = supabase.storage.from("doc-assets").getPublicUrl(path);
      setFormData((f) => ({ ...f, avatarUrl: data.publicUrl }));
    } catch (err: any) {
      showToast("Gagal upload avatar: " + (err?.message || "coba lagi") + " (pastikan bucket doc-assets ada & publik)", "error");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveData = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    // FITUR NPWP TELAH DIHAPUS DARI PAYLOAD
    const payload = {
      idKaryawan: formData.idKaryawan,
      nama: formData.nama,
      panggilan: formData.panggilan?.trim() || null,
      email: formData.email.trim().toLowerCase(),
      noPonsel: formData.noPonsel || null,
      nikKtp: formData.nikKtp ? String(formData.nikKtp) : null,
      tanggalLahir: formData.tanggalLahir || null, 
      alamatDomisili: formData.domisiliSamaKtp ? (formData.alamatKtp || null) : (formData.alamatDomisili || null),
      tempatLahir: formData.tempatLahir || null,
      alamatKtp: formData.alamatKtp || null,
      domisiliSamaKtp: !!formData.domisiliSamaKtp,
      pendidikanNama: formData.pendidikanNama || null,
      pendidikanJurusan: formData.pendidikanJurusan || null,
      pendidikanStatus: formData.pendidikanStatus || null,
      toleransiTelat: Number.isFinite(Number(formData.toleransiTelat)) ? Number(formData.toleransiTelat) : 5,
      isFreelancer: formData.isFreelancer === true,
      jabatan: formData.jabatan || null, 
      status: formData.status,
      tanggalBergabung: formData.tanggalBergabung ? formData.tanggalBergabung : null,
      sisaCuti: Number(formData.sisaCuti),
      gajipokok: formData.gajiPokok ? Number(formData.gajiPokok) : 0,
      namaBank: formData.namaBank || null,
      noRekening: formData.noRekening || null,
      isAktif: formData.isAktif,
      // Khusus magang — dikosongkan otomatis kalau status bukan Internship
      institusiMagang: formData.status === "Internship" ? (formData.institusiMagang || null) : null,
      tanggalSelesaiMagang: formData.status === "Internship" ? (formData.tanggalSelesaiMagang || null) : null,
      // Khusus PKWT — tanggal berakhir kontrak (untuk pengingat H-7).
      tanggalBerakhirKontrak: formData.status === "PKWT (Kontrak)" ? (formData.tanggalBerakhirKontrak || null) : null,
      jamMasuk: formData.jamMasuk || "09:00",
      jamKeluar: formData.jamKeluar || "17:00",
      fleksibel: formData.fleksibel === true,
      avatarUrl: formData.avatarUrl || null
    };

    try {
      const res = await fetch('/api/employees', {
        method: isEditMode ? 'PATCH' : 'POST',
        headers: await headerAuth(),
        body: JSON.stringify(
          isEditMode
            ? { ...payload, idKaryawan: formData.idKaryawan, role: formData.role, boardAccess: formData.boardAccess, contentHub: formData.contentHub, corporateAccess: formData.corporateAccess, accBrief: formData.accBrief }
            : { ...payload, role: formData.role, boardAccess: formData.boardAccess, contentHub: formData.contentHub, corporateAccess: formData.corporateAccess, accBrief: formData.accBrief }
        ),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || 'Gagal menyimpan data.');
      setShowModal(false);
      showToast(
        isEditMode
          ? "Data karyawan & role berhasil diperbarui!"
          : "Karyawan baru dibuat — akun login & role Tracker aktif.",
        "success"
      );
      logAudit(isEditMode ? "Ubah Data Karyawan" : "Tambah Karyawan", formData.nama);
      fetchEmployeesBackground();
    } catch (err: any) {
      showToast(`Gagal menyimpan: ${err.message}`, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const executeDelete = async () => {
    if (!deleteConfirm) return;
    const { id, nama } = deleteConfirm;

    setEmployees(prev => prev.filter(emp => emp.idKaryawan !== id));
    setDeleteConfirm(null);
    showToast(`Menghapus ${nama}…`, "success");

    try {
      const res = await fetch('/api/employees', {
        method: 'DELETE',
        headers: await headerAuth(),
        body: JSON.stringify({ idKaryawan: id }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || 'Gagal menghapus.');
      logAudit("Hapus Karyawan", nama);
      showToast(`${nama} dihapus permanen (akun & role Tracker ikut terhapus).`, "success");
    } catch (err: any) {
      showToast(`Gagal menghapus data: ${err.message}`, "error");
      fetchEmployeesBackground();
    }
  };

  const filteredEmployees = employees.filter((emp) => {
    const isActive = emp.isAktif !== false;
    if (showArchived ? isActive : !isActive) return false;
    const matchQuery = 
      emp.nama?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      emp.idKaryawan?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      emp.email?.toLowerCase().includes(searchQuery.toLowerCase());
    if (selectedStatusFilter === "Semua") return matchQuery;
    return matchQuery && emp.status === selectedStatusFilter;
  });

  // Pengingat kontrak: karyawan PKWT (aktif) yang kontraknya berakhir dalam <= 7
  // hari ke depan (termasuk hari ini). Dihitung dari SEMUA karyawan (bukan hasil
  // filter) supaya pengingat tetap tampil apa pun filter/pencariannya.
  const pengingatKontrak = (() => {
    const kini = new Date(); kini.setHours(0, 0, 0, 0);
    return employees
      .filter((e) => e.status === "PKWT (Kontrak)" && e.tanggalBerakhirKontrak && e.isAktif !== false)
      .map((e) => {
        const [yy, mm, dd] = String(e.tanggalBerakhirKontrak).split("-").map(Number);
        const akhir = new Date(yy, (mm || 1) - 1, dd || 1); // tengah malam LOKAL
        const sisa = Math.round((akhir.getTime() - kini.getTime()) / 86400000);
        return { emp: e, sisa };
      })
      .filter((x) => x.sisa >= 0 && x.sisa <= 7)
      .sort((a, b) => a.sisa - b.sisa);
  })();
  const idKontrakSegera = new Set(pengingatKontrak.map((x) => x.emp.idKaryawan));
  const aksesSiap = kolomAksesAda(employees);
  const pilihAkses = (emp: any, mode: ModeAkses) => setAksesTarget({ emp, mode });
  const selesaiAkses = async () => {
    const id = aksesTarget?.emp?.idKaryawan;
    setAksesTarget(null);
    try {
      const { data, error } = await supabase.from("employees").select("*").order("nama", { ascending: true });
      if (error || !data) return;
      setEmployees(data);
      // Form ubah yang sedang terbuka untuk orang yang sama → samakan status Arsip agar tidak tertimpa saat disimpan.
      const baru = data.find((e: any) => e.idKaryawan === id);
      if (baru) {
        setFormData((prev) => (prev.idKaryawan === id ? { ...prev, isAktif: baru.isAktif !== false } : prev));
        setSelectedProfile((prev: any) => (prev && prev.idKaryawan === id ? baru : prev));
      }
    } catch { /* realtime akan menyusul */ }
  };

  // =========================================================================
  // EFEK TRANSISI HALAMAN MENGGUNAKAN LOGO BERPUTAR LENGKAP (Layar Penuh)
  // =========================================================================
  if (isLoading) {
    return (
      <div className="w-full flex flex-col gap-6 pb-28 md:pb-10 font-sans text-gray-300 animate-in fade-in duration-300">
        <KerangkaKepala />
        <div className="p-4 md:p-6 rounded-xl border border-white/10 bg-white/[0.03]">
          <KerangkaTabel baris={5} label="Memuat daftar karyawan…" />
        </div>
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col gap-6 pb-28 md:pb-10 font-sans text-gray-300 animate-in fade-in duration-500 relative">
      
      {/* SISTEM TOAST NOTIFIKASI ELEGAN */}
      {/* HEADER UTAMA */}
      <div className="p-6 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 relative overflow-hidden rounded-xl border border-white/10 bg-white/[0.03] transition-all duration-300 hover:-translate-y-0.5 hover:border-white/20 kartu-glow">
        <div>
          <h1 className="font-display text-2xl font-bold text-white tracking-tight">Karyawan</h1>
          <p className="text-xs text-gray-400 mt-1">
            {showArchived ? `${filteredEmployees.length} karyawan diarsipkan` : `${filteredEmployees.length} dari ${employees.filter((e) => e.isAktif !== false).length} karyawan aktif`}
            {(searchQuery || selectedStatusFilter !== "Semua") && <span className="text-gray-500"> · tersaring</span>}
          </p>
        </div>
        
        <div className="flex flex-wrap gap-3 relative z-10 w-full lg:w-auto">
          <button onClick={() => setShowArchived((v) => !v)} className={`w-full lg:w-auto px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 border ${showArchived ? "bg-amber-500/15 text-amber-300 border-amber-500/30" : "bg-white/5 text-gray-300 border-white/10 hover:bg-white/10"}`}>
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" d="M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5M10 11.25h4M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z" /></svg>
            {showArchived ? "Lihat Aktif" : "Arsip"}
          </button>
          <button onClick={openAddModal} className="w-full lg:w-auto bg-white text-black hover:bg-gray-200 px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 shadow-lg">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" /></svg>
            Tambah Karyawan Baru
          </button>
        </div>
      </div>

      {/* FILTER & PENCARIAN */}
      {pengingatKontrak.length > 0 && (
        <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/[0.07]">
          <div className="flex items-center gap-2 mb-2.5">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 text-amber-400 shrink-0"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" /></svg>
            <p className="text-sm font-bold text-amber-300">Pengingat Kontrak — {pengingatKontrak.length} karyawan PKWT akan habis masa kontrak dalam 7 hari</p>
          </div>
          <div className="flex flex-col gap-1.5">
            {pengingatKontrak.map(({ emp, sisa }) => (
              <div key={emp.idKaryawan} className="flex items-center justify-between gap-3 text-xs bg-black/20 rounded-lg px-3 py-2">
                <span className="font-bold text-white truncate">{emp.nama} <span className="text-gray-500 font-normal">· {emp.jabatan || "-"}</span></span>
                <span className="text-amber-300 font-mono shrink-0">{sisa === 0 ? "Berakhir HARI INI" : `${sisa} hari lagi`} ({teksTanggal(emp.tanggalBerakhirKontrak, { hari: false })})</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {aksesSiap && <PanelAkses employees={employees} emailSaya={emailSaya} onPilih={pilihAkses} />}

      <div className="flex flex-col md:flex-row gap-4 items-center">
        <div className="w-full md:flex-1 relative">
          <input type="text" placeholder="Cari nama atau ID karyawan..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full bg-latar border border-white/10 rounded-xl pl-10 pr-4 py-3 text-sm text-white focus:outline-none focus:border-white/30 transition-colors shadow-sm" />
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4 absolute left-4 top-3.5 text-gray-500"><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" /></svg>
        </div>
        <select value={selectedStatusFilter} onChange={(e) => setSelectedStatusFilter(e.target.value)} className="w-full md:w-56 bg-latar border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/30 shadow-sm">
          <option value="Semua">Semua Status Kontrak</option>
          <option value="PKWT (Kontrak)">PKWT (Kontrak)</option>
          <option value="Tetap">Tetap</option>
          <option value="Tetap Percobaan (Probation)">Tetap Percobaan</option>
          <option value="Internship">Internship (Magang)</option>
        </select>
      </div>

      {/* TABEL DATA KARYAWAN */}
      <div className="p-4 md:p-6 overflow-hidden relative rounded-xl border border-white/10 bg-white/[0.03] transition-all duration-300 hover:-translate-y-0.5 hover:border-white/20 kartu-glow">
        {filteredEmployees.length === 0 ? (
          <KeadaanKosong
            judul={showArchived ? "Arsip kosong" : searchQuery || selectedStatusFilter !== "Semua" ? "Tidak ada yang cocok" : "Belum ada karyawan"}
            keterangan={showArchived ? "Karyawan yang dinonaktifkan akan muncul di sini." : searchQuery || selectedStatusFilter !== "Semua" ? "Coba kata kunci lain atau hapus saringan status." : "Tambahkan karyawan pertama untuk mulai mencatat kehadiran."}
            aksi={
              searchQuery || selectedStatusFilter !== "Semua" ? (
                <button type="button" onClick={() => { setSearchQuery(""); setSelectedStatusFilter("Semua"); }} className="px-4 py-2 rounded-xl text-xs font-bold bg-white/5 hover:bg-white/10 text-gray-200 border border-white/10">Hapus saringan</button>
              ) : !showArchived ? (
                <button type="button" onClick={openAddModal} className="px-4 py-2 rounded-xl text-xs font-bold bg-white text-black hover:bg-gray-200">Tambah Karyawan Baru</button>
              ) : undefined
            }
          />
        ) : (
          <>
          <div className="overflow-x-auto custom-scrollbar hidden md:block">
            <table className="w-full text-left text-sm text-gray-300 min-w-[900px] tabel-baris-rapi">
              <thead className="border-b border-white/10 text-gray-500 text-[11px] md:text-xs uppercase tracking-wide">
                <tr>
                  <th className="px-4 py-3 font-bold">Nama</th>
                  <th className="px-4 py-3 font-bold">Kontak</th>
                  <th className="px-4 py-3 font-bold">Jabatan & Status</th>
                  <th className="px-4 py-3 font-bold text-center">Sisa Cuti</th>
                  <th className="px-4 py-3 font-bold text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody>
                {filteredEmployees.map((emp, index) => (
                  <tr key={emp.idKaryawan || `emp-${index}`} className={`group ${idKontrakSegera.has(emp.idKaryawan) ? "bg-amber-500/[0.05]" : ""}`}>
                    
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <Avatar url={emp.avatarUrl} name={emp.nama} className="w-9 h-9 rounded-full bg-white/5 border border-white/10 text-white flex items-center justify-center font-bold text-sm shrink-0 group-hover:bg-white/10 transition-colors" />
                        <button type="button" onClick={() => setSelectedProfile(emp)} title="Lihat profil" className="text-left cursor-pointer group/name">
                          <span className="font-bold text-white text-sm leading-tight group-hover/name:text-tint transition-colors flex items-center gap-2">{emp.nama} <span className="text-[11px] opacity-0 group-hover/name:opacity-100 transition-opacity" aria-hidden>↗</span></span>
                          <span className="block text-xs text-gray-500 font-mono font-medium mt-0.5">{emp.idKaryawan}</span>
                        </button>
                      </div>
                    </td>
                    
                    <td className="px-4 py-3.5">
                      <p className="text-sm text-gray-300 font-medium">{emp.email}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{emp.noPonsel || <span className="italic text-gray-600">Belum diisi</span>}</p>
                    </td>

                    <td className="px-4 py-3.5">
                      <p className="text-sm text-gray-200 font-medium">{emp.jabatan || emp.departemen || <span className="italic text-gray-600">Jabatan belum diisi</span>}</p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wide
                          ${emp.status === 'Tetap' ? 'bg-green-500/10 text-green-400 border border-green-500/10' : 
                            emp.status === 'PKWT (Kontrak)' ? 'bg-yellow-500/10 text-yellow-500 border border-yellow-500/10' : 
                            emp.status === 'Internship' ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20' : 
                            'bg-purple-500/10 text-purple-400 border border-purple-500/10'}`}>
                          {emp.status}
                        </span>
                        {emp.user_id && (
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wide ${roleMap[emp.user_id] === 'manager' ? 'bg-primer-terang/15 text-tint-redup border border-primer-terang/25' : 'bg-white/5 text-gray-400 border border-white/10'}`} title="Peran di Daily Task">
                            {roleMap[emp.user_id] === 'manager' ? 'Manager' : 'Member'}
                          </span>
                        )}
                        {aksesSiap && <LencanaAkses emp={emp} />}
                      </div>
                    </td>

                    <td className="px-4 py-3.5 text-center">
                      <span className="inline-block px-2.5 py-1 bg-input border border-white/10 text-gray-300 font-mono text-xs font-medium rounded-lg tabular-nums">
                        {emp.sisaCuti} hari
                      </span>
                    </td>

                    <td className="px-4 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {aksesSiap && <TombolAkses emp={emp} emailSaya={emailSaya} onPilih={pilihAkses} />}
                        <button onClick={() => openEditModal(emp)} className="sentuh text-gray-400 hover:text-white p-2 rounded-lg hover:bg-white/10 transition-all border border-transparent hover:border-white/10" title="Ubah data" aria-label={`Ubah data ${emp.nama}`}>
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.832 19.82a4.5 4.5 0 01-1.89.112l-2.848.316.316-2.848a4.5 4.5 0 011.112-1.89l12.48-12.48zM16.862 4.487L19.5 7.125" /></svg>
                        </button>
                        <span className="w-px h-5 bg-white/10 mx-1" aria-hidden />
                        <button onClick={() => setDeleteConfirm({ show: true, id: emp.idKaryawan, nama: emp.nama })} className="sentuh text-red-400/70 hover:text-red-300 p-2 rounded-lg hover:bg-red-500/10 transition-all border border-transparent hover:border-red-500/20" title="Hapus karyawan (permanen)" aria-label={`Hapus ${emp.nama}`}>
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" /></svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* TAMPILAN KARTU — KHUSUS MOBILE */}
          <div className="md:hidden space-y-3">
            {filteredEmployees.map((emp, index) => (
              <div key={emp.idKaryawan || `m-${index}`} className="bg-input border border-white/10 rounded-2xl p-4 mo-fade-up">
                <div className="flex items-start gap-3">
                  <Avatar url={emp.avatarUrl} name={emp.nama} className="w-11 h-11 rounded-full bg-white/5 border border-white/10 text-white flex items-center justify-center font-bold text-base shrink-0" />
                  <div className="flex-1 min-w-0" onClick={() => setSelectedProfile(emp)}>
                    <p className="font-bold text-white text-sm leading-tight truncate">{emp.nama} <span className="text-[11px] text-gray-500">↗</span></p>
                    <p className="text-[11px] text-gray-500 font-mono mt-0.5 truncate">{emp.idKaryawan}</p>
                    <p className="text-[11px] text-gray-400 mt-1 truncate">{emp.email}</p>
                  </div>
                  {emp.user_id && (
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md uppercase shrink-0 ${roleMap[emp.user_id] === 'manager' ? 'bg-primer/15 text-tint-redup border border-primer/25' : 'bg-white/5 text-gray-400 border border-white/10'}`}>
                      {roleMap[emp.user_id] === 'manager' ? 'Mgr' : 'Member'}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 mt-3">
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md uppercase ${emp.status === 'Tetap' ? 'bg-green-500/10 text-green-400' : emp.status === 'PKWT (Kontrak)' ? 'bg-yellow-500/10 text-yellow-500' : emp.status === 'Internship' ? 'bg-cyan-500/10 text-cyan-400' : 'bg-purple-500/10 text-purple-400'}`}>{emp.status}</span>
                  <span className="text-[11px] text-gray-400 truncate max-w-[45%]">{emp.jabatan || "—"}</span>
                  <span className="text-[11px] text-gray-500 ml-auto whitespace-nowrap">Cuti: {emp.sisaCuti} hari</span>
                  {aksesSiap && <LencanaAkses emp={emp} />}
                </div>
                <div className="flex gap-2 mt-3 pt-3 border-t border-white/5">
                  <button onClick={() => openEditModal(emp)} className="flex-1 flex items-center justify-center gap-1.5 py-2.5 bg-primer/10 hover:bg-primer/20 active:scale-95 text-tint-redup rounded-lg text-xs font-bold border border-primer/20 transition-all">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.832 19.82a4.5 4.5 0 01-1.89.112l-2.848.316.316-2.848a4.5 4.5 0 011.112-1.89l12.48-12.48z" /></svg>
                    Edit Data
                  </button>
                  {aksesSiap && <TombolAkses emp={emp} emailSaya={emailSaya} onPilih={pilihAkses} varian="teks" />}
                  <button onClick={() => setDeleteConfirm({ show: true, id: emp.idKaryawan, nama: emp.nama })} className="px-4 py-2.5 bg-red-500/10 hover:bg-red-500/20 active:scale-95 text-red-400 rounded-lg text-xs font-bold border border-red-500/20 transition-all">
                    Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>
          </>
        )}
      </div>

      {/* MODAL KONFIRMASI HAPUS CUSTOM */}
      {deleteConfirm?.show && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-input border border-white/10 w-full max-w-sm rounded-2xl shadow-2xl p-8 relative flex flex-col items-center text-center animate-in zoom-in-95">
            <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center text-red-500 mb-5 border border-red-500/20 shadow-[0_0_20px_rgba(239,68,68,0.2)]">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-8 h-8"><path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" /></svg>
            </div>
            <h2 className="text-xl font-bold text-white mb-2 tracking-tight">Hapus Karyawan?</h2>
            <p className="text-sm text-gray-400 mb-8 leading-relaxed">
              Anda yakin ingin menghapus <span className="text-white font-bold">{deleteConfirm.nama}</span> dari database? Tindakan ini bersifat permanen dan tidak dapat dibatalkan.
            </p>
            <div className="flex w-full gap-3">
              <button onClick={() => setDeleteConfirm(null)} className="flex-1 py-2.5 bg-white/5 hover:bg-white/10 text-gray-300 font-bold rounded-xl transition-colors text-sm border border-white/10">Batal</button>
              <button onClick={executeDelete} className="flex-1 py-2.5 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl transition-all shadow-[0_0_15px_rgba(239,68,68,0.4)] text-sm">Ya, Hapus Permanen</button>
            </div>
          </div>
        </div>
      )}

      {/* WINDOW MODAL PROFIL DETAIL KARYAWAN */}
      {selectedProfile && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-kartu border border-white/10 rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            
            <div className="p-6 border-b border-white/5 bg-kartu flex justify-between items-center">
              <div className="flex items-center gap-4">
                <Avatar url={selectedProfile.avatarUrl} name={selectedProfile.nama} className="w-14 h-14 rounded-full bg-white/10 border border-white/20 text-white flex items-center justify-center font-black text-2xl shadow-inner" />
                <div>
                  <h2 className="text-xl font-black text-white tracking-tight">{selectedProfile.nama}</h2>
                  <p className="text-xs font-mono text-gray-400 font-medium mt-0.5">{selectedProfile.idKaryawan} • {selectedProfile.jabatan || selectedProfile.departemen || "Belum ada jabatan"}</p>
                </div>
              </div>
              <button onClick={() => setSelectedProfile(null)} className="text-gray-500 hover:text-white p-2 bg-white/5 rounded-xl transition-colors border border-white/10">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>

            <div className="p-6 space-y-6 overflow-y-auto max-h-[65vh] custom-scrollbar text-sm bg-latar">
              
              <div className="bg-input p-5 rounded-2xl border border-white/10 space-y-4">
                <h4 className="text-[11px] font-bold text-gray-500 tracking-wider uppercase font-mono">A. Identitas & Kontak Personal</h4>
                <div className="grid grid-cols-2 gap-y-4 gap-x-4">
                  <div>
                    <p className="text-[11px] text-gray-500 font-bold uppercase mb-1">Nomor KTP (NIK)</p>
                    <p className="text-gray-200 font-mono font-medium">{selectedProfile.nikKtp || "— Belum diisi —"}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-gray-500 font-bold uppercase mb-1">No. Handphone / WA</p>
                    <p className="text-gray-200 font-medium">{selectedProfile.noPonsel || "— Belum diisi —"}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-gray-500 font-bold uppercase mb-1">Tempat Lahir</p>
                    <p className="text-gray-200 font-medium">{selectedProfile.tempatLahir || "— Belum diisi —"}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-gray-500 font-bold uppercase mb-1">Pendidikan</p>
                    <p className="text-gray-200 font-medium">{[selectedProfile.pendidikanNama, selectedProfile.pendidikanJurusan, selectedProfile.pendidikanStatus].filter(Boolean).join(" · ") || "— Belum diisi —"}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-[11px] text-gray-500 font-bold uppercase mb-1">Alamat KTP</p>
                    <p className="text-gray-200 font-medium leading-relaxed bg-white/5 p-3 rounded-lg border border-white/10">{selectedProfile.alamatKtp || "— Belum diisi —"}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-[11px] text-gray-500 font-bold uppercase mb-1">Alamat Domisili</p>
                    <p className="text-gray-200 font-medium leading-relaxed bg-white/5 p-3 rounded-lg border border-white/10">{selectedProfile.alamatDomisili || "— Belum diisi —"}</p>
                  </div>
                </div>
              </div>

              <div className="bg-input p-5 rounded-2xl border border-white/10 space-y-4">
                <h4 className="text-[11px] font-bold text-gray-500 tracking-wider uppercase font-mono">B. Kontrak Kepegawaian Invisual</h4>
                <div className="grid grid-cols-2 gap-y-4 gap-x-4">
                  {aksesSiap && <KeteranganAkses emp={selectedProfile} />}
                  <div>
                    <label className="text-[11px] text-gray-500 font-bold uppercase block mb-1">Status Hubungan Kerja</label>
                    <span className="inline-block text-[11px] font-bold bg-white/10 text-white border border-white/20 px-2.5 py-1 rounded-md uppercase tracking-wider">{selectedProfile.status}</span>
                  </div>
                  <div>
                    <p className="text-[11px] text-gray-500 font-bold uppercase mb-1">Sisa Jatah Cuti Tahunan</p>
                    <p className="text-gray-200 font-mono font-bold">{selectedProfile.sisaCuti} Hari Kerja</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-gray-500 font-bold uppercase mb-1">Tanggal Resmi Bergabung</p>
                    <p className="text-gray-200 font-medium">{selectedProfile.tanggalBergabung || "— Belum diisi HRD —"}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-gray-500 font-bold uppercase mb-1">Total Masa Kerja Aktif</p>
                    <p className="text-blue-400 font-bold flex items-center gap-1"><Clock className="w-3.5 h-3.5" aria-hidden />{calculateMasaKerja(selectedProfile.tanggalBergabung)}</p>
                  </div>
                </div>
              </div>

              <div className="bg-input p-5 rounded-2xl border border-white/10 space-y-4">
                <h4 className="text-[11px] font-bold text-gray-500 tracking-wider uppercase font-mono">C. Informasi Finansial & Payroll</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-y-4 gap-x-4">
                  <div className="md:col-span-2">
                    <p className="text-[11px] text-gray-500 font-bold uppercase mb-1">Gaji Pokok Utama</p>
                    <p className="text-green-400 font-bold text-base">{formatRupiah(selectedProfile.gajipokok || selectedProfile.gajiPokok || 0)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-gray-500 font-bold uppercase mb-1">Nama Bank Penerima</p>
                    <p className="text-gray-200 font-bold uppercase">{selectedProfile.namaBank || "— Belum diisi —"}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-gray-500 font-bold uppercase mb-1">Nomor Rekening Bank</p>
                    <p className="text-white font-mono font-bold text-base tracking-wider bg-white/5 px-2 py-1 rounded inline-block border border-white/10">{selectedProfile.noRekening || "— Belum diisi —"}</p>
                  </div>
                </div>
              </div>

              <PerformancePanel idKaryawan={selectedProfile.idKaryawan} editable />
            </div>

            <div className="p-4 border-t border-white/5 bg-kartu flex gap-3">
              <button onClick={() => { setSelectedProfile(null); openEditModal(selectedProfile); }} className="w-1/2 py-3 bg-white text-black hover:bg-gray-200 font-bold rounded-xl text-sm transition-all shadow-lg">Edit Seluruh Data</button>
              <button onClick={() => setSelectedProfile(null)} className="w-1/2 py-3 bg-kartu-hover hover:bg-white/5 border border-white/10 text-white font-bold rounded-xl text-sm transition-colors">Tutup Profil</button>
            </div>
          </div>
        </div>
      )}

      {/* FORM MODAL FORMULIR (TAMBAH / EDIT KARYAWAN) */}
      {showModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-input border border-white/10 w-full max-w-3xl rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300">
            <div className="p-6 border-b border-white/5 bg-kartu flex justify-between items-center">
              <div>
                <h2 className="text-lg font-bold text-white tracking-tight">{isEditMode ? "Ubah Data Staf" : "Registrasi Karyawan Baru"}</h2>
              </div>
              <button onClick={() => setShowModal(false)} className="sentuh text-gray-500 hover:text-white p-1 bg-white/5 rounded-lg border border-white/10"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg></button>
            </div>
            
            <form onSubmit={handleSaveData} className="p-6 overflow-y-auto max-h-[70vh] custom-scrollbar space-y-6 bg-latar">

              <div className="bg-input p-5 rounded-xl border border-white/10 flex items-center gap-5">
                <Avatar url={formData.avatarUrl} name={formData.nama} className="w-20 h-20 rounded-full bg-primer/10 border-2 border-primer/20 text-tint-redup flex items-center justify-center font-black text-3xl shrink-0" />
                <div className="flex-1 min-w-0">
                  <h3 className="text-xs font-bold text-gray-400 uppercase mb-1 font-mono">Foto / Avatar</h3>
                  <p className="text-[11px] text-gray-500 mb-3">Gambar persegi, maks 3MB. Kosongkan untuk pakai inisial nama.</p>
                  <div className="flex items-center gap-2 flex-wrap">
                    <label className={`inline-flex items-center gap-2 cursor-pointer text-xs font-bold text-tint-redup bg-primer/10 hover:bg-primer/20 border border-primer/20 px-3 py-2 rounded-lg transition-all ${uploadingAvatar ? "opacity-50 pointer-events-none" : ""}`}>
                      {uploadingAvatar ? "Mengunggah…" : (formData.avatarUrl ? "Ganti Foto" : "Unggah Foto")}
                      <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} disabled={uploadingAvatar} />
                    </label>
                    {formData.avatarUrl && (
                      <button type="button" onClick={() => setFormData({ ...formData, avatarUrl: "" })} className="text-xs font-bold text-red-400 hover:text-red-300 bg-red-500/10 border border-red-500/20 px-3 py-2 rounded-lg transition-all">Hapus</button>
                    )}
                  </div>
                </div>
              </div>

              {isEditMode && (
                <div className={`p-5 rounded-xl border flex items-center justify-between gap-4 ${formData.isAktif ? "bg-input border-white/5" : "bg-amber-500/[0.04] border-amber-500/25"}`}>
                  <div className="pr-3">
                    <h3 className="text-xs font-bold text-gray-400 uppercase mb-1 font-mono">Status Karyawan</h3>
                    <p className="text-[11px] text-gray-500">
                      {formData.isAktif
                        ? "Karyawan aktif. Matikan untuk mengarsipkan (data tetap disimpan, disembunyikan dari daftar utama)."
                        : "Karyawan diarsipkan (non-aktif). Nyalakan untuk mengaktifkan kembali."}
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-2 cursor-pointer shrink-0">
                    <span className={`text-xs font-bold ${formData.isAktif ? "text-green-400" : "text-amber-400"}`}>
                      {formData.isAktif ? "Aktif" : "Arsip"}
                    </span>
                    <input type="checkbox" checked={formData.isAktif} onChange={(e) => setFormData({ ...formData, isAktif: e.target.checked })} className="accent-primer w-4 h-4" />
                  </label>
                </div>
              )}

              {isEditMode && aksesSiap && (() => {
                const empAkses = employees.find((x) => x.idKaryawan === formData.idKaryawan);
                return empAkses ? <BagianAksesForm emp={empAkses} emailSaya={emailSaya} onPilih={pilihAkses} /> : null;
              })()}

              {isEditMode && formData.idKaryawan && <AksesAdsense idKaryawan={String(formData.idKaryawan)} />}

              <div className="bg-input p-5 rounded-xl border border-white/10">
                <h3 className="text-xs font-bold text-gray-400 uppercase mb-4 font-mono">A. Identitas Primer Karyawan</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1.5 uppercase">ID Karyawan</label>
                    <input required type="text" disabled={isEditMode} value={formData.idKaryawan} onChange={(e) => setFormData({...formData, idKaryawan: e.target.value})} className="w-full bg-input border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:border-white/30 outline-none disabled:opacity-50" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1.5 uppercase">Nama Lengkap</label>
                    <input required type="text" value={formData.nama} onChange={(e) => setFormData({...formData, nama: e.target.value})} className="w-full bg-input border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:border-white/30 outline-none" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1.5 uppercase">Nama Panggilan</label>
                    <input type="text" value={formData.panggilan} onChange={(e) => setFormData({...formData, panggilan: e.target.value})} className="w-full bg-input border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:border-white/30 outline-none placeholder-gray-600" placeholder="Dipakai di chip PIC — kosongkan untuk memakai nama lengkap" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1.5 uppercase">Email Pribadi / Kantor</label>
                    <input required type="email" value={formData.email} onChange={(e) => setFormData({...formData, email: e.target.value})} className="w-full bg-input border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:border-white/30 outline-none" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1.5 uppercase">No. Handphone</label>
                    <input type="text" value={formData.noPonsel} onChange={(e) => setFormData({...formData, noPonsel: e.target.value})} className="w-full bg-input border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:border-white/30 outline-none placeholder-gray-600" placeholder="08xxxxxxxx" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1.5 uppercase">Nomor KTP (NIK)</label>
                    <input type="text" placeholder="16 Digit..." value={formData.nikKtp} onChange={(e) => setFormData({...formData, nikKtp: e.target.value})} className="w-full bg-input border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:border-white/30 outline-none font-mono" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1.5 uppercase">Tempat Lahir</label>
                    <input type="text" placeholder="Kota kelahiran..." value={formData.tempatLahir} onChange={(e) => setFormData({...formData, tempatLahir: e.target.value})} className="w-full bg-input border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:border-white/30 outline-none" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1.5 uppercase">Tanggal Lahir (KTP)</label>
                    <input type="date" value={formData.tanggalLahir} onChange={(e) => setFormData({...formData, tanggalLahir: e.target.value})} className="w-full bg-input border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:border-white/30 outline-none" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1.5 uppercase">Alamat KTP</label>
                    <input type="text" placeholder="Alamat sesuai KTP..." value={formData.alamatKtp} onChange={(e) => setFormData({...formData, alamatKtp: e.target.value, ...(formData.domisiliSamaKtp ? { alamatDomisili: e.target.value } : {})})} className="w-full bg-input border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:border-white/30 outline-none" />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-[11px] font-bold text-gray-500 uppercase">Alamat Domisili</label>
                      <label className="flex items-center gap-1.5 text-[11px] text-gray-400 cursor-pointer normal-case">
                        <input type="checkbox" checked={formData.domisiliSamaKtp} onChange={(e) => setFormData({...formData, domisiliSamaKtp: e.target.checked, ...(e.target.checked ? { alamatDomisili: formData.alamatKtp } : {})})} className="rounded bg-input border-white/20 w-3 h-3" />
                        Sama dengan KTP
                      </label>
                    </div>
                    <input type="text" placeholder="Alamat domisili..." value={formData.alamatDomisili} disabled={formData.domisiliSamaKtp} onChange={(e) => setFormData({...formData, alamatDomisili: e.target.value})} className={`w-full bg-input border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:border-white/30 outline-none ${formData.domisiliSamaKtp ? 'opacity-50 cursor-not-allowed' : ''}`} />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1.5 uppercase">Pendidikan — Sekolah/Kampus</label>
                    <input type="text" placeholder="Nama sekolah/kampus..." value={formData.pendidikanNama} onChange={(e) => setFormData({...formData, pendidikanNama: e.target.value})} className="w-full bg-input border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:border-white/30 outline-none" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1.5 uppercase">Pendidikan — Jurusan</label>
                    <input type="text" placeholder="Jurusan..." value={formData.pendidikanJurusan} onChange={(e) => setFormData({...formData, pendidikanJurusan: e.target.value})} className="w-full bg-input border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:border-white/30 outline-none" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1.5 uppercase">Pendidikan — Status</label>
                    <select value={formData.pendidikanStatus} onChange={(e) => setFormData({...formData, pendidikanStatus: e.target.value})} className="w-full bg-input border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:border-white/30 outline-none">
                      <option value="">— Pilih —</option>
                      <option value="Lulus">Lulus</option>
                      <option value="Sedang Menempuh">Sedang Menempuh</option>
                      <option value="Tidak Selesai">Tidak Selesai</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="bg-input p-5 rounded-xl border border-white/10">
                <h3 className="text-xs font-bold text-gray-400 uppercase mb-4 font-mono">B. Kontrak & Kepegawaian</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1.5 uppercase">Departemen / Jabatan</label>
                    <input type="text" value={formData.jabatan} onChange={(e) => setFormData({...formData, jabatan: e.target.value})} placeholder="Contoh: UI/UX Designer" className="w-full bg-input border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:border-white/30 outline-none" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1.5 uppercase">Status</label>
                    <select value={formData.status} onChange={(e) => setFormData({...formData, status: e.target.value})} className="w-full bg-input border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:border-white/30 outline-none">
                      <option value="PKWT (Kontrak)">PKWT (Kontrak)</option>
                      <option value="Tetap">Tetap</option>
                      <option value="Tetap Percobaan (Probation)">Tetap Percobaan (Probation)</option>
                      <option value="Internship">Internship (Magang)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1.5 uppercase">Sisa Cuti</label>
                    <input type="number" min="0" value={formData.sisaCuti} onChange={(e) => setFormData({...formData, sisaCuti: parseInt(e.target.value) || 0})} className="w-full bg-input border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:border-white/30 outline-none" />
                  </div>
                  <div className="md:col-span-3">
                    <label className="block text-[11px] font-bold text-gray-500 mb-1.5 uppercase">Tanggal Resmi Bergabung</label>
                    <input type="date" value={formData.tanggalBergabung} onChange={(e) => setFormData({...formData, tanggalBergabung: e.target.value})} className="w-full bg-input border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:border-white/30 outline-none [color-scheme:dark]" />
                  </div>
                  {formData.status === "PKWT (Kontrak)" && (
                    <div className="md:col-span-3">
                      <label className="block text-[11px] font-bold text-gray-500 mb-1.5 uppercase">Tanggal Berakhir Kontrak (PKWT)</label>
                      <input type="date" value={formData.tanggalBerakhirKontrak} onChange={(e) => setFormData({...formData, tanggalBerakhirKontrak: e.target.value})} className="w-full bg-input border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:border-white/30 outline-none [color-scheme:dark]" />
                      <p className="text-[11px] text-gray-500 mt-1">Dipakai untuk pengingat H-7 sebelum kontrak berakhir.</p>
                    </div>
                  )}

                  <div className="md:col-span-3 grid grid-cols-2 gap-4 bg-primer/[0.04] border border-primer/20 rounded-xl p-4">
                    <div className="col-span-2 -mb-1">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-[11px] font-bold text-tint-redup uppercase">Jam Kerja Standar</p>
                          <p className="text-[11px] text-gray-500 mt-0.5">Dipakai untuk menentukan status "Terlambat". Tim dengan jam berbeda bisa diatur di sini.</p>
                        </div>
                        <label className="inline-flex items-center gap-2 cursor-pointer shrink-0 pt-0.5">
                          <span className={`text-[11px] font-bold ${formData.fleksibel ? "text-tint" : "text-gray-500"}`}>Fleksibel</span>
                          <input type="checkbox" checked={!!formData.fleksibel} onChange={(e) => setFormData({ ...formData, fleksibel: e.target.checked })} className="accent-primer w-4 h-4" />
                        </label>
                      </div>
                      {formData.fleksibel && (
                        <p className="text-[11px] text-tint-redup mt-2 bg-primer/10 border border-primer/20 rounded-lg px-2.5 py-1.5">Jam kerja fleksibel aktif — karyawan ini <span className="font-bold">tidak pernah dihitung terlambat</span> saat absen.</p>
                      )}
                    </div>
                    <div className="col-span-2">
                      <label className="flex items-start justify-between gap-3 cursor-pointer">
                        <div>
                          <p className="text-[11px] font-bold text-tint-redup uppercase">Freelancer</p>
                          <p className="text-[11px] text-gray-500 mt-0.5">Akses dibatasi — hanya bisa membuka channel chat yang ditandai untuk freelancer.</p>
                        </div>
                        <input type="checkbox" checked={!!formData.isFreelancer} onChange={(e) => setFormData({ ...formData, isFreelancer: e.target.checked })} className="accent-primer w-4 h-4 shrink-0 mt-0.5" />
                      </label>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-gray-500 mb-1.5 uppercase">Jam Masuk</label>
                      <input type="time" disabled={formData.fleksibel} value={formData.jamMasuk} onChange={(e) => setFormData({...formData, jamMasuk: e.target.value})} className={`w-full bg-input border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:border-primer outline-none [color-scheme:dark] ${formData.fleksibel ? "opacity-40 cursor-not-allowed" : ""}`} />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-gray-500 mb-1.5 uppercase">Jam Keluar</label>
                      <input type="time" disabled={formData.fleksibel} value={formData.jamKeluar} onChange={(e) => setFormData({...formData, jamKeluar: e.target.value})} className={`w-full bg-input border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:border-primer outline-none [color-scheme:dark] ${formData.fleksibel ? "opacity-40 cursor-not-allowed" : ""}`} />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-[11px] font-bold text-gray-500 mb-1.5 uppercase">Toleransi Keterlambatan (menit)</label>
                      <input type="number" min={0} disabled={formData.fleksibel} value={formData.toleransiTelat} onChange={(e) => setFormData({...formData, toleransiTelat: e.target.value === "" ? "" : Number(e.target.value)})} placeholder="mis. 5" className={`w-full bg-input border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:border-primer outline-none ${formData.fleksibel ? "opacity-40 cursor-not-allowed" : ""}`} />
                      <p className="text-[11px] text-gray-500 mt-1">Absen dianggap "Terlambat" hanya jika lewat jam masuk + toleransi ini. 0 = ketat. (Fleksibel = tak pernah telat.) Standar perusahaan diatur di Pengaturan → Jam Kerja &amp; Toleransi; isian di sini = pengecualian untuk karyawan ini.</p>
                    </div>
                  </div>

                  {formData.status === "Internship" && (
                    <div className="md:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-5 bg-cyan-500/[0.04] border border-cyan-500/20 rounded-xl p-4">
                      <div className="md:col-span-2 flex items-center gap-2">
                        <span className="text-[11px] font-black text-cyan-400 uppercase tracking-wider">Data Magang</span>
                        <span className="text-[11px] text-gray-600">— hanya untuk status Internship</span>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-gray-500 mb-1.5 uppercase">Institusi / Kampus Asal</label>
                        <input type="text" value={formData.institusiMagang} onChange={(e) => setFormData({...formData, institusiMagang: e.target.value})} placeholder="Universitas / SMK..." className="w-full bg-input border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:border-cyan-500/50 outline-none" />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-gray-500 mb-1.5 uppercase">Tanggal Selesai Magang</label>
                        <input type="date" value={formData.tanggalSelesaiMagang} onChange={(e) => setFormData({...formData, tanggalSelesaiMagang: e.target.value})} className="w-full bg-input border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:border-cyan-500/50 outline-none [color-scheme:dark]" />
                      </div>
                    </div>
                  )}
                  <div className="md:col-span-3">
                    <label className="block text-[11px] font-bold text-tint-redup mb-1.5 uppercase">Role Akses · Daily Task Tracker</label>
                    <select value={formData.role} onChange={(e) => setFormData({...formData, role: e.target.value})} className="w-full bg-input border border-primer-terang/30 rounded-lg px-4 py-2.5 text-sm text-white focus:border-primer-terang outline-none">
                      <option value="member">Member — hanya melihat &amp; mengerjakan tugasnya sendiri (My Tasks)</option>
                      <option value="manager">Manager — mengelola seluruh board (buat, assign, atur semua tugas)</option>
                    </select>
                    <p className="text-[11px] text-gray-600 mt-1.5">Menentukan tampilan menu Daily Task karyawan. Bisa diubah kapan saja lewat tombol Edit.</p>
                  </div>

                  {formData.role === "manager" && (
                    <div className="md:col-span-3 space-y-3">
                      <div className="bg-primer/5 border border-primer/20 rounded-lg p-4">
                        <label className="block text-[11px] font-bold text-tint-redup mb-1 uppercase">Board yang boleh diakses</label>
                        <p className="text-[11px] text-gray-500 mb-3">Kosongkan = akses SEMUA board. Centang untuk membatasi ke board tertentu saja.</p>
                        <div className="flex flex-wrap gap-2">
                          {allBoards.length === 0 ? (
                            <span className="text-[11px] text-gray-600">Belum ada board di Daily Task.</span>
                          ) : (
                            allBoards.map((b) => {
                              const key = b.toLowerCase();
                              const on = formData.boardAccess.includes(key);
                              return (
                                <button
                                  type="button"
                                  key={b}
                                  onClick={() => setFormData({ ...formData, boardAccess: on ? formData.boardAccess.filter((x) => x !== key) : [...formData.boardAccess, key] })}
                                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-all ${on ? "bg-primer text-white border-primer" : "bg-white/5 text-gray-400 border-white/10 hover:border-white/25"}`}
                                >
                                  {on ? "✓ " : ""}{b}
                                </button>
                              );
                            })
                          )}
                        </div>
                        <p className={`text-[11px] mt-3 ${formData.boardAccess.length ? "text-magenta" : "text-gray-600"}`}>
                          {formData.boardAccess.length ? `Dibatasi ke ${formData.boardAccess.length} board — board lain tersembunyi otomatis.` : "Saat ini: akses semua board."}
                        </p>
                      </div>
                      <label className="flex items-center justify-between bg-input border border-white/10 rounded-lg px-4 py-3 cursor-pointer">
                        <div className="pr-3">
                          <span className="text-sm font-bold text-white">Akses Content Hub</span>
                          <p className="text-[11px] text-gray-500 mt-0.5">Izinkan melihat &amp; mengelola Content Hub (marketing &amp; sosmed).</p>
                        </div>
                        <input type="checkbox" checked={formData.contentHub} onChange={(e) => setFormData({ ...formData, contentHub: e.target.checked })} className="accent-primer w-4 h-4 shrink-0" />
                      </label>
                      <label className="flex items-center justify-between bg-input border border-white/10 rounded-lg px-4 py-3 cursor-pointer">
                        <div className="pr-3">
                          <span className="text-sm font-bold text-white">Akses Corporate Vault</span>
                          <p className="text-[11px] text-gray-500 mt-0.5">Izinkan membuka Corporate Vault (dokumen, email, langganan).</p>
                        </div>
                        <input type="checkbox" checked={formData.corporateAccess} onChange={(e) => setFormData({ ...formData, corporateAccess: e.target.checked })} className="accent-primer w-4 h-4 shrink-0" />
                      </label>
                    </div>
                  )}

                  {formData.role === "member" && (
                    <div className="md:col-span-3">
                      <label className="flex items-center justify-between bg-input border border-white/10 rounded-lg px-4 py-3 cursor-pointer">
                        <div className="pr-3">
                          <span className="text-sm font-bold text-white">Akses ACC Brief</span>
                          <p className="text-[11px] text-gray-500 mt-0.5">Izinkan menyetujui (ACC) brief di halaman Antrean — tanpa jadi Manager penuh.</p>
                        </div>
                        <input type="checkbox" checked={!!formData.accBrief} onChange={(e) => setFormData({ ...formData, accBrief: e.target.checked })} className="accent-primer w-4 h-4 shrink-0" />
                      </label>
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-input p-5 rounded-xl border border-white/10">
                <h3 className="text-xs font-bold text-gray-400 uppercase mb-4 font-mono">C. Rekening Bank & Finansial</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-bold text-gray-500 mb-1.5 uppercase">Gaji Pokok bulanan (Rp)</label>
                    <input type="number" value={formData.gajiPokok} onChange={(e) => setFormData({...formData, gajiPokok: e.target.value})} className="w-full bg-input border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:border-white/30 outline-none" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1.5 uppercase">Nama Bank Penerima</label>
                    <input type="text" placeholder="Contoh: BCA..." value={formData.namaBank} onChange={(e) => setFormData({...formData, namaBank: e.target.value})} className="w-full bg-input border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:border-white/30 outline-none" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1.5 uppercase">Nomor Rekening Bank</label>
                    <input type="text" placeholder="Masukan No Rekening..." value={formData.noRekening} onChange={(e) => setFormData({...formData, noRekening: e.target.value})} className="w-full bg-input border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:border-white/30 outline-none font-mono" />
                  </div>
                </div>
              </div>

              <div className="pt-2 flex gap-3 mt-4">
                <button type="button" onClick={() => setShowModal(false)} className="w-1/3 py-3 text-sm font-bold text-gray-300 border border-white/10 rounded-xl hover:bg-white/5 transition-all">Batal</button>
                <button type="submit" disabled={isSubmitting} className="w-2/3 py-3 text-sm font-bold text-black bg-white hover:bg-gray-200 rounded-xl shadow-lg transition-all flex items-center justify-center gap-2">
                  {/* === EFEK LOGO BERPUTAR SAAT MENYIMPAN DATA (Loading Button) === */}
                  {isSubmitting && <img src="/logo.png" className="w-4 h-4 animate-spin object-contain" style={{ animationDuration: "3s" }} alt="Loading" />}
                  {isSubmitting ? "Menyimpan..." : "Simpan Data Karyawan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {aksesTarget && <DialogAkses emp={aksesTarget.emp} mode={aksesTarget.mode} onTutup={() => setAksesTarget(null)} onSelesai={selesaiAkses} />}
    </div>
  );
}