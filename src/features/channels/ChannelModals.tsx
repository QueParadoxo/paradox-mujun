import { Hash, Volume2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Modal, ModalActions } from '../../components/Modal';
import { messageOf } from '../../lib/errors';
import type { DbChannelType } from '../../types/database';
import {
  createCategory,
  createChannel,
  deleteCategory,
  deleteChannel,
  renameCategory,
  updateChannel,
} from '../servers/serverApi';
import {
  nextPosition,
  type ServerCategory,
  type ServerChannel,
  type ServerStructure,
} from '../servers/serverModel';
import { useServerInvalidation } from '../servers/useServers';
import { ChannelOverrides } from './ChannelOverrides';
import {
  CATEGORY_NAME_MAX,
  normalizeChannelName,
  TOPIC_MAX,
  validateCategoryName,
  validateChannelName,
} from './channelName';

function Notice({ error }: { error: string | null }) {
  return error ? (
    <p className="modal-notice" role="alert">
      {error}
    </p>
  ) : null;
}

// ---------------------------------------------------------------------------
// Canais
// ---------------------------------------------------------------------------

export function CreateChannelModal({
  serverId,
  structure,
  defaultCategoryId,
  onClose,
}: {
  serverId: string;
  structure: ServerStructure;
  defaultCategoryId: string | null;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const invalidate = useServerInvalidation();
  const [type, setType] = useState<DbChannelType>('text');
  const [rawName, setRawName] = useState('');
  const [categoryId, setCategoryId] = useState<string>(defaultCategoryId ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const name = normalizeChannelName(rawName, type);

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const nameError = validateChannelName(name);
    if (nameError) return setError(nameError);
    setBusy(true);
    setError(null);
    const target = categoryId || null;
    const siblings = target
      ? (structure.categories.find((c) => c.id === target)?.channels ?? [])
      : structure.uncategorized;
    try {
      const { id } = await createChannel({
        server_id: serverId,
        category_id: target,
        name,
        type,
        position: nextPosition(siblings),
      });
      await invalidate.structure(serverId);
      onClose();
      if (type === 'text') void navigate(`/channels/${serverId}/${id}`);
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };

  return (
    <Modal title="Criar canal" onClose={onClose} busy={busy}>
      <form onSubmit={onSubmit} noValidate>
        <fieldset className="choice-list">
          <legend className="field-label">Tipo do canal</legend>
          <label className="choice">
            <input
              type="radio"
              name="channel-type"
              value="text"
              checked={type === 'text'}
              onChange={() => setType('text')}
              disabled={busy}
            />
            <Hash size={18} aria-hidden="true" />
            <span>
              Texto
              <small>Mensagens, imagens e links</small>
            </span>
          </label>
          <label className="choice">
            <input
              type="radio"
              name="channel-type"
              value="voice"
              checked={type === 'voice'}
              onChange={() => setType('voice')}
              disabled={busy}
            />
            <Volume2 size={18} aria-hidden="true" />
            <span>
              Voz
              <small>Entrar na voz chega no Lote 6</small>
            </span>
          </label>
        </fieldset>
        <div className="field">
          <label htmlFor="channel-name">Nome do canal</label>
          <input
            id="channel-name"
            maxLength={80}
            placeholder={type === 'text' ? 'novo-canal' : 'Sala de voz'}
            value={rawName}
            onChange={(e) => {
              setRawName(e.target.value);
              setError(null);
            }}
            disabled={busy}
            data-autofocus
          />
          {type === 'text' && rawName && name !== rawName && (
            <p className="field-msg is-muted">Vai ficar assim: #{name || '…'}</p>
          )}
        </div>
        <div className="field">
          <label htmlFor="channel-category">Categoria</label>
          <select
            id="channel-category"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            disabled={busy}
          >
            <option value="">Sem categoria</option>
            {structure.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <Notice error={error} />
        <ModalActions>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy || !name}>
            {busy ? 'Criando…' : 'Criar canal'}
          </button>
        </ModalActions>
      </form>
    </Modal>
  );
}

export function EditChannelModal({
  channel,
  ownerId,
  onClose,
}: {
  channel: ServerChannel;
  ownerId: string;
  onClose: () => void;
}) {
  const invalidate = useServerInvalidation();
  const [rawName, setRawName] = useState(channel.name);
  const [topic, setTopic] = useState(channel.topic);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'overview' | 'permissions'>('overview');

  const name = normalizeChannelName(rawName, channel.type);
  const dirty = name !== channel.name || topic.trim() !== channel.topic;
  const label = channel.type === 'text' ? `#${channel.name}` : channel.name;

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      await invalidate.structure(channel.serverId);
      onClose();
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const nameError = validateChannelName(name);
    if (nameError) return setError(nameError);
    void run(() =>
      updateChannel(channel.id, {
        name,
        ...(channel.type === 'text' ? { topic: topic.trim() } : {}),
      }),
    );
  };

  if (confirmDelete) {
    return (
      <Modal title={`Excluir ${label}?`} onClose={onClose} busy={busy}>
        <p className="modal-desc">
          O canal e as mensagens dele somem para todos. <strong>Não dá para desfazer.</strong>
        </p>
        <Notice error={error} />
        <ModalActions>
          <button
            type="button"
            className="btn"
            onClick={() => setConfirmDelete(false)}
            disabled={busy}
            data-autofocus
          >
            Voltar
          </button>
          <button
            type="button"
            className="btn btn-danger"
            disabled={busy}
            onClick={() => void run(() => deleteChannel(channel.id))}
          >
            {busy ? 'Excluindo…' : 'Excluir canal'}
          </button>
        </ModalActions>
      </Modal>
    );
  }

  return (
    <Modal title={`Editar ${label}`} onClose={onClose} busy={busy}>
      <div role="tablist" aria-label="Configurações do canal">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'overview'}
          onClick={() => setTab('overview')}
        >
          Visão geral
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'permissions'}
          onClick={() => setTab('permissions')}
        >
          Permissões
        </button>
      </div>
      {tab === 'permissions' ? (
        <ChannelOverrides channel={channel} ownerId={ownerId} />
      ) : (
        <form onSubmit={onSubmit} noValidate>
          <div className="field">
            <label htmlFor="edit-channel-name">Nome do canal</label>
            <input
              id="edit-channel-name"
              maxLength={80}
              value={rawName}
              onChange={(e) => {
                setRawName(e.target.value);
                setError(null);
              }}
              disabled={busy}
            />
            {channel.type === 'text' && rawName && name !== rawName && (
              <p className="field-msg is-muted">Vai ficar assim: #{name || '…'}</p>
            )}
          </div>
          {channel.type === 'text' && (
            <div className="field">
              <label htmlFor="edit-channel-topic">Tópico</label>
              <textarea
                id="edit-channel-topic"
                maxLength={TOPIC_MAX}
                placeholder="Do que se fala neste canal?"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                disabled={busy}
              />
              <p className="field-msg is-muted">
                {topic.length}/{TOPIC_MAX}
              </p>
            </div>
          )}
          <Notice error={error} />
          <ModalActions>
            <button
              type="button"
              className="btn btn-danger spacer"
              onClick={() => {
                setError(null);
                setConfirmDelete(true);
              }}
              disabled={busy}
            >
              Excluir canal
            </button>
            <button type="button" className="btn" onClick={onClose} disabled={busy}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy || !dirty || !name}>
              {busy ? 'Salvando…' : 'Salvar'}
            </button>
          </ModalActions>
        </form>
      )}
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Categorias
// ---------------------------------------------------------------------------

