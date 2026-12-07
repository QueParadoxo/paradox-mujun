# Scripts SQL do Supabase — Paradox Mujun

Esta pasta contém toda a estrutura de banco de dados, funções, RLS, Storage, Realtime, preferências do usuário e testes automatizados do **Paradox Mujun**.

Todos os scripts são **idempotentes** (`IF NOT EXISTS`, `CREATE OR REPLACE`, `DROP POLICY IF EXISTS`) e podem ser executados novamente sem quebrar um projeto existente.

---

## Ordem de Execução (Supabase SQL Editor)

Abra o projeto no painel do Supabase, vá em **SQL Editor → New query** e siga esta ordem:

| Ordem | Arquivo | Status | O que faz |
|---:|---|---|---|
| 1 | `01_schema.sql` | Já aplicado | Cria os 5 enums, as 19 tabelas normalizadas (sem listas JSON), constraints (`username` único case-insensitive, `pair_key` em amizades/DMs, `channel_id XOR dm_channel_id`), índices de paginação e triggers básicos (`updated_at`, criação automática de `profiles` via `raw_user_meta_data`, `last_message_at`). |
| 2 | `02_functions.sql` | Já aplicado | Cria os helpers `SECURITY DEFINER` com `SET search_path = ''` (sem recursão de RLS), o motor de permissões em `bigint`, os triggers de integridade de mensagens/cargos e todas as RPCs transacionais. |
| 3 | `03_rls.sql` | Já aplicado | Ativa `ROW LEVEL SECURITY` em todas as 19 tabelas, revoga permissões padrão de `anon`, `authenticated` e `PUBLIC`, aplica `GRANT` mínimos e cria políticas separadas por operação com `WITH CHECK`. |
| 4 | `04_storage.sql` | Já aplicado | Cria os buckets `avatars` (público, 2 MB) e `attachments` (privado, 5 MB) e configura as políticas em `storage.objects` para URLs assinadas e upload autorizado. |
| 5 | `05_realtime.sql` | Já aplicado | Configura `REPLICA IDENTITY FULL` onde necessário (`reactions`, `member_roles`, `server_members`) e adiciona as tabelas à publicação `supabase_realtime`. |
| — | `99_testes_rls.sql` | Teste de `01` → `05` | Bateria de 10 blocos de testes de RLS dentro de `BEGIN ... ROLLBACK` (útil em `psql` / revisão local; no SQL Editor do Supabase não exibe `NOTICE`). |
| **6** | **`06_preferencias.sql`** | **Próximo a rodar** | Cria a tabela privada `public.user_settings` (`theme_mode`, `accent_color`, `sounds_muted`), liga ao trigger `set_updated_at()`, ativa RLS (só `SELECT`/`INSERT`/`UPDATE` do próprio `auth.uid()`, sem `DELETE`, sem `anon`) e concede `GRANT` explícito apenas para `authenticated`. |
| **7** | **`98_testes_preferencias.sql`** | **Teste do `06`** | Roda 7 testes em subtransação com rollback automático (não deixa dados no banco) e **termina com um `SELECT` que mostra uma tabela visível direto no SQL Editor** com cada teste e status `OK`. |

---

## Como interpretar o resultado dos testes

### `98_testes_preferencias.sql` (recomendado no SQL Editor do Supabase)
1. Depois de rodar `06_preferencias.sql`, cole `98_testes_preferencias.sql` em uma nova query e clique em **Run**.
2. **Sucesso:** o SQL Editor mostra uma **tabela com 7 linhas** (`ordem | teste | status`) todas marcadas como **`OK`** — cobrindo criação/edição via upsert, rejeição de cor/modo inválidos, bloqueio de `DELETE`, isolamento contra outro usuário e bloqueio de `anon`. Todo dado de teste já foi desfeito automaticamente pelo rollback interno.
3. **Falha:** a execução para com erro vermelho `FALHOU: ...` indicando o teste exato que quebrou (e também desfaz tudo).

### `99_testes_rls.sql` (testes de `01` → `05`)
- Roda dentro de `BEGIN ... ROLLBACK` emitindo `RAISE NOTICE 'OK: ...'` (visíveis em `psql`/logs do Postgres; no SQL Editor do Supabase mostra apenas `Success. No rows returned` quando passa ou `ERROR: FALHOU: ...` se algo quebrar).

---

## Configuração extra no painel do Supabase (antes do Lote 1)

Em **Authentication → URL Configuration**:
- Adicione em **Redirect URLs**:
  - `https://queparadoxo.github.io/paradox-mujun/**`
  - `http://localhost:5173/**`
- Para testes locais rápidos com 2 contas, se não quiser confirmar e-mail a cada conta de teste, você pode desativar temporariamente **Confirm email** em **Authentication → Providers → Email** (opcional).
