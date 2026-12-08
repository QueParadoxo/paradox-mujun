import { Avatar } from '../../components/Avatar';
import { CURRENT_USER_ID, STATUS_LABEL, getUser } from '../../mocks/data';
import type { Role, Server, User } from '../../types/domain';
import './MemberList.css';

interface Props {
  server: Server;
  id: string;
}

interface Group {
  key: string;
  label: string;
  members: { user: User; role: Role | undefined }[];
}

/** Online agrupados por cargo (do mais alto ao mais baixo) + grupo Offline. */
export function MemberList({ server, id }: Props) {
  const roleById = new Map(server.roles.map((r) => [r.id, r]));
  const entries = server.members.map((m) => ({
    user: getUser(m.userId),
    role: roleById.get(m.roleId),
  }));
  const byName = (a: { user: User }, b: { user: User }) =>
    a.user.displayName.localeCompare(b.user.displayName, 'pt-BR');

  const groups: Group[] = [...server.roles]
    .sort((a, b) => b.position - a.position)
    .map((role) => ({
      key: role.id,
      label: role.groupLabel,
      members: entries
        .filter((e) => e.role?.id === role.id && e.user.status !== 'offline')
        .sort(byName),
    }));
  groups.push({
    key: 'offline',
    label: 'Offline',
    members: entries.filter((e) => e.user.status === 'offline').sort(byName),
  });

  return (
    <aside className="right-panel" id={id} aria-label="Membros">
      <div className="right-header">
        <span>Membros</span>
        <span className="right-count">{server.members.length}</span>
      </div>
      <div className="members-body">
        {groups
          .filter((g) => g.members.length > 0)
          .map((group) => (
            <section key={group.key} aria-label={`${group.label}, ${group.members.length}`}>
              <h3 className="section-head member-group-head">
                {group.label} — {group.members.length}
              </h3>
              <ul className="member-list">
                {group.members.map(({ user, role }) => (
                  <li
                    key={user.id}
                    className={user.status === 'offline' ? 'member-row is-offline' : 'member-row'}
                  >
                    <Avatar user={user} size={32} status={user.status} ringVar="--bg-right" />
                    <span className="member-text">
                      <span className="member-name-row">
                        <span
                          className={
                            role?.tone && user.status !== 'offline'
                              ? `member-name role-${role.tone}`
                              : 'member-name'
                          }
                        >
                          {user.displayName}
                        </span>
                        {user.id === CURRENT_USER_ID && <span className="soft-badge">VOCÊ</span>}
                      </span>
                      <span className="member-sub">
                        {user.status === 'offline'
                          ? STATUS_LABEL.offline
                          : (user.customStatus ?? STATUS_LABEL[user.status])}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
      </div>
    </aside>
  );
}
