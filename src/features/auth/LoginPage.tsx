import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { LogoMark } from '../../components/ShieldMark';
import './LoginPage.css';

/**
 * Tela de login — só visual neste lote. "Entrar" leva ao app com dados fictícios;
 * o login real (Supabase Auth, PKCE) entra no Lote 1.
 */
export function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    navigate('/channels/@me');
  };

  return (
    <main className="login-view">
      <div className="login-card">
        <div className="login-logo">
          <LogoMark />
          <div>
            <h1 className="login-title">Paradox Mujun</h1>
            <p className="login-tagline">Entre na sua conta para continuar</p>
          </div>
        </div>
        <p className="login-sub">
          Converse em servidores, canais de texto e voz ou mensagens diretas com tema sincronizado
          na sua conta.
        </p>

        <form onSubmit={onSubmit} noValidate>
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
            <Link to="/reset-password" className="login-link-accent">
              Esqueci minha senha
            </Link>
            <button type="button" className="login-link-muted" title="Disponível no Lote 1">
              Criar conta
            </button>
          </div>
          <button type="submit" className="btn btn-primary btn-block">
            Entrar no Paradox Mujun
          </button>
        </form>
        <p className="login-note">Prévia visual: o login real chega no Lote 1.</p>
      </div>
    </main>
  );
}
