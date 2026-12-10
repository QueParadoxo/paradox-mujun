# Paradox Mujun: Lote 4 (reações, anexos, fixar, markdown e menções)

Comece com git pull. Siga o docs\AGENTE.md (inclusive o modo econômico).
Leia SÓ:
- supabase\sql\01_schema.sql: reactions, attachments, message_mentions,
  colunas is_pinned/pinned_by/pinned_at e mentions_everyone de messages;
- supabase\sql\02_functions.sql: triggers de messages (pin, mentions,
  update) e can_access_attachment_object;
- supabase\sql\03_rls.sql e 04_storage.sql: políticas de reactions,
  attachments, message_mentions e do bucket "attachments";
- supabase\sql\05_realtime.sql: veja se reactions e attachments estão
  no Realtime;
- docs\plano-tecnico.md: seções 3.9 (mensagens) e 8 (storage);
- o código de mensagens (useChannelMessages.ts, ChannelChat.tsx,
  MessageItem.tsx, MessageContent.tsx), que serve canais E DMs.
Não altere o banco. Se algo não estiver no Realtime, use Broadcast no
canal da conversa (como no canal privado do Lote 3).

## 1. Barra de ações da mensagem (hover) e menu de clique direito
- Hover: 3 reações rápidas, adicionar reação, responder, editar (só
  as próprias) e "mais".
- Menu: Adicionar reação, Responder, Editar, Fixar/Desafixar (com
  PIN_MESSAGES), Copiar texto, Copiar link da mensagem e Excluir (vermelho).

## 2. Reações
- Clique adiciona/remove a SUA reação (toggle); contador agregado por
  emoji; a sua reação marcada com o accent (regra do AGENTE.md).
- Tooltip com quem reagiu (até ~10 nomes).
- Seletor de emoji próprio e leve (Unicode, com busca e categorias,
  "usados recentemente" salvo em mujun:{userId}:...). Evite biblioteca
  pesada; se usar uma, carregue sob demanda.
- Respeitar ADD_REACTIONS, castigo e bloqueio em DM (erro em português).
- Ao vivo para todos (Realtime ou Broadcast).

## 3. Anexos
- Botão +, arrastar e soltar, e colar (Ctrl+V) imagens/arquivos.
- Prévia antes de enviar (remover item, até 10 arquivos por mensagem).
- Limite 5 MB por arquivo; imagens comprimidas no navegador antes.
- Upload no bucket privado "attachments" com o caminho EXATO do
  04_storage.sql ({channel|dm}/{id}/{uuid}-{nome}, nome sanitizado),
  registro em attachments e exibição por URL assinada (renovar ao
  expirar).
- Imagens: miniatura no chat + visualizador em tela cheia (Esc fecha).
  Outros arquivos: cartão com ícone, nome, tamanho e baixar.
- Respeitar ATTACH_FILES. Ao excluir a mensagem (soft delete), os
  anexos deixam de aparecer.

## 4. Mensagens fixadas
- Fixar/desafixar com PIN_MESSAGES (DM: os dois podem).
- Ícone de alfinete no cabeçalho com popover das fixadas (autor, data,
  texto) e botão "Ir" que rola até a mensagem (usa a busca de páginas
  antigas que já existe).

## 5. Markdown seguro
- Negrito, itálico, sublinhado, tachado, `código`, bloco de código com
  destaque de sintaxe leve, > citação, listas, links clicáveis (abrir
  em nova aba com rel="noopener noreferrer") e ||spoiler|| (bloco que
  revela ao clicar).
- NADA de HTML cru: sem XSS. Teste com conteúdo malicioso.
- Manter as cores fixas de menção/código do Lote 1B-1.1.

## 6. Menções
- Autocompletar ao digitar @ (membros do servidor ou participantes da
  DM, cargos mencionáveis e @everyone/@here só para quem tem
  MENTION_EVERYONE), com setas/Enter/Tab.
- Gravar em message_mentions (usuários e cargos) e mentions_everyone,
  respeitando o que o banco valida.
- Destaque âmbar da mensagem que menciona você (já existe) funcionando
  com menções reais.

## 7. Testes
- Unitários: agregação de reações, sanitização do nome do arquivo e
  caminho do Storage, parser de markdown (incluindo tentativas de XSS
  e spoiler) e extração de menções.
- E2E (docs\prompts\lote3-e2e.md tem o padrão): adicione cenários
  8) A reage e B vê a reação ao vivo; 9) A envia uma imagem e B vê;
  10) A fixa uma mensagem e B a vê no popover; 11) A menciona B e a
  mensagem aparece destacada para B. Rode TODOS (1 a 11).
- Corrija seletores do teste quando necessário; só acuse bug do app se
  o elemento existir e a ação falhar.

Lint, typecheck, test, test:e2e e build passando. Commit LOCAL, sem
push. Relatório curto (itens 1-11 dos E2E + problemas). PARE.
