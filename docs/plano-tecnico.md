# Paradox Mujun — Plano Técnico (Etapas 2 e 3)

> **Nome público:** Paradox Mujun *(pasta local interna: `MiniCord`, mantida sem renomear)*  
> **Repositório GitHub:** `QueParadoxo/paradox-mujun`  
> **URL de produção (GitHub Pages):** `https://queparadoxo.github.io/paradox-mujun/`  
> **Base:** [levantamento.md](./levantamento.md) + [identidade-visual.md](./identidade-visual.md) + decisões consolidadas das Etapas 1–3  
> **Ordem dos SQL:** `01` → `05` já aplicados no Supabase (`99_testes_rls.sql` testa `01` → `05`); **`06_preferencias.sql`** é o próximo script a rodar e **`98_testes_preferencias.sql`** é o teste dele.

### Decisões consolidadas aplicadas neste plano
- **Sem Agente de IA:** removidos seção 3.15, tabela `bot_configs`, risco 5.3 e campo `is_bot`.
- **Voz:** **LiveKit Cloud** (plano gratuito) implementada apenas no **Lote 6**, com token de sala gerado por uma **Supabase Edge Function** e lista de participantes em tempo real via **Realtime Presence** (sem tabela `voice_participants`).
- **Roteamento:** `HashRouter`.
- **Limites de mídia:** anexos até **5 MB**; avatares e banners até **2 MB**.
- **Cargos:** pertencem sempre a servidores criados dentro do Paradox Mujun; todo servidor nasce apenas com `@everyone` e o criador como dono com todas as permissões.
- **Identidade visual oficial (APROVADA):** **Proposta D — Obsidiana Nocturne** (especificada em [identidade-visual.md](./identidade-visual.md), prévia em `docs/previas/proposta-d.html`): estética obsidiana (`#000000` no chat, `#060608` rail, `#09090b` canais, `#070709` membros, bordas `1px #16161a`, painel do usuário com brilho roxo→fúcsia, fonte `Inter` + ícones `lucide-react`, símbolo **盾** em ícone de servidor `14px`), 100% em tokens CSS, modos **Escuro** (padrão), **Claro** e **OLED** (sem "tema do dispositivo"), destaque padrão **D2 Violeta (`#7C3AED`, hover `#6D28D9`, texto `#B794FF`)** + D1 Índigo (`#5A52E8`) entre os 8 presets + seletor livre com proteção WCAG AA e preferências gravadas via `upsert` em `public.user_settings`.

---

## 1. Stack e Bibliotecas

| Tecnologia / Biblioteca | Papel no projeto | Motivo da escolha |
|---|---|---|
| **Vite** | Bundler e servidor de desenvolvimento | Build rápido, suporte nativo a `base: '/paradox-mujun/'` para GitHub Pages e HMR instantâneo. |
| **React 19** | Biblioteca de interface | Ecossistema maduro para apps interativos com muitas atualizações em tempo real. |
| **TypeScript (`strict: true`)** | Tipagem estática | Evita erros silenciosos em payloads do Supabase, bitmasks `bigint` e estados de UI complexos. |
| **react-router (`HashRouter`)** | Roteamento SPA | 100% compatível com GitHub Pages sem erro 404 em reload ou links diretos de convite (`/#/invite/:code`). |
| **@supabase/supabase-js (v2)** | Cliente Auth, Postgres, Storage e Realtime | SDK oficial único para sessão, queries/RPCs tipadas, URLs assinadas e canais Realtime. |
| **TanStack Query (React Query)** | Cache de estado servidor | Paginação infinita de mensagens (`useInfiniteQuery`), invalidação previsível, cache isolável no logout e tratamento padronizado de retry/erro. |
| **Zustand** | Estado global de cliente/UI | Leve, sem boilerplate; guarda apenas estado de UI (servidor/canal ativo, gavetas responsivas, rascunhos em memória, estado de presença/digitação e voz), com função `resetAllStores()`. |
| **react-markdown + remark-gfm** | Renderização de Markdown **seguro** | Renderiza negrito, itálico, tachado, código inline, blocos de código, listas e citações **sem HTML cru** (`skipHtml` / sem `rehype-raw`), eliminando risco de XSS. Spoilers (`||texto||`) e menções (`@usuário`, `@cargo`, `@everyone`) são tratados por tokenizer/plugin próprio controlado, validando URLs apenas para `http:` / `https:`. |
| **lucide-react** | Ícones vetoriais | Biblioteca leve, tree-shakeable e com identidade visual neutra/própria (sem copiar ícones do Discord). |
| **livekit-client** *(somente no Lote 6)* | Cliente de voz WebRTC/SFU | Gerencia microfone, mute/deafen, detecção de fala (`ActiveSpeakersChanged`), reconexão e travessia de NAT/TURN via LiveKit Cloud. |
| **ESLint + Prettier** | Qualidade e formatação | Padronização automática de código, captura de hooks/deps incorretos e diffs limpos. |

---

## 2. Estrutura de Pastas por Funcionalidade

