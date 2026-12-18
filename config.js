// Nastavení účtů (Supabase): Project Settings → API → Project URL a klíč „anon public“.
// Anon klíč je veřejný a patří sem – data chrání pravidla v databázi (Row Level Security, viz supabase.sql).
// NIKDY sem nedávej klíč „service_role“ ani heslo k databázi.
export const SUPABASE_URL = '';
export const SUPABASE_ANON_KEY = '';
