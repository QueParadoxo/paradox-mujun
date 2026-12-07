-- =============================================================================
-- MiniCord — 99_testes_rls.sql
-- Bateria automatizada de testes de RLS, permissões, hierarquia, moderação,
-- amizades, DMs, estados de leitura e Storage.
--
-- Executa TUDO dentro de BEGIN ... ROLLBACK: não deixa nenhum dado no banco.
-- Como ler o resultado no SQL Editor do Supabase:
--   - Abra a aba "Messages" / "Logs" do SQL Editor: cada caso aprovado imprime
--     "NOTICE: OK: ...".
--   - Qualquer falha interrompe imediatamente com "ERROR: FALHOU: ...".
-- =============================================================================

BEGIN;

DO $$
DECLARE
  -- 3 usuários falsos criados apenas durante esta transação
  v_alice uuid := '11111111-1111-4111-8111-111111111111'; -- Conta A (dona do servidor)
  v_bruno uuid := '22222222-2222-4222-8222-222222222222'; -- Conta B (membro / moderador / castigado / banido)
  v_carla uuid := '33333333-3333-4333-8333-333333333333'; -- Conta C (amiga de Alice / DM privada)

  v_server_id      uuid;
  v_everyone_id    uuid;
  v_text_ch_id     uuid;
  v_voice_ch_id    uuid;
  v_invite_code    text;
  v_mod_role_id    uuid;
  v_high_role_id   uuid;
  v_msg_alice_id   uuid;
  v_msg_bruno_id   uuid;
  v_dm_ac_id       uuid;
  v_dm_ac_id_2     uuid;
  v_dm_msg_id      uuid;
  v_friendship_id  uuid;
  v_count          integer;
  v_rows           integer;
  v_blocked        boolean;
  v_ok             boolean;
  v_until          timestamptz;
