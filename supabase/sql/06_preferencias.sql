-- =============================================================================
-- Paradox Mujun — 06_preferencias.sql
-- Tabela public.user_settings para preferências privadas de aparência e áudio
-- de cada usuário (modo de tema, cor de destaque e silenciar sons).
--
-- Depende de 01_schema.sql (public.profiles e public.set_updated_at).
-- Script idempotente: pode ser executado novamente sem erro.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Tabela de preferências privadas do usuário
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_settings (
  user_id      uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  theme_mode   text NOT NULL DEFAULT 'dark',
  accent_color text,
  sounds_muted boolean NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at   timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT user_settings_theme_mode_valid CHECK (
    theme_mode IN ('dark', 'light', 'oled')
  ),
  CONSTRAINT user_settings_accent_color_valid CHECK (
    accent_color IS NULL OR accent_color ~ '^#[0-9A-Fa-f]{6}$'
  )
);

-- Reutiliza o trigger genérico de updated_at criado em 01_schema.sql
DROP TRIGGER IF EXISTS trg_user_settings_updated_at ON public.user_settings;
CREATE TRIGGER trg_user_settings_updated_at
  BEFORE UPDATE ON public.user_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. Row Level Security (RLS) e permissões mínimas
--    - Somente o próprio usuário pode SELECT, INSERT e UPDATE (para upsert).
--    - Sem DELETE para authenticated.
--    - Sem nenhum acesso para anon ou PUBLIC.
-- -----------------------------------------------------------------------------
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.user_settings FROM anon, authenticated, PUBLIC;
GRANT SELECT, INSERT, UPDATE ON TABLE public.user_settings TO authenticated;

DROP POLICY IF EXISTS user_settings_select_own ON public.user_settings;
CREATE POLICY user_settings_select_own ON public.user_settings
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS user_settings_insert_own ON public.user_settings;
CREATE POLICY user_settings_insert_own ON public.user_settings
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS user_settings_update_own ON public.user_settings;
CREATE POLICY user_settings_update_own ON public.user_settings
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