```text
MiniCord/
├── .github/
│   └── workflows/
│       └── deploy.yml              # Build Vite + deploy automático no GitHub Pages
├── docs/
│   ├── levantamento.md             # Etapa 1
│   ├── plano-tecnico.md            # Etapa 2/3 (este documento)
│   ├── identidade-visual.md        # Etapa 3 (Proposta D oficial + histórico A/B/C + sistema de temas)
│   └── previas/                    # Prévias HTML estáticas (proposta-d.html oficial + a/b/c)
├── referencias/                    # Prints locais da Etapa 1 (fora do git via .gitignore)
├── supabase/
│   ├── sql/
│   │   ├── README.md
│   │   ├── 01_schema.sql           # [Aplicado]
│   │   ├── 02_functions.sql        # [Aplicado]
│   │   ├── 03_rls.sql              # [Aplicado]
│   │   ├── 04_storage.sql          # [Aplicado]
│   │   ├── 05_realtime.sql         # [Aplicado]
│   │   ├── 06_preferencias.sql     # [Próximo] Preferências privadas (user_settings)
│   │   ├── 98_testes_preferencias.sql # Teste isolado de 06_preferencias.sql
│   │   └── 99_testes_rls.sql       # Teste isolado de 01 a 05
│   └── functions/                  # Adicionado apenas no Lote 6 (livekit-token)
├── public/
├── src/
│   ├── app/                        # App.tsx, router (HashRouter), providers, ErrorBoundary
│   ├── components/                 # Primitivos reutilizáveis (Modal, Popover, ContextMenu, Toast, Avatar)
│   ├── lib/
│   │   ├── supabase.ts             # Instância única do cliente Supabase (PKCE)
│   │   ├── theme.ts                # Tokens dinâmicos, cálculo WCAG AA 4.5:1 e sync/upsert em user_settings
│   │   ├── permissions.ts          # Constantes bigint e cálculo de permissões (espelho exato do SQL)
│   │   ├── storage.ts              # Helpers de caminho, validação de tamanho/MIME e cache de signed URLs
│   │   ├── markdown.tsx            # Parser/renderer seguro (GFM + spoilers + menções, zero HTML cru)
│   │   ├── errors.ts               # Logger console.error padronizado + tradutor para toast amigável
│   │   ├── localStorage.ts         # Wrapper obrigatório com prefixo mujun:{userId}:
│   │   └── audio.ts                # Sons sutis de notificação (Web Audio API, sem assets pesados)
│   ├── types/
│   │   ├── database.ts             # Tipos das tabelas/RPCs do Supabase
│   │   └── domain.ts               # Tipos de domínio da aplicação
│   └── features/
│       ├── auth/                   # Login, cadastro, recuperação de senha, guard e isolamento de sessão
│       ├── profile/                # Cartão popout, editor de perfil, status e status personalizado
│       ├── servers/                # Rail de servidores, criar/editar/excluir, convites, sair
│       ├── channels/               # Sidebar de canais/categorias, CRUD, reordenação, cabeçalho
│       ├── messages/               # Feed paginado, composer, edição, soft delete, citações, fixados, reações, anexos
│       ├── dms/                    # Lista de DMs 1:1, abertura idempotente, painel lateral de perfil
│       ├── friends/                # Abas Online/Todos/Pendentes/Bloqueados, adicionar por @usuário
│       ├── roles/                  # CRUD de cargos, hierarquia, atribuição, sobrescritas por canal, moderação
│       ├── notifications/          # Estados de leitura (read_states), badges de não lidas/menções, modal de notificações
│       ├── navigation/             # Quick Switcher (Ctrl+K) e atalhos de teclado globais
│       └── voice/                  # [Lote 6] Conexão LiveKit, Presence de voz, barra de controles, fallback
├── .env.example
├── .gitignore
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## 3. Variáveis de Ambiente

Apenas **duas variáveis públicas** existem no frontend (nunca `service_role` ou segredos de API):

```env
# .env.example
VITE_SUPABASE_URL=https://seu-projeto.supabase.co
VITE_SUPABASE_ANON_KEY=sua-chave-publica-publishable-ou-anon
```

- O arquivo `.env` local (e `.env.local`) fica listado no `.gitignore`.
- No GitHub Actions (Lote 0), `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` são configurados em **Settings → Secrets and variables → Actions** do repositório `QueParadoxo/paradox-mujun` e injetados somente durante `npm run build`.
- A pasta `referencias/` também deve constar no `.gitignore` para garantir que prints locais nunca sejam enviados ao GitHub.
- No Lote 6, as chaves do LiveKit (`LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`) ficam **exclusivamente** nos **Supabase Edge Function Secrets** (nunca no frontend).

---

## 4. Fluxo de Autenticação

- **Configuração do cliente Supabase (`src/lib/supabase.ts`):** inicializar `createClient` com fluxo **PKCE** para evitar conflito entre o hash de retorno do Supabase (`#access_token=...` do fluxo implícito) e o `HashRouter`:
  ```ts
  auth: {
    flowType: 'pkce',
    detectSessionInUrl: true,
    persistSession: true,
    autoRefreshToken: true,
  }
  ```
