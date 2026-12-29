import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && anonKey);

// Without env vars the site renders the built-in fallback data and the
// admin page explains that the database is not connected yet.
export const supabase = isSupabaseConfigured ? createClient(url, anonKey) : null;
