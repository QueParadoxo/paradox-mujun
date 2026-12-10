import {
  ChevronDown,
  Ellipsis,
  FolderPlus,
  Hash,
  LogOut,
  Lock,
  Pencil,
  Plus,
  Settings,
  Trash2,
  UserPlus,
  Volume2,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { DropdownMenu, type MenuItem } from '../../components/DropdownMenu';
import type { PermissionName } from '../../lib/permissions';
import { DeleteServerModal, InviteModal, LeaveServerModal } from '../servers/ServerModals';
import { ServerSettings } from '../servers/ServerSettings';
import type {
  ServerCategory,
  ServerChannel,
  ServerStructure,
  ServerSummary,
} from '../servers/serverModel';
import { CategoryModal, CreateChannelModal, EditChannelModal } from './ChannelModals';
import './Sidebar.css';

type Dialog =
  | { kind: 'invite' }
  | { kind: 'settings' }
  | { kind: 'leave' }
  | { kind: 'delete' }
  | { kind: 'createChannel'; categoryId: string | null }
  | { kind: 'editChannel'; channel: ServerChannel }
  | { kind: 'category'; category?: ServerCategory; startWithDelete?: boolean };

interface Props {
  server: ServerSummary;
  /** `undefined` enquanto carrega. */
  structure: ServerStructure | undefined;
  structureError: string | null;
  activeChannelId: string | null;
  isOwner: boolean;
  can: (name: PermissionName) => boolean;
  onNavigate?: () => void;
  footer: ReactNode;
}

export function ChannelSidebar({
  server,
  structure,
  structureError,
  activeChannelId,
  isOwner,
  can,
  onNavigate,
  footer,
}: Props) {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const close = () => setDialog(null);

  const canManageChannels = can('MANAGE_CHANNELS');
  const canManageServer = can('MANAGE_SERVER');
  const canInvite = can('CREATE_INVITE');

  const menuItems: MenuItem[] = [];
  if (canInvite) {
    menuItems.push({
      id: 'invite',
      label: 'Convidar pessoas',
      icon: <UserPlus size={16} aria-hidden="true" />,
      onSelect: () => setDialog({ kind: 'invite' }),
    });
  }
  const canOpenSettings =
    canManageServer ||
    can('MANAGE_ROLES') ||
    can('KICK_MEMBERS') ||
    can('BAN_MEMBERS') ||
    can('MODERATE_MEMBERS');
  if (canOpenSettings) {
    menuItems.push({
      id: 'settings',
      label: 'Configurações do servidor',
      icon: <Settings size={16} aria-hidden="true" />,
      onSelect: () => setDialog({ kind: 'settings' }),
    });
  }
  if (canManageChannels && structure) {
    menuItems.push(
      {
        id: 'channel',
        label: 'Criar canal',
        icon: <Plus size={16} aria-hidden="true" />,
        onSelect: () =>
          setDialog({ kind: 'createChannel', categoryId: structure.categories[0]?.id ?? null }),
      },
      {
        id: 'category',
        label: 'Criar categoria',
        icon: <FolderPlus size={16} aria-hidden="true" />,
        onSelect: () => setDialog({ kind: 'category' }),
      },
    );
  }
  // O dono também vê "Sair": o app explica que o dono só pode excluir.
  menuItems.push({
    id: 'leave',
    label: 'Sair do servidor',
    danger: true,
    icon: <LogOut size={16} aria-hidden="true" />,
    onSelect: () => setDialog({ kind: 'leave' }),
  });
  if (isOwner) {
    menuItems.push({
      id: 'delete',
      label: 'Excluir servidor',
      danger: true,
      icon: <Trash2 size={16} aria-hidden="true" />,
      onSelect: () => setDialog({ kind: 'delete' }),
    });
  }

  const renderChannels = (channels: ServerChannel[], isCollapsed: boolean) =>
    (isCollapsed ? channels.filter((c) => c.id === activeChannelId) : channels).map((channel) => (
      <li key={channel.id}>
        <ChannelItem
          channel={channel}
          active={channel.id === activeChannelId}
          canManage={canManageChannels}
          onNavigate={onNavigate}
          onEdit={() => setDialog({ kind: 'editChannel', channel })}
        />
      </li>
    ));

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
                <span>{server.name}</span>
              </span>
              <ChevronDown size={16} aria-hidden="true" />
            </>
          }
        />
      </header>

      <div className="channel-list">
        {(canInvite || canOpenSettings) && (
          <div className="quick-actions">
            {canInvite && (
              <button
                type="button"
                className="quick-btn"
                onClick={() => setDialog({ kind: 'invite' })}
              >
                <UserPlus size={16} aria-hidden="true" />
                <span>Convidar pessoas</span>
              </button>
            )}
            {canOpenSettings && (
              <button
                type="button"
                className="quick-btn"
                onClick={() => setDialog({ kind: 'settings' })}
              >
                <Settings size={16} aria-hidden="true" />
                <span>Configurações do servidor</span>
              </button>
            )}
          </div>
        )}

        {structureError && (
          <p className="sidebar-note" role="alert">
            {structureError}
          </p>
        )}
        {!structure && !structureError && (
          <p className="sidebar-note" aria-busy="true">
            Carregando canais…
          </p>
        )}

        {structure && structure.uncategorized.length > 0 && (
          <ul className="item-list" aria-label="Canais sem categoria">
            {renderChannels(structure.uncategorized, false)}
          </ul>
        )}

        {structure?.categories.map((category) => {
          const isCollapsed = collapsed[category.id] ?? false;
          const listId = `cat-${category.id}`;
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
                {canManageChannels && (
                  <span className="section-tools">
                    <button
                      type="button"
                      className="section-add"
                      aria-label={`Criar canal em ${category.name}`}
                      title="Criar canal"
                      onClick={() => setDialog({ kind: 'createChannel', categoryId: category.id })}
                    >
                      <Plus size={14} aria-hidden="true" />
                    </button>
                    <DropdownMenu
                      triggerLabel={`Opções da categoria ${category.name}`}
                      triggerClassName="section-add"
                      trigger={<Ellipsis size={14} aria-hidden="true" />}
                      items={[
                        {
                          id: 'rename',
                          label: 'Renomear categoria',
                          icon: <Pencil size={16} aria-hidden="true" />,
                          onSelect: () => setDialog({ kind: 'category', category }),
                        },
                        {
                          id: 'delete',
                          label: 'Excluir categoria',
                          danger: true,
                          icon: <Trash2 size={16} aria-hidden="true" />,
                          onSelect: () =>
                            setDialog({ kind: 'category', category, startWithDelete: true }),
                        },
                      ]}
                    />
                  </span>
                )}
              </div>
              <ul className="item-list" id={listId}>
                {renderChannels(category.channels, isCollapsed)}
                {!isCollapsed && category.channels.length === 0 && (
                  <li className="sidebar-note is-inline">Nenhum canal</li>
                )}
              </ul>
            </section>
          );
        })}
      </div>

      {footer}

      {dialog?.kind === 'invite' && <InviteModal server={server} onClose={close} />}
      {dialog?.kind === 'settings' && <ServerSettings server={server} can={can} onClose={close} />}
      {dialog?.kind === 'leave' && (
        <LeaveServerModal
          server={server}
          onClose={close}
          onDeleteInstead={() => setDialog({ kind: 'delete' })}
        />
      )}
      {dialog?.kind === 'delete' && <DeleteServerModal server={server} onClose={close} />}
      {dialog?.kind === 'createChannel' && structure && (
        <CreateChannelModal
          serverId={server.id}
          structure={structure}
          defaultCategoryId={dialog.categoryId}
          onClose={close}
        />
      )}
      {dialog?.kind === 'editChannel' && (
        <EditChannelModal channel={dialog.channel} ownerId={server.ownerId} onClose={close} />
      )}
      {dialog?.kind === 'category' && structure && (
        <CategoryModal
          serverId={server.id}
          structure={structure}
          category={dialog.category}
          startWithDelete={dialog.startWithDelete}
          onClose={close}
        />
      )}
    </aside>
  );
}

