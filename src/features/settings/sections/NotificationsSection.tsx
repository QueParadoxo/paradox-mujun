import { useThemeSettings } from '../useThemeSettings';

/** Notificações: "Silenciar sons" (`sounds_muted` em user_settings, aplicado na hora). */
export default function NotificationsSection() {
  const { soundsMuted, saveError, setSoundsMuted } = useThemeSettings();

  return (
    <section aria-labelledby="settings-notificacoes">
      <h2 className="settings-title" id="settings-notificacoes" tabIndex={-1}>
        Notificações
      </h2>
      <p className="settings-desc">Controle o comportamento sonoro global do Paradox Mujun.</p>
      {saveError && (
        <p className="settings-alert" role="alert">
          Não foi possível salvar na sua conta: {saveError}
        </p>
      )}

      <div className="settings-card">
        <div className="switch-row">
          <div>
            <div className="switch-title" id="sounds-label">
              Silenciar sons
            </div>
            <div className="switch-desc" id="sounds-desc">
              Desativa todos os alertas sonoros de novas mensagens, menções e chamadas de voz.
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
