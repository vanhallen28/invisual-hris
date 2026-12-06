// src/lib/tracker/content.ts
// Lapisan data Content Hub (divisi Marketing & Social Media).
type SB = any;

export const PLATFORMS = [
  { id: 'instagram', label: 'Instagram', color: 'bg-[#E1306C]' },
  { id: 'tiktok', label: 'TikTok', color: 'bg-[#00c2cb]' },
  { id: 'facebook', label: 'Facebook', color: 'bg-[#1877F2]' },
  { id: 'linkedin', label: 'LinkedIn', color: 'bg-[#0A66C2]' },
  { id: 'youtube', label: 'YouTube', color: 'bg-[#FF0000]' },
  { id: 'threads', label: 'Threads', color: 'bg-zinc-500' },
  { id: 'x', label: 'X / Twitter', color: 'bg-kartu-hover' },
  { id: 'marketplace', label: 'Marketplace', color: 'bg-[#f59e0b]' },
];

export const CONTENT_TYPES = ['Feed', 'Carousel', 'Reels / Video', 'Story', 'Artikel / Blog', 'Ads / Iklan'];

/* ── Content Pillar per platform (6 Des 2026) ──────────────────────────────────────────
   Nama pilar unik, jadi platform & funnel selalu bisa diturunkan dari nama pilarnya.
   Funnel "-" (Hiring / Internal) disimpan kosong (null). */
export type Funnel = 'TOFU' | 'MOFU' | 'BOFU';
export const PILAR_PLATFORM = ['Instagram', 'IG Story', 'TikTok', 'Behance', 'Website', 'Email', 'Meta Ads', 'Google Ads', 'Umum'] as const;
export const PILAR_KONTEN: { platform: (typeof PILAR_PLATFORM)[number]; pilar: string; funnel: Funnel | null }[] = [
  { platform: 'Instagram', pilar: 'Brand Talk', funnel: 'TOFU' },
  { platform: 'Instagram', pilar: 'Illustration Play', funnel: 'TOFU' },
  { platform: 'Instagram', pilar: 'Case Study', funnel: 'MOFU' },
  { platform: 'Instagram', pilar: 'Inside the Studio', funnel: 'MOFU' },
  { platform: 'Instagram', pilar: 'Proof & Offer', funnel: 'BOFU' },
  { platform: 'IG Story', pilar: 'Story — BTS Harian', funnel: 'TOFU' },
  { platform: 'IG Story', pilar: 'Story — Repost Karya / Testimoni', funnel: 'MOFU' },
  { platform: 'IG Story', pilar: 'Story — CTA Konsultasi', funnel: 'BOFU' },
  { platform: 'TikTok', pilar: 'Drama Klien', funnel: 'TOFU' },
  { platform: 'TikTok', pilar: 'Daily Invi', funnel: 'TOFU' },
  { platform: 'TikTok', pilar: 'Karakter Spotlight', funnel: 'TOFU' },
  { platform: 'TikTok', pilar: 'Di Balik Karya', funnel: 'MOFU' },
  { platform: 'Behance', pilar: 'Behance — Project Case Study', funnel: 'MOFU' },
  { platform: 'Behance', pilar: 'Behance — Illustration Showcase', funnel: 'TOFU' },
  { platform: 'Website', pilar: 'Web — Insight Branding', funnel: 'TOFU' },
  { platform: 'Website', pilar: 'Web — Portfolio Update', funnel: 'MOFU' },
  { platform: 'Email', pilar: 'Email — Newsletter / Insight', funnel: 'MOFU' },
  { platform: 'Email', pilar: 'Email — Offer & Follow-up', funnel: 'BOFU' },
  { platform: 'Meta Ads', pilar: 'Ads — Boost Konten IG', funnel: 'TOFU' },
  { platform: 'Meta Ads', pilar: 'Ads — Awareness / Video Views', funnel: 'TOFU' },
  { platform: 'Meta Ads', pilar: 'Ads — Traffic ke Website', funnel: 'MOFU' },
  { platform: 'Meta Ads', pilar: 'Ads — Lead / Form Konsultasi', funnel: 'BOFU' },
  { platform: 'Meta Ads', pilar: 'Ads — Retargeting', funnel: 'BOFU' },
  { platform: 'Google Ads', pilar: 'Ads — Google Search', funnel: 'BOFU' },
  { platform: 'Google Ads', pilar: 'Ads — Google Display / YouTube', funnel: 'TOFU' },
  { platform: 'Umum', pilar: 'Hiring / Internal', funnel: null },
  { platform: 'Umum', pilar: 'Tren / Momen', funnel: 'TOFU' },
];
export const CONTENT_PILLARS = PILAR_KONTEN.map((p) => p.pilar);
/** Pilar sebelum 6 Des 2026 — tidak bisa dipilih lagi, tetapi brief lama tetap menyimpan & menampilkannya. */
export const PILAR_LAMA = [
  'Awareness', 'Edukasi', 'Engagement', 'Promosi / Hard Selling', 'Soft Selling',
  'Entertainment / Hiburan', 'Inspirasi', 'Testimoni / Social Proof', 'Behind The Scenes', 'Tips & Trik',
];
export const infoPilar = (nama: string | null | undefined) => PILAR_KONTEN.find((p) => p.pilar === nama) || null;
export const pilarUntuk = (platform: string | null | undefined) => (platform ? PILAR_KONTEN.filter((p) => p.platform === platform) : PILAR_KONTEN);
/** Platform strategi → tombol "Platform Tayang" yang sesuai (dipilih otomatis bila belum ada yang dipilih). */
export const PLATFORM_TAYANG: Record<string, string> = { Instagram: 'instagram', 'IG Story': 'instagram', TikTok: 'tiktok' };
export const FUNNEL_INFO: Record<Funnel, { label: string; kelas: string }> = {
  // biru/ungu/hijau: warna yang ikut digelapkan tema Neo-Brutal (mode-terang), jadi tetap terbaca di kedua tema
  TOFU: { label: 'TOFU · Awareness', kelas: 'bg-blue-500/10 text-blue-300 border-blue-500/30' },
  MOFU: { label: 'MOFU · Pertimbangan', kelas: 'bg-purple-500/10 text-purple-300 border-purple-500/30' },
  BOFU: { label: 'BOFU · Konversi', kelas: 'bg-green-500/10 text-green-200 border-green-500/30' },
};
export const PROMOSI = ['Tidak', 'Boost IG', 'Meta Ads', 'Google Ads'];
export const dipromosikan = (p: any) => !!p?.promosi && p.promosi !== 'Tidak';
/** Funnel tersimpan; brief yang belum menyimpannya memakai turunan dari nama pilar. */
export const funnelDari = (p: any): Funnel | null => (p?.funnel as Funnel) || infoPilar(p?.content_pillar)?.funnel || null;
export const angkaRupiah = (s: string) => { const d = String(s || '').replace(/\D/g, '').slice(0, 12); return d ? Number(d) : null; };
export const formatRibuan = (n: any) => (n === null || n === undefined || n === '' ? '' : Number(n).toLocaleString('id-ID'));
/** Pesan bila brief belum lengkap untuk disimpan lewat tombol utama (null = boleh). */
export const cekPromosi = (p: any) => (dipromosikan(p) && !(Number(p?.budget_iklan) > 0) ? 'Isi Budget Iklan (Rp) — konten ini dipromosikan.' : null);

