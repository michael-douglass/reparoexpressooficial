import { createSupabaseClient } from '@reparo/supabase';

const url = import.meta.env.VITE_SUPABASE_URL as string;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

if (url && key) {
  createSupabaseClient(url, key);
}
