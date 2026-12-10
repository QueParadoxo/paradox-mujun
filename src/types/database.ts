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

export type DbChannelType = 'text' | 'voice';
export type DbNotificationLevel = 'all' | 'mentions' | 'none';

export type ServerRow = {
  id: string;
  name: string;
  icon_url: string | null;
  banner_url: string | null;
  owner_id: string;
  default_notifications: DbNotificationLevel;
  created_at: string;
  updated_at: string;
};

/** Criação só pela RPC create_server_with_defaults; o app só edita nome e ícone. */
export type ServerUpdate = Partial<Pick<ServerRow, 'name' | 'icon_url'>>;

export type ServerMemberRow = {
  server_id: string;
  user_id: string;
  nickname: string | null;
  timed_out_until: string | null;
  joined_at: string;
};

export type CategoryRow = {
  id: string;
  server_id: string;
  name: string;
  position: number;
  created_at: string;
  updated_at: string;
};

export type CategoryInsert = {
  server_id: string;
  name: string;
  position?: number;
};

export type ChannelRow = {
  id: string;
  server_id: string;
  category_id: string | null;
  name: string;
  type: DbChannelType;
  topic: string;
  position: number;
  slowmode_seconds: number;
  is_private: boolean;
  last_message_at: string;
  created_at: string;
  updated_at: string;
};

export type ChannelInsert = {
  id?: string;
  server_id: string;
  category_id?: string | null;
  name: string;
  type?: DbChannelType;
  topic?: string;
  position?: number;
};

export type ChannelUpdate = Partial<
  Pick<ChannelRow, 'name' | 'topic' | 'category_id' | 'position'>
>;

export type InviteRow = {
  code: string;
  server_id: string;
  channel_id: string | null;
  creator_id: string;
  max_uses: number | null;
  uses_count: number;
  expires_at: string | null;
  revoked_at: string | null;
  created_at: string;
};

export type InvitePreviewRow = {
  code: string;
  server_id: string | null;
  server_name: string | null;
  icon_url: string | null;
  member_count: number;
  channel_id: string | null;
  is_valid: boolean;
  reason: string | null;
};

export type MessageRow = {
  id: string;
  channel_id: string | null;
  dm_channel_id: string | null;
  author_id: string;
  reply_to_message_id: string | null;
  content: string;
  is_pinned: boolean;
  pinned_by: string | null;
  pinned_at: string | null;
  mentions_everyone: boolean;
  edited_at: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
};

export type FriendshipRow = {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: 'pending' | 'accepted' | 'blocked';
  blocked_by: string | null;
  pair_key: string;
  created_at: string;
  updated_at: string;
};
export type DmChannelRow = {
  id: string;
  is_group: boolean;
  name: string | null;
  owner_id: string | null;
  pair_key: string | null;
  last_message_at: string;
  created_at: string;
  updated_at: string;
};
export type DmParticipantRow = {
  dm_channel_id: string;
  user_id: string;
  is_hidden: boolean;
  joined_at: string;
};

export type RoleRow = {
  id: string;
  server_id: string;
  name: string;
  color: string | null;
  position: number;
  is_everyone: boolean;
  is_hoisted: boolean;
  permissions_bitmask: number;
};
export type BanRow = {
  server_id: string;
  user_id: string;
  banned_by: string;
  reason: string | null;
  created_at: string;
};
export type OverrideRow = {
  channel_id: string;
  target_type: 'role' | 'member';
  target_id: string;
  allow_bitmask: number;
  deny_bitmask: number;
};

