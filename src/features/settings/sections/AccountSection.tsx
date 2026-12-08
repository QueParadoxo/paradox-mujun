import { useState } from 'react';
import { Avatar } from '../../../components/Avatar';
import { CURRENT_USER_ID, currentProfile, getUser } from '../../../mocks/data';

interface Props {
  onEditProfile: () => void;
  onLogout: () => void;
}

/** Minha conta — só layout com dados fictícios (Lote 1 liga ao Supabase Auth). */
export function AccountSection({ onEditProfile, onLogout }: Props) {
  const me = getUser(CURRENT_USER_ID);
  const [revealed, setRevealed] = useState(false);

  return (
    <section aria-labelledby="settings-conta">
      <h2 className="settings-title" id="settings-conta" tabIndex={-1}>
        Minha conta
      </h2>
      <p className="settings-desc">Dados de acesso e segurança da sua conta no Paradox Mujun.</p>

      <div className="settings-card">
        <div className="account-head">
          <Avatar user={me} size={52} status={me.status} ringVar="--bg-elevated" />
          <div>
            <div className="account-head-name">{me.displayName}</div>
            <div className="account-head-handle">@{me.username}</div>
          </div>
          <button type="button" className="btn" onClick={onEditProfile}>
            Editar perfil
          </button>
        </div>

        <div className="account-row">
          <div>
            <div className="account-label">@Usuário</div>
            <div className="account-val">@{me.username}</div>
          </div>
        </div>

        <div className="account-row">
          <div>
            <div className="account-label">E-mail</div>
            <div className="account-val">
              {revealed ? currentProfile.email : currentProfile.maskedEmail}
            </div>
          </div>
          <button
            type="button"
            className="btn"
            aria-pressed={revealed}
            onClick={() => setRevealed((v) => !v)}
          >
            {revealed ? 'Ocultar' : 'Revelar'}
          </button>
        </div>
      </div>

      <div className="settings-card">
        <div className="settings-card-title">Senha e Sessão</div>
        <div className="button-row">
          <button type="button" className="btn btn-primary" title="Disponível no Lote 1">
            Alterar senha
          </button>
          <button type="button" className="btn btn-danger" onClick={onLogout}>
            Sair da conta
          </button>
        </div>
      </div>
    </section>
  );
}
