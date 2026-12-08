import { useContext } from 'react';
import { UserSettingsContext, type UserSettingsContextValue } from './userSettingsContext';

/**
 * Lê e altera tema, cor de destaque e "silenciar sons".
 * Aplica na hora e grava em `public.user_settings` (upsert) da conta logada.
 */
export function useThemeSettings(): UserSettingsContextValue {
  const ctx = useContext(UserSettingsContext);
  if (!ctx) throw new Error('useThemeSettings precisa estar dentro de <UserSettingsProvider>.');
  return ctx;
}
