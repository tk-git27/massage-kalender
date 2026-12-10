// Supabase-Zugang. Beide Werte darf man öffentlich zeigen: geschützt werden die Daten
// durch die Regeln in supabase/schema.sql und das Login. Leer = Demo-Modus.
window.KALENDER_CONFIG = {
  supabaseUrl: '',      // z. B. https://abcdefgh.supabase.co
  supabaseAnonKey: ''   // "anon public" bzw. "publishable" Key aus Project Settings > API
};
