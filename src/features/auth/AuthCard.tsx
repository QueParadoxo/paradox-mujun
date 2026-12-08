import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { BrandBackground } from '../../components/BrandBackground';
import { LogoMark } from '../../components/ShieldMark';
import './LoginPage.css';

interface Props {
  tagline: string;
  children: ReactNode;
}

/** Moldura comum das telas de login, cadastro e nova senha (mesmo fundo do início). */
export function AuthCard({ tagline, children }: Props) {
  return (
    <BrandBackground>
      <main className="login-view">
        <div className="login-stack">
          <Link to="/" className="login-back">
            <ArrowLeft size={15} aria-hidden="true" />
            Voltar para o início
          </Link>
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
        </div>
      </main>
    </BrandBackground>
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
