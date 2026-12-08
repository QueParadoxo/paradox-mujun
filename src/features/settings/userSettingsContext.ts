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

/**
 * Contrato para a sincronização com o banco.
 *
 * TODO(Lote 1): implementar com o Supabase e passar para o <UserSettingsProvider>:
 * - `load`: `select theme_mode, accent_color, sounds_muted from user_settings`
 *   do usuário logado, logo após o login (aplica e atualiza `mujun:last-theme`);
 * - `save`: `upsert({ user_id, theme_mode, accent_color, sounds_muted },
 *   { onConflict: 'user_id' })` a cada alteração (sem botão de salvar);
 * - salvar também em `mujun:{userId}:theme` pelo wrapper de localStorage.
 * Neste lote (0B) nada vai ao banco: o tema fica só em `mujun:last-theme`.
 */
export interface UserSettingsSync {
  load(): Promise<UserSettingsValues | null>;
  save(values: UserSettingsValues): Promise<void>;
}

export interface UserSettingsContextValue extends UserSettingsValues {
  /** Tokens calculados para o modo e a cor atuais (com dados de contraste). */
  resolvedAccent: ResolvedAccent;
  setThemeMode(mode: ThemeMode): void;
  /** Recebe `#RRGGBB`; valores inválidos são ignorados. */
  setAccentColor(hex: string): void;
  /** Volta ao padrão D2 (#7C3AED, `accent_color = null`). */
  resetAccentColor(): void;
  setSoundsMuted(muted: boolean): void;
}

export const UserSettingsContext = createContext<UserSettingsContextValue | null>(null);