BEGIN
  -- ---------------------------------------------------------------------------
  -- SETUP: cria 3 usuários falsos em auth.users (como postgres)
  -- ---------------------------------------------------------------------------
  INSERT INTO auth.users (
    id, instance_id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at
  ) VALUES
    (
      v_alice, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      'alice.rls.test@minicord.local', '$2a$10$abcdefghijklmnopqrstuv',
      now(), '{"provider":"email","providers":["email"]}'::jsonb,
      '{"username":"Alice_Teste","display_name":"Alice"}'::jsonb,
      now(), now()
    ),
    (
      v_bruno, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      'bruno.rls.test@minicord.local', '$2a$10$abcdefghijklmnopqrstuv',
      now(), '{"provider":"email","providers":["email"]}'::jsonb,
      '{"username":"bruno_teste","display_name":"Bruno"}'::jsonb,
      now(), now()
    ),
    (
      v_carla, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      'carla.rls.test@minicord.local', '$2a$10$abcdefghijklmnopqrstuv',
      now(), '{"provider":"email","providers":["email"]}'::jsonb,
      '{"username":"carla_teste","display_name":"Carla"}'::jsonb,
      now(), now()
    );

  -- ---------------------------------------------------------------------------
  -- TESTE 1: Trigger de profiles + @usuário único case-insensitive
  -- ---------------------------------------------------------------------------
  SELECT count(*) INTO v_count
  FROM public.profiles
  WHERE id IN (v_alice, v_bruno, v_carla);

  IF v_count <> 3 THEN
    RAISE EXCEPTION 'FALHOU: Trigger handle_new_user deveria ter criado 3 profiles, criou %.', v_count;
  END IF;
  RAISE NOTICE 'OK: Trigger criou os 3 profiles automaticamente a partir de raw_user_meta_data.';

  IF public.is_username_available('alice_teste') THEN
    RAISE EXCEPTION 'FALHOU: is_username_available deveria retornar false para variação de maiúsculas/minúsculas.';
  END IF;
  IF NOT public.is_username_available('novo_usuario_livre') THEN
    RAISE EXCEPTION 'FALHOU: is_username_available deveria retornar true para nome livre.';
  END IF;
  RAISE NOTICE 'OK: Validação case-insensitive de @usuário funcionando.';

  -- ---------------------------------------------------------------------------
  -- TESTE 2: Alice cria servidor via create_server_with_defaults (zero erro 42501)
  -- ---------------------------------------------------------------------------
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_alice::text, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_alice::text, true);
  SET LOCAL ROLE authenticated;

  SELECT s.server_id, s.everyone_role_id, s.text_channel_id, s.voice_channel_id
    INTO v_server_id, v_everyone_id, v_text_ch_id, v_voice_ch_id
  FROM public.create_server_with_defaults('Servidor da Alice') s;

  IF v_server_id IS NULL OR v_everyone_id IS NULL OR v_text_ch_id IS NULL OR v_voice_ch_id IS NULL THEN
    RAISE EXCEPTION 'FALHOU: create_server_with_defaults não retornou todos os IDs padrão.';
  END IF;

  -- Alice envia uma mensagem em #geral
  INSERT INTO public.messages (channel_id, author_id, content)
  VALUES (v_text_ch_id, v_alice, 'Bem-vindos ao servidor!')
  RETURNING id INTO v_msg_alice_id;

  IF v_msg_alice_id IS NULL THEN
    RAISE EXCEPTION 'FALHOU: Alice (dona) não conseguiu enviar mensagem em #geral.';
  END IF;
  RAISE NOTICE 'OK: Alice criou servidor padrão (@everyone, #geral, voz Geral) e enviou mensagem sem 42501.';

  -- ---------------------------------------------------------------------------
  -- TESTE 3: [PROIBIDO] Bruno (não-membro) tenta ler servidor, canal e mensagens
  --          e tenta inserir mensagem em #geral
  -- ---------------------------------------------------------------------------
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_bruno::text, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_bruno::text, true);
  SET LOCAL ROLE authenticated;

  SELECT count(*) INTO v_count FROM public.servers WHERE id = v_server_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'FALHOU: Não-membro Bruno conseguiu ver o servidor da Alice.';
  END IF;

  SELECT count(*) INTO v_count FROM public.channels WHERE id = v_text_ch_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'FALHOU: Não-membro Bruno conseguiu ver o canal #geral da Alice.';
  END IF;

  SELECT count(*) INTO v_count FROM public.messages WHERE channel_id = v_text_ch_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'FALHOU: Não-membro Bruno conseguiu ler mensagens de #geral.';
  END IF;

  v_blocked := false;
  BEGIN
    INSERT INTO public.messages (channel_id, author_id, content)
    VALUES (v_text_ch_id, v_bruno, 'Invasão!');
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'FALHOU: Não-membro Bruno conseguiu inserir mensagem em canal alheio.';
  END IF;
  RAISE NOTICE 'OK: Não-membro Bruno bloqueado de ler servidor/canal/mensagens e de enviar mensagem.';

  -- ---------------------------------------------------------------------------
  -- TESTE 4: Convite -> Bruno entra -> lê e envia mensagem em #geral
  -- ---------------------------------------------------------------------------
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_alice::text, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_alice::text, true);
  SET LOCAL ROLE authenticated;

  SELECT code INTO v_invite_code
  FROM public.create_invite(v_server_id, v_text_ch_id, 24, 5);

  IF v_invite_code IS NULL THEN
    RAISE EXCEPTION 'FALHOU: Alice não conseguiu criar convite.';
  END IF;

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_bruno::text, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_bruno::text, true);
  SET LOCAL ROLE authenticated;

  PERFORM * FROM public.join_server_by_invite(v_invite_code);

  SELECT count(*) INTO v_count FROM public.messages WHERE channel_id = v_text_ch_id;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'FALHOU: Bruno após entrar pelo convite deveria ver 1 mensagem, viu %.', v_count;
  END IF;

  INSERT INTO public.messages (channel_id, author_id, content)
  VALUES (v_text_ch_id, v_bruno, 'Oi Alice!')
  RETURNING id INTO v_msg_bruno_id;

  -- Bruno reage à mensagem da Alice
  INSERT INTO public.reactions (message_id, user_id, emoji)
  VALUES (v_msg_alice_id, v_bruno, '👍');

  RAISE NOTICE 'OK: Bruno entrou via convite, leu histórico, enviou mensagem e reagiu.';

  -- ---------------------------------------------------------------------------
  -- TESTE 5: [PROIBIDO] Membro comum Bruno tenta excluir canal, criar canal,
  --          criar cargo, forjar author_id ou editar texto da Alice
  -- ---------------------------------------------------------------------------
  DELETE FROM public.channels WHERE id = v_text_ch_id;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'FALHOU: Membro comum Bruno conseguiu excluir o canal #geral.';
  END IF;

  v_blocked := false;
  BEGIN
    INSERT INTO public.channels (server_id, name, type)
    VALUES (v_server_id, 'canal-ilegal', 'text');
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'FALHOU: Membro comum Bruno conseguiu criar canal sem MANAGE_CHANNELS.';
  END IF;

  v_blocked := false;
  BEGIN
    INSERT INTO public.messages (channel_id, author_id, content)
    VALUES (v_text_ch_id, v_alice, 'Me passando pela Alice!');
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'FALHOU: Bruno conseguiu inserir mensagem forjando author_id de Alice.';
  END IF;

  v_blocked := false;
  BEGIN
    UPDATE public.messages SET content = 'Editado por intruso' WHERE id = v_msg_alice_id;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows = 0 THEN v_blocked := true; END IF;
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'FALHOU: Membro comum Bruno conseguiu editar mensagem da Alice.';
  END IF;
  RAISE NOTICE 'OK: Membro comum Bruno bloqueado de excluir/criar canal, forjar autor e editar texto alheio.';

  -- ---------------------------------------------------------------------------
  -- TESTE 6: Cargos, hierarquia, sobrescrita por canal e permissões de moderação
  -- ---------------------------------------------------------------------------
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_alice::text, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_alice::text, true);
  SET LOCAL ROLE authenticated;

  -- Alice cria cargo Moderador (pos 1: MANAGE_MESSAGES 32 | PIN_MESSAGES 64 | MANAGE_ROLES 32768)
  INSERT INTO public.roles (server_id, name, position, permissions_bitmask)
  VALUES (v_server_id, 'Moderador', 1, 32 | 64 | 32768)
  RETURNING id INTO v_mod_role_id;

  -- Alice cria cargo Superior (pos 5: ADMINISTRATOR 131072)
  INSERT INTO public.roles (server_id, name, position, permissions_bitmask)
  VALUES (v_server_id, 'Alto Conselho', 5, 131072)
  RETURNING id INTO v_high_role_id;

  -- Atribui Moderador a Bruno
  INSERT INTO public.member_roles (server_id, user_id, role_id)
  VALUES (v_server_id, v_bruno, v_mod_role_id);

  -- Sobrescrita 1: nega SEND_MESSAGES (2) para @everyone em #geral
  INSERT INTO public.channel_permission_overrides (channel_id, target_type, target_id, allow_bitmask, deny_bitmask)
  VALUES (v_text_ch_id, 'role', v_everyone_id, 0, 2);

  -- Como Bruno: deve estar bloqueado de enviar mensagem e NÃO pode se atribuir cargo superior
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_bruno::text, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_bruno::text, true);
  SET LOCAL ROLE authenticated;

  v_blocked := false;
  BEGIN
    INSERT INTO public.messages (channel_id, author_id, content)
    VALUES (v_text_ch_id, v_bruno, 'Não deveria passar com @everyone negado.');
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'FALHOU: Sobrescrita negando SEND_MESSAGES para @everyone não bloqueou Bruno.';
  END IF;

  -- Bruno (pos 1) tenta escalar atribuindo cargo pos 5 a si mesmo -> BLOQUEADO
  v_blocked := false;
  BEGIN
    INSERT INTO public.member_roles (server_id, user_id, role_id)
    VALUES (v_server_id, v_bruno, v_high_role_id);
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'FALHOU: Bruno conseguiu escalar privilégio atribuindo cargo superior.';
  END IF;

  -- Bruno tem PIN_MESSAGES + MANAGE_MESSAGES: pode fixar mensagem da Alice, mas NÃO editar o texto
  UPDATE public.messages SET is_pinned = true WHERE id = v_msg_alice_id;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'FALHOU: Moderador Bruno deveria poder fixar mensagem com PIN_MESSAGES.';
  END IF;

  v_blocked := false;
  BEGIN
    UPDATE public.messages SET content = 'Tentando alterar texto sendo mod' WHERE id = v_msg_alice_id;
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'FALHOU: Moderador Bruno conseguiu editar o texto da mensagem da Alice.';
  END IF;

  -- Alice cria sobrescrita permitindo SEND_MESSAGES (2) para o cargo Moderador -> Bruno volta a enviar
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_alice::text, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_alice::text, true);
  SET LOCAL ROLE authenticated;

  INSERT INTO public.channel_permission_overrides (channel_id, target_type, target_id, allow_bitmask, deny_bitmask)
  VALUES (v_text_ch_id, 'role', v_mod_role_id, 2, 0);

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_bruno::text, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_bruno::text, true);
  SET LOCAL ROLE authenticated;

  INSERT INTO public.messages (channel_id, author_id, content)
  VALUES (v_text_ch_id, v_bruno, 'Agora posso enviar pela sobrescrita do cargo Moderador!');

  -- Bruno faz soft delete da própria mensagem (chegará como UPDATE no Realtime)
  UPDATE public.messages SET deleted_at = now() WHERE id = v_msg_bruno_id;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'FALHOU: Bruno deveria conseguir fazer soft delete da própria mensagem.';
  END IF;
  RAISE NOTICE 'OK: Hierarquia de cargos, sobrescritas (@everyone -> cargo), pin, proteção de texto e soft delete aprovados.';

  -- ---------------------------------------------------------------------------
  -- TESTE 7: Castigo (timeout) bloqueia envio/reação mantendo leitura
  -- ---------------------------------------------------------------------------
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_alice::text, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_alice::text, true);
  SET LOCAL ROLE authenticated;

  v_until := public.timeout_member(v_server_id, v_bruno, 15);
  IF v_until IS NULL OR v_until <= now() THEN
    RAISE EXCEPTION 'FALHOU: timeout_member não definiu data futura.';
  END IF;

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_bruno::text, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_bruno::text, true);
  SET LOCAL ROLE authenticated;

  -- Continua lendo o canal
  SELECT count(*) INTO v_count FROM public.messages WHERE channel_id = v_text_ch_id;
  IF v_count < 1 THEN
    RAISE EXCEPTION 'FALHOU: Membro em castigo deveria continuar lendo canais visíveis.';
  END IF;

  -- Bloqueado de enviar mensagem
  v_blocked := false;
  BEGIN
    INSERT INTO public.messages (channel_id, author_id, content)
    VALUES (v_text_ch_id, v_bruno, 'Tentando falar em castigo');
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'FALHOU: Membro em castigo conseguiu enviar mensagem.';
  END IF;

  -- Bloqueado de adicionar reação
  v_blocked := false;
  BEGIN
    INSERT INTO public.reactions (message_id, user_id, emoji)
    VALUES (v_msg_alice_id, v_bruno, '🔥');
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'FALHOU: Membro em castigo conseguiu reagir.';
  END IF;
  RAISE NOTICE 'OK: Castigo (timeout) manteve leitura e bloqueou envio de mensagens e reações.';

  -- ---------------------------------------------------------------------------
  -- TESTE 8: Banimento remove acesso e impede reentrada por convite válido
  -- ---------------------------------------------------------------------------
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_alice::text, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_alice::text, true);
  SET LOCAL ROLE authenticated;

  PERFORM public.ban_member(v_server_id, v_bruno, 'Teste de banimento');

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_bruno::text, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_bruno::text, true);
  SET LOCAL ROLE authenticated;

  SELECT count(*) INTO v_count FROM public.messages WHERE channel_id = v_text_ch_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'FALHOU: Usuário banido Bruno ainda consegue ver mensagens do canal.';
  END IF;

  v_blocked := false;
  BEGIN
    PERFORM * FROM public.join_server_by_invite(v_invite_code);
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'FALHOU: Usuário banido Bruno conseguiu reentrar usando convite válido.';
  END IF;
  RAISE NOTICE 'OK: Banimento revogou leitura e bloqueou reentrada por convite válido.';

  -- ---------------------------------------------------------------------------
  -- TESTE 9: Amizades (sem duplicar par) e DMs 1:1 (pair_key idempotente)
  --          + [PROIBIDO] Conta B (Bruno) vendo DM de Alice com Carla
  -- ---------------------------------------------------------------------------
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_alice::text, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_alice::text, true);
  SET LOCAL ROLE authenticated;

  SELECT id INTO v_friendship_id FROM public.send_friend_request('carla_teste');
  IF v_friendship_id IS NULL THEN
    RAISE EXCEPTION 'FALHOU: Alice não conseguiu enviar pedido de amizade para Carla.';
  END IF;

  -- Carla tenta enviar pedido duplicado inverso -> deve falhar; depois aceita
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_carla::text, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_carla::text, true);
  SET LOCAL ROLE authenticated;

  v_blocked := false;
  BEGIN
    PERFORM public.send_friend_request('Alice_Teste');
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'FALHOU: Pedido de amizade inverso duplicado foi permitido.';
  END IF;

  PERFORM public.respond_friend_request(v_friendship_id, 'accept');

  -- Carla abre DM com Alice; Alice abre DM com Carla -> mesmo ID (idempotente)
  v_dm_ac_id := public.get_or_create_dm(v_alice);

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_alice::text, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_alice::text, true);
  SET LOCAL ROLE authenticated;

  v_dm_ac_id_2 := public.get_or_create_dm(v_carla);
  IF v_dm_ac_id IS NULL OR v_dm_ac_id <> v_dm_ac_id_2 THEN
    RAISE EXCEPTION 'FALHOU: get_or_create_dm não reutilizou a mesma DM para o par A-C.';
  END IF;

  INSERT INTO public.messages (dm_channel_id, author_id, content)
  VALUES (v_dm_ac_id, v_alice, 'Segredo entre Alice e Carla')
  RETURNING id INTO v_dm_msg_id;

  -- [PROIBIDO] Bruno tenta ler a DM entre Alice e Carla e tenta enviar mensagem lá
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_bruno::text, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_bruno::text, true);
  SET LOCAL ROLE authenticated;

  SELECT count(*) INTO v_count FROM public.dm_channels WHERE id = v_dm_ac_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'FALHOU: Conta B (Bruno) conseguiu ver dm_channels de Alice com Carla.';
  END IF;

  SELECT count(*) INTO v_count FROM public.messages WHERE dm_channel_id = v_dm_ac_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'FALHOU: Conta B (Bruno) conseguiu ler mensagens da DM de Alice com Carla.';
  END IF;

  v_blocked := false;
  BEGIN
    INSERT INTO public.messages (dm_channel_id, author_id, content)
    VALUES (v_dm_ac_id, v_bruno, 'Entrando de penetra na DM!');
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'FALHOU: Conta B (Bruno) conseguiu inserir mensagem na DM de Alice com Carla.';
  END IF;
  RAISE NOTICE 'OK: Amizades sem duplicidade, DM 1:1 única por par e isolamento total contra Conta B.';

  -- ---------------------------------------------------------------------------
  -- TESTE 10: mark_read e autorização do Storage privado ("attachments")
  -- ---------------------------------------------------------------------------
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_alice::text, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_alice::text, true);
  SET LOCAL ROLE authenticated;

  PERFORM public.mark_read(v_text_ch_id, NULL, v_msg_alice_id);
  PERFORM public.mark_read(NULL, v_dm_ac_id, v_dm_msg_id);

  -- Alice pode ler/subir anexo na DM com Carla e no canal #geral
  v_ok := public.can_access_attachment_object('dm/' || v_dm_ac_id::text || '/abc-foto.png', v_alice, true);
  IF NOT v_ok THEN
    RAISE EXCEPTION 'FALHOU: Alice deveria ter acesso ao anexo da própria DM com Carla.';
  END IF;

  -- Bruno (fora da DM e banido do servidor) NÃO pode acessar nenhum dos dois anexos
  IF public.can_access_attachment_object('dm/' || v_dm_ac_id::text || '/abc-foto.png', v_bruno, false) THEN
    RAISE EXCEPTION 'FALHOU: Bruno não deveria acessar anexo da DM entre Alice e Carla.';
  END IF;
  IF public.can_access_attachment_object('channel/' || v_text_ch_id::text || '/abc-doc.pdf', v_bruno, false) THEN
    RAISE EXCEPTION 'FALHOU: Bruno banido não deveria acessar anexo de #geral.';
  END IF;
  RAISE NOTICE 'OK: mark_read e regras de Storage privado ("attachments") validados.';

  RESET ROLE;
  RAISE NOTICE '================================================================';
  RAISE NOTICE 'OK: TODOS OS 10 BLOCOS DE TESTE RLS PASSARAM SEM ERRO!';
  RAISE NOTICE 'Executando ROLLBACK para deixar o banco 100%% limpo...';
  RAISE NOTICE '================================================================';
END
$$;

ROLLBACK;
