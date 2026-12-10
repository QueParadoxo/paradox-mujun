import { Avatar } from '../../components/Avatar';
import type { PresenceStatus, User } from '../../types/domain';
import type { ReactNode } from 'react';
export function ProfileCard({
  user,
  status,
  onClose,
  onMessage,
  children,
}: {
  user: User;
  status: PresenceStatus;
  onClose: () => void;
  onMessage: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="social-overlay" role="presentation" onClick={onClose}>
      <section
        className="social-card"
        role="dialog"
        aria-modal="true"
        aria-label={`Perfil de ${user.displayName}`}
        onClick={(e) => e.stopPropagation()}
      >
        <Avatar user={user} size={48} status={status} />
        <h2>{user.displayName}</h2>
        <p>@{user.username}</p>
        {user.customStatus && <p>{user.customStatus}</p>}
        {children}
        <div>
          <button type="button" className="btn btn-primary" onClick={onMessage}>
            Mensagem
          </button>{' '}
          <button type="button" className="btn" onClick={onClose}>
            Fechar
          </button>
        </div>
      </section>
    </div>
  );
}
