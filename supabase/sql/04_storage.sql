-- =============================================================================
-- MiniCord — 04_storage.sql
-- Criação dos buckets de Storage e políticas de segurança em storage.objects:
--   - "avatars"     (PÚBLICO,  2 MB): users/{user_id}/{uuid}-{nome}
--                                     servers/{server_id}/{uuid}-{nome}
--   - "attachments" (PRIVADO,  5 MB): channel/{channel_id}/{uuid}-{nome}
--                                     dm/{dm_channel_id}/{uuid}-{nome}
--                                     Acesso somente via URL assinada por quem
--                                     pode ver o canal ou participa da DM.
--
-- Script idempotente: pode ser executado novamente sem erro.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Buckets
-- -----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'avatars',
  'avatars',
  true,
  2097152, -- 2 MB
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE
SET public             = EXCLUDED.public,
    file_size_limit    = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'attachments',
  'attachments',
  false,
  5242880, -- 5 MB
  NULL
)
ON CONFLICT (id) DO UPDATE
SET public             = EXCLUDED.public,
    file_size_limit    = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

-- -----------------------------------------------------------------------------
-- 2. Helpers de autorização para caminhos do Storage
-- -----------------------------------------------------------------------------

-- Valida escrita no bucket "avatars":
--   users/{user_id}/{uuid}-{nome}     -> apenas o próprio usuário
--   servers/{server_id}/{uuid}-{nome} -> quem tem MANAGE_SERVER (65536)
CREATE OR REPLACE FUNCTION public.can_write_avatar_object(
  p_object_name text,
  p_user_id     uuid
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  c_manage_server CONSTANT bigint := 65536;
  v_parts         text[];
  v_scope         text;
  v_target_id     uuid;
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
    v_target_id := v_parts[2]::uuid;
  EXCEPTION WHEN invalid_text_representation THEN
    RETURN false;
  END;

  IF v_scope = 'users' THEN
    RETURN v_target_id = p_user_id;
  ELSIF v_scope = 'servers' THEN
    RETURN public.has_server_permission(v_target_id, p_user_id, c_manage_server);
  END IF;

  RETURN false;
END;
$$;

-- Valida exclusão no bucket privado "attachments":
--   uploader (ainda com acesso ao destino) ou moderador com MANAGE_MESSAGES (32)
CREATE OR REPLACE FUNCTION public.can_delete_attachment_object(
  p_object_name text,
  p_owner_id    uuid,
  p_user_id     uuid
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  c_manage_messages CONSTANT bigint := 32;
  v_parts           text[];
  v_scope           text;
  v_dest_id         uuid;
BEGIN
  IF p_object_name IS NULL OR p_user_id IS NULL THEN
    RETURN false;
  END IF;

  IF p_owner_id = p_user_id
     AND public.can_access_attachment_object(p_object_name, p_user_id, false) THEN
    RETURN true;
  END IF;

  v_parts := pg_catalog.string_to_array(p_object_name, '/');
  IF pg_catalog.array_length(v_parts, 1) <> 3 THEN
    RETURN false;
  END IF;

  v_scope := v_parts[1];
  IF v_scope <> 'channel' THEN
    RETURN false;
  END IF;

  BEGIN
    v_dest_id := v_parts[2]::uuid;
  EXCEPTION WHEN invalid_text_representation THEN
    RETURN false;
  END;

  RETURN public.has_channel_permission(v_dest_id, p_user_id, c_manage_messages);
END;
$$;

REVOKE ALL ON FUNCTION public.can_write_avatar_object(text, uuid) FROM anon, PUBLIC;
REVOKE ALL ON FUNCTION public.can_delete_attachment_object(text, uuid, uuid) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_write_avatar_object(text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_delete_attachment_object(text, uuid, uuid) TO authenticated;

-- -----------------------------------------------------------------------------
-- 3. Políticas em storage.objects — Bucket "avatars" (público, 2 MB)
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS avatars_public_read ON storage.objects;
CREATE POLICY avatars_public_read ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS avatars_authenticated_insert ON storage.objects;
CREATE POLICY avatars_authenticated_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND public.can_write_avatar_object(name, auth.uid())
  );

DROP POLICY IF EXISTS avatars_authenticated_update ON storage.objects;
CREATE POLICY avatars_authenticated_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND public.can_write_avatar_object(name, auth.uid())
  )
  WITH CHECK (
    bucket_id = 'avatars'
    AND public.can_write_avatar_object(name, auth.uid())
  );

DROP POLICY IF EXISTS avatars_authenticated_delete ON storage.objects;
CREATE POLICY avatars_authenticated_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND public.can_write_avatar_object(name, auth.uid())
  );

-- -----------------------------------------------------------------------------
-- 4. Políticas em storage.objects — Bucket "attachments" (privado, 5 MB)
--    OBS: createSignedUrl() do Supabase respeita a política de SELECT abaixo.
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS attachments_authorized_select ON storage.objects;
CREATE POLICY attachments_authorized_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'attachments'
    AND public.can_access_attachment_object(name, auth.uid(), false)
  );

DROP POLICY IF EXISTS attachments_authorized_insert ON storage.objects;
CREATE POLICY attachments_authorized_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'attachments'
    AND public.can_access_attachment_object(name, auth.uid(), true)
  );

DROP POLICY IF EXISTS attachments_authorized_delete ON storage.objects;
CREATE POLICY attachments_authorized_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'attachments'
    AND public.can_delete_attachment_object(name, owner, auth.uid())
  );