- **URLs de retorno (sem hash, via query string):** calcular dinamicamente com `window.location.origin + window.location.pathname + '?auth=reset'` (recuperação de senha) ou `'?auth=confirm'` (confirmação de e-mail).
- **Redirect URLs no Supabase** (**Authentication → URL Configuration**): cadastrar exatamente:
  - `https://queparadoxo.github.io/paradox-mujun/**`
  - `http://localhost:5173/**`

1. **Cadastro (`signUp`):**
   - Formulário solicita `e-mail`, `senha` (mínimo 8 caracteres), `@usuário` (`3–32` caracteres, `[a-zA-Z0-9._]`) e `nome de exibição` opcional.
   - Antes do envio, o frontend valida o formato e consulta a RPC `is_username_available(p_username)` para feedback instantâneo.
   - `supabase.auth.signUp({ email, password, options: { data: { username, display_name }, emailRedirectTo: origin + pathname + '?auth=confirm' } })`.
   - O trigger `on_auth_user_created` no Postgres cria automaticamente o registro em `public.profiles` usando `raw_user_meta_data->>'username'`. A unicidade case-insensitive (`lower(username)`) garante que não existam duplicatas mesmo em corrida simultânea.
2. **Login (`signInWithPassword`):**
   - Autenticação por e-mail + senha, redirecionando para `/#/channels/@me` (Home / Amigos) ou para um convite pendente (`/#/invite/:code`) se o usuário chegou por link de convite.
3. **Logout (`signOut`):**
   - Desconecta voz (se ativa), encerra todos os canais Realtime, limpa stores/cache e redireciona para `/#/login`.
4. **Recuperação de senha e retorno de e-mail (PKCE + `HashRouter`):**
   - Solicitação via `supabase.auth.resetPasswordForEmail(email, { redirectTo: origin + pathname + '?auth=reset' })`.
   - **No boot do app:** o `supabase-js` (`detectSessionInUrl: true` + `flowType: 'pkce'`) troca automaticamente o `?code=` pela sessão. Em seguida, o app lê o parâmetro `?auth=`, limpa a query string da URL com `window.history.replaceState(null, '', window.location.pathname + window.location.hash)` e navega via `HashRouter` para `#/reset-password` (quando `auth=reset`) ou para `#/channels/@me` (quando `auth=confirm`).
   - Escutar também o evento `PASSWORD_RECOVERY` em `onAuthStateChange` para redirecionar/habilitar o formulário de nova senha (`supabase.auth.updateUser({ password })`) na rota `#/reset-password`.

---

## 5. Isolamento Total Entre Contas

Um bug clássico em apps de chat testados com múltiplas contas no mesmo navegador é vazar DMs, rascunhos ou assinaturas Realtime da conta anterior. Para eliminar esse risco:

1. **Guarda em `onAuthStateChange`:** manter `previousUserIdRef` em memória. Sempre que ocorrer `SIGNED_OUT` **ou** `session?.user.id !== previousUserIdRef.current`:
   - Executar `await supabase.removeAllChannels()` para encerrar toda assinatura Postgres Changes, Broadcast e Presence da conta anterior.
   - Desconectar qualquer sala LiveKit ativa (Lote 6).
   - Executar `queryClient.clear()` (TanStack Query) para zerar 100% do cache de mensagens, servidores, amigos e DMs.
   - Executar `resetAllStores()` (Zustand) para limpar estado de UI, rascunhos, seleções e indicadores de digitação/presença.
   - Limpar o cache em memória de URLs assinadas do Storage.
2. **Escopo estrito de `localStorage`:**
   - Nenhuma chave de usuário pode ser salva diretamente sem passar por `src/lib/localStorage.ts`, que exige `userId` e prefixa todas as chaves com `mujun:${userId}:` (ex.: `mujun:${userId}:ui:sidebarWidth`, `mujun:${userId}:theme`).
   - A única exceção sem `userId` é o espelho visual leve `mujun:last-theme` (`{ mode, accent }`, sem nenhum dado pessoal), usado exclusivamente pelo script síncrono no `index.html` para evitar "piscada" antes do React montar.
   - Preferências persistentes (`theme_mode`, `accent_color`, `sounds_muted`) são gravadas em `public.user_settings` via `upsert({ user_id, ... }, { onConflict: 'user_id' })` e sincronizadas ao iniciar sessão.
   - Dados sensíveis (mensagens, tokens customizados, listas de amigos/DMs) **nunca** são gravados em `localStorage`.

---

## 6. Estratégia de Tempo Real (Supabase Realtime)

Para respeitar os limites do plano gratuito do Supabase e manter baixa latência:

