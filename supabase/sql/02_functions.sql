-- =============================================================================
-- MiniCord — 02_functions.sql
-- Funções auxiliares (SECURITY DEFINER com SET search_path = '' e nomes
-- totalmente qualificados) para permissões/hierarquia sem recursão de RLS,
-- triggers de integridade de mensagens e RPCs transacionais.
--
-- Mapa de bits (bigint) — espelho exato de src/lib/permissions.ts:
--   1      (1 << 0)  = VIEW_CHANNEL
--   2      (1 << 1)  = SEND_MESSAGES
--   4      (1 << 2)  = ATTACH_FILES
--   8      (1 << 3)  = ADD_REACTIONS
--   16     (1 << 4)  = MENTION_EVERYONE
--   32     (1 << 5)  = MANAGE_MESSAGES
--   64     (1 << 6)  = PIN_MESSAGES
--   128    (1 << 7)  = CREATE_INVITE
--   256    (1 << 8)  = CONNECT_VOICE
--   512    (1 << 9)  = SPEAK_VOICE
--   1024   (1 << 10) = MUTE_MEMBERS
--   2048   (1 << 11) = KICK_MEMBERS
--   4096   (1 << 12) = BAN_MEMBERS
--   8192   (1 << 13) = MODERATE_MEMBERS
--   16384  (1 << 14) = MANAGE_CHANNELS
--   32768  (1 << 15) = MANAGE_ROLES
--   65536  (1 << 16) = MANAGE_SERVER
--   131072 (1 << 17) = ADMINISTRATOR
--   911              = DEFAULT_EVERYONE_PERMISSIONS (1|2|4|8|128|256|512)
--   262143           = ALL_PERMISSIONS ((1 << 18) - 1)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Verificação de disponibilidade de @usuário (cadastro)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_username_available(p_username text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_clean text := pg_catalog.btrim(COALESCE(p_username, ''));
BEGIN
  IF v_clean !~ '^[a-zA-Z0-9._]{3,32}$' THEN
    RETURN false;
  END IF;

  RETURN NOT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE pg_catalog.lower(p.username) = pg_catalog.lower(v_clean)
  );
END;
$$;

