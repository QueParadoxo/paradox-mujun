-- =============================================================================
-- MiniCord — 05_realtime.sql
-- Configura REPLICA IDENTITY onde necessário e adiciona as tabelas do MiniCord
-- à publicação padrão "supabase_realtime" de forma idempotente.
--
-- Lembrete:
--   - Exclusão de mensagem usa soft delete (UPDATE em deleted_at), chegando
--     no filtro do canal/DM ativo sem precisar de DELETE sem filtro.
--   - Reações usam DELETE real, por isso recebem REPLICA IDENTITY FULL para
--     entregar message_id, user_id e emoji no payload de remoção.
--   - "Digitando..." usa Broadcast; presença online e voz usam Presence.
-- =============================================================================

-- Garante payload completo em DELETE de reações, cargos de membros e saída de membros
ALTER TABLE public.reactions      REPLICA IDENTITY FULL;
ALTER TABLE public.member_roles   REPLICA IDENTITY FULL;
ALTER TABLE public.server_members REPLICA IDENTITY FULL;

DO $$
DECLARE
  v_table  text;
  v_tables text[] := ARRAY[
    'messages',
    'reactions',
    'attachments',
    'read_states',
    'friendships',
    'dm_channels',
    'dm_participants',
    'channels',
    'categories',
    'server_members',
    'roles',
    'member_roles',
    'profiles'
  ];
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_publication WHERE pubname = 'supabase_realtime'
  ) THEN
    RAISE EXCEPTION 'Publicação supabase_realtime não encontrada neste banco.';
  END IF;

  FOREACH v_table IN ARRAY v_tables LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_catalog.pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = v_table
    ) THEN
      EXECUTE pg_catalog.format(
        'ALTER PUBLICATION supabase_realtime ADD TABLE public.%I',
        v_table
      );
    END IF;
  END LOOP;
END
$$;
