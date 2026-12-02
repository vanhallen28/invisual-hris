// src/app/admin/adsense/page.tsx — modul AdSense (lihat components/adsense/AdSense.tsx)
"use client";

import { Suspense } from "react";
import AdSense from "@/components/adsense/AdSense";

export default function HalamanAdsense() {
  return (
    <Suspense fallback={<div className="py-20 text-center text-sm text-gray-500">Memuat AdSense…</div>}>
      <AdSense portal="admin" />
    </Suspense>
  );
}
