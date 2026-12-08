/** Mesmo formato do CHECK de `public.invites.code` (01_schema.sql). */
export const INVITE_CODE_RE = /^[a-zA-Z0-9_-]{6,24}$/;

/** Endereço público do app (os links de convite sempre apontam para o site no ar). */
export const PUBLIC_APP_URL = 'https://queparadoxo.github.io/paradox-mujun/';

/**
 * Extrai o código de um convite digitado ou colado. Aceita:
 * - só o código: `ab12cd34`
 * - o link completo: `https://queparadoxo.github.io/paradox-mujun/#/invite/ab12cd34`
 * - pedaços do link: `#/invite/ab12cd34`, `/invite/ab12cd34`, `invite/ab12cd34`
 * Retorna `null` quando não há um código válido.
 */
export function extractInviteCode(input: string): string | null {
  const value = input.trim();
  if (!value) return null;
  if (INVITE_CODE_RE.test(value)) return value;

  const match = /(?:^|[/#])invite\/([^/?#\s]+)/i.exec(value);
  if (!match?.[1]) return null;
  let code = match[1];
  try {
    code = decodeURIComponent(code);
  } catch {
    return null;
  }
  return INVITE_CODE_RE.test(code) ? code : null;
}

/** Link para compartilhar. Em desenvolvimento usa o endereço local, para testar. */
export function buildInviteUrl(code: string, base: string = PUBLIC_APP_URL): string {
  const root = base.endsWith('/') ? base : `${base}/`;
  return `${root}#/invite/${encodeURIComponent(code)}`;
}
