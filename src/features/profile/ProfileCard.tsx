import { Avatar } from '../../components/Avatar';
import type { PresenceStatus, User } from '../../types/domain';
export function ProfileCard({
  user,
  status,
  onClose,
  onMessage,
}: {
  user: User;
  status: PresenceStatus;
  onClose: () => void;
  onMessage: () => void;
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
