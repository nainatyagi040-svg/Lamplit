import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

describe('Supabase SQL Migrations & RLS Policy Coverage', () => {
  const migrationsDir = path.resolve(process.cwd(), '../../supabase/migrations');
  const files = fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort();
  const sql = files.map((f) => fs.readFileSync(path.join(migrationsDir, f), 'utf8')).join('\n');

  it('enables Row Level Security on every created table', () => {
    const tableMatches = [...sql.matchAll(/create table if not exists public\.([a-z0-9_]+)/gi)];
    const tableNames = tableMatches.map((m) => m[1]);

    expect(tableNames.length).toBeGreaterThanOrEqual(14);

    for (const table of tableNames) {
      const rlsRegex = new RegExp(
        `alter table public\\.${table}\\s+enable row level security`,
        'i'
      );
      expect(sql, `Missing ENABLE ROW LEVEL SECURITY on ${table}`).toMatch(rlsRegex);

      const policyRegex = new RegExp(`create policy\\s+"[^"]+"\\s+on public\\.${table}`, 'i');
      expect(sql, `Missing RLS policy on ${table}`).toMatch(policyRegex);
    }
  });

  it('defines join_reading_room RPC and role privilege protection trigger', () => {
    expect(sql).toMatch(/create or replace function public\.join_reading_room/i);
    expect(sql).toMatch(/create or replace function public\.protect_profile_privileged_fields/i);
  });

  it('configures supabase_realtime publication, replica identity full, and signup institution sync in migration 0004', () => {
    const m0004 = fs.readFileSync(
      path.join(migrationsDir, '0004_realtime_and_signup.sql'),
      'utf8'
    );
    expect(m0004).toMatch(/pg_publication_tables/i);
    expect(m0004).toMatch(/alter publication supabase_realtime add table public\.reading_rooms/i);
    expect(m0004).toMatch(/alter publication supabase_realtime add table public\.room_members/i);
    expect(m0004).toMatch(/alter publication supabase_realtime add table public\.discussions/i);
    expect(m0004).toMatch(/alter table public\.room_members replica identity full/i);
    expect(m0004).toMatch(/raw_user_meta_data->>'institution'/i);
    expect(m0004).toMatch(/on conflict \(id\) do nothing/i);
  });
});
