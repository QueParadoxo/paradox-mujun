import { useState } from 'react';
import { Avatar } from '../../../components/Avatar';
import { CURRENT_USER_ID, currentProfile, getUser } from '../../../mocks/data';
import type { PresenceStatus } from '../../../types/domain';

/**
 * Perfil — layout com dados fictícios e prévia ao vivo do cartão.
 * Nada é salvo; no Lote 1 os campos passam a gravar em `public.profiles`.
 */
export function ProfileSection() {
  const me = getUser(CURRENT_USER_ID);
  const [displayName, setDisplayName] = useState(me.displayName);
  const [initials, setInitials] = useState(me.initials);
  const [bannerColor, setBannerColor] = useState(currentProfile.bannerColor);
  const [cardColor, setCardColor] = useState(currentProfile.cardColor);
  const [status, setStatus] = useState<PresenceStatus>(me.status);
  const [emoji, setEmoji] = useState('🛡');
  const [customText, setCustomText] = useState('Testando Paradox Mujun');
  const [bio, setBio] = useState(currentProfile.bio);

  const name = displayName.trim() || me.displayName;
  const statusText = [emoji.trim(), customText.trim()].filter(Boolean).join(' ');

  return (
    <section aria-labelledby="settings-perfil">
      <h2 className="settings-title" id="settings-perfil" tabIndex={-1}>
        Perfil
      </h2>
      <p className="settings-desc">
        Personalize como os outros usuários veem você nos servidores e DMs. Todos os recursos são
        liberados.
      </p>

      <div className="profile-grid">
        <div className="settings-card">
          <div className="field">
            <label htmlFor="pf-name">Nome de exibição</label>
            <input
              id="pf-name"
              type="text"
              maxLength={40}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="pf-initials">Avatar (até 2 MB) · iniciais ou imagem</label>
            <div className="inline-fields">
              <input
                id="pf-initials"
                className="is-initials"
                type="text"
                maxLength={2}
                value={initials}
                onChange={(e) => setInitials(e.target.value.toUpperCase())}
              />
              <button type="button" className="btn" title="Disponível no Lote 1">
                Enviar avatar
              </button>
            </div>
          </div>

          <div className="field">
            <label htmlFor="pf-banner">Banner (até 2 MB) · cor ou imagem</label>
            <div className="inline-fields">
              <input
                id="pf-banner"
                type="color"
                value={bannerColor}
                onChange={(e) => setBannerColor(e.target.value)}
              />
              <button type="button" className="btn" title="Disponível no Lote 1">
                Enviar banner
              </button>
            </div>
          </div>

          <div className="field">
            <label htmlFor="pf-card">Cor do cartão</label>
            <div className="inline-fields">
              <input
                id="pf-card"
                type="color"
                value={cardColor}
                onChange={(e) => setCardColor(e.target.value)}
              />
              <span className="field-hint">Destaca a borda do seu cartão de perfil</span>
            </div>
          </div>

          <div className="field">
            <label htmlFor="pf-status">Status</label>
            <select
              id="pf-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as PresenceStatus)}
            >
              <option value="online">Online</option>
              <option value="idle">Ausente</option>
              <option value="dnd">Não perturbe</option>
              <option value="offline">Invisível</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="pf-custom">Status personalizado</label>
            <div className="inline-fields">
              <input
                className="is-emoji"
                type="text"
                maxLength={4}
                aria-label="Emoji do status"
                value={emoji}
                onChange={(e) => setEmoji(e.target.value)}
              />
              <input
                id="pf-custom"
                type="text"
                maxLength={128}
                placeholder="O que você está fazendo?"
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
              />
            </div>
          </div>

          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor="pf-bio">Bio</label>
            <textarea
              id="pf-bio"
              maxLength={300}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
            />
          </div>
        </div>

        <div
          className="profile-preview-card"
          style={{ borderColor: cardColor }}
          aria-label="Prévia do cartão de perfil"
          role="group"
        >
          <div className="pv-banner" style={{ background: bannerColor }} />
          <div className="pv-body">
            <div className="pv-avatar-wrap">
              <Avatar
                user={{ ...me, initials: initials.trim() || name.charAt(0).toUpperCase() }}
                size={68}
                status={status}
                ringVar="--bg-elevated"
              />
              {statusText && <div className="pv-status-bubble">{statusText}</div>}
            </div>
            <div className="pv-name">{name}</div>
            <div className="pv-handle">@{me.username}</div>
            <div className="pv-bio-box">{bio || 'Sem bio definida.'}</div>
          </div>
        </div>
      </div>
    </section>
  );
}
