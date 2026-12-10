import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { useUserId } from '../auth/useAuth';
import { openDm } from '../friends/socialApi';
import { socialKeys } from '../friends/useSocialData';
import { ProfileCard } from '../profile/ProfileCard';
import { messageOf } from '../../lib/errors';
import type { User } from '../../types/domain';
import type { PresenceStatus } from '../../types/domain';
import { groupMembers } from './memberGroups';
import { roleStyle } from '../messages/mentionColors';
import { useThemeSettings } from '../settings/useThemeSettings';
import { Clock, Crown } from 'lucide-react';
import { Avatar } from '../../components/Avatar';
import { memberDisplayRole, type ServerMember } from './serverModel';
import type { ServerSummary } from './serverModel';
import type { PermissionName } from '../../lib/permissions';
import { ProfileMemberControls } from './ServerSettings';
import { useTimedOut } from './useTimedOut';
import './MemberList.css';

interface Props {
  id: string;
  /** `undefined` enquanto carrega. */
  members: ServerMember[] | undefined;
  error: string | null;
  online: Record<string, PresenceStatus>;
  server: ServerSummary;
  can: (name: PermissionName) => boolean;
}

const STATUS_LABEL: Record<PresenceStatus, string> = {
  online: 'Online',
  idle: 'Ausente',
  dnd: 'N\u00e3o perturbe',
  offline: 'Offline',
};

function TimeoutIcon({ until }: { until: string | null }) {
  const timedOut = useTimedOut(until);
  return timedOut ? <Clock size={13} aria-label="Membro em castigo" /> : null;
}

export function MemberList({ id, members, error, online, server, can }: Props) {
  const { themeMode } = useThemeSettings();
  const [selected, setSelected] = useState<User | null>(null);
  const [profileError, setProfileError] = useState('');
  const navigate = useNavigate();
  const client = useQueryClient();
  const userId = useUserId();
  const startDm = async (user: User) => {
    try {
      const id = await openDm(user.id);
      await client.invalidateQueries({ queryKey: socialKeys.dms(userId) });
      setSelected(null);
      navigate(`/channels/@me/${id}`);
    } catch (e) {
      setProfileError(messageOf(e));
    }
  };
  const groups = members ? groupMembers(members, online) : [];

  return (
    <aside className="right-panel" id={id} aria-label="Membros">
      <div className="right-header">
        <span>Membros</span>
        {members && <span className="right-count">{members.length}</span>}
      </div>
      <div className="members-body">
        {error && (
          <p className="member-note" role="alert">
            {error}
          </p>
        )}
        {!members && !error && (
          <p className="member-note" aria-busy="true">
            Carregando membros…
          </p>
        )}
        {groups
          .filter((g) => g.list.length > 0)
          .map((group) => (
            <section key={group.key} aria-label={`${group.label}, ${group.list.length}`}>
              <h3 className="section-head member-group-head">
                {group.label} — {group.list.length}
              </h3>
              <ul className="member-list">
                {group.list.map((member) => {
                  const { user, isOwner } = member;
                  const topRole = memberDisplayRole(member);
                  return (
                    <li
                      key={user.id}
                      className={group.offline ? 'member-row is-offline' : 'member-row'}
                      onContextMenu={(event) => {
                        event.preventDefault();
                        setSelected(user);
                        setProfileError('');
                      }}
                    >
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`Abrir perfil de ${user.displayName}`}
                        onClick={() => {
                          setSelected(user);
                          setProfileError('');
                        }}
                      >
                        <Avatar user={user} status={online[user.id] ?? 'offline'} size={32} />
                      </button>
                      <span className="member-text">
                        <span className="member-name-row" style={roleStyle(topRole, themeMode)}>
                          <span className="member-name">{user.displayName}</span>
                          <TimeoutIcon until={member.timedOutUntil} />
                          {topRole?.badge && <span className="role-badge">{topRole.badge}</span>}
                          {isOwner && (
                            <Crown
                              size={13}
                              className="owner-crown"
                              aria-label="Dono do servidor"
                            />
                          )}
                        </span>
                        <span className="member-sub">
                          {user.customStatus || STATUS_LABEL[online[user.id] ?? 'offline']}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
      </div>
      {profileError && <p role="alert">{profileError}</p>}
      {selected && selected.id !== userId && (
        <ProfileCard
          user={selected}
          status={online[selected.id] ?? 'offline'}
          onClose={() => setSelected(null)}
          onMessage={() => void startDm(selected)}
        >
          <ProfileMemberControls server={server} memberId={selected.id} can={can} />
        </ProfileCard>
      )}
    </aside>
  );
}
