import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

export const isCloudConfigured = Boolean(
  supabaseUrl && supabaseKey && supabaseUrl.startsWith('https://'),
);

// A publishable/anon key is safe to use in a browser only when Row Level
// Security is enabled and correctly configured on the database tables.
export const supabase = isCloudConfigured
  ? createClient(supabaseUrl, supabaseKey)
  : null;