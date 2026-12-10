import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env } from '../config/env.js';

let cachedAdminClient: SupabaseClient | null = null;

/**
 * Returns the privileged Supabase client using the service_role key when enabled,
 * or null when running in zero-setup local mock mode.
 */
export function getSupabaseAdmin(): SupabaseClient | null {
  if (!env.isSupabaseEnabled) {
    return null;
  }
  if (!cachedAdminClient) {
    cachedAdminClient = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }
  return cachedAdminClient;
}

export interface MockReportRecord {
  id: string;
  reporter_id: string;
  target_type: 'user' | 'room' | 'discussion' | 'review';
  target_id: string;
  reason: string;
  status: 'open' | 'resolved' | 'dismissed';
  reviewed_by: string | null;
  resolution_note: string;
  created_at: string;
  updated_at: string;
}

export interface MockProfileStatus {
  id: string;
  is_suspended: boolean;
}

export interface MockImportedBook {
  id: string;
  title: string;
  author: string;
  description: string;
  categorySlug: string;
  sourceUrl: string | null;
  license: string;
  isStudentResource: boolean;
  chapters: Array<{ index: number; title: string; content: string }>;
  createdAt: string;
}

/**
 * In-memory privileged store used only when API_DATA_MODE=mock.
 */
export const mockApiStore = {
  reports: [
    {
      id: '99999999-9999-9999-9999-999999999901',
      reporter_id: '00000000-0000-0000-0000-000000000002',
      target_type: 'discussion' as const,
      target_id: '88888888-8888-8888-8888-888888888801',
      reason: 'Off-topic spam during study session',
      status: 'open' as const,
      reviewed_by: null,
      resolution_note: '',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
  ] as MockReportRecord[],
  suspendedUsers: new Map<string, boolean>(),
  importedBooks: [] as MockImportedBook[],
};
