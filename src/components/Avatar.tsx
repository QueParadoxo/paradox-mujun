import type { CSSProperties } from 'react';
import type { PresenceStatus, User } from '../types/domain';
import { STATUS_LABEL } from '../mocks/data';

interface Props {
  user: Pick<User, 'initials' | 'avatarStyle' | 'displayName' | 'avatarUrl'>;
  size?: number;
  status?: PresenceStatus;
  /** Token CSS da cor do anel da bolinha (deve ser o fundo onde o avatar está). */
  ringVar?: string;
  className?: string;
  /** Avatares decorativos (ao lado do nome) não precisam ser anunciados. */
  decorative?: boolean;
}

export function Avatar({ user, size = 36, status, ringVar, className, decorative = true }: Props) {
  const style = { '--avatar-size': `${size}px` } as CSSProperties;
  const dotStyle = ringVar ? ({ '--dot-ring': `var(${ringVar})` } as CSSProperties) : undefined;
  const classes = ['avatar', user.avatarStyle === 'neutral' ? 'is-neutral' : '', className ?? '']
    .filter(Boolean)
    .join(' ');

  return (
    <span
      className={classes}
      style={style}
      aria-hidden={decorative || undefined}
      role={decorative ? undefined : 'img'}
      aria-label={
        decorative ? undefined : `${user.displayName}${status ? `, ${STATUS_LABEL[status]}` : ''}`
      }
    >
      {user.avatarUrl ? (
        <img className="avatar-img" src={user.avatarUrl} alt="" loading="lazy" draggable={false} />
      ) : (
        user.initials
      )}
      {status && <span className={`status-dot status-${status}`} style={dotStyle} />}
    </span>
  );
}