| Tipo de evento | Mecanismo Realtime | Canal / Filtro | Observações |
|---|---|---|---|
| **Mensagens novas, edições e exclusões** | `postgres_changes` (`INSERT`, `UPDATE`) | Filtrado **apenas** no destino ativo: `channel_id=eq.{id}` ou `dm_channel_id=eq.{id}` | Exclusão usa **soft delete** (`deleted_at = now()`), chegando como `UPDATE` no Realtime e removendo/ocultando a mensagem da UI sem precisar de `DELETE` sem filtro. |
| **Reações da conversa ativa** | `postgres_changes` (`INSERT`, `DELETE`) | Canal da conversa ativa (com `REPLICA IDENTITY FULL` em `reactions`) | Atualiza contadores no cache do TanStack Query sem refetch completo da página. |
| **Notificações / não lidas / DMs novas / pedidos de amizade** | `postgres_changes` | 1 canal leve por usuário (`user:{userId}`): `read_states` (`user_id=eq.{userId}`), `dm_participants` (`user_id=eq.{userId}`), `friendships` (`requester_id=eq.{userId}` e `addressee_id=eq.{userId}`) + evento leve de `channels` do servidor ativo | Evita abrir dezenas de canais simultâneos. |
| **Estrutura do servidor ativo** | `postgres_changes` | 1 canal por servidor ativo (`server:{serverId}`): `channels`, `categories`, `roles`, `server_members` filtrados por `server_id=eq.{serverId}` | Mantém sidebar, lista de membros e permissões sincronizadas quando cargos/canais mudam ou alguém é expulso/banido/castigado. |
| **"Fulano está digitando..."** | `Broadcast` | Mesmo canal da conversa ativa (`room:{tipo}:{id}`) | **Throttle de 1 evento a cada 3 segundos** no cliente emissor; receptor limpa o indicador após 4,5 s sem novo evento. Nada vai ao banco. |
| **Presença online e estado de voz** | `Presence` | Presença global/servidor (`presence:server:{serverId}` e `presence:dm:{dmId}`) + presença de voz do servidor (`voice:server:{serverId}`) | Mostra online/ausente/DND (respeitando `invisible`, que não faz `track` visível) e lista de participantes nos canais de voz (`channelId`, `muted`, `deafened`, `speaking`), limpando automaticamente ao fechar a aba. |

---

## 7. Modelo de Permissões (`bigint` Bitmask)

As mesmas constantes e a mesma ordem de cálculo existem no SQL (`02_functions.sql`) e em TypeScript (`src/lib/permissions.ts`). Em TypeScript usamos `bigint` (`1n << 0n`) para evitar perda de precisão com operações bitwise de 32 bits do JavaScript.

### 7.1 Tabela de flags de bit

| Bit | Valor (`bigint`) | Constante (SQL / TS) | Descrição | Padrão `@everyone` |
|---:|---:|---|---|---|
| `0` | `1` (`1 << 0`) | `VIEW_CHANNEL` | Ver o canal e ler histórico de mensagens | Sim |
| `1` | `2` (`1 << 1`) | `SEND_MESSAGES` | Enviar mensagens em canais de texto | Sim |
| `2` | `4` (`1 << 2`) | `ATTACH_FILES` | Enviar arquivos e imagens (até 5 MB) | Sim |
| `3` | `8` (`1 << 3`) | `ADD_REACTIONS` | Adicionar reações com emoji | Sim |
| `4` | `16` (`1 << 4`) | `MENTION_EVERYONE` | Usar `@everyone` e mencionar cargos | Não |
| `5` | `32` (`1 << 5`) | `MANAGE_MESSAGES` | Apagar (soft delete) mensagens de outros membros e remover reações | Não |
| `6` | `64` (`1 << 6`) | `PIN_MESSAGES` | Fixar e desafixar mensagens no canal | Não |
| `7` | `128` (`1 << 7`) | `CREATE_INVITE` | Criar links de convite para o servidor | Sim |
| `8` | `256` (`1 << 8`) | `CONNECT_VOICE` | Entrar em canais de voz | Sim |
| `9` | `512` (`1 << 9`) | `SPEAK_VOICE` | Transmitir áudio em canais de voz | Sim |
| `10` | `1024` (`1 << 10`) | `MUTE_MEMBERS` | Silenciar membros em canais de voz (Lote 6) | Não |
| `11` | `2048` (`1 << 11`) | `KICK_MEMBERS` | Expulsar membros de hierarquia inferior | Não |
| `12` | `4096` (`1 << 12`) | `BAN_MEMBERS` | Banir e desbanir membros de hierarquia inferior | Não |
| `13` | `8192` (`1 << 13`) | `MODERATE_MEMBERS` | Aplicar/remover castigo (timeout) em membros inferiores | Não |
| `14` | `16384` (`1 << 14`) | `MANAGE_CHANNELS` | Criar, editar, reordenar e excluir canais, categorias e sobrescritas | Não |
| `15` | `32768` (`1 << 15`) | `MANAGE_ROLES` | Criar, editar, excluir e atribuir cargos abaixo do maior cargo próprio | Não |
| `16` | `65536` (`1 << 16`) | `MANAGE_SERVER` | Editar nome, ícone, banner e notificações padrão do servidor | Não |
| `17` | `131072` (`1 << 17`) | `ADMINISTRATOR` | Concede todas as permissões e ignora sobrescritas de canal | Não |

- **`DEFAULT_EVERYONE_PERMISSIONS`** = `1 | 2 | 4 | 8 | 128 | 256 | 512` = **`911`**
- **`ALL_PERMISSIONS`** = `(1 << 18) - 1` = **`262143`**

### 7.2 Ordem exata de cálculo

