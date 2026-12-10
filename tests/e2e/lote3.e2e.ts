import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';

type Login = { email: string; password: string };
const app = 'http://127.0.0.1:4179/paradox-mujun/';
const serverName = `E2E Lote 3 ${new Date().toISOString().replace(/[:.]/g, '-')}`;
let contextA: BrowserContext;
let contextB: BrowserContext;
let a: Page;
let b: Page;
let memberA = '';
let memberB = '';
let inviteHash = '';
let created = false;
let currentStage = '';
let diagnosticsReady = false;
let diagnosticScenario = 0;
const diagnosticDir = process.env.E2E_DIAGNOSTIC
  ? mkdtempSync(join(tmpdir(), 'minicord-e2e-'))
  : '';
const scenarios: { title: string; run: () => Promise<void> }[] = [];
function scenario(title: string, run: () => Promise<void>) {
  scenarios.push({ title, run });
}

function credentials(): [Login, Login] {
  const path = process.env.E2E_CREDENTIALS_FILE || join(homedir(), 'Desktop', 'contas-teste.txt');
  const lines = readFileSync(path, 'utf8').split(/\r?\n/);
  const emails = lines
    .filter((line) => /^\s*e-?mail\s*[:=]/i.test(line))
    .map((line) => line.replace(/^\s*e-?mail\s*[:=]\s*/i, '').trim());
  const passwords = lines
    .filter((line) => /^\s*senha\s*[:=]/i.test(line))
    .map((line) =>
      line
        .replace(/^\s*senha\s*[:=]\s*/i, '')
        .replace(/\s*\([^)]*\).*$/, '')
        .trim(),
    );
  if (
    emails.length !== 2 ||
    passwords.length !== 2 ||
    !emails[0] ||
    !emails[1] ||
    !passwords[0] ||
    !passwords[1]
  )
    throw new Error('Credenciais de teste não encontradas ou em formato inesperado.');
  return [
    { email: emails[0], password: passwords[0] },
    { email: emails[1], password: passwords[1] },
  ];
}

