import { Check, Copy } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Modal, ModalActions } from '../../components/Modal';
import { messageOf } from '../../lib/errors';
import { useUserId } from '../auth/useAuth';
import { validateServerName } from '../channels/channelName';
import { buildInviteUrl, extractInviteCode, PUBLIC_APP_URL } from '../invites/inviteCode';
import { useCurrentUser } from '../profile/useCurrentUser';
import { IconPicker } from './IconPicker';
import {
  changeServerIcon,
  createInvite,
  createServer,
  deleteServer,
  leaveServer,
  updateServer,
} from './serverApi';
import { serverInitials, type ServerSummary } from './serverModel';
import { useServerInvalidation } from './useServers';

// ---------------------------------------------------------------------------
// Botão + : criar servidor ou entrar com convite
// ---------------------------------------------------------------------------

export function AddServerModal({
  initialMode = 'create',
  onClose,
}: {
  initialMode?: 'create' | 'join';
  onClose: () => void;
}) {
  const [mode, setMode] = useState(initialMode);
  return mode === 'create' ? (
    <CreateServerModal onClose={onClose} onSwitch={() => setMode('join')} />
  ) : (
    <JoinInviteModal onClose={onClose} onSwitch={() => setMode('create')} />
  );
}

function CreateServerModal({ onClose, onSwitch }: { onClose: () => void; onSwitch: () => void }) {
  const me = useCurrentUser();
  const navigate = useNavigate();
  const invalidate = useServerInvalidation();
  const [name, setName] = useState(() =>
    me.id === 'loading' ? '' : `Servidor de ${me.displayName}`.slice(0, 80),
  );
  const [icon, setIcon] = useState<File | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ path: string; iconError: string } | null>(null);

  const nameError = validateServerName(name);

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (nameError) return setError(nameError);
    setBusy(true);
    setError(null);
    try {
      const { serverId, channelId } = await createServer(name);
      const path = `/channels/${serverId}/${channelId}`;
      let iconError: string | null = null;
      if (icon instanceof File) {
        // O caminho do ícone precisa do server_id: envia depois de criar.
        try {
          await changeServerIcon(serverId, icon, null);
        } catch (err) {
          iconError = messageOf(err);
        }
      }
      await invalidate.servers();
      if (iconError) {
        setCreated({ path, iconError });
        setBusy(false);
        return;
      }
      onClose();
      void navigate(path);
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };

  if (created) {
    return (
      <Modal title="Servidor criado" onClose={onClose}>
        <p className="modal-notice">
          O servidor foi criado, mas o ícone não foi enviado: {created.iconError} Você pode tentar
          de novo em Configurações do servidor.
        </p>
        <ModalActions>
          <button
            type="button"
            className="btn btn-primary"
            data-autofocus
            onClick={() => {
              onClose();
              void navigate(created.path);
            }}
          >
            Ir para o servidor
          </button>
        </ModalActions>
      </Modal>
    );
  }

  return (
    <Modal
      title="Criar servidor"
      description="Dê um nome e, se quiser, um ícone. Você pode mudar os dois depois."
      onClose={onClose}
      busy={busy}
    >
      <form onSubmit={onSubmit} noValidate>
        <IconPicker
          currentUrl={null}
          initials={serverInitials(name || '?')}
          value={icon}
          onChange={setIcon}
          disabled={busy}
        />
        <div className="field">
          <label htmlFor="server-name">Nome do servidor</label>
          <input
            id="server-name"
            maxLength={80}
            value={name}
            aria-invalid={Boolean(error && nameError) || undefined}
            onChange={(e) => setName(e.target.value)}
            disabled={busy}
          />
        </div>
        {error && (
          <p className="modal-notice" role="alert">
            {error}
          </p>
        )}
        <ModalActions>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Criando…' : 'Criar servidor'}
          </button>
        </ModalActions>
      </form>
      <p className="modal-switch">
        Já tem um convite?{' '}
        <button type="button" className="modal-link" onClick={onSwitch} disabled={busy}>
          Entrar com convite
        </button>
      </p>
    </Modal>
  );
}

