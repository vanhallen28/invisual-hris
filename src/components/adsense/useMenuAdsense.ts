// src/components/adsense/useMenuAdsense.ts
// Menu "AdSense" tampil hanya bila adsense-1.sql terpasang DAN akun punya peran (@invisual.studio selalu; karyawan lain bila
// diberi peran di Edit karyawan → Akses AdSense). Belum dipasang / galat / tanpa peran → tersembunyi. Satu RPC kecil per muat tata letak.
"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { bacaPeran } from "@/lib/adsense/adsense";

export function useMenuAdsense(): boolean {
  const [boleh, setBoleh] = useState(false);
  useEffect(() => {
    let hidup = true;
    (async () => {
      const { data } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
      if (!hidup || !data?.user) return;
      const p = await bacaPeran(supabase);
      if (hidup) setBoleh(p !== null);
    })();
    return () => { hidup = false; };
  }, []);
  return boleh;
}