async function stage(name: string, work: () => Promise<void>) {
  currentStage = name;
  try {
    await work();
  } catch (error) {
    if (diagnosticDir && diagnosticsReady) {
      for (const [name, page] of [
        ['a', a],
        ['b', b],
      ] as const) {
        if (!page || page.url().includes('#/login')) continue;
        await page
          .screenshot({
            path: join(diagnosticDir, `${diagnosticScenario}-${name}.png`),
            mask: [page.locator('input[type="password"]')],
          })
          .catch(() => undefined);
        const content = await page.content().catch(() => '');
        const summary = content
          .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
          .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
          .replace(/\svalue=(?:"[^"]*"|'[^']*')/gi, ' value="[REMOVIDO]"')
          .replace(
            /<textarea\b([^>]*)>[\s\S]*?<\/textarea>/gi,
            '<textarea$1>[REMOVIDO]</textarea>',
          );
        writeFileSync(join(diagnosticDir, `${diagnosticScenario}-${name}.html`), summary);
      }
      writeFileSync(
        join(diagnosticDir, `${diagnosticScenario}-etapa.txt`),
        `${currentStage}\n${error instanceof Error ? error.message : ''}`,
      );
      process.stdout.write(`CENARIO ${diagnosticScenario}: diagnostico em ${diagnosticDir}\n`);
    }
    throw new Error(`ETAPA: ${currentStage}`, { cause: error });
  }
}

async function signIn(page: Page, login: Login, account: string) {
  await stage(`acesso ${account} abrir login`, async () => {
    await page.goto(`${app}#/login`);
  });
  await stage(`acesso ${account} preencher email`, async () => {
    await page.getByLabel('E-mail').fill(login.email);
  });
  await stage(`acesso ${account} preencher senha`, async () => {
    await page.getByLabel('Senha').fill(login.password);
  });
  await stage(`acesso ${account} enviar login`, async () => {
    const button = page.getByRole('button', { name: 'Entrar no Paradox Mujun' });
    try {
      await button.click({ timeout: 10000 });
    } catch {
      const exists = await button.count();
      const disabled = exists > 0 ? await button.first().isDisabled() : false;
      process.stdout.write(
        `ACESSO ${account}: botão ${exists ? (disabled ? 'desativado' : 'presente') : 'ausente'}.\n`,
      );
      throw new Error('Envio indisponível.');
    }
  });
  currentStage = `acesso ${account} confirmar login`;
  try {
    await expect(page.getByRole('navigation', { name: 'Servidores' })).toBeVisible({
      timeout: 30000,
    });
  } catch {
    const alert =
      (
        await page
          .getByRole('alert')
          .first()
          .textContent({ timeout: 1000 })
          .catch(() => '')
      )?.toLowerCase() ?? '';
    const reason = alert.includes('incorret')
      ? 'credenciais recusadas'
      : alert.includes('conex')
        ? 'falha de conexão'
        : alert
          ? 'erro exibido no login'
          : 'login sem resposta';
    process.stdout.write(`ACESSO ${account}: ${reason}.\n`);
    throw new Error('Acesso não concluído.');
  }
}

async function settings(section: 'Cargos' | 'Membros' | 'Banimentos') {
  const dialog = a.getByRole('dialog', { name: `Configurações de ${serverName}` });
  if (!(await dialog.isVisible())) {
    await a.getByRole('button', { name: 'Configurações do servidor' }).first().click();
    await expect(dialog).toBeVisible();
  }
  await dialog.getByRole('button', { name: section, exact: true }).click();
  return dialog;
}

async function closeSettings() {
  const close = a.getByRole('button', { name: 'Fechar configurações', exact: true });
  if (await close.isVisible()) await close.click();
}

async function memberCard() {
  const dialog = await settings('Membros');
  await dialog.getByLabel('Buscar membros').fill(memberB);
  const card = dialog
    .locator('section.settings-card')
    .filter({ has: a.getByText(memberB, { exact: true }) });
  await expect(card).toBeVisible();
  return card;
}

async function joinInvite() {
  const url = `${app}${inviteHash}`;
  if (b.url() === url) await b.reload();
  else await b.goto(url);
  await b.getByRole('button', { name: 'Entrar no servidor' }).click();
  await expect(b.getByRole('link', { name: serverName, exact: true })).toBeVisible({
    timeout: 30000,
  });
  await b.getByRole('link', { name: serverName, exact: true }).click();
  await b.reload();
  await expect(b.getByRole('link', { name: 'geral', exact: true })).toBeVisible({ timeout: 30000 });
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(120000);
  let logins: [Login, Login];
  await stage('ler contas de teste', async () => {
    logins = credentials();
    contextA = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      recordVideo: undefined,
    });
    contextB = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      recordVideo: undefined,
    });
    a = await contextA.newPage();
    b = await contextB.newPage();
    a.on('dialog', (dialog) => void dialog.accept());
  });
  await stage('autenticar conta A', () => signIn(a, logins[0], 'A'));
  await stage('autenticar conta B', () => signIn(b, logins[1], 'B'));
  await stage('criar servidor', async () => {
    for (const page of [a, b]) {
      await expect(page.locator('.user-card-glow .user-name')).not.toHaveText(
        /^(Carregando…|\s*)$/,
      );
    }
    memberA = (await a.locator('.user-card-glow .user-name').textContent())?.trim() ?? '';
    memberB = (await b.locator('.user-card-glow .user-name').textContent())?.trim() ?? '';
    if (!memberA || !memberB || memberA === memberB) throw new Error('Perfis não identificados.');
    await a
      .getByRole('button', { name: 'Adicionar servidor: criar ou entrar com convite' })
      .click();
    const dialog = a.getByRole('dialog', { name: 'Criar servidor' });
    await dialog.getByLabel('Nome do servidor').fill(serverName);
    await dialog.getByRole('button', { name: 'Criar servidor', exact: true }).click();
    created = true;
    process.stdout.write(`LIMPEZA: servidor criado ${serverName}.\n`);
    await expect(a.getByRole('link', { name: serverName, exact: true })).toBeVisible({
      timeout: 30000,
    });
    await expect(a).toHaveURL(/#\/channels\//);
  });
  await stage('criar convite e entrar', async () => {
    currentStage = 'abrir convite';
    await a.getByRole('button', { name: 'Convidar pessoas', exact: true }).first().click();
    const dialog = a.getByRole('dialog', { name: `Convidar pessoas para ${serverName}` });
    currentStage = 'gerar convite';
    await dialog.getByRole('button', { name: 'Gerar link' }).click();
    await expect(dialog.getByLabel('Link do convite')).not.toBeEmpty();
    inviteHash = new URL(await dialog.getByLabel('Link do convite').inputValue()).hash;
    currentStage = 'fechar convite';
    await dialog.getByRole('button', { name: 'Fechar', exact: true }).last().click();
    currentStage = 'entrar com convite';
    await joinInvite();
    diagnosticsReady = true;
  });
});

