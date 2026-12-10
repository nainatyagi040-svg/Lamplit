import { getSupabaseClient } from '../supabase';
import type { IDataClient } from './client';
import { MockDataAdapter } from './mockAdapter';
import { SupabaseDataAdapter } from './supabaseAdapter';

let singletonClient: IDataClient | null = null;

export function getDataClient(): IDataClient {
  if (singletonClient) return singletonClient;
  const supabase = getSupabaseClient();
  singletonClient = supabase ? new SupabaseDataAdapter(supabase) : new MockDataAdapter();
  return singletonClient;
}
