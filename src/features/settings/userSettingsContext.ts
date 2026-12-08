import { createContext } from 'react';
import type { ResolvedAccent, ThemeMode } from '../../lib/theme';

/**
 * Espelho de `public.user_settings` (supabase/sql/06_preferencias.sql):
 * `theme_mode`, `accent_color` (`null` = padrão) e `sounds_muted`.
 */
export interface UserSettingsValues {
  themeMode: ThemeMode;
  accentColor: string | null;
  soundsMuted: boolean;
}

export interface UserSettingsContextValue extends UserSettingsValues {
  /** Tokens calculados para o modo e a cor atuais (com dados de contraste). */
  resolvedAccent: ResolvedAccent;
  /** Último erro ao gravar no banco (já em português), ou `null`. */
  saveError: string | null;
  setThemeMode(mode: ThemeMode): void;
  /** Recebe `#RRGGBB`; valores inválidos são ignorados. */
  setAccentColor(hex: string): void;
  /** Volta ao padrão D2 (#7C3AED, `accent_color = null`). */
  resetAccentColor(): void;
  setSoundsMuted(muted: boolean): void;
}

export const UserSettingsContext = createContext<UserSettingsContextValue | null>(null);
