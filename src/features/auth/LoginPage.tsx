import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { validateEmail } from '../../lib/validation';
import { requestPasswordReset, signInWithEmail } from './authApi';
import { AuthCard, FormNotice } from './AuthCard';

/** Login com e-mail e senha + "Esqueci minha senha" (PKCE, seção 4). */
export default function LoginPage() {
  const [mode, setMode] = useState<'login' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const switchMode = (next: 'login' | 'forgot') => {
    setMode(next);
    setError(null);
    setNotice(null);
  };

  const onLogin = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const emailError = validateEmail(email);
    if (emailError) return setError(emailError);
    if (!password) return setError('Digite sua senha.');
    setBusy(true);
    setError(null);
    const result = await signInWithEmail(email, password);
    // Sucesso: o AuthProvider recebe a sessão e a rota leva para o app.
    if (!result.ok) {
      setError(result.error);
      setBusy(false);
    }
  };

  const onForgot = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const emailError = validateEmail(email);
    if (emailError) return setError(emailError);
    setBusy(true);
    setError(null);
    const result = await requestPasswordReset(email);
    setBusy(false);
    if (!result.ok) return setError(result.error);
    setNotice(
      'Se existir uma conta com esse e-mail, você vai receber um link para criar uma nova senha.',
    );
  };

  if (mode === 'forgot') {
    return (
      <AuthCard tagline="Recuperar acesso">
        <p className="login-sub">
          Informe o e-mail da sua conta. Vamos enviar um link para você criar uma nova senha.
        </p>
        <form onSubmit={onForgot} noValidate>
          <div className="field">
            <label htmlFor="forgot-email">E-mail</label>
            <input
              id="forgot-email"
              type="email"
              autoComplete="email"
              placeholder="voce@exemplo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          {error && <FormNotice tone="error">{error}</FormNotice>}
          {notice && <FormNotice tone="ok">{notice}</FormNotice>}
          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            {busy ? 'Enviando…' : 'Enviar link'}
          </button>
        </form>
        <p className="auth-switch">
          <button type="button" className="login-link-accent" onClick={() => switchMode('login')}>
            Voltar para o login
          </button>
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard tagline="Entre na sua conta para continuar">
      <p className="login-sub">
        Converse em servidores, canais de texto e voz ou mensagens diretas com tema sincronizado na
        sua conta.
      </p>

      <form onSubmit={onLogin} noValidate>
        <div className="field">
          <label htmlFor="login-email">E-mail</label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder="voce@exemplo.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="login-password">Senha</label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <div className="login-links">
          <button type="button" className="login-link-accent" onClick={() => switchMode('forgot')}>
            Esqueci minha senha
          </button>
        </div>
        {error && <FormNotice tone="error">{error}</FormNotice>}
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Entrando…' : 'Entrar no Paradox Mujun'}
        </button>
      </form>
      <p className="auth-switch">
        Ainda não tem conta?{' '}
        <Link to="/register" className="login-link-accent">
          Criar conta
        </Link>
      </p>
    </AuthCard>
  );
}
