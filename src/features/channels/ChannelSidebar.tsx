import {
  ChevronDown,
  FolderPlus,
  Hash,
  LogOut,
  MicOff,
  Plus,
  Settings,
  Shield,
  SlidersHorizontal,
  UserPlus,
  Volume2,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Avatar } from '../../components/Avatar';
import { DropdownMenu } from '../../components/DropdownMenu';
import { getUser } from '../../mocks/data';
import type { Channel, Server } from '../../types/domain';
import './Sidebar.css';

interface Props {
  server: Server;
  activeChannelId: string;
  onNavigate?: () => void;
  footer: ReactNode;
}

export function ChannelSidebar({ server, activeChannelId, onNavigate, footer }: Props) {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const menuItems = [
    {
      id: 'settings',
      label: 'Configurações do servidor',
      icon: <Settings size={16} aria-hidden="true" />,
    },
    { id: 'roles', label: 'Cargos e permissões', icon: <Shield size={16} aria-hidden="true" /> },
    { id: 'invite', label: 'Convidar pessoas', icon: <UserPlus size={16} aria-hidden="true" /> },
    { id: 'channel', label: 'Criar canal', icon: <Plus size={16} aria-hidden="true" /> },
    {
      id: 'category',
      label: 'Criar categoria',
      icon: <FolderPlus size={16} aria-hidden="true" />,
    },
    {
      id: 'leave',
      label: 'Sair do servidor',
      danger: true,
      icon: <LogOut size={16} aria-hidden="true" />,
    },
  ];

  return (
    <aside className="sidebar" aria-label={`Canais de ${server.name}`}>
      <header className="sidebar-header">
        <DropdownMenu
          triggerLabel={`Menu do servidor ${server.name}`}
          triggerClassName="sidebar-header-btn"
          items={menuItems}
          trigger={
            <>
              <span className="sidebar-title">
                <span className="online-dot" aria-hidden="true" />
                <span>{server.name}</span>
              </span>
              <ChevronDown size={16} aria-hidden="true" />
            </>
          }
        />
      </header>

      <div className="channel-list">
        <div className="quick-actions">
          <button type="button" className="quick-btn">
            <SlidersHorizontal size={16} aria-hidden="true" />
            <span>Configurar Servidor</span>
          </button>
          <button type="button" className="quick-btn">
            <Shield size={16} aria-hidden="true" />
            <span>Cargos e Permissões</span>
          </button>
          <button type="button" className="quick-btn">
            <UserPlus size={16} aria-hidden="true" />
            <span>Convidar pessoas</span>
          </button>
        </div>

        {server.categories.map((category) => {
          const isCollapsed = collapsed[category.id] ?? false;
          const listId = `cat-${server.id}-${category.id}`;
          // Recolhida: mantém visível só o canal ativo (como no Discord).
          const visible = isCollapsed
            ? category.channels.filter((c) => c.id === activeChannelId)
            : category.channels;
          return (
            <section key={category.id} aria-label={category.name}>
              <div className="section-head">
                <button
                  type="button"
                  className="section-toggle"
                  aria-expanded={!isCollapsed}
                  aria-controls={listId}
                  onClick={() => setCollapsed((s) => ({ ...s, [category.id]: !isCollapsed }))}
                >
                  <ChevronDown size={12} aria-hidden="true" />
                  {category.name}
                </button>
                <button
                  type="button"
                  className="section-add"
                  aria-label={`Criar canal em ${category.name}`}
                  title="Criar canal"
                >
                  <Plus size={14} aria-hidden="true" />
                </button>
              </div>
              <ul className="item-list" id={listId}>
                {visible.map((channel) => (
                  <li key={channel.id}>
                    <ChannelItem
                      serverId={server.id}
                      channel={channel}
                      active={channel.id === activeChannelId}
                      onNavigate={onNavigate}
                    />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      {footer}
    </aside>
  );
}

interface ItemProps {
  serverId: string;
  channel: Channel;
  active: boolean;
  onNavigate?: () => void;
}

function ChannelItem({ serverId, channel, active, onNavigate }: ItemProps) {
  if (channel.type === 'voice') {
    const live = channel.participants.length > 0;
    return (
      <>
        <button
          type="button"
          className="ch-item"
          title="Entrar na voz (Lote 6)"
          aria-label={`Canal de voz ${channel.name}${live ? `, ${channel.participants.length} conectados` : ''}`}
        >
          <span className={live ? 'ch-icon is-live' : 'ch-icon'}>
            <Volume2 size={16} aria-hidden="true" />
          </span>
          <span className="ch-name">{channel.name}</span>
          {live && channel.elapsed && (
            <span className="ch-elapsed" aria-hidden="true">
              {channel.elapsed}
            </span>
          )}
        </button>
        {live && (
          <ul className="voice-users" aria-label={`Conectados em ${channel.name}`}>
            {channel.participants.map((p) => {
              const user = getUser(p.userId);
              return (
                <li key={p.userId} className="voice-user">
                  <Avatar
                    user={user}
                    size={22}
                    className={p.speaking ? 'is-speaking' : undefined}
                  />
                  <span>{user.displayName}</span>
                  {p.speaking && <span className="sr-only">(falando)</span>}
                  {p.muted && (
                    <MicOff size={13} className="muted-icon" aria-label="Microfone desativado" />
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </>
    );
  }

  const classes = [
    'ch-item',
    active ? 'is-active' : '',
    !active && channel.unread ? 'is-unread' : '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <Link
      to={`/channels/${serverId}/${channel.id}`}
      className={classes}
      aria-current={active ? 'page' : undefined}
      aria-label={`${channel.name}${channel.mentions ? `, ${channel.mentions} menções` : channel.unread ? ', não lido' : ''}`}
      onClick={onNavigate}
    >
      <span className="ch-icon">
        <Hash size={16} aria-hidden="true" />
      </span>
      <span className="ch-name">{channel.name}</span>
      {channel.mentions ? (
        <span className="count-badge" aria-hidden="true">
          {channel.mentions}
        </span>
      ) : null}
    </Link>
  );
}
