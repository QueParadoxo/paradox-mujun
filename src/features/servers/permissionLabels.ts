import type { PermissionName } from '../../lib/permissions';

export const permissionGroups: {
  title: string;
  items: { name: PermissionName; label: string; description: string }[];
}[] = [
  {
    title: 'Gerais',
    items: [
      { name: 'VIEW_CHANNEL', label: 'Ver canais', description: 'Ver canais e ler o histórico.' },
      { name: 'CREATE_INVITE', label: 'Criar convites', description: 'Criar links de convite.' },
      {
        name: 'MANAGE_CHANNELS',
        label: 'Gerenciar canais',
        description: 'Criar e editar canais e suas permissões.',
      },
      {
        name: 'MANAGE_SERVER',
        label: 'Gerenciar servidor',
        description: 'Alterar as configurações do servidor.',
      },
      {
        name: 'MANAGE_ROLES',
        label: 'Gerenciar cargos',
        description: 'Gerenciar cargos abaixo do seu.',
      },
    ],
  },
  {
    title: 'Mensagens',
    items: [
      {
        name: 'SEND_MESSAGES',
        label: 'Enviar mensagens',
        description: 'Conversar nos canais de texto.',
      },
      { name: 'ATTACH_FILES', label: 'Anexar arquivos', description: 'Enviar imagens e arquivos.' },
      { name: 'ADD_REACTIONS', label: 'Adicionar reações', description: 'Reagir com emojis.' },
      {
        name: 'MENTION_EVERYONE',
        label: 'Mencionar todos',
        description: 'Usar @everyone e mencionar cargos.',
      },
      {
        name: 'MANAGE_MESSAGES',
        label: 'Gerenciar mensagens',
        description: 'Apagar mensagens de outros membros.',
      },
      {
        name: 'PIN_MESSAGES',
        label: 'Fixar mensagens',
        description: 'Fixar e desafixar mensagens.',
      },
    ],
  },
  {
    title: 'Voz',
    items: [
      { name: 'CONNECT_VOICE', label: 'Conectar', description: 'Entrar nos canais de voz.' },
      { name: 'SPEAK_VOICE', label: 'Falar', description: 'Transmitir áudio.' },
      {
        name: 'MUTE_MEMBERS',
        label: 'Silenciar membros',
        description: 'Silenciar outras pessoas na voz.',
      },
    ],
  },
  {
    title: 'Moderação',
    items: [
      {
        name: 'KICK_MEMBERS',
        label: 'Expulsar membros',
        description: 'Remover membros de hierarquia inferior.',
      },
      { name: 'BAN_MEMBERS', label: 'Banir membros', description: 'Banir e desbanir membros.' },
      {
        name: 'MODERATE_MEMBERS',
        label: 'Castigar membros',
        description: 'Aplicar ou remover castigo.',
      },
    ],
  },
  {
    title: 'Avançado',
    items: [
      {
        name: 'ADMINISTRATOR',
        label: 'Administrador',
        description: 'Concede todas as permissões e ignora restrições dos canais.',
      },
    ],
  },
];
