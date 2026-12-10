# Paradox Mujun: Lote 4.1 (correções das pendências do Lote 4)

Comece com git pull. Siga o docs\AGENTE.md (inclusive o modo econômico).
Não altere o banco nem os .sql.

## 1. Canais ausentes ao voltar por convite
- Depois de join_server_by_invite (e quando chegar no Realtime um
  INSERT em server_members do próprio usuário), atualizar NA HORA a
  lista de servidores, canais, categorias e permissões daquele
  servidor, sem precisar recarregar.
- Remova do E2E o "recarregar a página" que foi colocado como
  contorno, para o teste provar a correção.

## 2. Cargos no autocompletar de @
- Leia em supabase\sql\02_functions.sql a regra que valida menções de
  cargo (trigger de messages/mentions) e em 01_schema.sql se roles tem
  alguma coluna de "mencionável".
- Faça a sugestão seguir EXATAMENTE a regra do banco: se só quem tem
  MENTION_EVERYONE pode mencionar cargos, mostrar cargos (e
  @everyone/@here) apenas para quem tem essa permissão; nunca sugerir
  o @everyone como cargo comum. Teste unitário dessa regra.

## 3. Lixo de teste no Storage
- No E2E, antes de excluir o servidor temporário, apagar os anexos
  enviados durante o teste (bucket attachments), com a conta que tem
  permissão. Garanta isso também quando um teste falha (afterAll).
- Liste num arquivo docs\pendencias-storage.md os caminhos de objetos
  órfãos de execuções anteriores que o app não consegue mais apagar,
  para eu remover pelo painel do Supabase. Não use service_role.

## 4. Aviso do Node 20 nas Actions
- Atualize o .github\workflows\deploy.yml para versões atuais das
  actions e Node 22 LTS, sem mudar o que o workflow faz.

## Testes
Lint, typecheck, test, test:e2e (os 11) e build passando. Commit LOCAL,
sem push. Relatório curto. PARE.
