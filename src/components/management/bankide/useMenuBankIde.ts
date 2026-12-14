// src/components/management/bankide/useMenuBankIde.ts
// Menu "Studio Project" (portal karyawan) hanya untuk Anggota Service aktif yang BUKAN anggota Management
// (anggota Management membuka Bank Ide dari tab Management). Hanya memanggil RPC bila akun sudah diketahui
// bukan anggota Management (peranMgmt = []); bank-ide.sql belum dipasang / galat → menu tidak tampil.
"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export function useMenuBankIde(peranMgmt: readonly string[] | null): boolean {
  const [boleh, setBoleh] = useState(false);
  const bukanAnggota = Array.isArray(peranMgmt) && peranMgmt.length === 0;
  useEffect(() => {
    if (!bukanAnggota) return;
    let hidup = true;
    // Satu RPC kecil; sengaja tanpa mengimpor modul Bank Ide agar bundel portal karyawan tidak bertambah.
    Promise.resolve(supabase.rpc("bi_saya")).then(({ data, error }) => {
      if (hidup && !error) setBoleh(Array.isArray(data?.peran) && data.peran.includes("anggota_service"));
    }).catch(() => {});
    return () => { hidup = false; };
  }, [bukanAnggota]);
  return bukanAnggota && boleh;
}

/** Ikon bola lampu (heroicons outline) untuk menu Studio Project. */
export const IKON_BANK_IDE_D = "M12 18v-5.25m0 0a6.01 6.01 0 001.5-.189m-1.5.189a6.01 6.01 0 01-1.5-.189m3.75 7.478a12.06 12.06 0 01-4.5 0m3.75 2.383a14.406 14.406 0 01-3 0M14.25 18v-.192c0-.983.658-1.823 1.508-2.316a7.5 7.5 0 10-7.517 0c.85.493 1.509 1.333 1.509 2.316V18";