/* Kolom baru (content-pilar.sql). Selama SQL belum dijalankan, kunci ini dibuang dari data yang dikirim
   agar simpan tidak gagal ("column does not exist"); field Dipromosikan & Budget disembunyikan. */
export const KOLOM_PILAR = ['pillar_platform', 'funnel', 'promosi', 'budget_iklan'];
let kolomPilarAda: boolean | null = null;
let cekKolomPilar: Promise<boolean> | null = null;
export function adaKolomPilar(supabase: SB): Promise<boolean> {
  if (kolomPilarAda !== null) return Promise.resolve(kolomPilarAda);
  if (!cekKolomPilar) {
    cekKolomPilar = Promise.resolve(supabase.from('content_posts').select(`id,${KOLOM_PILAR.join(',')}`).limit(1))
      .then(({ error }: any) => {
        if (!error) return (kolomPilarAda = true);
        if (error.code === '42703' || /does not exist|could not find/i.test(error.message || '')) return (kolomPilarAda = false);
        return false;   // galat lain (mis. jaringan): jangan disimpan, coba lagi lain kali
      })
      .catch(() => false)
      .finally(() => { cekKolomPilar = null; });
  }
  return cekKolomPilar;
}
const saringKolom = (obj: any, ada: boolean) => {
  if (ada || !obj) return obj;
  const salin = { ...obj };
  for (const k of KOLOM_PILAR) delete salin[k];
  return salin;
};

export const CONTENT_STATUS = [
  { id: 'Brief', color: 'bg-kartu-hover', ring: 'border-white/10' },
  { id: 'Produksi', color: 'bg-primer-terang', ring: 'border-[#579bfc]' },
  { id: 'Review', color: 'bg-amber-500', ring: 'border-amber-500' },
  { id: 'Revisi', color: 'bg-red-500', ring: 'border-red-500' },
  { id: 'Approved', color: 'bg-emerald-500', ring: 'border-emerald-500' },
  { id: 'Tayang', color: 'bg-purple-500', ring: 'border-purple-500' },
];

export const statusColor = (s: string) => CONTENT_STATUS.find((x) => x.id === s)?.color || 'bg-kartu-hover';
export const platformMeta = (p: string) => PLATFORMS.find((x) => x.id === p) || { id: p, label: p, color: 'bg-kartu-hover' };

// Engagement Rate = (likes + comments + shares + saves) / reach * 100
export const engagementRate = (c: any) => {
  const reach = Number(c?.reach || 0);
  if (!reach) return 0;
  const eng = Number(c?.likes || 0) + Number(c?.comments || 0) + Number(c?.shares || 0) + Number(c?.saves || 0);
  return Math.round((eng / reach) * 1000) / 10; // 1 desimal
};

export async function loadContent(supabase: SB, boardId: string) {
  const { data, error } = await supabase
    .from('content_posts')
    .select('*')
    .eq('board_id', boardId)
    .order('publish_at', { ascending: true, nullsFirst: false });
  if (error) throw new Error(error.message);
  return data || [];
}

// Konten yang ditugaskan ke seorang anggota (dipakai di My Tasks)
export async function loadMyContent(supabase: SB, memberId: string) {
  const { data, error } = await supabase
    .from('content_posts')
    .select('*')
    .eq('assignee_id', memberId)
    .order('publish_at', { ascending: true, nullsFirst: false });
  if (error) throw new Error(error.message);
  return data || [];
}

export async function addContent(supabase: SB, payload: any) {
  const ada = await adaKolomPilar(supabase);
  const { data, error } = await supabase.from('content_posts').insert(saringKolom(payload, ada)).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateContent(supabase: SB, id: string, patch: any) {
  const ada = await adaKolomPilar(supabase);
  const { error } = await supabase
    .from('content_posts')
    .update({ ...saringKolom(patch, ada), updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteContent(supabase: SB, id: string) {
  const { error } = await supabase.from('content_posts').delete().eq('id', id);
  if (error) throw new Error(error.message);
}
