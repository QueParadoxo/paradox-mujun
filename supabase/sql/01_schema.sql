-- =============================================================================
-- MiniCord — 01_schema.sql
-- Estrutura do banco de dados: tipos enum, tabelas normalizadas, constraints,
-- índices e triggers básicos (updated_at, criação automática de profile,
-- validação de escopo e atualização de last_message_at).
--
-- Script idempotente: pode ser executado novamente sem erro.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Tipos ENUM (criação idempotente)
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_type t
    JOIN pg_catalog.pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'user_status'
  ) THEN
    CREATE TYPE public.user_status AS ENUM ('online', 'idle', 'dnd', 'invisible');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_type t
    JOIN pg_catalog.pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'friendship_status'
  ) THEN
    CREATE TYPE public.friendship_status AS ENUM ('pending', 'accepted', 'blocked');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_type t
    JOIN pg_catalog.pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'channel_type'
  ) THEN
    CREATE TYPE public.channel_type AS ENUM ('text', 'voice');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_type t
    JOIN pg_catalog.pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'override_target_type'
  ) THEN
    CREATE TYPE public.override_target_type AS ENUM ('role', 'member');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_type t
    JOIN pg_catalog.pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'notification_level'
  ) THEN
    CREATE TYPE public.notification_level AS ENUM ('all', 'mentions', 'none');
  END IF;
END
$$;

-- -----------------------------------------------------------------------------
-- 2. Função genérica de updated_at
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- 3. Perfis de usuários (1:1 com auth.users)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id                  uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username            text NOT NULL,
  display_name        text NOT NULL,
  avatar_url          text,
  banner_url          text,
  accent_color        text CHECK (accent_color IS NULL OR accent_color ~ '^#[0-9A-Fa-f]{6}$'),
  bio                 text NOT NULL DEFAULT '' CHECK (pg_catalog.char_length(bio) <= 300),
  status_preference   public.user_status NOT NULL DEFAULT 'online',
  custom_status_text  text CHECK (custom_status_text IS NULL OR pg_catalog.char_length(custom_status_text) <= 128),
  custom_status_emoji text CHECK (custom_status_emoji IS NULL OR pg_catalog.char_length(custom_status_emoji) <= 16),
  created_at          timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at          timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT profiles_username_format CHECK (username ~ '^[a-zA-Z0-9._]{3,32}$'),
  CONSTRAINT profiles_display_name_len CHECK (pg_catalog.char_length(pg_catalog.btrim(display_name)) BETWEEN 1 AND 40)
);

-- Garante @usuário único sem diferenciar maiúsculas/minúsculas
CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_username_lower
  ON public.profiles (pg_catalog.lower(username));

