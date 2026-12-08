/**
 * Helpers do Storage. Regra do bucket "avatars" (supabase/sql/04_storage.sql):
 * o caminho tem exatamente 3 partes, `users/{user_id}/{uuid}-{nome}`, e só o
 * próprio usuário escreve na pasta dele. Limite de 2 MB e só imagem.
 */

export const AVATARS_BUCKET = 'avatars';
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
/** Tamanho máximo aceito antes de comprimir no navegador. */
export const RAW_IMAGE_MAX_BYTES = 20 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const;
export type AllowedImageType = (typeof ALLOWED_IMAGE_TYPES)[number];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isAllowedImageType(type: string): type is AllowedImageType {
  return (ALLOWED_IMAGE_TYPES as readonly string[]).includes(type);
}

/**
 * Limpa o nome do arquivo: tira acentos e caracteres perigosos (inclusive `/`),
 * mantém a extensão e limita o tamanho.
 */
export function sanitizeFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? '';
  const dot = base.lastIndexOf('.');
  const rawStem = dot > 0 ? base.slice(0, dot) : base;
  const rawExt = dot > 0 ? base.slice(dot + 1) : '';
  const stem =
    rawStem
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, '-')
      .replace(/-{2,}/g, '-')
      .replace(/^[-.]+|[-.]+$/g, '')
      .slice(0, 60)
      .replace(/[-.]+$/g, '') || 'imagem';
  const ext = rawExt
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 8);
  return ext ? `${stem}.${ext}` : stem;
}

/** Troca a extensão para a do formato final (depois da compressão). */
export function withExtension(name: string, type: AllowedImageType): string {
  const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' }[
    type
  ];
  const dot = name.lastIndexOf('.');
  const stem = dot > 0 ? name.slice(0, dot) : name;
  return `${stem}.${ext}`;
}

/** Monta `users/{userId}/{uuid}-{nome}` seguindo exatamente a regra do 04_storage.sql. */
export function buildUserImagePath(userId: string, fileName: string, uuid: string): string {
  if (!UUID_RE.test(userId)) throw new Error('userId inválido para o caminho do Storage.');
  if (!UUID_RE.test(uuid)) throw new Error('uuid inválido para o caminho do Storage.');
  return `users/${userId.toLowerCase()}/${uuid.toLowerCase()}-${sanitizeFileName(fileName)}`;
}

/** Monta `servers/{serverId}/{uuid}-{nome}` (escrita liberada para quem tem MANAGE_SERVER). */
export function buildServerImagePath(serverId: string, fileName: string, uuid: string): string {
  if (!UUID_RE.test(serverId)) throw new Error('serverId inválido para o caminho do Storage.');
  if (!UUID_RE.test(uuid)) throw new Error('uuid inválido para o caminho do Storage.');
  return `servers/${serverId.toLowerCase()}/${uuid.toLowerCase()}-${sanitizeFileName(fileName)}`;
}

function avatarsPathFromPublicUrl(url: string | null, scope: string, ownerId: string) {
  if (!url) return null;
  const marker = `/storage/v1/object/public/${AVATARS_BUCKET}/`;
  const i = url.indexOf(marker);
  if (i < 0) return null;
  let path: string;
  try {
    path = decodeURIComponent(url.slice(i + marker.length).split('?')[0] ?? '');
  } catch {
    return null;
  }
  const parts = path.split('/');
  if (parts.length !== 3 || parts[0] !== scope || parts[1] !== ownerId.toLowerCase()) return null;
  return path;
}

/**
 * Extrai o caminho do objeto a partir da URL pública do bucket "avatars",
 * só se ele estiver na pasta do próprio usuário (para apagar a imagem antiga).
 */
export function userImagePathFromPublicUrl(url: string | null, userId: string): string | null {
  return avatarsPathFromPublicUrl(url, 'users', userId);
}

/** Igual ao anterior, para o ícone na pasta do servidor. */
export function serverImagePathFromPublicUrl(url: string | null, serverId: string): string | null {
  return avatarsPathFromPublicUrl(url, 'servers', serverId);
}

export interface ImageLimits {
  maxWidth: number;
  maxHeight: number;
}

export const AVATAR_LIMITS: ImageLimits = { maxWidth: 512, maxHeight: 512 };
export const BANNER_LIMITS: ImageLimits = { maxWidth: 1500, maxHeight: 600 };

export class ImageValidationError extends Error {}

/**
 * Redimensiona e comprime no navegador (Canvas → WebP, que mantém transparência).
 * GIF fica como está (para não perder a animação) e precisa caber em 2 MB.
 */
export async function prepareImageForUpload(
  file: File,
  limits: ImageLimits,
): Promise<{ blob: Blob; type: AllowedImageType; name: string }> {
  if (!isAllowedImageType(file.type)) {
    throw new ImageValidationError('Use uma imagem JPG, PNG, WebP ou GIF.');
  }
  if (file.size > RAW_IMAGE_MAX_BYTES) {
    throw new ImageValidationError('Imagem muito grande. Escolha uma de até 20 MB.');
  }
  const name = sanitizeFileName(file.name);

  if (file.type === 'image/gif') {
    if (file.size > AVATAR_MAX_BYTES) {
      throw new ImageValidationError('GIFs precisam ter até 2 MB.');
    }
    return { blob: file, type: 'image/gif', name: withExtension(name, 'image/gif') };
  }

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, limits.maxWidth / bitmap.width, limits.maxHeight / bitmap.height);
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new ImageValidationError('Seu navegador não conseguiu processar a imagem.');
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  for (const quality of [0.86, 0.72, 0.58]) {
    const blob = await canvasToBlob(canvas, 'image/webp', quality);
    if (blob && blob.type === 'image/webp' && blob.size <= AVATAR_MAX_BYTES) {
      return { blob, type: 'image/webp', name: withExtension(name, 'image/webp') };
    }
  }
  const jpeg = await canvasToBlob(canvas, 'image/jpeg', 0.8);
  if (jpeg && jpeg.size <= AVATAR_MAX_BYTES) {
    return { blob: jpeg, type: 'image/jpeg', name: withExtension(name, 'image/jpeg') };
  }
  throw new ImageValidationError('Não foi possível deixar a imagem com até 2 MB.');
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
}
