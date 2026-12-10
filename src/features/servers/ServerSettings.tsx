import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { FriendlyError, messageOf } from '../../lib/errors';
import { Permission, type PermissionName } from '../../lib/permissions';
import type { RoleRow } from '../../types/database';
import { useUserId } from '../auth/useAuth';
import { validateServerName } from '../channels/channelName';
import { IconPicker } from './IconPicker';
import {
  assignRole,
  createRole,
  loadBans,
  loadRoles,
  moderate,
  removeRole,
  saveRole,
} from './moderationApi';
import { canManageRole, moderationActions } from './moderationModel';
import { permissionGroups } from './permissionLabels';
import { broadcastPermissionsChanged } from './permissionBroadcast';
import { changeServerIcon, updateServer } from './serverApi';
import { serverInitials, type ServerMember, type ServerSummary } from './serverModel';
import { serverKeys, useServerMembers } from './useServers';
import '../settings/SettingsOverlay.css';
import './ServerSettings.css';

type Section = 'overview' | 'roles' | 'members' | 'bans';
type Can = (permission: PermissionName) => boolean;

export function ServerSettings({
  server,
  can,
  onClose,
}: {
  server: ServerSummary;
  can: Can;
  onClose: () => void;
}) {
  const sections: { id: Section; label: string; visible: boolean }[] = [
    { id: 'overview', label: 'Visão geral', visible: can('MANAGE_SERVER') },
    { id: 'roles', label: 'Cargos', visible: can('MANAGE_ROLES') },
    {
      id: 'members',
      label: 'Membros',
      visible:
        can('MANAGE_ROLES') || can('KICK_MEMBERS') || can('BAN_MEMBERS') || can('MODERATE_MEMBERS'),
    },
    { id: 'bans', label: 'Banimentos', visible: can('BAN_MEMBERS') },
  ];
  const [section, setSection] = useState<Section>(
    sections.find((s) => s.visible)?.id ?? 'overview',
  );
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) onClose();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  return (
    <div
      className="settings-overlay server-settings"
      role="dialog"
      aria-modal="true"
      aria-label={`Configurações de ${server.name}`}
    >
      <div className="settings-close-box">
        <button
          className="settings-close-btn"
          type="button"
          onClick={onClose}
          aria-label="Fechar configurações"
        >
          <X size={18} />
        </button>
      </div>
      <nav className="settings-nav-wrap" aria-label="Configurações do servidor">
        <div className="settings-nav">
          <div className="settings-cat">{server.name}</div>
          {sections
            .filter((s) => s.visible)
            .map((s) => (
              <button
                key={s.id}
                type="button"
                className={`settings-nav-item${section === s.id ? ' is-active' : ''}`}
                onClick={() => setSection(s.id)}
              >
                {s.label}
              </button>
            ))}
        </div>
      </nav>
      <main className="settings-main-wrap">
        <div className="settings-main">
          {section === 'overview' && can('MANAGE_SERVER') && (
            <Overview server={server} onClose={onClose} />
          )}
          {section === 'roles' && can('MANAGE_ROLES') && <Roles server={server} can={can} />}
          {section === 'members' && sections.find((s) => s.id === 'members')?.visible && (
            <Members server={server} can={can} />
          )}
          {section === 'bans' && can('BAN_MEMBERS') && <Bans server={server} />}
        </div>
      </main>
    </div>
  );
}

