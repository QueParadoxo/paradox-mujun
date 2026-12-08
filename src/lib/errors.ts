/**
 * Log padronizado + tradução de erros do Supabase para mensagens amigáveis
 * (plano técnico, seção 10).
 */

/** Erro com mensagem já em português, para mostrar direto na tela. */
export class FriendlyError extends Error {}

/** Mensagem para a tela a partir de qualquer erro capturado. */
export function messageOf(error: unknown): string {
  if (error instanceof FriendlyError) return error.message;
  return friendlyDataError(error);
}

interface ErrorLike {
  name?: unknown;
  code?: unknown;
  status?: unknown;
  message?: unknown;
  details?: unknown;
  hint?: unknown;
}

function asErrorLike(error: unknown): ErrorLike {
  return typeof error === 'object' && error !== null ? (error as ErrorLike) : {};
}

function str(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

/** `console.error` com o formato do projeto. Nunca registra senhas ou tokens. */
export function logSupabaseError(context: string, error: unknown): void {
  const e = asErrorLike(error);
  console.error('[ParadoxMujun]', {
    context,
    code: e.code,
    status: e.status,
    message: e.message ?? String(error),
    details: e.details,
    hint: e.hint,
  });
}

export const NETWORK_ERROR_MESSAGE =
  'Sem conexão com o servidor. Confira sua internet; se estiver tudo certo, o projeto pode estar pausado ou acordando — tente de novo em alguns segundos.';

export function isNetworkError(error: unknown): boolean {
  const e = asErrorLike(error);
  const name = str(e.name);
  const message = str(e.message).toLowerCase();
  return (
    name === 'AuthRetryableFetchError' ||
    name === 'TypeError' ||
    message.includes('failed to fetch') ||
    message.includes('networkerror') ||
    message.includes('load failed') ||
    message.includes('fetch failed') ||
    (typeof e.status === 'number' &&
      (e.status === 0 ||
        e.status === 502 ||
        e.status === 503 ||
        e.status === 504 ||
        e.status === 540))
  );
}

/** Erros do Supabase Auth (login, cadastro, senha). */
export function friendlyAuthError(error: unknown): string {
  if (isNetworkError(error)) return NETWORK_ERROR_MESSAGE;
  const e = asErrorLike(error);
  const code = str(e.code);
  const message = str(e.message).toLowerCase();

  switch (code) {
    case 'invalid_credentials':
      return 'E-mail ou senha incorretos.';
    case 'email_not_confirmed':
      return 'Confirme seu e-mail antes de entrar (veja sua caixa de entrada).';
    case 'user_already_exists':
    case 'email_exists':
      return 'Este e-mail já está cadastrado. Entre com ele ou use "Esqueci minha senha".';
    case 'weak_password':
      return 'Senha fraca. Use pelo menos 8 caracteres, misturando letras e números.';
    case 'same_password':
      return 'A nova senha precisa ser diferente da atual.';
    case 'email_address_invalid':
      return 'Este e-mail não é aceito. Use outro endereço.';
    case 'signup_disabled':
      return 'Novos cadastros estão desativados no momento.';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Muitas tentativas seguidas. Espere um pouco e tente de novo.';
    case 'reauthentication_needed':
      return 'Por segurança, saia e entre de novo antes de trocar a senha.';
    case 'session_not_found':
    case 'session_expired':
    case 'refresh_token_not_found':
      return 'Sua sessão expirou. Entre de novo.';
    case 'unexpected_failure':
      // O trigger de perfil falha quando o @usuário foi ocupado no mesmo instante.
      if (message.includes('database error saving new user')) {
        return 'Não foi possível criar a conta: esse @usuário acabou de ser ocupado. Escolha outro.';
      }
      break;
  }
  if (message.includes('invalid login credentials')) return 'E-mail ou senha incorretos.';
  if (message.includes('already registered')) {
    return 'Este e-mail já está cadastrado. Entre com ele ou use "Esqueci minha senha".';
  }
  if (message.includes('database error saving new user')) {
    return 'Não foi possível criar a conta: esse @usuário acabou de ser ocupado. Escolha outro.';
  }
  if (message.includes('password should be at least')) {
    return 'A senha precisa de pelo menos 8 caracteres.';
  }
  return 'Algo deu errado. Tente de novo em instantes.';
}

/** Erros de tabela/RPC/Storage. */
export function friendlyDataError(error: unknown): string {
  if (isNetworkError(error)) return NETWORK_ERROR_MESSAGE;
  const e = asErrorLike(error);
  const code = str(e.code);
  const message = str(e.message).toLowerCase();
  switch (code) {
    case '42501':
      return 'Você não tem permissão para fazer isso.';
    case '23505':
      return 'Registro já existente (ex.: @usuário em uso).';
    case '23514':
      return 'Algum valor está fora do formato aceito. Confira os campos.';
    case 'PGRST116':
      return 'Item não encontrado.';
    case 'P0001': {
      // RAISE EXCEPTION das nossas funções SQL: a mensagem já está em português.
      const original = str(e.message).trim();
      if (original) return original;
      break;
    }
  }
  if (message.includes('row-level security') || message.includes('unauthorized')) {
    return 'Você não tem permissão para fazer isso.';
  }
  if (
    message.includes('exceeded the maximum allowed size') ||
    message.includes('payload too large')
  ) {
    return 'Arquivo grande demais (máximo de 2 MB).';
  }
  if (message.includes('mime type') || message.includes('invalid_mime_type')) {
    return 'Tipo de arquivo não aceito. Use JPG, PNG, WebP ou GIF.';
  }
  return 'Algo deu errado. Tente de novo em instantes.';
}
