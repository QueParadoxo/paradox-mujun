# Paradox Mujun: testes E2E do Lote 3

Lote 3 APROVADO na revisão. Antes do push, crie testes automáticos de
ponta a ponta (E2E) para ele. Siga as regras do docs\AGENTE.md.

## Ferramenta
- Playwright (@playwright/test como devDependency) + Chromium.
- Testes em tests\e2e\, com script npm "test:e2e".
- NÃO rodar no workflow do GitHub (só local).

## Credenciais
- Ler e-mail e senha de teste.a e teste.b de
  C:\Users\Kauã\Desktop\contas-teste.txt (caminho configurável por
  variável de ambiente).
- NUNCA imprimir, logar, salvar em print/trace/vídeo ou commitar
  senhas. Traces e vídeos desligados nos passos de login.

## Alvo
App local (npm run dev ou npm run preview com o .env existente), com o
mesmo banco do Supabase.

## Cenário (dois contextos de navegador: A = teste.a, B = teste.b)
Preparação: A cria um servidor novo "E2E Lote 3 <data-hora>", gera
convite e B entra por ele. No final, A EXCLUI esse servidor (mesmo se
algum teste falhar), para não deixar lixo.

1. Cargo: A cria "Moderador" (cor verde, mostrar separado) e dá para B.
   Na tela de B, B aparece no grupo "Moderador" sem recarregar.
2. Permissão: A liga "Gerenciar mensagens" no cargo; B consegue apagar
   uma mensagem de A.
3. Canal privado: A cria #secreto e marca "Canal privado"; o canal some
   para B.
4. Castigo: A dá 60 s de castigo em B; B vê o relógio e a barra de
   digitação bloqueada. Depois A remove o castigo e B volta a enviar.
5. Hierarquia: A tira o cargo de B; B não vê ações de moderação em A.
6. Expulsar: A expulsa B; o servidor some para B; B entra de novo pelo
   convite.
7. Banir: A bane B; B não consegue entrar pelo convite (mensagem de
   banido); A desbane em Banimentos; B entra de novo.

## Regras
- Não alterar o banco.
- Esperar por elementos (não por tempo fixo), exceto onde o Realtime
  exigir, sempre com limite claro.
- Se um teste revelar um BUG no app, NÃO corrija sozinho: anote e
  continue os outros.
- Rode a suíte e mostre o resultado de cada um dos 7 itens (passou/
  falhou + motivo) e a lista de bugs encontrados.
- Commit LOCAL dos testes (este arquivo pode ir junto). NÃO faça push.
  PARE.
