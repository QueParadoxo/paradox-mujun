import { useCallback, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import {
  DEFAULT_ACCENT,
  accentTokensToCssVars,
  normalizeHex,
  resolveAccentTokens,
  type ThemeMode,
} from '../../lib/theme';
import { readLastTheme, writeLastTheme } from '../../lib/themeStorage';
import {
  UserSettingsContext,
  type UserSettingsContextValue,
  type UserSettingsSync,
} from './userSettingsContext';

interface Props {
  children: ReactNode;
  /** TODO(Lote 1): passar a implementação Supabase de `UserSettingsSync`. */
  sync?: UserSettingsSync;
}

/** Guarda as preferências do usuário e aplica o tema no <html>. */
export function UserSettingsProvider({ children, sync }: Props) {
  const [initial] = useState(readLastTheme);
  const [themeMode, setThemeModeState] = useState<ThemeMode>(initial.mode);
  const [accentColor, setAccentColorState] = useState<string | null>(initial.accent);
  const [soundsMuted, setSoundsMutedState] = useState(false);

  const resolvedAccent = useMemo(
    () => resolveAccentTokens(accentColor, themeMode),
    [accentColor, themeMode],
  );

  // Aplica antes da pintura para não haver troca visível de cor.
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = themeMode;
    const vars = accentTokensToCssVars(resolvedAccent.tokens);
    for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);
    writeLastTheme({ mode: themeMode, accent: accentColor }, vars);
  }, [themeMode, accentColor, resolvedAccent]);

  const persist = useCallback(
    (next: { themeMode: ThemeMode; accentColor: string | null; soundsMuted: boolean }) => {
      sync?.save(next).catch((error: unknown) => {
        console.error('[ParadoxMujun] Falha ao salvar preferências.', error);
      });
    },
    [sync],
  );

  const setThemeMode = useCallback(
    (mode: ThemeMode) => {
      setThemeModeState(mode);
      persist({ themeMode: mode, accentColor, soundsMuted });
    },
    [accentColor, soundsMuted, persist],
  );

  const setAccentColor = useCallback(
    (hex: string) => {
      const normalized = normalizeHex(hex);
      if (!normalized) return;
      const value = normalized === DEFAULT_ACCENT ? null : normalized;
      setAccentColorState(value);
      persist({ themeMode, accentColor: value, soundsMuted });
    },
    [themeMode, soundsMuted, persist],
  );

  const resetAccentColor = useCallback(() => {
    setAccentColorState(null);
    persist({ themeMode, accentColor: null, soundsMuted });
  }, [themeMode, soundsMuted, persist]);

  const setSoundsMuted = useCallback(
    (muted: boolean) => {
      setSoundsMutedState(muted);
      persist({ themeMode, accentColor, soundsMuted: muted });
    },
    [themeMode, accentColor, persist],
  );

  const value = useMemo<UserSettingsContextValue>(
    () => ({
      themeMode,
      accentColor,
      soundsMuted,
      resolvedAccent,
      setThemeMode,
      setAccentColor,
      resetAccentColor,
      setSoundsMuted,
    }),
    [
      themeMode,
      accentColor,
      soundsMuted,
      resolvedAccent,
      setThemeMode,
      setAccentColor,
      resetAccentColor,
      setSoundsMuted,
    ],
  );

  return <UserSettingsContext.Provider value={value}>{children}</UserSettingsContext.Provider>;
}
