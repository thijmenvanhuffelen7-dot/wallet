// Supabase admin-client (service role). SUPABASE_URL en SUPABASE_SERVICE_ROLE_KEY zijn automatisch beschikbaar.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { env } from './http.ts';

// deno-lint-ignore no-explicit-any
let client: SupabaseClient<any, 'public', any> | null = null;

// deno-lint-ignore no-explicit-any
export function db(): SupabaseClient<any, 'public', any> {
  client ??= createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}
