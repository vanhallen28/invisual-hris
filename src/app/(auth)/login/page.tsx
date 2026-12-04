// src/app/(auth)/login/page.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";

// Akun Owner: setara admin (role tetap "admin" agar lolos penjaga dashboard),
// TAPI tanpa akses Reset Absensi (kartu Reset disembunyikan lewat penanda isOwner).
const OWNER_EMAILS = ["dea@invisual.studio", "riza@invisual.studio", "tryan@invisual.studio"];

// Lama animasi logo (kanal warna menyatu) sebelum form dibuka otomatis.
const JEDA_GERBANG_MS = 1600;

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  // Hanya penanda tampilan (Neo-Brutal: tombol hijau "Berhasil" selama pindah halaman). Alur masuk tidak berubah.
  const [berhasil, setBerhasil] = useState(false);

  // Gerbang logo — animasi identitas tetap tampil, tetapi form TIDAK lagi
  // bergantung pada ketukan: terbuka otomatis setelah animasi selesai, atau
  // segera saat pengguna menyentuh/menekan tombol apa pun. Pengguna yang
  // meminimalkan animasi (prefers-reduced-motion) langsung melihat form.
  const [terbuka, setTerbuka] = useState(false);
  const kolomEmail = useRef<HTMLInputElement>(null);

  const bukaGerbang = () => setTerbuka(true);

  useEffect(() => {
    const kurangiGerak = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(() => setTerbuka(true), kurangiGerak ? 0 : JEDA_GERBANG_MS);
    const segera = () => setTerbuka(true);
    window.addEventListener("pointerdown", segera, { once: true });
    window.addEventListener("keydown", segera, { once: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointerdown", segera);
      window.removeEventListener("keydown", segera);
    };
  }, []);

  // Dikeluarkan karena akses ditutup (layout / callback) → tampilkan alasannya.
  useEffect(() => {
    let ditutup = false;
    try { ditutup = new URLSearchParams(window.location.search).get("akses") === "ditutup"; } catch { /* abaikan */ }
    if (!ditutup) return;
    const t = window.setTimeout(() => setErrorMsg("Akses akun Anda sudah ditutup. Hubungi HR bila ini keliru."), 0);
    return () => window.clearTimeout(t);
  }, []);

  // Saat form muncul, fokus ke kolom email (setelah transisi masuk).
  useEffect(() => {
    if (!terbuka) return;
    const t = window.setTimeout(() => kolomEmail.current?.focus({ preventScroll: true }), 350);
    return () => window.clearTimeout(t);
  }, [terbuka]);

  const handleManualLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg("");

    try {
      const inputEmail = email.trim().toLowerCase();

      // 1. OTENTIKASI SUPABASE
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: inputEmail,
        password: password,
      });

      // Akun yang aksesnya ditutup HR diblokir oleh Supabase (akses-login.sql) → pesan yang jelas.
      if (authError && ((authError as any).code === "user_banned" || /banned/i.test(String(authError.message || "")))) throw new Error("Akses akun Anda sudah ditutup. Hubungi HR bila ini keliru.");
      if (authError) throw new Error("Kredensial tidak valid. Periksa kembali email & password Anda.");

      // 2. AMBIL DATA KARYAWAN
      const { data: empData } = await supabase
        .from("employees")
        .select("nama, idKaryawan, jabatan")
        .eq("email", inputEmail)
        .single();

      const namaUser = empData?.nama || "Karyawan Invisual";
      const idKaryawan = empData?.idKaryawan || "ID-UNKNOWN";
      const jabatan = empData?.jabatan || "Staff";

      const isAdmin = inputEmail.endsWith("@invisual.studio");

      // 3. SIMPAN SESI LOKAL
      localStorage.setItem("invisual_session", JSON.stringify({
        email: inputEmail,
        role: isAdmin ? "admin" : "karyawan",
        isOwner: OWNER_EMAILS.includes(inputEmail),
        nama: namaUser,
        idKaryawan: idKaryawan,
        jabatan: jabatan,
      }));

      // 4. CEK PASSWORD DEFAULT (= ID Karyawan) → WAJIB GANTI DULU
      const pakaiPassDefault =
        !!empData?.idKaryawan && password.trim() === String(empData.idKaryawan).trim();

      if (pakaiPassDefault) {
        await supabase.auth.updateUser({ data: { must_change_password: true } });
        setBerhasil(true);
        window.location.href = "/ganti-password";
        return;
      }

      // 5. ARAHKAN
      setBerhasil(true);
      window.location.href = isAdmin ? "/admin/dashboard" : "/user/dashboard";

    } catch (err: any) {
      const msg = String(err?.message || "");
      setErrorMsg(
        /failed to fetch|network/i.test(msg)
          ? "Tidak dapat terhubung ke server. Periksa koneksi internet Anda."
          : msg
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={`halaman-masuk tema-gelap-paksa min-h-screen relative overflow-hidden bg-latar text-gray-300 flex items-center justify-center px-6 py-10 ${terbuka ? "gerbang-terbuka" : ""} ${berhasil ? "masuk-berhasil" : ""}`}>

      {/* Hiasan bentuk Neo-Brutal — tersembunyi di tema gelap (display:none) */}
      <div className="nb-hiasan" aria-hidden="true">
        <span className="nb-bentuk nb-bulat" />
        <span className="nb-bentuk nb-kotak" />
        <span className="nb-bentuk nb-pil" />
        <span className="nb-bentuk nb-cincin" />
      </div>

      {/* Halo biru merek — menyala terus, halaman tak pernah terlihat padam */}
      <div className="absolute w-[520px] h-[520px] rounded-full bg-primer-terang/[0.13] blur-[120px] halo-latar pointer-events-none" />

      {/* ══ GERBANG: hanya logo Invisual putih ══ */}
      <button
          type="button"
        onClick={bukaGerbang}
        aria-label="Ketuk untuk membuka halaman masuk"
        className="gerbang"
      >
        {/* Tiga kanal warna dipotong bentuk logo asli, menyatu jadi putih bersih */}
        <span className="logo-set">
          <span className="kanal kanal-r" />
          <span className="kanal kanal-g" />
          <span className="kanal kanal-b" />
          <span className="kanal kanal-putih" />
        </span>
        <span className="gerbang-petunjuk">Ketuk untuk masuk</span>
      </button>

      {/* ══ FORM ══ */}
      <div className="panel-masuk w-full max-w-sm relative z-20">

        <div className="flex flex-col items-center mb-8">
          <img src="/invisual-light.svg" alt="Invisual Studio" className="h-8 brightness-0 invert opacity-95 mb-2.5" style={{ width: "auto" }} />
          <p className="masuk-subjudul text-[8px] font-black text-gray-600 uppercase tracking-[0.22em] font-mono text-center">Human Resource Information System</p>
        </div>

        {errorMsg && (
          <div role="alert" className="pesan-galat bg-red-500/[0.06] border border-red-500/20 text-red-400 text-xs px-4 py-3 rounded-xl mb-5 leading-relaxed">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleManualLogin} className="tumpuk-kolom">

          <div className="kolom-fx" style={{ ["--tunda" as any]: "0.06s" }}>
            <label className="block text-[11px] font-black text-gray-500 mb-2 uppercase tracking-wider">Alamat Email</label>
            <input
              ref={kolomEmail}
              required type="email" value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder="name@domain.com" autoComplete="username"
              className="w-full bg-transparent text-sm text-white outline-none placeholder-gray-600"
            />
          </div>

          <div className="kolom-fx" style={{ ["--tunda" as any]: "0.14s" }}>
            <label className="block text-[11px] font-black text-gray-500 mb-2 uppercase tracking-wider">Password</label>
            <input
              required type="password" value={password} onChange={(e) => setPassword(e.target.value)}
              placeholder="Kata sandi (ID Karyawan)..." autoComplete="current-password"
              className="w-full bg-transparent text-sm text-white outline-none placeholder-gray-600"
            />
          </div>

          <button
            type="submit" disabled={isLoading}
            className="kolom-fx kolom-aksi"
            style={{ ["--tunda" as any]: "0.22s" }}
          >
            {isLoading ? (
              <span className="flex items-center justify-center gap-2 text-sm font-bold text-white">
                <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" /> Memvalidasi…
              </span>
            ) : (
              <span className="text-sm font-bold text-white">Masuk</span>
            )}
            <span className="label-berhasil" aria-hidden="true">Berhasil ✓</span>
          </button>
        </form>

        <p className="masuk-catatan text-center text-[11px] text-gray-500 mt-7 leading-relaxed">
          Lupa password? Hubungi tim HR untuk pengaturan ulang.
        </p>
      </div>

      <style>{`
        .halo-latar { animation: haloNapas 7s ease-in-out infinite; }
        @keyframes haloNapas {
          0%,100% { opacity: .6; transform: scale(.96); }
          50%     { opacity: 1;  transform: scale(1.06); }
        }

        /* ── GERBANG ── */
        .gerbang {
          position: absolute; z-index: 30; inset: 0; margin: auto;
          width: max-content; height: max-content;
          display: flex; flex-direction: column; align-items: center; gap: 20px;
          background: none; border: 0; padding: 20px 28px; cursor: pointer;
          transition: transform .8s cubic-bezier(.75,-.35,.27,1.4),
                      opacity .5s ease, filter .6s ease;
        }

        /* Empat lapisan sebentuk logo: 3 kanal warna + 1 putih final.
           Semua dipotong oleh /invisual-light.svg, jadi bentuknya logo asli. */
        .logo-set { position: relative; display: block; width: 300px; height: 92px; }
        .kanal {
          position: absolute; inset: 0; display: block;
          -webkit-mask: url(/invisual-light.svg) center / contain no-repeat;
                  mask: url(/invisual-light.svg) center / contain no-repeat;
        }
        .kanal-r, .kanal-g, .kanal-b { mix-blend-mode: screen; }
        .kanal-r { background: #ff2d55; animation: kanalR 1.5s cubic-bezier(.16,1,.3,1) both; }
        .kanal-g { background: #2bff88; animation: kanalG 1.5s cubic-bezier(.16,1,.3,1) both; }
        .kanal-b { background: #2b8cff; animation: kanalB 1.5s cubic-bezier(.16,1,.3,1) both; }

        /* Lapisan putih mengambil alih setelah kanal menyatu — logo akhirnya
           putih bersih dan MENYALA, bukan sisa gradasi warna. */
        .kanal-putih {
          background: #ffffff; opacity: 0;
          filter: drop-shadow(0 0 30px rgba(43,92,213,.45));
          animation: kanalPutih 1.5s ease both;
        }
        @keyframes kanalR {
          0%   { transform: translate(-30px,-9px) scale(1.05); filter: blur(9px); opacity: 0; }
          18%  { opacity: 1; }
          70%  { transform: translate(0,0) scale(1); filter: blur(0); opacity: 1; }
          100% { transform: translate(0,0) scale(1); filter: blur(0); opacity: 0; }
        }
        @keyframes kanalG {
          0%   { transform: translate(26px,8px) scale(.96); filter: blur(9px); opacity: 0; }
          18%  { opacity: 1; }
          70%  { transform: translate(0,0) scale(1); filter: blur(0); opacity: 1; }
          100% { transform: translate(0,0) scale(1); filter: blur(0); opacity: 0; }
        }
        @keyframes kanalB {
          0%   { transform: translate(7px,-24px) scale(1.02); filter: blur(10px); opacity: 0; }
          18%  { opacity: 1; }
          70%  { transform: translate(0,0) scale(1); filter: blur(0); opacity: 1; }
          100% { transform: translate(0,0) scale(1); filter: blur(0); opacity: 0; }
        }
        @keyframes kanalPutih { 0%,58% { opacity: 0; } 78%,100% { opacity: 1; } }

        .gerbang:hover .logo-set { transform: scale(1.05); }
        .logo-set { transition: transform .7s cubic-bezier(.16,1,.3,1); }

        .gerbang-petunjuk {
          font-size: 12px; letter-spacing: .22em; text-transform: uppercase;
          color: rgba(255,255,255,.72); animation: petunjukDenyut 2.6s ease-in-out infinite 1.4s both;
        }
        @keyframes petunjukDenyut { 0%,100% { opacity:.55 } 50% { opacity:1 } }

        .gerbang-terbuka .gerbang {
          transform: translateY(-180px) scale(.5);
          opacity: 0; filter: blur(6px); pointer-events: none;
        }

        /* ── PANEL FORM ── */
        .panel-masuk {
          opacity: 0; pointer-events: none; transform: translateY(26px);
          transition: opacity .5s ease .1s, transform .7s cubic-bezier(.16,1,.3,1) .1s;
        }
        .gerbang-terbuka .panel-masuk { opacity: 1; pointer-events: auto; transform: translateY(0); }

        /* ── KOLOM MEMUAI (flex 1 → 3, pegas) ── */
        .tumpuk-kolom { display: flex; flex-direction: column; gap: 10px; height: 268px; }
        .kolom-fx {
          flex: 1; min-height: 0;
          display: flex; flex-direction: column; justify-content: center;
          background: var(--color-input); border: 1px solid rgba(255,255,255,.10);
          border-radius: 20px; padding: 14px 20px; overflow: hidden; text-align: left;
          opacity: 0; transform: translateY(16px) scale(.97);
          transition: flex .7s cubic-bezier(.75,-.5,.27,1.55),
                      background .3s ease, border-color .3s ease, box-shadow .3s ease,
                      opacity .45s ease var(--tunda),
                      transform .6s cubic-bezier(.75,-.4,.27,1.5) var(--tunda);
        }
        .gerbang-terbuka .kolom-fx { opacity: 1; transform: translateY(0) scale(1); }
        .kolom-fx:hover, .kolom-fx:focus-within {
          flex: 3; background: var(--color-kartu-hover);
          border-color: rgba(255,255,255,.22); box-shadow: 0 0 26px rgba(43,92,213,.16);
        }
        .kolom-fx:focus-within label { color: var(--color-tint); }
        /* Fokus keyboard sudah ditunjukkan oleh kartu (border + cahaya), cincin global di input tak perlu */
        .kolom-fx input:focus-visible { outline: none; }

        .kolom-aksi {
          background: var(--color-primer); border-color: rgba(179,197,255,.25);
          align-items: center; cursor: pointer; box-shadow: 0 0 24px rgba(43,92,213,.28);
        }
        .kolom-aksi:hover:not(:disabled) {
          background: var(--color-primer-terang); box-shadow: 0 0 34px rgba(43,92,213,.42);
        }
        .kolom-aksi:disabled { opacity: .55; cursor: not-allowed; }

        @media (max-height: 700px) {
          .tumpuk-kolom { height: auto; }
          .kolom-fx, .kolom-fx:hover, .kolom-fx:focus-within { flex: none; }
        }
        @media (max-width: 420px) { .logo-set { width: 230px; height: 70px; } }

        @media (prefers-reduced-motion: reduce) {
          .gerbang, .panel-masuk, .kolom-fx, .halo-latar, .logo-set,
          .kanal, .gerbang-petunjuk {
            transition-duration: .01ms !important; animation-duration: .01ms !important;
          }
        }

        /* ════════ NEO-BRUTAL — hanya html[data-tema="terang"]; tema gelap tidak tersentuh ════════
           Elemen tambahan (hiasan, label "Berhasil") disembunyikan di luar tema ini. */
        .nb-hiasan, .label-berhasil { display: none; }

        html[data-tema="terang"] .halaman-masuk {
          color-scheme: light; background: transparent; color: var(--nb-tinta);   /* latar krem bertitik dari body */
        }
        html[data-tema="terang"] .halaman-masuk .halo-latar { display: none; }

        /* Gerbang: logo tinta "distempel", lalu tiga lapis warna menyusun bayangan keras di belakangnya */
        html[data-tema="terang"] .halaman-masuk .kanal { mix-blend-mode: normal; filter: none; }
        html[data-tema="terang"] .halaman-masuk .kanal-r { background: var(--nb-pink);   animation: nbLapisPink   .75s cubic-bezier(.34,1.56,.64,1) .32s both; }
        html[data-tema="terang"] .halaman-masuk .kanal-g { background: var(--nb-kuning); animation: nbLapisKuning .75s cubic-bezier(.34,1.56,.64,1) .44s both; }
        html[data-tema="terang"] .halaman-masuk .kanal-b { background: var(--nb-biru);   animation: nbLapisBiru   .75s cubic-bezier(.34,1.56,.64,1) .56s both; }
        html[data-tema="terang"] .halaman-masuk .kanal-putih { background: var(--nb-tinta); opacity: 1; filter: none; animation: nbStempel .5s cubic-bezier(.2,1.5,.45,1) both; }
        @keyframes nbStempel     { 0% { transform: scale(1.9) rotate(-9deg); opacity: 0; } 55% { transform: scale(.94) rotate(1.5deg); opacity: 1; } 100% { transform: none; opacity: 1; } }
        @keyframes nbLapisPink   { 0% { transform: translate(-70px,-46px) rotate(-12deg); opacity: 0; } 100% { transform: translate(9px,9px); opacity: 1; } }
        @keyframes nbLapisKuning { 0% { transform: translate(80px,-38px) rotate(10deg);   opacity: 0; } 100% { transform: translate(6px,6px); opacity: 1; } }
        @keyframes nbLapisBiru   { 0% { transform: translate(-10px,70px) rotate(-7deg);   opacity: 0; } 100% { transform: translate(3px,3px); opacity: 1; } }
        html[data-tema="terang"] .halaman-masuk .gerbang-petunjuk {
          color: var(--nb-tinta); background: #fff; font-family: var(--nb-font-mono); font-weight: 800; font-size: 11px; letter-spacing: .16em;
          border: var(--nb-g2) solid var(--nb-tinta); border-radius: 999px; padding: 6px 14px; box-shadow: var(--nb-b3); transform: rotate(-2deg);
        }
        /* Gerbang dibuka: logo ancang-ancang sebentar lalu terlempar ke atas, tidak melintas di depan kartu */
        html[data-tema="terang"] .halaman-masuk .gerbang { transition: transform .34s cubic-bezier(.6,-.28,.735,.045), opacity .14s ease .12s; }
        html[data-tema="terang"] .halaman-masuk.gerbang-terbuka .gerbang { filter: none; transform: translateY(-80vh) rotate(-10deg) scale(.7); }

        /* Kartu form: jatuh dari atas, miring, lalu memantul ke tempatnya */
        html[data-tema="terang"] .halaman-masuk .panel-masuk {
          background: #fff; border: var(--nb-g) solid var(--nb-tinta); border-radius: 14px; box-shadow: 8px 8px 0 var(--nb-tinta);
          padding: 28px 24px 22px; transform: translateY(-80px) rotate(-6deg) scale(.95);
          transition: opacity .25s ease .3s, transform .8s cubic-bezier(.34,1.56,.64,1) .3s;
        }
        html[data-tema="terang"] .halaman-masuk.gerbang-terbuka .panel-masuk { transform: none; }
        html[data-tema="terang"] .halaman-masuk .panel-masuk img { opacity: 1; }
        html[data-tema="terang"] .halaman-masuk .masuk-subjudul {
          color: var(--nb-tinta); background: var(--nb-pink); font-family: var(--nb-font-mono); font-weight: 800; font-size: 9px; letter-spacing: .14em;
          border: var(--nb-g2) solid var(--nb-tinta); border-radius: 6px; padding: 4px 9px; box-shadow: var(--nb-b3); transform: rotate(-2deg);
          animation: nbTempel .5s cubic-bezier(.34,1.56,.64,1) .55s backwards;
        }
        html[data-tema="terang"] .halaman-masuk:not(.gerbang-terbuka) .masuk-subjudul { animation: none; }
        @keyframes nbTempel { 0% { transform: rotate(-14deg) scale(.4); opacity: 0; } 100% { transform: rotate(-2deg); opacity: 1; } }
        html[data-tema="terang"] .halaman-masuk .masuk-catatan { color: #3d3d3d; font-size: 11px; margin-top: 22px; }

        /* Pesan galat: kartu pink bergetar */
        html[data-tema="terang"] .halaman-masuk .pesan-galat {
          background: var(--nb-pink); color: var(--nb-tinta); font-weight: 700; border: var(--nb-g2) solid var(--nb-tinta);
          border-radius: var(--nb-r); box-shadow: var(--nb-b3); animation: nbGetar .5s cubic-bezier(.36,.07,.19,.97) both;
        }
        @keyframes nbGetar { 10%,90% { transform: translateX(-2px); } 20%,80% { transform: translateX(4px); } 30%,50%,70% { transform: translateX(-8px); } 40%,60% { transform: translateX(8px); } }

        /* Kolom: masuk bergantian, terangkat saat fokus (bayangan keras memanjang) */
        html[data-tema="terang"] .halaman-masuk .tumpuk-kolom { gap: 14px; }
        html[data-tema="terang"] .halaman-masuk .kolom-fx {
          background: #fff; border: var(--nb-g2) solid var(--nb-tinta); border-radius: var(--nb-r); box-shadow: var(--nb-b2);
          transition: flex .6s cubic-bezier(.34,1.56,.64,1), background .2s ease, box-shadow .16s ease, transform .16s ease;
        }
        html[data-tema="terang"] .halaman-masuk.gerbang-terbuka .kolom-fx { animation: nbKolomMasuk .6s cubic-bezier(.34,1.56,.64,1) calc(var(--tunda) + .25s) backwards; }
        @keyframes nbKolomMasuk { 0% { opacity: 0; transform: translateX(-34px) rotate(-3deg); } 100% { opacity: 1; transform: none; } }
        html[data-tema="terang"] .halaman-masuk .kolom-fx:hover,
        html[data-tema="terang"] .halaman-masuk .kolom-fx:focus-within { background: #fff; border-color: var(--nb-tinta); box-shadow: 7px 7px 0 var(--nb-tinta); transform: translate(-3px,-3px); }
        html[data-tema="terang"] .halaman-masuk .kolom-fx label {
          align-self: flex-start; margin-left: -6px; padding: 2px 6px; border-radius: 5px; color: var(--nb-tinta);
          font-family: var(--nb-font-mono); font-weight: 800; font-size: 10px; letter-spacing: .1em; transition: background .2s ease, box-shadow .2s ease;
        }
        html[data-tema="terang"] .halaman-masuk .kolom-fx:focus-within label { background: var(--nb-kuning); box-shadow: 0 0 0 2px var(--nb-tinta); color: var(--nb-tinta); }
        html[data-tema="terang"] .halaman-masuk .kolom-fx input { color: var(--nb-tinta); font-weight: 600; caret-color: var(--nb-tinta); }
        html[data-tema="terang"] .halaman-masuk .kolom-fx input::placeholder { color: #8a8a8a; }
        html[data-tema="terang"] .halaman-masuk .kolom-fx input:-webkit-autofill {
          -webkit-text-fill-color: var(--nb-tinta); box-shadow: 0 0 0 1000px #fff inset; transition: background-color 9999s ease 0s;
        }

        /* Tombol Masuk: kuning, terangkat saat disorot, "tertekan" saat diklik, garis berjalan saat memuat */
        html[data-tema="terang"] .halaman-masuk .kolom-aksi {
          background: var(--nb-kuning); border: var(--nb-g) solid var(--nb-tinta); box-shadow: var(--nb-b2);
        }
        html[data-tema="terang"] .halaman-masuk .kolom-aksi > span { color: var(--nb-tinta); font-family: var(--nb-font-judul); font-weight: 400; font-size: 16px; letter-spacing: .06em; text-transform: uppercase; }
        html[data-tema="terang"] .halaman-masuk .kolom-aksi:hover:not(:disabled) { background: #ffdd5e; box-shadow: 7px 7px 0 var(--nb-tinta); transform: translate(-3px,-3px); }
        html[data-tema="terang"] .halaman-masuk .kolom-aksi:active:not(:disabled) { box-shadow: 0 0 0 var(--nb-tinta); transform: translate(4px,4px); transition-duration: .06s; }
        html[data-tema="terang"] .halaman-masuk .kolom-aksi:focus-visible { outline: 3px solid var(--nb-sidebar); outline-offset: 3px; }
        html[data-tema="terang"] .halaman-masuk .kolom-aksi:disabled {
          opacity: 1; cursor: progress; box-shadow: 2px 2px 0 var(--nb-tinta); transform: translate(2px,2px);
          background: repeating-linear-gradient(-45deg, var(--nb-kuning) 0 14px, #ffe9a0 14px 28px); background-size: 40px 40px;
          animation: nbGaris .7s linear infinite;
        }
        @keyframes nbGaris { to { background-position: 40px 0; } }
        html[data-tema="terang"] .halaman-masuk .kolom-aksi .animate-spin { border-color: rgba(17,17,17,.25); border-top-color: var(--nb-tinta); }

        /* Berhasil: tombol hijau, label "Berhasil ✓" meletup, kartu sedikit melompat */
        html[data-tema="terang"] .halaman-masuk.masuk-berhasil .kolom-aksi,
        html[data-tema="terang"] .halaman-masuk.masuk-berhasil .kolom-aksi:hover:not(:disabled) { background: var(--nb-hijau); animation: none; box-shadow: var(--nb-b2); transform: none; }
        html[data-tema="terang"] .halaman-masuk.masuk-berhasil .kolom-aksi > span:not(.label-berhasil) { display: none; }
        html[data-tema="terang"] .halaman-masuk.masuk-berhasil .label-berhasil { display: inline-block; animation: nbLetup .45s cubic-bezier(.34,1.56,.64,1) both; }
        html[data-tema="terang"] .halaman-masuk.masuk-berhasil .panel-masuk { animation: nbLompat .5s cubic-bezier(.34,1.56,.64,1); }
        @keyframes nbLetup { 0% { transform: scale(.3) rotate(-8deg); opacity: 0; } 100% { transform: none; opacity: 1; } }
        @keyframes nbLompat { 0% { transform: none; } 40% { transform: translateY(-10px) rotate(-1deg); } 100% { transform: none; } }

        /* Hiasan bentuk mengapung di latar */
        html[data-tema="terang"] .halaman-masuk .nb-hiasan { display: block; position: absolute; inset: 0; z-index: 0; pointer-events: none; }
        html[data-tema="terang"] .halaman-masuk .nb-bentuk {
          position: absolute; display: block; border: var(--nb-g) solid var(--nb-tinta); box-shadow: 5px 5px 0 var(--nb-tinta);
          animation: nbMuncul .6s cubic-bezier(.34,1.56,.64,1) var(--t, 0s) backwards, nbApung var(--d, 7s) ease-in-out calc(var(--t, 0s) + .6s) infinite;
        }
        html[data-tema="terang"] .halaman-masuk .nb-bulat  { --t: .2s;  --d: 7s;   --r: 0deg;   width: 120px; height: 120px; border-radius: 999px; background: var(--nb-kuning); top: 9%;  left: 7%; }
        html[data-tema="terang"] .halaman-masuk .nb-kotak  { --t: .35s; --d: 8.5s; --r: 14deg;  width: 86px;  height: 86px;  border-radius: 12px;  background: var(--nb-biru);   bottom: 11%; left: 12%; }
        html[data-tema="terang"] .halaman-masuk .nb-pil    { --t: .5s;  --d: 6.5s; --r: -12deg; width: 150px; height: 54px;  border-radius: 999px; background: var(--nb-hijau);  top: 13%;  right: 9%; }
        html[data-tema="terang"] .halaman-masuk .nb-cincin { --t: .65s; --d: 9s;   --r: 0deg;   width: 104px; height: 104px; border-radius: 999px; bottom: 12%; right: 10%;
          background: radial-gradient(circle, transparent 0 22px, var(--nb-tinta) 22px 25px, var(--nb-pink) 25px); }
        @keyframes nbMuncul { 0% { transform: scale(0) rotate(calc(var(--r) - 40deg)); } 100% { transform: rotate(var(--r)); } }
        @keyframes nbApung  { 0%,100% { transform: translateY(0) rotate(var(--r)); } 50% { transform: translateY(-14px) rotate(calc(var(--r) + 6deg)); } }
        @media (max-width: 640px) {
          html[data-tema="terang"] .halaman-masuk .nb-bulat  { width: 76px; height: 76px; top: 3%; left: -14px; }
          html[data-tema="terang"] .halaman-masuk .nb-kotak  { width: 54px; height: 54px; bottom: 3%; left: 6%; }
          html[data-tema="terang"] .halaman-masuk .nb-pil    { width: 96px; height: 38px; top: 4%; right: -18px; }
          html[data-tema="terang"] .halaman-masuk .nb-cincin { width: 70px; height: 70px; bottom: 2%; right: -10px;
            background: radial-gradient(circle, transparent 0 13px, var(--nb-tinta) 13px 16px, var(--nb-pink) 16px); }
          html[data-tema="terang"] .halaman-masuk .panel-masuk { padding: 24px 18px 20px; }
        }

        @media (prefers-reduced-motion: reduce) {
          html[data-tema="terang"] .halaman-masuk *, html[data-tema="terang"] .halaman-masuk *::before {
            animation-delay: 0s !important; animation-duration: .01ms !important; animation-iteration-count: 1 !important;
            transition-delay: 0s !important; transition-duration: .01ms !important;
          }
        }
      `}</style>
    </div>
  );
}