-- -----------------------------------------------------------------------------
-- 2. Helpers de pertencimento, banimento e DM (sem recursão de RLS)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_server_banned(p_server_id uuid, p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN p_server_id IS NULL OR p_user_id IS NULL THEN false
    ELSE EXISTS (
      SELECT 1
      FROM public.bans b
      WHERE b.server_id = p_server_id
        AND b.user_id = p_user_id
    )
  END;
$$;

CREATE OR REPLACE FUNCTION public.is_server_member(p_server_id uuid, p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN p_server_id IS NULL OR p_user_id IS NULL THEN false
    WHEN public.is_server_banned(p_server_id, p_user_id) THEN false
    ELSE EXISTS (
      SELECT 1
      FROM public.server_members sm
      WHERE sm.server_id = p_server_id
        AND sm.user_id = p_user_id
    )
  END;
$$;

CREATE OR REPLACE FUNCTION public.is_dm_participant(p_dm_channel_id uuid, p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN p_dm_channel_id IS NULL OR p_user_id IS NULL THEN false
    ELSE EXISTS (
      SELECT 1
      FROM public.dm_participants dp
      WHERE dp.dm_channel_id = p_dm_channel_id
        AND dp.user_id = p_user_id
    )
  END;
$$;

-- Verifica se há bloqueio ativo entre os dois participantes de uma DM 1:1
CREATE OR REPLACE FUNCTION public.is_dm_blocked(p_dm_channel_id uuid, p_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_is_group   boolean;
  v_other_user uuid;
BEGIN
  IF p_dm_channel_id IS NULL OR p_user_id IS NULL THEN
    RETURN true;
  END IF;

  SELECT dc.is_group INTO v_is_group
  FROM public.dm_channels dc
  WHERE dc.id = p_dm_channel_id;

  IF NOT FOUND THEN
    RETURN true;
  END IF;

  IF v_is_group THEN
    RETURN false;
  END IF;

  SELECT dp.user_id INTO v_other_user
  FROM public.dm_participants dp
  WHERE dp.dm_channel_id = p_dm_channel_id
    AND dp.user_id <> p_user_id
  LIMIT 1;

  IF v_other_user IS NULL THEN
    RETURN false;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.friendships f
    WHERE f.status = 'blocked'
      AND (
        (f.requester_id = p_user_id AND f.addressee_id = v_other_user)
        OR
        (f.requester_id = v_other_user AND f.addressee_id = p_user_id)
      )
  );
END;
$$;

-- -----------------------------------------------------------------------------
-- 3. Cálculo de permissões (Servidor e Canal) e Hierarquia de Cargos
--    Ordem: dono -> Administrador -> @everyone -> cargos ->
--           sobrescritas do canal (@everyone -> cargos -> membro) -> castigo/ban
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_member_highest_role_position(p_server_id uuid, p_user_id uuid)
RETURNS integer
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_owner_id uuid;
  v_max_pos  integer;
BEGIN
  IF p_server_id IS NULL OR p_user_id IS NULL THEN
    RETURN -1;
  END IF;

  SELECT s.owner_id INTO v_owner_id
  FROM public.servers s
  WHERE s.id = p_server_id;

  IF NOT FOUND THEN
    RETURN -1;
  END IF;

  -- Dono está acima de qualquer cargo
  IF v_owner_id = p_user_id THEN
    RETURN 2147483647;
  END IF;

  IF NOT public.is_server_member(p_server_id, p_user_id) THEN
    RETURN -1;
  END IF;

  SELECT COALESCE(pg_catalog.max(r.position), 0) INTO v_max_pos
  FROM public.member_roles mr
  JOIN public.roles r ON r.id = mr.role_id
  WHERE mr.server_id = p_server_id
    AND mr.user_id = p_user_id;

  RETURN v_max_pos;
END;
$$;

CREATE OR REPLACE FUNCTION public.compute_server_permissions(p_server_id uuid, p_user_id uuid)
RETURNS bigint
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  c_view_channel  CONSTANT bigint := 1;
  c_administrator CONSTANT bigint := 131072;
  c_all_perms     CONSTANT bigint := 262143;

  v_owner_id      uuid;
  v_timed_out     timestamptz;
  v_everyone_mask bigint := 0;
  v_roles_mask    bigint := 0;
  v_perms         bigint := 0;
BEGIN
  IF p_server_id IS NULL OR p_user_id IS NULL THEN
    RETURN 0;
  END IF;

  SELECT s.owner_id INTO v_owner_id
  FROM public.servers s
  WHERE s.id = p_server_id;

  IF NOT FOUND THEN
    RETURN 0;
  END IF;

  -- Banido nunca tem permissão
  IF public.is_server_banned(p_server_id, p_user_id) THEN
    RETURN 0;
  END IF;

  -- 1. Dono do servidor: todas as permissões
  IF v_owner_id = p_user_id THEN
    RETURN c_all_perms;
  END IF;

  -- Precisa ser membro
  SELECT sm.timed_out_until INTO v_timed_out
  FROM public.server_members sm
  WHERE sm.server_id = p_server_id
    AND sm.user_id = p_user_id;

  IF NOT FOUND THEN
    RETURN 0;
  END IF;

  -- 2. Base do cargo @everyone
  SELECT COALESCE(r.permissions_bitmask, 0) INTO v_everyone_mask
  FROM public.roles r
  WHERE r.server_id = p_server_id
    AND r.is_everyone = true
  LIMIT 1;

  -- 3. Soma (OR) dos cargos atribuídos ao membro
  SELECT COALESCE(pg_catalog.bit_or(r.permissions_bitmask), 0) INTO v_roles_mask
  FROM public.member_roles mr
  JOIN public.roles r ON r.id = mr.role_id
  WHERE mr.server_id = p_server_id
    AND mr.user_id = p_user_id;

  v_perms := v_everyone_mask | v_roles_mask;

  -- 4. Administrador: todas as permissões
  IF (v_perms & c_administrator) <> 0 THEN
    RETURN c_all_perms;
  END IF;

  -- 5. Castigo ativo: mantém apenas VIEW_CHANNEL
  IF v_timed_out IS NOT NULL AND v_timed_out > pg_catalog.now() THEN
    RETURN v_perms & c_view_channel;
  END IF;

  RETURN v_perms;
END;
$$;

CREATE OR REPLACE FUNCTION public.has_server_permission(
  p_server_id    uuid,
  p_user_id      uuid,
  p_required_bit bigint
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN p_server_id IS NULL OR p_user_id IS NULL OR p_required_bit IS NULL THEN false
    ELSE (public.compute_server_permissions(p_server_id, p_user_id) & p_required_bit) = p_required_bit
  END;
$$;

CREATE OR REPLACE FUNCTION public.compute_channel_permissions(p_channel_id uuid, p_user_id uuid)
RETURNS bigint
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  c_view_channel  CONSTANT bigint := 1;
  c_administrator CONSTANT bigint := 131072;
  c_all_perms     CONSTANT bigint := 262143;

  v_server_id       uuid;
  v_owner_id        uuid;
  v_timed_out       timestamptz;
  v_everyone_role   uuid;
  v_everyone_mask   bigint := 0;
  v_roles_mask      bigint := 0;
  v_perms           bigint := 0;
  v_allow           bigint := 0;
  v_deny            bigint := 0;
BEGIN
  IF p_channel_id IS NULL OR p_user_id IS NULL THEN
    RETURN 0;
  END IF;

  SELECT ch.server_id, s.owner_id
    INTO v_server_id, v_owner_id
  FROM public.channels ch
  JOIN public.servers s ON s.id = ch.server_id
  WHERE ch.id = p_channel_id;

  IF NOT FOUND THEN
    RETURN 0;
  END IF;

  -- Banido nunca tem permissão
  IF public.is_server_banned(v_server_id, p_user_id) THEN
    RETURN 0;
  END IF;

  -- 1. Dono: todas as permissões
  IF v_owner_id = p_user_id THEN
    RETURN c_all_perms;
  END IF;

  -- Precisa ser membro
  SELECT sm.timed_out_until INTO v_timed_out
  FROM public.server_members sm
  WHERE sm.server_id = v_server_id
    AND sm.user_id = p_user_id;

  IF NOT FOUND THEN
    RETURN 0;
  END IF;

  -- 2. Base: @everyone + cargos do membro
  SELECT r.id, COALESCE(r.permissions_bitmask, 0)
    INTO v_everyone_role, v_everyone_mask
  FROM public.roles r
  WHERE r.server_id = v_server_id
    AND r.is_everyone = true
  LIMIT 1;

  SELECT COALESCE(pg_catalog.bit_or(r.permissions_bitmask), 0) INTO v_roles_mask
  FROM public.member_roles mr
  JOIN public.roles r ON r.id = mr.role_id
  WHERE mr.server_id = v_server_id
    AND mr.user_id = p_user_id;

  v_perms := v_everyone_mask | v_roles_mask;

  -- 3. Administrador: ignora sobrescritas de canal
  IF (v_perms & c_administrator) <> 0 THEN
    RETURN c_all_perms;
  END IF;

  -- 4a. Sobrescrita do canal para @everyone
  IF v_everyone_role IS NOT NULL THEN
    SELECT COALESCE(o.allow_bitmask, 0), COALESCE(o.deny_bitmask, 0)
      INTO v_allow, v_deny
    FROM public.channel_permission_overrides o
    WHERE o.channel_id = p_channel_id
      AND o.target_type = 'role'
      AND o.target_id = v_everyone_role;

    IF FOUND THEN
      v_perms := (v_perms & (~v_deny)) | v_allow;
    END IF;
  END IF;

  -- 4b. Sobrescritas do canal para os cargos do membro (deny agregado, depois allow agregado)
  SELECT COALESCE(pg_catalog.bit_or(o.allow_bitmask), 0),
         COALESCE(pg_catalog.bit_or(o.deny_bitmask), 0)
    INTO v_allow, v_deny
  FROM public.channel_permission_overrides o
  JOIN public.member_roles mr
    ON mr.role_id = o.target_id
   AND mr.server_id = v_server_id
   AND mr.user_id = p_user_id
  WHERE o.channel_id = p_channel_id
    AND o.target_type = 'role';

  v_perms := (v_perms & (~v_deny)) | v_allow;

  -- 4c. Sobrescrita específica para o membro
  SELECT COALESCE(o.allow_bitmask, 0), COALESCE(o.deny_bitmask, 0)
    INTO v_allow, v_deny
  FROM public.channel_permission_overrides o
  WHERE o.channel_id = p_channel_id
    AND o.target_type = 'member'
    AND o.target_id = p_user_id;

  IF FOUND THEN
    v_perms := (v_perms & (~v_deny)) | v_allow;
  END IF;

  -- Sem VIEW_CHANNEL, não pode interagir com o canal
  IF (v_perms & c_view_channel) = 0 THEN
    RETURN 0;
  END IF;

  -- 5. Castigo ativo: mantém apenas VIEW_CHANNEL
  IF v_timed_out IS NOT NULL AND v_timed_out > pg_catalog.now() THEN
    RETURN v_perms & c_view_channel;
  END IF;

  RETURN v_perms;
END;
$$;

CREATE OR REPLACE FUNCTION public.has_channel_permission(
  p_channel_id   uuid,
  p_user_id      uuid,
  p_required_bit bigint
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN p_channel_id IS NULL OR p_user_id IS NULL OR p_required_bit IS NULL THEN false
    ELSE (public.compute_channel_permissions(p_channel_id, p_user_id) & p_required_bit) = p_required_bit
  END;
$$;

-- Verifica se ator pode gerenciar um cargo específico (respeitando hierarquia)
CREATE OR REPLACE FUNCTION public.can_manage_role(
  p_server_id      uuid,
  p_actor_id       uuid,
  p_target_role_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  c_manage_roles CONSTANT bigint := 32768;
  v_owner_id     uuid;
  v_role_server  uuid;
  v_role_pos     integer;
  v_actor_pos    integer;
BEGIN
  IF p_server_id IS NULL OR p_actor_id IS NULL OR p_target_role_id IS NULL THEN
    RETURN false;
  END IF;

  SELECT s.owner_id INTO v_owner_id
  FROM public.servers s
  WHERE s.id = p_server_id;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  SELECT r.server_id, r.position
    INTO v_role_server, v_role_pos
  FROM public.roles r
  WHERE r.id = p_target_role_id;

  IF NOT FOUND OR v_role_server <> p_server_id THEN
    RETURN false;
  END IF;

  -- Dono pode gerenciar qualquer cargo do servidor
  IF v_owner_id = p_actor_id THEN
    RETURN true;
  END IF;

  IF NOT public.has_server_permission(p_server_id, p_actor_id, c_manage_roles) THEN
    RETURN false;
  END IF;

  v_actor_pos := public.get_member_highest_role_position(p_server_id, p_actor_id);

  -- Só gerencia cargos estritamente abaixo do próprio maior cargo
  RETURN v_actor_pos > v_role_pos;
END;
$$;

-- Verifica se ator pode moderar alvo (nunca a si mesmo, nunca o dono, exige hierarquia maior)
CREATE OR REPLACE FUNCTION public.can_moderate_member(
  p_server_id      uuid,
  p_actor_id       uuid,
  p_target_user_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_owner_id   uuid;
  v_actor_pos  integer;
  v_target_pos integer;
BEGIN
  IF p_server_id IS NULL OR p_actor_id IS NULL OR p_target_user_id IS NULL THEN
    RETURN false;
  END IF;

  IF p_actor_id = p_target_user_id THEN
    RETURN false;
  END IF;

  SELECT s.owner_id INTO v_owner_id
  FROM public.servers s
  WHERE s.id = p_server_id;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  -- Ninguém modera o dono
  IF p_target_user_id = v_owner_id THEN
    RETURN false;
  END IF;

  -- Dono modera qualquer outro membro
  IF p_actor_id = v_owner_id THEN
    RETURN true;
  END IF;

  v_actor_pos  := public.get_member_highest_role_position(p_server_id, p_actor_id);
  v_target_pos := public.get_member_highest_role_position(p_server_id, p_target_user_id);

  RETURN v_actor_pos > v_target_pos;
END;
$$;

-- -----------------------------------------------------------------------------
-- 4. Helper de Storage para bucket privado "attachments"
--    Caminho padronizado: {tipo}/{id_do_destino}/{uuid}-{nome}
--    tipo ∈ ('channel', 'dm')
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.can_access_attachment_object(
  p_object_name text,
  p_user_id     uuid,
  p_for_upload  boolean DEFAULT false
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  c_view_channel  CONSTANT bigint := 1;
  c_send_attach   CONSTANT bigint := 7; -- VIEW_CHANNEL (1) | SEND_MESSAGES (2) | ATTACH_FILES (4)

  v_parts         text[];
  v_scope         text;
  v_dest_id       uuid;
BEGIN
  IF p_object_name IS NULL OR p_user_id IS NULL THEN
    RETURN false;
  END IF;

  v_parts := pg_catalog.string_to_array(p_object_name, '/');
  IF pg_catalog.array_length(v_parts, 1) <> 3 THEN
    RETURN false;
  END IF;

  v_scope := v_parts[1];
  IF pg_catalog.btrim(v_parts[3]) = '' THEN
    RETURN false;
  END IF;

  BEGIN
    v_dest_id := v_parts[2]::uuid;
  EXCEPTION WHEN invalid_text_representation THEN
    RETURN false;
  END;

  IF v_scope = 'channel' THEN
    IF p_for_upload THEN
      RETURN public.has_channel_permission(v_dest_id, p_user_id, c_send_attach);
    ELSE
      RETURN public.has_channel_permission(v_dest_id, p_user_id, c_view_channel);
    END IF;
  ELSIF v_scope = 'dm' THEN
    IF NOT public.is_dm_participant(v_dest_id, p_user_id) THEN
      RETURN false;
    END IF;
    IF p_for_upload AND public.is_dm_blocked(v_dest_id, p_user_id) THEN
      RETURN false;
    END IF;
    RETURN true;
  END IF;

  RETURN false;
END;
$$;

-- -----------------------------------------------------------------------------
-- 5. Triggers que dependem dos helpers de permissão
-- -----------------------------------------------------------------------------

-- 5.1 Impede atribuição manual do cargo @everyone em member_roles
CREATE OR REPLACE FUNCTION public.enforce_member_role_rules()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_is_everyone boolean;
BEGIN
  SELECT r.is_everyone INTO v_is_everyone
  FROM public.roles r
  WHERE r.id = NEW.role_id;

  IF v_is_everyone THEN
    RAISE EXCEPTION 'O cargo @everyone é implícito e não pode ser atribuído manualmente.'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_member_roles_no_everyone ON public.member_roles;
CREATE TRIGGER trg_member_roles_no_everyone
  BEFORE INSERT ON public.member_roles
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_member_role_rules();

-- 5.1b Impede alterar server_id ou a flag is_everyone de um cargo existente
CREATE OR REPLACE FUNCTION public.enforce_role_immutability()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.server_id IS DISTINCT FROM OLD.server_id THEN
    RAISE EXCEPTION 'Não é possível mover um cargo para outro servidor.' USING ERRCODE = '42501';
  END IF;
  IF NEW.is_everyone IS DISTINCT FROM OLD.is_everyone THEN
    RAISE EXCEPTION 'A flag is_everyone de um cargo não pode ser alterada.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_roles_immutability ON public.roles;
CREATE TRIGGER trg_roles_immutability
  BEFORE UPDATE ON public.roles
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_role_immutability();

-- 5.2 Regras finas de UPDATE em messages (edição x soft delete x fixar)
CREATE OR REPLACE FUNCTION public.enforce_message_update_rules()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  c_send_messages    CONSTANT bigint := 2;
  c_mention_everyone CONSTANT bigint := 16;
  c_manage_messages  CONSTANT bigint := 32;
  c_pin_messages     CONSTANT bigint := 64;

  v_uid              uuid := auth.uid();
  v_changed_content  boolean;
  v_changed_delete   boolean;
  v_changed_pin      boolean;
BEGIN
  -- Chamadas administrativas fora de sessão JWT (ex.: migrações)
  IF v_uid IS NULL THEN
    RETURN NEW;
  END IF;

  -- Colunas imutáveis
  IF NEW.author_id IS DISTINCT FROM OLD.author_id
     OR NEW.channel_id IS DISTINCT FROM OLD.channel_id
     OR NEW.dm_channel_id IS DISTINCT FROM OLD.dm_channel_id
     OR NEW.reply_to_message_id IS DISTINCT FROM OLD.reply_to_message_id
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Campos imutáveis da mensagem não podem ser alterados.'
      USING ERRCODE = '42501';
  END IF;

  v_changed_content := (NEW.content IS DISTINCT FROM OLD.content)
                    OR (NEW.mentions_everyone IS DISTINCT FROM OLD.mentions_everyone);
  v_changed_delete  := (NEW.deleted_at IS DISTINCT FROM OLD.deleted_at);
  v_changed_pin     := (NEW.is_pinned IS DISTINCT FROM OLD.is_pinned)
                    OR (NEW.pinned_by IS DISTINCT FROM OLD.pinned_by)
                    OR (NEW.pinned_at IS DISTINCT FROM OLD.pinned_at);

  -- Edição de conteúdo: somente o autor, se a mensagem não estiver apagada
  IF v_changed_content THEN
    IF OLD.author_id <> v_uid THEN
      RAISE EXCEPTION 'Apenas o autor pode editar o conteúdo da mensagem.'
        USING ERRCODE = '42501';
    END IF;
    IF OLD.deleted_at IS NOT NULL THEN
      RAISE EXCEPTION 'Não é possível editar uma mensagem apagada.'
        USING ERRCODE = '42501';
    END IF;
    IF OLD.channel_id IS NOT NULL THEN
      IF NOT public.has_channel_permission(OLD.channel_id, v_uid, c_send_messages) THEN
        RAISE EXCEPTION 'Sem permissão para editar mensagens neste canal.'
          USING ERRCODE = '42501';
      END IF;
      IF NEW.mentions_everyone = true AND NOT public.has_channel_permission(OLD.channel_id, v_uid, c_mention_everyone) THEN
        RAISE EXCEPTION 'Sem permissão para mencionar @everyone neste canal.'
          USING ERRCODE = '42501';
      END IF;
    ELSIF OLD.dm_channel_id IS NOT NULL THEN
      IF NOT public.is_dm_participant(OLD.dm_channel_id, v_uid)
         OR public.is_dm_blocked(OLD.dm_channel_id, v_uid) THEN
        RAISE EXCEPTION 'Sem permissão para editar mensagens nesta DM.'
          USING ERRCODE = '42501';
      END IF;
    END IF;
    NEW.edited_at := pg_catalog.now();
  END IF;

  -- Soft delete: autor ou quem tem MANAGE_MESSAGES; nunca "desapagar"
  IF v_changed_delete THEN
    IF OLD.deleted_at IS NOT NULL THEN
      RAISE EXCEPTION 'Uma mensagem apagada não pode ser restaurada.'
        USING ERRCODE = '42501';
    END IF;
    IF OLD.author_id <> v_uid THEN
      IF OLD.channel_id IS NULL
         OR NOT public.has_channel_permission(OLD.channel_id, v_uid, c_manage_messages) THEN
        RAISE EXCEPTION 'Sem permissão para apagar mensagens de outro usuário.'
          USING ERRCODE = '42501';
      END IF;
    END IF;
    NEW.content   := '';
    NEW.is_pinned := false;
    NEW.pinned_by := NULL;
    NEW.pinned_at := NULL;
  END IF;

  -- Fixar / desafixar: participante da DM ou quem tem PIN_MESSAGES no canal
  IF v_changed_pin AND NOT v_changed_delete THEN
    IF COALESCE(NEW.deleted_at, OLD.deleted_at) IS NOT NULL AND NEW.is_pinned = true THEN
      RAISE EXCEPTION 'Não é possível fixar uma mensagem apagada.'
        USING ERRCODE = '42501';
    END IF;

    IF OLD.channel_id IS NOT NULL THEN
      IF NOT public.has_channel_permission(OLD.channel_id, v_uid, c_pin_messages) THEN
        RAISE EXCEPTION 'Sem permissão para fixar mensagens neste canal.'
          USING ERRCODE = '42501';
      END IF;
    ELSIF OLD.dm_channel_id IS NOT NULL THEN
      IF NOT public.is_dm_participant(OLD.dm_channel_id, v_uid)
         OR public.is_dm_blocked(OLD.dm_channel_id, v_uid) THEN
        RAISE EXCEPTION 'Sem permissão para fixar mensagens nesta DM.'
          USING ERRCODE = '42501';
      END IF;
    END IF;

    IF NEW.is_pinned = true THEN
      NEW.pinned_by := v_uid;
      NEW.pinned_at := pg_catalog.now();
    ELSE
      NEW.pinned_by := NULL;
      NEW.pinned_at := NULL;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_messages_enforce_update ON public.messages;
CREATE TRIGGER trg_messages_enforce_update
  BEFORE UPDATE ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_message_update_rules();

-- -----------------------------------------------------------------------------
-- 6. RPCs Transacionais
-- -----------------------------------------------------------------------------

-- 6.1 Criar servidor com padrões: servidor + dono como membro + @everyone +
--     categoria de texto + #geral + categoria de voz + "Geral"
CREATE OR REPLACE FUNCTION public.create_server_with_defaults(
  p_name     text,
  p_icon_url text DEFAULT NULL
)
RETURNS TABLE (
  server_id        uuid,
  everyone_role_id uuid,
  text_channel_id  uuid,
  voice_channel_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  c_default_everyone CONSTANT bigint := 911; -- VIEW|SEND|ATTACH|REACT|INVITE|CONNECT|SPEAK

  v_uid              uuid := auth.uid();
  v_clean_name       text := pg_catalog.btrim(COALESCE(p_name, ''));
  v_server_id        uuid;
  v_everyone_id      uuid;
  v_text_cat_id      uuid;
  v_voice_cat_id     uuid;
  v_text_ch_id       uuid;
  v_voice_ch_id      uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória.' USING ERRCODE = '42501';
  END IF;

  IF pg_catalog.char_length(v_clean_name) < 2 OR pg_catalog.char_length(v_clean_name) > 80 THEN
    RAISE EXCEPTION 'O nome do servidor deve ter entre 2 e 80 caracteres.';
  END IF;

  INSERT INTO public.servers (name, icon_url, owner_id)
  VALUES (v_clean_name, p_icon_url, v_uid)
  RETURNING id INTO v_server_id;

  INSERT INTO public.server_members (server_id, user_id)
  VALUES (v_server_id, v_uid);

  -- Único cargo criado inicialmente: @everyone
  INSERT INTO public.roles (server_id, name, position, is_everyone, permissions_bitmask)
  VALUES (v_server_id, '@everyone', 0, true, c_default_everyone)
  RETURNING id INTO v_everyone_id;

  INSERT INTO public.categories (server_id, name, position)
  VALUES (v_server_id, 'Canais de Texto', 0)
  RETURNING id INTO v_text_cat_id;

  INSERT INTO public.categories (server_id, name, position)
  VALUES (v_server_id, 'Canais de Voz', 1)
  RETURNING id INTO v_voice_cat_id;

  INSERT INTO public.channels (server_id, category_id, name, type, topic, position)
  VALUES (v_server_id, v_text_cat_id, 'geral', 'text', 'Canal principal do servidor.', 0)
  RETURNING id INTO v_text_ch_id;

  INSERT INTO public.channels (server_id, category_id, name, type, position)
  VALUES (v_server_id, v_voice_cat_id, 'Geral', 'voice', 0)
  RETURNING id INTO v_voice_ch_id;

  RETURN QUERY SELECT v_server_id, v_everyone_id, v_text_ch_id, v_voice_ch_id;
END;
$$;

-- 6.2 Criar convite para servidor
CREATE OR REPLACE FUNCTION public.create_invite(
  p_server_id        uuid,
  p_channel_id       uuid    DEFAULT NULL,
  p_expires_in_hours integer DEFAULT 168,
  p_max_uses         integer DEFAULT NULL
)
RETURNS public.invites
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  c_create_invite CONSTANT bigint := 128;

  v_uid           uuid := auth.uid();
  v_channel_id    uuid := p_channel_id;
  v_code          text;
  v_expires_at    timestamptz;
  v_invite        public.invites;
  v_attempt       integer := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória.' USING ERRCODE = '42501';
  END IF;

  IF NOT public.has_server_permission(p_server_id, v_uid, c_create_invite) THEN
    RAISE EXCEPTION 'Sem permissão para criar convites neste servidor.' USING ERRCODE = '42501';
  END IF;

  IF p_max_uses IS NOT NULL AND p_max_uses <= 0 THEN
    RAISE EXCEPTION 'O limite de usos deve ser maior que zero.';
  END IF;

  IF v_channel_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.channels ch
      WHERE ch.id = v_channel_id AND ch.server_id = p_server_id
    ) THEN
      RAISE EXCEPTION 'O canal informado não pertence a este servidor.';
    END IF;
  ELSE
    SELECT ch.id INTO v_channel_id
    FROM public.channels ch
    WHERE ch.server_id = p_server_id AND ch.type = 'text'
    ORDER BY ch.position ASC, ch.created_at ASC
    LIMIT 1;
  END IF;

  IF p_expires_in_hours IS NOT NULL AND p_expires_in_hours > 0 THEN
    v_expires_at := pg_catalog.now() + pg_catalog.make_interval(hours => p_expires_in_hours);
  ELSE
    v_expires_at := NULL;
  END IF;

  LOOP
    v_attempt := v_attempt + 1;
    v_code := pg_catalog.substr(
      pg_catalog.md5(pg_catalog.gen_random_uuid()::text || pg_catalog.clock_timestamp()::text),
      1,
      8
    );

    BEGIN
      INSERT INTO public.invites (code, server_id, channel_id, creator_id, max_uses, expires_at)
      VALUES (v_code, p_server_id, v_channel_id, v_uid, p_max_uses, v_expires_at)
      RETURNING * INTO v_invite;
      EXIT;
    EXCEPTION WHEN unique_violation THEN
      IF v_attempt >= 5 THEN
        RAISE EXCEPTION 'Não foi possível gerar um código de convite único.';
      END IF;
    END;
  END LOOP;

  RETURN v_invite;
END;
$$;

-- 6.3 Prévia segura de convite antes de entrar no servidor
CREATE OR REPLACE FUNCTION public.get_invite_preview(p_code text)
RETURNS TABLE (
  code         text,
  server_id    uuid,
  server_name  text,
  icon_url     text,
  member_count bigint,
  channel_id   uuid,
  is_valid     boolean,
  reason       text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid   uuid := auth.uid();
  v_inv   public.invites;
  v_srv   public.servers;
  v_count bigint;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_inv
  FROM public.invites i
  WHERE i.code = pg_catalog.btrim(COALESCE(p_code, ''));

  IF NOT FOUND THEN
    RETURN QUERY SELECT p_code, NULL::uuid, NULL::text, NULL::text, 0::bigint, NULL::uuid, false, 'Convite não encontrado.';
    RETURN;
  END IF;

  SELECT * INTO v_srv FROM public.servers s WHERE s.id = v_inv.server_id;
  SELECT pg_catalog.count(*) INTO v_count FROM public.server_members sm WHERE sm.server_id = v_inv.server_id;

  IF v_inv.revoked_at IS NOT NULL THEN
    RETURN QUERY SELECT v_inv.code, v_srv.id, v_srv.name, v_srv.icon_url, v_count, v_inv.channel_id, false, 'Convite revogado.';
    RETURN;
  END IF;

  IF v_inv.expires_at IS NOT NULL AND v_inv.expires_at <= pg_catalog.now() THEN
    RETURN QUERY SELECT v_inv.code, v_srv.id, v_srv.name, v_srv.icon_url, v_count, v_inv.channel_id, false, 'Convite expirado.';
    RETURN;
  END IF;

  IF v_inv.max_uses IS NOT NULL AND v_inv.uses_count >= v_inv.max_uses THEN
    RETURN QUERY SELECT v_inv.code, v_srv.id, v_srv.name, v_srv.icon_url, v_count, v_inv.channel_id, false, 'Convite atingiu o limite de usos.';
    RETURN;
  END IF;

  IF public.is_server_banned(v_inv.server_id, v_uid) THEN
    RETURN QUERY SELECT v_inv.code, v_srv.id, v_srv.name, v_srv.icon_url, v_count, v_inv.channel_id, false, 'Você está banido deste servidor.';
    RETURN;
  END IF;

  RETURN QUERY SELECT v_inv.code, v_srv.id, v_srv.name, v_srv.icon_url, v_count, v_inv.channel_id, true, NULL::text;
END;
$$;

-- 6.4 Entrar em servidor por convite (valida validade, usos e ban)
CREATE OR REPLACE FUNCTION public.join_server_by_invite(p_code text)
RETURNS TABLE (
  server_id      uuid,
  channel_id     uuid,
  already_member boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_inv public.invites;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória.' USING ERRCODE = '42501';
  END IF;

  -- Trava a linha do convite para contabilizar uses_count sem condição de corrida
  SELECT * INTO v_inv
  FROM public.invites i
  WHERE i.code = pg_catalog.btrim(COALESCE(p_code, ''))
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Convite inválido ou inexistente.';
  END IF;

  IF v_inv.revoked_at IS NOT NULL THEN
    RAISE EXCEPTION 'Este convite foi revogado.';
  END IF;

  IF v_inv.expires_at IS NOT NULL AND v_inv.expires_at <= pg_catalog.now() THEN
    RAISE EXCEPTION 'Este convite expirou.';
  END IF;

  IF v_inv.max_uses IS NOT NULL AND v_inv.uses_count >= v_inv.max_uses THEN
    RAISE EXCEPTION 'Este convite atingiu o limite máximo de usos.';
  END IF;

  IF public.is_server_banned(v_inv.server_id, v_uid) THEN
    RAISE EXCEPTION 'Usuário banido deste servidor.' USING ERRCODE = '42501';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.server_members sm
    WHERE sm.server_id = v_inv.server_id AND sm.user_id = v_uid
  ) THEN
    RETURN QUERY SELECT v_inv.server_id, v_inv.channel_id, true;
    RETURN;
  END IF;

  INSERT INTO public.server_members (server_id, user_id)
  VALUES (v_inv.server_id, v_uid);

  UPDATE public.invites
     SET uses_count = uses_count + 1
   WHERE code = v_inv.code;

  RETURN QUERY SELECT v_inv.server_id, v_inv.channel_id, false;
END;
$$;

-- 6.5 Abrir ou reutilizar DM 1:1 única por par (idempotente via pair_key)
CREATE OR REPLACE FUNCTION public.get_or_create_dm(p_other_user_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid      uuid := auth.uid();
  v_pair_key text;
  v_dm_id    uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória.' USING ERRCODE = '42501';
  END IF;

  IF p_other_user_id IS NULL OR p_other_user_id = v_uid THEN
    RAISE EXCEPTION 'Informe outro usuário válido para abrir DM.';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = p_other_user_id) THEN
    RAISE EXCEPTION 'Usuário não encontrado.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.friendships f
    WHERE f.status = 'blocked'
      AND (
        (f.requester_id = v_uid AND f.addressee_id = p_other_user_id)
        OR
        (f.requester_id = p_other_user_id AND f.addressee_id = v_uid)
      )
  ) THEN
    RAISE EXCEPTION 'Não é possível abrir DM devido a bloqueio entre os usuários.'
      USING ERRCODE = '42501';
  END IF;

  v_pair_key := CASE
    WHEN v_uid < p_other_user_id THEN v_uid::text || ':' || p_other_user_id::text
    ELSE p_other_user_id::text || ':' || v_uid::text
  END;

  INSERT INTO public.dm_channels (is_group, pair_key)
  VALUES (false, v_pair_key)
  ON CONFLICT (pair_key) WHERE is_group = false AND pair_key IS NOT NULL
  DO NOTHING
  RETURNING id INTO v_dm_id;

  IF v_dm_id IS NULL THEN
    SELECT dc.id INTO v_dm_id
    FROM public.dm_channels dc
    WHERE dc.is_group = false AND dc.pair_key = v_pair_key;
  END IF;

  INSERT INTO public.dm_participants (dm_channel_id, user_id, is_hidden)
  VALUES (v_dm_id, v_uid, false)
  ON CONFLICT (dm_channel_id, user_id) DO UPDATE SET is_hidden = false;

  INSERT INTO public.dm_participants (dm_channel_id, user_id, is_hidden)
  VALUES (v_dm_id, p_other_user_id, false)
  ON CONFLICT (dm_channel_id, user_id) DO NOTHING;

  RETURN v_dm_id;
END;
$$;

-- 6.6 Enviar pedido de amizade por @usuário (sem duplicar pares)
CREATE OR REPLACE FUNCTION public.send_friend_request(p_username text)
RETURNS public.friendships
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid        uuid := auth.uid();
  v_clean      text := pg_catalog.btrim(pg_catalog.ltrim(COALESCE(p_username, ''), '@'));
  v_target_id  uuid;
  v_existing   public.friendships;
  v_created    public.friendships;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória.' USING ERRCODE = '42501';
  END IF;

  SELECT p.id INTO v_target_id
  FROM public.profiles p
  WHERE pg_catalog.lower(p.username) = pg_catalog.lower(v_clean);

  IF v_target_id IS NULL THEN
    RAISE EXCEPTION 'Usuário @% não encontrado.', v_clean;
  END IF;

  IF v_target_id = v_uid THEN
    RAISE EXCEPTION 'Você não pode adicionar a si mesmo.';
  END IF;

  SELECT * INTO v_existing
  FROM public.friendships f
  WHERE f.pair_key = CASE
    WHEN v_uid < v_target_id THEN v_uid::text || ':' || v_target_id::text
    ELSE v_target_id::text || ':' || v_uid::text
  END;

  IF FOUND THEN
    IF v_existing.status = 'blocked' THEN
      RAISE EXCEPTION 'Não foi possível enviar pedido de amizade.' USING ERRCODE = '42501';
    ELSIF v_existing.status = 'accepted' THEN
      RAISE EXCEPTION 'Vocês já são amigos.';
    ELSE
      RAISE EXCEPTION 'Já existe um pedido de amizade pendente entre vocês.';
    END IF;
  END IF;

  INSERT INTO public.friendships (requester_id, addressee_id, status)
  VALUES (v_uid, v_target_id, 'pending')
  RETURNING * INTO v_created;

  RETURN v_created;
END;
$$;

-- 6.7 Responder / gerenciar amizade (accept, decline, cancel, remove, block, unblock)
CREATE OR REPLACE FUNCTION public.respond_friend_request(
  p_friendship_id uuid,
  p_action        text
)
RETURNS public.friendships
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid    uuid := auth.uid();
  v_action text := pg_catalog.lower(pg_catalog.btrim(COALESCE(p_action, '')));
  v_row    public.friendships;
  v_result public.friendships;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_row
  FROM public.friendships f
  WHERE f.id = p_friendship_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Relação de amizade não encontrada.';
  END IF;

  IF v_row.requester_id <> v_uid AND v_row.addressee_id <> v_uid THEN
    RAISE EXCEPTION 'Sem permissão para alterar esta relação.' USING ERRCODE = '42501';
  END IF;

  IF v_action = 'accept' THEN
    IF v_row.status <> 'pending' OR v_row.addressee_id <> v_uid THEN
      RAISE EXCEPTION 'Apenas o destinatário de um pedido pendente pode aceitar.' USING ERRCODE = '42501';
    END IF;
    UPDATE public.friendships
       SET status = 'accepted', blocked_by = NULL
     WHERE id = v_row.id
    RETURNING * INTO v_result;
    RETURN v_result;

  ELSIF v_action = 'decline' THEN
    IF v_row.status <> 'pending' OR v_row.addressee_id <> v_uid THEN
      RAISE EXCEPTION 'Apenas o destinatário pode recusar este pedido.' USING ERRCODE = '42501';
    END IF;
    DELETE FROM public.friendships WHERE id = v_row.id RETURNING * INTO v_result;
    RETURN v_result;

  ELSIF v_action = 'cancel' THEN
    IF v_row.status <> 'pending' OR v_row.requester_id <> v_uid THEN
      RAISE EXCEPTION 'Apenas o remetente pode cancelar este pedido.' USING ERRCODE = '42501';
    END IF;
    DELETE FROM public.friendships WHERE id = v_row.id RETURNING * INTO v_result;
    RETURN v_result;

  ELSIF v_action = 'remove' THEN
    IF v_row.status <> 'accepted' THEN
      RAISE EXCEPTION 'Apenas amizades aceitas podem ser removidas.';
    END IF;
    DELETE FROM public.friendships WHERE id = v_row.id RETURNING * INTO v_result;
    RETURN v_result;

  ELSIF v_action = 'block' THEN
    UPDATE public.friendships
       SET status = 'blocked', blocked_by = v_uid
     WHERE id = v_row.id
    RETURNING * INTO v_result;
    RETURN v_result;

  ELSIF v_action = 'unblock' THEN
    IF v_row.status <> 'blocked' OR v_row.blocked_by <> v_uid THEN
      RAISE EXCEPTION 'Apenas quem bloqueou pode desbloquear.' USING ERRCODE = '42501';
    END IF;
    DELETE FROM public.friendships WHERE id = v_row.id RETURNING * INTO v_result;
    RETURN v_result;

  ELSE
    RAISE EXCEPTION 'Ação inválida: %. Use accept, decline, cancel, remove, block ou unblock.', p_action;
  END IF;
END;
$$;

-- 6.8 Bloquear qualquer usuário diretamente (mesmo sem amizade prévia)
CREATE OR REPLACE FUNCTION public.block_user(p_target_user_id uuid)
RETURNS public.friendships
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid    uuid := auth.uid();
  v_result public.friendships;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória.' USING ERRCODE = '42501';
  END IF;

  IF p_target_user_id IS NULL OR p_target_user_id = v_uid THEN
    RAISE EXCEPTION 'Usuário alvo inválido.';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = p_target_user_id) THEN
    RAISE EXCEPTION 'Usuário não encontrado.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.friendships f
    WHERE f.pair_key = CASE
        WHEN v_uid < p_target_user_id THEN v_uid::text || ':' || p_target_user_id::text
        ELSE p_target_user_id::text || ':' || v_uid::text
      END
      AND f.status = 'blocked'
      AND f.blocked_by <> v_uid
  ) THEN
    RAISE EXCEPTION 'Já existe um bloqueio ativo iniciado pelo outro usuário.'
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.friendships (requester_id, addressee_id, status, blocked_by)
  VALUES (v_uid, p_target_user_id, 'blocked', v_uid)
  ON CONFLICT (pair_key) DO UPDATE
    SET status = 'blocked', blocked_by = v_uid
  RETURNING * INTO v_result;

  RETURN v_result;
END;
$$;

-- 6.9 Moderação: Expulsar membro
CREATE OR REPLACE FUNCTION public.kick_member(
  p_server_id      uuid,
  p_target_user_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  c_kick_members CONSTANT bigint := 2048;
  v_uid          uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória.' USING ERRCODE = '42501';
  END IF;

  IF NOT public.has_server_permission(p_server_id, v_uid, c_kick_members) THEN
    RAISE EXCEPTION 'Sem permissão para expulsar membros.' USING ERRCODE = '42501';
  END IF;

  IF NOT public.can_moderate_member(p_server_id, v_uid, p_target_user_id) THEN
    RAISE EXCEPTION 'Você não pode expulsar este membro pela hierarquia de cargos.' USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.server_members
  WHERE server_id = p_server_id
    AND user_id = p_target_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'O usuário não é membro deste servidor.';
  END IF;
END;
$$;

-- 6.10 Moderação: Banir membro (e desbanir)
CREATE OR REPLACE FUNCTION public.ban_member(
  p_server_id      uuid,
  p_target_user_id uuid,
  p_reason         text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  c_ban_members CONSTANT bigint := 4096;
  v_uid         uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória.' USING ERRCODE = '42501';
  END IF;

  IF NOT public.has_server_permission(p_server_id, v_uid, c_ban_members) THEN
    RAISE EXCEPTION 'Sem permissão para banir membros.' USING ERRCODE = '42501';
  END IF;

  IF NOT public.can_moderate_member(p_server_id, v_uid, p_target_user_id) THEN
    RAISE EXCEPTION 'Você não pode banir este membro pela hierarquia de cargos.' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.bans (server_id, user_id, banned_by, reason)
  VALUES (p_server_id, p_target_user_id, v_uid, p_reason)
  ON CONFLICT (server_id, user_id) DO UPDATE
    SET banned_by = EXCLUDED.banned_by,
        reason    = EXCLUDED.reason,
        created_at = pg_catalog.now();

  DELETE FROM public.server_members
  WHERE server_id = p_server_id
    AND user_id = p_target_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.unban_member(
  p_server_id      uuid,
  p_target_user_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  c_ban_members CONSTANT bigint := 4096;
  v_uid         uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória.' USING ERRCODE = '42501';
  END IF;

  IF NOT public.has_server_permission(p_server_id, v_uid, c_ban_members) THEN
    RAISE EXCEPTION 'Sem permissão para desbanir membros.' USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.bans
  WHERE server_id = p_server_id
    AND user_id = p_target_user_id;
END;
$$;

-- 6.11 Moderação: Castigar membro (timeout; NULL ou <= 0 remove o castigo)
CREATE OR REPLACE FUNCTION public.timeout_member(
  p_server_id        uuid,
  p_target_user_id   uuid,
  p_duration_minutes integer
)
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  c_moderate_members CONSTANT bigint := 8192;
  c_administrator    CONSTANT bigint := 131072;

  v_uid              uuid := auth.uid();
  v_until            timestamptz;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória.' USING ERRCODE = '42501';
  END IF;

  IF NOT public.has_server_permission(p_server_id, v_uid, c_moderate_members) THEN
    RAISE EXCEPTION 'Sem permissão para castigar membros.' USING ERRCODE = '42501';
  END IF;

  IF NOT public.can_moderate_member(p_server_id, v_uid, p_target_user_id) THEN
    RAISE EXCEPTION 'Você não pode castigar este membro pela hierarquia de cargos.' USING ERRCODE = '42501';
  END IF;

  IF public.has_server_permission(p_server_id, p_target_user_id, c_administrator) THEN
    RAISE EXCEPTION 'Não é possível aplicar castigo em um Administrador.' USING ERRCODE = '42501';
  END IF;

  IF p_duration_minutes IS NULL OR p_duration_minutes <= 0 THEN
    v_until := NULL;
  ELSE
    IF p_duration_minutes > 40320 THEN
      RAISE EXCEPTION 'A duração máxima do castigo é de 28 dias (40320 minutos).';
    END IF;
    v_until := pg_catalog.now() + pg_catalog.make_interval(mins => p_duration_minutes);
  END IF;

  UPDATE public.server_members
     SET timed_out_until = v_until
   WHERE server_id = p_server_id
     AND user_id = p_target_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'O usuário não é membro deste servidor.';
  END IF;

  RETURN v_until;
END;
$$;

-- 6.12 Marcar canal ou DM como lido (zera mention_count e atualiza cursor)
CREATE OR REPLACE FUNCTION public.mark_read(
  p_channel_id           uuid DEFAULT NULL,
  p_dm_channel_id        uuid DEFAULT NULL,
  p_last_read_message_id uuid DEFAULT NULL
)
RETURNS public.read_states
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  c_view_channel CONSTANT bigint := 1;
  v_uid          uuid := auth.uid();
  v_result       public.read_states;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória.' USING ERRCODE = '42501';
  END IF;

  IF (p_channel_id IS NULL AND p_dm_channel_id IS NULL)
     OR (p_channel_id IS NOT NULL AND p_dm_channel_id IS NOT NULL) THEN
    RAISE EXCEPTION 'Informe exatamente um destino: p_channel_id OU p_dm_channel_id.';
  END IF;

  IF p_channel_id IS NOT NULL THEN
    IF NOT public.has_channel_permission(p_channel_id, v_uid, c_view_channel) THEN
      RAISE EXCEPTION 'Sem permissão para acessar este canal.' USING ERRCODE = '42501';
    END IF;

    INSERT INTO public.read_states (user_id, channel_id, last_read_message_id, last_read_at, mention_count)
    VALUES (v_uid, p_channel_id, p_last_read_message_id, pg_catalog.now(), 0)
    ON CONFLICT (user_id, channel_id) WHERE channel_id IS NOT NULL
    DO UPDATE SET
      last_read_message_id = COALESCE(EXCLUDED.last_read_message_id, public.read_states.last_read_message_id),
      last_read_at         = pg_catalog.now(),
      mention_count        = 0
    RETURNING * INTO v_result;
  ELSE
    IF NOT public.is_dm_participant(p_dm_channel_id, v_uid) THEN
      RAISE EXCEPTION 'Sem permissão para acessar esta DM.' USING ERRCODE = '42501';
    END IF;

    INSERT INTO public.read_states (user_id, dm_channel_id, last_read_message_id, last_read_at, mention_count)
    VALUES (v_uid, p_dm_channel_id, p_last_read_message_id, pg_catalog.now(), 0)
    ON CONFLICT (user_id, dm_channel_id) WHERE dm_channel_id IS NOT NULL
    DO UPDATE SET
      last_read_message_id = COALESCE(EXCLUDED.last_read_message_id, public.read_states.last_read_message_id),
      last_read_at         = pg_catalog.now(),
      mention_count        = 0
    RETURNING * INTO v_result;
  END IF;

  RETURN v_result;
END;
$$;