export type Database = {
  public: {
    Tables: {
      reactions: {
        Row: import('../features/messages/messageExtras').ReactionRow;
        Insert: Pick<
          import('../features/messages/messageExtras').ReactionRow,
          'message_id' | 'user_id' | 'emoji'
        >;
        Update: never;
        Relationships: [];
      };
      attachments: {
        Row: import('../features/messages/messageExtras').AttachmentRow;
        Insert: Omit<import('../features/messages/messageExtras').AttachmentRow, 'created_at'>;
        Update: never;
        Relationships: [];
      };
      message_mentions: {
        Row: import('../features/messages/messageExtras').MentionRow;
        Insert: Pick<
          import('../features/messages/messageExtras').MentionRow,
          'message_id' | 'mentioned_user_id' | 'mentioned_role_id'
        >;
        Update: never;
        Relationships: [];
      };
      friendships: { Row: FriendshipRow; Insert: never; Update: never; Relationships: [] };
      dm_channels: { Row: DmChannelRow; Insert: never; Update: never; Relationships: [] };
      dm_participants: {
        Row: DmParticipantRow;
        Insert: never;
        Update: { is_hidden: boolean };
        Relationships: [];
      };
      messages: {
        Row: MessageRow;
        Insert: Pick<MessageRow, 'id' | 'author_id' | 'content'> &
          Partial<Pick<MessageRow, 'channel_id' | 'dm_channel_id'>> &
          Partial<Pick<MessageRow, 'reply_to_message_id' | 'mentions_everyone'>>;
        Update: Partial<
          Pick<MessageRow, 'content' | 'deleted_at' | 'is_pinned' | 'mentions_everyone'>
        >;
        Relationships: [];
      };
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
      servers: {
        Row: ServerRow;
        Insert: never;
        Update: ServerUpdate;
        Relationships: [];
      };
      roles: {
        Row: RoleRow;
        Insert: Pick<RoleRow, 'server_id' | 'name' | 'position'> &
          Partial<Omit<RoleRow, 'server_id' | 'name' | 'position'>>;
        Update: Partial<
          Pick<RoleRow, 'name' | 'color' | 'position' | 'is_hoisted' | 'permissions_bitmask'>
        >;
        Relationships: [];
      };
      member_roles: {
        Row: { server_id: string; user_id: string; role_id: string };
        Insert: { server_id: string; user_id: string; role_id: string };
        Update: never;
        Relationships: [];
      };
      server_members: {
        Row: ServerMemberRow;
        Insert: never;
        Update: never;
        Relationships: [];
      };
      bans: { Row: BanRow; Insert: never; Update: never; Relationships: [] };
      channel_permission_overrides: {
        Row: OverrideRow;
        Insert: OverrideRow;
        Update: Partial<Pick<OverrideRow, 'allow_bitmask' | 'deny_bitmask'>>;
        Relationships: [];
      };
      categories: {
        Row: CategoryRow;
        Insert: CategoryInsert;
        Update: Partial<Pick<CategoryRow, 'name' | 'position'>>;
        Relationships: [];
      };
      channels: {
        Row: ChannelRow;
        Insert: ChannelInsert;
        Update: ChannelUpdate;
        Relationships: [];
      };
      invites: {
        Row: InviteRow;
        Insert: never;
        Update: Partial<Pick<InviteRow, 'revoked_at'>>;
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      kick_member: { Args: { p_server_id: string; p_target_user_id: string }; Returns: undefined };
      ban_member: {
        Args: { p_server_id: string; p_target_user_id: string; p_reason?: string | null };
        Returns: undefined;
      };
      unban_member: { Args: { p_server_id: string; p_target_user_id: string }; Returns: undefined };
      timeout_member: {
        Args: { p_server_id: string; p_target_user_id: string; p_duration_minutes: number | null };
        Returns: string | null;
      };
      has_channel_permission: {
        Args: { p_channel_id: string; p_user_id: string; p_required_bit: number };
        Returns: boolean;
      };
      get_or_create_dm: { Args: { p_other_user_id: string }; Returns: string };
      send_friend_request: { Args: { p_username: string }; Returns: FriendshipRow };
      respond_friend_request: {
        Args: { p_friendship_id: string; p_action: string };
        Returns: FriendshipRow;
      };
      block_user: { Args: { p_target_user_id: string }; Returns: FriendshipRow };
      is_username_available: {
        Args: { p_username: string };
        Returns: boolean;
      };
      compute_server_permissions: {
        Args: { p_server_id: string; p_user_id: string };
        Returns: number;
      };
      create_server_with_defaults: {
        Args: { p_name: string; p_icon_url?: string | null };
        Returns: {
          server_id: string;
          everyone_role_id: string;
          text_channel_id: string;
          voice_channel_id: string;
        }[];
      };
      create_invite: {
        Args: {
          p_server_id: string;
          p_channel_id?: string | null;
          p_expires_in_hours?: number | null;
          p_max_uses?: number | null;
        };
        Returns: InviteRow;
      };
      get_invite_preview: {
        Args: { p_code: string };
        Returns: InvitePreviewRow[];
      };
      join_server_by_invite: {
        Args: { p_code: string };
        Returns: { server_id: string; channel_id: string | null; already_member: boolean }[];
      };
    };
    Enums: {
      user_status: DbUserStatus;
      channel_type: DbChannelType;
    };
    CompositeTypes: { [_ in never]: never };
  };
};