function JoinInviteModal({ onClose, onSwitch }: { onClose: () => void; onSwitch: () => void }) {
  const navigate = useNavigate();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const code = extractInviteCode(value);
    if (!code) {
      return setError(
        'Não encontramos um convite aí. Cole o link completo (…/#/invite/código) ou só o código.',
      );
    }
    onClose();
    void navigate(`/invite/${code}`);
  };

  return (
    <Modal
      title="Entrar com convite"
      description="Cole o link do convite ou só o código. Você vê o servidor antes de entrar."
      onClose={onClose}
    >
      <form onSubmit={onSubmit} noValidate>
        <div className="field">
          <label htmlFor="invite-input">Link ou código do convite</label>
          <input
            id="invite-input"
            autoComplete="off"
            spellCheck={false}
            placeholder={`${PUBLIC_APP_URL}#/invite/ab12cd34`}
            value={value}
            aria-invalid={Boolean(error) || undefined}
            onChange={(e) => {
              setValue(e.target.value);
              setError(null);
            }}
          />
          <p className="field-msg is-muted">Exemplos: ab12cd34 ou o link completo.</p>
        </div>
        {error && (
          <p className="modal-notice" role="alert">
            {error}
          </p>
        )}
        <ModalActions>
          <button type="button" className="btn" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary" disabled={!value.trim()}>
            Ver convite
          </button>
        </ModalActions>
      </form>
      <p className="modal-switch">
        Quer começar do zero?{' '}
        <button type="button" className="modal-link" onClick={onSwitch}>
          Criar servidor
        </button>
      </p>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Convidar pessoas
// ---------------------------------------------------------------------------

const EXPIRY_OPTIONS = [
  { hours: 1, label: '1 hora' },
  { hours: 24, label: '24 horas' },
  { hours: 168, label: '7 dias' },
  { hours: 0, label: 'Nunca' },
];
const USES_OPTIONS = [0, 1, 5, 10, 25, 50, 100];

function inviteBase(): string {
  return import.meta.env.DEV
    ? `${window.location.origin}${import.meta.env.BASE_URL}`
    : PUBLIC_APP_URL;
}

export function InviteModal({ server, onClose }: { server: ServerSummary; onClose: () => void }) {
  const [hours, setHours] = useState(168);
  const [maxUses, setMaxUses] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const generate = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setCopied(false);
    try {
      const invite = await createInvite(server.id, hours, maxUses > 0 ? maxUses : null);
      setLink(buildInviteUrl(invite.code, inviteBase()));
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      document.querySelector<HTMLInputElement>('#invite-link')?.select();
      setError('Não deu para copiar automaticamente. O link está selecionado: use Ctrl+C.');
    }
  };

  const summary = [
    hours === 0
      ? 'Não expira'
      : `Expira em ${EXPIRY_OPTIONS.find((o) => o.hours === hours)?.label}`,
    maxUses > 0 ? `até ${maxUses} ${maxUses === 1 ? 'uso' : 'usos'}` : 'usos ilimitados',
  ].join(' · ');

  return (
    <Modal
      title={`Convidar pessoas para ${server.name}`}
      description="Escolha a validade e, se quiser, um limite de usos. Depois é só copiar o link."
      onClose={onClose}
      busy={busy}
      size="md"
    >
      <form onSubmit={generate} noValidate>
        <div className="field">
          <label htmlFor="invite-expiry">Expira em</label>
          <select
            id="invite-expiry"
            value={hours}
            disabled={busy}
            onChange={(e) => {
              setHours(Number(e.target.value));
              setLink(null);
            }}
          >
            {EXPIRY_OPTIONS.map((o) => (
              <option key={o.hours} value={o.hours}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="invite-uses">Limite de usos</label>
          <select
            id="invite-uses"
            value={maxUses}
            disabled={busy}
            onChange={(e) => {
              setMaxUses(Number(e.target.value));
              setLink(null);
            }}
          >
            {USES_OPTIONS.map((n) => (
              <option key={n} value={n}>
                {n === 0 ? 'Sem limite' : `${n} ${n === 1 ? 'uso' : 'usos'}`}
              </option>
            ))}
          </select>
        </div>

        {link && (
          <div className="field">
            <label htmlFor="invite-link">Link do convite</label>
            <div className="invite-link-row">
              <input id="invite-link" readOnly value={link} onFocus={(e) => e.target.select()} />
              <button type="button" className="btn btn-primary" onClick={copy}>
                {copied ? (
                  <Check size={14} aria-hidden="true" />
                ) : (
                  <Copy size={14} aria-hidden="true" />
                )}
                {copied ? 'Copiado' : 'Copiar'}
              </button>
            </div>
            <p className="field-msg is-muted" aria-live="polite">
              {copied ? 'Link copiado. ' : ''}
              {summary}
            </p>
          </div>
        )}

        {error && (
          <p className="modal-notice" role="alert">
            {error}
          </p>
        )}
        <ModalActions>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            Fechar
          </button>
          <button type="submit" className={link ? 'btn' : 'btn btn-primary'} disabled={busy}>
            {busy ? 'Gerando…' : link ? 'Gerar outro link' : 'Gerar link'}
          </button>
        </ModalActions>
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Configurações do servidor (nome e ícone)
// ---------------------------------------------------------------------------

export function ServerSettingsModal({
  server,
  onClose,
}: {
  server: ServerSummary;
  onClose: () => void;
}) {
  const invalidate = useServerInvalidation();
  const [name, setName] = useState(server.name);
  const [icon, setIcon] = useState<File | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nameChanged = name.trim() !== server.name;
  const dirty = nameChanged || icon !== undefined;

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const nameError = validateServerName(name);
    if (nameError) return setError(nameError);
    setBusy(true);
    setError(null);
    try {
      if (nameChanged) await updateServer(server.id, { name: name.trim() });
      if (icon !== undefined) await changeServerIcon(server.id, icon, server.iconUrl);
      await invalidate.servers();
      onClose();
    } catch (err) {
      await invalidate.servers();
      setError(messageOf(err));
      setBusy(false);
    }
  };

  return (
    <Modal title="Configurações do servidor" onClose={onClose} busy={busy}>
      <form onSubmit={onSubmit} noValidate>
        <IconPicker
          currentUrl={server.iconUrl}
          initials={serverInitials(name || server.name)}
          value={icon}
          onChange={setIcon}
          disabled={busy}
        />
        <div className="field">
          <label htmlFor="server-rename">Nome do servidor</label>
          <input
            id="server-rename"
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={busy}
          />
        </div>
        {error && (
          <p className="modal-notice" role="alert">
            {error}
          </p>
        )}
        <ModalActions>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy || !dirty}>
            {busy ? 'Salvando…' : 'Salvar'}
          </button>
        </ModalActions>
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Sair / excluir
// ---------------------------------------------------------------------------

function useAfterServerGone() {
  const navigate = useNavigate();
  const invalidate = useServerInvalidation();
  return async (serverId: string) => {
    void navigate('/channels/@me', { replace: true });
    invalidate.forget(serverId);
    await invalidate.servers();
  };
}

export function LeaveServerModal({
  server,
  onClose,
  onDeleteInstead,
}: {
  server: ServerSummary;
  onClose: () => void;
  onDeleteInstead: () => void;
}) {
  const userId = useUserId();
  const afterGone = useAfterServerGone();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isOwner = server.ownerId === userId;

  if (isOwner) {
    return (
      <Modal title="Você é o dono deste servidor" onClose={onClose}>
        <p className="modal-desc">
          O dono não pode sair de <strong>{server.name}</strong>. Se não quiser mais o servidor, a
          única opção é excluí-lo — isso apaga canais, convites e mensagens para todos os membros.
        </p>
        <ModalActions>
          <button type="button" className="btn" onClick={onClose} data-autofocus>
            Entendi
          </button>
          <button type="button" className="btn btn-danger" onClick={onDeleteInstead}>
            Excluir servidor
          </button>
        </ModalActions>
      </Modal>
    );
  }

  const onLeave = async () => {
    if (!userId) return;
    setBusy(true);
    setError(null);
    try {
      await leaveServer(server.id, userId);
      onClose();
      await afterGone(server.id);
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };

  return (
    <Modal title={`Sair de ${server.name}?`} onClose={onClose} busy={busy}>
      <p className="modal-desc">
        Você deixa de ver os canais deste servidor. Para voltar, vai precisar de um novo convite.
      </p>
      {error && (
        <p className="modal-notice" role="alert">
          {error}
        </p>
      )}
      <ModalActions>
        <button type="button" className="btn" onClick={onClose} disabled={busy} data-autofocus>
          Cancelar
        </button>
        <button type="button" className="btn btn-danger" onClick={onLeave} disabled={busy}>
          {busy ? 'Saindo…' : 'Sair do servidor'}
        </button>
      </ModalActions>
    </Modal>
  );
}

export function DeleteServerModal({
  server,
  onClose,
}: {
  server: ServerSummary;
  onClose: () => void;
}) {
  const afterGone = useAfterServerGone();
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const matches = typed.trim() === server.name.trim();

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!matches) return setError('O nome digitado não confere.');
    setBusy(true);
    setError(null);
    try {
      await deleteServer(server.id, server.iconUrl);
      onClose();
      await afterGone(server.id);
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };

  return (
    <Modal title={`Excluir ${server.name}`} onClose={onClose} busy={busy}>
      <p className="modal-desc">
        Isso apaga o servidor, os canais, os convites e as mensagens para todos.{' '}
        <strong>Não dá para desfazer.</strong>
      </p>
      <form onSubmit={onSubmit} noValidate>
        <div className="field">
          <label htmlFor="delete-confirm">
            Para confirmar, digite o nome do servidor: <strong>{server.name}</strong>
          </label>
          <input
            id="delete-confirm"
            autoComplete="off"
            value={typed}
            onChange={(e) => {
              setTyped(e.target.value);
              setError(null);
            }}
            disabled={busy}
          />
        </div>
        {error && (
          <p className="modal-notice" role="alert">
            {error}
          </p>
        )}
        <ModalActions>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-danger" disabled={busy || !matches}>
            {busy ? 'Excluindo…' : 'Excluir servidor'}
          </button>
        </ModalActions>
      </form>
    </Modal>
  );
}
