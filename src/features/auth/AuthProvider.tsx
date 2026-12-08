import type { Session } from '@supabase/supabase-js';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { LogoMark } from '../../components/ShieldMark';
import { logSupabaseError } from '../../lib/errors';
import { supabase } from '../../lib/supabase';
import { AuthContext, type AuthContextValue, type AuthStatus } from './authContext';
import { consumeBootAuthParam, isRecoveryBoot, isolateAccountData } from './authSession';

interface State {
  status: AuthStatus;
  session: Session | null;
}

/**
 * Sessão do Supabase Auth + isolamento entre contas.
 * Só renderiza o app depois de saber se há sessão (evita piscar a tela de login).
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(() => ({
    status: supabase ? 'loading' : 'signedOut',
    session: null,
  }));
  const [recovery, setRecovery] = useState(isRecoveryBoot);
  // `undefined` = ainda não sabemos quem estava logado.
  const previousUserId = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      const nextUserId = session?.user.id ?? null;
      const previous = previousUserId.current;
      if (event === 'SIGNED_OUT' || (previous !== undefined && previous !== nextUserId)) {
        isolateAccountData();
      }
      previousUserId.current = nextUserId;

      if (event === 'INITIAL_SESSION') consumeBootAuthParam();
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      if (event === 'SIGNED_OUT') setRecovery(false);

      setState({ status: session ? 'signedIn' : 'signedOut', session });
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const finishRecovery = useCallback(() => setRecovery(false), []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) {
      logSupabaseError('auth.signOut', error);
      // Sem conexão: encerra ao menos a sessão local deste navegador.
      await supabase.auth.signOut({ scope: 'local' });
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status: state.status,
      session: state.session,
      user: state.session?.user ?? null,
      recovery,
      finishRecovery,
      signOut,
    }),
    [state, recovery, finishRecovery, signOut],
  );

  if (state.status === 'loading') {
    return (
      <main className="screen" aria-busy="true">
        <div className="boot-splash">
          <LogoMark />
          <span className="muted">Carregando…</span>
        </div>
      </main>
    );
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
