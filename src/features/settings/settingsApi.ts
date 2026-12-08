import { FriendlyError, friendlyDataError, logSupabaseError } from '../../lib/errors';
import { getSupabase } from '../../lib/supabase';
import { isThemeMode, normalizeHex } from '../../lib/theme';
import type { UserSettingsValues } from './userSettingsContext';

export const DEFAULT_SETTINGS: UserSettingsValues = {
  themeMode: 'dark',
  accentColor: null,
  soundsMuted: false,
};

export const settingsKeys = {
  me: (userId: string | null) => ['user_settings', userId] as const,
};

/** `null` = o usuário ainda não salvou preferências (usa o padrão). */
export async function fetchUserSettings(userId: string): Promise<UserSettingsValues | null> {
  const { data, error } = await getSupabase()
    .from('user_settings')
    .select('theme_mode, accent_color, sounds_muted')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) {
    logSupabaseError('user_settings.select', error);
    throw new FriendlyError(friendlyDataError(error));
  }
  if (!data) return null;
  return {
    themeMode: isThemeMode(data.theme_mode) ? data.theme_mode : DEFAULT_SETTINGS.themeMode,
    accentColor: data.accent_color ? normalizeHex(data.accent_color) : null,
    soundsMuted: data.sounds_muted,
  };
}

export async function saveUserSettings(userId: string, values: UserSettingsValues): Promise<void> {
  const { error } = await getSupabase().from('user_settings').upsert(
    {
      user_id: userId,
      theme_mode: values.themeMode,
      accent_color: values.accentColor,
      sounds_muted: values.soundsMuted,
    },
    { onConflict: 'user_id' },
  );
  if (error) {
    logSupabaseError('user_settings.upsert', error);
    throw new FriendlyError(friendlyDataError(error));
  }
}
