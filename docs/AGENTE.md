# Paradox Mujun | Guia do agente

## Projeto
App de chat para uso pessoal e testes. Nome público: Paradox Mujun (矛盾). Ícone: 盾.
Raiz local: `C:\Users\Kauã\Desktop\MiniCord`. Preserve o nome da pasta.
Código em `src/`, documentação local em `docs/`, SQL em `supabase/sql/` e referências visuais em `referencias/`.
Repositório: https://github.com/QueParadoxo/paradox-mujun (branch `main`).
Site: https://queparadoxo.github.io/paradox-mujun/
Cada push na `main` aciona o workflow `Deploy no GitHub Pages`.
Stack: Vite, React, TypeScript strict, React Router (HashRouter), TanStack Query, Zustand, lucide-react e Vitest.
Backend: Supabase JS v2, Auth com PKCE, Postgres com RLS, Storage e Realtime. Voz com LiveKit prevista no Lote 6.

## Regras permanentes
1. Os SQL 01 a 06 já foram aplicados. Não altere o banco nem esses scripts. Se precisar mudar o esquema, pare e proponha um novo `07_...` com teste para revisão.
2. Nunca leia, mostre ou copie o `.env`, chaves, senhas do banco ou `service_role`. O RLS controla o acesso aos dados. Ocultar um botão só altera a interface.
3. Use as contas `teste.a` e `teste.b` nos testes que exigem login. Credenciais em `C:\Users\Kauã\Desktop\contas-teste.txt`. Nunca exiba as senhas.
4. `docs/` fica no Git, exceto `docs/levantamento.md`. Trate `docs/`, `supabase/` e `referencias/` como somente leitura, salvo pedido explícito.
5. Use os tokens CSS da Proposta D, Obsidiana Nocturne. O destaque padrão é `#7C3AED`. Evite cores literais nos componentes.
6. Rode `npm run lint`, `npm run typecheck`, `npm run test` e `npm run build`. Todos devem passar. Registre erros com `console.error` descritivo e mostre mensagens em português.
7. Faça um commit local descritivo ao fim de cada lote. Só faça push com aprovação explícita para aquele lote.
8. Pare ao fim da tarefa. Informe o que mudou, os arquivos principais, o resultado dos testes e os problemas encontrados.
9. Comece cada trabalho com `git pull` e termine com um commit local. Nunca trabalhe no mesmo lote em dois computadores ao mesmo tempo.

## Configurar em outro computador

1. Instale Node.js 20 ou superior, Git e OpenBot.
2. Na Área de Trabalho, clone o repositório em uma pasta chamada `MiniCord`:
   `git clone https://github.com/QueParadoxo/paradox-mujun.git MiniCord`.
