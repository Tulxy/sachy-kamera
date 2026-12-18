// Nastavení účtů (Supabase): Project Settings → API Keys → „Publishable key“.
// Tento klíč je veřejný a patří sem – data chrání pravidla v databázi (Row Level Security, viz supabase.sql).
// NIKDY sem nedávej „secret“ / „service_role“ klíč ani heslo k databázi.
export const SUPABASE_URL = 'https://lkerijvsgkcpdtwqogom.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_oADyicJ4RzaJT3xnpKOOPg_5byM6jj2';
