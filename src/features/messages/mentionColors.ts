import type { CSSProperties } from 'react';
import {
  adjustForBackground,
  hexToRgb,
  MIN_TEXT_RATIO,
  normalizeHex,
  rgbToHex,
  type ThemeMode,
} from '../../lib/theme';
import type { MentionSegment, Role } from '../../types/domain';
import { CURRENT_USER_ID } from '../../mocks/data';

/** Limites conservadores das superfícies do feed, inclusive hover e faixa âmbar. */
const underlay = { dark: '#211B18', oled: '#211B18', light: '#EAE4D7' };

export function roleColors(raw: string | null | undefined, mode: ThemeMode) {
  const ink = raw && normalizeHex(raw);
  if (!ink) return undefined;
  const surface = hexToRgb(underlay[mode]);
  const tint = hexToRgb(ink);
  // A maior opacidade é a do hover da menção (22%). Protege também a etiqueta (15%).
  const mix = (a: number, b: number) => a * 0.78 + b * 0.22;
  const tinted = rgbToHex({
    r: mix(surface.r, tint.r),
    g: mix(surface.g, tint.g),
    b: mix(surface.b, tint.b),
  });
  let text = adjustForBackground(ink, tinted, mode, MIN_TEXT_RATIO).hex;
  text = adjustForBackground(text, underlay[mode], mode, MIN_TEXT_RATIO).hex;
  return { ink, text };
}

export function roleStyle(role: Role | undefined, mode: ThemeMode) {
  const colors = roleColors(role?.color, mode);
  return colors && ({ '--role-ink': colors.ink, '--role-text': colors.text } as CSSProperties);
}

export function mentionStyle(segment: MentionSegment, roles: readonly Role[], mode: ThemeMode) {
  const role =
    segment.type === 'roleMention' ? roles.find((r) => r.id === segment.roleId) : undefined;
  const style = roleStyle(role, mode);
  return (
    style &&
    ({
      ...style,
      '--mention-text': 'var(--role-text)',
      '--mention-bg': 'color-mix(in srgb, var(--role-ink) 15%, transparent)',
      '--mention-bg-hover': 'color-mix(in srgb, var(--role-ink) 22%, transparent)',
    } as CSSProperties)
  );
}

export function mentionsViewer(
  segment: MentionSegment,
  viewerId: string,
  roleIds: readonly string[],
) {
  switch (segment.type) {
    case 'broadcast':
      return true;
    case 'mention':
      return segment.userId === CURRENT_USER_ID || segment.userId === viewerId;
    case 'roleMention':
      return roleIds.includes(segment.roleId);
  }
}