1. **Verificação de vínculo e banimento:** se o usuário estiver em `bans` ou não for membro (`server_members`) nem dono (`servers.owner_id`), resultado = **`0`**.
2. **Dono do servidor (`servers.owner_id = userId`):** resultado = **`ALL_PERMISSIONS` (`262143`)**.
3. **Permissões base do servidor (`@everyone` + cargos):**
   - Inicia com `perms = role(@everyone).permissions_bitmask`.
   - Faz `OR` bitwise com `permissions_bitmask` de todos os cargos atribuídos ao membro em `member_roles`.
4. **Administrador:** se `(perms & ADMINISTRATOR) !== 0`, resultado = **`ALL_PERMISSIONS` (`262143`)** (ignora sobrescritas de canal).
5. **Sobrescritas do canal** *(apenas no cálculo por canal)*:
   - **Sobrescrita de `@everyone`** no canal: `perms = (perms & ~deny) | allow`.
   - **Sobrescritas dos cargos do membro** no canal (agregadas com `OR` entre todos os cargos do membro): `perms = (perms & ~rolesDeny) | rolesAllow`.
   - **Sobrescrita específica do membro** (`target_type = 'member'`) no canal: `perms = (perms & ~memberDeny) | memberAllow`.
   - Se `(perms & VIEW_CHANNEL) === 0`, zera as permissões do canal (`0`), pois quem não vê o canal não pode interagir nele.
6. **Castigo (`timed_out_until > now()`) / Ban:**
   - Se o membro estiver em castigo ativo, aplica máscara `perms = perms & VIEW_CHANNEL` (mantém apenas leitura dos canais que já podia ver; bloqueia envio de mensagens, anexos, reações, convites, voz e moderação).
   - Se banido, resultado = **`0`**.

### 7.3 Regra de hierarquia de cargos
- Todo servidor nasce apenas com `@everyone` (`position = 0`, `is_everyone = true`, impossível excluir ou atribuir manualmente).
- Novos cargos recebem `position >= 1`.
- O dono do servidor pode gerenciar qualquer cargo e moderar qualquer membro.
- Quem possui `MANAGE_ROLES` (ou `KICK`/`BAN`/`MODERATE_MEMBERS`) só pode editar/excluir/atribuir cargos com `position < maior_position_do_ator` e só pode moderar membros cujo maior cargo seja estritamente inferior ao seu (e nunca o dono nem a si mesmo).

---

## 8. Storage (Avatares e Anexos)

| Bucket | Visibilidade | Limite por arquivo | Caminhos padronizados | Regras de acesso (`storage.objects`) |
|---|---|---|---|---|
| **`avatars`** | Público | **2 MB** (`2097152` bytes) | `users/{user_id}/{uuid}-{nome}` (avatar/banner pessoal)<br>`servers/{server_id}/{uuid}-{nome}` (ícone/banner de servidor) | `SELECT` público; `INSERT`/`UPDATE`/`DELETE` apenas para o próprio `user_id` na pasta `users/{uid}` ou para quem possui `MANAGE_SERVER` na pasta `servers/{server_id}`. Apenas MIME de imagem (`jpeg`, `png`, `webp`, `gif`). |
| **`attachments`** | **Privado** | **5 MB** (`5242880` bytes) | `channel/{channel_id}/{uuid}-{nome}`<br>`dm/{dm_channel_id}/{uuid}-{nome}` | Acesso **exclusivamente via URL assinada** (`createSignedUrl` com TTL curto, ex.: 15 min, renovada sob demanda). `SELECT` exige `VIEW_CHANNEL` no canal ou ser participante da DM; `INSERT` exige `VIEW_CHANNEL + SEND_MESSAGES + ATTACH_FILES` no canal (sem castigo/ban) ou ser participante da DM sem bloqueio; `DELETE` permitido ao uploader ou `MANAGE_MESSAGES`. |

- O cliente valida tamanho e sanitiza o nome do arquivo antes do upload (removendo acentos/caracteres especiais perigosos e prefixando com `crypto.randomUUID()`).
- Imagens grandes podem ser comprimidas no cliente (Canvas) antes de subir, preservando transparência de PNG/WebP quando aplicável.

---

## 9. Paginação de Mensagens

- **Tamanho da página:** `50` mensagens por requisição, ordenadas por `(created_at DESC, id DESC)` na consulta e invertidas para exibição cronológica na UI.
- **Cursor baseado em timestamp/id** (`created_at < cursor` em vez de `OFFSET`), evitando duplicação ou pulo quando novas mensagens chegam em tempo real.
- **Scroll infinito para cima:** `IntersectionObserver` num sentinela no topo da lista dispara `fetchNextPage()`, preservando a posição vertical de rolagem (`scrollHeight` delta) para a tela não "pular".
- Mensagens com `deleted_at IS NOT NULL` são filtradas na leitura (ou removidas imediatamente do cache quando o evento `UPDATE` com `deleted_at` chega via Realtime).

---

## 10. Tratamento de Erros e Resiliência

1. **Log obrigatório em toda chamada ao Supabase (`src/lib/errors.ts`):**
   - Wrapper `handleSupabaseError(context, error)` executa `console.error('[ParadoxMujun]', { context, code: error.code, message: error.message, details: error.details, hint: error.hint })`.