function Overview({ server, onClose }: { server: ServerSummary; onClose: () => void }) {
  const client = useQueryClient();
  const userId = useUserId();
  const [name, setName] = useState(server.name);
  const [icon, setIcon] = useState<File | null | undefined>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const invalid = validateServerName(name);
    if (invalid) return setError(invalid);
    setBusy(true);
    setError('');
    try {
      if (name.trim() !== server.name) await updateServer(server.id, { name: name.trim() });
      if (icon !== undefined) await changeServerIcon(server.id, icon, server.iconUrl);
      await client.invalidateQueries({ queryKey: serverKeys.mine(userId) });
      onClose();
    } catch (err) {
      setError(messageOf(err));
      await client.invalidateQueries({ queryKey: serverKeys.mine(userId) });
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={(e) => void submit(e)}>
      <h2 className="settings-title">Visão geral</h2>
      <IconPicker
        currentUrl={server.iconUrl}
        initials={serverInitials(name)}
        value={icon}
        onChange={setIcon}
        disabled={busy}
      />
      <div className="field">
        <label htmlFor="settings-server-name">Nome do servidor</label>
        <input
          id="settings-server-name"
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      {error && <p role="alert">{error}</p>}
      <button
        className="btn btn-primary"
        disabled={busy || (name.trim() === server.name && icon === undefined)}
      >
        Salvar
      </button>
    </form>
  );
}

function useManagement(server: ServerSummary) {
  const userId = useUserId();
  const roles = useQuery({
    queryKey: ['management-roles', userId, server.id],
    queryFn: () => loadRoles(server.id),
  });
  const members = useServerMembers(server.id, server.ownerId);
  const actorMember = members.data?.members.find((m) => m.user.id === userId);
  const actor = {
    id: userId ?? '',
    isOwner: userId === server.ownerId,
    highestPosition: Math.max(0, ...(actorMember?.roles.map((r) => r.position) ?? [])),
  };
  return { roles, members, actor, userId };
}

function Roles({ server, can }: { server: ServerSummary; can: Can }) {
  const { roles, members, actor, userId } = useManagement(server);
  const client = useQueryClient();
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const sorted = [...(roles.data ?? [])].sort(
    (a, b) => Number(a.is_everyone) - Number(b.is_everyone) || b.position - a.position,
  );
  const role = sorted.find((r) => r.id === selected);
  const refresh = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: ['management-roles', userId, server.id] }),
      client.invalidateQueries({ queryKey: serverKeys.members(userId, server.id) }),
      client.invalidateQueries({ queryKey: serverKeys.permissions(userId, server.id) }),
    ]);
  };
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
      await broadcastPermissionsChanged(server.id);
      await refresh();
    } catch (e) {
      setError(messageOf(e));
      await refresh();
    } finally {
      setBusy(false);
    }
  };
  const movable = (r: RoleRow) =>
    canManageRole(actor, r.position, can('MANAGE_ROLES')) && !r.is_everyone;
  const reorder = (from: RoleRow, to: RoleRow) => {
    if (!movable(from) || !movable(to) || from.id === to.id) return;
    void run(async () => {
      const previous = from.position;
      await saveRole(from.id, { position: to.position });
      try {
        await saveRole(to.id, { position: previous });
      } catch (error) {
        try {
          await saveRole(from.id, { position: previous });
        } catch (rollbackError) {
          console.error('[ParadoxMujun] Falha ao restaurar a posição do cargo:', rollbackError);
          throw new FriendlyError(
            'Não foi possível concluir nem desfazer a mudança de posição. Confira a ordem dos cargos e tente novamente.',
          );
        }
        throw error;
      }
    });
  };
  const create = () => {
    const top = Math.max(0, ...sorted.filter(movable).map((r) => r.position));
    const position = top + 1;
    if (!actor.isOwner && position >= actor.highestPosition) {
      setError('Não há posição disponível abaixo do seu cargo mais alto.');
      return;
    }
    void run(() => createRole(server.id, position));
  };
  return (
    <>
      <h2 className="settings-title">Cargos</h2>
      <p>Arraste um cargo para mudar sua posição.</p>
      {(error || roles.isError || members.isError) && (
        <p role="alert">{error || messageOf(roles.error || members.error)}</p>
      )}
      <button
        className="btn btn-primary"
        type="button"
        disabled={busy || !members.data}
        onClick={create}
      >
        Criar cargo
      </button>
      <div className="server-role-layout">
        <ul className="server-role-list">
          {sorted.map((r) => (
            <li
              key={r.id}
              draggable={!busy && movable(r)}
              onDragStart={(e) => e.dataTransfer.setData('text/plain', r.id)}
              onDragOver={(e) => {
                if (movable(r)) e.preventDefault();
              }}
              onDrop={(e) => {
                e.preventDefault();
                const source = sorted.find(
                  (item) => item.id === e.dataTransfer.getData('text/plain'),
                );
                if (source) reorder(source, r);
              }}
            >
              <button type="button" className="settings-nav-item" onClick={() => setSelected(r.id)}>
                {!canManageRole(actor, r.position, true) && '🔒 '}
                {r.name}
              </button>
            </li>
          ))}
        </ul>
        {role && (
          <RoleEditor
            key={`${role.id}:${role.name}:${role.permissions_bitmask}:${role.position}:${role.color}:${role.is_hoisted}`}
            role={role}
            editable={
              canManageRole(actor, role.position, can('MANAGE_ROLES')) && Boolean(members.data)
            }
            canAdmin={can('ADMINISTRATOR')}
            busy={busy}
            save={(patch) => run(() => saveRole(role.id, patch))}
            remove={() => {
              if (window.confirm(`Excluir o cargo ${role.name}?`))
                void run(async () => {
                  await removeRole(role.id);
                  setSelected(null);
                });
            }}
          />
        )}
      </div>
    </>
  );
}