test.afterAll(async () => {
  test.setTimeout(90000);
  if (created && a) {
    let serverDeleted = false;
    let attachmentCleanupFailed = false;
    try {
      try {
        const images = a.locator('img[alt="e2e.png"]');
        const sources = await images.evaluateAll((nodes) =>
          nodes.map((node) => node.getAttribute('src') ?? ''),
        );
        const paths = sources.flatMap((source) => {
          try {
            const pathname = new URL(source).pathname;
            const marker = '/object/sign/attachments/';
            const index = pathname.indexOf(marker);
            return index < 0 ? [] : [decodeURIComponent(pathname.slice(index + marker.length))];
          } catch {
            return [];
          }
        });
        if (paths.length) {
          const failed = await a.evaluate(async (items) => {
            const modulePath = '/paradox-mujun/src/lib/supabase.ts';
            const { getSupabase } = await import(/* @vite-ignore */ modulePath);
            const { data, error } = await getSupabase().storage.from('attachments').remove(items);
            return Boolean(error) || data.length !== items.length;
          }, paths);
          if (failed) attachmentCleanupFailed = true;
        }
      } catch {
        attachmentCleanupFailed = true;
      }
      if (attachmentCleanupFailed)
        process.stdout.write('LIMPEZA FALHOU: não foi possível excluir arquivo de teste.\n');
      currentStage = 'limpeza abrir servidor';
      await a.goto(`${app}#/channels/@me`);
      await a.getByRole('link', { name: serverName, exact: true }).click({ timeout: 30000 });
      currentStage = 'limpeza abrir menu';
      await a.getByRole('button', { name: `Menu do servidor ${serverName}` }).click();
      currentStage = 'limpeza selecionar exclusao';
      await a.getByRole('menuitem', { name: 'Excluir servidor' }).click();
      const dialog = a.getByRole('dialog', { name: `Excluir ${serverName}` });
      currentStage = 'limpeza confirmar';
      await dialog.getByLabel(/Para confirmar/).fill(serverName);
      await dialog.getByRole('button', { name: 'Excluir servidor' }).click();
      await expect(a.getByRole('link', { name: serverName, exact: true })).toHaveCount(0, {
        timeout: 30000,
      });
      serverDeleted = true;
      process.stdout.write('LIMPEZA: servidor temporário excluído.\n');
      if (attachmentCleanupFailed) throw new Error('ETAPA: limpeza dos arquivos');
    } catch {
      if (!serverDeleted)
        process.stdout.write(
          `LIMPEZA FALHOU: servidor temporário ${serverName} pode precisar de exclusão manual. Etapa: ${currentStage}.\n`,
        );
      throw new Error(serverDeleted ? 'ETAPA: limpeza dos arquivos' : 'ETAPA: limpeza do servidor');
    } finally {
      await contextB?.close();
      await contextA?.close();
    }
  } else {
    await contextB?.close();
    await contextA?.close();
  }
});

