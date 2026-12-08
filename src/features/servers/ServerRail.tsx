import { Plus } from 'lucide-react';
import { Link } from 'react-router';
import { ShieldMark } from '../../components/ShieldMark';
import { firstTextChannelId, servers } from '../../mocks/data';
import './ServerRail.css';

interface Props {
  /** `null` = Início / DMs. */
  activeServerId: string | null;
  homeUnread: number;
  onNavigate?: () => void;
}

export function ServerRail({ activeServerId, homeUnread, onNavigate }: Props) {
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

      <ul className="rail-list">
        {servers.map((server) => {
          const active = server.id === activeServerId;
          const channelId = firstTextChannelId(server) ?? '';
          const classes = [
            'server-pill',
            active ? 'is-active' : '',
            !active && server.unread ? 'is-unread' : '',
          ]
            .filter(Boolean)
            .join(' ');
          const extra = [
            server.mentions ? `${server.mentions} menções` : '',
            server.unread ? 'mensagens não lidas' : '',
          ]
            .filter(Boolean)
            .join(', ');
          return (
            <li key={server.id}>
              <Link
                to={`/channels/${server.id}/${channelId}`}
                className={classes}
                aria-label={extra ? `${server.name}, ${extra}` : server.name}
                aria-current={active ? 'page' : undefined}
                title={server.name}
                onClick={onNavigate}
              >
                {server.initials}
                {server.mentions ? (
                  <span className="count-badge rail-badge" aria-hidden="true">
                    {server.mentions}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>

      <button
        type="button"
        className="server-pill is-add"
        aria-label="Criar servidor"
        title="Criar servidor (Lote 1)"
      >
        <Plus size={20} aria-hidden="true" />
      </button>
    </nav>
  );
}
