import { describe, expect, it } from 'vitest';
import { buildInviteUrl, extractInviteCode } from './inviteCode';

describe('extractInviteCode', () => {
  it('aceita só o código', () => {
    expect(extractInviteCode('ab12cd34')).toBe('ab12cd34');
    expect(extractInviteCode('  ab12cd34  ')).toBe('ab12cd34');
    expect(extractInviteCode('Clube_Dev-2026')).toBe('Clube_Dev-2026');
  });

  it('aceita o link completo do site', () => {
    expect(extractInviteCode('https://queparadoxo.github.io/paradox-mujun/#/invite/ab12cd34')).toBe(
      'ab12cd34',
    );
  });

  it('aceita o link local e pedaços do link', () => {
    expect(extractInviteCode('http://localhost:5173/paradox-mujun/#/invite/ab12cd34')).toBe(
      'ab12cd34',
    );
    expect(extractInviteCode('#/invite/ab12cd34')).toBe('ab12cd34');
    expect(extractInviteCode('/invite/ab12cd34')).toBe('ab12cd34');
    expect(extractInviteCode('invite/ab12cd34')).toBe('ab12cd34');
  });

  it('ignora barra final, query e espaços', () => {
    expect(extractInviteCode('https://x.dev/#/invite/ab12cd34/')).toBe('ab12cd34');
    expect(extractInviteCode('https://x.dev/#/invite/ab12cd34?ref=chat')).toBe('ab12cd34');
  });

  it('recusa entradas sem código válido', () => {
    expect(extractInviteCode('')).toBeNull();
    expect(extractInviteCode('   ')).toBeNull();
    expect(extractInviteCode('abc')).toBeNull(); // curto demais
    expect(extractInviteCode('a'.repeat(25))).toBeNull(); // longo demais
    expect(extractInviteCode('código inválido!')).toBeNull();
    expect(extractInviteCode('https://queparadoxo.github.io/paradox-mujun/#/login')).toBeNull();
    expect(extractInviteCode('https://x.dev/#/invite/')).toBeNull();
    expect(extractInviteCode('https://x.dev/#/invite/ab<script>')).toBeNull();
    expect(extractInviteCode('https://x.dev/#/invite/%E0%A4%A')).toBeNull();
  });
});

describe('buildInviteUrl', () => {
  it('monta o link público com HashRouter', () => {
    expect(buildInviteUrl('ab12cd34')).toBe(
      'https://queparadoxo.github.io/paradox-mujun/#/invite/ab12cd34',
    );
  });

  it('aceita outra base com ou sem barra final', () => {
    expect(buildInviteUrl('ab12cd34', 'http://localhost:5173/paradox-mujun')).toBe(
      'http://localhost:5173/paradox-mujun/#/invite/ab12cd34',
    );
  });

  it('volta a ser lido por extractInviteCode', () => {
    expect(extractInviteCode(buildInviteUrl('xY_9-abc'))).toBe('xY_9-abc');
  });
});
