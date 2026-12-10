import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { messageOf } from '../../lib/errors';
import { Permission } from '../../lib/permissions';
import type { OverrideRow } from '../../types/database';
import { useUserId } from '../auth/useAuth';
import { loadOverrides, loadRoles, removeOverride, saveOverride } from '../servers/moderationApi';
import { getOverrideState, setOverrideState, type OverrideState } from '../servers/moderationModel';
import { permissionGroups } from '../servers/permissionLabels';
import { serverKeys, useServerMembers } from '../servers/useServers';
import { broadcastPermissionsChanged } from '../servers/permissionBroadcast';
import type { ServerChannel } from '../servers/serverModel';
import './ChannelOverrides.css';

export function ChannelOverrides({
  channel,
  ownerId,
}: {
  channel: ServerChannel;
  ownerId: string;
}) {
  const userId = useUserId();
  const client = useQueryClient();
  const key = ['channel-overrides', userId, channel.id];
  const overrides = useQuery({ queryKey: key, queryFn: () => loadOverrides(channel.id) });
  const roles = useQuery({
    queryKey: ['management-roles', userId, channel.serverId],
    queryFn: () => loadRoles(channel.serverId),
  });
  const members = useServerMembers(channel.serverId, ownerId);
  const [selected, setSelected] = useState('');
  const [candidate, setCandidate] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const rowId = (row: Pick<OverrideRow, 'target_id' | 'target_type'>) =>
    `${row.target_type}:${row.target_id}`;
  const targets = [
    ...(roles.data ?? []).map((r) => ({ id: `role:${r.id}`, label: r.name })),
    ...(members.data?.members ?? []).map((m) => ({
      id: `member:${m.user.id}`,
      label: m.user.displayName,
    })),
  ];
  const row = overrides.data?.find((item) => rowId(item) === selected);
  const everyone = roles.data?.find((r) => r.is_everyone);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
      await broadcastPermissionsChanged(channel.serverId);
      await Promise.all([
        client.invalidateQueries({ queryKey: key }),
        client.invalidateQueries({ queryKey: serverKeys.structure(userId, channel.serverId) }),
        client.invalidateQueries({ queryKey: ['channel-permissions', userId] }),
      ]);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  };
  const add = () => {
    const [target_type, target_id] = candidate.split(':');
    if ((target_type !== 'role' && target_type !== 'member') || !target_id) return;
    void run(async () => {
      await saveOverride(
        { channel_id: channel.id, target_type, target_id, allow_bitmask: 0, deny_bitmask: 0 },
        false,
      );
      setSelected(candidate);
      setCandidate('');
    });
  };
  const setState = (bit: number, state: OverrideState) => {
    if (!row) return;
    const masks = setOverrideState(Number(row.allow_bitmask), Number(row.deny_bitmask), bit, state);
    void run(() =>
      saveOverride({ ...row, allow_bitmask: masks.allow, deny_bitmask: masks.deny }, true),
    );
  };
  const makePrivate = () => {
    if (!everyone) return;
    const current = overrides.data?.find(
      (r) => r.target_type === 'role' && r.target_id === everyone.id,
    );
    const masks = setOverrideState(
      Number(current?.allow_bitmask ?? 0),
      Number(current?.deny_bitmask ?? 0),
      Permission.VIEW_CHANNEL,
      'deny',
    );
    void run(() =>
      saveOverride(
        {
          channel_id: channel.id,
          target_type: 'role',
          target_id: everyone.id,
          allow_bitmask: masks.allow,
          deny_bitmask: masks.deny,
        },
        Boolean(current),
      ),
    );
  };
  return (
    <div className="channel-overrides">
      <p>As permissões do canal podem negar ou permitir o acesso de cargos e membros.</p>
      {(error || roles.isError || members.isError || overrides.isError) && (
        <p role="alert">{error || messageOf(roles.error || members.error || overrides.error)}</p>
      )}
      <button
        type="button"
        className="btn"
        disabled={busy || !everyone || !overrides.isSuccess}
        onClick={makePrivate}
      >
        Canal privado
      </button>
      <div className="channel-overrides-add">
        <select
          aria-label="Cargo ou membro para adicionar"
          value={candidate}
          onChange={(e) => setCandidate(e.target.value)}
        >
          <option value="">Adicionar cargo ou membro</option>
          {targets
            .filter((t) => !overrides.data?.some((r) => rowId(r) === t.id))
            .map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
        </select>
        <button
          type="button"
          className="btn"
          disabled={!candidate || busy || !overrides.isSuccess}
          onClick={add}
        >
          Adicionar
        </button>
      </div>
      <div className="channel-overrides-list">
        {overrides.data?.map((r) => (
          <button
            key={rowId(r)}
            type="button"
            className="btn"
            aria-pressed={selected === rowId(r)}
            onClick={() => setSelected(rowId(r))}
          >
            {targets.find((t) => t.id === rowId(r))?.label ?? 'Usuário ou cargo removido'}
          </button>
        ))}
      </div>
      {row && (
        <>
          <h3>{targets.find((t) => t.id === selected)?.label ?? 'Sobrescrita'}</h3>
          <button
            type="button"
            className="btn btn-danger"
            disabled={busy}
            onClick={() => {
              if (window.confirm('Remover esta sobrescrita?'))
                void run(async () => {
                  await removeOverride(row);
                  setSelected('');
                });
            }}
          >
            Remover sobrescrita
          </button>
          {permissionGroups
            .filter((g) => g.title !== 'Avançado')
            .map((group) => (
              <fieldset key={group.title}>
                <legend>{group.title}</legend>
                {group.items.map((p) => {
                  const state = getOverrideState(
                    Number(row.allow_bitmask),
                    Number(row.deny_bitmask),
                    Permission[p.name],
                  );
                  return (
                    <div key={p.name} className="channel-override-row">
                      <span>
                        <strong>{p.label}</strong>
                        <small>{p.description}</small>
                      </span>
                      <div role="group" aria-label={p.label}>
                        {(['deny', 'inherit', 'allow'] as const).map((s) => (
                          <button
                            key={s}
                            type="button"
                            disabled={busy}
                            aria-label={
                              s === 'deny' ? 'Negar' : s === 'allow' ? 'Permitir' : 'Herdar'
                            }
                            aria-pressed={state === s}
                            className={`override-${s}`}
                            onClick={() => setState(Permission[p.name], s)}
                          >
                            {s === 'deny' ? '✕' : s === 'allow' ? '✓' : '/'}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </fieldset>
            ))}
        </>
      )}
    </div>
  );
}
