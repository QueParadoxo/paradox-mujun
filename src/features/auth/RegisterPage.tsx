import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import {
  DISPLAY_NAME_MAX,
  PASSWORD_MIN,
  USERNAME_MAX,
  validateDisplayName,
  validateEmail,
  validatePassword,
  validateUsername,
} from '../../lib/validation';
import { checkUsernameAvailable, signUpWithEmail } from './authApi';
import { AuthCard, FormNotice } from './AuthCard';
import { useUsernameAvailability, type UsernameCheck } from './useUsernameAvailability';

type Field = 'email' | 'password' | 'username' | 'displayName';

/** Cadastro: e-mail, senha, @usuário (checado ao digitar) e nome de exibição. */
export default function RegisterPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const usernameCheck = useUsernameAvailability(username);

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const next: Partial<Record<Field, string>> = {};
    const emailError = validateEmail(email);
    const passwordError = validatePassword(password);
    const usernameError = validateUsername(username);
    const nameError = validateDisplayName(displayName);
    if (emailError) next.email = emailError;
    if (passwordError) next.password = passwordError;
    if (usernameError) next.username = usernameError;
    if (nameError) next.displayName = nameError;
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length > 0) return;

    setBusy(true);
    // Confere de novo na hora de enviar (o debounce pode não ter terminado).
    const available = await checkUsernameAvailable(username);
    if (!available.ok) {
      setFormError(available.error);
      setBusy(false);
      return;
    }
    if (!available.data) {
      setErrors({ username: 'Esse @usuário já está em uso. Escolha outro.' });
      setBusy(false);
      return;
    }

    const result = await signUpWithEmail({ email, password, username, displayName });
    if (!result.ok) {
      setFormError(result.error);
      setBusy(false);
      return;
    }
    if (!result.data.hasSession) {
      setNotice('Conta criada! Confirme pelo link enviado para o seu e-mail e depois entre.');
      setBusy(false);
    }
    // Com sessão, o AuthProvider muda o estado e a rota leva para o app.
  };

  const usernameMessage = errors.username ?? usernameHint(usernameCheck);
  const usernameTone =
    errors.username || usernameCheck.state === 'taken' || usernameCheck.state === 'invalid'
      ? 'error'
      : usernameCheck.state === 'available'
        ? 'ok'
        : 'muted';

  return (
    <AuthCard tagline="Crie sua conta">
      <form onSubmit={onSubmit} noValidate>
        <div className="field">
          <label htmlFor="reg-email">E-mail</label>
          <input
            id="reg-email"
            type="email"
            autoComplete="email"
            placeholder="voce@exemplo.com"
            value={email}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'reg-email-msg' : undefined}
            onChange={(e) => setEmail(e.target.value)}
          />
          {errors.email && (
            <p className="field-msg is-error" id="reg-email-msg">
              {errors.email}
            </p>
          )}
        </div>

        <div className="field">
          <label htmlFor="reg-username">@Usuário</label>
          <div className="input-prefix">
            <span aria-hidden="true">@</span>
            <input
              id="reg-username"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={USERNAME_MAX}
              placeholder="seu.usuario"
              value={username}
              aria-invalid={usernameTone === 'error'}
              aria-describedby="reg-username-msg"
              onChange={(e) => setUsername(e.target.value)}
            />
          </div>
          <p className={`field-msg is-${usernameTone}`} id="reg-username-msg" aria-live="polite">
            {usernameMessage}
          </p>
        </div>

        <div className="field">
          <label htmlFor="reg-display">
            Nome de exibição <span className="label-optional">(opcional)</span>
          </label>
          <input
            id="reg-display"
            type="text"
            autoComplete="nickname"
            maxLength={DISPLAY_NAME_MAX}
            placeholder="Como os outros vão ver você"
            value={displayName}
            aria-invalid={Boolean(errors.displayName)}
            onChange={(e) => setDisplayName(e.target.value)}
          />
          {errors.displayName && <p className="field-msg is-error">{errors.displayName}</p>}
        </div>

        <div className="field">
          <label htmlFor="reg-password">Senha</label>
          <input
            id="reg-password"
            type="password"
            autoComplete="new-password"
            placeholder={`Mínimo de ${PASSWORD_MIN} caracteres`}
            value={password}
            aria-invalid={Boolean(errors.password)}
            aria-describedby="reg-password-msg"
            onChange={(e) => setPassword(e.target.value)}
          />
          <p
            className={`field-msg is-${errors.password ? 'error' : 'muted'}`}
            id="reg-password-msg"
          >
            {errors.password ?? `Pelo menos ${PASSWORD_MIN} caracteres.`}
          </p>
        </div>

        {formError && <FormNotice tone="error">{formError}</FormNotice>}
        {notice && <FormNotice tone="ok">{notice}</FormNotice>}
        <button
          type="submit"
          className="btn btn-primary btn-block"
          disabled={busy || usernameCheck.state === 'taken'}
        >
          {busy ? 'Criando conta…' : 'Criar conta'}
        </button>
      </form>
      <p className="auth-switch">
        Já tem conta?{' '}
        <Link to="/login" className="login-link-accent">
          Entrar
        </Link>
      </p>
    </AuthCard>
  );
}

function usernameHint(check: UsernameCheck): string {
  switch (check.state) {
    case 'empty':
      return '3 a 32 caracteres: letras, números, ponto e sublinhado.';
    case 'invalid':
      return check.message;
    case 'checking':
      return 'Verificando disponibilidade…';
    case 'available':
      return 'Disponível!';
    case 'taken':
      return 'Esse @usuário já está em uso (maiúsculas e minúsculas contam como iguais).';
    case 'error':
      return check.message;
  }
}
