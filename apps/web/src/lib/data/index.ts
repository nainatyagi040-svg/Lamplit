import { checkSupabaseConfigured, getSupabaseClient, isAppNotConfigured } from '../supabase';
import type { IDataClient } from './client';
import { MockDataAdapter } from './mockAdapter';
import { SupabaseDataAdapter } from './supabaseAdapter';

let singletonClient: IDataClient | null = null;

export function getDataClient(): IDataClient {
  if (isAppNotConfigured()) {
    throw new Error(
      'Lamplit is not configured: set VITE_DATA_MODE=supabase, VITE_SUPABASE_URL, and VITE_SUPABASE_ANON_KEY.'
    );
  }
  if (singletonClient) {
    if (checkSupabaseConfigured() && singletonClient.mode !== 'supabase') {
      singletonClient = null;
    } else {
      return singletonClient;
    }
  }
  const supabase = getSupabaseClient();
  singletonClient = supabase ? new SupabaseDataAdapter(supabase) : new MockDataAdapter();
  return singletonClient;
}

export function resetDataClientForTests(): void {
  singletonClient = null;
}
