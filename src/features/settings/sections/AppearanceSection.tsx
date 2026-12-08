import { Check } from 'lucide-react';
import { useState, type KeyboardEvent } from 'react';
import { ACCENT_PRESETS, MIN_TEXT_RATIO, normalizeHex, type ThemeMode } from '../../../lib/theme';
import { appearancePreviewMessages, servers } from '../../../mocks/data';
import { MessageItem } from '../../messages/MessageItem';
import '../../messages/ChatArea.css';
import { useThemeSettings } from '../useThemeSettings';

const MODES: { id: ThemeMode; label: string; sub: string }[] = [
  { id: 'dark', label: 'Escuro', sub: 'Padrão obsidiana' },
  { id: 'light', label: 'Claro', sub: 'Leitura diurna' },
  { id: 'oled', label: 'OLED', sub: 'Preto absoluto' },
];

const MODE_NAME: Record<ThemeMode, string> = { dark: 'Escuro', light: 'Claro', oled: 'OLED' };

/** Aparência: modo, destaque, Padrão e prévia ao vivo (grava em user_settings). */
export default function AppearanceSection() {
  const { themeMode, resolvedAccent, saveError, setThemeMode, setAccentColor, resetAccentColor } =
    useThemeSettings();
  const source = resolvedAccent.source;
  // Rascunho do campo #RRGGBB; `null` = mostrando a cor aplicada.
  const [hexDraft, setHexDraft] = useState<string | null>(null);
  const hexValue = hexDraft ?? source;
  const hexInvalid = hexDraft !== null && normalizeHex(hexDraft) === null;
  const roles = servers[0]?.roles ?? [];

  const commitHex = () => {
    if (hexDraft === null) return;
    const normalized = normalizeHex(hexDraft);
    if (normalized) {
      setAccentColor(normalized);
      setHexDraft(null);
    }
  };

  const onModesKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    const i = MODES.findIndex((m) => m.id === themeMode);
    const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
    const next = MODES[(i + dir + MODES.length) % MODES.length];
    if (!next) return;
    setThemeMode(next.id);
    e.currentTarget.querySelector<HTMLButtonElement>(`[data-mode="${next.id}"]`)?.focus();
  };

  const onPresetsKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    const i = ACCENT_PRESETS.findIndex((p) => p.hex === source);
    const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
    const next =
      ACCENT_PRESETS[(Math.max(i, 0) + dir + ACCENT_PRESETS.length) % ACCENT_PRESETS.length];
    if (!next) return;
    setAccentColor(next.hex);
    setHexDraft(null);
    e.currentTarget.querySelector<HTMLButtonElement>(`[data-hex="${next.hex}"]`)?.focus();
  };

  const okButton = resolvedAccent.buttonRatio >= MIN_TEXT_RATIO;
  const okText = resolvedAccent.textRatio >= MIN_TEXT_RATIO;
  const isPreset = ACCENT_PRESETS.some((p) => p.hex === source);

  return (
    <section aria-labelledby="settings-aparencia">
      <h2 className="settings-title" id="settings-aparencia" tabIndex={-1}>
        Aparência
      </h2>
      <p className="settings-desc">
        As alterações são aplicadas na hora e ficam salvas na sua conta, sem botão de salvar.
      </p>
      {saveError && (
        <p className="settings-alert" role="alert">
          Não foi possível salvar na sua conta: {saveError}
        </p>
      )}

      <div className="settings-card">
        <div className="settings-card-title">Prévia ao vivo</div>
        <div className="live-chat-preview">
          {appearancePreviewMessages.map((m) => (
            <MessageItem
              key={m.id}
              message={m}
              grouped={false}
              role={
                m.authorId === 'u-renata'
                  ? roles.find((r) => r.tone === 'mod')
                  : roles.find((r) => r.tone === 'owner')
              }
            />
          ))}
        </div>
      </div>

      <div className="settings-card">
        <div className="settings-card-title" id="theme-label">
          Tema
        </div>
        <div
          className="theme-squares"
          role="radiogroup"
          aria-labelledby="theme-label"
          onKeyDown={onModesKeyDown}
        >
          {MODES.map((mode) => {
            const selected = themeMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                role="radio"
                aria-checked={selected}
                tabIndex={selected ? 0 : -1}
                data-mode={mode.id}
                className="theme-square"
                onClick={() => setThemeMode(mode.id)}
              >
                <span className="theme-check" aria-hidden="true">
                  <Check size={12} />
                </span>
                <span className={`theme-swatch-box is-${mode.id}`} aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
                <span className="theme-sq-label">{mode.label}</span>
                <span className="theme-sq-sub">{mode.sub}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="settings-card">
        <div className="settings-card-title" id="accent-label">
          Cor de destaque
        </div>
        <div
          className="preset-grid"
          role="radiogroup"
          aria-labelledby="accent-label"
          onKeyDown={onPresetsKeyDown}
        >
          {ACCENT_PRESETS.map((preset, i) => {
            const selected = preset.hex === source;
            return (
              <button
                key={preset.hex}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={`${preset.name} (${preset.hex})`}
                title={`${preset.name} (${preset.hex})`}
                tabIndex={selected || (!isPreset && i === 0) ? 0 : -1}
                data-hex={preset.hex}
                className="swatch"
                style={{ background: preset.hex }}
                onClick={() => {
                  setAccentColor(preset.hex);
                  setHexDraft(null);
                }}
              />
            );
          })}
        </div>

        <div className="custom-color">
          <input
            type="color"
            aria-label="Escolher cor livre"
            value={source.toLowerCase()}
            onChange={(e) => {
              setAccentColor(e.target.value);
              setHexDraft(null);
            }}
          />
          <input
            className="hex-input"
            type="text"
            aria-label="Cor em hexadecimal (#RRGGBB)"
            aria-invalid={hexInvalid}
            aria-describedby={hexInvalid ? 'hex-error' : undefined}
            maxLength={7}
            spellCheck={false}
            value={hexValue}
            onChange={(e) => setHexDraft(e.target.value)}
            onBlur={commitHex}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitHex();
              if (e.key === 'Escape' && hexDraft !== null) {
                e.stopPropagation();
                setHexDraft(null);
              }
            }}
          />
          <button
            type="button"
            className="btn"
            onClick={() => {
              resetAccentColor();
              setHexDraft(null);
            }}
          >
            Padrão
          </button>
          {hexInvalid && (
            <span className="hex-error" id="hex-error" role="alert">
              Use o formato #RRGGBB.
            </span>
          )}
        </div>

        <div className="wcag-box" aria-live="polite">
          <div>
            <strong>Proteção WCAG AA (≥ 4.5:1)</strong>
          </div>
          <div>
            Texto sobre botão:{' '}
            <span className={okButton ? 'wcag-ok' : 'wcag-fail'}>
              {resolvedAccent.buttonRatio.toFixed(2)}:1 {okButton ? '✓ AA' : '✗'}
            </span>{' '}
            ({resolvedAccent.tokens.accentContrast})
          </div>
          <div>
            Texto/menção no fundo:{' '}
            <span className={okText ? 'wcag-ok' : 'wcag-fail'}>
              {resolvedAccent.textRatio.toFixed(2)}:1 {okText ? '✓ AA' : '✗'}
            </span>{' '}
            ({resolvedAccent.tokens.accentText})
          </div>
          {resolvedAccent.adjusted && (
            <span className="wcag-warn">
              Tom calibrado automaticamente para manter a leitura no modo {MODE_NAME[themeMode]}.
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
