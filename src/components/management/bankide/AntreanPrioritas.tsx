// src/components/management/bankide/AntreanPrioritas.tsx — Antrean prioritas untuk rapat Senin (slot 10 menit).
// PM: tinjau ide Masuk, isi skor bantu, urutkan (seret atau ↑↓), centang prioritas, lalu "Tetapkan prioritas minggu ini".
// Anggota Service: melihat urutan prioritas & mengajukan diri mengambil (persetujuan tetap di Leader Service).
"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/components/Toast";
import {
  LABEL_STATUS_KAP, LABEL_USAHA, aksiTersedia, mingguKerja, rapatBerikut, rapatPrioritas, skorBantu, teksSkor, tglBi, urutkanUsulan, waktuBi, type Ide, type StatusKap,
} from "@/lib/management/bankIde";
import { aksiIde, tetapkanPrioritas } from "@/lib/management/bankIdeData";
import { Kosong, Lencana, PesanGalat, kelasInput, kelasTombol, kelasTombolUtama } from "../ui";
import { Bagian, BelumDiatur, KartuIde } from "./umum";
import DialogAksi from "./DialogAksi";
import type { KonteksBi } from "./TabBankIde";

export default function AntreanPrioritas({ k }: { k: KonteksBi }) {
  const toast = useToast();
  const pm = k.saya.peran.includes("pm");
  const skorAktif = k.data.pengaturan.skor_bantu;
  const sekarang = useMemo(() => new Date(), []);
  const rapatIni = useMemo(() => rapatPrioritas(sekarang, k.hariRapat, k.peta), [sekarang, k.hariRapat, k.peta]);
  const rapatLanjut = useMemo(() => rapatBerikut(new Date(Date.parse(`${rapatIni.tanggal}T12:00:00+07:00`)), k.hariRapat, k.jamRapat, k.peta), [rapatIni.tanggal, k.hariRapat, k.jamRapat, k.peta]);
  const [rapat, setRapat] = useState(rapatIni.tanggal);
  const masuk = k.data.ide.filter((i) => i.status === "masuk").sort((a, b) => a.dibuat_pada.localeCompare(b.dibuat_pada));
  const antre = useMemo(() => k.data.ide.filter((i) => i.status === "ditinjau" || i.status === "prioritas"), [k.data.ide]);
  const kunci = k.data.rapat.find((r) => r.tanggal === rapat);

  const urutanAwal = useMemo(() => {
    const ada = new Map(antre.map((i) => [i.id, i]));
    const dariKunci = (kunci?.urutan_antrean || []).filter((id) => ada.has(id));
    const prior = antre.filter((i) => i.status === "prioritas" && !dariKunci.includes(i.id)).sort((a, b) => (a.urutan ?? 99) - (b.urutan ?? 99)).map((i) => i.id);
    const sisa = urutkanUsulan(antre.filter((i) => !dariKunci.includes(i.id) && !prior.includes(i.id)), skorAktif).map((i) => i.id);
    return [...dariKunci, ...prior, ...sisa];
  }, [antre, kunci, skorAktif]);
  const [urut, setUrut] = useState<string[]>(urutanAwal);
  const [pilih, setPilih] = useState<Set<string>>(() => new Set(antre.filter((i) => i.status === "prioritas").map((i) => i.id)));
  const [alokasi, setAlokasi] = useState<Record<string, string>>(() => Object.fromEntries(antre.filter((i) => i.alokasi).map((i) => [i.id, i.alokasi as string])));
  const [seret, setSeret] = useState<number | null>(null);
  const [sibuk, setSibuk] = useState<string | null>(null);
  const [galat, setGalat] = useState("");
  const [dialog, setDialog] = useState<{ aksi: string; ide: Ide } | null>(null);
  // Data dimuat ulang (aksi lain / orang lain): pertahankan urutan yang sedang disusun, tambahkan ide baru di akhir.
  useEffect(() => {
    const t = setTimeout(() => setUrut((u) => { const ada = new Set(urutanAwal); const tetap = u.filter((id) => ada.has(id)); return [...tetap, ...urutanAwal.filter((id) => !tetap.includes(id))]; }), 0);
    return () => clearTimeout(t);
  }, [urutanAwal]);

  const ide = (id: string) => antre.find((i) => i.id === id);
  const geser = (dari: number, ke: number) => setUrut((u) => { if (ke < 0 || ke >= u.length) return u; const s = [...u]; const [x] = s.splice(dari, 1); s.splice(ke, 0, x); return s; });
  const kapasitas = useMemo(() => {
    const m = mingguKerja(k.hari, k.peta);
    const per = new Map<string, { nama: string; sisa: Record<StatusKap, number>; hariIni?: StatusKap; ide?: string | null }>();
    for (const r of k.kapMinggu) {
      if (r.tanggal < k.hari || r.tanggal > m.jumat) continue;
      const x = per.get(r.id_karyawan) || { nama: r.nama, sisa: { klien: 0, studio: 0, kosong: 0, cuti: 0, libur: 0 } };
      x.sisa[r.status]++;
      if (r.tanggal === k.hari) { x.hariIni = r.status; x.ide = r.ide || r.kode_kartu; }
      per.set(r.id_karyawan, x);
    }
    return [...per.values()];
  }, [k.kapMinggu, k.hari, k.peta]);
  const totalKosong = kapasitas.reduce((n, x) => n + x.sisa.kosong, 0);
  const dipilih = urut.filter((id) => pilih.has(id));
  const perUsaha = { S: 0, M: 0, L: 0 } as Record<string, number>;
  dipilih.forEach((id) => { const i = ide(id); if (i) perUsaha[i.usaha]++; });

  const tinjau = async (i: Ide) => {
    setSibuk(i.id); setGalat("");
    const r = await aksiIde(supabase, i.id, i.versi, "tinjau");
    setSibuk(null);
    if (!r.ok) return setGalat(r.pesan || "Gagal.");
    toast.sukses(`${i.nomor} masuk antrean.`); await k.muatUlang();
  };
  const skor = async (i: Ide, kolom: "dampak" | "keyakinan", nilai: string) => {
    setSibuk(i.id); setGalat("");
    const r = await aksiIde(supabase, i.id, i.versi, "skor", { dampak: kolom === "dampak" ? nilai : i.dampak ?? "", keyakinan: kolom === "keyakinan" ? nilai : i.keyakinan ?? "" });
    setSibuk(null);
    if (!r.ok) return setGalat(r.pesan || "Gagal.");
    await k.muatUlang();
  };
  const kunciPrioritas = async () => {
    setGalat("");
    const ya = await toast.konfirmasi(`Tetapkan ${dipilih.length} ide sebagai prioritas untuk rapat ${tglBi(rapat)}? Ide berstatus Prioritas yang tidak dicentang kembali ke Ditinjau PM.`);
    if (!ya) return;
    setSibuk("kunci");
    const r = await tetapkanPrioritas(supabase, rapat, dipilih, urut, Object.fromEntries(dipilih.filter((id) => alokasi[id]?.trim()).map((id) => [id, alokasi[id].trim()])));
    setSibuk(null);
    if (!r.ok) return setGalat(r.pesan || "Gagal menetapkan prioritas.");
    toast.sukses(`Prioritas rapat ${tglBi(rapat)} dikunci: ${dipilih.length} ide.`);
    await k.muatUlang();
  };

  // ── Tampilan selain PM: urutan prioritas (anggota bisa mengajukan ambil) ──
  if (!pm) {
    const prioritas = k.data.ide.filter((i) => i.status === "prioritas").sort((a, b) => (a.minggu_rapat || "").localeCompare(b.minggu_rapat || "") || (a.urutan ?? 99) - (b.urutan ?? 99));
    const ditinjau = urutkanUsulan(k.data.ide.filter((i) => i.status === "ditinjau"), skorAktif);
    return (
      <div className="space-y-4" data-antrean-ide>
        <Bagian judul="Prioritas minggu ini" sub="Ditetapkan PM di rapat Senin. Anggota boleh mengajukan diri; penugasan tetap lewat Leader Service.">
          {prioritas.length === 0 ? <Kosong>Belum ada ide prioritas.</Kosong> : (
            <ol className="space-y-2">
              {prioritas.map((i) => {
                const a = aksiTersedia(i, { peran: k.saya.peran, idkSaya: k.saya.idk, uidSaya: k.saya.uid, pengaturan: k.data.pengaturan });
                return (
                  <li key={i.id} className="flex flex-col gap-2 sm:flex-row sm:items-center" data-baris-prioritas={i.nomor}>
                    <span className="w-8 shrink-0 font-mono text-sm font-bold text-gray-500">{i.urutan ?? "–"}</span>
                    <div className="min-w-0 flex-1"><KartuIde ide={i} hari={k.hari} onBuka={() => k.buka(i.id)} /></div>
                    <div className="flex shrink-0 gap-2">
                      {a.includes("minta_ambil") && <button type="button" className={kelasTombolUtama} onClick={() => setDialog({ aksi: "minta_ambil", ide: i })} data-aksi-bi="minta_ambil">Ajukan ambil</button>}
                      {a.includes("batal_ambil") && <button type="button" className={kelasTombol} onClick={() => setDialog({ aksi: "batal_ambil", ide: i })}>Batalkan permintaan</button>}
                      {a.includes("tugaskan") && <button type="button" className={kelasTombolUtama} onClick={() => setDialog({ aksi: "tugaskan", ide: i })}>{i.minta_ambil_nama ? "Setujui / tugaskan" : "Tugaskan"}</button>}
                    </div>
                  </li>);
              })}
            </ol>
          )}
        </Bagian>
        {!k.saya.peran.includes("anggota_service") || k.saya.peran.length > 1 ? (
          <Bagian judul="Menunggu rapat (Ditinjau PM)" sub={`${ditinjau.length} ide`}>
            {ditinjau.length === 0 ? <Kosong>Tidak ada.</Kosong> : <div className="grid gap-2 sm:grid-cols-2">{ditinjau.map((i) => <KartuIde key={i.id} ide={i} hari={k.hari} skorAktif={skorAktif} onBuka={() => k.buka(i.id)} />)}</div>}
          </Bagian>
        ) : null}
        {dialog && <DialogAksi aksi={dialog.aksi} ide={dialog.ide} k={k} onTutup={() => setDialog(null)} />}
      </div>
    );
  }

  return (
    <div className="space-y-4" data-antrean-ide>
      {masuk.length > 0 && (
        <Bagian judul={`Perlu ditinjau (${masuk.length})`} sub="Ide baru dari leader. Tinjau agar masuk antrean; tolak atau gabungkan ide kembar lewat Detail.">
          <ul className="space-y-2">
            {masuk.map((i) => (
              <li key={i.id} className="flex flex-col gap-2 sm:flex-row sm:items-center" data-perlu-tinjau={i.nomor}>
                <div className="min-w-0 flex-1"><KartuIde ide={i} hari={k.hari} onBuka={() => k.buka(i.id)} kecil /></div>
                <div className="flex shrink-0 gap-2">
                  <button type="button" className={kelasTombolUtama} disabled={!!sibuk} onClick={() => tinjau(i)} data-tinjau-cepat={i.nomor}>Tinjau → antrean</button>
                  <button type="button" className={kelasTombol} onClick={() => k.buka(i.id)}>Detail</button>
                </div>
              </li>
            ))}
          </ul>
        </Bagian>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <Bagian judul="Antrean rapat" sub="Seret baris atau pakai ↑↓ untuk mengurutkan. Centang ide yang menjadi prioritas minggu ini."
          kanan={skorAktif ? <button type="button" className={kelasTombol} onClick={() => setUrut(urutkanUsulan(urut.map(ide).filter(Boolean) as Ide[], true).map((i) => i.id))} data-urut-skor>Urutkan menurut skor</button> : undefined}
          data-antrean-rapat>
          {urut.length === 0 ? <Kosong>Antrean kosong. Ide yang sudah ditinjau PM muncul di sini.</Kosong> : (
            <ol className="space-y-2">
              {urut.map((id, n) => {
                const i = ide(id); if (!i) return null;
                const on = pilih.has(id);
                const s = skorBantu(i);
                return (
                  <li key={id} draggable onDragStart={() => setSeret(n)} onDragOver={(e) => e.preventDefault()} onDrop={() => { if (seret != null) geser(seret, n); setSeret(null); }}
                    className={`rounded-lg border p-2.5 transition-colors ${on ? "border-emerald-500/40 bg-emerald-500/[0.06]" : "border-white/10 bg-white/[0.02]"} ${seret === n ? "opacity-50" : ""}`} data-baris-antrean={i.nomor}>
                    <div className="flex items-start gap-2">
                      <div className="flex shrink-0 flex-col items-center gap-0.5 pt-0.5">
                        <span className="cursor-grab select-none text-gray-500" aria-hidden>⋮⋮</span>
                        <button type="button" className="rounded px-1 text-xs text-gray-400 hover:text-white disabled:opacity-30 cursor-pointer" disabled={n === 0} onClick={() => geser(n, n - 1)} aria-label={`Naikkan ${i.nomor}`}>↑</button>
                        <button type="button" className="rounded px-1 text-xs text-gray-400 hover:text-white disabled:opacity-30 cursor-pointer" disabled={n === urut.length - 1} onClick={() => geser(n, n + 1)} aria-label={`Turunkan ${i.nomor}`}>↓</button>
                      </div>
                      <span className="w-6 shrink-0 pt-1 text-center font-mono text-sm font-bold text-gray-500">{n + 1}</span>
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-gray-200">
                            <input type="checkbox" checked={on} onChange={(e) => setPilih((p) => { const x = new Set(p); if (e.target.checked) x.add(id); else x.delete(id); return x; })} data-pilih-prioritas={i.nomor} />
                            Prioritas
                          </label>
                          <button type="button" className="font-mono text-xs text-tint underline cursor-pointer" onClick={() => k.buka(i.id)}>{i.nomor}</button>
                          {i.status === "prioritas" && <Lencana warna="ungu">Prioritas {tglBi(i.minggu_rapat)}</Lencana>}
                          {i.contoh && <Lencana warna="ungu">Contoh</Lencana>}
                        </div>
                        <p className="text-sm font-semibold leading-snug text-white">{i.judul}</p>
                        <p className="text-[11px] text-gray-500">{i.pengaju_nama} · {LABEL_USAHA[i.usaha]}{i.tenggat_musiman ? ` · tenggat musiman ${tglBi(i.tenggat_musiman)}` : ""}</p>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-gray-400">
                          {skorAktif && (<>
                            <label className="inline-flex items-center gap-1">Dampak<select className="rounded border border-white/10 bg-input px-1 py-0.5 text-xs text-white" value={i.dampak ?? ""} disabled={sibuk === i.id} onChange={(e) => skor(i, "dampak", e.target.value)} data-skor-dampak={i.nomor}><option value="">–</option>{[1, 2, 3, 4, 5].map((x) => <option key={x}>{x}</option>)}</select></label>
                            <label className="inline-flex items-center gap-1">Keyakinan<select className="rounded border border-white/10 bg-input px-1 py-0.5 text-xs text-white" value={i.keyakinan ?? ""} disabled={sibuk === i.id} onChange={(e) => skor(i, "keyakinan", e.target.value)}><option value="">–</option>{[1, 2, 3, 4, 5].map((x) => <option key={x}>{x}</option>)}</select></label>
                            <span className="font-mono">skor {teksSkor(s)}</span>
                          </>)}
                        </div>
                        {on && <input className={`${kelasInput} py-1.5 text-xs`} value={alokasi[id] || ""} maxLength={300} placeholder="Alokasi, mis. 1 anggota · 3 hari kerja" onChange={(e) => setAlokasi((a) => ({ ...a, [id]: e.target.value }))} aria-label={`Alokasi ${i.nomor}`} />}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </Bagian>

        <div className="space-y-4">
          <Bagian judul="Kapasitas Service minggu ini" sub={`Sisa hari kerja s/d ${tglBi(mingguKerja(k.hari, k.peta).jumat)}`} data-kapasitas-minggu>
            {kapasitas.length === 0 ? <Kosong>Belum ada Anggota Service aktif (atur di Pengaturan).</Kosong> : (
              <ul className="space-y-1.5 text-xs">
                {kapasitas.map((x) => (
                  <li key={x.nama} className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-gray-200">{x.nama}{x.hariIni ? <span className="text-gray-500"> · {LABEL_STATUS_KAP[x.hariIni]}{x.ide ? ` ${x.ide}` : ""}</span> : null}</span>
                    <span className="shrink-0 font-mono text-gray-400" title="hari kosong / studio / klien / cuti">{x.sisa.kosong}k · {x.sisa.studio}s · {x.sisa.klien}kl · {x.sisa.cuti}c</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="rounded-lg bg-white/[0.05] px-3 py-2 text-xs text-gray-300"><b>{totalKosong}</b> hari-anggota kosong tersisa minggu ini. Dipilih: <b>{dipilih.length}</b> ide (S {perUsaha.S}, M {perUsaha.M}, L {perUsaha.L}).</p>
            <p className="text-[10.5px] text-gray-500">k = kosong · s = studio project · kl = proyek klien · c = cuti/izin</p>
          </Bagian>

          <Bagian judul="Tetapkan prioritas" sub={skorAktif ? <>Skor bantu hanya membantu mengurutkan; keputusan tetap di PM.<BelumDiatur /></> : undefined} data-kunci-prioritas>
            <label className="grid gap-1.5 text-xs font-semibold text-gray-400">Rapat
              <select className={kelasInput} value={rapat} onChange={(e) => setRapat(e.target.value)} data-pilih-rapat>
                <option value={rapatIni.tanggal}>{tglBi(rapatIni.tanggal)} {k.jamRapat}.00{rapatIni.digeser ? " (digeser)" : ""}</option>
                {rapatLanjut.tanggal !== rapatIni.tanggal && <option value={rapatLanjut.tanggal}>{tglBi(rapatLanjut.tanggal)} {k.jamRapat}.00{rapatLanjut.digeser ? " (digeser)" : ""} — berikutnya</option>}
              </select>
            </label>
            {kunci && <p className="text-xs text-gray-400" data-info-kunci>Dikunci {waktuBi(kunci.dikunci_pada)} oleh {kunci.dikunci_oleh} · {kunci.ide.length} ide. Menetapkan ulang akan memperbarui urutan.</p>}
            <PesanGalat pesan={galat} />
            <button type="button" className={`${kelasTombolUtama} w-full`} disabled={sibuk === "kunci" || urut.length === 0} onClick={kunciPrioritas} data-tetapkan-prioritas>
              {sibuk === "kunci" ? "Menyimpan…" : "Tetapkan prioritas minggu ini"}
            </button>
          </Bagian>
        </div>
      </div>
    </div>
  );
}
