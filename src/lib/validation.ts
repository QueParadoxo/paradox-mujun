/**
 * Validações do cadastro e da conta. Espelham as regras do banco
 * (supabase/sql/01_schema.sql e 02_functions.sql).
 */

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 32;
export const PASSWORD_MIN = 8;
export const DISPLAY_NAME_MAX = 40;
export const BIO_MAX = 300;
export const CUSTOM_STATUS_TEXT_MAX = 128;
export const CUSTOM_STATUS_EMOJI_MAX = 16;

const USERNAME_RE = /^[a-zA-Z0-9._]+$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** `null` = válido; senão, a mensagem de erro em português. */
export type ValidationResult = string | null;

export function validateUsername(raw: string): ValidationResult {
  const value = raw.trim();
  if (value.length === 0) return 'Escolha um @usuário.';
  if (value.length < USERNAME_MIN)
    return `O @usuário precisa de pelo menos ${USERNAME_MIN} caracteres.`;
  if (value.length > USERNAME_MAX)
    return `O @usuário pode ter no máximo ${USERNAME_MAX} caracteres.`;
  if (!USERNAME_RE.test(value))
    return 'Use só letras sem acento, números, ponto (.) e sublinhado (_).';
  return null;
}

export function validatePassword(password: string): ValidationResult {
  if (password.length === 0) return 'Digite uma senha.';
  if (password.length < PASSWORD_MIN)
    return `A senha precisa de pelo menos ${PASSWORD_MIN} caracteres.`;
  if (password.trim().length === 0) return 'A senha não pode ser só espaços.';
  return null;
}

export function validatePasswordConfirmation(
  password: string,
  confirmation: string,
): ValidationResult {
  if (confirmation.length === 0) return 'Repita a senha.';
  if (password !== confirmation) return 'As senhas não são iguais.';
  return null;
}

export function validateEmail(raw: string): ValidationResult {
  const value = raw.trim();
  if (value.length === 0) return 'Digite seu e-mail.';
  if (!EMAIL_RE.test(value)) return 'Digite um e-mail válido.';
  return null;
}

/** Nome de exibição: opcional no cadastro (vazio = usa o @usuário). */
export function validateDisplayName(raw: string, { required = false } = {}): ValidationResult {
  const value = raw.trim();
  if (value.length === 0) return required ? 'O nome de exibição não pode ficar vazio.' : null;
  if (value.length > DISPLAY_NAME_MAX)
    return `O nome pode ter no máximo ${DISPLAY_NAME_MAX} caracteres.`;
  return null;
}

/** `ana@exemplo.com` → `an•••@exemplo.com` (para mostrar sem expor o e-mail todo). */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@');
  if (at <= 0) return '•••';
  const local = email.slice(0, at);
  const domain = email.slice(at);
  const visible = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
  return `${visible}•••${domain}`;
}
