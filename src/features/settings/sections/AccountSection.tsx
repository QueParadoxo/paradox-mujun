import { useState, type FormEvent } from 'react';
import { Avatar } from '../../../components/Avatar';
import {
  PASSWORD_MIN,
  maskEmail,
  validatePassword,
  validatePasswordConfirmation,
} from '../../../lib/validation';
import { updatePassword } from '../../auth/authApi';
import { useAuth } from '../../auth/useAuth';
import { useCurrentUser } from '../../profile/useCurrentUser';

interface Props {
  onEditProfile: () => void;
  onLogout: () => void;
}

/** Minha conta: @usuário, e-mail parcialmente oculto, alterar senha e sair. */
export default function AccountSection({ onEditProfile, onLogout }: Props) {
  const { user } = useAuth();
  const me = useCurrentUser();
  const email = user?.email ?? '';
  const [revealed, setRevealed] = useState(false);
  const [changing, setChanging] = useState(false);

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
            <div className="account-val">{revealed ? email : maskEmail(email)}</div>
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
        {changing ? (
          <ChangePasswordForm onDone={() => setChanging(false)} />
        ) : (
          <div className="button-row">
            <button type="button" className="btn btn-primary" onClick={() => setChanging(true)}>
              Alterar senha
            </button>
            <button type="button" className="btn btn-danger" onClick={onLogout}>
              Sair da conta
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

function ChangePasswordForm({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const problem =
      validatePassword(password) ?? validatePasswordConfirmation(password, confirmation);
    if (problem) return setError(problem);
    setBusy(true);
    setError(null);
    const result = await updatePassword(password);
    setBusy(false);
    if (!result.ok) return setError(result.error);
    setSuccess(true);
    setPassword('');
    setConfirmation('');
  };

  if (success) {
    return (
      <div className="password-done">
        <p className="form-ok" role="status">
          Senha alterada com sucesso.
        </p>
        <button type="button" className="btn" onClick={onDone}>
          Fechar
        </button>
      </div>
    );
  }

  return (
    <form className="password-form" onSubmit={onSubmit} noValidate>
      <div className="field">
        <label htmlFor="acc-new-password">Nova senha</label>
        <input
          id="acc-new-password"
          type="password"
          autoComplete="new-password"
          placeholder={`Mínimo de ${PASSWORD_MIN} caracteres`}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      <div className="field">
        <label htmlFor="acc-confirm-password">Repita a nova senha</label>
        <input
          id="acc-confirm-password"
          type="password"
          autoComplete="new-password"
          value={confirmation}
          onChange={(e) => setConfirmation(e.target.value)}
        />
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="button-row">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Salvando…' : 'Salvar nova senha'}
        </button>
        <button type="button" className="btn" onClick={onDone} disabled={busy}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