-- -----------------------------------------------------------------------------
-- 4. Amizades e bloqueios (normalizado, sem duplicar pares A-B / B-A)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.friendships (
  id           uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  requester_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  addressee_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status       public.friendship_status NOT NULL DEFAULT 'pending',
  blocked_by   uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  pair_key     text GENERATED ALWAYS AS (
    CASE
      WHEN requester_id < addressee_id
        THEN requester_id::text || ':' || addressee_id::text
      ELSE addressee_id::text || ':' || requester_id::text
    END
  ) STORED,
  created_at   timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at   timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT friendships_no_self CHECK (requester_id <> addressee_id),
  CONSTRAINT friendships_unique_pair UNIQUE (pair_key),
  CONSTRAINT friendships_blocked_by_valid CHECK (
    (status = 'blocked' AND blocked_by IS NOT NULL AND (blocked_by = requester_id OR blocked_by = addressee_id))
    OR
    (status <> 'blocked' AND blocked_by IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_friendships_requester ON public.friendships (requester_id);
CREATE INDEX IF NOT EXISTS idx_friendships_addressee ON public.friendships (addressee_id);

-- -----------------------------------------------------------------------------
-- 5. Canais de Mensagem Direta (DMs) e participantes
--    1 conversa 1:1 única por par garantida por pair_key
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.dm_channels (
  id              uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  is_group        boolean NOT NULL DEFAULT false,
  name            text CHECK (name IS NULL OR pg_catalog.char_length(pg_catalog.btrim(name)) BETWEEN 1 AND 80),
  owner_id        uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  pair_key        text,
  last_message_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  created_at      timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at      timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT dm_channels_pair_key_rule CHECK (
    (is_group = false AND pair_key IS NOT NULL)
    OR
    (is_group = true AND pair_key IS NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_dm_channels_unique_pair
  ON public.dm_channels (pair_key)
  WHERE is_group = false AND pair_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.dm_participants (
  dm_channel_id uuid NOT NULL REFERENCES public.dm_channels(id) ON DELETE CASCADE,
  user_id       uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  is_hidden     boolean NOT NULL DEFAULT false,
  joined_at     timestamptz NOT NULL DEFAULT pg_catalog.now(),
  PRIMARY KEY (dm_channel_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_dm_participants_user ON public.dm_participants (user_id);

-- -----------------------------------------------------------------------------
-- 6. Servidores e membros
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.servers (
  id                    uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  name                  text NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(name)) BETWEEN 2 AND 80),
  icon_url              text,
  banner_url            text,
  owner_id              uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  default_notifications public.notification_level NOT NULL DEFAULT 'mentions',
  created_at            timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at            timestamptz NOT NULL DEFAULT pg_catalog.now()
);

CREATE INDEX IF NOT EXISTS idx_servers_owner ON public.servers (owner_id);

CREATE TABLE IF NOT EXISTS public.server_members (
  server_id       uuid NOT NULL REFERENCES public.servers(id) ON DELETE CASCADE,
  user_id         uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  nickname        text CHECK (nickname IS NULL OR pg_catalog.char_length(pg_catalog.btrim(nickname)) BETWEEN 1 AND 40),
  timed_out_until timestamptz,
  joined_at       timestamptz NOT NULL DEFAULT pg_catalog.now(),
  PRIMARY KEY (server_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_server_members_user ON public.server_members (user_id);

-- -----------------------------------------------------------------------------
-- 7. Cargos e atribuição de cargos a membros
--    Todo servidor nasce apenas com @everyone (is_everyone = true, position = 0).
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.roles (
  id                  uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  server_id           uuid NOT NULL REFERENCES public.servers(id) ON DELETE CASCADE,
  name                text NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(name)) BETWEEN 1 AND 64),
  color               text CHECK (color IS NULL OR color ~ '^#[0-9A-Fa-f]{6}$'),
  position            integer NOT NULL DEFAULT 1 CHECK (position >= 0),
  is_hoisted          boolean NOT NULL DEFAULT false,
  is_everyone         boolean NOT NULL DEFAULT false,
  permissions_bitmask bigint NOT NULL DEFAULT 0 CHECK (permissions_bitmask >= 0),
  created_at          timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at          timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT roles_id_server_unique UNIQUE (id, server_id),
  CONSTRAINT roles_everyone_position_zero CHECK (
    (is_everyone = true AND position = 0)
    OR
    (is_everyone = false AND position > 0)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_roles_one_everyone_per_server
  ON public.roles (server_id)
  WHERE is_everyone = true;

CREATE INDEX IF NOT EXISTS idx_roles_server_position
  ON public.roles (server_id, position DESC);

CREATE TABLE IF NOT EXISTS public.member_roles (
  server_id   uuid NOT NULL,
  user_id     uuid NOT NULL,
  role_id     uuid NOT NULL,
  assigned_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  PRIMARY KEY (server_id, user_id, role_id),
  CONSTRAINT member_roles_member_fk
    FOREIGN KEY (server_id, user_id)
    REFERENCES public.server_members(server_id, user_id) ON DELETE CASCADE,
  CONSTRAINT member_roles_role_same_server_fk
    FOREIGN KEY (role_id, server_id)
    REFERENCES public.roles(id, server_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_member_roles_role ON public.member_roles (role_id);

-- -----------------------------------------------------------------------------
-- 8. Categorias, Canais e Sobrescritas de Permissão por Canal
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.categories (
  id         uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  server_id  uuid NOT NULL REFERENCES public.servers(id) ON DELETE CASCADE,
  name       text NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(name)) BETWEEN 1 AND 64),
  position   integer NOT NULL DEFAULT 0 CHECK (position >= 0),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

CREATE INDEX IF NOT EXISTS idx_categories_server_pos ON public.categories (server_id, position);

CREATE TABLE IF NOT EXISTS public.channels (
  id               uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  server_id        uuid NOT NULL REFERENCES public.servers(id) ON DELETE CASCADE,
  category_id      uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  name             text NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(name)) BETWEEN 1 AND 64),
  type             public.channel_type NOT NULL DEFAULT 'text',
  topic            text NOT NULL DEFAULT '' CHECK (pg_catalog.char_length(topic) <= 500),
  position         integer NOT NULL DEFAULT 0 CHECK (position >= 0),
  slowmode_seconds integer NOT NULL DEFAULT 0 CHECK (slowmode_seconds BETWEEN 0 AND 21600),
  is_private       boolean NOT NULL DEFAULT false,
  last_message_at  timestamptz NOT NULL DEFAULT pg_catalog.now(),
  created_at       timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at       timestamptz NOT NULL DEFAULT pg_catalog.now()
);

CREATE INDEX IF NOT EXISTS idx_channels_server_pos ON public.channels (server_id, position);
CREATE INDEX IF NOT EXISTS idx_channels_category ON public.channels (category_id);

CREATE TABLE IF NOT EXISTS public.channel_permission_overrides (
  id            uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  channel_id    uuid NOT NULL REFERENCES public.channels(id) ON DELETE CASCADE,
  target_type   public.override_target_type NOT NULL,
  target_id     uuid NOT NULL,
  allow_bitmask bigint NOT NULL DEFAULT 0 CHECK (allow_bitmask >= 0),
  deny_bitmask  bigint NOT NULL DEFAULT 0 CHECK (deny_bitmask >= 0),
  created_at    timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at    timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT cpo_unique_target UNIQUE (channel_id, target_type, target_id),
  CONSTRAINT cpo_no_allow_deny_overlap CHECK ((allow_bitmask & deny_bitmask) = 0)
);

CREATE INDEX IF NOT EXISTS idx_cpo_channel ON public.channel_permission_overrides (channel_id);

-- -----------------------------------------------------------------------------
-- 9. Convites e Banimentos
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.invites (
  code       text PRIMARY KEY CHECK (code ~ '^[a-zA-Z0-9_-]{6,24}$'),
  server_id  uuid NOT NULL REFERENCES public.servers(id) ON DELETE CASCADE,
  channel_id uuid REFERENCES public.channels(id) ON DELETE SET NULL,
  creator_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  max_uses   integer CHECK (max_uses IS NULL OR max_uses > 0),
  uses_count integer NOT NULL DEFAULT 0 CHECK (uses_count >= 0),
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

CREATE INDEX IF NOT EXISTS idx_invites_server ON public.invites (server_id);

CREATE TABLE IF NOT EXISTS public.bans (
  server_id  uuid NOT NULL REFERENCES public.servers(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  banned_by  uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reason     text CHECK (reason IS NULL OR pg_catalog.char_length(reason) <= 500),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  PRIMARY KEY (server_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_bans_user ON public.bans (user_id);

-- -----------------------------------------------------------------------------
-- 10. Mensagens (channel_id XOR dm_channel_id), Menções, Reações e Anexos
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.messages (
  id                  uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  channel_id          uuid REFERENCES public.channels(id) ON DELETE CASCADE,
  dm_channel_id       uuid REFERENCES public.dm_channels(id) ON DELETE CASCADE,
  author_id           uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reply_to_message_id uuid REFERENCES public.messages(id) ON DELETE SET NULL,
  content             text NOT NULL DEFAULT '' CHECK (pg_catalog.char_length(content) <= 4000),
  is_pinned           boolean NOT NULL DEFAULT false,
  pinned_by           uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  pinned_at           timestamptz,
  mentions_everyone   boolean NOT NULL DEFAULT false,
  edited_at           timestamptz,
  deleted_at          timestamptz,
  created_at          timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at          timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT messages_destination_xor CHECK (
    (channel_id IS NOT NULL AND dm_channel_id IS NULL)
    OR
    (channel_id IS NULL AND dm_channel_id IS NOT NULL)
  )
);

-- Índices otimizados para paginação cursor-based (50 por página) e fixadas
CREATE INDEX IF NOT EXISTS idx_messages_channel_created
  ON public.messages (channel_id, created_at DESC, id DESC)
  WHERE channel_id IS NOT NULL AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_messages_dm_created
  ON public.messages (dm_channel_id, created_at DESC, id DESC)
  WHERE dm_channel_id IS NOT NULL AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_messages_channel_pinned
  ON public.messages (channel_id, pinned_at DESC)
  WHERE channel_id IS NOT NULL AND is_pinned = true AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_messages_dm_pinned
  ON public.messages (dm_channel_id, pinned_at DESC)
  WHERE dm_channel_id IS NOT NULL AND is_pinned = true AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_messages_author ON public.messages (author_id);

CREATE TABLE IF NOT EXISTS public.message_mentions (
  id                uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  message_id        uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  mentioned_user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  mentioned_role_id uuid REFERENCES public.roles(id) ON DELETE CASCADE,
  created_at        timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT message_mentions_target_xor CHECK (
    (mentioned_user_id IS NOT NULL AND mentioned_role_id IS NULL)
    OR
    (mentioned_user_id IS NULL AND mentioned_role_id IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_message_mentions_message ON public.message_mentions (message_id);
CREATE INDEX IF NOT EXISTS idx_message_mentions_user ON public.message_mentions (mentioned_user_id)
  WHERE mentioned_user_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.reactions (
  message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  emoji      text NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(emoji)) BETWEEN 1 AND 32),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  PRIMARY KEY (message_id, user_id, emoji)
);

CREATE INDEX IF NOT EXISTS idx_reactions_message ON public.reactions (message_id);

CREATE TABLE IF NOT EXISTS public.attachments (
  id           uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  message_id   uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  uploader_id  uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  storage_path text NOT NULL CHECK (pg_catalog.char_length(storage_path) BETWEEN 3 AND 512),
  file_name    text NOT NULL CHECK (pg_catalog.char_length(file_name) BETWEEN 1 AND 255),
  mime_type    text NOT NULL CHECK (pg_catalog.char_length(mime_type) BETWEEN 3 AND 128),
  size_bytes   integer NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 5242880),
  width        integer CHECK (width IS NULL OR width > 0),
  height       integer CHECK (height IS NULL OR height > 0),
  created_at   timestamptz NOT NULL DEFAULT pg_catalog.now()
);

CREATE INDEX IF NOT EXISTS idx_attachments_message ON public.attachments (message_id);

-- -----------------------------------------------------------------------------
-- 11. Estados de leitura (não lidas/menções) e Preferências de notificação
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.read_states (
  id                   uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  user_id              uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  channel_id           uuid REFERENCES public.channels(id) ON DELETE CASCADE,
  dm_channel_id        uuid REFERENCES public.dm_channels(id) ON DELETE CASCADE,
  last_read_message_id uuid REFERENCES public.messages(id) ON DELETE SET NULL,
  last_read_at         timestamptz NOT NULL DEFAULT pg_catalog.now(),
  mention_count        integer NOT NULL DEFAULT 0 CHECK (mention_count >= 0),
  updated_at           timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT read_states_destination_xor CHECK (
    (channel_id IS NOT NULL AND dm_channel_id IS NULL)
    OR
    (channel_id IS NULL AND dm_channel_id IS NOT NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_read_states_user_channel
  ON public.read_states (user_id, channel_id)
  WHERE channel_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_read_states_user_dm
  ON public.read_states (user_id, dm_channel_id)
  WHERE dm_channel_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_read_states_user ON public.read_states (user_id);

CREATE TABLE IF NOT EXISTS public.notification_settings (
  id                uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  user_id           uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  server_id         uuid REFERENCES public.servers(id) ON DELETE CASCADE,
  channel_id        uuid REFERENCES public.channels(id) ON DELETE CASCADE,
  dm_channel_id     uuid REFERENCES public.dm_channels(id) ON DELETE CASCADE,
  level             public.notification_level NOT NULL DEFAULT 'mentions',
  is_muted          boolean NOT NULL DEFAULT false,
  muted_until       timestamptz,
  suppress_everyone boolean NOT NULL DEFAULT false,
  suppress_roles    boolean NOT NULL DEFAULT false,
  updated_at        timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT notification_settings_scope_xor CHECK (
    ((server_id IS NOT NULL)::int + (channel_id IS NOT NULL)::int + (dm_channel_id IS NOT NULL)::int) = 1
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_notif_user_server
  ON public.notification_settings (user_id, server_id)
  WHERE server_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_notif_user_channel
  ON public.notification_settings (user_id, channel_id)
  WHERE channel_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_notif_user_dm
  ON public.notification_settings (user_id, dm_channel_id)
  WHERE dm_channel_id IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 12. Triggers de integridade, updated_at e criação automática de profile
-- -----------------------------------------------------------------------------

-- 12.1 Criação automática de public.profiles ao cadastrar usuário no Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_raw_username text;
  v_clean_username text;
  v_display_name text;
BEGIN
  v_raw_username := pg_catalog.btrim(COALESCE(NEW.raw_user_meta_data ->> 'username', ''));

  -- Remove caracteres fora do padrão permitido caso venha algo sujo
  v_clean_username := pg_catalog.regexp_replace(v_raw_username, '[^a-zA-Z0-9._]', '', 'g');

  IF pg_catalog.char_length(v_clean_username) < 3 THEN
    v_clean_username := 'user_' || pg_catalog.left(pg_catalog.replace(NEW.id::text, '-', ''), 8);
  ELSIF pg_catalog.char_length(v_clean_username) > 32 THEN
    v_clean_username := pg_catalog.left(v_clean_username, 32);
  END IF;

  v_display_name := pg_catalog.btrim(COALESCE(NEW.raw_user_meta_data ->> 'display_name', ''));
  IF pg_catalog.char_length(v_display_name) < 1 THEN
    v_display_name := v_clean_username;
  ELSIF pg_catalog.char_length(v_display_name) > 40 THEN
    v_display_name := pg_catalog.left(v_display_name, 40);
  END IF;

  INSERT INTO public.profiles (id, username, display_name)
  VALUES (NEW.id, v_clean_username, v_display_name);

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- 12.2 Garante que category_id de um canal pertence ao mesmo server_id
CREATE OR REPLACE FUNCTION public.validate_channel_category_server()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_cat_server uuid;
BEGIN
  IF NEW.category_id IS NOT NULL THEN
    SELECT c.server_id INTO v_cat_server
    FROM public.categories c
    WHERE c.id = NEW.category_id;

    IF v_cat_server IS NULL OR v_cat_server <> NEW.server_id THEN
      RAISE EXCEPTION 'A categoria informada não pertence a este servidor.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_channels_validate_category ON public.channels;
CREATE TRIGGER trg_channels_validate_category
  BEFORE INSERT OR UPDATE OF category_id, server_id ON public.channels
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_channel_category_server();

-- 12.3 Garante que convite aponta para canal do mesmo servidor (quando informado)
CREATE OR REPLACE FUNCTION public.validate_invite_channel_server()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_ch_server uuid;
BEGIN
  IF NEW.channel_id IS NOT NULL THEN
    SELECT ch.server_id INTO v_ch_server
    FROM public.channels ch
    WHERE ch.id = NEW.channel_id;

    IF v_ch_server IS NULL OR v_ch_server <> NEW.server_id THEN
      RAISE EXCEPTION 'O canal do convite não pertence a este servidor.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_invites_validate_channel ON public.invites;
CREATE TRIGGER trg_invites_validate_channel
  BEFORE INSERT OR UPDATE OF channel_id, server_id ON public.invites
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_invite_channel_server();

-- 12.4 Garante que resposta (reply_to_message_id) pertence ao mesmo canal/DM
CREATE OR REPLACE FUNCTION public.validate_message_reply_scope()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_parent_channel uuid;
  v_parent_dm      uuid;
BEGIN
  IF NEW.reply_to_message_id IS NOT NULL THEN
    SELECT m.channel_id, m.dm_channel_id
      INTO v_parent_channel, v_parent_dm
    FROM public.messages m
    WHERE m.id = NEW.reply_to_message_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Mensagem citada não encontrada.';
    END IF;

    IF (NEW.channel_id IS DISTINCT FROM v_parent_channel)
       OR (NEW.dm_channel_id IS DISTINCT FROM v_parent_dm) THEN
      RAISE EXCEPTION 'Não é possível responder uma mensagem de outro canal ou DM.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_messages_validate_reply ON public.messages;
CREATE TRIGGER trg_messages_validate_reply
  BEFORE INSERT ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_message_reply_scope();

-- 12.5 Atualiza last_message_at e reexibe DM ocultada ao inserir nova mensagem
CREATE OR REPLACE FUNCTION public.on_message_inserted()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.channel_id IS NOT NULL THEN
    UPDATE public.channels
       SET last_message_at = NEW.created_at
     WHERE id = NEW.channel_id;
  ELSIF NEW.dm_channel_id IS NOT NULL THEN
    UPDATE public.dm_channels
       SET last_message_at = NEW.created_at
     WHERE id = NEW.dm_channel_id;

    UPDATE public.dm_participants
       SET is_hidden = false
     WHERE dm_channel_id = NEW.dm_channel_id
       AND is_hidden = true;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_messages_after_insert ON public.messages;
CREATE TRIGGER trg_messages_after_insert
  AFTER INSERT ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.on_message_inserted();

-- 12.6 Triggers de updated_at em todas as tabelas com essa coluna
DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_friendships_updated_at ON public.friendships;
CREATE TRIGGER trg_friendships_updated_at
  BEFORE UPDATE ON public.friendships
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_dm_channels_updated_at ON public.dm_channels;
CREATE TRIGGER trg_dm_channels_updated_at
  BEFORE UPDATE ON public.dm_channels
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_servers_updated_at ON public.servers;
CREATE TRIGGER trg_servers_updated_at
  BEFORE UPDATE ON public.servers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_roles_updated_at ON public.roles;
CREATE TRIGGER trg_roles_updated_at
  BEFORE UPDATE ON public.roles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_categories_updated_at ON public.categories;
CREATE TRIGGER trg_categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_channels_updated_at ON public.channels;
CREATE TRIGGER trg_channels_updated_at
  BEFORE UPDATE ON public.channels
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_cpo_updated_at ON public.channel_permission_overrides;
CREATE TRIGGER trg_cpo_updated_at
  BEFORE UPDATE ON public.channel_permission_overrides
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_messages_updated_at ON public.messages;
CREATE TRIGGER trg_messages_updated_at
  BEFORE UPDATE ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_read_states_updated_at ON public.read_states;
CREATE TRIGGER trg_read_states_updated_at
  BEFORE UPDATE ON public.read_states
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_notif_updated_at ON public.notification_settings;
CREATE TRIGGER trg_notif_updated_at
  BEFORE UPDATE ON public.notification_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