function RoleEditor({
  role,
  editable,
  canAdmin,
  busy,
  save,
  remove,
}: {
  role: RoleRow;
  editable: boolean;
  canAdmin: boolean;
  busy: boolean;
  save: (patch: Partial<RoleRow>) => Promise<void>;
  remove: () => void;
}) {
  const [name, setName] = useState(role.name);
  const [color, setColor] = useState<string | null>(role.color);
  const [hoisted, setHoisted] = useState(role.is_hoisted);
  const [mask, setMask] = useState(Number(role.permissions_bitmask));
  return (
    <form
      className="server-role-editor"
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim())
          void save({
            name: role.is_everyone ? role.name : name.trim(),
            color,
            is_hoisted: hoisted,
            permissions_bitmask: mask,
          });
      }}
    >
      <h3>{role.name}</h3>
      <label>
        Nome{' '}
        <input
          value={name}
          maxLength={80}
          disabled={!editable || role.is_everyone || busy}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label>
        Cor{' '}
        <input
          type="color"
          value={color ?? '#7c3aed'}
          disabled={!editable || busy}
          onChange={(e) => setColor(e.target.value)}
        />
      </label>
      <div className="server-color-presets">
        {['#7c3aed', '#e74c3c', '#e67e22', '#2ecc71', '#3498db', '#95a5a6'].map((c) => (
          <button
            type="button"
            key={c}
            aria-label={`Cor ${c}`}
            style={{ backgroundColor: c }}
            disabled={!editable || busy}
            onClick={() => setColor(c)}
          />
        ))}
      </div>
      <button
        type="button"
        className="btn"
        disabled={!editable || busy || color === null}
        onClick={() => setColor(null)}
      >
        Sem cor
      </button>
      <label>
        <input
          type="checkbox"
          checked={hoisted}
          disabled={!editable || busy}
          onChange={(e) => setHoisted(e.target.checked)}
        />{' '}
        Mostrar separado na lista de membros
      </label>
      {permissionGroups.map((group) => (
        <fieldset key={group.title}>
          <legend>{group.title}</legend>
          {group.items.map((p) => (
            <label className="server-permission" key={p.name}>
              <input
                type="checkbox"
                checked={(mask & Permission[p.name]) !== 0}
                disabled={!editable || busy || (p.name === 'ADMINISTRATOR' && !canAdmin)}
                onChange={(e) =>
                  setMask(e.target.checked ? mask | Permission[p.name] : mask & ~Permission[p.name])
                }
              />
              <span>
                <strong>{p.label}</strong>
                <small>{p.description}</small>
                {p.name === 'ADMINISTRATOR' && (
                  <small>Perigo: esta permissão concede acesso total.</small>
                )}
              </span>
            </label>
          ))}
        </fieldset>
      ))}
      <button
        type="submit"
        className="btn btn-primary"
        disabled={!editable || busy || !name.trim()}
      >
        Salvar
      </button>
      {!role.is_everyone && (
        <button
          type="button"
          className="btn btn-danger"
          onClick={remove}
          disabled={!editable || busy}
        >
          Excluir cargo
        </button>
      )}
    </form>
  );
}

