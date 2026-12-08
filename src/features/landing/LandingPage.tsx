import '@fontsource/inter/800.css';
import '@fontsource/inter/900.css';
import { ArrowRight, Download, GitBranch } from 'lucide-react';
import { Link } from 'react-router';
import { BrandBackground } from '../../components/BrandBackground';
import { LogoMark } from '../../components/ShieldMark';
import { useAuth } from '../auth/useAuth';
import './LandingPage.css';

const GITHUB_URL = 'https://github.com/QueParadoxo/paradox-mujun';
const asset = (name: string) => `${import.meta.env.BASE_URL}landing/${name}`;

/** Página inicial pública (`#/`). */
export default function LandingPage() {
  const { status } = useAuth();
  const signedIn = status === 'signedIn';
  const appTarget = signedIn ? '/channels/@me' : '/login';

  return (
    <BrandBackground className="landing">
      <header className="landing-topbar">
        <Link to="/" className="landing-brand" aria-label="Paradox Mujun — início">
          <LogoMark size={34} />
          <span>Paradox Mujun</span>
        </Link>
        <Link to={appTarget} className="btn btn-primary landing-top-cta">
          {signedIn ? 'Abrir Paradox Mujun' : 'Entrar'}
        </Link>
      </header>

      <main className="landing-main">
        <section className="landing-hero" aria-labelledby="landing-title">
          <div className="landing-copy">
            <p className="landing-kicker">
              <span lang="ja">矛盾</span> · a lança e o escudo
            </p>
            <h1 id="landing-title" className="landing-title">
              Onde o paradoxo vira conversa
            </h1>
            <p className="landing-lead">
              Em japonês, <span lang="ja">矛盾</span> junta a lança que atravessa tudo e o escudo
              que nada atravessa. Aqui as duas coisas cabem: crie servidores para os seus grupos,
              converse por texto e voz e chame os amigos sempre que quiser — tudo num lugar só.
            </p>
          </div>

          <div className="landing-mockup" aria-hidden="true">
            <div className="mock-monitor">
              <div className="mock-monitor-screen">
                <img
                  src={asset('app-desktop.webp')}
                  alt=""
                  width={1440}
                  height={900}
                  decoding="async"
                  fetchPriority="high"
                />
              </div>
              <div className="mock-monitor-neck" />
              <div className="mock-monitor-base" />
            </div>
            <div className="mock-phone">
              <div className="mock-phone-screen">
                <img
                  src={asset('app-mobile.webp')}
                  alt=""
                  width={390}
                  height={844}
                  decoding="async"
                />
              </div>
            </div>
          </div>
        </section>

        <div className="landing-actions">
          <span className="landing-download">
            <button
              type="button"
              className="btn landing-btn landing-btn-ghost"
              aria-disabled="true"
              aria-describedby="download-tip"
              onClick={(e) => e.preventDefault()}
            >
              <Download size={18} aria-hidden="true" />
              Baixar para Windows
              <span className="soon-badge">Em breve</span>
            </button>
            <span role="tooltip" id="download-tip" className="landing-tooltip">
              Versão para Windows ainda não disponível
            </span>
          </span>
          <Link to={appTarget} className="btn btn-primary landing-btn">
            Abra o Paradox Mujun no seu navegador
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>

        <p className="sr-only">
          Imagens ilustrativas: a tela principal do Paradox Mujun no computador e no celular.
        </p>
      </main>

      <footer className="landing-footer">
        <span>© Paradox Mujun</span>
        <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="landing-footer-link">
          <GitBranch size={16} aria-hidden="true" />
          Projeto no GitHub
        </a>
      </footer>
    </BrandBackground>
  );
}
