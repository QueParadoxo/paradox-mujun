import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { PASSWORD_MIN, validatePassword, validatePasswordConfirmation } from '../../lib/validation';
import { updatePassword } from './authApi';
import { AuthCard, FormNotice } from './AuthCard';
import { useAuth } from './useAuth';

/**
 * `#/reset-password`: aberta pelo link do e-mail (`?auth=reset`, evento
 * PASSWORD_RECOVERY). Sem sessão, o link é inválido ou expirou.
 */
export default function ResetPasswordPage() {
  const { status, finishRecovery } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (status !== 'signedIn') {
    return (
      <AuthCard tagline="Nova senha">
        <FormNotice tone="error">
          Este link é inválido ou expirou. Peça um novo em “Esqueci minha senha”.
        </FormNotice>
        <Link to="/login" className="btn btn-primary btn-block">
          Ir para o login
        </Link>
      </AuthCard>
    );
  }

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
    finishRecovery();
    navigate('/channels/@me', { replace: true });
  };

  return (
    <AuthCard tagline="Crie uma nova senha">
      <form onSubmit={onSubmit} noValidate>
        <div className="field">
          <label htmlFor="reset-password">Nova senha</label>
          <input
            id="reset-password"
            type="password"
            autoComplete="new-password"
            placeholder={`Mínimo de ${PASSWORD_MIN} caracteres`}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="reset-confirm">Repita a nova senha</label>
          <input
            id="reset-confirm"
            type="password"
            autoComplete="new-password"
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
          />
        </div>
        {error && <FormNotice tone="error">{error}</FormNotice>}
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Salvando…' : 'Salvar nova senha'}
        </button>
      </form>
    </AuthCard>
  );
}
