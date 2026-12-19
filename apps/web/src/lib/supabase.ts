import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export function checkSupabaseConfigured(): boolean {
  const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
  const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();
  const explicitMode = (import.meta.env.VITE_DATA_MODE as string | undefined)?.trim();
  return explicitMode !== 'mock' && Boolean(supabaseUrl) && Boolean(supabaseAnonKey);
}

export function isMockAllowed(): boolean {
  return (import.meta.env.VITE_ALLOW_MOCK as string | undefined)?.trim() === 'true';
}

export function isAppNotConfigured(): boolean {
  return Boolean(import.meta.env.PROD) && !checkSupabaseConfigured() && !isMockAllowed();
}

export const isSupabaseConfigured = checkSupabaseConfigured();

let client: SupabaseClient | null = null;
let cachedKey = '';

export function getSupabaseClient(): SupabaseClient | null {
  if (!checkSupabaseConfigured()) {
    return null;
  }
  const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string).trim();
  const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string).trim();
  const key = `${supabaseUrl}::${supabaseAnonKey}`;
  if (!client || cachedKey !== key) {
    client = createClient(supabaseUrl, supabaseAnonKey);
    cachedKey = key;
  }
  return client;
}
