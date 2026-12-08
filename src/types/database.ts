/**
 * Tipos do banco (espelho manual de supabase/sql). Só as tabelas e RPCs usadas
 * até agora; novas tabelas entram aqui nos próximos lotes.
 */

export type DbUserStatus = 'online' | 'idle' | 'dnd' | 'invisible';
export type DbThemeMode = 'dark' | 'light' | 'oled';

export type ProfileRow = {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  banner_url: string | null;
  accent_color: string | null;
  bio: string;
  status_preference: DbUserStatus;
  custom_status_text: string | null;
  custom_status_emoji: string | null;
  created_at: string;
  updated_at: string;
};

/** Campos que o próprio usuário edita pelo app. */
export type ProfileUpdate = Partial<
  Pick<
    ProfileRow,
    | 'display_name'
    | 'avatar_url'
    | 'banner_url'
    | 'accent_color'
    | 'bio'
    | 'status_preference'
    | 'custom_status_text'
    | 'custom_status_emoji'
  >
>;

export type UserSettingsRow = {
  user_id: string;
  theme_mode: DbThemeMode;
  accent_color: string | null;
  sounds_muted: boolean;
  created_at: string;
  updated_at: string;
};

export type UserSettingsInsert = {
  user_id: string;
  theme_mode?: DbThemeMode;
  accent_color?: string | null;
  sounds_muted?: boolean;
};

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: ProfileRow;
        Insert: never;
        Update: ProfileUpdate;
        Relationships: [];
      };
      user_settings: {
        Row: UserSettingsRow;
        Insert: UserSettingsInsert;
        Update: Partial<UserSettingsInsert>;
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      is_username_available: {
        Args: { p_username: string };
        Returns: boolean;
      };
    };
    Enums: {
      user_status: DbUserStatus;
    };
    CompositeTypes: { [_ in never]: never };
  };
};
