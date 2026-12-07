-- =============================================================================
-- Paradox Mujun — 98_testes_preferencias.sql
-- Bateria de testes de RLS, constraints e privilégios de public.user_settings.
--
-- Como funciona o rollback + tabela visível no SQL Editor do Supabase:
--   - O SQL Editor do Supabase NÃO exibe mensagens NOTICE e esconde o resultado
--     de um SELECT se ROLLBACK for a última instrução do arquivo.
--   - Por isso, todos os testes rodam dentro de um sub-bloco transacional
--     (SAVEPOINT implícito via BEGIN ... EXCEPTION WHEN SQLSTATE 'U0001') em
--     uma função temporária de sessão (pg_temp). Ao fim, o sub-bloco é desfeito
--     automaticamente (100% rollback, zero lixo em auth.users/profiles/user_settings)
--     e o SELECT final retorna uma tabela visível com cada teste e status OK.
--   - Qualquer falha interrompe imediatamente com ERROR: FALHOU: ... (também
--     desfazendo toda a transação).
-- =============================================================================

CREATE OR REPLACE FUNCTION pg_temp.rodar_testes_preferencias()
RETURNS TABLE (
  ordem  integer,
  teste  text,
  status text
)
LANGUAGE plpgsql
AS $$
DECLARE
  v_alice      uuid := 'aaaa1111-1111-4111-8111-111111111111';
  v_bruno      uuid := 'bbbb2222-2222-4222-8222-222222222222';
  v_resultados jsonb := '[]'::jsonb;
  v_mode       text;
  v_accent     text;
  v_muted      boolean;
  v_count      integer;
  v_rows       integer;
  v_blocked    boolean;
