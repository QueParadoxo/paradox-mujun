import { ChevronLeft, LogOut, X } from 'lucide-react';
import { lazy, Suspense, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { PHONE_QUERY, useMediaQuery } from '../../lib/useMediaQuery';
import type { SettingsSection } from './settingsSections';
import './SettingsOverlay.css';

// Cada seção vira um pedaço separado do bundle.
const AccountSection = lazy(() => import('./sections/AccountSection'));
const ProfileSection = lazy(() => import('./sections/ProfileSection'));
const AppearanceSection = lazy(() => import('./sections/AppearanceSection'));
const NotificationsSection = lazy(() => import('./sections/NotificationsSection'));
const VoiceSection = lazy(() => import('./sections/VoiceSection'));

const NAV: { category: string; items: { id: SettingsSection; label: string; badge?: string }[] }[] =
  [
    {
      category: 'Configurações de Usuário',
      items: [
        { id: 'conta', label: 'Minha conta' },
        { id: 'perfil', label: 'Perfil' },
      ],
    },
    {
      category: 'Configurações do App',
      items: [
        { id: 'aparencia', label: 'Aparência' },
        { id: 'notificacoes', label: 'Notificações' },
        { id: 'voz', label: 'Voz e áudio', badge: 'Lote 6' },
      ],
    },
  ];

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface Props {
  initialSection: SettingsSection;
  onClose: () => void;
  onLogout: () => void;
}

/** Configurações em tela inteira por cima do app; fecha no X ou com Esc. */
export default function SettingsOverlay({ initialSection, onClose, onLogout }: Props) {
  const isPhone = useMediaQuery(PHONE_QUERY);
  const [section, setSection] = useState<SettingsSection>(initialSection);
  const [mobileView, setMobileView] = useState<'menu' | 'content'>(() =>
    window.matchMedia(PHONE_QUERY).matches ? 'menu' : 'content',
  );
  const rootRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLDivElement>(null);

  // Foco inicial no item ativo e devolução do foco ao fechar.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    navRef.current?.querySelector<HTMLButtonElement>('[aria-current="true"]')?.focus();
    return () => previous?.focus();
  }, []);

  const select = (id: SettingsSection) => {
    setSection(id);
    if (isPhone) {
      setMobileView('content');
      requestAnimationFrame(() => headingRef.current?.querySelector<HTMLElement>('h2')?.focus());
    }
  };

  const backToMenu = () => {
    setMobileView('menu');
    requestAnimationFrame(() =>
      navRef.current?.querySelector<HTMLButtonElement>(`[data-section="${section}"]`)?.focus(),
    );
  };

  // Esc fecha mesmo quando o foco saiu do diálogo (ex.: botão que ficou desabilitado).
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab' || !rootRef.current) return;
    // Mantém o foco dentro do diálogo.
    const nodes = Array.from(rootRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (n) => n.offsetParent !== null,
    );
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (!first || !last) return;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const onNavKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const items = Array.from(
      navRef.current?.querySelectorAll<HTMLButtonElement>('.settings-nav-item') ?? [],
    );
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    const next = e.key === 'ArrowDown' ? i + 1 : i - 1;
    items[(next + items.length) % items.length]?.focus();
  };

  return (
    <div
      ref={rootRef}
      className="settings-overlay"
      data-mobile-view={isPhone ? mobileView : 'content'}
      role="dialog"
      aria-modal="true"
      aria-label="Configurações do usuário"
      onKeyDown={onKeyDown}
    >
      <div className="settings-close-box">
        <button
          type="button"
          className="settings-close-btn"
          aria-label="Fechar configurações (Esc)"
          title="Fechar (Esc)"
          onClick={onClose}
        >
          <X size={18} aria-hidden="true" />
        </button>
        <span className="settings-close-hint" aria-hidden="true">
          ESC
        </span>
      </div>

      <nav className="settings-nav-wrap" aria-label="Menu de configurações">
        <div className="settings-nav" ref={navRef} onKeyDown={onNavKeyDown}>
          {NAV.map((group, gi) => (
            <div key={group.category} className="settings-group">
              {gi > 0 && <div className="settings-sep" role="separator" />}
              <div className="settings-cat">{group.category}</div>
              {group.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  data-section={item.id}
                  className={
                    section === item.id && !(isPhone && mobileView === 'menu')
                      ? 'settings-nav-item is-active'
                      : 'settings-nav-item'
                  }
                  aria-current={section === item.id ? 'true' : undefined}
                  onClick={() => select(item.id)}
                >
                  <span>{item.label}</span>
                  {item.badge && <span className="soft-badge">{item.badge}</span>}
                </button>
              ))}
            </div>
          ))}
          <div className="settings-sep" role="separator" />
          <button type="button" className="settings-nav-item is-danger" onClick={onLogout}>
            <span>Sair</span>
            <LogOut size={16} aria-hidden="true" />
          </button>
        </div>
      </nav>

      <div className="settings-main-wrap">
        <div className="settings-main" ref={headingRef}>
          <button type="button" className="btn mobile-back-btn" onClick={backToMenu}>
            <ChevronLeft size={16} aria-hidden="true" />
            Voltar
          </button>
          <Suspense fallback={<p className="muted">Carregando…</p>}>
            {section === 'conta' && (
              <AccountSection onEditProfile={() => select('perfil')} onLogout={onLogout} />
            )}
            {section === 'perfil' && <ProfileSection />}
            {section === 'aparencia' && <AppearanceSection />}
            {section === 'notificacoes' && <NotificationsSection />}
            {section === 'voz' && <VoiceSection />}
          </Suspense>
        </div>
      </div>
    </div>
  );
}
