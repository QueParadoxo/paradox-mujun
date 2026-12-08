import { FriendlyError, friendlyDataError, logSupabaseError } from '../../lib/errors';
import {
  AVATARS_BUCKET,
  AVATAR_LIMITS,
  BANNER_LIMITS,
  buildUserImagePath,
  prepareImageForUpload,
} from '../../lib/storage';
import { getSupabase } from '../../lib/supabase';
import type { ProfileRow, ProfileUpdate } from '../../types/database';

const PROFILE_COLUMNS =
  'id, username, display_name, avatar_url, banner_url, accent_color, bio, status_preference, custom_status_text, custom_status_emoji, created_at, updated_at';

export async function fetchProfile(userId: string): Promise<ProfileRow> {
  const { data, error } = await getSupabase()
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .eq('id', userId)
    .single();
  if (error) {
    logSupabaseError('profiles.select(me)', error);
    throw new FriendlyError(friendlyDataError(error));
  }
  return data;
}

export async function updateProfile(userId: string, patch: ProfileUpdate): Promise<ProfileRow> {
  const { data, error } = await getSupabase()
    .from('profiles')
    .update(patch)
    .eq('id', userId)
    .select(PROFILE_COLUMNS)
    .single();
  if (error) {
    logSupabaseError('profiles.update(me)', error);
    throw new FriendlyError(friendlyDataError(error));
  }
  return data;
}

export type ProfileImageKind = 'avatar' | 'banner';

/** Comprime no navegador e envia para `avatars/users/{userId}/{uuid}-{nome}`. */
export async function uploadProfileImage(
  userId: string,
  file: File,
  kind: ProfileImageKind,
): Promise<{ path: string; publicUrl: string }> {
  let prepared;
  try {
    prepared = await prepareImageForUpload(file, kind === 'avatar' ? AVATAR_LIMITS : BANNER_LIMITS);
  } catch (error) {
    throw new FriendlyError(
      error instanceof Error && error.message ? error.message : 'Não foi possível ler a imagem.',
    );
  }
  const path = buildUserImagePath(userId, `${kind}-${prepared.name}`, crypto.randomUUID());
  const bucket = getSupabase().storage.from(AVATARS_BUCKET);
  const { error } = await bucket.upload(path, prepared.blob, {
    contentType: prepared.type,
    cacheControl: '31536000',
    upsert: false,
  });
  if (error) {
    logSupabaseError(`storage.avatars.upload(${kind})`, error);
    throw new FriendlyError(friendlyDataError(error));
  }
  return { path, publicUrl: bucket.getPublicUrl(path).data.publicUrl };
}

/** Remove uma imagem antiga do próprio usuário (falha não bloqueia a tela). */
export async function removeProfileImage(path: string): Promise<void> {
  const { error } = await getSupabase().storage.from(AVATARS_BUCKET).remove([path]);
  if (error) logSupabaseError('storage.avatars.remove', error);
}
