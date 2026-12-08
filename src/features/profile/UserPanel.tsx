import { Headphones, HeadphoneOff, Mic, MicOff, Settings } from 'lucide-react';
import { useState } from 'react';
import { Avatar } from '../../components/Avatar';
import { CURRENT_USER_ID, STATUS_LABEL, getUser } from '../../mocks/data';
import './UserPanel.css';

interface Props {
  onOpenSettings: (section: 'perfil' | 'aparencia') => void;
}

/** Cartão do usuário no rodapé da sidebar (degradê roxo→fúcsia). */
export function UserPanel({ onOpenSettings }: Props) {
  const me = getUser(CURRENT_USER_ID);
  const [micMuted, setMicMuted] = useState(false);
  const [deafened, setDeafened] = useState(false);

  return (
    <section className="user-card-glow" aria-label="Seu perfil">
      <button
        type="button"
        className="user-info"
        onClick={() => onOpenSettings('perfil')}
        aria-label={`${me.displayName}, ${STATUS_LABEL[me.status]}. Abrir perfil`}
      >
        <Avatar user={me} status={me.status} ringVar="--user-card-dot-border" />
        <span className="user-text">
          <span className="user-name">{me.displayName}</span>
          <span className="user-sub">
            @{me.username} · {STATUS_LABEL[me.status]}
          </span>
        </span>
      </button>
      <div className="user-actions">
        <button
          type="button"
          className={micMuted ? 'icon-btn is-danger' : 'icon-btn'}
          aria-label={micMuted ? 'Ativar microfone' : 'Silenciar microfone'}
          aria-pressed={micMuted}
          title={micMuted ? 'Ativar microfone' : 'Silenciar microfone'}
          onClick={() => setMicMuted((v) => !v)}
        >
          {micMuted ? (
            <MicOff size={16} aria-hidden="true" />
          ) : (
            <Mic size={16} aria-hidden="true" />
          )}
        </button>
        <button
          type="button"
          className={deafened ? 'icon-btn is-danger' : 'icon-btn'}
          aria-label={deafened ? 'Ativar áudio' : 'Desativar áudio'}
          aria-pressed={deafened}
          title={deafened ? 'Ativar áudio' : 'Desativar áudio'}
          onClick={() => setDeafened((v) => !v)}
        >
          {deafened ? (
            <HeadphoneOff size={16} aria-hidden="true" />
          ) : (
            <Headphones size={16} aria-hidden="true" />
          )}
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label="Configurações do usuário"
          title="Configurações do usuário"
          onClick={() => onOpenSettings('aparencia')}
        >
          <Settings size={16} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
