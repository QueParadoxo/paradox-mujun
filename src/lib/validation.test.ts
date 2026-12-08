import { describe, expect, it } from 'vitest';
import {
  maskEmail,
  validateDisplayName,
  validateEmail,
  validatePassword,
  validatePasswordConfirmation,
  validateUsername,
} from './validation';

describe('validateUsername', () => {
  it('aceita letras, números, ponto e sublinhado entre 3 e 32 caracteres', () => {
    for (const ok of ['abc', 'Teste.A', 'user_01', 'a.b_c', 'x'.repeat(32), '  ana  ']) {
      expect(validateUsername(ok)).toBeNull();
    }
  });

  it('recusa vazio, curto e longo', () => {
    expect(validateUsername('')).toMatch(/Escolha/);
    expect(validateUsername('ab')).toMatch(/pelo menos 3/);
    expect(validateUsername('x'.repeat(33))).toMatch(/no máximo 32/);
  });

  it('recusa acentos, espaços, hífen e símbolos', () => {
    for (const bad of ['joão', 'ana clara', 'ana-clara', '@ana', 'ana!', 'ç_ç_ç']) {
      expect(validateUsername(bad)).toMatch(/letras sem acento/);
    }
  });
});

describe('validatePassword', () => {
  it('exige pelo menos 8 caracteres', () => {
    expect(validatePassword('')).toMatch(/Digite/);
    expect(validatePassword('1234567')).toMatch(/pelo menos 8/);
    expect(validatePassword('12345678')).toBeNull();
    expect(validatePassword('Senha-Forte#2026')).toBeNull();
  });

  it('recusa senha só com espaços', () => {
    expect(validatePassword('         ')).toMatch(/espaços/);
  });

  it('confere a repetição', () => {
    expect(validatePasswordConfirmation('abcdefgh', '')).toMatch(/Repita/);
    expect(validatePasswordConfirmation('abcdefgh', 'abcdefgi')).toMatch(/não são iguais/);
    expect(validatePasswordConfirmation('abcdefgh', 'abcdefgh')).toBeNull();
  });
});

describe('outros campos', () => {
  it('valida e-mail', () => {
    expect(validateEmail('teste.a@example.com')).toBeNull();
    expect(validateEmail('sem-arroba')).toMatch(/válido/);
    expect(validateEmail(' ')).toMatch(/Digite/);
  });

  it('nome de exibição: opcional no cadastro, até 40 caracteres', () => {
    expect(validateDisplayName('')).toBeNull();
    expect(validateDisplayName('', { required: true })).toMatch(/vazio/);
    expect(validateDisplayName('x'.repeat(41))).toMatch(/no máximo 40/);
  });

  it('oculta parte do e-mail', () => {
    expect(maskEmail('teste.a@example.com')).toBe('te•••@example.com');
    expect(maskEmail('a@b.co')).toBe('a•••@b.co');
  });
});
