import { describe, expect, it } from 'vitest';
import { NETWORK_ERROR_MESSAGE, friendlyAuthError, friendlyDataError } from './errors';

describe('mensagens de erro amigáveis', () => {
  it('traduz erros de login e cadastro', () => {
    expect(friendlyAuthError({ code: 'invalid_credentials', status: 400 })).toBe(
      'E-mail ou senha incorretos.',
    );
    expect(friendlyAuthError({ code: 'user_already_exists', status: 422 })).toMatch(
      /já está cadastrado/,
    );
    expect(
      friendlyAuthError({ code: 'unexpected_failure', message: 'Database error saving new user' }),
    ).toMatch(/@usuário/);
  });

  it('reconhece falta de conexão ou projeto pausado', () => {
    expect(friendlyAuthError({ name: 'AuthRetryableFetchError', status: 0 })).toBe(
      NETWORK_ERROR_MESSAGE,
    );
    expect(friendlyDataError({ message: 'TypeError: Failed to fetch' })).toBe(
      NETWORK_ERROR_MESSAGE,
    );
  });

  it('traduz códigos do Postgres', () => {
    expect(friendlyDataError({ code: '42501' })).toMatch(/permissão/);
    expect(friendlyDataError({ code: '23505' })).toMatch(/já existente/);
  });

  it('repassa a mensagem das nossas funções SQL (RAISE EXCEPTION)', () => {
    expect(friendlyDataError({ code: 'P0001', message: 'Este convite expirou.' })).toBe(
      'Este convite expirou.',
    );
    expect(friendlyDataError({ code: 'P0001', message: '' })).toMatch(/Algo deu errado/);
  });
});