BEGIN
  -- Sub-bloco transacional: tudo aqui dentro sofre ROLLBACK ao final via U0001
  BEGIN
    -- SETUP: cria 2 usuários falsos em auth.users (dispara trigger de profiles)
    INSERT INTO auth.users (
      id, instance_id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at
    ) VALUES
      (
        v_alice, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'alice.pref.test@mujun.local', '$2a$10$abcdefghijklmnopqrstuv',
        pg_catalog.now(), '{"provider":"email","providers":["email"]}'::jsonb,
        '{"username":"alice_pref_test","display_name":"Alice"}'::jsonb,
        pg_catalog.now(), pg_catalog.now()
      ),
      (
        v_bruno, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'bruno.pref.test@mujun.local', '$2a$10$abcdefghijklmnopqrstuv',
        pg_catalog.now(), '{"provider":"email","providers":["email"]}'::jsonb,
        '{"username":"bruno_pref_test","display_name":"Bruno"}'::jsonb,
        pg_catalog.now(), pg_catalog.now()
      );

    -- -------------------------------------------------------------------------
    -- TESTE 1: Alice cria a própria preferência via upsert (INSERT) e lê de volta
    -- -------------------------------------------------------------------------
    PERFORM pg_catalog.set_config('request.jwt.claims', pg_catalog.json_build_object('sub', v_alice::text, 'role', 'authenticated')::text, true);
    PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_alice::text, true);
    SET LOCAL ROLE authenticated;

    INSERT INTO public.user_settings (user_id, theme_mode, accent_color, sounds_muted)
    VALUES (v_alice, 'oled', '#10B981', true)
    ON CONFLICT (user_id) DO UPDATE
      SET theme_mode   = EXCLUDED.theme_mode,
          accent_color = EXCLUDED.accent_color,
          sounds_muted = EXCLUDED.sounds_muted;

    SELECT us.theme_mode, us.accent_color, us.sounds_muted
      INTO v_mode, v_accent, v_muted
    FROM public.user_settings us
    WHERE us.user_id = v_alice;

    IF v_mode <> 'oled' OR v_accent <> '#10B981' OR v_muted IS DISTINCT FROM true THEN
      RAISE EXCEPTION 'FALHOU: Alice não conseguiu criar e ler a própria preferência.';
    END IF;
    RAISE NOTICE 'OK: [1] Alice criou e leu a própria preferência.';
    v_resultados := v_resultados || pg_catalog.jsonb_build_array(
      pg_catalog.jsonb_build_object('ordem', 1, 'teste', 'Usuário cria e lê a própria preferência (upsert/INSERT)', 'status', 'OK')
    );

    -- -------------------------------------------------------------------------
    -- TESTE 2: Alice altera a própria preferência via upsert (UPDATE)
    -- -------------------------------------------------------------------------
    INSERT INTO public.user_settings (user_id, theme_mode, accent_color, sounds_muted)
    VALUES (v_alice, 'light', NULL, false)
    ON CONFLICT (user_id) DO UPDATE
      SET theme_mode   = EXCLUDED.theme_mode,
          accent_color = EXCLUDED.accent_color,
          sounds_muted = EXCLUDED.sounds_muted;

    SELECT us.theme_mode, us.accent_color, us.sounds_muted
      INTO v_mode, v_accent, v_muted
    FROM public.user_settings us
    WHERE us.user_id = v_alice;

    IF v_mode <> 'light' OR v_accent IS NOT NULL OR v_muted IS DISTINCT FROM false THEN
      RAISE EXCEPTION 'FALHOU: Alice não conseguiu atualizar a própria preferência.';
    END IF;
    RAISE NOTICE 'OK: [2] Alice atualizou a própria preferência via upsert.';
    v_resultados := v_resultados || pg_catalog.jsonb_build_array(
      pg_catalog.jsonb_build_object('ordem', 2, 'teste', 'Usuário altera a própria preferência (upsert/UPDATE)', 'status', 'OK')
    );

    -- -------------------------------------------------------------------------
    -- TESTE 3: [PROIBIDO] Cor inválida é recusada pela constraint CHECK
    -- -------------------------------------------------------------------------
    v_blocked := false;
    BEGIN
      UPDATE public.user_settings SET accent_color = 'verde-limao' WHERE user_id = v_alice;
    EXCEPTION WHEN check_violation THEN
      v_blocked := true;
    END;
    IF NOT v_blocked THEN
      RAISE EXCEPTION 'FALHOU: Cor inválida "verde-limao" deveria ter sido recusada.';
    END IF;

    v_blocked := false;
    BEGIN
      UPDATE public.user_settings SET accent_color = '#123' WHERE user_id = v_alice;
    EXCEPTION WHEN check_violation THEN
      v_blocked := true;
    END;
    IF NOT v_blocked THEN
      RAISE EXCEPTION 'FALHOU: Cor hex curta "#123" deveria ter sido recusada.';
    END IF;
    RAISE NOTICE 'OK: [3] Cores inválidas recusadas pela constraint CHECK.';
    v_resultados := v_resultados || pg_catalog.jsonb_build_array(
      pg_catalog.jsonb_build_object('ordem', 3, 'teste', 'Cor inválida (não-#RRGGBB) é recusada', 'status', 'OK')
    );

    -- -------------------------------------------------------------------------
    -- TESTE 4: [PROIBIDO] Modo de tema inválido é recusado pela constraint CHECK
    -- -------------------------------------------------------------------------
    v_blocked := false;
    BEGIN
      UPDATE public.user_settings SET theme_mode = 'neon' WHERE user_id = v_alice;
    EXCEPTION WHEN check_violation THEN
      v_blocked := true;
    END;
    IF NOT v_blocked THEN
      RAISE EXCEPTION 'FALHOU: Modo inválido "neon" deveria ter sido recusado.';
    END IF;
    RAISE NOTICE 'OK: [4] Modo de tema inválido recusado pela constraint CHECK.';
    v_resultados := v_resultados || pg_catalog.jsonb_build_array(
      pg_catalog.jsonb_build_object('ordem', 4, 'teste', 'Modo de tema inválido é recusado', 'status', 'OK')
    );

    -- -------------------------------------------------------------------------
    -- TESTE 5: [PROIBIDO] Alice não pode DELETE em user_settings
    -- -------------------------------------------------------------------------
    v_blocked := false;
    BEGIN
      DELETE FROM public.user_settings WHERE user_id = v_alice;
    EXCEPTION WHEN insufficient_privilege THEN
      v_blocked := true;
    END;
    IF NOT v_blocked THEN
      RAISE EXCEPTION 'FALHOU: DELETE em user_settings deveria ser proibido para authenticated.';
    END IF;
    RAISE NOTICE 'OK: [5] DELETE bloqueado para authenticated.';
    v_resultados := v_resultados || pg_catalog.jsonb_build_array(
      pg_catalog.jsonb_build_object('ordem', 5, 'teste', 'DELETE bloqueado em user_settings', 'status', 'OK')
    );

    -- -------------------------------------------------------------------------
    -- TESTE 6: [PROIBIDO] Outro usuário (Bruno) NÃO lê, NÃO insere e NÃO altera
    --          a preferência da Alice
    -- -------------------------------------------------------------------------
    RESET ROLE;
    PERFORM pg_catalog.set_config('request.jwt.claims', pg_catalog.json_build_object('sub', v_bruno::text, 'role', 'authenticated')::text, true);
    PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_bruno::text, true);
    SET LOCAL ROLE authenticated;

    SELECT pg_catalog.count(*) INTO v_count
    FROM public.user_settings
    WHERE user_id = v_alice;
    IF v_count <> 0 THEN
      RAISE EXCEPTION 'FALHOU: Bruno conseguiu ler a preferência de Alice.';
    END IF;

    UPDATE public.user_settings
       SET theme_mode = 'oled', accent_color = '#FF0000'
     WHERE user_id = v_alice;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 0 THEN
      RAISE EXCEPTION 'FALHOU: Bruno conseguiu alterar a preferência de Alice.';
    END IF;

    v_blocked := false;
    BEGIN
      INSERT INTO public.user_settings (user_id, theme_mode)
      VALUES (v_alice, 'dark');
    EXCEPTION WHEN insufficient_privilege THEN
      v_blocked := true;
    END;
    IF NOT v_blocked THEN
      RAISE EXCEPTION 'FALHOU: Bruno conseguiu inserir preferência usando user_id de Alice.';
    END IF;
    RAISE NOTICE 'OK: [6] Bruno bloqueado de ler, inserir ou alterar a preferência de Alice.';
    v_resultados := v_resultados || pg_catalog.jsonb_build_array(
      pg_catalog.jsonb_build_object('ordem', 6, 'teste', 'Outro usuário NÃO lê, NÃO insere nem altera preferência alheia', 'status', 'OK')
    );

    -- -------------------------------------------------------------------------
    -- TESTE 7: [PROIBIDO] Papel anon não tem acesso a user_settings
    -- -------------------------------------------------------------------------
    RESET ROLE;
    PERFORM pg_catalog.set_config('request.jwt.claims', '{}', true);
    PERFORM pg_catalog.set_config('request.jwt.claim.sub', '', true);
    SET LOCAL ROLE anon;

    v_blocked := false;
    BEGIN
      PERFORM 1 FROM public.user_settings LIMIT 1;
    EXCEPTION WHEN insufficient_privilege THEN
      v_blocked := true;
    END;
    IF NOT v_blocked THEN
      RAISE EXCEPTION 'FALHOU: Papel anon não deveria ter acesso a user_settings.';
    END IF;
    RAISE NOTICE 'OK: [7] Papel anon bloqueado em user_settings.';
    v_resultados := v_resultados || pg_catalog.jsonb_build_array(
      pg_catalog.jsonb_build_object('ordem', 7, 'teste', 'Papel anon sem acesso a user_settings', 'status', 'OK')
    );

    -- Dispara rollback automático do sub-bloco (não deixa nenhum dado no banco)
    RESET ROLE;
    RAISE EXCEPTION USING ERRCODE = 'U0001', MESSAGE = 'ROLLBACK_TESTE_PREFERENCIAS_OK';
  EXCEPTION
    WHEN SQLSTATE 'U0001' THEN
      NULL; -- Sub-bloco desfeito com sucesso; v_resultados preservado
  END;

  RETURN QUERY
  SELECT
    (r ->> 'ordem')::integer AS ordem,
    r ->> 'teste'            AS teste,
    r ->> 'status'           AS status
  FROM pg_catalog.jsonb_array_elements(v_resultados) AS r
  ORDER BY (r ->> 'ordem')::integer;
END;
$$;

-- Resultado visível em tabela no SQL Editor do Supabase (com rollback já aplicado)
SELECT ordem, teste, status
FROM pg_temp.rodar_testes_preferencias();