scenario('1. Cargo e grupo ao vivo', async () => {
  await stage('criar cargo', async () => {
    const dialog = await settings('Cargos');
    await dialog.getByRole('button', { name: 'Criar cargo' }).click();
    await dialog.getByRole('button', { name: 'Novo cargo', exact: true }).click();
    const editor = dialog.locator('form.server-role-editor');
    await editor.getByLabel('Nome', { exact: true }).fill('Moderador');
    await editor.getByLabel('Cor', { exact: true }).fill('#2ecc71');
    await editor.getByLabel('Mostrar separado na lista de membros').check();
    await editor.getByRole('button', { name: 'Salvar' }).click();
    await expect(dialog.getByRole('button', { name: 'Moderador', exact: true })).toBeVisible();
  });
  await stage('atribuir cargo', async () => {
    const card = await memberCard();
    await card.locator('summary').filter({ hasText: 'Cargos' }).click();
    await card.getByLabel('Moderador').click();
    await expect(card.getByLabel('Moderador')).toBeChecked();
  });
  await stage('grupo ao vivo', async () => {
    await expect(
      b.getByRole('region', { name: /^Moderador/ }).getByText(memberB, { exact: true }),
    ).toBeVisible({ timeout: 25000 });
  });
});

scenario('2. Permissão para apagar mensagens', async () => {
  await stage('conceder gerenciar mensagens', async () => {
    const dialog = await settings('Cargos');
    await dialog.getByRole('button', { name: 'Moderador', exact: true }).click();
    const editor = dialog.locator('form.server-role-editor');
    await editor.getByLabel(/Gerenciar mensagens/).check();
    await editor.getByRole('button', { name: 'Salvar' }).click();
    await closeSettings();
  });
  await stage('enviar e apagar mensagem', async () => {
    const message = `Mensagem E2E ${Date.now()}`;
    await a.locator('.composer input:not([type=file])').fill(message);
    await a.getByRole('button', { name: 'Enviar mensagem' }).click();
    const row = b.locator('article.msg').filter({ hasText: message });
    await expect(row).toBeVisible({ timeout: 25000 });
    await row.hover();
    await expect(row.getByRole('button', { name: 'Apagar' })).toBeVisible({ timeout: 25000 });
    await row.getByRole('button', { name: 'Apagar' }).click();
    await expect(a.locator('article.msg').filter({ hasText: message })).toHaveCount(0, {
      timeout: 25000,
    });
  });
});