2. **Toasts amigáveis na UI:**
   - Mapeamento de códigos comuns (`42501` → *"Você não tem permissão para fazer isso."*, `23505` → *"Registro já existente (ex.: @usuário em uso)."*, `PGRST116` → *"Item não encontrado."*, erros de rede → *"Sem conexão com o servidor."*).
3. **Error Boundary global:**
   - Captura falhas inesperadas de renderização React e oferece botão "Recarregar aplicativo" sem expor stack trace bruto para o usuário final.
4. **Banner de "Projeto pausado / sem conexão":**
   - Monitora `navigator.onLine`, falhas consecutivas de health-check/fetch e desconexões prolongadas do Realtime; exibe faixa discreta no topo avisando que o servidor está inacessível ou o projeto gratuito do Supabase pode estar acordando da pausa, com botão "Tentar novamente".

---

## 11. Responsividade

Em telas desktop largas (`>= 1024px`), as 4 colunas ficam visíveis (com lista de membros recolhível). Em telas estreitas (`< 1024px`):
- **Rail de servidores + Sidebar de canais/DMs** viram uma **gaveta deslizante à esquerda** (aberta por botão de menu no cabeçalho do canal ou gesto/backdrop).
- **Lista de membros / Painel de perfil da DM** vira uma **gaveta deslizante à direita** (aberta pelo botão já existente no cabeçalho).
- A **área de chat** ocupa `100%` da largura da viewport, mantendo barra de digitação e cabeçalho fixos.
- Modais adaptam largura para `min(94vw, 440px)` (ou `570px` no `Ctrl+K`) com rolagem interna.

---

## 12. Publicação no GitHub Pages (GitHub Actions)

- **Repositório:** `QueParadoxo/paradox-mujun` (atualmente vazio).
- **URL final:** `https://queparadoxo.github.io/paradox-mujun/`.
- **Configuração do Vite:** `base: '/paradox-mujun/'` em `vite.config.ts`.
- **Workflow `.github/workflows/deploy.yml`** (criado no Lote 0):
  - Dispara em `push` na branch `main` (e `workflow_dispatch` manual).
  - Permissões: `contents: read`, `pages: write`, `id-token: write`.
  - Passos: checkout → setup Node 22 com cache npm → `npm ci` → `npm run lint` + `npm run typecheck` + `npm run build` (com `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` vindos de Secrets/Variables do repositório) → `actions/upload-pages-artifact` (`dist/`) → `actions/deploy-pages`.
- **Configuração manual única no GitHub (Lote 0):** em `QueParadoxo/paradox-mujun → Settings → Pages → Build and deployment → Source`, trocar de **"Deploy from a branch"** para **"GitHub Actions"**.

---

## 13. Plano de Lotes e Critérios de Aceite

Cada lote só é considerado concluído quando **todos** os critérios de aceite passarem em verificação manual.

### Lote 0 — Setup, Tokens de Tema, Skeleton de 4 Colunas e Deploy
- **Escopo:** scaffold Vite + React + TS strict, ESLint/Prettier, `HashRouter`, cliente Supabase (PKCE), Error Boundary, **tokens CSS da identidade oficial (Proposta D — Obsidiana Nocturne, `dark` / `light` / `oled`), motor WCAG AA (`src/lib/theme.ts`), script anti-piscada no `index.html`, logo/favicon `盾` (`14px` squircle)**, layout responsivo vazio das 4 colunas (com gavetas no mobile) e workflow do GitHub Pages.
- **Critérios de aceite:**
  1. `npm run lint`, `npm run typecheck` e `npm run build` passam sem erros.
  2. Push na `main` dispara o GitHub Action e publica em `https://queparadoxo.github.io/paradox-mujun/`.
  3. Recarregar a página em qualquer rota `/#/...` no GitHub Pages não dá 404.
  4. Em tela estreita (`< 768px`), sidebar esquerda e painel direito abrem e fecham como gavetas.
  5. Nenhuma cor fixa fora dos tokens CSS; alternar `data-theme` (`dark`, `light`, `oled`) atualiza toda a casca sem piscada no reload.

