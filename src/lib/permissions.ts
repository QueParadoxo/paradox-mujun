/**
 * Bits de permissão — espelho exato do mapa em supabase/sql/02_functions.sql.
 * A interface só usa isto para esconder botões; quem garante é o RLS do banco.
 */
export const Permission = {
  VIEW_CHANNEL: 1,
  SEND_MESSAGES: 2,
  ATTACH_FILES: 4,
  ADD_REACTIONS: 8,
  MENTION_EVERYONE: 16,
  MANAGE_MESSAGES: 32,
  PIN_MESSAGES: 64,
  CREATE_INVITE: 128,
  CONNECT_VOICE: 256,
  SPEAK_VOICE: 512,
  MUTE_MEMBERS: 1024,
  KICK_MEMBERS: 2048,
  BAN_MEMBERS: 4096,
  MODERATE_MEMBERS: 8192,
  MANAGE_CHANNELS: 16384,
  MANAGE_ROLES: 32768,
  MANAGE_SERVER: 65536,
  ADMINISTRATOR: 131072,
} as const;

export type PermissionName = keyof typeof Permission;

/** `mask` vem de `compute_server_permissions` (já considera dono e Administrador). */
export function hasPermission(mask: number, name: PermissionName): boolean {
  const bit = Permission[name];
  // Os bits cabem em 18 posições: operações bit a bit de 32 bits são seguras.
  return (mask & bit) === bit;
}