export function CategoryModal({
  serverId,
  structure,
  category,
  startWithDelete = false,
  onClose,
}: {
  serverId: string;
  structure: ServerStructure;
  /** Sem categoria = criar uma nova. */
  category?: ServerCategory;
  startWithDelete?: boolean;
  onClose: () => void;
}) {
  const invalidate = useServerInvalidation();
  const [name, setName] = useState(category?.name ?? '');
  const [confirmDelete, setConfirmDelete] = useState(startWithDelete && Boolean(category));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      await invalidate.structure(serverId);
      onClose();
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const nameError = validateCategoryName(name);
    if (nameError) return setError(nameError);
    void run(() =>
      category
        ? renameCategory(category.id, name)
        : createCategory(serverId, name, nextPosition(structure.categories)),
    );
  };

  if (category && confirmDelete) {
    const count = category.channels.length;
    return (
      <Modal title={`Excluir a categoria ${category.name}?`} onClose={onClose} busy={busy}>
        <p className="modal-desc">
          {count > 0
            ? `Os ${count === 1 ? 'canal dela continua' : `${count} canais dela continuam`} existindo, só que sem categoria.`
            : 'A categoria está vazia.'}
        </p>
        <Notice error={error} />
        <ModalActions>
          <button
            type="button"
            className="btn"
            onClick={() => (startWithDelete ? onClose() : setConfirmDelete(false))}
            disabled={busy}
            data-autofocus
          >
            {startWithDelete ? 'Cancelar' : 'Voltar'}
          </button>
          <button
            type="button"
            className="btn btn-danger"
            disabled={busy}
            onClick={() => void run(() => deleteCategory(category.id))}
          >
            {busy ? 'Excluindo…' : 'Excluir categoria'}
          </button>
        </ModalActions>
      </Modal>
    );
  }

  return (
    <Modal
      title={category ? 'Renomear categoria' : 'Criar categoria'}
      onClose={onClose}
      busy={busy}
    >
      <form onSubmit={onSubmit} noValidate>
        <div className="field">
          <label htmlFor="category-name">Nome da categoria</label>
          <input
            id="category-name"
            maxLength={CATEGORY_NAME_MAX}
            placeholder="Ex.: Projetos"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
            disabled={busy}
          />
        </div>
        <Notice error={error} />
        <ModalActions>
          {category && (
            <button
              type="button"
              className="btn btn-danger spacer"
              onClick={() => setConfirmDelete(true)}
              disabled={busy}
            >
              Excluir
            </button>
          )}
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={busy || !name.trim() || name.trim() === category?.name}
          >
            {busy ? 'Salvando…' : category ? 'Salvar' : 'Criar categoria'}
          </button>
        </ModalActions>
      </form>
    </Modal>
  );
}
