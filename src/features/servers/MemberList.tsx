import { roleStyle } from '../messages/mentionColors';
import { useThemeSettings } from '../settings/useThemeSettings';
import { Crown } from 'lucide-react';
import { Avatar } from '../../components/Avatar';
import { memberDisplayRole, type ServerMember } from './serverModel';
import './MemberList.css';

interface Props {
  id: string;
  /** `undefined` enquanto carrega. */
  members: ServerMember[] | undefined;
  error: string | null;
}

const byName = (a: ServerMember, b: ServerMember) =>
  a.user.displayName.localeCompare(b.user.displayName, 'pt-BR');

/** Membros reais agrupados em Dono / Membros (presença em tempo real chega no Lote 1B-2). */
export function MemberList({ id, members, error }: Props) {
  const { themeMode } = useThemeSettings();
  const groups = members
    ? [
        { key: 'owner', label: 'Dono', list: members.filter((m) => m.isOwner) },
        { key: 'members', label: 'Membros', list: members.filter((m) => !m.isOwner).sort(byName) },
      ]
    : [];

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
                    <li key={user.id} className="member-row">
                      <Avatar user={user} size={32} />
                      <span className="member-text">
                        <span className="member-name-row" style={roleStyle(topRole, themeMode)}>
                          <span className="member-name">{user.displayName}</span>
                          {topRole?.badge && <span className="role-badge">{topRole.badge}</span>}
                          {isOwner && (
                            <Crown
                              size={13}
                              className="owner-crown"
                              aria-label="Dono do servidor"
                            />
                          )}
                        </span>
                        <span className="member-sub">@{user.username}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
      </div>
    </aside>
  );
}
