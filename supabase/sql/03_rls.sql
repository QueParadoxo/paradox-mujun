-- =============================================================================
-- MiniCord — 03_rls.sql
-- Ativa Row Level Security (RLS) em TODAS as tabelas do schema public,
-- define políticas explícitas de SELECT/INSERT/UPDATE/DELETE com WITH CHECK,
-- e aplica GRANT/REVOKE mínimos para os papéis authenticated e anon.
--
-- Script idempotente: usa DROP POLICY IF EXISTS antes de cada CREATE POLICY.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 0. Helpers auxiliares de mensagem (evitam subconsultas RLS aninhadas)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.can_view_message(p_message_id uuid, p_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_channel_id    uuid;
  v_dm_channel_id uuid;
BEGIN
  IF p_message_id IS NULL OR p_user_id IS NULL THEN
    RETURN false;
  END IF;

  SELECT m.channel_id, m.dm_channel_id
    INTO v_channel_id, v_dm_channel_id
  FROM public.messages m
  WHERE m.id = p_message_id;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  IF v_channel_id IS NOT NULL THEN
    RETURN public.has_channel_permission(v_channel_id, p_user_id, 1); -- VIEW_CHANNEL
  END IF;

  RETURN public.is_dm_participant(v_dm_channel_id, p_user_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.can_react_message(p_message_id uuid, p_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  c_view_and_react CONSTANT bigint := 9; -- VIEW_CHANNEL (1) | ADD_REACTIONS (8)
  v_channel_id     uuid;
  v_dm_channel_id  uuid;
  v_deleted_at     timestamptz;
BEGIN
  IF p_message_id IS NULL OR p_user_id IS NULL THEN
    RETURN false;
  END IF;

  SELECT m.channel_id, m.dm_channel_id, m.deleted_at
    INTO v_channel_id, v_dm_channel_id, v_deleted_at
  FROM public.messages m
  WHERE m.id = p_message_id;

  IF NOT FOUND OR v_deleted_at IS NOT NULL THEN
    RETURN false;
  END IF;

  IF v_channel_id IS NOT NULL THEN
    RETURN public.has_channel_permission(v_channel_id, p_user_id, c_view_and_react);
  END IF;

  RETURN public.is_dm_participant(v_dm_channel_id, p_user_id)
     AND NOT public.is_dm_blocked(v_dm_channel_id, p_user_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.can_attach_to_message(p_message_id uuid, p_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  c_attach_perms  CONSTANT bigint := 7; -- VIEW_CHANNEL (1) | SEND_MESSAGES (2) | ATTACH_FILES (4)
  v_author_id     uuid;
  v_channel_id    uuid;
  v_dm_channel_id uuid;
  v_deleted_at    timestamptz;
BEGIN
  IF p_message_id IS NULL OR p_user_id IS NULL THEN
    RETURN false;
  END IF;

  SELECT m.author_id, m.channel_id, m.dm_channel_id, m.deleted_at
    INTO v_author_id, v_channel_id, v_dm_channel_id, v_deleted_at
  FROM public.messages m
  WHERE m.id = p_message_id;

  IF NOT FOUND OR v_deleted_at IS NOT NULL OR v_author_id <> p_user_id THEN
    RETURN false;
  END IF;

  IF v_channel_id IS NOT NULL THEN
    RETURN public.has_channel_permission(v_channel_id, p_user_id, c_attach_perms);
  END IF;

  RETURN public.is_dm_participant(v_dm_channel_id, p_user_id)
     AND NOT public.is_dm_blocked(v_dm_channel_id, p_user_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.can_manage_message_by_id(p_message_id uuid, p_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  c_manage_messages CONSTANT bigint := 32;
  v_channel_id      uuid;
BEGIN
  IF p_message_id IS NULL OR p_user_id IS NULL THEN
    RETURN false;
  END IF;

  SELECT m.channel_id INTO v_channel_id
  FROM public.messages m
  WHERE m.id = p_message_id;

  IF v_channel_id IS NULL THEN
    RETURN false;
  END IF;

  RETURN public.has_channel_permission(v_channel_id, p_user_id, c_manage_messages);
END;
$$;

CREATE OR REPLACE FUNCTION public.is_message_author(p_message_id uuid, p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.messages m
    WHERE m.id = p_message_id
      AND m.author_id = p_user_id
      AND m.deleted_at IS NULL
  );
$$;

CREATE OR REPLACE FUNCTION public.get_channel_server_id(p_channel_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT ch.server_id FROM public.channels ch WHERE ch.id = p_channel_id;
$$;

CREATE OR REPLACE FUNCTION public.get_server_owner_id(p_server_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT s.owner_id FROM public.servers s WHERE s.id = p_server_id;
$$;

-- -----------------------------------------------------------------------------
-- 1. Ativar RLS em TODAS as 19 tabelas do schema public
-- -----------------------------------------------------------------------------
ALTER TABLE public.profiles                     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.friendships                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dm_channels                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dm_participants              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.servers                      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.server_members               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles                        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_roles                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories                   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.channels                     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.channel_permission_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invites                      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bans                         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages                     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_mentions             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reactions                    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attachments                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.read_states                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_settings        ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- 2. GRANTs e REVOKEs mínimos (princípio do menor privilégio)
-- -----------------------------------------------------------------------------
REVOKE ALL ON ALL TABLES    IN SCHEMA public FROM anon, authenticated, PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated, PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon, authenticated, PUBLIC;

GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- Tabelas acessíveis pelo papel authenticated (controladas linha a linha por RLS)
GRANT SELECT, UPDATE                         ON public.profiles                     TO authenticated;
GRANT SELECT                                 ON public.friendships                  TO authenticated;
GRANT SELECT                                 ON public.dm_channels                  TO authenticated;
GRANT SELECT, UPDATE                         ON public.dm_participants              TO authenticated;
GRANT SELECT, UPDATE, DELETE                 ON public.servers                      TO authenticated;
GRANT SELECT, DELETE                         ON public.server_members               TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE         ON public.roles                        TO authenticated;
GRANT SELECT, INSERT, DELETE                 ON public.member_roles                 TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE         ON public.categories                   TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE         ON public.channels                     TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE         ON public.channel_permission_overrides TO authenticated;
GRANT SELECT, UPDATE, DELETE                 ON public.invites                      TO authenticated;
GRANT SELECT                                 ON public.bans                         TO authenticated;
GRANT SELECT, INSERT, UPDATE                 ON public.messages                     TO authenticated;
GRANT SELECT, INSERT                         ON public.message_mentions             TO authenticated;
GRANT SELECT, INSERT, DELETE                 ON public.reactions                    TO authenticated;
GRANT SELECT, INSERT, DELETE                 ON public.attachments                  TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE         ON public.read_states                  TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE         ON public.notification_settings        TO authenticated;

-- Funções públicas / RPCs
GRANT EXECUTE ON FUNCTION public.is_username_available(text)                              TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_server_banned(uuid, uuid)                             TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_server_member(uuid, uuid)                             TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_dm_participant(uuid, uuid)                            TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_dm_blocked(uuid, uuid)                                TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_member_highest_role_position(uuid, uuid)             TO authenticated;
GRANT EXECUTE ON FUNCTION public.compute_server_permissions(uuid, uuid)                   TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_server_permission(uuid, uuid, bigint)                TO authenticated;
GRANT EXECUTE ON FUNCTION public.compute_channel_permissions(uuid, uuid)                  TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_channel_permission(uuid, uuid, bigint)               TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_manage_role(uuid, uuid, uuid)                        TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_moderate_member(uuid, uuid, uuid)                    TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_access_attachment_object(text, uuid, boolean)        TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_view_message(uuid, uuid)                             TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_react_message(uuid, uuid)                            TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_attach_to_message(uuid, uuid)                        TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_manage_message_by_id(uuid, uuid)                     TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_message_author(uuid, uuid)                            TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_channel_server_id(uuid)                              TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_server_owner_id(uuid)                                TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_server_with_defaults(text, text)                  TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_invite(uuid, uuid, integer, integer)              TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_invite_preview(text)                                 TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_server_by_invite(text)                              TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_or_create_dm(uuid)                                   TO authenticated;
GRANT EXECUTE ON FUNCTION public.send_friend_request(text)                                TO authenticated;
GRANT EXECUTE ON FUNCTION public.respond_friend_request(uuid, text)                       TO authenticated;
GRANT EXECUTE ON FUNCTION public.block_user(uuid)                                         TO authenticated;
GRANT EXECUTE ON FUNCTION public.kick_member(uuid, uuid)                                  TO authenticated;
GRANT EXECUTE ON FUNCTION public.ban_member(uuid, uuid, text)                             TO authenticated;
GRANT EXECUTE ON FUNCTION public.unban_member(uuid, uuid)                                 TO authenticated;
GRANT EXECUTE ON FUNCTION public.timeout_member(uuid, uuid, integer)                      TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_read(uuid, uuid, uuid)                              TO authenticated;

-- -----------------------------------------------------------------------------
-- 3. Políticas RLS por tabela
-- -----------------------------------------------------------------------------

-- === 3.1 profiles ===
DROP POLICY IF EXISTS profiles_select_authenticated ON public.profiles;
CREATE POLICY profiles_select_authenticated ON public.profiles
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- === 3.2 friendships (escritas exclusivamente via RPCs) ===
DROP POLICY IF EXISTS friendships_select_own ON public.friendships;
CREATE POLICY friendships_select_own ON public.friendships
  FOR SELECT TO authenticated
  USING (requester_id = auth.uid() OR addressee_id = auth.uid());

-- === 3.3 dm_channels (criação exclusivamente via get_or_create_dm) ===
DROP POLICY IF EXISTS dm_channels_select_participant ON public.dm_channels;
CREATE POLICY dm_channels_select_participant ON public.dm_channels
  FOR SELECT TO authenticated
  USING (public.is_dm_participant(id, auth.uid()));

-- === 3.4 dm_participants ===
DROP POLICY IF EXISTS dm_participants_select_member ON public.dm_participants;
CREATE POLICY dm_participants_select_member ON public.dm_participants
  FOR SELECT TO authenticated
  USING (public.is_dm_participant(dm_channel_id, auth.uid()));

DROP POLICY IF EXISTS dm_participants_update_own ON public.dm_participants;
CREATE POLICY dm_participants_update_own ON public.dm_participants
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- === 3.5 servers (criação exclusivamente via create_server_with_defaults) ===
DROP POLICY IF EXISTS servers_select_member ON public.servers;
CREATE POLICY servers_select_member ON public.servers
  FOR SELECT TO authenticated
  USING (public.is_server_member(id, auth.uid()) OR owner_id = auth.uid());

DROP POLICY IF EXISTS servers_update_manage ON public.servers;
CREATE POLICY servers_update_manage ON public.servers
  FOR UPDATE TO authenticated
  USING (public.has_server_permission(id, auth.uid(), 65536)) -- MANAGE_SERVER
  WITH CHECK (
    public.has_server_permission(id, auth.uid(), 65536)
    AND owner_id = public.get_server_owner_id(id)
  );

DROP POLICY IF EXISTS servers_delete_owner ON public.servers;
CREATE POLICY servers_delete_owner ON public.servers
  FOR DELETE TO authenticated
  USING (owner_id = auth.uid());

-- === 3.6 server_members (entrada via convite/criação; moderação via RPCs) ===
DROP POLICY IF EXISTS server_members_select_member ON public.server_members;
CREATE POLICY server_members_select_member ON public.server_members
  FOR SELECT TO authenticated
  USING (public.is_server_member(server_id, auth.uid()));

-- Membro pode sair do servidor por conta própria (exceto o dono)
DROP POLICY IF EXISTS server_members_delete_self ON public.server_members;
CREATE POLICY server_members_delete_self ON public.server_members
  FOR DELETE TO authenticated
  USING (
    user_id = auth.uid()
    AND public.get_server_owner_id(server_id) IS DISTINCT FROM auth.uid()
  );

-- === 3.7 roles ===
DROP POLICY IF EXISTS roles_select_member ON public.roles;
CREATE POLICY roles_select_member ON public.roles
  FOR SELECT TO authenticated
  USING (public.is_server_member(server_id, auth.uid()));

DROP POLICY IF EXISTS roles_insert_manage ON public.roles;
CREATE POLICY roles_insert_manage ON public.roles
  FOR INSERT TO authenticated
  WITH CHECK (
    is_everyone = false
    AND public.has_server_permission(server_id, auth.uid(), 32768) -- MANAGE_ROLES
    AND position < public.get_member_highest_role_position(server_id, auth.uid())
    AND (
      (permissions_bitmask & 131072) = 0
      OR public.has_server_permission(server_id, auth.uid(), 131072) -- só Admin concede Admin
    )
  );

DROP POLICY IF EXISTS roles_update_manage ON public.roles;
CREATE POLICY roles_update_manage ON public.roles
  FOR UPDATE TO authenticated
  USING (public.can_manage_role(server_id, auth.uid(), id))
  WITH CHECK (
    public.can_manage_role(server_id, auth.uid(), id)
    AND position < public.get_member_highest_role_position(server_id, auth.uid())
    AND (
      (permissions_bitmask & 131072) = 0
      OR public.has_server_permission(server_id, auth.uid(), 131072)
    )
  );

DROP POLICY IF EXISTS roles_delete_manage ON public.roles;
CREATE POLICY roles_delete_manage ON public.roles
  FOR DELETE TO authenticated
  USING (
    is_everyone = false
    AND public.can_manage_role(server_id, auth.uid(), id)
  );

-- === 3.8 member_roles ===
DROP POLICY IF EXISTS member_roles_select_member ON public.member_roles;
CREATE POLICY member_roles_select_member ON public.member_roles
  FOR SELECT TO authenticated
  USING (public.is_server_member(server_id, auth.uid()));

DROP POLICY IF EXISTS member_roles_insert_manage ON public.member_roles;
CREATE POLICY member_roles_insert_manage ON public.member_roles
  FOR INSERT TO authenticated
  WITH CHECK (public.can_manage_role(server_id, auth.uid(), role_id));

DROP POLICY IF EXISTS member_roles_delete_manage ON public.member_roles;
CREATE POLICY member_roles_delete_manage ON public.member_roles
  FOR DELETE TO authenticated
  USING (public.can_manage_role(server_id, auth.uid(), role_id));

-- === 3.9 categories ===
DROP POLICY IF EXISTS categories_select_member ON public.categories;
CREATE POLICY categories_select_member ON public.categories
  FOR SELECT TO authenticated
  USING (public.is_server_member(server_id, auth.uid()));

DROP POLICY IF EXISTS categories_insert_manage ON public.categories;
CREATE POLICY categories_insert_manage ON public.categories
  FOR INSERT TO authenticated
  WITH CHECK (public.has_server_permission(server_id, auth.uid(), 16384)); -- MANAGE_CHANNELS

DROP POLICY IF EXISTS categories_update_manage ON public.categories;
CREATE POLICY categories_update_manage ON public.categories
  FOR UPDATE TO authenticated
  USING (public.has_server_permission(server_id, auth.uid(), 16384))
  WITH CHECK (public.has_server_permission(server_id, auth.uid(), 16384));

DROP POLICY IF EXISTS categories_delete_manage ON public.categories;
CREATE POLICY categories_delete_manage ON public.categories
  FOR DELETE TO authenticated
  USING (public.has_server_permission(server_id, auth.uid(), 16384));

-- === 3.10 channels ===
DROP POLICY IF EXISTS channels_select_view ON public.channels;
CREATE POLICY channels_select_view ON public.channels
  FOR SELECT TO authenticated
  USING (public.has_channel_permission(id, auth.uid(), 1)); -- VIEW_CHANNEL

DROP POLICY IF EXISTS channels_insert_manage ON public.channels;
CREATE POLICY channels_insert_manage ON public.channels
  FOR INSERT TO authenticated
  WITH CHECK (public.has_server_permission(server_id, auth.uid(), 16384)); -- MANAGE_CHANNELS

DROP POLICY IF EXISTS channels_update_manage ON public.channels;
CREATE POLICY channels_update_manage ON public.channels
  FOR UPDATE TO authenticated
  USING (public.has_server_permission(server_id, auth.uid(), 16384))
  WITH CHECK (public.has_server_permission(server_id, auth.uid(), 16384));

DROP POLICY IF EXISTS channels_delete_manage ON public.channels;
CREATE POLICY channels_delete_manage ON public.channels
  FOR DELETE TO authenticated
  USING (public.has_server_permission(server_id, auth.uid(), 16384));

-- === 3.11 channel_permission_overrides ===
DROP POLICY IF EXISTS cpo_select_member ON public.channel_permission_overrides;
CREATE POLICY cpo_select_member ON public.channel_permission_overrides
  FOR SELECT TO authenticated
  USING (public.is_server_member(public.get_channel_server_id(channel_id), auth.uid()));

DROP POLICY IF EXISTS cpo_insert_manage ON public.channel_permission_overrides;
CREATE POLICY cpo_insert_manage ON public.channel_permission_overrides
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_server_permission(public.get_channel_server_id(channel_id), auth.uid(), 16384)
  );

DROP POLICY IF EXISTS cpo_update_manage ON public.channel_permission_overrides;
CREATE POLICY cpo_update_manage ON public.channel_permission_overrides
  FOR UPDATE TO authenticated
  USING (
    public.has_server_permission(public.get_channel_server_id(channel_id), auth.uid(), 16384)
  )
  WITH CHECK (
    public.has_server_permission(public.get_channel_server_id(channel_id), auth.uid(), 16384)
  );

DROP POLICY IF EXISTS cpo_delete_manage ON public.channel_permission_overrides;
CREATE POLICY cpo_delete_manage ON public.channel_permission_overrides
  FOR DELETE TO authenticated
  USING (
    public.has_server_permission(public.get_channel_server_id(channel_id), auth.uid(), 16384)
  );

-- === 3.12 invites (criação via create_invite; prévia via get_invite_preview) ===
DROP POLICY IF EXISTS invites_select_server ON public.invites;
CREATE POLICY invites_select_server ON public.invites
  FOR SELECT TO authenticated
  USING (
    creator_id = auth.uid()
    OR public.has_server_permission(server_id, auth.uid(), 65536) -- MANAGE_SERVER
  );

DROP POLICY IF EXISTS invites_update_revoke ON public.invites;
CREATE POLICY invites_update_revoke ON public.invites
  FOR UPDATE TO authenticated
  USING (
    creator_id = auth.uid()
    OR public.has_server_permission(server_id, auth.uid(), 65536)
  )
  WITH CHECK (
    creator_id = auth.uid()
    OR public.has_server_permission(server_id, auth.uid(), 65536)
  );

DROP POLICY IF EXISTS invites_delete_manage ON public.invites;
CREATE POLICY invites_delete_manage ON public.invites
  FOR DELETE TO authenticated
  USING (
    creator_id = auth.uid()
    OR public.has_server_permission(server_id, auth.uid(), 65536)
  );

-- === 3.13 bans (escritas exclusivamente via ban_member / unban_member) ===
DROP POLICY IF EXISTS bans_select_ban_perm ON public.bans;
CREATE POLICY bans_select_ban_perm ON public.bans
  FOR SELECT TO authenticated
  USING (public.has_server_permission(server_id, auth.uid(), 4096)); -- BAN_MEMBERS

-- === 3.14 messages (soft delete via UPDATE; trigger garante invariantes por coluna) ===
DROP POLICY IF EXISTS messages_select_authorized ON public.messages;
CREATE POLICY messages_select_authorized ON public.messages
  FOR SELECT TO authenticated
  USING (
    (channel_id IS NOT NULL AND public.has_channel_permission(channel_id, auth.uid(), 1))
    OR
    (dm_channel_id IS NOT NULL AND public.is_dm_participant(dm_channel_id, auth.uid()))
  );

DROP POLICY IF EXISTS messages_insert_authorized ON public.messages;
CREATE POLICY messages_insert_authorized ON public.messages
  FOR INSERT TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND deleted_at IS NULL
    AND is_pinned = false
    AND pinned_by IS NULL
    AND pinned_at IS NULL
    AND (
      (
        channel_id IS NOT NULL
        AND public.has_channel_permission(channel_id, auth.uid(), 3) -- VIEW_CHANNEL (1) | SEND_MESSAGES (2)
        AND (
          mentions_everyone = false
          OR public.has_channel_permission(channel_id, auth.uid(), 16) -- MENTION_EVERYONE
        )
      )
      OR
      (
        dm_channel_id IS NOT NULL
        AND public.is_dm_participant(dm_channel_id, auth.uid())
        AND NOT public.is_dm_blocked(dm_channel_id, auth.uid())
      )
    )
  );

DROP POLICY IF EXISTS messages_update_authorized ON public.messages;
CREATE POLICY messages_update_authorized ON public.messages
  FOR UPDATE TO authenticated
  USING (
    (
      channel_id IS NOT NULL
      AND (
        (author_id = auth.uid() AND public.has_channel_permission(channel_id, auth.uid(), 1))
        OR public.has_channel_permission(channel_id, auth.uid(), 32) -- MANAGE_MESSAGES
        OR public.has_channel_permission(channel_id, auth.uid(), 64) -- PIN_MESSAGES
      )
    )
    OR
    (
      dm_channel_id IS NOT NULL
      AND public.is_dm_participant(dm_channel_id, auth.uid())
    )
  )
  WITH CHECK (
    (
      channel_id IS NOT NULL
      AND (
        (author_id = auth.uid() AND public.has_channel_permission(channel_id, auth.uid(), 1))
        OR public.has_channel_permission(channel_id, auth.uid(), 32)
        OR public.has_channel_permission(channel_id, auth.uid(), 64)
      )
    )
    OR
    (
      dm_channel_id IS NOT NULL
      AND public.is_dm_participant(dm_channel_id, auth.uid())
    )
  );

-- === 3.15 message_mentions ===
DROP POLICY IF EXISTS message_mentions_select_view ON public.message_mentions;
CREATE POLICY message_mentions_select_view ON public.message_mentions
  FOR SELECT TO authenticated
  USING (public.can_view_message(message_id, auth.uid()));

DROP POLICY IF EXISTS message_mentions_insert_author ON public.message_mentions;
CREATE POLICY message_mentions_insert_author ON public.message_mentions
  FOR INSERT TO authenticated
  WITH CHECK (public.is_message_author(message_id, auth.uid()));

-- === 3.16 reactions ===
DROP POLICY IF EXISTS reactions_select_view ON public.reactions;
CREATE POLICY reactions_select_view ON public.reactions
  FOR SELECT TO authenticated
  USING (public.can_view_message(message_id, auth.uid()));

DROP POLICY IF EXISTS reactions_insert_allowed ON public.reactions;
CREATE POLICY reactions_insert_allowed ON public.reactions
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND public.can_react_message(message_id, auth.uid())
  );

DROP POLICY IF EXISTS reactions_delete_own_or_mod ON public.reactions;
CREATE POLICY reactions_delete_own_or_mod ON public.reactions
  FOR DELETE TO authenticated
  USING (
    (user_id = auth.uid() AND public.can_view_message(message_id, auth.uid()))
    OR public.can_manage_message_by_id(message_id, auth.uid())
  );

-- === 3.17 attachments ===
DROP POLICY IF EXISTS attachments_select_view ON public.attachments;
CREATE POLICY attachments_select_view ON public.attachments
  FOR SELECT TO authenticated
  USING (public.can_view_message(message_id, auth.uid()));

DROP POLICY IF EXISTS attachments_insert_allowed ON public.attachments;
CREATE POLICY attachments_insert_allowed ON public.attachments
  FOR INSERT TO authenticated
  WITH CHECK (
    uploader_id = auth.uid()
    AND public.can_attach_to_message(message_id, auth.uid())
  );

DROP POLICY IF EXISTS attachments_delete_own_or_mod ON public.attachments;
CREATE POLICY attachments_delete_own_or_mod ON public.attachments
  FOR DELETE TO authenticated
  USING (
    uploader_id = auth.uid()
    OR public.can_manage_message_by_id(message_id, auth.uid())
  );

-- === 3.18 read_states ===
DROP POLICY IF EXISTS read_states_select_own ON public.read_states;
CREATE POLICY read_states_select_own ON public.read_states
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS read_states_insert_own ON public.read_states;
CREATE POLICY read_states_insert_own ON public.read_states
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND (
      (channel_id IS NOT NULL AND public.has_channel_permission(channel_id, auth.uid(), 1))
      OR
      (dm_channel_id IS NOT NULL AND public.is_dm_participant(dm_channel_id, auth.uid()))
    )
  );

DROP POLICY IF EXISTS read_states_update_own ON public.read_states;
CREATE POLICY read_states_update_own ON public.read_states
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS read_states_delete_own ON public.read_states;
CREATE POLICY read_states_delete_own ON public.read_states
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- === 3.19 notification_settings ===
DROP POLICY IF EXISTS notif_select_own ON public.notification_settings;
CREATE POLICY notif_select_own ON public.notification_settings
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS notif_insert_own ON public.notification_settings;
CREATE POLICY notif_insert_own ON public.notification_settings
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND (
      (server_id IS NOT NULL AND public.is_server_member(server_id, auth.uid()))
      OR (channel_id IS NOT NULL AND public.has_channel_permission(channel_id, auth.uid(), 1))
      OR (dm_channel_id IS NOT NULL AND public.is_dm_participant(dm_channel_id, auth.uid()))
    )
  );

DROP POLICY IF EXISTS notif_update_own ON public.notification_settings;
CREATE POLICY notif_update_own ON public.notification_settings
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS notif_delete_own ON public.notification_settings;
CREATE POLICY notif_delete_own ON public.notification_settings
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());
