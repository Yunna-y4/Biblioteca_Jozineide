/**
 * ============================================================================
 * CONFIGURAÇÃO SUPABASE (MODO DUAL: NUVEM + FALLBACK LOCAL AUTOMÁTICO)
 * ============================================================================
 * Para ligar o banco de dados real em nuvem:
 * 1. Crie um projeto gratuito em https://supabase.com
 * 2. Execute o script supabase/schema.sql no SQL Editor do Supabase
 * 3. Cole abaixo a Project URL e a anon public key (Settings -> API)
 *
 * IMPORTANTE (Cibersegurança):
 * - A chave "anon" é pública por design e protegida pelas regras RLS do banco.
 * - NUNCA cole a chave "service_role" em código front-end!
 * ============================================================================
 */

const SUPABASE_CONFIG = {
    url: 'https://uytzhqksdhvzwbertdcg.supabase.co',      // Ex: 'https://seu-projeto.supabase.co'
    anonKey: 'sb_publishable_VRibvlSeSmjUjNEd3ORxuw_qouvF1Of'   // Ex: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...'
};

function isSupabaseConfigurado() {
    return Boolean(
        SUPABASE_CONFIG.url &&
        SUPABASE_CONFIG.anonKey &&
        SUPABASE_CONFIG.url.startsWith('https://')
    );
}
