import type { ReactNode } from 'react';
import { LogoMark } from '../../components/ShieldMark';
import './LoginPage.css';

interface Props {
  tagline: string;
  children: ReactNode;
}

/** Moldura comum das telas de login, cadastro e nova senha. */
export function AuthCard({ tagline, children }: Props) {
  return (
    <main className="login-view">
      <div className="login-card">
        <div className="login-logo">
          <LogoMark />
          <div>
            <h1 className="login-title">Paradox Mujun</h1>
            <p className="login-tagline">{tagline}</p>
          </div>
        </div>
        {children}
      </div>
    </main>
  );
}

/** Mensagem de erro/sucesso do formulário (anunciada por leitores de tela). */
export function FormNotice({ tone, children }: { tone: 'error' | 'ok'; children: ReactNode }) {
  return (
    <p className={`form-notice is-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      {children}
    </p>
  );
}
