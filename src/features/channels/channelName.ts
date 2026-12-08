import type { DbChannelType } from '../../types/database';

export const CHANNEL_NAME_MAX = 64;
export const CATEGORY_NAME_MAX = 64;
export const SERVER_NAME_MIN = 2;
export const SERVER_NAME_MAX = 80;
export const TOPIC_MAX = 500;

/**
 * Canal de texto vira `minusculas-com-hifen` (acentos são mantidos);
 * canal de voz só tem os espaços extras removidos.
 */
export function normalizeChannelName(raw: string, type: DbChannelType): string {
  if (type === 'voice') return raw.replace(/\s+/g, ' ').trim().slice(0, CHANNEL_NAME_MAX);
  return raw
    .toLocaleLowerCase('pt-BR')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\p{L}\p{N}_-]+/gu, '')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, CHANNEL_NAME_MAX);
}

export function validateChannelName(name: string): string | null {
  if (!name) return 'Dê um nome ao canal.';
  if (name.length > CHANNEL_NAME_MAX) return `Use até ${CHANNEL_NAME_MAX} caracteres.`;
  return null;
}

export function validateCategoryName(raw: string): string | null {
  const name = raw.trim();
  if (!name) return 'Dê um nome à categoria.';
  if (name.length > CATEGORY_NAME_MAX) return `Use até ${CATEGORY_NAME_MAX} caracteres.`;
  return null;
}

export function validateServerName(raw: string): string | null {
  const name = raw.trim();
  if (name.length < SERVER_NAME_MIN)
    return `O nome precisa de pelo menos ${SERVER_NAME_MIN} caracteres.`;
  if (name.length > SERVER_NAME_MAX) return `Use até ${SERVER_NAME_MAX} caracteres.`;
  return null;
}