function Members({ server, can }: { server: ServerSummary; can: Can }) {
  const { roles, members, actor, userId } = useManagement(server);
  const client = useQueryClient();
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const run = async (fn: () => Promise<void>) => {
    setError('');
    try {
      await fn();
      await broadcastPermissionsChanged(server.id);
      await client.invalidateQueries({ queryKey: serverKeys.members(userId, server.id) });
    } catch (e) {
      setError(messageOf(e));
    }
  };
  return (
    <>
      <h2 className="settings-title">Membros</h2>
      <input
        aria-label="Buscar membros"
        placeholder="Buscar membros"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      {(error || roles.isError || members.isError) && (
        <p role="alert">{error || messageOf(roles.error || members.error)}</p>
      )}
      {members.data?.members
        .filter((m) =>
          `${m.user.displayName} ${m.user.username}`
            .toLocaleLowerCase('pt-BR')
            .includes(search.toLocaleLowerCase('pt-BR')),
        )
        .map((member) => (
          <section className="settings-card" key={member.user.id}>
            <strong>{member.user.displayName}</strong>
            <p>
              {member.roles
                .filter((r) => !roles.data?.find((x) => x.id === r.id)?.is_everyone)
                .map((r) => r.name)
                .join(', ') || 'Sem cargos'}
            </p>
            <MemberControls
              member={member}
              actor={actor}
              roles={roles.data ?? []}
              can={can}
              run={run}
              serverId={server.id}
            />
          </section>
        ))}
    </>
  );
}

export function MemberControls({
  member,
  actor,
  roles,
  can,
  run,
  serverId,
}: {
  member: ServerMember;
  actor: { id: string; isOwner: boolean; highestPosition: number };
  roles: RoleRow[];
  can: Can;
  run: (fn: () => Promise<void>) => Promise<void>;
  serverId: string;
}) {
  const [pending, setPending] = useState(false);
  const execute = async (fn: () => Promise<void>) => {
    if (pending) return;
    setPending(true);
    try {
      await run(fn);
    } finally {
      setPending(false);
    }
  };
  const target = {
    id: member.user.id,
    isOwner: member.isOwner,
    highestPosition: Math.max(0, ...member.roles.map((r) => r.position)),
  };
  const mask =
    (can('KICK_MEMBERS') ? Permission.KICK_MEMBERS : 0) |
    (can('BAN_MEMBERS') ? Permission.BAN_MEMBERS : 0) |
    (can('MODERATE_MEMBERS') ? Permission.MODERATE_MEMBERS : 0);
  const actions = moderationActions(actor, target, mask);
  const manageableTarget =
    actor.id !== target.id &&
    !target.isOwner &&
    (actor.isOwner || actor.highestPosition > target.highestPosition);
  const editableRoles = manageableTarget
    ? roles.filter((r) => !r.is_everyone && canManageRole(actor, r.position, can('MANAGE_ROLES')))
    : [];
  const targetIsAdmin = roles.some(
    (r) =>
      (r.is_everyone || member.roles.some((item) => item.id === r.id)) &&
      (Number(r.permissions_bitmask) & Permission.ADMINISTRATOR) !== 0,
  );
  return (
    <div className="server-member-actions">
      {can('MANAGE_ROLES') && editableRoles.length > 0 && (
        <details>
          <summary>Cargos</summary>
          {editableRoles.map((r) => (
            <label key={r.id}>
              <input
                type="checkbox"
                checked={member.roles.some((item) => item.id === r.id)}
                disabled={pending}
                onChange={() =>
                  void execute(() =>
                    assignRole(
                      serverId,
                      member.user.id,
                      r.id,
                      member.roles.some((item) => item.id === r.id),
                    ),
                  )
                }
              />{' '}
              {r.name}
            </label>
          ))}
        </details>
      )}
      {actions.timeout && !targetIsAdmin && (
        <label>
          Castigo{' '}
          <select
            defaultValue=""
            disabled={pending}
            onChange={(e) => {
              const value = e.target.value;
              e.target.value = '';
              if (value)
                void execute(() =>
                  moderate(
                    serverId,
                    member.user.id,
                    'timeout',
                    value === 'remove' ? null : Number(value),
                  ),
                );
            }}
          >
            <option value="">Escolher</option>
            <option value="1">60 segundos</option>
            <option value="5">5 minutos</option>
            <option value="10">10 minutos</option>
            <option value="60">1 hora</option>
            <option value="1440">1 dia</option>
            <option value="10080">1 semana</option>
            <option value="remove">Remover castigo</option>
          </select>
        </label>
      )}
      {actions.kick && (
        <button
          type="button"
          className="btn btn-danger"
          disabled={pending}
          onClick={() => {
            if (window.confirm(`Expulsar ${member.user.displayName}?`))
              void execute(() => moderate(serverId, member.user.id, 'kick'));
          }}
        >
          Expulsar
        </button>
      )}
      {actions.ban && (
        <button
          type="button"
          className="btn btn-danger"
          disabled={pending}
          onClick={() => {
            const reason = window.prompt(
              `Motivo opcional para banir ${member.user.displayName}:`,
              '',
            );
            if (reason !== null && window.confirm(`Banir ${member.user.displayName}?`))
              void execute(() => moderate(serverId, member.user.id, 'ban', reason.trim() || null));
          }}
        >
          Banir
        </button>
      )}
    </div>
  );
}

