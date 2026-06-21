import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

let client: SupabaseClient<Database> | null = null;

export function createSupabaseClient(url: string, anonKey: string): SupabaseClient<Database> {
  client = createClient<Database>(url, anonKey);
  return client;
}

export function getSupabase(): SupabaseClient<Database> {
  if (!client) {
    throw new Error('Supabase client not initialized. Call createSupabaseClient first.');
  }
  return client;
}

/** @deprecated use getSupabase() after init */
export const supabase = new Proxy({} as SupabaseClient<Database>, {
  get(_target, prop) {
    return getSupabase()[prop as keyof SupabaseClient<Database>];
  },
});
