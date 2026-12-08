import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../types/database';

/**
 * Instância única do cliente Supabase (fluxo PKCE, compatível com HashRouter).
 *
 * Se VITE_SUPABASE_URL ou VITE_SUPABASE_ANON_KEY faltarem (ou a URL for inválida),
 * `supabase` fica `null` e `supabaseConfigError` descreve o problema, para a UI
 * mostrar uma tela de erro clara em vez de quebrar em branco.
 */

const url = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

function validateConfig(): string | null {
  const missing: string[] = [];
  if (!url) missing.push('VITE_SUPABASE_URL');
  if (!anonKey) missing.push('VITE_SUPABASE_ANON_KEY');
  if (missing.length > 0) {
    return `Variável(is) de ambiente ausente(s): ${missing.join(', ')}. Crie o arquivo .env a partir do .env.example (local) ou configure os Secrets do repositório (GitHub Actions) e gere o build novamente.`;
  }
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return 'VITE_SUPABASE_URL deve começar com https:// (ou http:// em ambiente local).';
    }
  } catch {
    return 'VITE_SUPABASE_URL não é uma URL válida (ex.: https://seu-projeto.supabase.co).';
  }
  return null;
}

export const supabaseConfigError: string | null = validateConfig();

export type AppSupabaseClient = SupabaseClient<Database>;

export const supabase: AppSupabaseClient | null = supabaseConfigError
  ? null
  : createClient<Database>(url, anonKey, {
      auth: {
        flowType: 'pkce',
        detectSessionInUrl: true,
        persistSession: true,
        autoRefreshToken: true,
      },
    });

if (supabaseConfigError) {
  console.error('[ParadoxMujun] Configuração do Supabase inválida:', supabaseConfigError);
}

/** Cliente garantido (as telas só montam quando a configuração é válida). */
export function getSupabase(): AppSupabaseClient {
  if (!supabase) throw new Error(supabaseConfigError ?? 'Supabase não configurado.');
  return supabase;
}

/** Host do projeto (sem a chave), seguro para exibir na tela. */
export const supabaseHost: string | null = supabaseConfigError ? null : new URL(url).host;
