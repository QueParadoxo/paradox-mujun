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
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return { mode: 'dark', accent: null };
    const { mode, accent } = parsed as Record<string, unknown>;
    return {
      mode: isThemeMode(mode) ? mode : 'dark',
      accent: typeof accent === 'string' ? normalizeHex(accent) : null,
    };
  } catch {
    return { mode: 'dark', accent: null };
  }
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