export function ProfileMemberControls({
  server,
  memberId,
  can,
}: {
  server: ServerSummary;
  memberId: string;
  can: Can;
}) {
  const { roles, members, actor, userId } = useManagement(server);
  const client = useQueryClient();
  const [error, setError] = useState('');
  const member = members.data?.members.find((item) => item.user.id === memberId);
  const run = async (fn: () => Promise<void>) => {
    setError('');
    try {
      await fn();
      await broadcastPermissionsChanged(server.id);
      await client.invalidateQueries({ queryKey: serverKeys.members(userId, server.id) });
    } catch (e) {
      setError(messageOf(e));
    }
  };
  if (!member || !roles.data) return null;
  return (
    <>
      {error && <p role="alert">{error}</p>}
      <MemberControls
        member={member}
        actor={actor}
        roles={roles.data}
        can={can}
        run={run}
        serverId={server.id}
      />
    </>
  );
}

function Bans({ server }: { server: ServerSummary }) {
  const client = useQueryClient();
  const userId = useUserId();
  const [error, setError] = useState('');
  const [pendingId, setPendingId] = useState<string | null>(null);
  const key = ['server-bans', userId, server.id];
  const bans = useQuery({ queryKey: key, queryFn: () => loadBans(server.id) });
  const unban = async (id: string) => {
    setPendingId(id);
    try {
      await moderate(server.id, id, 'unban');
      await client.invalidateQueries({ queryKey: key });
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setPendingId(null);
    }
  };
  return (
    <>
      <h2 className="settings-title">Banimentos</h2>
      {(error || bans.isError) && <p role="alert">{error || messageOf(bans.error)}</p>}
      {bans.isSuccess && !bans.data.length && <p>Nenhum banimento.</p>}
      {bans.data?.map((b) => (
        <section className="settings-card" key={b.user_id}>
          <strong>{b.name}</strong>
          <p>
            {b.reason || 'Sem motivo informado'} ·{' '}
            {new Date(b.created_at).toLocaleDateString('pt-BR')}
          </p>
          <button
            className="btn"
            type="button"
            disabled={pendingId !== null}
            onClick={() => void unban(b.user_id)}
          >
            Desbanir
          </button>
        </section>
      ))}
    </>
  );
}
