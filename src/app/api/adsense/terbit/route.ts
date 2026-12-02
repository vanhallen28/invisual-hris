// src/app/api/adsense/terbit/route.ts
// Terbitkan satu artikel AdSense ke WordPress situsnya. Pemanggil = manajer/admin atau penulis artikel itu (diperiksa
// database lewat token login, setelah disetujui manajer). Kata sandi aplikasi WordPress dibaca dari Supabase Vault
// hanya di sini (service_role) dan tidak pernah dikirim ke browser. SQL adsense-3.sql belum dipasang → galat biasa.
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { terbitkanWp, type Ambil } from "@/lib/adsense/terbit";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (!token) return NextResponse.json({ error: "Masuk dulu." }, { status: 401 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
  const service = process.env.SUPABASE_SERVICE_ROLE || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!url || !anon || !service) return NextResponse.json({ error: "Env Supabase server belum lengkap." }, { status: 500 });
  const isi = await req.json().catch(() => null);
  const id = typeof isi?.id === "string" && /^[0-9a-f-]{36}$/i.test(isi.id) ? isi.id : null;
  if (!id) return NextResponse.json({ error: "ID artikel tidak valid." }, { status: 400 });

  const pengguna = createClient(url, anon, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
  const server = createClient(url, service, { auth: { persistSession: false } });
  try {
    const r = await terbitkanWp(pengguna, server, fetch as unknown as Ambil, id);
    if (!r.ok) return NextResponse.json({ error: r.pesan }, { status: r.kode || 400 });
    return NextResponse.json(r);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Gagal menerbitkan." }, { status: 500 });
  }
}