### Lote 1 — Autenticação, Configurações do Usuário, Servidores, Canais e Mensagens em Tempo Real
- **Escopo:** cadastro com `@usuário`, login, logout, recuperação de senha (PKCE), isolamento entre contas, **tela completa de Configurações do usuário** (abre pela engrenagem `⚙`, fecha no `X`/`Esc`, responsiva com voltar no celular: **Minha conta**, **Perfil** com avatar/banner até 2 MB e prévia ao vivo do cartão, **Aparência** com 3 quadrados `Escuro`/`Claro`/`OLED`, 8 presets com padrão `#7C3AED` + seletor livre + proteção WCAG AA 4.5:1 + prévia de 2 mensagens aplicadas na hora sem botão salvar, e **Notificações** com interruptor `Silenciar sons` — gravando via `upsert` em `public.user_settings`), status/status personalizado, criação/edição/exclusão de servidor, convites e entrada por convite, categorias/canais de texto/voz (CRUD), envio/edição/soft-delete/citação de mensagens, paginação (50) e Realtime (mensagens + digitando + presença).
- **Critérios de aceite:**
  1. Conta A cadastra com `@usuarioA`; tentativa de cadastrar `@USUARIOA` (mesmo nome em maiúsculas) falha com aviso claro.
  2. Conta A cria servidor → nascem automaticamente `@everyone`, categoria, `#geral` e voz `Geral`, sem erro `42501`.
  3. Conta A envia convite para Conta B (outro navegador); Conta B entra no servidor e troca mensagens em tempo real com Conta A (incluindo edição, soft delete e "está digitando...").
  4. Scroll para cima em canal com >50 mensagens carrega a página anterior sem perder a posição.
  5. Trocar de Conta A para Conta B no mesmo navegador não exibe nenhum dado em cache da Conta A.
  6. Fluxo de recuperação de senha (PKCE + `HashRouter`): solicitar redefinição abre o link com `?auth=reset&code=...`, troca o código pela sessão, limpa a query string com `history.replaceState`, abre `#/reset-password` (com evento `PASSWORD_RECOVERY`) e permite definir nova senha funcionando em `localhost` e no GitHub Pages.
  7. Tela de **Configurações do usuário** (`Minha conta`, `Perfil`, `Aparência`, `Notificações`): abre em tela inteira pela engrenagem `⚙`, fecha com `X`/`Esc`, edita perfil com prévia ao vivo, troca entre `Escuro`/`Claro`/`OLED` e cor de destaque (padrão `#7C3AED`, presets ou seletor livre com WCAG AA `>= 4.5:1`) sem botão de salvar, alterna `Silenciar sons`, persiste via `upsert` em `public.user_settings`, mantém o tema sem piscada ao recarregar e isola preferências entre Conta A e Conta B.

### Lote 2 — Amigos e DMs
- **Escopo:** abas Online/Todos/Pendentes/Bloqueados, adicionar por `@usuário`, aceitar/recusar/cancelar/remover/bloquear, lista de DMs 1:1 com abertura idempotente (`get_or_create_dm`), ocultar DM, painel de perfil do interlocutor e chat em tempo real em DM.
- **Critérios de aceite:**
  1. Pedido duplicado ou cruzado (A→B e B→A) é rejeitado sem duplicar linha.
  2. Abrir DM de A para B e de B para A sempre abre o mesmo `dm_channel_id`.
  3. Bloquear B impede B de enviar novas mensagens na DM com A.
  4. Mensagem nova em DM ocultada reexibe a DM automaticamente na sidebar.

### Lote 3 — Cargos, Permissões e Moderação
- **Escopo:** tela de configurações do servidor, CRUD de cargos com cor/hoist/hierarquia, atribuição a membros, matriz de sobrescritas por canal (Permitir/Herdar/Negar para `@everyone`, cargo e membro), menu de contexto com expulsar, banir/desbanir e castigar (timeout).
- **Critérios de aceite:**
  1. Negar `SEND_MESSAGES` para `@everyone` num canal bloqueia membros comuns (na UI e no banco), mas permitir para um cargo específico libera quem tem o cargo.
  2. Membro com `MANAGE_ROLES` não consegue editar/atribuir cargo acima ou igual ao seu.
  3. Membro em castigo (timeout) consegue ler canais, mas é bloqueado de enviar mensagens e reagir até o castigo acabar.
  4. Membro banido é removido imediatamente e não consegue reentrar mesmo com link de convite válido; após desbanir, volta a poder entrar.

### Lote 4 — Reações, Anexos, Fixar, Markdown e Menções
- **Escopo:** reações com emoji Unicode + seletor próprio em tempo real, upload/drag-drop/colar de anexos até 5 MB no bucket privado `attachments` com URL assinada e lightbox, fixar/desafixar + popover com "Ir", Markdown seguro (incluindo blocos de código e `||spoiler||`) e autocompletar de `@usuário`, `@cargo` e `@everyone`.
- **Critérios de aceite:**
  1. Enviar `<script>alert(1)</script>` ou `[x](javascript:alert(1))` renderiza como texto inofensivo, sem executar nada.
  2. Anexo >5 MB é rejeitado antes do upload; anexo válido abre via URL assinada apenas para membros autorizados do canal/DM.
  3. Reações adicionadas/removidas pela Conta B aparecem em tempo real na Conta A.
  4. Fixar mensagem exibe no popover de fixadas e clicar em "Ir" rola até a mensagem original.

### Lote 5 — Não Lidas, Notificações e `Ctrl+K`
- **Escopo:** `read_states` (`mark_read`), pílula de não lidas, contador de menções, faixa "N mensagens novas desde HH:MM" + "Marcar como lida", modal de configurações de notificação por servidor/canal (`Todas`, `Apenas @menções`, `Nada`, silenciar), sons sutis (com silenciar global e respeito a DND) e Quick Switcher `Ctrl+K` com prefixos `@`, `#`, `!`, `*`.
- **Critérios de aceite:**
  1. Mensagem enviada por B em canal não focado marca o canal como não lido em A; menção `@A` incrementa o contador numérico vermelho.
  2. Abrir o canal e clicar `Marcar como lida` (ou rolar ao fim / `Esc`) zera o contador e persiste após F5.
  3. Com servidor em `Apenas @menções` (ou usuário em `Não perturbe`), mensagem comum não toca som.
  4. `Ctrl+K` filtra servidores, canais e DMs instantaneamente e navega via `↑`/`↓` + `Enter`.

