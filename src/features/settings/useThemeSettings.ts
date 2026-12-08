import { useContext } from 'react';
import { UserSettingsContext, type UserSettingsContextValue } from './userSettingsContext';

/**
 * Lê e altera tema, cor de destaque e "silenciar sons".
 * Hoje grava só no localStorage; no Lote 1 o mesmo hook passa a sincronizar
 * com `public.user_settings` (ver TODO em userSettingsContext.ts).
 */
export function useThemeSettings(): UserSettingsContextValue {
  const ctx = useContext(UserSettingsContext);
  if (!ctx) throw new Error('useThemeSettings precisa estar dentro de <UserSettingsProvider>.');
  return ctx;
}
