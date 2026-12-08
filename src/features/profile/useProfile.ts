import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { userImagePathFromPublicUrl } from '../../lib/storage';
import type { ProfileRow, ProfileUpdate } from '../../types/database';
import { useUserId } from '../auth/useAuth';
import {
  fetchProfile,
  removeProfileImage,
  updateProfile,
  uploadProfileImage,
  type ProfileImageKind,
} from './profileApi';

export const profileKeys = {
  me: (userId: string | null) => ['profile', 'me', userId] as const,
};

/** Perfil do usuário logado (`public.profiles`). */
export function useMyProfile() {
  const userId = useUserId();
  return useQuery({
    queryKey: profileKeys.me(userId),
    queryFn: () => fetchProfile(userId as string),
    enabled: userId !== null,
    staleTime: 5 * 60_000,
  });
}

export function useUpdateMyProfile() {
  const userId = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: ProfileUpdate) => {
      if (!userId) throw new Error('Sem sessão.');
      return updateProfile(userId, patch);
    },
    onSuccess: (row) => queryClient.setQueryData<ProfileRow>(profileKeys.me(row.id), row),
  });
}

const FIELD: Record<ProfileImageKind, 'avatar_url' | 'banner_url'> = {
  avatar: 'avatar_url',
  banner: 'banner_url',
};

/**
 * Envia avatar/banner, grava a URL no profile e apaga a imagem anterior.
 * `file = null` remove a imagem atual.
 */
export function useProfileImage(kind: ProfileImageKind) {
  const userId = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      file,
      previousUrl,
    }: {
      file: File | null;
      previousUrl: string | null;
    }) => {
      if (!userId) throw new Error('Sem sessão.');
      const uploaded = file ? await uploadProfileImage(userId, file, kind) : null;
      let row: ProfileRow;
      try {
        row = await updateProfile(userId, { [FIELD[kind]]: uploaded?.publicUrl ?? null });
      } catch (error) {
        if (uploaded) await removeProfileImage(uploaded.path);
        throw error;
      }
      const oldPath = userImagePathFromPublicUrl(previousUrl, userId);
      if (oldPath && oldPath !== uploaded?.path) await removeProfileImage(oldPath);
      return row;
    },
    onSuccess: (row) => queryClient.setQueryData<ProfileRow>(profileKeys.me(row.id), row),
  });
}