### Lote 6 — Voz (LiveKit Cloud)
- **Escopo:** Supabase Edge Function `livekit-token` (valida JWT + `CONNECT_VOICE` + `SPEAK_VOICE` + ausência de ban/timeout e assina token LiveKit), conexão no canal de voz via `livekit-client`, barra de chamada ativa, mute/deafen, indicador de fala, lista de participantes em tempo real via Realtime Presence, **seção Configurações do usuário → Voz e áudio** funcional (dispositivos de entrada/saída e volumes) e fallback seguro se microfone ou WebRTC falhar.
- **Critérios de aceite:**
  1. Conta A e Conta B entram no mesmo canal de voz, ouvem uma à outra e aparecem na sidebar sob o canal com ícones de mute/deafen e anel de fala em tempo real.
  2. Membro sem `CONNECT_VOICE` ou em castigo recebe `403` da Edge Function ao pedir token.
  3. Negar permissão de microfone no navegador não trava o app: exibe aviso claro e permite permanecer como ouvinte ou sair sem erro.

---

## 14. Roteiro de Testes Manuais (2 Contas em 2 Navegadores)

Executar com **Conta A** (ex.: Brave normal) e **Conta B** (ex.: janela anônima ou Chrome/Edge), além de uma **Conta C** auxiliar para validar isolamento de DM.

### 14.1 Fluxos permitidos (caminho feliz)
1. **Cadastro e perfil:** cadastrar A e B, trocar avatar/banner (`< 2 MB`), definir status personalizado e verificar que o outro navegador vê a mudança.
2. **Servidor e convite:** A cria servidor "Lab Paradox Mujun", confirma `#geral` e voz `Geral`, gera convite com validade de 24h; B entra pelo link `/#/invite/{code}`.
3. **Chat em tempo real:** A e B trocam mensagens, citam uma mensagem, editam, adicionam/removem reações, sobem anexo (`< 5 MB`), fixam mensagem e fazem soft delete; confirmar atualização instantânea nos dois navegadores.
4. **Amigos e DM:** A adiciona B por `@usuário`, B aceita; ambos abrem DM e verificam que estão na mesma conversa única.
5. **Cargos e sobrescritas:** A cria cargo `Mod` com `MANAGE_MESSAGES` e atribui a B; B apaga mensagem de teste de A. A restringe canal privado apenas para `Mod` e confirma que B vê o canal.
6. **Não lidas e `Ctrl+K`:** B menciona `@A` em outro canal → A vê contador de menção, usa `Ctrl+K` para saltar até lá e verifica limpeza do estado de leitura.
7. **Isolamento no mesmo navegador:** no navegador da Conta A, fazer logout e entrar como Conta C → confirmar que nenhum servidor, DM, rascunho ou mensagem da Conta A aparece.
8. **Voz (Lote 6):** A e B entram em `Geral`, testam mute/deafen, indicador de fala e saída limpa (fechar aba remove B da lista em segundos).

### 14.2 Casos de "NÃO deveria conseguir" (segurança e RLS)
1. **Não-membro lendo canal:** Conta C (que nunca entrou no servidor de A) tenta consultar diretamente pelo console/API a tabela `servers`, `channels` ou `messages` usando o `channel_id` do servidor de A → deve retornar **0 linhas** e falhar ao tentar `INSERT` (`42501`).
2. **Membro comum excluindo ou criando canal sem permissão:** Conta B (apenas `@everyone`) tenta excluir `#geral`, criar canal ou alterar nome do servidor via chamada direta ao Supabase → bloqueado por RLS (`42501` / 0 linhas afetadas).
3. **Membro comum forjando autor ou editando texto alheio:** Conta B tenta inserir mensagem com `author_id = id_de_A` ou atualizar `content` de uma mensagem de A → bloqueado por RLS/trigger.
4. **Banido entrando por convite:** A bane B; B tenta abrir o link de convite válido (`/invite/{code}`) e chamar `join_server_by_invite` → erro explícito de banimento; B também perde leitura imediata do servidor e anexos antigos do canal.
5. **Castigado enviando mensagem:** A aplica timeout em B; B ainda consegue ler `#geral`, mas tentar enviar mensagem ou reagir falha no banco (`42501`).
6. **Conta B vendo DM de A com C:** A e C trocam mensagens e um anexo na DM delas; Conta B tenta consultar `dm_channels`, `messages` ou gerar URL assinada de `attachments` usando o `dm_channel_id` de A+C → **0 linhas** / acesso negado.
7. **Escalação de cargo:** A dá `MANAGE_ROLES` ao cargo `Mod` (posição 1) de B e cria cargo `Admin` (posição 2); B tenta atribuir `Admin` a si mesmo ou editar permissões de `Admin` → bloqueado pela regra de hierarquia.
8. **XSS em Markdown:** B envia `<img src=x onerror=alert(1)>` e `[clique](javascript:alert(1))` → nada executa; renderiza como texto seguro.
