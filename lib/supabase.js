import { createClient } from "@supabase/supabase-js";

// The publishable (anon) key is meant to be public: it ships in the browser
// code of every Supabase app, and Row Level Security in supabase/schema.sql
// decides what each visitor can read or change. The fallbacks below mean the
// Vercel site works without extra settings; .env.local overrides them.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://dvbhktfmywicytcajask.supabase.co";
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_P46i4O4WIPLAjif9tZzmew_Ca7mGWaM";

export const supabase = createClient(url, key);

export const GALLERY_BUCKET = "galleries";
