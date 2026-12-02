// src/app/api/adsense/pengingat/route.ts
// Pengingat email AdSense: Vercel Cron "0 0 * * *" (07.00 WIB; hari Sabtu, Minggu, dan hari libur dilewati database).
// Hanya menerima header `Authorization: Bearer <CRON_SECRET>`. Mode bawaan SIMULASI (diatur manajer di tab Pengingat);
// mode aktif tanpa RESEND_API_KEY tetap simulasi. SQL adsense-2.sql belum dipasang → dilewati tanpa mengubah apa pun.
// Respons tidak memuat alamat penerima.
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { cronSah, jalankanPengingat, pengirimResend } from "@/lib/adsense/pengingat";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  if (!cronSah(req.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "Tidak berwenang." }, { status: 401 });
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const service = process.env.SUPABASE_SERVICE_ROLE || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!url || !service) return NextResponse.json({ error: "Env SUPABASE_SERVICE_ROLE belum diset." }, { status: 500 });
  try {
    const admin = createClient(url, service, { auth: { persistSession: false } });
    const kunci = process.env.RESEND_API_KEY || "";
    const kirim = kunci ? pengirimResend(kunci, process.env.EMAIL_FROM || "INVISUAL HR <onboarding@resend.dev>") : null;
    const r = await jalankanPengingat(admin, kirim, `${new URL(req.url).origin}/user/adsense`);
    return NextResponse.json(r);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Gagal menjalankan pengingat." }, { status: 500 });
  }
}
