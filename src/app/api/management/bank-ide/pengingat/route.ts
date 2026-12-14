// src/app/api/management/bank-ide/pengingat/route.ts
// Pengingat MP5 Bank Ide: Vercel Cron "0 7 * * 1-5" (14.00 WIB, Senin–Jumat). Database (bi_pengingat_mp5) hanya
// mengembalikan penerima pada hari kerja TERAKHIR minggu itu (biasanya Jumat) dan bila Management sudah dibuka untuk anggota:
// Leader Marketplace yang ide minggu ini masih < 3. Hanya menerima `Authorization: Bearer <CRON_SECRET>`.
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { cronSah } from "@/lib/management/pengingat";
import { kirimPush } from "@/lib/server/kirimPush";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET(req: Request) {
  if (!cronSah(req.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "Tidak berwenang." }, { status: 401 });
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const service = process.env.SUPABASE_SERVICE_ROLE || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!url || !service || !process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) {
    return NextResponse.json({ error: "Env push belum lengkap (SUPABASE_SERVICE_ROLE / VAPID)." }, { status: 500 });
  }
  try {
    const admin = createClient(url, service, { auth: { persistSession: false } });
    const { data, error } = await admin.rpc("bi_pengingat_mp5");
    if (error) {
      if (error.code === "PGRST202" || /could not find the function/i.test(error.message || "")) return NextResponse.json({ ok: true, dikirim: 0, dilewati: "belum-dipasang" });
      throw new Error(error.message);
    }
    const baris = (Array.isArray(data) ? data : []) as { user_id: string; jumlah: number }[];
    let terkirim = 0;
    for (const b of baris) {
      const r = await kirimPush(admin, [b.user_id], {
        title: "Bank Ide: target 3 ide minggu ini",
        body: `Baru ${b.jumlah} dari 3 ide minggu ini. Tenggat hari ini pukul 18.00 WIB.`,
        url: "/user/management?tab=bank-ide&sub=ajukan",
        tag: "bank-ide-mp5",
      });
      terkirim += r.sent;
    }
    return NextResponse.json({ ok: true, dikirim: baris.length, terkirim });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Gagal menjalankan pengingat." }, { status: 500 });
  }
}
