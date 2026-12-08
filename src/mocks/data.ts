import type { Message, Role, User } from '../types/domain';
export const CURRENT_USER_ID = 'u-me';
const previewUser: User = {
  id: 'preview',
  displayName: 'Exemplo',
  username: 'exemplo',
  initials: 'EX',
  status: 'online',
  avatarStyle: 'neutral',
};
export const previewRoles: Role[] = [
  { id: 'r-owner', name: 'Dono', color: '#D99324', position: 3 },
  { id: 'r-mod', name: 'Moderador', color: '#23885D', badge: 'MOD', position: 2 },
  { id: 'r-member', name: '@everyone', color: null, position: 0 },
];
export function previewRoleOf(userId: string) {
  return previewRoles.find((r) => r.id === (userId === CURRENT_USER_ID ? 'r-owner' : 'r-mod'));
}
export const appearancePreviewMessages: Message[] = [
  {
    id: 'p1',
    authorId: 'preview',
    createdAt: new Date().toISOString(),
    content: [
      { type: 'broadcast', audience: 'here' },
      { type: 'text', text: ', veja a prévia do tema e do ' },
      { type: 'code', text: 'código' },
      { type: 'text', text: '.' },
    ],
  },
  {
    id: 'p2',
    authorId: CURRENT_USER_ID,
    createdAt: new Date().toISOString(),
    content: [
      { type: 'text', text: 'Prévia de ' },
      { type: 'mention', userId: 'preview' },
      { type: 'text', text: ' e do cargo ' },
      { type: 'roleMention', roleId: 'r-mod' },
      { type: 'text', text: '.' },
    ],
  },
];
export function getUser(id: string): User {
  return id === 'preview'
    ? previewUser
    : {
        id,
        displayName: 'Usuário',
        username: 'usuario',
        initials: '?',
        status: 'offline',
        avatarStyle: 'neutral',
      };
}
export const STATUS_LABEL: Record<User['status'], string> = {
  online: 'Online',
  idle: 'Ausente',
  dnd: 'Não perturbe',
  offline: 'Offline',
};
