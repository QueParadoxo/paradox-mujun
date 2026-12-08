/**
 * Wrapper obrigatório para dados do usuário no navegador (plano técnico, seção 5):
 * toda chave fica em `mujun:{userId}:{chave}`. A única exceção é o espelho
 * `mujun:last-theme` (src/lib/themeStorage.ts), sem dados pessoais.
 */

export function userKey(userId: string, key: string): string {
  if (!userId) throw new Error('[ParadoxMujun] userId obrigatório para salvar no navegador.');
  return `mujun:${userId}:${key}`;
}

export function readUserItem(userId: string, key: string): unknown {
  try {
    const raw = window.localStorage.getItem(userKey(userId, key));
    return raw === null ? null : (JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

export function writeUserItem(userId: string, key: string, value: unknown): void {
  try {
    window.localStorage.setItem(userKey(userId, key), JSON.stringify(value));
  } catch (error) {
    console.error('[ParadoxMujun] Não foi possível salvar no navegador.', error);
  }
}

export function removeUserItem(userId: string, key: string): void {
  try {
    window.localStorage.removeItem(userKey(userId, key));
  } catch {
    // Sem acesso ao localStorage: nada a remover.
  }
}
