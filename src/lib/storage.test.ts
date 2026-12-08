import { describe, expect, it } from 'vitest';
import {
  buildServerImagePath,
  buildUserImagePath,
  isAllowedImageType,
  sanitizeFileName,
  serverImagePathFromPublicUrl,
  userImagePathFromPublicUrl,
  withExtension,
} from './storage';

const USER = '0b7f1e2a-3c4d-4e5f-8a9b-0c1d2e3f4a5b';
const UUID = '9d8c7b6a-5f4e-4d3c-9b2a-1f0e9d8c7b6a';

describe('buildUserImagePath (regra do 04_storage.sql)', () => {
  it('monta users/{userId}/{uuid}-{nome} com exatamente 3 partes', () => {
    const path = buildUserImagePath(USER, 'Foto de Perfil.PNG', UUID);
    expect(path).toBe(`users/${USER}/${UUID}-foto-de-perfil.png`);
    expect(path.split('/')).toHaveLength(3);
  });

  it('remove barras e caminhos do nome (não cria pastas extras)', () => {
    const path = buildUserImagePath(USER, '../../outra/pasta\\avatar.webp', UUID);
    expect(path.split('/')).toHaveLength(3);
    expect(path.endsWith('-avatar.webp')).toBe(true);
  });

  it('tira acentos e caracteres especiais', () => {
    expect(sanitizeFileName('Ação São João (1).JPG')).toBe('acao-sao-joao-1.jpg');
    expect(sanitizeFileName('###.png')).toBe('imagem.png');
    expect(sanitizeFileName('')).toBe('imagem');
  });

  it('recusa userId ou uuid inválidos', () => {
    expect(() => buildUserImagePath('../admin', 'a.png', UUID)).toThrow();
    expect(() => buildUserImagePath(USER, 'a.png', 'nao-e-uuid')).toThrow();
  });

  it('troca a extensão para o formato final', () => {
    expect(withExtension('foto.png', 'image/webp')).toBe('foto.webp');
    expect(withExtension('foto', 'image/jpeg')).toBe('foto.jpg');
  });
});

describe('userImagePathFromPublicUrl', () => {
  const base = 'https://exemplo.supabase.co/storage/v1/object/public/avatars/';

  it('devolve o caminho só se for da pasta do próprio usuário', () => {
    const own = `users/${USER}/${UUID}-avatar.webp`;
    expect(userImagePathFromPublicUrl(base + own, USER)).toBe(own);
    const other = `users/${UUID}/${UUID}-avatar.webp`;
    expect(userImagePathFromPublicUrl(base + other, USER)).toBeNull();
    expect(userImagePathFromPublicUrl('https://outro.site/a.png', USER)).toBeNull();
    expect(userImagePathFromPublicUrl(null, USER)).toBeNull();
  });
});

describe('ícone do servidor', () => {
  const base = 'https://exemplo.supabase.co/storage/v1/object/public/avatars/';

  it('monta servers/{serverId}/{uuid}-{nome} com 3 partes', () => {
    const path = buildServerImagePath(USER, 'Ícone Novo.png', UUID);
    expect(path).toBe(`servers/${USER}/${UUID}-icone-novo.png`);
    expect(path.split('/')).toHaveLength(3);
    expect(() => buildServerImagePath('x', 'a.png', UUID)).toThrow();
  });

  it('só devolve caminho da pasta do mesmo servidor', () => {
    const own = `servers/${USER}/${UUID}-icon.webp`;
    expect(serverImagePathFromPublicUrl(base + own, USER)).toBe(own);
    expect(serverImagePathFromPublicUrl(base + `users/${USER}/${UUID}-a.webp`, USER)).toBeNull();
    expect(serverImagePathFromPublicUrl(base + `servers/${UUID}/${UUID}-a.webp`, USER)).toBeNull();
  });
});

describe('isAllowedImageType', () => {
  it('aceita só os tipos do bucket', () => {
    expect(isAllowedImageType('image/webp')).toBe(true);
    expect(isAllowedImageType('image/svg+xml')).toBe(false);
    expect(isAllowedImageType('application/pdf')).toBe(false);
  });
});
