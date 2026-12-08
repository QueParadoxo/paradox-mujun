import { friendlyAuthError, friendlyDataError, logSupabaseError } from '../../lib/errors';
import { getSupabase } from '../../lib/supabase';

/** Resultado simples para as telas: `error` já vem em português. */
export type AuthResult<T = void> = { ok: true; data: T } | { ok: false; error: string };

/** URL de retorno dos e-mails (query string, não hash — seção 4). */
export function authRedirectUrl(kind: 'reset' | 'confirm'): string {
  return `${window.location.origin}${window.location.pathname}?auth=${kind}`;
}

export async function signInWithEmail(email: string, password: string): Promise<AuthResult> {
  const { error } = await getSupabase().auth.signInWithPassword({ email: email.trim(), password });
  if (error) {
    logSupabaseError('auth.signInWithPassword', error);
    return { ok: false, error: friendlyAuthError(error) };
  }
  return { ok: true, data: undefined };
}

export interface SignUpInput {
  email: string;
  password: string;
  username: string;
  displayName: string;
}

/** `hasSession = false` quando o projeto exige confirmar o e-mail antes de entrar. */
export async function signUpWithEmail(
  input: SignUpInput,
): Promise<AuthResult<{ hasSession: boolean }>> {
  const username = input.username.trim();
  const { data, error } = await getSupabase().auth.signUp({
    email: input.email.trim(),
    password: input.password,
    options: {
      // O trigger on_auth_user_created cria o profile a partir destes dados.
      data: { username, display_name: input.displayName.trim() || username },
      emailRedirectTo: authRedirectUrl('confirm'),
    },
  });
  if (error) {
    logSupabaseError('auth.signUp', error);
    return { ok: false, error: friendlyAuthError(error) };
  }
  // Com "proteção contra enumeração", e-mail repetido volta sem erro e sem identidades.
  if (data.user && data.user.identities?.length === 0) {
    return {
      ok: false,
      error: 'Este e-mail já está cadastrado. Entre com ele ou use "Esqueci minha senha".',
    };
  }
  return { ok: true, data: { hasSession: data.session !== null } };
}

/** `true` = livre; comparação sem diferenciar maiúsculas (RPC is_username_available). */
export async function checkUsernameAvailable(username: string): Promise<AuthResult<boolean>> {
  const { data, error } = await getSupabase().rpc('is_username_available', {
    p_username: username.trim(),
  });
  if (error) {
    logSupabaseError('rpc.is_username_available', error);
    return { ok: false, error: friendlyDataError(error) };
  }
  return { ok: true, data: data === true };
}

export async function requestPasswordReset(email: string): Promise<AuthResult> {
  const { error } = await getSupabase().auth.resetPasswordForEmail(email.trim(), {
    redirectTo: authRedirectUrl('reset'),
  });
  if (error) {
    logSupabaseError('auth.resetPasswordForEmail', error);
    return { ok: false, error: friendlyAuthError(error) };
  }
  return { ok: true, data: undefined };
}

export async function updatePassword(password: string): Promise<AuthResult> {
  const { error } = await getSupabase().auth.updateUser({ password });
  if (error) {
    logSupabaseError('auth.updateUser(password)', error);
    return { ok: false, error: friendlyAuthError(error) };
  }
  return { ok: true, data: undefined };
}
