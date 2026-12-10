// Supabase-Zugang. Beide Werte darf man öffentlich zeigen: geschützt werden die Daten
// durch die Regeln in supabase/schema.sql und das Login. Leer = Demo-Modus.
window.KALENDER_CONFIG = {
  supabaseUrl: 'https://umiknrfhzymkjagiloyx.supabase.co',    // z. B. https://abcdefgh.supabase.co
  supabaseAnonKey: 'sb_publishable_l3DU4qYEPESEQNDN7JE10w_Xn9FxD5y' // "anon public" bzw. "publishable" Key aus Project Settings > API
};
