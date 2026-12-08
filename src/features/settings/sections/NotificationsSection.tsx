import { useThemeSettings } from '../useThemeSettings';

/** Notificações — interruptor visual (`sounds_muted` só em memória até o Lote 1). */
export function NotificationsSection() {
  const { soundsMuted, setSoundsMuted } = useThemeSettings();

  return (
    <section aria-labelledby="settings-notificacoes">
      <h2 className="settings-title" id="settings-notificacoes" tabIndex={-1}>
        Notificações
      </h2>
      <p className="settings-desc">Controle o comportamento sonoro global do Paradox Mujun.</p>

      <div className="settings-card">
        <div className="switch-row">
          <div>
            <div className="switch-title" id="sounds-label">
              Silenciar sons
            </div>
            <div className="switch-desc" id="sounds-desc">
              Desativa todos os alertas sonoros de novas mensagens, menções e chamadas de voz (
              <code className="inline-code">sounds_muted</code>).
            </div>
          </div>
          <button
            type="button"
            className="switch"
            role="switch"
            aria-checked={soundsMuted}
            aria-labelledby="sounds-label"
            aria-describedby="sounds-desc"
            onClick={() => setSoundsMuted(!soundsMuted)}
          />
        </div>
      </div>
    </section>
  );
}