scenario('3. Canal privado', async () => {
  await stage('criar canal secreto', async () => {
    await closeSettings();
    await a.getByRole('button', { name: `Menu do servidor ${serverName}` }).click();
    await a.getByRole('menuitem', { name: 'Criar canal' }).click();
    const dialog = a.getByRole('dialog', { name: 'Criar canal' });
    await dialog.getByLabel('Nome do canal').fill('secreto');
    await dialog.getByRole('button', { name: 'Criar canal' }).click();
    await expect(a.getByRole('link', { name: 'secreto', exact: true })).toBeVisible();
    await b.reload();
    await expect(b.getByRole('link', { name: 'secreto', exact: true })).toBeVisible({
      timeout: 25000,
    });
    await b.getByRole('link', { name: 'secreto', exact: true }).click();
  });
  await stage('restringir canal', async () => {
    await a.getByRole('button', { name: 'Editar canal secreto' }).click();
    const dialog = a.getByRole('dialog', { name: 'Editar #secreto' });
    await dialog.getByRole('tab', { name: 'Permissões' }).click();
    await dialog.getByRole('button', { name: 'Canal privado' }).click();
    await expect(dialog.getByRole('button', { name: '@everyone' })).toBeVisible();
    await dialog.getByRole('button', { name: '@everyone' }).click();
    await expect(
      dialog.getByRole('group', { name: 'Ver canais' }).getByRole('button', { name: 'Negar' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(b.getByRole('link', { name: 'secreto', exact: true })).toHaveCount(0, {
      timeout: 30000,
    });
    await expect(b.getByRole('alert')).toContainText('Você não tem mais acesso a este canal.');
    await expect(b.getByRole('link', { name: 'geral', exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });
});

scenario('4. Castigo e remoção', async () => {
  await stage('aplicar castigo', async () => {
    await a.keyboard.press('Escape');
    const card = await memberCard();
    await card.getByLabel('Castigo').selectOption('1');
    try {
      await expect(b.locator('[aria-label="Membro em castigo"]').first()).toBeVisible({
        timeout: 25000,
      });
      await expect(b.locator('.composer input:not([type=file])')).toBeDisabled({ timeout: 25000 });
    } finally {
      await card.getByLabel('Castigo').selectOption('remove');
    }
    await expect(b.locator('.composer input:not([type=file])')).toBeEnabled({ timeout: 25000 });
    const message = `Retorno E2E ${Date.now()}`;
    await b.locator('.composer input:not([type=file])').fill(message);
    await b.getByRole('button', { name: 'Enviar mensagem' }).click();
    await expect(b.locator('article.msg').filter({ hasText: message })).toBeVisible();
  });
});

scenario('5. Hierarquia', async () => {
  await stage('remover cargo de B', async () => {
    const card = await memberCard();
    const summary = card.locator('summary').filter({ hasText: 'Cargos' });
    if (!(await card.getByLabel('Moderador').isVisible())) await summary.click();
    if (await card.getByLabel('Moderador').isChecked()) await card.getByLabel('Moderador').click();
    await expect(card.getByLabel('Moderador')).not.toBeChecked();
  });
  await stage('verificar hierarquia', async () => {
    await b.getByRole('button', { name: `Abrir perfil de ${memberA}` }).click();
    const profile = b.getByRole('dialog', { name: `Perfil de ${memberA}` });
    await expect(profile).toBeVisible();
    await expect(profile.getByText('Cargos', { exact: true })).toHaveCount(0);
    await expect(profile.getByText('Castigo', { exact: false })).toHaveCount(0);
    await expect(profile.getByRole('button', { name: /Expulsar|Banir/ })).toHaveCount(0);
    await profile.getByRole('button', { name: 'Fechar' }).click();
  });
});

scenario('6. Expulsão e retorno pelo convite', async () => {
  await stage('expulsar membro', async () => {
    const card = await memberCard();
    await card.getByRole('button', { name: 'Expulsar' }).click();
    await expect(b.getByRole('link', { name: serverName, exact: true })).toHaveCount(0, {
      timeout: 40000,
    });
  });
  await stage('retornar apos expulsao', joinInvite);
});

scenario('7. Banimento e desbanimento', async () => {
  await stage('banir membro', async () => {
    const card = await memberCard();
    await card.getByRole('button', { name: 'Banir' }).click();
    await expect(b.getByRole('link', { name: serverName, exact: true })).toHaveCount(0, {
      timeout: 40000,
    });
    await b.goto(`${app}${inviteHash}`);
    await expect(b.getByRole('alert')).toContainText(/banid/i, { timeout: 25000 });
    await expect(b.getByRole('button', { name: 'Entrar no servidor' })).toHaveCount(0);
  });
  await stage('desbanir e retornar', async () => {
    const dialog = await settings('Banimentos');
    const ban = dialog.locator('section.settings-card').filter({ hasText: memberB });
    await ban.getByRole('button', { name: 'Desbanir' }).click();
    await expect(ban).toHaveCount(0);
    await joinInvite();
  });
});

scenario('8. Reação ao vivo', async () => {
  await stage('reagir a mensagem', async () => {
    await closeSettings();
    await a.getByRole('link', { name: 'geral', exact: true }).click();
    await expect(a.getByRole('heading', { name: 'geral', exact: true })).toBeVisible();
    const content = `Reacao E2E ${Date.now()}`;
    await a.locator('.composer input:not([type=file])').fill(content);
    await a.getByRole('button', { name: 'Enviar mensagem' }).click();
    const rowA = a.locator('article.msg').filter({ hasText: content });
    const rowB = b.locator('article.msg').filter({ hasText: content });
    await expect(rowB).toBeVisible({ timeout: 25000 });
    await rowA.hover();
    await rowA.getByRole('button', { name: 'Reagir com 👍' }).click();
    await expect(rowB.locator('.reaction')).toContainText('👍 1', { timeout: 25000 });
  });
});

scenario('9. Imagem em tempo real', async () => {
  await stage('enviar imagem', async () => {
    const input = a.locator('input[type=file]');
    await input.setInputFiles({
      name: 'e2e.png',
      mimeType: 'image/png',
      buffer: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lXsAAAAASUVORK5CYII=',
        'base64',
      ),
    });
    const content = `Imagem E2E ${Date.now()}`;
    await a.locator('.composer input:not([type=file])').fill(content);
    await a.getByRole('button', { name: 'Enviar mensagem' }).click();
    const row = b.locator('article.msg').filter({ hasText: content });
    await expect(row.getByRole('img', { name: 'e2e.png' })).toBeVisible({ timeout: 30000 });
  });
});

scenario('10. Mensagem fixada', async () => {
  await stage('fixar e verificar', async () => {
    const content = `Fixada E2E ${Date.now()}`;
    await a.locator('.composer input:not([type=file])').fill(content);
    await a.getByRole('button', { name: 'Enviar mensagem' }).click();
    const row = a.locator('article.msg').filter({ hasText: content });
    await row.hover();
    await row.getByRole('button', { name: 'Mais' }).click();
    await row.getByRole('menuitem', { name: 'Fixar', exact: true }).click();
    await b.getByRole('button', { name: 'Mensagens fixadas' }).click();
    await expect(
      b.getByRole('dialog', { name: 'Mensagens fixadas' }).getByText(content),
    ).toBeVisible({ timeout: 25000 });
    await b
      .getByRole('dialog', { name: 'Mensagens fixadas' })
      .getByRole('button', { name: 'Fechar' })
      .click();
  });
});

scenario('11. Menção destacada', async () => {
  await stage('mencionar membro', async () => {
    const marker = `Mencao E2E ${Date.now()}`;
    await a.locator('.composer input:not([type=file])').fill(`${marker} @`);
    await a
      .getByRole('listbox', { name: 'Menções' })
      .getByRole('option')
      .filter({ hasText: memberB })
      .click();
    await a.getByRole('button', { name: 'Enviar mensagem' }).click();
    const row = b.locator('article.msg').filter({ hasText: marker });
    await expect(row).toHaveClass(/is-mentioned/, { timeout: 25000 });
  });
});

test('Onze cenários dos Lotes 3 e 4', async () => {
  test.setTimeout(600000);
  let failures = 0;
  for (const [index, item] of scenarios.entries()) {
    if (process.env.E2E_UNTIL && index + 1 > Number(process.env.E2E_UNTIL)) break;
    if (process.env.E2E_ONLY && Number(process.env.E2E_ONLY) !== index + 1) continue;
    diagnosticScenario = index + 1;
    try {
      await item.run();
      process.stdout.write(`CENARIO ${index + 1}: PASSOU ${item.title}\n`);
    } catch {
      failures += 1;
      process.stdout.write(`CENARIO ${index + 1}: FALHOU ${item.title} | etapa: ${currentStage}\n`);
    } finally {
      const editor = a.getByRole('dialog', { name: 'Editar #secreto' });
      if (await editor.isVisible())
        await editor.getByRole('button', { name: 'Fechar', exact: true }).first().click();
    }
  }
  if (failures) throw new Error('Um ou mais cenários falharam. Consulte as etapas acima.');
});
