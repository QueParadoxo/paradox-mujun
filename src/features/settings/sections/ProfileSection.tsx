import { ImagePlus, Trash2 } from 'lucide-react';
import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Avatar } from '../../../components/Avatar';
import { messageOf } from '../../../lib/errors';
import { normalizeHex } from '../../../lib/theme';
import {
  BIO_MAX,
  CUSTOM_STATUS_EMOJI_MAX,
  CUSTOM_STATUS_TEXT_MAX,
  DISPLAY_NAME_MAX,
  validateDisplayName,
} from '../../../lib/validation';
import type { DbUserStatus, ProfileRow, ProfileUpdate } from '../../../types/database';
import { type ProfileImageKind } from '../../profile/profileApi';
import { customStatusOf, initialsOf, presenceFromDb } from '../../profile/profileMapping';
import { useMyProfile, useProfileImage, useUpdateMyProfile } from '../../profile/useProfile';

const STATUS_OPTIONS: { value: DbUserStatus; label: string }[] = [
  { value: 'online', label: 'Online' },
  { value: 'idle', label: 'Ausente' },
  { value: 'dnd', label: 'Não perturbe' },
  { value: 'invisible', label: 'Invisível' },
];

/** Perfil: edita `public.profiles` com prévia ao vivo do cartão. */
export default function ProfileSection() {
  const { data, error, isPending, refetch } = useMyProfile();

  return (
    <section aria-labelledby="settings-perfil">
      <h2 className="settings-title" id="settings-perfil" tabIndex={-1}>
        Perfil
      </h2>
      <p className="settings-desc">
        Personalize como os outros usuários veem você nos servidores e DMs. Todos os recursos são
        liberados.
      </p>
      {isPending && <p className="muted">Carregando perfil…</p>}
      {error && (
        <div className="settings-alert" role="alert">
          {messageOf(error)}{' '}
          <button type="button" className="btn" onClick={() => void refetch()}>
            Tentar de novo
          </button>
        </div>
      )}
      {data && <ProfileEditor key={data.id} profile={data} />}
    </section>
  );
}

interface Draft {
  displayName: string;
  bio: string;
  accentColor: string | null;
  status: DbUserStatus;
  emoji: string;
  customText: string;
}

function draftFrom(profile: ProfileRow): Draft {
  return {
    displayName: profile.display_name,
    bio: profile.bio,
    accentColor: profile.accent_color,
    status: profile.status_preference,
    emoji: profile.custom_status_emoji ?? '',
    customText: profile.custom_status_text ?? '',
  };
}

function patchFrom(draft: Draft): ProfileUpdate {
  return {
    display_name: draft.displayName.trim(),
    bio: draft.bio.trim(),
    accent_color: draft.accentColor,
    status_preference: draft.status,
    custom_status_emoji: draft.emoji.trim() || null,
    custom_status_text: draft.customText.trim() || null,
  };
}