3. Dentro de `MiniCord`, execute `npm ci`.
4. Crie `.env` a partir de `.env.example` e configure as duas variáveis do Supabase: `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
5. Copie `contas-teste.txt` para a Área de Trabalho do outro computador, usando um meio seguro. Não coloque credenciais no Git.
6. Se o nome do usuário do Windows for diferente, ajuste os caminhos deste arquivo para o novo usuário.

Antes de começar cada trabalho, execute `git pull`. Ao terminar, faça um commit local. Nunca trabalhe no mesmo lote em dois computadores ao mesmo tempo. Push continua exigindo aprovação explícita.
## Modo econômico
Comece por este guia e pelo pedido atual. Consulte apenas os trechos necessários de `docs/plano-tecnico.md`, `docs/identidade-visual.md` e dos SQL.
Abra o navegador ou tire prints apenas quando solicitado. Para acompanhar um deploy, consulte o GitHub Actions pelo terminal. Mantenha o relatório final curto.

## Decisões de implementação
- **Criar canal.** Gere o ID no navegador. Faça o insert sem pedir a linha de volta: encadear `.select()` nessa operação pode causar 403 por RLS.
- **Excluir servidor.** Apague o ícone do Storage antes de excluir o servidor. A exclusão do servidor encerra a permissão de apagar o ícone.
- **Destaque da interface.** Reserve o accent para botões, seleção, links, interruptores, foco e reação marcada pelo próprio usuário.
- **Menções.** Usuários, `@everyone`, `@here` e cargos sem cor usam `--mention-text`, `--mention-bg` e `--mention-bg-hover`, definidos por modo e independentes do accent.
- **Cargos.** Use `roles.color` na menção e na etiqueta, com fundo suave (~15%). Etiqueta sem cor usa cinza. O nome do autor segue o cargo mais alto. Ajuste só o tom do texto para contraste ≥ 4,5:1.
- **Mensagem dirigida ao usuário.** Menção direta, global ou a um cargo do usuário usa âmbar fixo: `--mention-highlight-bar` e `--mention-highlight-bg`. Código inline e blocos usam tons neutros.

## Lotes publicados
| Lote | Commits | Entrega |
|---|---|---|
| 0 | `eca7125`, `aa692fc`, `f0b3b2c` | Base e deploy, visual Obsidiana Nocturne e testes no workflow. |
| 1A | `5b9d5e0` | Cadastro, login, perfil com avatar, tema salvo e isolamento entre contas. |
| 1A.1 | `727deb1` | Página inicial pública e fundo da marca no login. |
| 1B-1 | `f19725d`, `b7b50e0` | Servidores, canais, categorias, convites e membros reais. Exclusão do ícone antes do servidor. |
| 1B-1.1 | `1b1a3f9` | Cores de conteúdo independentes do accent no chat, na lista de membros e na prévia de Aparência. |
| 1B-2 | `4ae456a` | Mensagens reais nos canais, paginação, edição, exclusão, respostas, digitação e presença em tempo real. |
| 2 | `8b17981` | Amigos e mensagens diretas reais, presença e atualizações em tempo real. |
| 3 | `f18d090`, `fae2e87`, `4e46e40`, `a230f24`, `6ecda31` | Cargos, permissões e moderação de servidores, correção de permissões ao vivo e testes E2E locais (`npm run test:e2e`). |
| 4 | `367c047` | Reações, anexos, mensagens fixadas, Markdown e menções; testes E2E locais (`npm run test:e2e`). Pendências: após voltar ao servidor, canais podem exigir recarga; menções antigas podem permanecer no banco após edição, pois a política não permite removê-las; sugestões incluem cargos não mencionáveis; imagens de testes anteriores podem permanecer no armazenamento privado, inacessíveis após excluir o servidor. |

## Fila
Aguarde o pedido de cada lote. Ordem prevista:
1. **1B-2**: mensagens reais e Supabase Realtime.
2. **2**: amigos e mensagens diretas.
3. **3**: cargos, permissões e moderação.
4. **4**: reações, anexos, mensagens fixadas, Markdown e menções.
5. **5**: não lidas, notificações e busca rápida com Ctrl+K.
6. **6**: voz com LiveKit.

## Arquivos-chave
- **Auth e perfil:** `src/features/auth/`, `src/features/profile/` e `src/lib/supabase.ts`.
- **Servidores:** `src/features/servers/serverApi.ts` (operações), `serverModel.ts` (modelos) e `MemberList.tsx` (membros). Canais em `src/features/channels/` e convites em `src/features/invites/`.
- **Mensagens:** `src/features/messages/`. `ChatArea.tsx` monta o chat, `MessageItem.tsx` renderiza cada mensagem e `MessageContent.tsx` renderiza os segmentos. Mensagens locais em `localMessages.ts` e exemplos em `src/mocks/data.ts`.
- **Tema:** `src/styles/tokens.css` define a paleta por modo. `src/lib/theme.ts` calcula o accent e o contraste. `src/features/messages/mentionColors.ts` resolve cores de cargo e menções. Prévia em `src/features/settings/sections/AppearanceSection.tsx`.
- **Permissões:** `src/lib/permissions.ts` e `src/features/servers/useServers.ts` orientam a interface. As políticas de acesso estão em `supabase/sql/03_rls.sql`.
