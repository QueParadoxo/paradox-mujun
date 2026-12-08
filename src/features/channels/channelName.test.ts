import { describe, expect, it } from 'vitest';
import { normalizeChannelName, validateChannelName, validateServerName } from './channelName';

describe('normalizeChannelName', () => {
  it('canal de texto vira minúsculas com hífen', () => {
    expect(normalizeChannelName('  Avisos Gerais  ', 'text')).toBe('avisos-gerais');
    expect(normalizeChannelName('Sugestões!!', 'text')).toBe('sugestões');
    expect(normalizeChannelName('a -- b', 'text')).toBe('a-b');
    expect(normalizeChannelName('---', 'text')).toBe('');
  });

  it('canal de voz mantém maiúsculas e espaços simples', () => {
    expect(normalizeChannelName('  Sala   de Foco ', 'voice')).toBe('Sala de Foco');
  });

  it('corta no limite de 64 caracteres', () => {
    expect(normalizeChannelName('a'.repeat(80), 'text')).toHaveLength(64);
  });
});

describe('validações', () => {
  it('nome de canal vazio é recusado', () => {
    expect(validateChannelName('')).not.toBeNull();
    expect(validateChannelName('geral')).toBeNull();
  });

  it('nome de servidor precisa de 2 a 80 caracteres', () => {
    expect(validateServerName(' a ')).not.toBeNull();
    expect(validateServerName('ab')).toBeNull();
    expect(validateServerName('x'.repeat(81))).not.toBeNull();
  });
});