function ProfileEditor({ profile }: { profile: ProfileRow }) {
  const [draft, setDraft] = useState<Draft>(() => draftFrom(profile));
  const [saved, setSaved] = useState(false);
  const update = useUpdateMyProfile();
  const saved0 = draftFrom(profile);
  const dirty = JSON.stringify(patchFrom(draft)) !== JSON.stringify(patchFrom(saved0));
  const nameError = validateDisplayName(draft.displayName, { required: true });

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    setSaved(false);
  };

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (nameError || !dirty) return;
    update.mutate(patchFrom(draft), { onSuccess: () => setSaved(true) });
  };

  const name = draft.displayName.trim() || profile.username;
  const statusText = customStatusOf({
    custom_status_emoji: draft.emoji,
    custom_status_text: draft.customText,
  });
  const cardColor = draft.accentColor ?? undefined;

  return (
    <div className="profile-grid">
      <form className="settings-card" onSubmit={onSubmit} noValidate>
        <div className="field">
          <label htmlFor="pf-name">Nome de exibição</label>
          <input
            id="pf-name"
            type="text"
            maxLength={DISPLAY_NAME_MAX}
            value={draft.displayName}
            aria-invalid={Boolean(nameError)}
            aria-describedby={nameError ? 'pf-name-msg' : undefined}
            onChange={(e) => set('displayName', e.target.value)}
          />
          {nameError && (
            <p className="field-msg is-error" id="pf-name-msg">
              {nameError}
            </p>
          )}
        </div>

        <ImageField kind="avatar" label="Avatar" currentUrl={profile.avatar_url} />
        <ImageField kind="banner" label="Banner" currentUrl={profile.banner_url} />

        <div className="field">
          <label htmlFor="pf-card">Cor do cartão</label>
          <div className="inline-fields">
            <input
              id="pf-card"
              type="color"
              value={(draft.accentColor ?? '#7C3AED').toLowerCase()}
              onChange={(e) => set('accentColor', normalizeHex(e.target.value))}
            />
            <button
              type="button"
              className="btn"
              disabled={draft.accentColor === null}
              onClick={() => set('accentColor', null)}
            >
              Padrão
            </button>
            <span className="field-hint">Destaca a borda e o banner do seu cartão</span>
          </div>
        </div>

        <div className="field">
          <label htmlFor="pf-status">Status</label>
          <select
            id="pf-status"
            value={draft.status}
            onChange={(e) => set('status', e.target.value as DbUserStatus)}
          >
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="pf-custom">Status personalizado</label>
          <div className="inline-fields">
            <input
              className="is-emoji"
              type="text"
              maxLength={CUSTOM_STATUS_EMOJI_MAX}
              aria-label="Emoji do status"
              placeholder="🙂"
              value={draft.emoji}
              onChange={(e) => set('emoji', e.target.value)}
            />
            <input
              id="pf-custom"
              type="text"
              maxLength={CUSTOM_STATUS_TEXT_MAX}
              placeholder="O que você está fazendo?"
              value={draft.customText}
              onChange={(e) => set('customText', e.target.value)}
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="pf-bio">Bio</label>
          <textarea
            id="pf-bio"
            maxLength={BIO_MAX}
            value={draft.bio}
            onChange={(e) => set('bio', e.target.value)}
          />
          <p className="field-msg is-muted">
            {draft.bio.length}/{BIO_MAX}
          </p>
        </div>

        {update.error && (
          <p className="form-error" role="alert">
            {messageOf(update.error)}
          </p>
        )}
        {saved && !dirty && (
          <p className="form-ok" role="status">
            Perfil salvo.
          </p>
        )}
        <div className="button-row profile-actions">
          <button
            type="submit"
            className="btn btn-primary"
            disabled={!dirty || Boolean(nameError) || update.isPending}
          >
            {update.isPending ? 'Salvando…' : 'Salvar alterações'}
          </button>
          <button
            type="button"
            className="btn"
            disabled={!dirty || update.isPending}
            onClick={() => {
              setDraft(draftFrom(profile));
              update.reset();
            }}
          >
            Descartar
          </button>
        </div>
      </form>

      <div
        className="profile-preview-card"
        style={cardColor ? { borderColor: cardColor } : undefined}
        aria-label="Prévia do cartão de perfil"
        role="group"
      >
        <div
          className="pv-banner"
          style={
            profile.banner_url
              ? { backgroundImage: `url("${profile.banner_url}")` }
              : cardColor
                ? { background: cardColor }
                : undefined
          }
        />
        <div className="pv-body">
          <div className="pv-avatar-wrap">
            <Avatar
              user={{
                displayName: name,
                initials: initialsOf(name),
                avatarStyle: 'gradient',
                avatarUrl: profile.avatar_url ?? undefined,
              }}
              size={68}
              status={presenceFromDb(draft.status)}
              ringVar="--bg-elevated"
            />
            {statusText && <div className="pv-status-bubble">{statusText}</div>}
          </div>
          <div className="pv-name">{name}</div>
          <div className="pv-handle">@{profile.username}</div>
          <div className="pv-bio-box">{draft.bio.trim() || 'Sem bio definida.'}</div>
        </div>
      </div>
    </div>
  );
}

/** Envio imediato de avatar/banner (até 2 MB depois de comprimir no navegador). */
function ImageField({
  kind,
  label,
  currentUrl,
}: {
  kind: ProfileImageKind;
  label: string;
  currentUrl: string | null;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const mutation = useProfileImage(kind);
  const id = `pf-${kind}`;

  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) mutation.mutate({ file, previousUrl: currentUrl });
  };

  return (
    <div className="field">
      <span className="field-label" id={`${id}-label`}>
        {label} (até 2 MB · JPG, PNG, WebP ou GIF)
      </span>
      <div className="inline-fields">
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="sr-only"
          tabIndex={-1}
          onChange={onFile}
        />
        <button
          type="button"
          className="btn"
          aria-describedby={`${id}-label`}
          disabled={mutation.isPending}
          onClick={() => inputRef.current?.click()}
        >
          <ImagePlus size={14} aria-hidden="true" />
          {mutation.isPending
            ? 'Enviando…'
            : currentUrl
              ? `Trocar ${label.toLowerCase()}`
              : `Enviar ${label.toLowerCase()}`}
        </button>
        {currentUrl && (
          <button
            type="button"
            className="btn"
            disabled={mutation.isPending}
            onClick={() => mutation.mutate({ file: null, previousUrl: currentUrl })}
          >
            <Trash2 size={14} aria-hidden="true" />
            Remover
          </button>
        )}
      </div>
      {mutation.error && (
        <p className="field-msg is-error" role="alert">
          {messageOf(mutation.error)}
        </p>
      )}
    </div>
  );
}