interface ItemProps {
  channel: ServerChannel;
  active: boolean;
  canManage: boolean;
  onNavigate?: () => void;
  onEdit: () => void;
}

function ChannelItem({ channel, active, canManage, onNavigate, onEdit }: ItemProps) {
  const editButton = canManage && (
    <button
      type="button"
      className="ch-edit"
      aria-label={`Editar canal ${channel.name}`}
      title="Editar canal"
      onClick={onEdit}
    >
      <Settings size={14} aria-hidden="true" />
    </button>
  );

  if (channel.type === 'voice') {
    return (
      <div className="ch-row">
        <span
          className="ch-item is-voice"
          title="Entrar na voz chega no Lote 6"
          aria-label={`Canal de voz ${channel.name} (entrar na voz chega no Lote 6)`}
          role="img"
        >
          <span className="ch-icon">
            <Volume2 size={16} aria-hidden="true" />
          </span>
          <span className="ch-name">{channel.name}</span>
          {channel.isPrivate && <Lock size={13} aria-label="Canal privado" />}
        </span>
        {editButton}
      </div>
    );
  }

  return (
    <div className={active ? 'ch-row is-active' : 'ch-row'}>
      <Link
        to={`/channels/${channel.serverId}/${channel.id}`}
        className={active ? 'ch-item is-active' : 'ch-item'}
        aria-current={active ? 'page' : undefined}
        onClick={onNavigate}
      >
        <span className="ch-icon">
          <Hash size={16} aria-hidden="true" />
        </span>
        <span className="ch-name">{channel.name}</span>
        {channel.isPrivate && <Lock size={13} aria-label="Canal privado" />}
      </Link>
      {editButton}
    </div>
  );
}
