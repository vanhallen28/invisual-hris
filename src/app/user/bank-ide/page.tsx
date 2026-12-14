// src/app/user/bank-ide/page.tsx — Studio Project untuk Anggota Service (Bank Ide: antrean prioritas, ajukan ambil, progres, kirim QC).
// Anggota Management memakai tab Bank Ide di menu Management. Akses ditegakkan database (bank-ide.sql).
"use client";

import { Suspense } from "react";
import TabBankIde from "@/components/management/bankide/TabBankIde";

export default function HalamanStudioProject() {
  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-6">
        <h1 className="font-display text-2xl font-bold tracking-tight text-white">Studio Project</h1>
        <p className="mt-1 text-xs text-gray-500">Ambil ide dari Bank Ide saat tidak ada proyek klien. Penugasan lewat Leader Service.</p>
      </div>
      <Suspense fallback={<div className="py-20 text-center text-sm text-gray-500">Memuat Bank Ide…</div>}>
        <TabBankIde halamanAnggota />
      </Suspense>
    </div>
  );
}
