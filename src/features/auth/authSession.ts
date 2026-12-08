import { queryClient } from '../../lib/queryClient';
import { resetAllStores } from '../../lib/stores';
import { supabase } from '../../lib/supabase';

/**
 * `?auth=reset` ou `?auth=confirm` (retorno dos e-mails, plano técnico seção 4).
 * Lido uma vez no carregamento, antes do HashRouter montar.
 */
const bootAuthParam: string | null = new URLSearchParams(window.location.search).get('auth');
let bootParamConsumed = false;

export function isRecoveryBoot(): boolean {
  return bootAuthParam === 'reset';
}

/**
 * Depois que o supabase-js trocou o `?code=` pela sessão: limpa a query string
 * e aponta o hash para a tela certa. Precisa rodar antes do HashRouter montar.
 */
export function consumeBootAuthParam(): void {
  if (bootParamConsumed) return;
  bootParamConsumed = true;
  if (bootAuthParam !== 'reset' && bootAuthParam !== 'confirm') {
    return;
  }
  const hash = bootAuthParam === 'reset' ? '#/reset-password' : '#/channels/@me';
  window.history.replaceState(null, '', window.location.pathname + hash);
}

/**
 * Isolamento entre contas (seção 5): roda no logout e na troca de user.id.
 * Limpa cache do TanStack Query, stores Zustand e assinaturas Realtime.
 * (Cache de URLs assinadas do Storage entra junto com os anexos, no Lote 4.)
 */
export function isolateAccountData(): void {
  queryClient.clear();
  resetAllStores();
  // Fora do callback do onAuthStateChange para não travar o cliente de auth.
  window.setTimeout(() => {
    void supabase?.removeAllChannels();
  }, 0);
}
