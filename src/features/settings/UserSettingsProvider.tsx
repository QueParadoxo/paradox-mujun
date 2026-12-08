import { useQuery } from '@tanstack/react-query';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { messageOf } from '../../lib/errors';
import {
  DEFAULT_ACCENT,
  accentTokensToCssVars,
  normalizeHex,
  resolveAccentTokens,
  type ThemeMode,
} from '../../lib/theme';
import { readUserTheme, writeLastTheme, writeUserTheme } from '../../lib/themeStorage';
import { useUserId } from '../auth/useAuth';
import { DEFAULT_SETTINGS, fetchUserSettings, saveUserSettings, settingsKeys } from './settingsApi';
import {
  UserSettingsContext,
  type UserSettingsContextValue,
  type UserSettingsValues,
} from './userSettingsContext';

const SAVE_DEBOUNCE_MS = 350;

/**
 * Preferências do usuário logado (`public.user_settings`) aplicadas no <html>.
 * Ordem: alteração local > banco > cache `mujun:{userId}:theme` > padrão.
 * Sem sessão, usa sempre o padrão (nada da conta anterior aparece).
 */
export function UserSettingsProvider({ children }: { children: ReactNode }) {
  const userId = useUserId();

  const cached = useMemo<UserSettingsValues | null>(() => {
    if (!userId) return null;
    const theme = readUserTheme(userId);
    return theme
      ? { themeMode: theme.mode, accentColor: theme.accent, soundsMuted: theme.soundsMuted }
      : null;
  }, [userId]);

  const remote = useQuery({
    queryKey: settingsKeys.me(userId),
    queryFn: () => fetchUserSettings(userId as string),
    enabled: userId !== null,
    staleTime: Infinity,
  });

  const [local, setLocal] = useState<{ userId: string; values: UserSettingsValues } | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  // Troca de conta: descarta alterações locais da conta anterior.
  const [trackedUserId, setTrackedUserId] = useState(userId);
  if (trackedUserId !== userId) {
    setTrackedUserId(userId);
    setLocal(null);
    setSaveError(null);
  }

  let values: UserSettingsValues;
  if (!userId) values = DEFAULT_SETTINGS;
  else if (local && local.userId === userId) values = local.values;
  else if (remote.data !== undefined) values = remote.data ?? DEFAULT_SETTINGS;
  else values = cached ?? DEFAULT_SETTINGS;

  const { themeMode, accentColor, soundsMuted } = values;
  const resolvedAccent = useMemo(
    () => resolveAccentTokens(accentColor, themeMode),
    [accentColor, themeMode],
  );

  // Aplica antes da pintura e atualiza o espelho anti-piscada + cache da conta.
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = themeMode;
    const vars = accentTokensToCssVars(resolvedAccent.tokens);
    for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);
    writeLastTheme({ mode: themeMode, accent: accentColor }, vars);
    if (userId) writeUserTheme(userId, { mode: themeMode, accent: accentColor, soundsMuted });
  }, [userId, themeMode, accentColor, soundsMuted, resolvedAccent]);

  // Gravação no banco com debounce (o seletor de cor dispara muitas mudanças seguidas).
  const saveTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(saveTimer.current), [userId]);

  const update = useCallback(
    (patch: Partial<UserSettingsValues>) => {
      if (!userId) return;
      const next = { ...values, ...patch };
      setLocal({ userId, values: next });
      window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(() => {
        saveUserSettings(userId, next).then(
          () => setSaveError(null),
          (error: unknown) => setSaveError(messageOf(error)),
        );
      }, SAVE_DEBOUNCE_MS);
    },
    [userId, values],
  );

  const setThemeMode = useCallback((mode: ThemeMode) => update({ themeMode: mode }), [update]);

  const setAccentColor = useCallback(
    (hex: string) => {
      const normalized = normalizeHex(hex);
      if (!normalized) return;
      update({ accentColor: normalized === DEFAULT_ACCENT ? null : normalized });
    },
    [update],
  );

  const resetAccentColor = useCallback(() => update({ accentColor: null }), [update]);
  const setSoundsMuted = useCallback((muted: boolean) => update({ soundsMuted: muted }), [update]);

  const value = useMemo<UserSettingsContextValue>(
    () => ({
      themeMode,
      accentColor,
      soundsMuted,
      resolvedAccent,
      saveError,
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
      saveError,
      setThemeMode,
      setAccentColor,
      resetAccentColor,
      setSoundsMuted,
    ],
  );

  return <UserSettingsContext.Provider value={value}>{children}</UserSettingsContext.Provider>;
}
