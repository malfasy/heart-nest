const SUPABASE_URL = 'https://eqonomxnsmchpmprriwr.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_aOHS0egUp1TK0BIKs0bi6g_oD9eAaMT';

const { createClient } = supabase;
const _supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

window._supabase = _supabase;
