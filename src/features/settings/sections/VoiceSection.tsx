/** Voz e áudio — layout desabilitado; a integração LiveKit entra no Lote 6. */
export default function VoiceSection() {
  return (
    <section aria-labelledby="settings-voz">
      <div className="settings-title-row">
        <h2 className="settings-title" id="settings-voz" tabIndex={-1}>
          Voz e áudio
        </h2>
        <span className="soft-badge">Disponível no Lote 6</span>
      </div>
      <p className="settings-desc">
        Layout de exemplo dos controles de áudio (a integração LiveKit entra no Lote 6).
      </p>

      <fieldset className="settings-card is-disabled" disabled>
        <legend className="sr-only">Dispositivos e volumes</legend>
        <div className="field">
          <label htmlFor="vz-in">Dispositivo de entrada (microfone)</label>
          <select id="vz-in">
            <option>Padrão do sistema (microfone)</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="vz-out">Dispositivo de saída (fones / alto-falante)</label>
          <select id="vz-out">
            <option>Padrão do sistema (alto-falantes)</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="vz-in-vol">Volume de entrada — 80%</label>
          <input id="vz-in-vol" type="range" min={0} max={100} defaultValue={80} />
        </div>
        <div className="field" style={{ marginBottom: 0 }}>
          <label htmlFor="vz-out-vol">Volume de saída — 100%</label>
          <input id="vz-out-vol" type="range" min={0} max={100} defaultValue={100} />
        </div>
      </fieldset>
    </section>
  );
}
