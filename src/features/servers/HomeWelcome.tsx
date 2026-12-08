import { Hash, Link2, Menu, Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { LogoMark } from '../../components/ShieldMark';
import '../messages/ChatArea.css';
import './HomeWelcome.css';

interface ShellProps {
  title: string;
  icon: ReactNode;
  onOpenNav?: () => void;
  children: ReactNode;
}

/** Coluna central simples (cabeçalho + conteúdo centralizado). */
function CenterPanel({ title, icon, onOpenNav, children }: ShellProps) {
  return (
    <section className="chat" aria-label={title}>
      <header className="chat-header">
        <div className="chat-title">
          {onOpenNav && (
            <button
              type="button"
              className="icon-btn chat-nav-btn"
              aria-label="Abrir servidores e canais"
              onClick={onOpenNav}
            >
              <Menu size={18} aria-hidden="true" />
            </button>
          )}
          {icon}
          <h1 className="chat-title-text">{title}</h1>
        </div>
      </header>
      <div className="center-empty">{children}</div>
    </section>
  );
}

/** Início de quem ainda não está em nenhum servidor. */
export function HomeWelcome({
  onOpenNav,
  onCreate,
  onJoin,
}: {
  onOpenNav?: () => void;
  onCreate: () => void;
  onJoin: () => void;
}) {
  return (
    <CenterPanel title="Início" icon={null} onOpenNav={onOpenNav}>
      <div className="welcome-card">
        <LogoMark size={56} />
        <h2>Boas-vindas ao Paradox Mujun</h2>
        <p>
          Você ainda não está em nenhum servidor. Crie o seu para reunir seu grupo ou use um convite
          que alguém te mandou.
        </p>
        <div className="welcome-actions">
          <button type="button" className="btn btn-primary" onClick={onCreate}>
            <Plus size={16} aria-hidden="true" />
            Criar servidor
          </button>
          <button type="button" className="btn" onClick={onJoin}>
            <Link2 size={16} aria-hidden="true" />
            Entrar com convite
          </button>
        </div>
      </div>
    </CenterPanel>
  );
}

/** Servidor sem nenhum canal de texto (ou ainda carregando). */
export function ServerCenterState({
  title,
  message,
  onOpenNav,
}: {
  title: string;
  message: string;
  onOpenNav?: () => void;
}) {
  return (
    <CenterPanel
      title={title}
      icon={<Hash size={18} className="chat-title-icon" aria-hidden="true" />}
      onOpenNav={onOpenNav}
    >
      <p className="center-empty-text">{message}</p>
    </CenterPanel>
  );
}
