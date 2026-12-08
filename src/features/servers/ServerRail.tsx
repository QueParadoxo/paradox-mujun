import { Plus } from 'lucide-react';
import { Link } from 'react-router';
import { ShieldMark } from '../../components/ShieldMark';
import type { ServerSummary } from './serverModel';
import './ServerRail.css';

interface Props {
  /** `null` = Início / DMs. */
  activeServerId: string | null;
  /** `undefined` enquanto carrega. */
  servers: ServerSummary[] | undefined;
  homeUnread: number;
  onNavigate?: () => void;
  onAddServer: () => void;
}

export function ServerRail({
  activeServerId,
  servers,
  homeUnread,
  onNavigate,
  onAddServer,
}: Props) {
  const homeActive = activeServerId === null;

  return (
    <nav className="rail" aria-label="Servidores">
      <Link
        to="/channels/@me"
        className={homeActive ? 'server-pill is-home is-active' : 'server-pill is-home'}
        aria-label={`Início e mensagens diretas${homeUnread ? `, ${homeUnread} não lidas` : ''}`}
        aria-current={homeActive ? 'page' : undefined}
        title="Paradox Mujun — Início e DMs"
        onClick={onNavigate}
      >
        <ShieldMark size={22} />
        {homeUnread > 0 && (
          <span className="count-badge rail-badge" aria-hidden="true">
            {homeUnread}
          </span>
        )}
      </Link>

      <div className="rail-sep" role="separator" />

      <ul className="rail-list" aria-busy={servers === undefined || undefined}>
        {servers === undefined &&
          [0, 1].map((i) => (
            <li key={i}>
              <span className="server-pill is-skeleton" aria-hidden="true" />
            </li>
          ))}
        {servers?.map((server) => {
          const active = server.id === activeServerId;
          return (
            <li key={server.id}>
              <Link
                to={`/channels/${server.id}`}
                className={active ? 'server-pill is-active' : 'server-pill'}
                aria-label={server.name}
                aria-current={active ? 'page' : undefined}
                title={server.name}
                onClick={onNavigate}
              >
                {server.iconUrl ? (
                  <img className="server-icon" src={server.iconUrl} alt="" draggable={false} />
                ) : (
                  <span className="server-initials">{server.initials}</span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>

      <button
        type="button"
        className="server-pill is-add"
        aria-label="Adicionar servidor: criar ou entrar com convite"
        title="Criar servidor ou entrar com convite"
        onClick={onAddServer}
      >
        <Plus size={20} aria-hidden="true" />
      </button>
    </nav>
  );
}
