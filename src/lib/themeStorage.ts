import { readUserItem, writeUserItem } from './localStorage';
import { isThemeMode, normalizeHex, type ThemeMode } from './theme';

/**
 * Espelho leve do tema para o script anti-piscada do index.html.
 * Única chave sem userId permitida pelo plano técnico (sem dados pessoais).
 */
export const LAST_THEME_KEY = 'mujun:last-theme';

export interface LastTheme {
  mode: ThemeMode;
  /** Cor escolhida (`#RRGGBB`) ou `null` para o padrão. */
  accent: string | null;
}

export function readLastTheme(): LastTheme {
  try {
    const raw = window.localStorage.getItem(LAST_THEME_KEY);
    if (!raw) return { mode: 'dark', accent: null };
    return parseTheme(JSON.parse(raw)) ?? { mode: 'dark', accent: null };
  } catch {
    return { mode: 'dark', accent: null };
  }
}

function parseTheme(value: unknown): LastTheme | null {
  if (typeof value !== 'object' || value === null) return null;
  const { mode, accent } = value as Record<string, unknown>;
  if (!isThemeMode(mode)) return null;
  return { mode, accent: typeof accent === 'string' ? normalizeHex(accent) : null };
}

/** Cache por conta: `mujun:{userId}:theme` (para aplicar antes do banco responder). */
export interface UserThemeCache extends LastTheme {
  soundsMuted: boolean;
}

export function readUserTheme(userId: string): UserThemeCache | null {
  const value = readUserItem(userId, 'theme');
  const theme = parseTheme(value);
  if (!theme) return null;
  const muted = (value as Record<string, unknown>).soundsMuted;
  return { ...theme, soundsMuted: muted === true };
}

export function writeUserTheme(userId: string, cache: UserThemeCache): void {
  writeUserItem(userId, 'theme', cache);
}

/**
 * Grava `{ mode, accent }` e, como cache, as variáveis `--accent*` já calculadas,
 * para o index.html aplicar a cor certa antes do React carregar.
 */
export function writeLastTheme(theme: LastTheme, cssVars: Record<string, string>): void {
  try {
    window.localStorage.setItem(
      LAST_THEME_KEY,
      JSON.stringify({ mode: theme.mode, accent: theme.accent, vars: cssVars }),
    );
  } catch (error) {
    console.error('[ParadoxMujun] Não foi possível salvar o tema no localStorage.', error);
  }
}
